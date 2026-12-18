// Shared API client & UI utilities for WhatNote

window.HubAPI = {
  async request(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
    }
    return data;
  },

  getRepos() {
    return this.request('/api/repos');
  },

  createRepo(payload) {
    return this.request('/api/repos', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  updateRepo(id, payload) {
    return this.request(`/api/repos/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  deleteRepo(id, deleteFiles = false) {
    return this.request(
      `/api/repos/${encodeURIComponent(id)}?deleteFiles=${deleteFiles ? 'true' : 'false'}`,
      { method: 'DELETE' }
    );
  },

  syncRepo(id) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/sync`, {
      method: 'POST'
    });
  },

  syncAllRepos() {
    return this.request('/api/repos/sync-all', {
      method: 'POST'
    });
  },

  getTree(id) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/tree`);
  },

  getFile(id, filePath) {
    return this.request(
      `/api/repos/${encodeURIComponent(id)}/file?path=${encodeURIComponent(filePath)}`
    );
  },

  setClassColor(className, color) {
    return this.request(`/api/classes/${encodeURIComponent(className)}`, {
      method: 'PUT',
      body: JSON.stringify({ color })
    });
  },

  getResources(id) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/resources`);
  },

  runLocalAction(id, payload) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  pickFolder() {
    return this.request('/api/system/pick-folder', {
      method: 'POST'
    });
  },

  inspectFolder(folderPath) {
    return this.request('/api/system/inspect-folder', {
      method: 'POST',
      body: JSON.stringify({ path: folderPath })
    });
  },

  ackRepoUpdate(id) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/ack-update`, {
      method: 'POST'
    });
  },

  ackClassUpdates(className) {
    return this.request(`/api/classes/${encodeURIComponent(className)}/ack-updates`, {
      method: 'POST'
    });
  },

  getAuthHints(id) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/auth-hints`);
  },

  getBranches(id, refresh = false) {
    return this.request(
      `/api/repos/${encodeURIComponent(id)}/branches${refresh ? '?refresh=1' : ''}`
    );
  },

  getBranchDiff(id, base, compare) {
    return this.request(
      `/api/repos/${encodeURIComponent(id)}/branch-diff?base=${encodeURIComponent(base)}&compare=${encodeURIComponent(compare)}`
    );
  },

  checkoutBranch(id, branch) {
    return this.request(`/api/repos/${encodeURIComponent(id)}/checkout-branch`, {
      method: 'POST',
      body: JSON.stringify({ branch })
    });
  }
};

window.HubUI = {
  TRACKS: [
    { key: 'web', label: 'Web', sub: 'HTML / CSS / JS', icon: 'bi-globe2', disabled: false },
    { key: 'app', label: 'App (PyQt)', sub: 'Python & Qt Designer', icon: 'bi-window-stack', disabled: false },
    { key: 'gamemaker', label: 'GameMaker', sub: 'Sắp ra mắt', icon: 'bi-controller', disabled: true }
  ],

  trackMeta(trackKey) {
    const found = this.TRACKS.find((t) => t.key === trackKey);
    return found || this.TRACKS[0];
  },

  trackBadge(trackKey) {
    const t = this.trackMeta(trackKey);
    return `<span class="track-chip track-${this.escapeHtml(t.key)}"><i class="bi ${t.icon}"></i><span>${this.escapeHtml(t.label)}</span></span>`;
  },

  NOTE_COLORS: [
    { key: 'yellow', label: 'Vàng chanh' },
    { key: 'mint', label: 'Xanh bạc hà' },
    { key: 'sky', label: 'Xanh da trời' },
    { key: 'lavender', label: 'Tím phấn' },
    { key: 'peach', label: 'Cam đào' },
    { key: 'rose', label: 'Hồng phấn' }
  ],

  loadLocalClassColors() {
    try {
      const raw = localStorage.getItem('hub_class_colors');
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  },

  saveLocalClassColors(map) {
    try {
      localStorage.setItem('hub_class_colors', JSON.stringify(map || {}));
    } catch {
      // Ignore storage quota errors
    }
  },

  resolveClassColor(className, classColorsMap = {}) {
    if (classColorsMap && classColorsMap[className]) {
      return classColorsMap[className];
    }
    const keys = this.NOTE_COLORS.map((c) => c.key);
    let hash = 0;
    const str = String(className || 'Chung');
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return keys[hash % keys.length];
  },
  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let val = bytes;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val < 10 && i > 0 ? val.toFixed(1) : Math.round(val)} ${units[i]}`;
  },

  formatDateTime(iso) {
    if (!iso) return 'Chưa đồng bộ';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  },

  statusBadge(status) {
    if (status === 'cloned') {
      return '<span class="status-pill status-cloned"><span class="dot"></span>Đã clone</span>';
    }
    if (status === 'error') {
      return '<span class="status-pill status-error"><span class="dot"></span>Lỗi</span>';
    }
    return '<span class="status-pill status-pending"><span class="dot"></span>Chưa clone</span>';
  },

  fileIconClass(ext) {
    switch (ext) {
      case '.html':
      case '.htm':
        return 'bi-filetype-html text-danger';
      case '.css':
      case '.scss':
        return 'bi-filetype-css text-primary';
      case '.js':
      case '.mjs':
        return 'bi-filetype-js text-dark';
      case '.json':
        return 'bi-filetype-json text-success';
      case '.md':
        return 'bi-filetype-md text-secondary';
      case '.png':
      case '.jpg':
      case '.jpeg':
      case '.gif':
      case '.webp':
      case '.svg':
        return 'bi-file-earmark-image text-primary';
      default:
        return 'bi-file-earmark-code text-secondary';
    }
  },

  toCanvaEmbedUrl(rawUrl) {
    const cleaned = String(rawUrl || '').trim();
    if (!cleaned) return '';
    try {
      const u = new URL(cleaned);
      if (u.hostname.includes('canva.com') && u.pathname.includes('/design/')) {
        u.pathname = u.pathname.replace(/\/(edit|watch|view)\/?$/i, '/view');
        if (!u.pathname.endsWith('/view')) {
          u.pathname = u.pathname.replace(/\/+$/, '') + '/view';
        }
        u.searchParams.set('embed', '');
        return u.toString().replace('embed=', 'embed');
      }
      return cleaned;
    } catch {
      return cleaned;
    }
  },

  studentInitial(name) {
    const trimmed = String(name || '?').trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
  },

  toast(message, type = 'success') {
    let container = document.getElementById('hubToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'hubToastContainer';
      container.className = 'hub-toast-container';
      document.body.appendChild(container);
    }

    const icon =
      type === 'error'
        ? 'bi-exclamation-triangle-fill text-danger'
        : type === 'info'
        ? 'bi-info-circle-fill text-info'
        : 'bi-check-circle-fill text-success';

    const el = document.createElement('div');
    el.className = `hub-toast ${type === 'error' ? 'toast-error' : type === 'info' ? 'toast-info' : ''}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<i class="bi ${icon} mt-1"></i><div class="flex-grow-1">${this.escapeHtml(message)}</div>`;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 3800);
  }
};
