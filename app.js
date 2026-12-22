'use strict';

let portalInfo = null;

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

async function loadPortal() {
  try {
    const infoRes = await fetch('/api/portal-info');
    if (infoRes.ok) portalInfo = await infoRes.json();
  } catch (_) {}

  let versions = [];
  try {
    const verRes = await fetch('versions.json?t=' + Date.now());
    if (verRes.ok) {
      const parsed = await verRes.json();
      if (Array.isArray(parsed)) versions = parsed;
    }
  } catch (_) {}

  const latest = versions.find(v => v?.isLatest) || versions[0];
  renderHero(latest, versions);
}

function resolveManifestUrl() {
  return (portalInfo && portalInfo.manifestUrl) || new URL('versions.json', window.location.href).href;
}

function buildDeepLink(release) {
  const manifestUrl = resolveManifestUrl();
  const params = new URLSearchParams();
  params.set('manifest', manifestUrl);
  if (release && release.version) params.set('version', release.version);
  return `gmusic://update?${params.toString()}`;
}

function renderHero(latest, versions) {
  const titleEl = document.getElementById('latest-title');
  if (!latest) {
    titleEl.textContent = 'Chưa tải được phiên bản mới nhất. Vui lòng thử lại sau.';
    return;
  }

  titleEl.textContent = `GMusic v${latest.version}${latest.buildNumber ? ` (Build ${latest.buildNumber})` : ''}`;
  document.getElementById('latest-type').textContent = latest.typeName || latest.type || 'Release';
  document.getElementById('latest-date').textContent = latest.releaseDate || '-';
  document.getElementById('latest-size').textContent = latest.fileSize || (portalInfo && portalInfo.apkSizeBytes ? `${(portalInfo.apkSizeBytes / (1024 * 1024)).toFixed(1)} MB` : 'APK');
  document.querySelector('.hero-badges').classList.remove('hidden');

  const notes = [latest.releaseNotes].flat().filter(Boolean);
  document.getElementById('latest-desc').textContent = latest.title || '';
  const notesEl = document.getElementById('latest-notes');
  for (const note of notes) {
    const item = document.createElement('li');
    item.textContent = note;
    notesEl.appendChild(item);
  }
  document.getElementById('release-details').hidden = !latest.title && !notes.length;

  document.getElementById('open-app-btn').href = buildDeepLink(latest);
  const releases = [latest, ...versions];
  const mobile = releases.find(v => v && v.releaseTarget !== 'desktop' &&
    (v.downloadUrl || v.lanDownloadUrl || v.apkFileName));
  const dlBtn = document.getElementById('download-apk-btn');
  if (!mobile) {
    dlBtn.classList.add('hidden');
  } else {
    const apkFile = mobile.apkFileName || `GMusic-v${mobile.version}.apk`;
    const localHref = apkFile === 'GMusic-latest.apk' ? 'download-latest' : `downloads/${encodeURIComponent(apkFile)}`;
    dlBtn.href = mobile.downloadUrl || mobile.lanDownloadUrl || localHref;
    dlBtn.textContent = `Tải Android v${mobile.version}`;
    dlBtn.setAttribute('download', apkFile);
  }

  const windows = releases.find(v => v?.desktop?.installerUrl || v?.desktop?.lanInstallerUrl);
  if (windows) {
    const desktop = windows.desktop;
    const winBtn = document.getElementById('download-win-btn');
    winBtn.textContent = `Tải Windows v${windows.version}`;
    winBtn.href = desktop.installerUrl || desktop.lanInstallerUrl;
    winBtn.title = desktop.fileSizeInstaller ? `${desktop.installerFileName || 'Setup.exe'} (${desktop.fileSizeInstaller})` : '';
    if (desktop.installerFileName) winBtn.setAttribute('download', desktop.installerFileName);
    winBtn.classList.remove('hidden');
  }
  document.querySelector('.cta-row').classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  const copyBtn = document.getElementById('copy-manifest-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const mUrl = resolveManifestUrl();
      try {
        await navigator.clipboard.writeText(mUrl);
        showToast('Đã sao chép link OTA: ' + mUrl);
      } catch (_) {
        showToast('Link OTA: ' + mUrl);
      }
    });
  }

  loadPortal();
});
