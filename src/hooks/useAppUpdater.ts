import { useCallback, useEffect, useState } from 'react';

const RELEASES_API_URL =
  'https://api.github.com/repos/oghimanshu/Study-Materials-for-Economics/releases/latest';
const RELEASES_PAGE_URL =
  'https://github.com/oghimanshu/Study-Materials-for-Economics/releases/latest';

export interface ReleaseApkAsset {
  name: string;
  url: string;
  size: number;
}

export interface AppUpdateState {
  currentVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  releaseUrl: string;
  apkAssets: ReleaseApkAsset[];
  checking: boolean;
  checkedAt: number | null;
}

function parseVersionNum(raw?: string | null): number[] {
  if (!raw) return [0];
  const cleaned = raw.replace(/^v/i, '').trim();
  const match = cleaned.match(/\d+(\.\d+)*/);
  if (!match) return [0];
  return match[0].split('.').map((n) => parseInt(n, 10) || 0);
}

function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersionNum(latest);
  const b = parseVersionNum(current);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

export function useAppUpdater() {
  const currentVersion =
    (typeof window !== 'undefined' && window.__APP_VERSION__) || '1.0';

  const [state, setState] = useState<AppUpdateState>({
    currentVersion,
    latestVersion: null,
    hasUpdate: false,
    releaseUrl: RELEASES_PAGE_URL,
    apkAssets: [],
    checking: false,
    checkedAt: null,
  });

  const checkForUpdates = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setState((prev) => ({ ...prev, checking: true }));
    try {
      const res = await fetch(RELEASES_API_URL, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) {
        setState((prev) => ({ ...prev, checking: false, checkedAt: Date.now() }));
        return;
      }
      const data = (await res.json()) as {
        tag_name?: string;
        name?: string;
        html_url?: string;
        assets?: Array<{
          name: string;
          browser_download_url: string;
          size: number;
        }>;
      };
      const candidate = data.name || data.tag_name || '';
      const versionMatch = candidate.match(/v?(\d+\.\d+(?:\.\d+)?)/i);
      const latestVer = versionMatch ? versionMatch[1] : data.tag_name || null;
      const apks: ReleaseApkAsset[] = (data.assets || [])
        .filter((a) => a.name.toLowerCase().endsWith('.apk'))
        .map((a) => ({
          name: a.name,
          url: a.browser_download_url,
          size: a.size,
        }));

      setState({
        currentVersion,
        latestVersion: latestVer,
        hasUpdate: Boolean(latestVer && isNewerVersion(latestVer, currentVersion)),
        releaseUrl: data.html_url || RELEASES_PAGE_URL,
        apkAssets: apks,
        checking: false,
        checkedAt: Date.now(),
      });
    } catch {
      setState((prev) => ({ ...prev, checking: false, checkedAt: Date.now() }));
    }
  }, [currentVersion]);

  useEffect(() => {
    checkForUpdates();
  }, [checkForUpdates]);

  return { ...state, checkForUpdates };
}
