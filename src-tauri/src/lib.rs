use base64::Engine;
use quick_xml::events::Event;
use quick_xml::Reader;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::io::Read;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;
use zip::ZipArchive;

#[derive(Debug, Serialize)]
pub struct CachedDocxMeta {
    pub uid: String,
    pub byte_size: u64,
    pub downloaded_at: u64,
}

#[derive(Debug, Default)]
struct XmlNode {
    tag: String,
    attrs: HashMap<String, String>,
    children: Vec<XmlNode>,
    text: String,
}

fn sanitize_uid(uid: &str) -> Result<String, String> {
    let clean: String = uid
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if clean.is_empty() {
        return Err("Invalid chapter uid".to_string());
    }
    Ok(clean)
}

fn cache_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;
    let dir = base.join("offline_docx");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create cache dir: {e}"))?;
    Ok(dir)
}

fn escape_html(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            _ => out.push(ch),
        }
    }
    out
}

fn local_name(raw: &[u8]) -> String {
    let s = String::from_utf8_lossy(raw);
    match s.rsplit_once(':') {
        Some((_, local)) => local.to_string(),
        None => s.to_string(),
    }
}

fn full_name(raw: &[u8]) -> String {
    String::from_utf8_lossy(raw).to_string()
}

fn parse_xml_tree(xml: &str) -> Result<XmlNode, String> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);

    let mut stack: Vec<XmlNode> = vec![XmlNode {
        tag: "__root__".to_string(),
        ..Default::default()
    }];

    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => {
                let mut node = XmlNode {
                    tag: full_name(e.name().as_ref()),
                    ..Default::default()
                };
                for attr in e.attributes().flatten() {
                    let key = local_name(attr.key.as_ref());
                    let val = attr
                        .unescape_value()
                        .map(|v| v.into_owned())
                        .unwrap_or_default();
                    node.attrs.insert(key, val);
                }
                stack.push(node);
            }
            Ok(Event::Empty(e)) => {
                let mut node = XmlNode {
                    tag: full_name(e.name().as_ref()),
                    ..Default::default()
                };
                for attr in e.attributes().flatten() {
                    let key = local_name(attr.key.as_ref());
                    let val = attr
                        .unescape_value()
                        .map(|v| v.into_owned())
                        .unwrap_or_default();
                    node.attrs.insert(key, val);
                }
                if let Some(parent) = stack.last_mut() {
                    parent.children.push(node);
                }
            }
            Ok(Event::Text(e)) => {
                if let Ok(text) = e.unescape() {
                    if let Some(current) = stack.last_mut() {
                        current.text.push_str(&text);
                    }
                }
            }
            Ok(Event::CData(e)) => {
                if let Ok(text) = std::str::from_utf8(e.as_ref()) {
                    if let Some(current) = stack.last_mut() {
                        current.text.push_str(text);
                    }
                }
            }
            Ok(Event::End(_)) => {
                if stack.len() > 1 {
                    if let Some(finished) = stack.pop() {
                        if let Some(parent) = stack.last_mut() {
                            parent.children.push(finished);
                        }
                    }
                }
            }
            Ok(Event::Eof) => break,
            Err(err) => return Err(format!("XML parse error: {err}")),
            _ => {}
        }
    }

    Ok(stack.into_iter().next().unwrap_or_default())
}

fn tag_local(tag: &str) -> &str {
    tag.rsplit_once(':').map(|(_, l)| l).unwrap_or(tag)
}

fn find_child<'a>(node: &'a XmlNode, local: &str) -> Option<&'a XmlNode> {
    node.children.iter().find(|c| tag_local(&c.tag) == local)
}

fn collect_omml_latex(node: &XmlNode) -> String {
    match tag_local(&node.tag) {
        "t" => {
            let txt = node.text.trim();
            map_math_symbols(txt)
        }
        "f" => {
            let num = find_child(node, "num")
                .map(collect_omml_children)
                .unwrap_or_default();
            let den = find_child(node, "den")
                .map(collect_omml_children)
                .unwrap_or_default();
            format!("\\frac{{{num}}}{{{den}}}")
        }
        "sSup" => {
            let base = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            let sup = find_child(node, "sup")
                .map(collect_omml_children)
                .unwrap_or_default();
            format!("{{{base}}}^{{{sup}}}")
        }
        "sSub" => {
            let base = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            let sub = find_child(node, "sub")
                .map(collect_omml_children)
                .unwrap_or_default();
            format!("{{{base}}}_{{{sub}}}")
        }
        "sSubSup" => {
            let base = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            let sub = find_child(node, "sub")
                .map(collect_omml_children)
                .unwrap_or_default();
            let sup = find_child(node, "sup")
                .map(collect_omml_children)
                .unwrap_or_default();
            format!("{{{base}}}_{{{sub}}}^{{{sup}}}")
        }
        "rad" => {
            let deg = find_child(node, "deg")
                .map(collect_omml_children)
                .unwrap_or_default();
            let inner = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            if deg.trim().is_empty() {
                format!("\\sqrt{{{inner}}}")
            } else {
                format!("\\sqrt[{deg}]{{{inner}}}")
            }
        }
        "nary" => {
            let op_char = find_child(node, "naryPr")
                .and_then(|pr| find_child(pr, "chr"))
                .and_then(|c| c.attrs.get("val"))
                .map(|s| s.as_str())
                .unwrap_or("∫");
            let latex_op = match op_char {
                "∑" => "\\sum",
                "∏" => "\\prod",
                "∫" => "\\int",
                other => other,
            };
            let sub = find_child(node, "sub")
                .map(collect_omml_children)
                .unwrap_or_default();
            let sup = find_child(node, "sup")
                .map(collect_omml_children)
                .unwrap_or_default();
            let body = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            let mut out = String::from(latex_op);
            if !sub.trim().is_empty() {
                out.push_str(&format!("_{{{sub}}}"));
            }
            if !sup.trim().is_empty() {
                out.push_str(&format!("^{{{sup}}}"));
            }
            out.push(' ');
            out.push_str(&body);
            out
        }
        "d" => {
            let beg = find_child(node, "dPr")
                .and_then(|pr| find_child(pr, "begChr"))
                .and_then(|c| c.attrs.get("val"))
                .map(|s| s.as_str())
                .unwrap_or("(");
            let end = find_child(node, "dPr")
                .and_then(|pr| find_child(pr, "endChr"))
                .and_then(|c| c.attrs.get("val"))
                .map(|s| s.as_str())
                .unwrap_or(")");
            let inner: Vec<String> = node
                .children
                .iter()
                .filter(|c| tag_local(&c.tag) == "e")
                .map(collect_omml_children)
                .collect();
            let lb = if beg == "{" { "\\{" } else { beg };
            let rb = if end == "}" { "\\}" } else { end };
            format!("\\left{lb}{}\\right{rb}", inner.join(", "))
        }
        "acc" => {
            let inner = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            let chr = find_child(node, "accPr")
                .and_then(|pr| find_child(pr, "chr"))
                .and_then(|c| c.attrs.get("val"))
                .map(|s| s.as_str())
                .unwrap_or("^");
            match chr {
                "̄" | "¯" | "_" => format!("\\bar{{{inner}}}"),
                "̃" | "~" => format!("\\tilde{{{inner}}}"),
                _ => format!("\\hat{{{inner}}}"),
            }
        }
        "bar" => {
            let inner = find_child(node, "e")
                .map(collect_omml_children)
                .unwrap_or_default();
            format!("\\overline{{{inner}}}")
        }
        "m" => {
            let rows: Vec<String> = node
                .children
                .iter()
                .filter(|c| tag_local(&c.tag) == "mr")
                .map(|mr| {
                    mr.children
                        .iter()
                        .filter(|c| tag_local(&c.tag) == "e")
                        .map(collect_omml_children)
                        .collect::<Vec<_>>()
                        .join(" & ")
                })
                .collect();
            format!("\\begin{{matrix}}{}\\end{{matrix}}", rows.join(" \\\\ "))
        }
        "rPr" | "ctrlPr" | "fPr" | "sSupPr" | "sSubPr" | "sSubSupPr" | "radPr" | "naryPr"
        | "dPr" | "accPr" | "barPr" | "mPr" | "oMathParaPr" => String::new(),
        _ => collect_omml_children(node),
    }
}

fn collect_omml_children(node: &XmlNode) -> String {
    let mut out = String::new();
    for child in &node.children {
        out.push_str(&collect_omml_latex(child));
    }
    out
}

fn map_math_symbols(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        match ch {
            'α' => out.push_str("\\alpha "),
            'β' => out.push_str("\\beta "),
            'γ' => out.push_str("\\gamma "),
            'δ' => out.push_str("\\delta "),
            'Δ' => out.push_str("\\Delta "),
            'ε' | 'ϵ' => out.push_str("\\varepsilon "),
            'η' => out.push_str("\\eta "),
            'θ' => out.push_str("\\theta "),
            'λ' => out.push_str("\\lambda "),
            'μ' => out.push_str("\\mu "),
            'π' => out.push_str("\\pi "),
            'ρ' => out.push_str("\\rho "),
            'σ' => out.push_str("\\sigma "),
            'Σ' => out.push_str("\\Sigma "),
            'τ' => out.push_str("\\tau "),
            'φ' | 'ϕ' => out.push_str("\\phi "),
            'ω' => out.push_str("\\omega "),
            'Ω' => out.push_str("\\Omega "),
            '∂' => out.push_str("\\partial "),
            '∞' => out.push_str("\\infty "),
            '≤' => out.push_str("\\le "),
            '≥' => out.push_str("\\ge "),
            '≠' => out.push_str("\\ne "),
            '≈' => out.push_str("\\approx "),
            '×' => out.push_str("\\times "),
            '·' => out.push_str("\\cdot "),
            '±' => out.push_str("\\pm "),
            '→' => out.push_str("\\to "),
            '⇒' => out.push_str("\\Rightarrow "),
            '⇔' => out.push_str("\\Leftrightarrow "),
            '−' => out.push('-'),
            other => out.push(other),
        }
    }
    out
}

fn find_blip_embed_ids(node: &XmlNode, out: &mut Vec<String>) {
    if tag_local(&node.tag) == "blip" {
        if let Some(id) = node.attrs.get("embed") {
            out.push(id.clone());
        }
    }
    for child in &node.children {
        find_blip_embed_ids(child, out);
    }
}

fn render_run(node: &XmlNode, images: &HashMap<String, String>) -> String {
    let mut is_bold = false;
    let mut is_italic = false;
    if let Some(rpr) = find_child(node, "rPr") {
        if let Some(b) = find_child(rpr, "b") {
            is_bold = b.attrs.get("val").map(|v| v != "0" && v != "false").unwrap_or(true);
        }
        if let Some(i) = find_child(rpr, "i") {
            is_italic = i.attrs.get("val").map(|v| v != "0" && v != "false").unwrap_or(true);
        }
    }

    let mut content = String::new();
    for child in &node.children {
        match tag_local(&child.tag) {
            "t" => content.push_str(&escape_html(&child.text)),
            "tab" => content.push_str("&emsp;"),
            "br" | "cr" => content.push_str("<br/>"),
            "drawing" | "pict" => {
                let mut ids = Vec::new();
                find_blip_embed_ids(child, &mut ids);
                for rid in ids {
                    if let Some(uri) = images.get(&rid) {
                        content.push_str(&format!(
                            "<figure><img src=\"{uri}\" alt=\"Embedded diagram\" loading=\"lazy\"/></figure>"
                        ));
                    }
                }
            }
            _ => {}
        }
    }

    if content.is_empty() {
        return String::new();
    }
    if is_bold && is_italic {
        format!("<strong><em>{content}</em></strong>")
    } else if is_bold {
        format!("<strong>{content}</strong>")
    } else if is_italic {
        format!("<em>{content}</em>")
    } else {
        content
    }
}

fn render_paragraph(node: &XmlNode, images: &HashMap<String, String>) -> String {
    let mut style_id = String::new();
    let mut is_list = false;
    if let Some(ppr) = find_child(node, "pPr") {
        if let Some(pstyle) = find_child(ppr, "pStyle") {
            if let Some(val) = pstyle.attrs.get("val") {
                style_id = val.to_lowercase();
            }
        }
        if find_child(ppr, "numPr").is_some() {
            is_list = true;
        }
    }

    let mut inner = String::new();
    for child in &node.children {
        match tag_local(&child.tag) {
            "r" => inner.push_str(&render_run(child, images)),
            "hyperlink" => {
                for sub in &child.children {
                    if tag_local(&sub.tag) == "r" {
                        inner.push_str(&render_run(sub, images));
                    }
                }
            }
            "oMathPara" => {
                let latex = collect_omml_children(child).trim().to_string();
                if !latex.is_empty() {
                    inner.push_str(&format!("<div class=\"omml-block\">$${latex}$$</div>"));
                }
            }
            "oMath" => {
                let latex = collect_omml_children(child).trim().to_string();
                if !latex.is_empty() {
                    inner.push_str(&format!(" ${latex}$ "));
                }
            }
            _ => {}
        }
    }

    let trimmed = inner.trim();
    if trimmed.is_empty() {
        return String::new();
    }

    if style_id.contains("heading1") || style_id == "title" {
        format!("<h1>{trimmed}</h1>")
    } else if style_id.contains("heading2") || style_id == "subtitle" {
        format!("<h2>{trimmed}</h2>")
    } else if style_id.contains("heading3") {
        format!("<h3>{trimmed}</h3>")
    } else if style_id.contains("heading4") {
        format!("<h4>{trimmed}</h4>")
    } else if is_list {
        format!("<li>{trimmed}</li>")
    } else {
        format!("<p>{trimmed}</p>")
    }
}

fn render_table(node: &XmlNode, images: &HashMap<String, String>) -> String {
    let mut html = String::from("<table><tbody>");
    for (row_idx, child) in node.children.iter().enumerate() {
        if tag_local(&child.tag) != "tr" {
            continue;
        }
        html.push_str("<tr>");
        let cell_tag = if row_idx == 0 { "th" } else { "td" };
        for cell in &child.children {
            if tag_local(&cell.tag) != "tc" {
                continue;
            }
            let mut cell_html = String::new();
            for item in &cell.children {
                if tag_local(&item.tag) == "p" {
                    cell_html.push_str(&render_paragraph(item, images));
                }
            }
            html.push_str(&format!("<{cell_tag}>{cell_html}</{cell_tag}>"));
        }
        html.push_str("</tr>");
    }
    html.push_str("</tbody></table>");
    html
}

fn load_embedded_images(archive: &mut ZipArchive<fs::File>) -> HashMap<String, String> {
    let mut rel_targets: HashMap<String, String> = HashMap::new();
    if let Ok(mut rel_file) = archive.by_name("word/_rels/document.xml.rels") {
        let mut rel_xml = String::new();
        if rel_file.read_to_string(&mut rel_xml).is_ok() {
            if let Ok(tree) = parse_xml_tree(&rel_xml) {
                for node in &tree.children {
                    for rel in &node.children {
                        if tag_local(&rel.tag) == "Relationship" {
                            if let (Some(id), Some(target)) =
                                (rel.attrs.get("Id"), rel.attrs.get("Target"))
                            {
                                if target.contains("media/") {
                                    rel_targets.insert(id.clone(), target.clone());
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let mut data_uris = HashMap::new();
    for (rid, target) in rel_targets {
        let zip_path = if target.starts_with("word/") {
            target.clone()
        } else {
            format!("word/{}", target.trim_start_matches('/'))
        };
        if let Ok(mut img_file) = archive.by_name(&zip_path) {
            let mut bytes = Vec::new();
            if img_file.read_to_end(&mut bytes).is_ok() && !bytes.is_empty() {
                let lower = zip_path.to_lowercase();
                let mime = if lower.ends_with(".png") {
                    "image/png"
                } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
                    "image/jpeg"
                } else if lower.ends_with(".webp") {
                    "image/webp"
                } else if lower.ends_with(".gif") {
                    "image/gif"
                } else {
                    continue;
                };
                let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
                data_uris.insert(rid, format!("data:{mime};base64,{encoded}"));
            }
        }
    }
    data_uris
}

#[tauri::command]
async fn download_and_cache_docx(
    app: tauri::AppHandle,
    url: String,
    uid: String,
) -> Result<CachedDocxMeta, String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only HTTP(S) URLs are supported".to_string());
    }
    let safe_uid = sanitize_uid(&uid)?;
    let dir = cache_dir(&app)?;
    let dest = dir.join(format!("{safe_uid}.docx"));

    let response = reqwest::get(&url)
        .await
        .map_err(|e| format!("Network fetch failed: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("HTTP error {}", response.status()));
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read response bytes: {e}"))?;

    fs::write(&dest, &bytes).map_err(|e| format!("Failed to persist DOCX: {e}"))?;
    let downloaded_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    Ok(CachedDocxMeta {
        uid: safe_uid,
        byte_size: bytes.len() as u64,
        downloaded_at,
    })
}

#[tauri::command]
fn list_cached_docx(app: tauri::AppHandle) -> Result<Vec<CachedDocxMeta>, String> {
    let dir = cache_dir(&app)?;
    let mut entries = Vec::new();
    let read_dir = fs::read_dir(&dir).map_err(|e| format!("Failed to read cache dir: {e}"))?;

    for entry in read_dir.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("docx") {
            continue;
        }
        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let downloaded_at = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        entries.push(CachedDocxMeta {
            uid: stem.to_string(),
            byte_size: meta.len(),
            downloaded_at,
        });
    }

    entries.sort_by(|a, b| b.downloaded_at.cmp(&a.downloaded_at));
    Ok(entries)
}

#[tauri::command]
fn delete_cached_docx(app: tauri::AppHandle, uid: String) -> Result<(), String> {
    let safe_uid = sanitize_uid(&uid)?;
    let dir = cache_dir(&app)?;
    let dest = dir.join(format!("{safe_uid}.docx"));
    if dest.exists() {
        fs::remove_file(&dest).map_err(|e| format!("Failed to delete cached DOCX: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn render_docx_to_html(app: tauri::AppHandle, uid: String) -> Result<String, String> {
    let safe_uid = sanitize_uid(&uid)?;
    let dir = cache_dir(&app)?;
    let dest = dir.join(format!("{safe_uid}.docx"));

    let file = fs::File::open(&dest).map_err(|e| format!("Cached DOCX not found: {e}"))?;
    let mut archive =
        ZipArchive::new(file).map_err(|e| format!("Invalid DOCX zip archive: {e}"))?;

    let images = load_embedded_images(&mut archive);

    let mut doc_xml = String::new();
    {
        let mut doc_entry = archive
            .by_name("word/document.xml")
            .map_err(|e| format!("Missing word/document.xml: {e}"))?;
        doc_entry
            .read_to_string(&mut doc_xml)
            .map_err(|e| format!("Failed reading document.xml: {e}"))?;
    }

    let root = parse_xml_tree(&doc_xml)?;
    let body = root
        .children
        .iter()
        .find(|n| tag_local(&n.tag) == "document")
        .and_then(|doc| find_child(doc, "body"))
        .ok_or_else(|| "DOCX body element missing".to_string())?;

    let mut html = String::with_capacity(doc_xml.len() / 2);
    let mut in_list = false;

    for node in &body.children {
        match tag_local(&node.tag) {
            "p" => {
                let rendered = render_paragraph(node, &images);
                if rendered.is_empty() {
                    continue;
                }
                let is_li = rendered.starts_with("<li>");
                if is_li && !in_list {
                    html.push_str("<ul>");
                    in_list = true;
                } else if !is_li && in_list {
                    html.push_str("</ul>");
                    in_list = false;
                }
                html.push_str(&rendered);
            }
            "tbl" => {
                if in_list {
                    html.push_str("</ul>");
                    in_list = false;
                }
                html.push_str(&render_table(node, &images));
            }
            _ => {}
        }
    }

    if in_list {
        html.push_str("</ul>");
    }

    Ok(html)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            download_and_cache_docx,
            list_cached_docx,
            delete_cached_docx,
            render_docx_to_html,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Economics Archive Tauri application");
}
