'use strict';

let versions = [];
let portalInfo = null;
let currentFilter = 'all';
let searchText = '';

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadPortal() {
  try {
    const infoRes = await fetch('/api/portal-info');
    if (infoRes.ok) portalInfo = await infoRes.json();
  } catch (_) {}

  try {
    const verRes = await fetch('versions.json?t=' + Date.now());
    if (verRes.ok) {
      const parsed = await verRes.json();
      if (Array.isArray(parsed)) versions = parsed;
    }
  } catch (_) {}

  renderHero();
  renderCatalog();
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

function renderHero() {
  const latest = versions.find(v => v.isLatest) || versions[0];
  if (!latest) return;

  const titleEl = document.getElementById('latest-title');
  const descEl = document.getElementById('latest-desc');
  const typeEl = document.getElementById('latest-type');
  const dateEl = document.getElementById('latest-date');
  const sizeEl = document.getElementById('latest-size');
  const notesEl = document.getElementById('latest-notes');
  const openAppBtn = document.getElementById('open-app-btn');
  const dlBtn = document.getElementById('download-apk-btn');
  const winBtn = document.getElementById('download-win-btn');

  if (titleEl) titleEl.textContent = `GMusic v${latest.version}${latest.buildNumber ? ` (Build ${latest.buildNumber})` : ''}`;
  if (descEl) descEl.textContent = latest.title || 'Bản phát hành mới nhất của GMusic';
  if (typeEl) typeEl.textContent = latest.typeName || latest.type || 'Release';
  if (dateEl) dateEl.textContent = latest.releaseDate || '-';
  if (sizeEl) sizeEl.textContent = latest.fileSize || (portalInfo && portalInfo.apkSizeBytes ? `${(portalInfo.apkSizeBytes / (1024 * 1024)).toFixed(1)} MB` : 'APK');

  if (notesEl) {
    const notes = Array.isArray(latest.releaseNotes) ? latest.releaseNotes : [latest.releaseNotes].filter(Boolean);
    notesEl.innerHTML = notes.map(n => `<li>${escapeHtml(n)}</li>`).join('');
  }

  if (openAppBtn) {
    openAppBtn.href = buildDeepLink(latest);
  }

  const latestMobile = versions.find(v => v.isLatest && (v.downloadUrl || v.lanDownloadUrl))
    || versions.find(v => v.downloadUrl || v.lanDownloadUrl)
    || latest;
  const latestDesktop = versions.find(v => v.isLatest && v.desktop && (v.desktop.installerUrl || v.desktop.lanInstallerUrl))
    || versions.find(v => v.desktop && (v.desktop.installerUrl || v.desktop.lanInstallerUrl));

  if (dlBtn) {
    const cloudUrl = String((latestMobile && latestMobile.downloadUrl) || '');
    const apkFile = (latestMobile && latestMobile.apkFileName) || `GMusic-v${latestMobile ? latestMobile.version : latest.version}.apk`;
    const localHref = apkFile && apkFile !== 'GMusic-latest.apk'
      ? `downloads/${encodeURIComponent(apkFile)}`
      : 'download-latest';
    const isRemote = !portalInfo && /^https?:\/\//i.test(cloudUrl);
    dlBtn.href = isRemote ? cloudUrl : (cloudUrl || localHref);
    dlBtn.textContent = latestMobile && latestMobile.version !== latest.version
      ? `Download for Mobile (v${latestMobile.version})`
      : 'Download for Mobile';
    dlBtn.setAttribute('download', apkFile);
    dlBtn.classList.toggle('hidden', !latestMobile || (!latestMobile.downloadUrl && !latestMobile.apkFileName));
  }

  if (winBtn) {
    const d = latestDesktop && latestDesktop.desktop;
    const winHref = d && (d.installerUrl || d.lanInstallerUrl || '');
    if (winHref) {
      winBtn.href = winHref;
      winBtn.textContent = latestDesktop.version !== latest.version
        ? `Download for Desktop (v${latestDesktop.version})`
        : 'Download for Desktop';
      winBtn.title = d.fileSizeInstaller ? `${d.installerFileName || 'Setup.exe'} (${d.fileSizeInstaller})` : '';
      if (d.installerFileName) winBtn.setAttribute('download', d.installerFileName);
      winBtn.classList.remove('hidden');
    } else {
      winBtn.classList.add('hidden');
    }
  }
}

function renderCatalog() {
  const grid = document.getElementById('versions-grid');
  if (!grid) return;

  const q = searchText.trim().toLowerCase();
  const filtered = versions.filter(v => {
    const t = String(v.type || '').toLowerCase();
    if (currentFilter !== 'all' && !t.includes(currentFilter)) return false;
    if (!q) return true;
    const notes = Array.isArray(v.releaseNotes) ? v.releaseNotes.join(' ') : String(v.releaseNotes || '');
    return `${v.version} ${v.title} ${notes}`.toLowerCase().includes(q);
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty">Không tìm thấy phiên bản nào phù hợp.</div>';
    return;
  }

  grid.innerHTML = filtered.map(v => {
    const notes = Array.isArray(v.releaseNotes) ? v.releaseNotes : [v.releaseNotes].filter(Boolean);
    const hasMobile = Boolean(v.downloadUrl || (v.apkFileName && v.releaseTarget !== 'desktop'));
    const localApk = v.apkFileName && v.apkFileName !== 'GMusic-latest.apk'
      ? `downloads/${encodeURIComponent(v.apkFileName)}`
      : 'download-latest';
    const apkHref = (!portalInfo && /^https?:\/\//i.test(String(v.downloadUrl || '')))
      ? v.downloadUrl
      : (v.downloadUrl || localApk);
    const deskUrl = v.desktop && (v.desktop.installerUrl || v.desktop.lanInstallerUrl);
    return `
      <article class="ver-card ${v.isLatest ? 'is-latest' : ''}">
        <div class="ver-top">
          <div class="ver-badges">
            <span class="ver-tag">v${escapeHtml(v.version)}</span>
            ${v.buildNumber ? `<span class="pill">#${escapeHtml(v.buildNumber)}</span>` : ''}
            <span class="pill">${escapeHtml(v.typeName || v.type || 'Release')}</span>
          </div>
          <span class="muted small">${escapeHtml(v.releaseDate || '')}${v.fileSize ? ` • ${escapeHtml(v.fileSize)}` : ''}</span>
        </div>
        <h3>${escapeHtml(v.title || `GMusic v${v.version}`)}</h3>
        <ul class="notes-list">${notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
        <div class="card-foot">
          <a href="${escapeHtml(buildDeepLink(v))}" class="btn btn-sm btn-primary">Mở app cập nhật</a>
          ${hasMobile ? `<a href="${escapeHtml(apkHref)}" download="${escapeHtml(v.apkFileName || `GMusic-v${v.version}.apk`)}" class="btn btn-sm btn-secondary">Download for Mobile</a>` : ''}
          ${deskUrl ? `<a href="${escapeHtml(deskUrl)}" download="${escapeHtml(v.desktop.installerFileName || `GMusic-v${v.version}-Setup.exe`)}" class="btn btn-sm btn-secondary">Download for Desktop</a>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter || 'all';
      renderCatalog();
    });
  });

  const search = document.getElementById('search-input');
  if (search) {
    search.addEventListener('input', e => {
      searchText = e.target.value || '';
      renderCatalog();
    });
  }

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
