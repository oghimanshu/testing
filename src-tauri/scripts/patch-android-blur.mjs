import fs from 'node:fs';
import path from 'node:path';

const androidJavaRoot = path.resolve('src-tauri/gen/android/app/src/main/java');

function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.kt') {
      return full;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(androidJavaRoot);
if (!mainActivityPath) {
  console.log('[patch-android-blur] MainActivity.kt not found yet; skipping.');
  process.exit(0);
}

let source = fs.readFileSync(mainActivityPath, 'utf8');
if (source.includes('FLAG_BLUR_BEHIND')) {
  console.log('[patch-android-blur] MainActivity.kt already patched.');
  process.exit(0);
}

const packageMatch = source.match(/^package\s+[\w.]+/m);
const pkgLine = packageMatch ? packageMatch[0] : 'package io.github.oghimanshu.economics';

const patched = `${pkgLine}

import android.os.Build
import android.os.Bundle
import android.view.WindowManager

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      try {
        window.addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND)
        val lp = window.attributes
        lp.blurBehindRadius = 32
        window.attributes = lp
      } catch (_: Throwable) {
        // Safely fall back when hardware window blur is unavailable
      }
    }
  }
}
`;

fs.writeFileSync(mainActivityPath, patched, 'utf8');
console.log(`[patch-android-blur] Patched ${mainActivityPath} with Android 12+ FLAG_BLUR_BEHIND.`);
