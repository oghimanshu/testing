import { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import {
  REPO_AI_CONTEXT_URL,
  REPO_CATALOG_URL,
  REPO_GITHUB_URL,
  REPO_LLMS_URL,
} from '../utils/portalHelpers';

export function PortalFooter() {
  const [copied, setCopied] = useState(false);

  const handleCopyLlms = async () => {
    try {
      await navigator.clipboard.writeText(REPO_LLMS_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <footer className="mt-10 pb-20 md:pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-panel rounded-2xl p-6 sm:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Open Educator Index · NEP-2020 Assessment Context
              </p>
              <h3 className="mt-1 font-editorial text-lg font-semibold text-slate-950 dark:text-slate-50">
                Machine-Readable Syllabus Context (llms.txt)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-400">
                Educators can copy the repository’s{' '}
                <code className="font-mono text-xs">llms.txt</code> link for
                syllabus-aligned 40+60 mark question papers, MCQ quizzes, and marking
                schemes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyLlms}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/75 px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-white dark:border-slate-700 dark:bg-slate-800/75 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>Copied llms.txt URL</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy llms.txt URL</span>
                  </>
                )}
              </button>

              <a
                href={REPO_AI_CONTEXT_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <span>AI_CONTEXT.md</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>

              <a
                href={REPO_CATALOG_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <span>catalog.json</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-slate-200/70 pt-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/60 dark:text-slate-400">
            <p>
              Prepared as a Non-Profit Academic Edition by{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Himanshu Gaur
              </span>
              . Free for student access and college distribution.
            </p>
            <a
              href={REPO_GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-[#1D4ED8] dark:text-slate-300 dark:hover:text-[#60A5FA] whitespace-nowrap shrink-0"
            >
              <span>github.com/oghimanshu/Study-Materials-for-Economics</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
