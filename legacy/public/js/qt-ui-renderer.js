// Visual Qt Designer (.ui XML) Renderer for Browser Preview
// Renders QMainWindow / QDialog / QWidget geometry, layouts, common widgets, pixmaps, and safe QSS styles.

window.QtUiRenderer = (function () {
  function getDirectChildren(el, tagName) {
    return Array.from(el.children || []).filter(
      (c) => c.tagName && c.tagName.toLowerCase() === tagName.toLowerCase()
    );
  }

  function getPropertyMap(widgetEl) {
    const props = {};
    for (const propEl of getDirectChildren(widgetEl, 'property')) {
      const name = propEl.getAttribute('name');
      if (!name) continue;
      props[name] = propEl;
    }
    return props;
  }

  function readStringProp(props, name) {
    const p = props[name];
    if (!p) return '';
    const strEl = p.querySelector('string');
    return strEl ? strEl.textContent || '' : '';
  }

  function readBoolProp(props, name) {
    const p = props[name];
    if (!p) return false;
    const b = p.querySelector('bool');
    return b ? b.textContent.trim().toLowerCase() === 'true' : false;
  }

  function readRectProp(props, name = 'geometry') {
    const p = props[name];
    if (!p) return null;
    const rect = p.querySelector('rect');
    if (!rect) return null;
    const num = (tag) => {
      const el = rect.querySelector(tag);
      return el ? Number(el.textContent) || 0 : 0;
    };
    return { x: num('x'), y: num('y'), width: num('width'), height: num('height') };
  }

  function readPixmapPath(props) {
    const p = props.pixmap;
    if (!p) return '';
    const pix = p.querySelector('pixmap');
    if (!pix) return '';
    return (pix.textContent || '').trim();
  }

  function resolveAssetUrl(rawRef, folder, uiRelPath) {
    if (!rawRef || !folder) return '';
    // Strip Qt resource prefix :/ if present
    let cleaned = rawRef.replace(/^:\//, '').replace(/\\/g, '/').trim();
    if (!cleaned) return '';
    // Resolve relative to the .ui file's directory
    const uiDirParts = String(uiRelPath || '')
      .split('/')
      .slice(0, -1)
      .filter(Boolean);
    const refParts = cleaned.split('/').filter(Boolean);
    const combined = cleaned.startsWith('/') ? refParts : [...uiDirParts];
    if (!cleaned.startsWith('/')) {
      for (const seg of refParts) {
        if (seg === '.') continue;
        if (seg === '..') combined.pop();
        else combined.push(seg);
      }
    }
    const encoded = combined.map(encodeURIComponent).join('/');
    return `/preview/${encodeURIComponent(folder)}/${encoded}`;
  }

  function extractSafeCssRules(qss) {
    if (!qss) return '';
    const safeProps = new Set([
      'background',
      'background-color',
      'color',
      'border',
      'border-radius',
      'border-color',
      'border-width',
      'font-size',
      'font-weight',
      'font-family',
      'padding',
      'text-align'
    ]);
    // Strip selector blocks like QPushButton { ... } by grabbing declarations inside first matching block or flat declarations
    let declText = qss;
    if (declText.includes('{')) {
      const blocks = [];
      const matches = declText.matchAll(/\{([^}]+)\}/g);
      for (const m of matches) {
        blocks.push(m[1]);
      }
      declText = blocks.join(';');
    }
    const out = [];
    for (const part of declText.split(';')) {
      const idx = part.indexOf(':');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim().toLowerCase();
      const val = part.slice(idx + 1).trim();
      if (!safeProps.has(key) || !val || /url\(|expression\(|javascript:/i.test(val)) continue;
      out.push(`${key}: ${val}`);
    }
    return out.join('; ');
  }

  function renderWidgetNode(widgetEl, ctx, inLayout = false) {
    const cls = widgetEl.getAttribute('class') || 'QWidget';
    const objName = widgetEl.getAttribute('name') || '';
    const props = getPropertyMap(widgetEl);
    const rect = readRectProp(props, 'geometry');
    const text = readStringProp(props, 'text');
    const title = readStringProp(props, 'title');
    const placeholder = readStringProp(props, 'placeholderText');
    const qss = extractSafeCssRules(readStringProp(props, 'styleSheet'));
    const pixmapRef = readPixmapPath(props);

    // Skip invisible helper widgets like QMenuBar / QStatusBar if empty
    if (cls === 'QMenuBar' || cls === 'QStatusBar') {
      return null;
    }

    const el = document.createElement('div');
    el.className = `qt-widget qt-${cls.toLowerCase()}`;
    el.title = `${cls}${objName ? ` (${objName})` : ''}`;

    if (!inLayout && rect) {
      el.style.position = 'absolute';
      el.style.left = `${rect.x}px`;
      el.style.top = `${rect.y}px`;
      el.style.width = `${Math.max(rect.width, 16)}px`;
      el.style.height = `${Math.max(rect.height, 16)}px`;
    } else if (rect && rect.width && rect.height) {
      el.style.minHeight = `${Math.min(rect.height, 260)}px`;
    }

    if (qss) {
      el.style.cssText += `; ${qss}`;
    }

    // Widget-specific rendering
    if (cls === 'QPushButton' || cls === 'QToolButton') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'qt-btn-inner';
      btn.textContent = text || objName || 'Button';
      if (qss) btn.style.cssText += `; ${qss}`;
      el.appendChild(btn);
      return el;
    }

    if (cls === 'QLabel') {
      if (pixmapRef) {
        const img = document.createElement('img');
        img.src = resolveAssetUrl(pixmapRef, ctx.folder, ctx.uiRelPath);
        img.alt = objName || 'Image';
        img.className = 'qt-label-img';
        img.onerror = () => {
          img.replaceWith(document.createTextNode(text || `[Ảnh: ${pixmapRef}]`));
        };
        el.appendChild(img);
      } else {
        el.classList.add('qt-label-text');
        el.textContent = text;
      }
      return el;
    }

    if (cls === 'QLineEdit') {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'qt-input-inner';
      input.value = text;
      input.placeholder = placeholder || objName || '';
      if (qss) input.style.cssText += `; ${qss}`;
      el.appendChild(input);
      return el;
    }

    if (cls === 'QTextEdit' || cls === 'QPlainTextEdit') {
      const ta = document.createElement('textarea');
      ta.className = 'qt-textarea-inner';
      ta.value = text;
      ta.placeholder = placeholder || objName || '';
      if (qss) ta.style.cssText += `; ${qss}`;
      el.appendChild(ta);
      return el;
    }

    if (cls === 'QCheckBox' || cls === 'QRadioButton') {
      const lbl = document.createElement('label');
      lbl.className = 'qt-check-inner';
      const inp = document.createElement('input');
      inp.type = cls === 'QCheckBox' ? 'checkbox' : 'radio';
      inp.checked = readBoolProp(props, 'checked');
      lbl.appendChild(inp);
      const span = document.createElement('span');
      span.textContent = text || objName;
      lbl.appendChild(span);
      el.appendChild(lbl);
      return el;
    }

    if (cls === 'QComboBox') {
      const sel = document.createElement('select');
      sel.className = 'qt-select-inner';
      const items = getDirectChildren(widgetEl, 'item');
      if (items.length === 0) {
        const opt = document.createElement('option');
        opt.textContent = objName || 'Chọn...';
        sel.appendChild(opt);
      } else {
        items.forEach((it) => {
          const opt = document.createElement('option');
          const s = it.querySelector('string');
          opt.textContent = s ? s.textContent : 'Item';
          sel.appendChild(opt);
        });
      }
      el.appendChild(sel);
      return el;
    }

    if (cls === 'QListWidget' || cls === 'QTableWidget') {
      el.classList.add('qt-list-box');
      const cols = getDirectChildren(widgetEl, 'column');
      const items = getDirectChildren(widgetEl, 'item');
      if (cols.length > 0) {
        const header = document.createElement('div');
        header.className = 'qt-table-header';
        cols.forEach((c) => {
          const cell = document.createElement('span');
          const s = c.querySelector('string');
          cell.textContent = s ? s.textContent : 'Col';
          header.appendChild(cell);
        });
        el.appendChild(header);
      }
      if (items.length > 0) {
        items.slice(0, 8).forEach((it) => {
          const row = document.createElement('div');
          row.className = 'qt-list-row';
          const s = it.querySelector('string');
          row.textContent = s ? s.textContent : 'Item';
          el.appendChild(row);
        });
      } else if (cols.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'qt-list-placeholder';
        empty.textContent = `${cls} (${objName || 'list'})`;
        el.appendChild(empty);
      }
      return el;
    }

    if (cls === 'QProgressBar') {
      el.classList.add('qt-progress-box');
      const bar = document.createElement('div');
      bar.className = 'qt-progress-fill';
      bar.style.width = '45%';
      el.appendChild(bar);
      return el;
    }

    if (cls === 'QGroupBox') {
      el.classList.add('qt-groupbox');
      if (title) {
        const legend = document.createElement('div');
        legend.className = 'qt-groupbox-title';
        legend.textContent = title;
        el.appendChild(legend);
      }
    } else if (cls === 'QFrame') {
      el.classList.add('qt-frame');
    }

    // Handle direct layouts or child widgets
    const layouts = getDirectChildren(widgetEl, 'layout');
    if (layouts.length > 0) {
      renderLayoutInto(layouts[0], el, ctx);
    } else {
      const childWidgets = getDirectChildren(widgetEl, 'widget');
      for (const child of childWidgets) {
        const rendered = renderWidgetNode(child, ctx, false);
        if (rendered) el.appendChild(rendered);
      }
    }

    return el;
  }

  function renderLayoutInto(layoutEl, container, ctx) {
    const lClass = layoutEl.getAttribute('class') || 'QVBoxLayout';
    const wrapper = document.createElement('div');
    wrapper.className = 'qt-layout';
    if (lClass === 'QHBoxLayout') {
      wrapper.style.display = 'flex';
      wrapper.style.flexDirection = 'row';
      wrapper.style.gap = '8px';
      wrapper.style.alignItems = 'center';
    } else if (lClass === 'QGridLayout') {
      wrapper.style.display = 'grid';
      wrapper.style.gridTemplateColumns = 'repeat(auto-fit, minmax(120px, 1fr))';
      wrapper.style.gap = '8px';
    } else {
      wrapper.style.display = 'flex';
      wrapper.style.flexDirection = 'column';
      wrapper.style.gap = '8px';
    }

    for (const itemEl of getDirectChildren(layoutEl, 'item')) {
      const w = getDirectChildren(itemEl, 'widget')[0];
      if (w) {
        const node = renderWidgetNode(w, ctx, true);
        if (node) wrapper.appendChild(node);
      }
      const subLayout = getDirectChildren(itemEl, 'layout')[0];
      if (subLayout) {
        const subBox = document.createElement('div');
        renderLayoutInto(subLayout, subBox, ctx);
        wrapper.appendChild(subBox);
      }
    }
    container.appendChild(wrapper);
  }

  function render(xmlText, containerEl, opts = {}) {
    containerEl.innerHTML = '';
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror')) {
      containerEl.innerHTML =
        '<div class="p-4 text-danger small">File .ui không đúng định dạng XML hợp lệ.</div>';
      return;
    }

    const rootWidget = doc.querySelector('ui > widget');
    if (!rootWidget) {
      containerEl.innerHTML =
        '<div class="p-4 text-secondary small">Không tìm thấy widget gốc trong tệp .ui.</div>';
      return;
    }

    const rootProps = getPropertyMap(rootWidget);
    const rootRect = readRectProp(rootProps, 'geometry') || { x: 0, y: 0, width: 800, height: 540 };
    const winTitle =
      readStringProp(rootProps, 'windowTitle') ||
      rootWidget.getAttribute('name') ||
      opts.uiRelPath ||
      'Qt Window';
    const rootQss = extractSafeCssRules(readStringProp(rootProps, 'styleSheet'));

    const width = Math.max(320, Math.min(rootRect.width || 800, 1400));
    const height = Math.max(220, Math.min(rootRect.height || 540, 1000));

    // Scale to fit container width cleanly
    const availWidth = Math.max(320, (containerEl.clientWidth || 860) - 32);
    const scale = width > availWidth ? availWidth / width : 1;

    const frameWrap = document.createElement('div');
    frameWrap.className = 'qt-window-shell';
    frameWrap.style.width = `${Math.round(width * scale)}px`;

    const titleBar = document.createElement('div');
    titleBar.className = 'qt-window-titlebar';
    titleBar.innerHTML = `
      <div class="d-flex align-items-center gap-2 text-truncate">
        <span class="qt-win-dots"><span></span><span></span><span></span></span>
        <span class="fw-semibold text-truncate">${window.HubUI ? HubUI.escapeHtml(winTitle) : winTitle}</span>
      </div>
      <span class="small font-mono text-secondary">${width} × ${height}</span>
    `;

    const viewport = document.createElement('div');
    viewport.className = 'qt-window-viewport';
    viewport.style.height = `${Math.round(height * scale)}px`;

    const canvas = document.createElement('div');
    canvas.className = 'qt-window-canvas';
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.transform = `scale(${scale})`;
    canvas.style.transformOrigin = 'top left';
    if (rootQss) {
      canvas.style.cssText += `; ${rootQss}`;
    }

    const ctx = {
      folder: opts.folder || '',
      uiRelPath: opts.uiRelPath || ''
    };

    // If QMainWindow, render its centralwidget children directly on canvas
    const rootChildren = getDirectChildren(rootWidget, 'widget');
    const central = rootChildren.find(
      (c) => (c.getAttribute('name') || '').toLowerCase() === 'centralwidget'
    );
    const targetParent = central || rootWidget;

    const layouts = getDirectChildren(targetParent, 'layout');
    if (layouts.length > 0) {
      canvas.style.padding = '12px';
      renderLayoutInto(layouts[0], canvas, ctx);
    } else {
      const widgets = getDirectChildren(targetParent, 'widget');
      for (const w of widgets) {
        const rendered = renderWidgetNode(w, ctx, false);
        if (rendered) canvas.appendChild(rendered);
      }
    }

    viewport.appendChild(canvas);
    frameWrap.appendChild(titleBar);
    frameWrap.appendChild(viewport);
    containerEl.appendChild(frameWrap);
  }

  return { render };
})();
