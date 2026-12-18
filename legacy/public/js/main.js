// Main Showcase — Google Classroom Sticky-Note & Code Explorer Controller

(function () {
  const state = {
    repos: [],
    classColors: {},
    activeTrack: 'web', // web | app (gamemaker pending)
    activeClass: null, // null => Level 1 (#classesView), string => Level 2 (#classDetailView)
    classSearch: '',
    sidebarSearch: '',
    sidebarCollapsed: false,
    colorFilter: 'all',
    filter: 'all',
    studentFilter: 'all',
    groupByStudent: false,
    search: '',
    activeRepoId: null,
    activeMode: 'preview', // preview | resources | code | split | canva
    treeData: null,
    appResources: null,
    activeFilePath: null,
    activeFileText: '',
    expandedDirs: new Set(),
    treeFilter: ''
  };

  // Level 1: Classes View DOM
  const classesView = document.getElementById('classesView');
  const trackTabsBar = document.getElementById('trackTabsBar');
  const classesGrid = document.getElementById('classesGrid');
  const classesEmptyState = document.getElementById('classesEmptyState');
  const classSearchInput = document.getElementById('classSearchInput');
  const colorFilterBar = document.getElementById('colorFilterBar');
  const globalColorFilterSwatches = document.getElementById('globalColorFilterSwatches');
  const sourcesPathLabel = document.getElementById('sourcesPathLabel');
  const summaryStatsText = document.getElementById('summaryStatsText');
  const btnQuickSyncAll = document.getElementById('btnQuickSyncAll');

  // Level 2: Class Detail View DOM
  const classDetailView = document.getElementById('classDetailView');
  const classSidebar = document.getElementById('classSidebar');
  const classSidebarList = document.getElementById('classSidebarList');
  const sidebarClassSearch = document.getElementById('sidebarClassSearch');
  const btnBackToClassesSidebar = document.getElementById('btnBackToClassesSidebar');
  const btnCollapseSidebar = document.getElementById('btnCollapseSidebar');
  const btnExpandSidebar = document.getElementById('btnExpandSidebar');
  const mobileClassOffcanvasEl = document.getElementById('mobileClassOffcanvas');
  const mobileClassSidebarList = document.getElementById('mobileClassSidebarList');
  const mobileSidebarClassSearch = document.getElementById('mobileSidebarClassSearch');
  const btnBackToClassesMobile = document.getElementById('btnBackToClassesMobile');
  const classroomBanner = document.getElementById('classroomBanner');
  const btnBackToClasses = document.getElementById('btnBackToClasses');
  const btnAckClassUpdates = document.getElementById('btnAckClassUpdates');
  const btnAckClassUpdatesLabel = document.getElementById('btnAckClassUpdatesLabel');
  const classDetailTitle = document.getElementById('classDetailTitle');
  const classDetailMeta = document.getElementById('classDetailMeta');
  const classDetailColorSwatches = document.getElementById('classDetailColorSwatches');
  const repoGrid = document.getElementById('repoGrid');
  const emptyState = document.getElementById('emptyState');
  const searchInput = document.getElementById('searchInput');
  const filterPills = document.getElementById('filterPills');
  const studentFilterPills = document.getElementById('studentFilterPills');
  const groupByStudentToggle = document.getElementById('groupByStudentToggle');

  // Project Report Modal DOM
  const projectReportModalEl = document.getElementById('projectReportModal');
  const reportModalContent = document.getElementById('reportModalContent');
  const reportModalBadges = document.getElementById('reportModalBadges');
  const reportModalTitle = document.getElementById('reportModalTitle');
  const reportModalSub = document.getElementById('reportModalSub');
  const reportModalBody = document.getElementById('reportModalBody');
  const reportModalFooter = document.getElementById('reportModalFooter');
  let reportModalInstance = null;
  let activeReportRepoId = null;

  // Connected HTML Pages Tree Modal DOM
  const htmlPagesTreeModalEl = document.getElementById('htmlPagesTreeModal');
  const pagesTreeModalContent = document.getElementById('pagesTreeModalContent');
  const pagesTreeModalTitle = document.getElementById('pagesTreeModalTitle');
  const pagesTreeModalSub = document.getElementById('pagesTreeModalSub');
  const pagesTreeSearchInput = document.getElementById('pagesTreeSearchInput');
  const btnPagesTreeExpandAll = document.getElementById('btnPagesTreeExpandAll');
  const btnPagesTreeCollapseAll = document.getElementById('btnPagesTreeCollapseAll');
  const pagesTreeContainer = document.getElementById('pagesTreeContainer');
  let pagesTreeModalInstance = null;
  let pagesTreeRepo = null;
  let pagesTreeSearch = '';
  const pagesTreeExpandedDirs = new Set();

  // Level 3: Workspace View DOM
  const workspaceView = document.getElementById('workspaceView');
  const workspaceShell = document.getElementById('workspaceShell');
  const previewFocusFab = document.getElementById('previewFocusFab');
  const btnToggleFocusPreview = document.getElementById('btnToggleFocusPreview');
  const btnExitFocusPreview = document.getElementById('btnExitFocusPreview');
  const btnFabAdminLogin = document.getElementById('btnFabAdminLogin');
  const btnFabOpenTab = document.getElementById('btnFabOpenTab');
  const btnBackToGrid = document.getElementById('btnBackToGrid');
  const wsRepoSelect = document.getElementById('wsRepoSelect');
  const wsBranchWrap = document.getElementById('wsBranchWrap');
  const wsBranchSelect = document.getElementById('wsBranchSelect');
  const wsFolderBadge = document.getElementById('wsFolderBadge');
  const btnWsAckUpdate = document.getElementById('btnWsAckUpdate');
  const btnWsSync = document.getElementById('btnWsSync');
  const btnWsCanva = document.getElementById('btnWsCanva');
  const btnWsGithub = document.getElementById('btnWsGithub');
  const wsCodePane = document.getElementById('wsCodePane');
  const wsPreviewPane = document.getElementById('wsPreviewPane');
  const wsAppResourcePane = document.getElementById('wsAppResourcePane');
  const pyEntrySelect = document.getElementById('pyEntrySelect');
  const btnRunPythonApp = document.getElementById('btnRunPythonApp');
  const btnOpenLocalFolder = document.getElementById('btnOpenLocalFolder');
  const btnOpenLocalVsCode = document.getElementById('btnOpenLocalVsCode');
  const appRunLogWrap = document.getElementById('appRunLogWrap');
  const appRunLog = document.getElementById('appRunLog');
  const btnHideAppRunLog = document.getElementById('btnHideAppRunLog');
  const appUiVisualWrap = document.getElementById('appUiVisualWrap');
  const qtUiScreenSelect = document.getElementById('qtUiScreenSelect');
  const qtUiCanvasStage = document.getElementById('qtUiCanvasStage');
  const btnViewSelectedUiXml = document.getElementById('btnViewSelectedUiXml');
  const btnOpenSelectedUiDesigner = document.getElementById('btnOpenSelectedUiDesigner');
  const appResourcesSections = document.getElementById('appResourcesSections');
  const wsCanvaPane = document.getElementById('wsCanvaPane');
  const canvaUrlDisplay = document.getElementById('canvaUrlDisplay');
  const btnOpenCanvaNewTab = document.getElementById('btnOpenCanvaNewTab');
  const canvaIframe = document.getElementById('canvaIframe');
  const canvaEmptyState = document.getElementById('canvaEmptyState');
  const fileTreeContainer = document.getElementById('fileTreeContainer');
  const treeSearchInput = document.getElementById('treeSearchInput');
  const treeStatsLabel = document.getElementById('treeStatsLabel');
  const btnCollapseAll = document.getElementById('btnCollapseAll');
  const currentFilePathEl = document.getElementById('currentFilePath');
  const currentFileSizeEl = document.getElementById('currentFileSize');
  const btnCopyCode = document.getElementById('btnCopyCode');
  const btnOpenRaw = document.getElementById('btnOpenRaw');
  const codeViewerContent = document.getElementById('codeViewerContent');
  const htmlPageSelect = document.getElementById('htmlPageSelect');
  const previewStage = document.getElementById('previewStage');
  const previewIframe = document.getElementById('previewIframe');
  const previewEmptyState = document.getElementById('previewEmptyState');
  const btnReloadPreview = document.getElementById('btnReloadPreview');
  const btnQuickAdminMenu = document.getElementById('btnQuickAdminMenu');
  const quickAuthDropdownMenu = document.getElementById('quickAuthDropdownMenu');
  const btnOpenNewTab = document.getElementById('btnOpenNewTab');
  const btnSwitchToCodeFromEmpty = document.getElementById('btnSwitchToCodeFromEmpty');

  function getClassColor(className) {
    return HubUI.resolveClassColor(className, state.classColors);
  }

  function renderSwatchesHtml(activeColor, dataAttrName, extraAttr = '') {
    return HubUI.NOTE_COLORS.map(
      (c) =>
        `<button type="button" class="note-swatch-btn ${activeColor === c.key ? 'active' : ''}" data-color="${c.key}" ${dataAttrName}="${c.key}" ${extraAttr} title="${HubUI.escapeHtml(c.label)}" aria-label="${HubUI.escapeHtml(c.label)}"></button>`
    ).join('');
  }

  async function loadRepos() {
    try {
      const data = await HubAPI.getRepos();
      state.repos = data.repos || [];
      state.classColors = {
        ...HubUI.loadLocalClassColors(),
        ...(data.classColors || {})
      };
      HubUI.saveLocalClassColors(state.classColors);
      if (data.sourcesDir) {
        sourcesPathLabel.textContent = data.sourcesDir;
      }
      renderGlobalSummary();
      renderTrackTabs();
      renderGlobalColorFilters();
      renderWorkspaceSelect();
      handleUrlParams();
      if (!state.activeRepoId) {
        if (state.activeClass) {
          showClassDetail(state.activeClass, false);
        } else {
          showClassesView(false);
        }
      }
    } catch (err) {
      HubUI.toast(`Không tải được danh sách repo: ${err.message}`, 'error');
    }
  }

  function renderGlobalSummary() {
    const classSet = new Set(state.repos.map((r) => (r.category || 'Chung').trim()));
    const studentSet = new Set(
      state.repos.map((r) => (r.studentName || r.title || r.author || 'Chưa phân loại').trim())
    );
    summaryStatsText.textContent = `${classSet.size} lớp • ${studentSet.size} học viên • ${state.repos.length} bài Git`;
  }

  function renderGlobalColorFilters() {
    const allBtn = colorFilterBar.querySelector('[data-color-filter="all"]');
    if (allBtn) {
      allBtn.classList.toggle('active', state.colorFilter === 'all');
    }
    globalColorFilterSwatches.innerHTML = renderSwatchesHtml(
      state.colorFilter === 'all' ? '' : state.colorFilter,
      'data-color-filter'
    );
  }

  function getReposByTrack(trackKey = state.activeTrack) {
    return state.repos.filter((r) => (r.track || 'web') === trackKey);
  }

  function renderTrackTabs() {
    if (!trackTabsBar) return;
    trackTabsBar.innerHTML = HubUI.TRACKS.map((t) => {
      const reposInTrack = getReposByTrack(t.key);
      const classCount = new Set(reposInTrack.map((r) => (r.category || 'Chung').trim())).size;
      const isActive = state.activeTrack === t.key && !t.disabled;
      const badgeText = t.disabled ? 'Pending' : `${classCount} lớp`;
      return `
        <button
          type="button"
          class="track-tab-btn ${isActive ? 'active' : ''}"
          data-select-track="${HubUI.escapeHtml(t.key)}"
          role="tab"
          aria-selected="${isActive ? 'true' : 'false'}"
          ${t.disabled ? 'disabled title="Nhánh GameMaker đang tạm pending"' : ''}
        >
          <i class="bi ${t.icon} fs-5"></i>
          <span class="text-start">
            <span class="d-block font-hand fs-5 lh-1">${HubUI.escapeHtml(t.label)}</span>
            <span class="track-tab-sub">${HubUI.escapeHtml(t.sub)}</span>
          </span>
          <span class="track-count-badge ms-1">${HubUI.escapeHtml(badgeText)}</span>
        </button>
      `;
    }).join('');
  }

  function getClassSummaries() {
    const map = new Map();
    getReposByTrack(state.activeTrack).forEach((repo) => {
      const cls = (repo.category || 'Chung').trim();
      if (!map.has(cls)) {
        map.set(cls, {
          name: cls,
          color: getClassColor(cls),
          repos: [],
          students: new Set(),
          clonedCount: 0,
          canvaCount: 0,
          updatedCount: 0
        });
      }
      const entry = map.get(cls);
      entry.repos.push(repo);
      entry.students.add((repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim());
      if (repo.status === 'cloned') entry.clonedCount++;
      if (repo.canvaUrl) entry.canvaCount++;
      if (repo.hasUnreadUpdate) entry.updatedCount++;
    });

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        studentList: Array.from(entry.students).sort((a, b) =>
          a.localeCompare(b, 'vi', { sensitivity: 'base' })
        )
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }));
  }

  function renderClassesGrid() {
    const q = state.classSearch.trim().toLowerCase();
    const classes = getClassSummaries().filter((cls) => {
      if (state.colorFilter !== 'all' && cls.color !== state.colorFilter) return false;
      if (!q) return true;
      return (
        cls.name.toLowerCase().includes(q) ||
        cls.studentList.some((s) => s.toLowerCase().includes(q)) ||
        cls.repos.some(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.author.toLowerCase().includes(q) ||
            r.folder.toLowerCase().includes(q)
        )
      );
    });

    if (classes.length === 0) {
      classesGrid.innerHTML = '';
      classesEmptyState.classList.remove('d-none');
      return;
    }

    classesEmptyState.classList.add('d-none');
    classesGrid.innerHTML = classes
      .map((cls) => {
        const previewAvatars = cls.studentList.slice(0, 5);
        const extraCount = Math.max(0, cls.studentList.length - previewAvatars.length);
        const studentPreviewNames =
          cls.studentList.slice(0, 4).join(', ') +
          (cls.studentList.length > 4 ? ` +${cls.studentList.length - 4}` : '');

        return `
          <div class="col-12 col-md-6 col-xl-4">
            <article class="class-note-card note-${HubUI.escapeHtml(cls.color)}" data-open-class="${HubUI.escapeHtml(cls.name)}" tabindex="0" role="button" aria-label="Mở lớp ${HubUI.escapeHtml(cls.name)}">
              <div class="class-note-cover">
                <div class="d-flex align-items-start justify-content-between gap-2">
                  <div>
                    <span class="small font-mono text-secondary">CLASSROOM</span>
                    <h2 class="h2 mb-0">${HubUI.escapeHtml(cls.name)}</h2>
                  </div>
                  <div class="d-flex flex-column align-items-end gap-1">
                    <span class="status-pill status-cloned">${cls.clonedCount}/${cls.repos.length} cloned</span>
                    ${
                      cls.updatedCount > 0
                        ? `<span class="update-pill" title="Có ${cls.updatedCount} bài vừa thay đổi sau khi clone/pull"><span class="pulse-dot"></span>${cls.updatedCount} mới</span>`
                        : ''
                    }
                  </div>
                </div>
                <div class="small text-secondary font-mono mt-2">
                  ${cls.studentList.length} thành viên • ${cls.repos.length} Git • ${cls.canvaCount} Canva
                </div>
              </div>

              <div class="class-note-body">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-3">
                  <div class="avatar-stack">
                    ${previewAvatars
                      .map(
                        (s) =>
                          `<span class="mini-avatar" title="${HubUI.escapeHtml(s)}">${HubUI.escapeHtml(HubUI.studentInitial(s))}</span>`
                      )
                      .join('')}
                    ${
                      extraCount > 0
                        ? `<span class="mini-avatar mini-avatar-more">+${extraCount}</span>`
                        : ''
                    }
                  </div>
                  <span class="small fw-semibold text-primary d-inline-flex align-items-center gap-1">
                    <span>Vào lớp</span>
                    <i class="bi bi-arrow-right"></i>
                  </span>
                </div>

                <div class="small text-secondary mb-3 flex-grow-1 text-truncate" title="${HubUI.escapeHtml(cls.studentList.join(', '))}">
                  <i class="bi bi-people me-1"></i>${HubUI.escapeHtml(studentPreviewNames || 'Chưa có thành viên')}
                </div>

                <div class="d-flex align-items-center justify-content-between pt-2 border-top border-secondary border-opacity-25">
                  <span class="small text-secondary font-hand">Đổi màu note:</span>
                  <div class="note-swatches" data-stop-card-click="true">
                    ${renderSwatchesHtml(
                      cls.color,
                      'data-set-class-color',
                      `data-class-name="${HubUI.escapeHtml(cls.name)}"`
                    )}
                  </div>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join('');
  }

  function showClassesView(updateUrl = true) {
    state.activeClass = null;
    state.activeRepoId = null;
    state.studentFilter = 'all';
    state.filter = 'all';
    state.search = '';
    searchInput.value = '';

    workspaceView.classList.add('d-none');
    classDetailView.classList.add('d-none');
    classesView.classList.remove('d-none');
    previewIframe.src = 'about:blank';
    canvaIframe.src = 'about:blank';

    renderTrackTabs();
    renderGlobalColorFilters();
    renderClassesGrid();
    if (updateUrl) updateUrlParams();
  }

  function showClassDetail(className, updateUrl = true) {
    state.activeClass = className;
    state.activeRepoId = null;

    classesView.classList.add('d-none');
    workspaceView.classList.add('d-none');
    document.body.classList.remove('in-workspace');
    setFocusPreviewMode(false);
    classDetailView.classList.remove('d-none');
    previewIframe.src = 'about:blank';
    canvaIframe.src = 'about:blank';

    renderClassSidebar();
    renderClassDetailBanner();
    renderClassDetailCounts();
    renderStudentPills();
    renderClassReposGrid();

    if (updateUrl) updateUrlParams();
  }

  function renderClassSidebar() {
    const q = state.sidebarSearch.trim().toLowerCase();
    const classes = getClassSummaries().filter((cls) => {
      if (!q) return true;
      return (
        cls.name.toLowerCase().includes(q) ||
        cls.studentList.some((s) => s.toLowerCase().includes(q))
      );
    });

    const buildListHtml = (isMobile) => {
      if (classes.length === 0) {
        return '<div class="p-3 text-secondary small text-center">Không tìm thấy lớp phù hợp.</div>';
      }
      return classes
        .map((cls) => {
          const isActive = cls.name === state.activeClass;
          const dismissAttr = isMobile ? 'data-bs-dismiss="offcanvas"' : '';
          return `
            <button
              type="button"
              class="class-sidebar-item note-${HubUI.escapeHtml(cls.color)} ${isActive ? 'active' : ''}"
              data-switch-class="${HubUI.escapeHtml(cls.name)}"
              ${dismissAttr}
              aria-current="${isActive ? 'true' : 'false'}"
            >
              <span class="class-sidebar-dot">${HubUI.escapeHtml(HubUI.studentInitial(cls.name))}</span>
              <span class="flex-grow-1 min-w-0">
                <span class="d-block font-hand fs-5 lh-sm text-truncate">${HubUI.escapeHtml(cls.name)}</span>
                <span class="d-block small text-secondary font-mono text-truncate" style="font-size: 0.72rem;">
                  ${cls.studentList.length} bạn • ${cls.repos.length} Git${cls.canvaCount ? ` • ${cls.canvaCount} Canva` : ''}
                </span>
              </span>
              ${
                cls.updatedCount > 0
                  ? `<span class="sidebar-update-count" title="${cls.updatedCount} bài có thay đổi mới">${cls.updatedCount}</span>`
                  : ''
              }
            </button>
          `;
        })
        .join('');
    };

    if (classSidebarList) {
      classSidebarList.innerHTML = buildListHtml(false);
    }
    if (mobileClassSidebarList) {
      mobileClassSidebarList.innerHTML = buildListHtml(true);
    }
  }

  function applySidebarCollapsedState() {
    if (!classSidebar || !btnExpandSidebar) return;
    classSidebar.classList.toggle('collapsed', state.sidebarCollapsed);
    btnExpandSidebar.classList.toggle('d-none', !state.sidebarCollapsed);
    btnExpandSidebar.classList.toggle('d-lg-inline-flex', state.sidebarCollapsed);
  }

  function getReposInActiveClass() {
    if (!state.activeClass) return [];
    return getReposByTrack(state.activeTrack).filter(
      (r) => (r.category || 'Chung').trim() === state.activeClass
    );
  }

  function renderClassDetailBanner() {
    const cls = state.activeClass;
    const color = getClassColor(cls);
    const items = getReposInActiveClass();
    const students = new Set(
      items.map((r) => (r.studentName || r.title || r.author || 'Chưa phân loại').trim())
    );
    const canvaCount = items.filter((r) => Boolean(r.canvaUrl)).length;
    const updatedCount = items.filter((r) => Boolean(r.hasUnreadUpdate)).length;
    const trackInfo = HubUI.trackMeta(state.activeTrack);

    classroomBanner.className = `classroom-banner note-${color} mb-4`;
    classDetailTitle.innerHTML = `Lớp ${HubUI.escapeHtml(cls)} <span class="ms-2 align-middle">${HubUI.trackBadge(trackInfo.key)}</span>${
      updatedCount > 0
        ? ` <span class="update-pill align-middle ms-1"><span class="pulse-dot"></span>${updatedCount} bài mới cập nhật</span>`
        : ''
    }`;
    classDetailMeta.textContent = `${students.size} thành viên • ${items.length} dự án Git • ${canvaCount} link Canva`;
    if (btnAckClassUpdates && btnAckClassUpdatesLabel) {
      btnAckClassUpdates.classList.toggle('d-none', updatedCount === 0);
      btnAckClassUpdates.classList.toggle('d-inline-flex', updatedCount > 0);
      btnAckClassUpdatesLabel.textContent = `Đã check cả lớp (${updatedCount})`;
    }
    classDetailColorSwatches.innerHTML = renderSwatchesHtml(
      color,
      'data-set-class-color',
      `data-class-name="${HubUI.escapeHtml(cls)}"`
    );
  }

  function renderClassDetailCounts() {
    const items = getReposInActiveClass();
    const total = items.length;
    const updated = items.filter((r) => Boolean(r.hasUnreadUpdate)).length;
    const cloned = items.filter((r) => r.status === 'cloned').length;
    const pending = total - cloned;
    const withCanva = items.filter((r) => Boolean(r.canvaUrl)).length;

    document.getElementById('countAll').textContent = total;
    const countUpdatedEl = document.getElementById('countUpdated');
    if (countUpdatedEl) countUpdatedEl.textContent = updated;
    document.getElementById('countCloned').textContent = cloned;
    document.getElementById('countPending').textContent = pending;
    document.getElementById('countCanva').textContent = withCanva;

    filterPills.querySelectorAll('.filter-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.filter === state.filter);
    });
  }

  function renderStudentPills() {
    const scopedRepos = getReposInActiveClass();
    const counts = new Map();
    scopedRepos.forEach((r) => {
      const name = (r.studentName || r.title || r.author || 'Chưa phân loại').trim();
      counts.set(name, (counts.get(name) || 0) + 1);
    });

    if (state.studentFilter !== 'all' && !counts.has(state.studentFilter)) {
      state.studentFilter = 'all';
    }

    const students = Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'vi', { sensitivity: 'base' })
    );

    studentFilterPills.innerHTML = [
      `<button type="button" class="filter-pill ${state.studentFilter === 'all' ? 'active' : ''}" data-student="all">Tất cả bạn (${scopedRepos.length})</button>`,
      ...students.map(
        ([name, count]) =>
          `<button type="button" class="filter-pill ${state.studentFilter === name ? 'active' : ''}" data-student="${HubUI.escapeHtml(name)}">${HubUI.escapeHtml(name)} (${count})</button>`
      )
    ].join('');
  }

  function getFilteredClassRepos() {
    const q = state.search.trim().toLowerCase();
    return getReposInActiveClass().filter((repo) => {
      const student = (repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim();
      if (state.studentFilter !== 'all' && student !== state.studentFilter) return false;
      if (state.filter === 'updated' && !repo.hasUnreadUpdate) return false;
      if (state.filter === 'cloned' && repo.status !== 'cloned') return false;
      if (state.filter === 'pending' && repo.status === 'cloned') return false;
      if (state.filter === 'has-canva' && !repo.canvaUrl) return false;
      if (!q) return true;
      return (
        repo.title.toLowerCase().includes(q) ||
        student.toLowerCase().includes(q) ||
        repo.author.toLowerCase().includes(q) ||
        repo.folder.toLowerCase().includes(q) ||
        repo.url.toLowerCase().includes(q) ||
        (repo.canvaUrl || '').toLowerCase().includes(q) ||
        (repo.description || '').toLowerCase().includes(q)
      );
    });
  }

  function buildRepoCardHtml(repo) {
    const isCloned = repo.status === 'cloned' && repo.existsOnDisk;
    const isApp = (repo.track || 'web') === 'app';
    const htmlCount = (repo.htmlFiles || []).length;
    const pyCount = repo.pyCount || 0;
    const uiCount = repo.uiCount || 0;
    const student = (repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim();
    const cls = (repo.category || 'Chung').trim();
    const noteColor = getClassColor(cls);
    const hasCanva = Boolean(repo.canvaUrl);
    const commitInfo = repo.lastCommit
      ? `<span class="text-secondary small font-mono text-truncate" title="${HubUI.escapeHtml(repo.lastCommit.message)}"><i class="bi bi-git me-1"></i>${HubUI.escapeHtml(repo.lastCommit.hash)}</span>`
      : `<span class="text-secondary small">${HubUI.formatDateTime(repo.lastSyncedAt)}</span>`;

    const primaryLabel = isApp ? 'Tài nguyên & Chạy' : 'Giao diện';
    const primaryMode = isApp ? 'resources' : 'preview';
    const fileStatsLabel = isApp
      ? `${repo.fileCount || 0} files (${pyCount} .py, ${uiCount} .ui)`
      : `${repo.fileCount || 0} files (${htmlCount} HTML)`;

    const actionButtons = isCloned
      ? `
        <button type="button" class="btn btn-sm btn-accent flex-grow-1 d-inline-flex align-items-center justify-content-center gap-1" data-action="open" data-id="${HubUI.escapeHtml(repo.id)}" data-mode="${primaryMode}">
          <i class="bi ${isApp ? 'bi-box-seam' : 'bi-play-fill'}"></i>
          <span>${primaryLabel}</span>
        </button>
        <button type="button" class="btn btn-sm btn-surface flex-grow-1 d-inline-flex align-items-center justify-content-center gap-1" data-action="open" data-id="${HubUI.escapeHtml(repo.id)}" data-mode="code">
          <i class="bi bi-code-slash"></i>
          <span>Mã nguồn</span>
        </button>
      `
      : `
        <button type="button" class="btn btn-sm btn-accent flex-grow-1 d-inline-flex align-items-center justify-content-center gap-1" data-action="clone" data-id="${HubUI.escapeHtml(repo.id)}">
          <i class="bi bi-cloud-download"></i>
          <span>Clone về máy</span>
        </button>
      `;

    const canvaRow = hasCanva
      ? `
        <button type="button" class="canva-chip" data-action="open" data-id="${HubUI.escapeHtml(repo.id)}" data-mode="canva" title="Xem thiết kế Canva">
          <i class="bi bi-easel2"></i>
          <span>Xem Canva</span>
        </button>
        <a href="${HubUI.escapeHtml(repo.canvaUrl)}" target="_blank" rel="noopener" class="small text-primary text-decoration-none font-mono" title="Mở link Canva ở tab mới">
          <i class="bi bi-box-arrow-up-right"></i>
        </a>
      `
      : `
        <span class="canva-chip-empty" title="Chưa gắn link Canva">
          <i class="bi bi-easel2"></i>
          <span>Chưa có Canva</span>
        </span>
      `;

    const hasUpdate = Boolean(repo.hasUnreadUpdate);
    const updateBarHtml = hasUpdate
      ? `
        <div class="update-note-bar">
          <span class="d-inline-flex align-items-center gap-1 text-truncate" title="${HubUI.escapeHtml(repo.lastChangeNote || 'Có thay đổi mới sau khi đồng bộ')}">
            <span class="update-pill border-0 p-0 bg-transparent"><span class="pulse-dot"></span></span>
            <span class="text-truncate fw-medium">${HubUI.escapeHtml(repo.lastChangeNote || 'Có thay đổi mới')}</span>
          </span>
          <button type="button" class="btn-ack-check" data-action="ack-update" data-id="${HubUI.escapeHtml(repo.id)}" title="Đánh dấu đã kiểm tra thay đổi này">
            <i class="bi bi-check2"></i> Đã check
          </button>
        </div>
      `
      : '';

    return `
      <div class="col-12 col-md-6 col-xl-4">
        <article
          class="repo-card note-accent-card note-${HubUI.escapeHtml(noteColor)} ${hasUpdate ? 'has-update' : ''} is-clickable p-3 p-lg-4"
          data-repo-id="${HubUI.escapeHtml(repo.id)}"
          tabindex="0"
          role="button"
          aria-label="Xem báo cáo chi tiết dự án ${HubUI.escapeHtml(repo.title)}"
          title="Nhấn vào ô để xem báo cáo chi tiết dự án"
        >
          ${updateBarHtml}
          <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="category-chip note-colored note-${HubUI.escapeHtml(noteColor)}">${HubUI.escapeHtml(cls)}</span>
              <span class="small fw-semibold"><i class="bi bi-person me-1"></i>${HubUI.escapeHtml(student)}</span>
            </div>
            ${HubUI.statusBadge(repo.status)}
          </div>

          <h2 class="h3 mb-1 text-truncate" title="${HubUI.escapeHtml(repo.title)}">
            ${HubUI.escapeHtml(repo.title)}
          </h2>
          <div class="text-secondary small mb-2 d-flex align-items-center gap-2 font-mono">
            <span><i class="bi bi-github me-1"></i>${HubUI.escapeHtml(repo.author || 'N/A')}</span>
          </div>

          <p class="text-secondary small mb-3 flex-grow-1">
            ${HubUI.escapeHtml(repo.description || 'Chưa có mô tả cho dự án này.')}
          </p>

          <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
            <div class="folder-chip" title="sources/${HubUI.escapeHtml(repo.folder)}">
              <i class="bi bi-folder2"></i>
              <span>sources/${HubUI.escapeHtml(repo.folder)}</span>
            </div>
            ${canvaRow}
          </div>

          <div class="d-flex align-items-center justify-content-between border-top pt-2 mb-3 small text-secondary font-mono">
            <span><i class="bi bi-files me-1"></i>${fileStatsLabel}</span>
            ${commitInfo}
          </div>

          <div class="d-flex align-items-center gap-2">
            ${actionButtons}
            <a href="${HubUI.escapeHtml(repo.url)}" target="_blank" rel="noopener" class="btn btn-sm btn-surface" title="Mở kho GitHub">
              <i class="bi bi-github"></i>
            </a>
          </div>
        </article>
      </div>
    `;
  }

  function renderClassReposGrid() {
    const list = getFilteredClassRepos();
    if (list.length === 0) {
      repoGrid.innerHTML = '';
      emptyState.classList.remove('d-none');
      return;
    }

    emptyState.classList.add('d-none');

    if (!state.groupByStudent) {
      repoGrid.innerHTML = `<div class="row g-3 g-lg-4">${list.map(buildRepoCardHtml).join('')}</div>`;
      return;
    }

    const groups = new Map();
    list.forEach((repo) => {
      const student = (repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim();
      if (!groups.has(student)) groups.set(student, []);
      groups.get(student).push(repo);
    });

    const sortedGroups = Array.from(groups.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'vi', { sensitivity: 'base' })
    );

    const noteColor = getClassColor(state.activeClass);

    repoGrid.innerHTML = sortedGroups
      .map(([student, items]) => {
        const canvaCount = items.filter((i) => Boolean(i.canvaUrl)).length;
        return `
          <section class="student-group-section">
            <div class="student-group-header">
              <div class="d-flex align-items-center gap-2">
                <span class="student-avatar note-${HubUI.escapeHtml(noteColor)}" style="background-color: var(--note-bg);">${HubUI.escapeHtml(HubUI.studentInitial(student))}</span>
                <div>
                  <h2 class="h4 mb-0">${HubUI.escapeHtml(student)}</h2>
                  <div class="small text-secondary font-mono">
                    ${items.length} dự án Git • ${canvaCount > 0 ? `${canvaCount} link Canva` : 'Chưa có link Canva'}
                  </div>
                </div>
              </div>
            </div>
            <div class="row g-3 g-lg-4">
              ${items.map(buildRepoCardHtml).join('')}
            </div>
          </section>
        `;
      })
      .join('');
  }

  async function changeClassColor(className, color) {
    // Apply immediately in UI & localStorage so color switching works instantaneously
    state.classColors = { ...state.classColors, [className]: color };
    HubUI.saveLocalClassColors(state.classColors);

    if (state.activeClass) {
      renderClassSidebar();
      if (state.activeClass === className) {
        renderClassDetailBanner();
        renderClassReposGrid();
      }
    } else {
      renderClassesGrid();
    }

    try {
      const res = await HubAPI.setClassColor(className, color);
      if (res && res.classColors) {
        state.classColors = { ...state.classColors, ...res.classColors };
        HubUI.saveLocalClassColors(state.classColors);
      }
      HubUI.toast(`Đã đổi màu giấy note cho lớp ${className}.`);
    } catch {
      // Server may not have been restarted yet; localStorage already preserved the choice
      HubUI.toast(`Đã đổi màu giấy note cho lớp ${className} (lưu trên trình duyệt).`, 'info');
    }
  }

  function renderWorkspaceSelect() {
    wsRepoSelect.innerHTML = state.repos
      .map(
        (r) =>
          `<option value="${HubUI.escapeHtml(r.id)}">[${HubUI.escapeHtml(r.category || 'Chung')}] ${HubUI.escapeHtml(r.title)} (${HubUI.escapeHtml(r.folder)})</option>`
      )
      .join('');
    if (state.activeRepoId) {
      wsRepoSelect.value = state.activeRepoId;
    }
  }

  function updateUrlParams() {
    const url = new URL(window.location.href);
    url.searchParams.delete('track');
    url.searchParams.delete('class');
    url.searchParams.delete('repo');
    url.searchParams.delete('mode');

    if (state.activeTrack && state.activeTrack !== 'web') {
      url.searchParams.set('track', state.activeTrack);
    }
    if (state.activeRepoId) {
      if (state.activeClass) url.searchParams.set('class', state.activeClass);
      url.searchParams.set('repo', state.activeRepoId);
      url.searchParams.set('mode', state.activeMode || 'preview');
    } else if (state.activeClass) {
      url.searchParams.set('class', state.activeClass);
    }
    window.history.replaceState({}, '', url.toString());
  }

  function handleUrlParams() {
    const url = new URL(window.location.href);
    const trackParam = url.searchParams.get('track');
    const classParam = url.searchParams.get('class');
    const repoId = url.searchParams.get('repo');
    const mode = url.searchParams.get('mode');

    if (trackParam === 'web' || trackParam === 'app') {
      state.activeTrack = trackParam;
    }

    if (classParam) {
      state.activeClass = classParam;
    }

    if (repoId && state.repos.some((r) => r.id === repoId)) {
      const found = state.repos.find((r) => r.id === repoId);
      if (found) {
        state.activeTrack = (found.track || 'web') === 'app' ? 'app' : 'web';
        if (!state.activeClass) {
          state.activeClass = (found.category || 'Chung').trim();
        }
      }
      const fallbackMode = found && (found.track || 'web') === 'app' ? 'resources' : 'preview';
      openWorkspace(repoId, mode || fallbackMode);
    }
  }

  function configureWorkspaceTabsForTrack(track) {
    const normalized = track === 'app' ? 'app' : 'web';
    document.querySelectorAll('#wsModeSwitch button').forEach((btn) => {
      const only = btn.dataset.trackOnly;
      if (!only) {
        btn.classList.remove('d-none');
      } else if (only === normalized) {
        btn.classList.remove('d-none');
      } else {
        btn.classList.add('d-none');
      }
    });
  }

  async function openWorkspace(repoId, mode, initialHtmlFile = null) {
    const repo = state.repos.find((r) => r.id === repoId);
    if (!repo) return;

    const repoTrack = (repo.track || 'web') === 'app' ? 'app' : 'web';
    const resolvedMode =
      mode ||
      (repoTrack === 'app' ? 'resources' : 'preview');

    state.activeRepoId = repoId;
    state.activeTrack = repoTrack;
    state.activeClass = (repo.category || 'Chung').trim();
    state.activeFilePath = null;
    state.activeFileText = '';
    state.appResources = null;
    state.authHints = null;
    state.expandedDirs.clear();
    treeSearchInput.value = '';
    state.treeFilter = '';
    appRunLogWrap.classList.add('d-none');
    appRunLog.textContent = '';

    classesView.classList.add('d-none');
    classDetailView.classList.add('d-none');
    workspaceView.classList.remove('d-none');
    document.body.classList.add('in-workspace');
    setFocusPreviewMode(false);

    wsRepoSelect.value = repoId;
    wsFolderBadge.innerHTML = `<i class="bi bi-folder2"></i><span>sources/${HubUI.escapeHtml(repo.folder)}</span>`;
    btnWsGithub.href = repo.url;
    if (btnWsAckUpdate) {
      const hasUpd = Boolean(repo.hasUnreadUpdate);
      btnWsAckUpdate.classList.toggle('d-none', !hasUpd);
      btnWsAckUpdate.classList.toggle('d-inline-flex', hasUpd);
    }
    setupCanvaPane(repo);
    configureWorkspaceTabsForTrack(repoTrack);

    const safeMode =
      repoTrack === 'app' && (resolvedMode === 'preview' || resolvedMode === 'split')
        ? 'resources'
        : repoTrack === 'web' && resolvedMode === 'resources'
        ? 'preview'
        : resolvedMode;

    setWorkspaceMode(safeMode);
    updateUrlParams();

    fileTreeContainer.innerHTML = '<div class="p-3 text-secondary small">Đang tải cây thư mục...</div>';
    codeViewerContent.innerHTML =
      '<div class="h-100 d-flex flex-column align-items-center justify-content-center text-secondary p-4 text-center"><i class="bi bi-folder2-open fs-1 mb-2 opacity-50"></i><p class="mb-0">Chọn một tệp ở cây thư mục bên trái để đọc mã nguồn.</p></div>';
    currentFilePathEl.textContent = 'Chọn một file để xem mã nguồn';
    currentFileSizeEl.classList.add('d-none');
    btnCopyCode.classList.add('d-none');
    btnOpenRaw.classList.add('d-none');

    try {
      const [treeRes, resourcesRes] = await Promise.all([
        HubAPI.getTree(repoId),
        repoTrack === 'app' ? HubAPI.getResources(repoId) : Promise.resolve(null)
      ]);

      loadWorkspaceBranches(repo);

      state.treeData = treeRes;
      treeStatsLabel.textContent = `${treeRes.fileCount} files • ${HubUI.formatBytes(treeRes.totalBytes)}`;

      (treeRes.tree || []).forEach((node) => {
        if (node.type === 'dir') state.expandedDirs.add(node.path);
      });

      renderFileTree();
      if (repoTrack === 'web') {
        populateHtmlSelector(treeRes);
        if (initialHtmlFile && (treeRes.htmlFiles || []).includes(initialHtmlFile)) {
          htmlPageSelect.value = initialHtmlFile;
          loadPreviewPage(repo.folder, initialHtmlFile);
        }
      } else if (resourcesRes) {
        state.appResources = resourcesRes;
        renderAppResources(resourcesRes);
      }

      const initialFile =
        (initialHtmlFile && (treeRes.htmlFiles || []).includes(initialHtmlFile) ? initialHtmlFile : null) ||
        (resourcesRes && resourcesRes.defaultPythonEntry) ||
        treeRes.defaultEntry ||
        findFirstFile(treeRes.tree || []);
      if (initialFile) {
        loadFileContent(initialFile);
      }
    } catch (err) {
      HubUI.toast(`Không tải được mã nguồn: ${err.message}`, 'error');
    }
  }

  function renderAppResources(data) {
    const pyFiles = data.pythonFiles || [];
    const uiFiles = data.uiFiles || [];
    const images = data.images || [];
    const stylesAndData = data.stylesAndData || [];

    // Populate Visual Qt .ui Screen Preview if .ui files exist
    if (uiFiles.length > 0 && appUiVisualWrap && qtUiScreenSelect) {
      appUiVisualWrap.classList.remove('d-none');
      qtUiScreenSelect.innerHTML = uiFiles
        .map((u) => `<option value="${HubUI.escapeHtml(u.path)}">${HubUI.escapeHtml(u.path)}</option>`)
        .join('');
      renderSelectedQtUiPreview(uiFiles[0].path);
    } else if (appUiVisualWrap) {
      appUiVisualWrap.classList.add('d-none');
      if (qtUiCanvasStage) qtUiCanvasStage.innerHTML = '';
    }

    if (pyFiles.length > 0) {
      pyEntrySelect.disabled = false;
      btnRunPythonApp.disabled = false;
      pyEntrySelect.innerHTML = pyFiles
        .map(
          (f) =>
            `<option value="${HubUI.escapeHtml(f.path)}">${HubUI.escapeHtml(f.path)}${f.hasMain ? ' (main)' : ''}</option>`
        )
        .join('');
      if (data.defaultPythonEntry) pyEntrySelect.value = data.defaultPythonEntry;
    } else {
      pyEntrySelect.disabled = true;
      btnRunPythonApp.disabled = true;
      pyEntrySelect.innerHTML = '<option value="">Không có tệp .py</option>';
    }

    const uiHtml =
      uiFiles.length > 0
        ? `<div class="row g-3">${uiFiles
            .map(
              (ui) => `
              <div class="col-12 col-md-6 col-xl-4">
                <div class="ui-file-card">
                  <div class="d-flex align-items-start justify-content-between gap-2">
                    <div class="min-w-0">
                      <div class="font-mono fw-semibold text-truncate" title="${HubUI.escapeHtml(ui.path)}">${HubUI.escapeHtml(ui.name)}</div>
                      <div class="small text-secondary font-mono text-truncate">${HubUI.escapeHtml(ui.path)}</div>
                    </div>
                    <span class="badge bg-light text-dark border font-mono">${ui.widgetCount} widgets</span>
                  </div>
                  ${
                    ui.windowTitle || ui.windowClass
                      ? `<div class="small text-secondary">${ui.windowClass ? `Class: <code>${HubUI.escapeHtml(ui.windowClass)}</code>` : ''} ${ui.windowTitle ? `• Title: "${HubUI.escapeHtml(ui.windowTitle)}"` : ''}</div>`
                      : ''
                  }
                  ${
                    ui.topWidgets && ui.topWidgets.length > 0
                      ? `<div class="d-flex flex-wrap gap-1">${ui.topWidgets
                          .map(
                            (w) =>
                              `<span class="folder-chip" style="font-size: 0.7rem;">${HubUI.escapeHtml(w.name)} ×${w.count}</span>`
                          )
                          .join('')}</div>`
                      : ''
                  }
                  <div class="d-flex align-items-center gap-2 mt-auto pt-2">
                    <button type="button" class="btn btn-sm btn-accent flex-grow-1" data-app-preview-ui="${HubUI.escapeHtml(ui.path)}">
                      <i class="bi bi-eye me-1"></i>Xem trên web
                    </button>
                    <button type="button" class="btn btn-sm btn-surface" data-app-open-ui="${HubUI.escapeHtml(ui.path)}" title="Mở bằng Qt Designer">
                      <i class="bi bi-window"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-surface" data-app-view-file="${HubUI.escapeHtml(ui.path)}" title="Xem mã XML">
                      XML
                    </button>
                  </div>
                </div>
              </div>`
            )
            .join('')}</div>`
        : '<div class="text-secondary small">Dự án này chưa có file giao diện Qt Designer (<code>.ui</code>).</div>';

    const imagesHtml =
      images.length > 0
        ? `<div class="row g-3">${images
            .map(
              (img) => `
              <div class="col-6 col-sm-4 col-md-3 col-xl-2">
                <div class="asset-thumb-card" data-app-view-file="${HubUI.escapeHtml(img.path)}" title="Bấm để xem lớn: ${HubUI.escapeHtml(img.path)}">
                  <div class="asset-thumb-stage">
                    <img src="${HubUI.escapeHtml(img.rawUrl)}" alt="${HubUI.escapeHtml(img.name)}" loading="lazy" />
                  </div>
                  <div class="p-2">
                    <div class="small font-mono text-truncate fw-medium">${HubUI.escapeHtml(img.name)}</div>
                    <div class="text-secondary font-mono" style="font-size: 0.7rem;">${HubUI.formatBytes(img.size)}</div>
                  </div>
                </div>
              </div>`
            )
            .join('')}</div>`
        : '<div class="text-secondary small">Không có hình ảnh / icon nào trong thư mục dự án.</div>';

    const styleDataHtml =
      stylesAndData.length > 0
        ? `<div class="d-flex flex-wrap gap-2">${stylesAndData
            .map(
              (item) => `
              <button type="button" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-2" data-app-view-file="${HubUI.escapeHtml(item.path)}">
                <i class="bi ${item.kind === 'style' ? 'bi-palette text-primary' : 'bi-database'}"></i>
                <span class="font-mono">${HubUI.escapeHtml(item.path)}</span>
                <span class="small text-secondary">(${HubUI.formatBytes(item.size)})</span>
              </button>`
            )
            .join('')}</div>`
        : '<div class="text-secondary small">Không có tệp style (<code>.qss</code>) hoặc dữ liệu (<code>.json/.csv/.db</code>).</div>';

    const pyHtml =
      pyFiles.length > 0
        ? `<div class="d-flex flex-wrap gap-2">${pyFiles
            .map(
              (f) => `
              <button type="button" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-2" data-app-view-file="${HubUI.escapeHtml(f.path)}">
                <i class="bi bi-filetype-py"></i>
                <span class="font-mono">${HubUI.escapeHtml(f.path)}</span>
                ${f.hasMain ? '<span class="badge bg-dark text-white">main</span>' : ''}
                ${f.hasQt ? '<span class="badge bg-primary text-white">Qt</span>' : ''}
              </button>`
            )
            .join('')}</div>`
        : '<div class="text-secondary small">Không tìm thấy tệp Python (<code>.py</code>).</div>';

    appResourcesSections.innerHTML = `
      <div class="app-resource-section">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <h2 class="h4 mb-0"><i class="bi bi-window-sidebar me-2"></i>Giao diện Qt Designer (.ui)</h2>
          <span class="small font-mono text-secondary">${uiFiles.length} tệp</span>
        </div>
        ${uiHtml}
      </div>

      <div class="app-resource-section">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <h2 class="h4 mb-0"><i class="bi bi-images me-2"></i>Hình ảnh &amp; Icon tài nguyên</h2>
          <span class="small font-mono text-secondary">${images.length} tệp</span>
        </div>
        ${imagesHtml}
      </div>

      <div class="app-resource-section">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <h2 class="h4 mb-0"><i class="bi bi-database me-2"></i>Style (.qss) &amp; Dữ liệu (.json, .csv, .db)</h2>
          <span class="small font-mono text-secondary">${stylesAndData.length} tệp</span>
        </div>
        ${styleDataHtml}
      </div>

      <div class="app-resource-section">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <h2 class="h4 mb-0"><i class="bi bi-code-square me-2"></i>Mã nguồn Python (.py)</h2>
          <span class="small font-mono text-secondary">${pyFiles.length} tệp</span>
        </div>
        ${pyHtml}
      </div>
    `;
  }

  function findFirstFile(nodes) {
    for (const n of nodes) {
      if (n.type === 'file') return n.path;
      if (n.type === 'dir' && n.children) {
        const found = findFirstFile(n.children);
        if (found) return found;
      }
    }
    return null;
  }

  function setupCanvaPane(repo) {
    const canvaUrl = repo && repo.canvaUrl ? repo.canvaUrl.trim() : '';
    if (canvaUrl) {
      btnWsCanva.href = canvaUrl;
      btnWsCanva.classList.remove('d-none');
      canvaUrlDisplay.textContent = canvaUrl;
      btnOpenCanvaNewTab.href = canvaUrl;
      btnOpenCanvaNewTab.classList.remove('d-none');
      canvaEmptyState.classList.add('d-none');
      canvaIframe.classList.remove('d-none');
      canvaIframe.src = HubUI.toCanvaEmbedUrl(canvaUrl);
    } else {
      btnWsCanva.href = '#';
      btnWsCanva.classList.add('d-none');
      canvaUrlDisplay.textContent = 'Chưa có link Canva';
      btnOpenCanvaNewTab.href = '#';
      btnOpenCanvaNewTab.classList.add('d-none');
      canvaIframe.classList.add('d-none');
      canvaIframe.src = 'about:blank';
      canvaEmptyState.classList.remove('d-none');
    }
  }

  function setWorkspaceMode(mode) {
    state.activeMode = mode;
    document.querySelectorAll('.mode-switch button').forEach((btn) => {
      const isActive = btn.dataset.mode === mode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    wsCodePane.classList.add('d-none');
    wsPreviewPane.classList.add('d-none');
    wsPreviewPane.classList.remove('split-border');
    wsAppResourcePane.classList.add('d-none');
    wsCanvaPane.classList.add('d-none');

    if (mode === 'preview') {
      wsPreviewPane.classList.remove('d-none');
    } else if (mode === 'resources') {
      wsAppResourcePane.classList.remove('d-none');
    } else if (mode === 'code') {
      wsCodePane.classList.remove('d-none');
    } else if (mode === 'canva') {
      wsCanvaPane.classList.remove('d-none');
    } else {
      wsCodePane.classList.remove('d-none');
      wsPreviewPane.classList.remove('d-none');
      wsPreviewPane.classList.add('split-border');
    }

    if (state.activeRepoId) {
      updateUrlParams();
    }
  }

  function populateHtmlSelector(treeData) {
    const htmlFiles = treeData.htmlFiles || [];
    const repo = treeData.repo;

    if (!treeData.existsOnDisk || htmlFiles.length === 0) {
      htmlPageSelect.innerHTML = '<option value="">Không có tệp HTML</option>';
      htmlPageSelect.disabled = true;
      previewIframe.classList.add('d-none');
      previewIframe.src = 'about:blank';
      previewEmptyState.classList.remove('d-none');
      btnOpenNewTab.classList.add('disabled');
      btnOpenNewTab.href = '#';
      return;
    }

    htmlPageSelect.disabled = false;
    htmlPageSelect.innerHTML = htmlFiles
      .map((f) => `<option value="${HubUI.escapeHtml(f)}">${HubUI.escapeHtml(f)}</option>`)
      .join('');

    const selected = treeData.defaultEntry || htmlFiles[0];
    htmlPageSelect.value = selected;
    loadPreviewPage(repo.folder, selected);
  }

  function loadPreviewPage(folder, relHtmlPath) {
    if (!folder || !relHtmlPath) return;
    const encodedPath = relHtmlPath.split('/').map(encodeURIComponent).join('/');
    const url = `/preview/${encodeURIComponent(folder)}/${encodedPath}`;
    previewEmptyState.classList.add('d-none');
    previewIframe.classList.remove('d-none');
    previewIframe.src = url;
    btnOpenNewTab.classList.remove('disabled');
    btnOpenNewTab.href = url;
    if (btnFabOpenTab) btnFabOpenTab.href = url;
  }

  function setFocusPreviewMode(enabled) {
    if (!workspaceShell || !previewFocusFab) return;
    workspaceShell.classList.toggle('preview-focused', Boolean(enabled));
    previewFocusFab.classList.toggle('d-none', !enabled);
  }

  function filterTreeNodes(nodes, query) {
    if (!query) return nodes;
    const result = [];
    for (const node of nodes) {
      if (node.type === 'file') {
        if (node.path.toLowerCase().includes(query)) result.push(node);
      } else if (node.type === 'dir') {
        const filteredChildren = filterTreeNodes(node.children || [], query);
        if (filteredChildren.length > 0 || node.name.toLowerCase().includes(query)) {
          result.push({ ...node, children: filteredChildren });
        }
      }
    }
    return result;
  }

  function renderTreeNodes(nodes) {
    return nodes
      .map((node) => {
        if (node.type === 'dir') {
          const isOpen = state.treeFilter ? true : state.expandedDirs.has(node.path);
          const chevron = isOpen ? 'bi-chevron-down' : 'bi-chevron-right';
          const folderIcon = isOpen ? 'bi-folder2-open' : 'bi-folder';
          return `
            <div class="tree-dir-group">
              <div class="tree-node-row" data-tree-dir="${HubUI.escapeHtml(node.path)}">
                <i class="bi ${chevron} small text-secondary"></i>
                <i class="bi ${folderIcon}"></i>
                <span class="text-truncate">${HubUI.escapeHtml(node.name)}</span>
              </div>
              ${isOpen ? `<div class="tree-children">${renderTreeNodes(node.children || [])}</div>` : ''}
            </div>
          `;
        }

        const isActive = state.activeFilePath === node.path;
        return `
          <div class="tree-node-row ${isActive ? 'active' : ''}" data-tree-file="${HubUI.escapeHtml(node.path)}" title="${HubUI.escapeHtml(node.path)}">
            <i class="bi ${HubUI.fileIconClass(node.ext)}"></i>
            <span class="text-truncate flex-grow-1">${HubUI.escapeHtml(node.name)}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderFileTree() {
    if (!state.treeData || !state.treeData.existsOnDisk) {
      fileTreeContainer.innerHTML =
        '<div class="p-3 text-secondary small">Thư mục chưa được clone về máy.</div>';
      return;
    }

    const filtered = filterTreeNodes(
      state.treeData.tree || [],
      state.treeFilter.trim().toLowerCase()
    );
    if (filtered.length === 0) {
      fileTreeContainer.innerHTML =
        '<div class="p-3 text-secondary small">Không có tệp nào khớp từ khóa.</div>';
      return;
    }

    fileTreeContainer.innerHTML = renderTreeNodes(filtered);
  }

  async function loadFileContent(relPath) {
    state.activeFilePath = relPath;
    renderFileTree();

    currentFilePathEl.textContent = relPath;
    codeViewerContent.innerHTML =
      '<div class="p-4 text-secondary small font-mono">Đang đọc file...</div>';

    try {
      const file = await HubAPI.getFile(state.activeRepoId, relPath);
      currentFileSizeEl.textContent = HubUI.formatBytes(file.size);
      currentFileSizeEl.classList.remove('d-none');
      btnOpenRaw.href = file.rawUrl;
      btnOpenRaw.classList.remove('d-none');

      if (file.kind === 'image') {
        btnCopyCode.classList.add('d-none');
        state.activeFileText = '';
        codeViewerContent.innerHTML = `
          <div class="p-4 text-center">
            <img src="${HubUI.escapeHtml(file.rawUrl)}" alt="${HubUI.escapeHtml(relPath)}" class="img-fluid rounded border" style="max-height: 70vh; background: #FAFAFA;" />
            <div class="mt-2 small text-secondary font-mono">${HubUI.escapeHtml(relPath)}</div>
          </div>
        `;
        return;
      }

      if (file.kind === 'binary') {
        btnCopyCode.classList.add('d-none');
        state.activeFileText = '';
        codeViewerContent.innerHTML = `
          <div class="h-100 d-flex flex-column align-items-center justify-content-center text-secondary p-4 text-center">
            <i class="bi bi-file-earmark-binary fs-1 mb-2"></i>
            <p class="mb-2">${HubUI.escapeHtml(file.message)}</p>
            <a href="${HubUI.escapeHtml(file.rawUrl)}" target="_blank" rel="noopener" class="btn btn-sm btn-surface">Tải / Mở tệp gốc</a>
          </div>
        `;
        return;
      }

      state.activeFileText = await resolveSmartTextContent(file);
      btnCopyCode.classList.remove('d-none');
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = state.activeFileText;
      pre.appendChild(code);
      codeViewerContent.innerHTML = '';
      codeViewerContent.appendChild(pre);

      if (window.hljs) {
        hljs.highlightElement(code);
      }
    } catch (err) {
      codeViewerContent.innerHTML = `<div class="p-4 text-danger small">${HubUI.escapeHtml(err.message)}</div>`;
    }
  }

  async function cloneOrSyncSingle(repoId, btnEl, openAfter = false) {
    const originalHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Đang đồng bộ...';
    }
    try {
      const res = await HubAPI.syncRepo(repoId);
      HubUI.toast(`Đã ${res.action === 'clone' ? 'clone' : 'cập nhật'} thành công: ${res.repo.title}`);
      await loadRepos();
      if (openAfter || state.activeRepoId === repoId) {
        await openWorkspace(repoId, state.activeMode || 'preview');
      }
    } catch (err) {
      HubUI.toast(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = originalHtml;
      }
    }
  }

  // Event Listeners — Level 1 (Track Switcher & Classes Grid)
  if (trackTabsBar) {
    trackTabsBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-select-track]');
      if (!btn || btn.disabled) return;
      const nextTrack = btn.dataset.selectTrack;
      if (nextTrack === state.activeTrack) return;
      state.activeTrack = nextTrack;
      state.colorFilter = 'all';
      state.classSearch = '';
      classSearchInput.value = '';
      showClassesView(true);
    });
  }

  classSearchInput.addEventListener('input', (e) => {
    state.classSearch = e.target.value;
    renderClassesGrid();
  });

  colorFilterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-color-filter]');
    if (!btn) return;
    const chosen = btn.dataset.colorFilter;
    state.colorFilter = state.colorFilter === chosen && chosen !== 'all' ? 'all' : chosen;
    renderGlobalColorFilters();
    renderClassesGrid();
  });

  classesGrid.addEventListener('click', (e) => {
    const swatchBtn = e.target.closest('[data-set-class-color]');
    if (swatchBtn) {
      e.stopPropagation();
      changeClassColor(swatchBtn.dataset.className, swatchBtn.dataset.setClassColor);
      return;
    }
    if (e.target.closest('[data-stop-card-click]')) return;

    const card = e.target.closest('[data-open-class]');
    if (card) {
      state.studentFilter = 'all';
      state.filter = 'all';
      state.search = '';
      searchInput.value = '';
      showClassDetail(card.dataset.openClass, true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  classesGrid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('[data-open-class]');
    if (card && !e.target.closest('button')) {
      e.preventDefault();
      showClassDetail(card.dataset.openClass, true);
    }
  });

  async function ackSingleRepoUpdate(repoId) {
    try {
      await HubAPI.ackRepoUpdate(repoId);
      const found = state.repos.find((r) => r.id === repoId);
      if (found) found.hasUnreadUpdate = false;
      if (state.activeRepoId === repoId && btnWsAckUpdate) {
        btnWsAckUpdate.classList.add('d-none');
        btnWsAckUpdate.classList.remove('d-inline-flex');
      }
      if (state.activeClass) {
        renderClassSidebar();
        renderClassDetailBanner();
        renderClassDetailCounts();
        renderClassReposGrid();
      } else {
        renderClassesGrid();
      }
      HubUI.toast('Đã đánh dấu kiểm tra xong bài này.');
    } catch (err) {
      HubUI.toast(`Không thể cập nhật trạng thái check: ${err.message}`, 'error');
    }
  }

  // Event Listeners — Level 2 (Class Detail & Class Switcher Sidebar)
  btnBackToClasses.addEventListener('click', () => {
    showClassesView(true);
  });

  if (btnAckClassUpdates) {
    btnAckClassUpdates.addEventListener('click', async () => {
      if (!state.activeClass) return;
      try {
        const res = await HubAPI.ackClassUpdates(state.activeClass);
        state.repos.forEach((r) => {
          if ((r.category || 'Chung').trim() === state.activeClass) {
            r.hasUnreadUpdate = false;
          }
        });
        renderClassSidebar();
        renderClassDetailBanner();
        renderClassDetailCounts();
        renderClassReposGrid();
        HubUI.toast(`Đã đánh dấu kiểm tra xong ${res.clearedCount || 0} bài trong lớp ${state.activeClass}.`);
      } catch (err) {
        HubUI.toast(`Lỗi: ${err.message}`, 'error');
      }
    });
  }

  if (btnBackToClassesSidebar) {
    btnBackToClassesSidebar.addEventListener('click', () => showClassesView(true));
  }
  if (btnBackToClassesMobile) {
    btnBackToClassesMobile.addEventListener('click', () => showClassesView(true));
  }

  if (btnCollapseSidebar) {
    btnCollapseSidebar.addEventListener('click', () => {
      state.sidebarCollapsed = true;
      applySidebarCollapsedState();
    });
  }
  if (btnExpandSidebar) {
    btnExpandSidebar.addEventListener('click', () => {
      state.sidebarCollapsed = false;
      applySidebarCollapsedState();
    });
  }

  function handleSidebarSwitchClick(e) {
    const btn = e.target.closest('[data-switch-class]');
    if (!btn) return;
    const targetClass = btn.dataset.switchClass;
    if (targetClass === state.activeClass) return;
    state.studentFilter = 'all';
    state.filter = 'all';
    state.search = '';
    searchInput.value = '';
    showClassDetail(targetClass, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (classSidebarList) {
    classSidebarList.addEventListener('click', handleSidebarSwitchClick);
  }
  if (mobileClassSidebarList) {
    mobileClassSidebarList.addEventListener('click', handleSidebarSwitchClick);
  }

  function handleSidebarSearchInput(val) {
    state.sidebarSearch = val;
    if (sidebarClassSearch && sidebarClassSearch.value !== val) sidebarClassSearch.value = val;
    if (mobileSidebarClassSearch && mobileSidebarClassSearch.value !== val) {
      mobileSidebarClassSearch.value = val;
    }
    renderClassSidebar();
  }

  if (sidebarClassSearch) {
    sidebarClassSearch.addEventListener('input', (e) => handleSidebarSearchInput(e.target.value));
  }
  if (mobileSidebarClassSearch) {
    mobileSidebarClassSearch.addEventListener('input', (e) => handleSidebarSearchInput(e.target.value));
  }

  classDetailColorSwatches.addEventListener('click', (e) => {
    const swatchBtn = e.target.closest('[data-set-class-color]');
    if (!swatchBtn) return;
    changeClassColor(swatchBtn.dataset.className, swatchBtn.dataset.setClassColor);
  });

  searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderClassReposGrid();
  });

  filterPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    state.filter = btn.dataset.filter;
    renderClassDetailCounts();
    renderClassReposGrid();
  });

  studentFilterPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    state.studentFilter = btn.dataset.student;
    renderStudentPills();
    renderClassReposGrid();
  });

  groupByStudentToggle.addEventListener('change', (e) => {
    state.groupByStudent = e.target.checked;
    renderClassReposGrid();
  });

  function decodeArrayBufferSmart(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length === 0) return '';

    let text = '';
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      text = new TextDecoder('utf-8').decode(bytes.subarray(3));
    } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
      text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
    } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
    } else {
      const sampleLen = Math.min(bytes.length, 512);
      let evenNulls = 0;
      let oddNulls = 0;
      for (let i = 0; i < sampleLen; i++) {
        if (bytes[i] === 0) {
          if (i % 2 === 0) evenNulls++;
          else oddNulls++;
        }
      }
      const pairs = Math.floor(sampleLen / 2);
      if (pairs >= 4 && oddNulls > pairs * 0.3 && evenNulls < pairs * 0.1) {
        text = new TextDecoder('utf-16le').decode(bytes);
      } else if (pairs >= 4 && evenNulls > pairs * 0.3 && oddNulls < pairs * 0.1) {
        text = new TextDecoder('utf-16be').decode(bytes);
      } else {
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch {
          try {
            text = new TextDecoder('windows-1258').decode(bytes);
          } catch {
            text = new TextDecoder('utf-8').decode(bytes);
          }
        }
      }
    }

    return text.replace(/^\uFEFF/, '').normalize('NFC');
  }

  async function resolveSmartTextContent(fileRes) {
    const rawContent = String((fileRes && fileRes.content) || '');
    const looksGarbled = rawContent.includes('\uFFFD') || rawContent.includes('\u0000');
    if (looksGarbled && fileRes && fileRes.rawUrl) {
      try {
        const res = await fetch(fileRes.rawUrl, { cache: 'no-store' });
        if (res.ok) {
          const buf = await res.arrayBuffer();
          return decodeArrayBufferSmart(buf);
        }
      } catch {
        // Fall through to normalized rawContent
      }
    }
    return rawContent.replace(/^\uFEFF/, '').normalize('NFC');
  }

  function renderSimpleMarkdown(mdText) {
    const raw = String(mdText || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .normalize('NFC')
      .trim();
    if (!raw) return '<p class="text-secondary mb-0">Tệp README.md hiện đang trống.</p>';

    const formatInline = (text) => {
      let escaped = HubUI.escapeHtml(text);
      escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');
      escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      escaped = escaped.replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener">$1</a>'
      );
      return escaped;
    };

    const lines = raw.split('\n');
    const html = [];
    let inCode = false;
    let codeLines = [];
    let listTag = null; // 'ul' | 'ol' | null

    const closeList = () => {
      if (listTag) {
        html.push(`</${listTag}>`);
        listTag = null;
      }
    };

    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        closeList();
        if (inCode) {
          html.push(`<pre><code>${HubUI.escapeHtml(codeLines.join('\n'))}</code></pre>`);
          codeLines = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }

      if (inCode) {
        codeLines.push(line);
        continue;
      }

      if (/^\s*[-*_]{3,}\s*$/.test(line)) {
        closeList();
        html.push('<hr />');
        continue;
      }

      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        closeList();
        const level = headingMatch[1].length;
        html.push(`<h${level}>${formatInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      const ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
      if (ulMatch) {
        if (listTag !== 'ul') {
          closeList();
          html.push('<ul>');
          listTag = 'ul';
        }
        html.push(`<li>${formatInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
      if (olMatch) {
        if (listTag !== 'ol') {
          closeList();
          html.push('<ol>');
          listTag = 'ol';
        }
        html.push(`<li>${formatInline(olMatch[1])}</li>`);
        continue;
      }

      if (!line.trim()) {
        closeList();
        continue;
      }

      closeList();
      html.push(`<p class="mb-2">${formatInline(line)}</p>`);
    }

    closeList();
    if (inCode && codeLines.length > 0) {
      html.push(`<pre><code>${HubUI.escapeHtml(codeLines.join('\n'))}</code></pre>`);
    }

    return html.join('');
  }

  function findReadmePathInTree(nodes) {
    for (const node of nodes || []) {
      if (node.type === 'file' && /^readme\.md$/i.test(node.name || '')) {
        return node.path;
      }
      if (node.type === 'dir' && node.children) {
        const found = findReadmePathInTree(node.children);
        if (found) return found;
      }
    }
    return null;
  }

  function renderProjectReportContent(repo) {
    const cls = (repo.category || 'Chung').trim();
    const noteColor = getClassColor(cls);
    const student = (repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim();
    const isApp = (repo.track || 'web') === 'app';
    const isCloned = repo.status === 'cloned' && repo.existsOnDisk;
    const hasCanva = Boolean(repo.canvaUrl);
    const htmlFiles = repo.htmlFiles || [];
    const primaryMode = isApp ? 'resources' : 'preview';
    const primaryLabel = isApp ? 'Tài nguyên & Chạy' : 'Xem giao diện';

    reportModalContent.className = `modal-content note-accent-card note-${HubUI.escapeHtml(noteColor)}`;

    reportModalBadges.innerHTML = `
      <span class="category-chip note-colored note-${HubUI.escapeHtml(noteColor)}">${HubUI.escapeHtml(cls)}</span>
      <span class="small fw-semibold"><i class="bi bi-person me-1"></i>${HubUI.escapeHtml(student)}</span>
      ${HubUI.trackBadge(repo.track)}
      ${HubUI.statusBadge(repo.status)}
    `;

    reportModalTitle.textContent = repo.title || 'Báo cáo dự án';

    const subParts = [
      `<span><i class="bi bi-github me-1"></i>${HubUI.escapeHtml(repo.author || 'N/A')}</span>`,
      `<span><i class="bi bi-folder2 me-1"></i>sources/${HubUI.escapeHtml(repo.folder)}</span>`
    ];
    if (repo.branch) {
      subParts.push(`<span><i class="bi bi-diagram-2 me-1"></i>${HubUI.escapeHtml(repo.branch)}</span>`);
    }
    reportModalSub.innerHTML = subParts.join('');

    const fileStatsSummary = isApp
      ? `${repo.fileCount || 0} files (${repo.pyCount || 0} .py, ${repo.uiCount || 0} .ui)`
      : `${repo.fileCount || 0} files (${htmlFiles.length} HTML)`;

    const commitDisplay = repo.lastCommit
      ? `${HubUI.escapeHtml(repo.lastCommit.hash)} — ${HubUI.escapeHtml(repo.lastCommit.message || '')}`
      : 'Chưa có commit';

    const pagesHtml = !isApp && isCloned && htmlFiles.length > 0
      ? `
        <div>
          <div class="report-section-label"><i class="bi bi-diagram-3"></i>Các trang giao diện (${htmlFiles.length})</div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <button type="button" class="report-page-chip" data-report-action="open-pages-tree">
              <i class="bi bi-diagram-3-fill"></i>
              <span>Xem sơ đồ cây (${htmlFiles.length} trang HTML)</span>
            </button>
            ${
              repo.defaultEntry
                ? `<button type="button" class="report-page-chip" data-report-action="open" data-mode="preview" data-html-file="${HubUI.escapeHtml(repo.defaultEntry)}" title="Mở trang chính ${HubUI.escapeHtml(repo.defaultEntry)}">
                     <i class="bi bi-play-circle-fill text-success"></i>
                     <span>Trang chính: ${HubUI.escapeHtml(repo.defaultEntry)}</span>
                   </button>`
                : ''
            }
          </div>
        </div>
      `
      : '';

    const updateNoteHtml = repo.lastChangeNote
      ? `
        <div class="update-note-bar mb-0">
          <span><i class="bi bi-bell me-1"></i><strong>Cập nhật mới:</strong> ${HubUI.escapeHtml(repo.lastChangeNote)}</span>
        </div>
      `
      : '';

    reportModalBody.innerHTML = `
      ${updateNoteHtml}
      <div>
        <div class="report-section-label"><i class="bi bi-card-text"></i>Mô tả dự án</div>
        <p class="mb-0 text-secondary">${HubUI.escapeHtml(repo.description || 'Chưa có mô tả cho dự án này.')}</p>
      </div>

      <div class="report-stat-grid">
        <div class="report-stat-cell">
          <div class="report-stat-label">Số lượng tệp</div>
          <div class="report-stat-value">${HubUI.escapeHtml(fileStatsSummary)}</div>
        </div>
        <div class="report-stat-cell">
          <div class="report-stat-label">Dung lượng</div>
          <div class="report-stat-value">${HubUI.escapeHtml(HubUI.formatBytes(repo.totalBytes || 0))}</div>
        </div>
        <div class="report-stat-cell">
          <div class="report-stat-label">Commit gần nhất</div>
          <div class="report-stat-value" title="${HubUI.escapeHtml(commitDisplay)}">${commitDisplay}</div>
        </div>
        <div class="report-stat-cell">
          <div class="report-stat-label">Đồng bộ gần nhất</div>
          <div class="report-stat-value">${HubUI.escapeHtml(HubUI.formatDateTime(repo.lastSyncedAt))}</div>
        </div>
      </div>

      ${pagesHtml}

      ${
        isCloned && repo.sourceType !== 'local'
          ? `
        <div>
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
            <div class="report-section-label mb-0"><i class="bi bi-diagram-2"></i>Nhánh (Branches) &amp; So sánh khác biệt</div>
            <button type="button" class="btn btn-sm btn-surface py-0 px-2" data-report-action="refresh-branches" title="Tải lại danh sách nhánh từ GitHub">
              <i class="bi bi-arrow-clockwise me-1"></i>Cập nhật branch
            </button>
          </div>
          <div class="report-branch-box" id="reportBranchBox">
            <span class="text-secondary small"><span class="spinner-border spinner-border-sm me-2"></span>Đang tải danh sách branch...</span>
          </div>
        </div>
      `
          : ''
      }

      <div>
        <div class="report-section-label"><i class="bi bi-journal-text"></i>Báo cáo chi tiết (README.md)</div>
        <div class="report-readme-box" id="reportReadmeBox">
          ${
            isCloned
              ? '<span class="text-secondary small"><span class="spinner-border spinner-border-sm me-2"></span>Đang tải nội dung README.md...</span>'
              : '<span class="text-secondary small">Dự án chưa được clone về máy. Hãy nhấn <strong>Clone về máy</strong> bên dưới để xem báo cáo và mã nguồn.</span>'
          }
        </div>
      </div>
    `;

    const primaryActionButtons = isCloned
      ? `
        <button type="button" class="btn btn-sm btn-accent d-inline-flex align-items-center gap-1" data-report-action="open" data-mode="${primaryMode}">
          <i class="bi ${isApp ? 'bi-box-seam' : 'bi-play-fill'}"></i>
          <span>${primaryLabel}</span>
        </button>
        <button type="button" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-1" data-report-action="open" data-mode="code">
          <i class="bi bi-code-slash"></i>
          <span>Code / Mã nguồn</span>
        </button>
        ${
          !isApp
            ? `<button type="button" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-1" data-report-action="open" data-mode="split">
                 <i class="bi bi-layout-split"></i>
                 <span>Chia đôi</span>
               </button>`
            : ''
        }
        ${
          repo.sourceType !== 'local'
            ? `<button type="button" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-1" data-report-action="sync">
                 <i class="bi bi-arrow-repeat"></i>
                 <span>Đồng bộ</span>
               </button>`
            : ''
        }
      `
      : `
        <button type="button" class="btn btn-sm btn-accent d-inline-flex align-items-center gap-1" data-report-action="clone">
          <i class="bi bi-cloud-download"></i>
          <span>Clone về máy</span>
        </button>
      `;

    const canvaButtons = hasCanva
      ? `
        <button type="button" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-1" data-report-action="open" data-mode="canva">
          <i class="bi bi-easel2 text-primary"></i>
          <span>Xem Canva</span>
        </button>
        <a href="${HubUI.escapeHtml(repo.canvaUrl)}" target="_blank" rel="noopener" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-1" title="Mở link Canva ở tab mới">
          <i class="bi bi-box-arrow-up-right"></i>
          <span>Link Canva</span>
        </a>
      `
      : `<span class="small text-secondary font-mono px-2"><i class="bi bi-easel2 me-1"></i>Chưa có Canva</span>`;

    const githubButton = repo.url
      ? `
        <a href="${HubUI.escapeHtml(repo.url)}" target="_blank" rel="noopener" class="btn btn-sm btn-surface d-inline-flex align-items-center gap-1" title="Mở kho GitHub">
          <i class="bi bi-github"></i>
          <span>GitHub</span>
        </a>
      `
      : '';

    reportModalFooter.innerHTML = `
      <div class="d-flex flex-wrap align-items-center gap-2">
        ${primaryActionButtons}
      </div>
      <div class="d-flex flex-wrap align-items-center gap-2">
        ${canvaButtons}
        ${githubButton}
        <button type="button" class="btn btn-sm btn-surface" data-bs-dismiss="modal">Đóng</button>
      </div>
    `;
  }

  async function openProjectReportModal(repoId) {
    const repo = state.repos.find((r) => r.id === repoId);
    if (!repo || !projectReportModalEl) return;

    activeReportRepoId = repoId;
    renderProjectReportContent(repo);

    if (!reportModalInstance && window.bootstrap && window.bootstrap.Modal) {
      reportModalInstance = new window.bootstrap.Modal(projectReportModalEl);
    }
    if (reportModalInstance) {
      reportModalInstance.show();
    }

    if (repo.status === 'cloned' && repo.existsOnDisk) {
      if (repo.sourceType !== 'local') {
        loadReportBranches(repoId, false);
      }

      const readmeBox = document.getElementById('reportReadmeBox');
      try {
        const treeRes = await HubAPI.getTree(repoId);
        if (activeReportRepoId !== repoId) return;
        const readmePath = findReadmePathInTree(treeRes.tree || []);
        if (!readmePath) {
          if (readmeBox) {
            readmeBox.innerHTML = '<span class="text-secondary small">Dự án này chưa có tệp README.md.</span>';
          }
          return;
        }
        const fileRes = await HubAPI.getFile(repoId, readmePath);
        if (activeReportRepoId !== repoId) return;
        const decodedReadme = await resolveSmartTextContent(fileRes);
        if (activeReportRepoId !== repoId) return;
        if (readmeBox) {
          readmeBox.innerHTML = renderSimpleMarkdown(decodedReadme);
        }
      } catch {
        if (activeReportRepoId === repoId && readmeBox) {
          readmeBox.innerHTML = '<span class="text-secondary small">Không thể đọc tệp README.md từ dự án này.</span>';
        }
      }
    }
  }

  async function loadWorkspaceBranches(repo) {
    if (!wsBranchWrap || !wsBranchSelect) return;
    if (!repo || repo.sourceType === 'local' || !repo.existsOnDisk) {
      wsBranchWrap.classList.add('d-none');
      wsBranchWrap.classList.remove('d-inline-flex');
      return;
    }

    try {
      const data = await HubAPI.getBranches(repo.id, false);
      if (state.activeRepoId !== repo.id) return;
      const branches = data.branches || [];
      if (!data.isGit || branches.length === 0) {
        wsBranchWrap.classList.add('d-none');
        wsBranchWrap.classList.remove('d-inline-flex');
        return;
      }

      wsBranchSelect.innerHTML = branches
        .map(
          (b) =>
            `<option value="${HubUI.escapeHtml(b.name)}" ${b.name === data.currentBranch ? 'selected' : ''}>${HubUI.escapeHtml(b.name)}${b.isCurrent ? ' (hiện tại)' : ''}</option>`
        )
        .join('');
      wsBranchWrap.classList.remove('d-none');
      wsBranchWrap.classList.add('d-inline-flex');
    } catch {
      wsBranchWrap.classList.add('d-none');
      wsBranchWrap.classList.remove('d-inline-flex');
    }
  }

  async function switchRepoBranch(repoId, branchName, openPreviewAfter = false, triggerBtn = null) {
    if (!repoId || !branchName) return;
    const origHtml = triggerBtn ? triggerBtn.innerHTML : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Đang chuyển...';
    }
    try {
      const res = await HubAPI.checkoutBranch(repoId, branchName);
      if (res && res.repo) {
        const idx = state.repos.findIndex((r) => r.id === repoId);
        if (idx !== -1) state.repos[idx] = res.repo;
      }
      renderClassReposGrid();
      HubUI.toast(`Đã chuyển sang branch "${branchName}".`);

      if (openPreviewAfter) {
        const repo = state.repos.find((r) => r.id === repoId);
        const targetMode = repo && (repo.track || 'web') === 'app' ? 'resources' : 'preview';
        if (reportModalInstance) reportModalInstance.hide();
        await openWorkspace(repoId, targetMode);
      } else if (state.activeRepoId === repoId) {
        await openWorkspace(repoId, state.activeMode || 'preview');
      } else if (activeReportRepoId === repoId) {
        await openProjectReportModal(repoId);
      }
    } catch (err) {
      HubUI.toast(`Không thể chuyển branch: ${err.message}`, 'error');
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.innerHTML = origHtml;
      }
    }
  }

  async function loadReportBranchDiff(repoId, baseBranch, compareBranch) {
    const diffOut = document.getElementById('reportBranchDiffOutput');
    if (!diffOut) return;

    if (!baseBranch || !compareBranch) {
      diffOut.innerHTML = '<div class="small text-secondary mt-2">Chọn 2 branch để xem sự khác biệt.</div>';
      return;
    }
    if (baseBranch === compareBranch) {
      diffOut.innerHTML = '<div class="small text-secondary mt-2">Hai branch đang giống nhau. Hãy chọn 2 branch khác nhau để so sánh.</div>';
      return;
    }

    diffOut.innerHTML =
      '<div class="small text-secondary mt-2"><span class="spinner-border spinner-border-sm me-2"></span>Đang so sánh sự khác biệt...</div>';

    try {
      const data = await HubAPI.getBranchDiff(repoId, baseBranch, compareBranch);
      if (activeReportRepoId !== repoId) return;
      const summary = data.summary || { total: 0, added: 0, modified: 0, deleted: 0, renamed: 0, insertions: 0, deletions: 0 };
      const files = data.files || [];

      if (files.length === 0) {
        diffOut.innerHTML = `
          <div class="small text-secondary mt-2">
            <i class="bi bi-check-circle text-success me-1"></i>
            Không có sự khác biệt nào giữa <code>${HubUI.escapeHtml(baseBranch)}</code> và <code>${HubUI.escapeHtml(compareBranch)}</code>.
          </div>
        `;
        return;
      }

      const rowsHtml = files
        .map((f) => {
          const code = ['A', 'M', 'D', 'R'].includes(f.status) ? f.status : 'M';
          const statText =
            f.insertions === null || f.deletions === null
              ? '<span class="text-secondary">binary</span>'
              : `<span class="text-success">+${f.insertions}</span> <span class="text-danger">-${f.deletions}</span>`;
          return `
            <div class="branch-diff-row">
              <div class="d-flex align-items-center gap-2 min-w-0">
                <span class="diff-status-badge diff-status-${code}">${code}</span>
                <span class="text-truncate" title="${HubUI.escapeHtml(f.path)}">${HubUI.escapeHtml(f.path)}</span>
              </div>
              <div class="flex-shrink-0 small">${statText}</div>
            </div>
          `;
        })
        .join('');

      diffOut.innerHTML = `
        <div class="d-flex flex-wrap align-items-center gap-2 mt-2 small font-mono">
          <span><strong>${summary.total}</strong> tệp khác biệt:</span>
          <span class="text-success">+${summary.added} thêm</span>
          <span class="text-warning-emphasis">~${summary.modified} sửa</span>
          <span class="text-danger">-${summary.deleted} xóa</span>
          ${summary.renamed > 0 ? `<span class="text-info-emphasis">↪${summary.renamed} đổi tên</span>` : ''}
          <span class="text-secondary ms-auto">(+${summary.insertions} / -${summary.deletions} dòng)</span>
        </div>
        <div class="branch-diff-list">${rowsHtml}</div>
      `;
    } catch (err) {
      if (activeReportRepoId === repoId && diffOut) {
        diffOut.innerHTML = `<div class="small text-danger mt-2">${HubUI.escapeHtml(err.message)}</div>`;
      }
    }
  }

  async function loadReportBranches(repoId, refresh = false) {
    const box = document.getElementById('reportBranchBox');
    if (!box) return;
    if (refresh) {
      box.innerHTML =
        '<span class="text-secondary small"><span class="spinner-border spinner-border-sm me-2"></span>Đang cập nhật danh sách branch từ GitHub...</span>';
    }

    try {
      const data = await HubAPI.getBranches(repoId, refresh);
      if (activeReportRepoId !== repoId) return;
      const branches = data.branches || [];
      const current = data.currentBranch || '';

      if (!data.isGit || branches.length === 0) {
        box.innerHTML = '<span class="text-secondary small">Chưa tìm thấy thông tin branch cho dự án này.</span>';
        return;
      }

      const pillsHtml = branches
        .map((b) => {
          const isCur = b.name === current;
          const title = [b.hash, b.subject, b.date].filter(Boolean).join(' • ');
          return `
            <div class="d-inline-flex align-items-center gap-1">
              <button
                type="button"
                class="branch-pill ${isCur ? 'active' : ''}"
                data-report-action="checkout-branch"
                data-branch="${HubUI.escapeHtml(b.name)}"
                title="${HubUI.escapeHtml(title || b.name)}"
                ${isCur ? 'disabled' : ''}
              >
                <i class="bi bi-diagram-2"></i>
                <span>${HubUI.escapeHtml(b.name)}</span>
                ${isCur ? '<span class="small opacity-75">(đang xem)</span>' : ''}
              </button>
              ${
                !isCur
                  ? `<button
                       type="button"
                       class="btn btn-sm btn-surface py-0 px-2"
                       data-report-action="checkout-and-preview"
                       data-branch="${HubUI.escapeHtml(b.name)}"
                       title="Chuyển sang branch ${HubUI.escapeHtml(b.name)} và mở Giao diện"
                     >
                       <i class="bi bi-play-fill"></i>
                     </button>`
                  : ''
              }
            </div>
          `;
        })
        .join('');

      let diffSectionHtml = '';
      if (branches.length >= 2) {
        const defaultBase = current || branches[0].name;
        const other = branches.find((b) => b.name !== defaultBase) || branches[1];
        const optionsFor = (selectedName) =>
          branches
            .map(
              (b) =>
                `<option value="${HubUI.escapeHtml(b.name)}" ${b.name === selectedName ? 'selected' : ''}>${HubUI.escapeHtml(b.name)}</option>`
            )
            .join('');

        diffSectionHtml = `
          <div class="mt-3 pt-2 border-top border-secondary border-opacity-25">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="small fw-semibold">So sánh:</span>
              <select id="reportDiffBaseSelect" class="form-select form-select-sm font-mono" style="width: auto; max-width: 170px;">
                ${optionsFor(defaultBase)}
              </select>
              <i class="bi bi-arrow-left-right text-secondary"></i>
              <select id="reportDiffCompareSelect" class="form-select form-select-sm font-mono" style="width: auto; max-width: 170px;">
                ${optionsFor(other.name)}
              </select>
              <button type="button" class="btn btn-sm btn-surface" data-report-action="compare-branches">
                <i class="bi bi-file-diff me-1"></i>Xem khác biệt
              </button>
            </div>
            <div id="reportBranchDiffOutput"></div>
          </div>
        `;
      } else {
        diffSectionHtml =
          '<div class="small text-secondary mt-2">Dự án hiện chỉ có 1 branch duy nhất.</div>';
      }

      box.innerHTML = `
        <div class="d-flex flex-wrap align-items-center gap-2">${pillsHtml}</div>
        <div class="small text-secondary mt-2">Nhấn tên branch để chuyển ngay, hoặc nhấn <i class="bi bi-play-fill"></i> để chuyển branch và mở <strong>Giao diện</strong>.</div>
        ${diffSectionHtml}
      `;

      if (branches.length >= 2) {
        const baseSel = document.getElementById('reportDiffBaseSelect');
        const cmpSel = document.getElementById('reportDiffCompareSelect');
        if (baseSel && cmpSel) {
          loadReportBranchDiff(repoId, baseSel.value, cmpSel.value);
        }
      }
    } catch (err) {
      if (activeReportRepoId === repoId && box) {
        box.innerHTML = `<span class="text-secondary small">Chưa tải được danh sách branch (cần khởi động lại server nếu mới cập nhật): ${HubUI.escapeHtml(err.message)}</span>`;
      }
    }
  }

  repoGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (btn) {
      const { action, id, mode } = btn.dataset;
      if (action === 'open') {
        openWorkspace(id, mode || 'preview');
      } else if (action === 'clone') {
        cloneOrSyncSingle(id, btn, true);
      } else if (action === 'ack-update') {
        ackSingleRepoUpdate(id);
      }
      return;
    }

    if (e.target.closest('a, input, select')) return;

    const card = e.target.closest('.repo-card[data-repo-id]');
    if (card) {
      openProjectReportModal(card.dataset.repoId);
    }
  });

  repoGrid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button, a, input, select')) return;
    const card = e.target.closest('.repo-card[data-repo-id]');
    if (card) {
      e.preventDefault();
      openProjectReportModal(card.dataset.repoId);
    }
  });

  function buildHtmlPagesTree(htmlFiles) {
    const root = { type: 'dir', name: '', path: '', dirs: new Map(), files: [] };

    for (const rawPath of htmlFiles || []) {
      const normalized = String(rawPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (!normalized) continue;
      const parts = normalized.split('/');
      let curr = root;
      let accPath = '';
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i];
        accPath = accPath ? `${accPath}/${seg}` : seg;
        if (!curr.dirs.has(seg)) {
          curr.dirs.set(seg, { type: 'dir', name: seg, path: accPath, dirs: new Map(), files: [] });
        }
        curr = curr.dirs.get(seg);
      }
      curr.files.push({
        type: 'file',
        name: parts[parts.length - 1],
        path: normalized
      });
    }

    const finalize = (node) => {
      const childDirs = Array.from(node.dirs.values())
        .map(finalize)
        .sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }));
      const childFiles = node.files.sort((a, b) =>
        a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' })
      );
      const count =
        childFiles.length + childDirs.reduce((sum, d) => sum + d.count, 0);
      return {
        type: 'dir',
        name: node.name,
        path: node.path,
        dirs: childDirs,
        files: childFiles,
        count
      };
    };

    return finalize(root);
  }

  function collectAllPagesTreeDirPaths(node, acc = []) {
    for (const dir of node.dirs || []) {
      acc.push(dir.path);
      collectAllPagesTreeDirPaths(dir, acc);
    }
    return acc;
  }

  function renderHtmlPagesTreeNodes(node, defaultEntry, query) {
    const items = [];
    const q = query.trim().toLowerCase();

    for (const dir of node.dirs || []) {
      const childrenHtml = renderHtmlPagesTreeNodes(dir, defaultEntry, query);
      const dirMatches = !q || dir.path.toLowerCase().includes(q);
      if (q && !dirMatches && !childrenHtml) continue;

      const isExpanded = q ? true : pagesTreeExpandedDirs.has(dir.path);
      items.push(`
        <li class="pages-tree-item">
          <button type="button" class="pages-tree-folder-btn" data-pages-tree-dir="${HubUI.escapeHtml(dir.path)}" aria-expanded="${isExpanded ? 'true' : 'false'}">
            <i class="bi ${isExpanded ? 'bi-folder2-open' : 'bi-folder-fill'}"></i>
            <span>${HubUI.escapeHtml(dir.name)}</span>
            <span class="pages-tree-count">${dir.count}</span>
          </button>
          ${isExpanded && childrenHtml ? `<ul class="pages-tree-children">${childrenHtml}</ul>` : ''}
        </li>
      `);
    }

    for (const file of node.files || []) {
      if (q && !file.path.toLowerCase().includes(q)) continue;
      const isDefault = defaultEntry && file.path === defaultEntry;
      items.push(`
        <li class="pages-tree-item">
          <button type="button" class="pages-tree-leaf-btn" data-pages-tree-file="${HubUI.escapeHtml(file.path)}" title="Mở giao diện ${HubUI.escapeHtml(file.path)}">
            <i class="bi bi-play-circle-fill text-primary"></i>
            <span>${HubUI.escapeHtml(file.name)}</span>
            ${isDefault ? '<span class="pages-tree-entry-tag">Trang chính</span>' : ''}
          </button>
        </li>
      `);
    }

    return items.join('');
  }

  function renderHtmlPagesTree() {
    if (!pagesTreeRepo || !pagesTreeContainer) return;
    const tree = buildHtmlPagesTree(pagesTreeRepo.htmlFiles || []);
    const innerHtml = renderHtmlPagesTreeNodes(tree, pagesTreeRepo.defaultEntry, pagesTreeSearch);
    if (!innerHtml) {
      pagesTreeContainer.innerHTML =
        '<div class="text-secondary small text-center py-4">Không tìm thấy trang HTML nào khớp từ khóa.</div>';
      return;
    }
    pagesTreeContainer.innerHTML = `<ul class="pages-tree-list">${innerHtml}</ul>`;
  }

  function openHtmlPagesTreeModal(repoId) {
    const repo = state.repos.find((r) => r.id === repoId);
    if (!repo || !htmlPagesTreeModalEl) return;

    pagesTreeRepo = repo;
    pagesTreeSearch = '';
    if (pagesTreeSearchInput) pagesTreeSearchInput.value = '';

    const cls = (repo.category || 'Chung').trim();
    const noteColor = getClassColor(cls);
    pagesTreeModalContent.className = `modal-content note-accent-card note-${HubUI.escapeHtml(noteColor)}`;
    pagesTreeModalTitle.textContent = `Cây trang giao diện — ${repo.title}`;
    pagesTreeModalSub.textContent = `${(repo.htmlFiles || []).length} trang HTML • sources/${repo.folder}`;

    const tree = buildHtmlPagesTree(repo.htmlFiles || []);
    pagesTreeExpandedDirs.clear();
    // Expand top-level folders by default for quick overview
    (tree.dirs || []).forEach((d) => pagesTreeExpandedDirs.add(d.path));

    renderHtmlPagesTree();

    if (!pagesTreeModalInstance && window.bootstrap && window.bootstrap.Modal) {
      pagesTreeModalInstance = new window.bootstrap.Modal(htmlPagesTreeModalEl);
    }
    if (pagesTreeModalInstance) {
      pagesTreeModalInstance.show();
    }
  }

  if (projectReportModalEl) {
    projectReportModalEl.addEventListener('click', async (e) => {
      const actionBtn = e.target.closest('[data-report-action]');
      if (!actionBtn || !activeReportRepoId) return;
      const action = actionBtn.dataset.reportAction;

      if (action === 'open-pages-tree') {
        openHtmlPagesTreeModal(activeReportRepoId);
      } else if (action === 'refresh-branches') {
        loadReportBranches(activeReportRepoId, true);
      } else if (action === 'checkout-branch') {
        const branch = actionBtn.dataset.branch;
        await switchRepoBranch(activeReportRepoId, branch, false, actionBtn);
      } else if (action === 'checkout-and-preview') {
        const branch = actionBtn.dataset.branch;
        await switchRepoBranch(activeReportRepoId, branch, true, actionBtn);
      } else if (action === 'compare-branches') {
        const baseSel = document.getElementById('reportDiffBaseSelect');
        const cmpSel = document.getElementById('reportDiffCompareSelect');
        if (baseSel && cmpSel) {
          loadReportBranchDiff(activeReportRepoId, baseSel.value, cmpSel.value);
        }
      } else if (action === 'open') {
        const mode = actionBtn.dataset.mode || 'preview';
        const htmlFile = actionBtn.dataset.htmlFile || null;
        const targetRepoId = activeReportRepoId;
        if (reportModalInstance) reportModalInstance.hide();
        openWorkspace(targetRepoId, mode, htmlFile);
      } else if (action === 'clone' || action === 'sync') {
        await cloneOrSyncSingle(activeReportRepoId, actionBtn, false);
        const updated = state.repos.find((r) => r.id === activeReportRepoId);
        if (updated) {
          openProjectReportModal(updated.id);
        }
      }
    });
  }

  if (pagesTreeSearchInput) {
    pagesTreeSearchInput.addEventListener('input', (e) => {
      pagesTreeSearch = e.target.value || '';
      renderHtmlPagesTree();
    });
  }

  if (btnPagesTreeExpandAll) {
    btnPagesTreeExpandAll.addEventListener('click', () => {
      if (!pagesTreeRepo) return;
      const tree = buildHtmlPagesTree(pagesTreeRepo.htmlFiles || []);
      collectAllPagesTreeDirPaths(tree).forEach((p) => pagesTreeExpandedDirs.add(p));
      renderHtmlPagesTree();
    });
  }

  if (btnPagesTreeCollapseAll) {
    btnPagesTreeCollapseAll.addEventListener('click', () => {
      pagesTreeExpandedDirs.clear();
      renderHtmlPagesTree();
    });
  }

  if (pagesTreeContainer) {
    pagesTreeContainer.addEventListener('click', (e) => {
      const dirBtn = e.target.closest('[data-pages-tree-dir]');
      if (dirBtn) {
        const dirPath = dirBtn.dataset.pagesTreeDir;
        if (pagesTreeExpandedDirs.has(dirPath)) {
          pagesTreeExpandedDirs.delete(dirPath);
        } else {
          pagesTreeExpandedDirs.add(dirPath);
        }
        renderHtmlPagesTree();
        return;
      }

      const fileBtn = e.target.closest('[data-pages-tree-file]');
      if (fileBtn && pagesTreeRepo) {
        const htmlFile = fileBtn.dataset.pagesTreeFile;
        const targetRepoId = pagesTreeRepo.id;
        if (pagesTreeModalInstance) pagesTreeModalInstance.hide();
        if (reportModalInstance) reportModalInstance.hide();
        openWorkspace(targetRepoId, 'preview', htmlFile);
      }
    });
  }

  // Event Listeners — Level 3 (Workspace)
  btnBackToGrid.addEventListener('click', () => {
    if (state.activeClass) {
      showClassDetail(state.activeClass, true);
    } else {
      showClassesView(true);
    }
  });

  document.getElementById('brandHomeLink').addEventListener('click', (e) => {
    if (state.activeClass || state.activeRepoId) {
      e.preventDefault();
      showClassesView(true);
    }
  });

  wsRepoSelect.addEventListener('change', (e) => {
    openWorkspace(e.target.value);
  });

  if (wsBranchSelect) {
    wsBranchSelect.addEventListener('change', async (e) => {
      if (!state.activeRepoId || !e.target.value) return;
      wsBranchSelect.disabled = true;
      await switchRepoBranch(state.activeRepoId, e.target.value, false);
      wsBranchSelect.disabled = false;
    });
  }

  // App Local Runner & Resource Actions
  if (btnRunPythonApp) {
    btnRunPythonApp.addEventListener('click', async () => {
      if (!state.activeRepoId || !pyEntrySelect.value) return;
      const orig = btnRunPythonApp.innerHTML;
      btnRunPythonApp.disabled = true;
      btnRunPythonApp.innerHTML = '<span class="spinner-border spinner-border-sm"></span><span>Đang khởi chạy...</span>';
      try {
        const res = await HubAPI.runLocalAction(state.activeRepoId, {
          action: 'run-python',
          file: pyEntrySelect.value
        });
        appRunLogWrap.classList.remove('d-none');
        if (res.ok) {
          appRunLog.textContent = `[OK] ${res.message}${res.logs ? `\n\n${res.logs}` : ''}`;
          HubUI.toast(res.message);
        } else {
          appRunLog.textContent = `[LỖI] ${res.error || 'Không chạy được ứng dụng.'}${res.logs ? `\n\n${res.logs}` : ''}`;
          HubUI.toast(res.error || 'Ứng dụng gặp lỗi khi chạy.', 'error');
        }
      } catch (err) {
        appRunLogWrap.classList.remove('d-none');
        appRunLog.textContent = `[LỖI] ${err.message}`;
        HubUI.toast(err.message, 'error');
      } finally {
        btnRunPythonApp.disabled = false;
        btnRunPythonApp.innerHTML = orig;
      }
    });
  }

  if (btnOpenLocalFolder) {
    btnOpenLocalFolder.addEventListener('click', async () => {
      if (!state.activeRepoId) return;
      try {
        const res = await HubAPI.runLocalAction(state.activeRepoId, { action: 'open-folder' });
        HubUI.toast(res.message || 'Đã mở thư mục trên máy.');
      } catch (err) {
        HubUI.toast(err.message, 'error');
      }
    });
  }

  if (btnOpenLocalVsCode) {
    btnOpenLocalVsCode.addEventListener('click', async () => {
      if (!state.activeRepoId) return;
      try {
        const res = await HubAPI.runLocalAction(state.activeRepoId, { action: 'open-vscode' });
        HubUI.toast(res.message || 'Đã mở dự án bằng VS Code.');
      } catch (err) {
        HubUI.toast(err.message, 'error');
      }
    });
  }

  if (btnHideAppRunLog) {
    btnHideAppRunLog.addEventListener('click', () => appRunLogWrap.classList.add('d-none'));
  }

  async function renderSelectedQtUiPreview(uiRelPath) {
    if (!state.activeRepoId || !uiRelPath || !qtUiCanvasStage) return;
    qtUiCanvasStage.innerHTML = '<div class="p-4 text-secondary small font-mono">Đang dựng khung giao diện Qt Designer...</div>';
    try {
      const file = await HubAPI.getFile(state.activeRepoId, uiRelPath);
      const repo = state.repos.find((r) => r.id === state.activeRepoId);
      if (file.kind === 'text' && window.QtUiRenderer) {
        QtUiRenderer.render(file.content || '', qtUiCanvasStage, {
          folder: repo ? repo.folder : '',
          uiRelPath
        });
      } else {
        qtUiCanvasStage.innerHTML = '<div class="p-4 text-secondary small">Không đọc được nội dung XML của file .ui.</div>';
      }
    } catch (err) {
      qtUiCanvasStage.innerHTML = `<div class="p-4 text-danger small">${HubUI.escapeHtml(err.message)}</div>`;
    }
  }

  if (qtUiScreenSelect) {
    qtUiScreenSelect.addEventListener('change', (e) => {
      renderSelectedQtUiPreview(e.target.value);
    });
  }

  if (btnViewSelectedUiXml) {
    btnViewSelectedUiXml.addEventListener('click', () => {
      if (!qtUiScreenSelect || !qtUiScreenSelect.value) return;
      setWorkspaceMode('code');
      loadFileContent(qtUiScreenSelect.value);
    });
  }

  if (btnOpenSelectedUiDesigner) {
    btnOpenSelectedUiDesigner.addEventListener('click', async () => {
      if (!state.activeRepoId || !qtUiScreenSelect || !qtUiScreenSelect.value) return;
      try {
        const res = await HubAPI.runLocalAction(state.activeRepoId, {
          action: 'open-ui',
          file: qtUiScreenSelect.value
        });
        HubUI.toast(res.message || 'Đang mở bằng Qt Designer.');
      } catch (err) {
        HubUI.toast(err.message, 'error');
      }
    });
  }

  if (appResourcesSections) {
    appResourcesSections.addEventListener('click', async (e) => {
      const previewUiBtn = e.target.closest('[data-app-preview-ui]');
      if (previewUiBtn) {
        const uiPath = previewUiBtn.dataset.appPreviewUi;
        if (qtUiScreenSelect) qtUiScreenSelect.value = uiPath;
        await renderSelectedQtUiPreview(uiPath);
        if (appUiVisualWrap) appUiVisualWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      const openUiBtn = e.target.closest('[data-app-open-ui]');
      if (openUiBtn && state.activeRepoId) {
        try {
          const res = await HubAPI.runLocalAction(state.activeRepoId, {
            action: 'open-ui',
            file: openUiBtn.dataset.appOpenUi
          });
          HubUI.toast(res.message || 'Đang mở file .ui trên máy.');
        } catch (err) {
          HubUI.toast(err.message, 'error');
        }
        return;
      }

      const viewFileEl = e.target.closest('[data-app-view-file]');
      if (viewFileEl) {
        const filePath = viewFileEl.dataset.appViewFile;
        setWorkspaceMode('code');
        loadFileContent(filePath);
      }
    });
  }

  document.querySelectorAll('.mode-switch button').forEach((btn) => {
    btn.addEventListener('click', () => setWorkspaceMode(btn.dataset.mode));
  });

  if (btnWsAckUpdate) {
    btnWsAckUpdate.addEventListener('click', () => {
      if (state.activeRepoId) ackSingleRepoUpdate(state.activeRepoId);
    });
  }

  btnWsSync.addEventListener('click', () => {
    if (state.activeRepoId) {
      cloneOrSyncSingle(state.activeRepoId, btnWsSync, false);
    }
  });

  htmlPageSelect.addEventListener('change', (e) => {
    if (state.treeData && state.treeData.repo) {
      loadPreviewPage(state.treeData.repo.folder, e.target.value);
    }
  });

  document.querySelectorAll('[data-viewport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-viewport]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const width = btn.dataset.viewport;
      previewIframe.style.width = width;
      previewStage.classList.toggle('framed', width !== '100%');
    });
  });

  btnReloadPreview.addEventListener('click', () => {
    if (previewIframe.src && previewIframe.src !== 'about:blank') {
      previewIframe.src = previewIframe.src;
    }
  });

  async function quickLoginAccount(customAcc = null) {
    if (!state.activeRepoId) return;
    try {
      const hints = state.authHints || (await HubAPI.getAuthHints(state.activeRepoId).catch(() => ({
        accounts: [],
        storageKeys: []
      })));
      state.authHints = hints;

      const foundAcc =
        customAcc ||
        (Array.isArray(hints.accounts) && hints.accounts.length > 0 ? hints.accounts[0] : null);

      const profile = {
        id: (foundAcc && foundAcc.id) || 1,
        username: (foundAcc && foundAcc.username) || 'admin',
        name: (foundAcc && (foundAcc.name || foundAcc.username)) || 'Admin',
        fullName: (foundAcc && (foundAcc.fullName || foundAcc.username)) || 'Admin',
        email: (foundAcc && foundAcc.email) || 'admin@admin.local',
        password: (foundAcc && foundAcc.password) || '123456',
        role: (foundAcc && foundAcc.role) || 'Admin',
        isAdmin: !customAcc || /admin/i.test(String((foundAcc && foundAcc.role) || (foundAcc && foundAcc.username) || '')),
        active: true
      };

      const sessionObjectKeys = [
        'currentUser',
        'teknoloj_current_admin',
        'user',
        'loggedInUser',
        'authUser',
        'adminUser',
        'current_user',
        'account'
      ];
      const booleanTrueKeys = ['daDangNhap', 'isLoggedIn', 'loggedIn', 'isAdmin'];
      const listKeys = new Set(['users', 'accounts', 'teknoloj_admin_accounts']);

      const detectedKeys = Array.isArray(hints.storageKeys) ? hints.storageKeys : [];
      for (const k of detectedKeys) {
        if (/^(users|accounts|.*_accounts)$/i.test(k)) {
          listKeys.add(k);
        } else if (/^(daDangNhap|isLoggedIn|loggedIn|is_?logged)/i.test(k)) {
          if (!booleanTrueKeys.includes(k)) booleanTrueKeys.push(k);
        } else if (!/redirect/i.test(k) && !sessionObjectKeys.includes(k)) {
          sessionObjectKeys.push(k);
        }
      }

      sessionObjectKeys.forEach((k) => {
        localStorage.setItem(k, JSON.stringify(profile));
      });
      booleanTrueKeys.forEach((k) => {
        localStorage.setItem(k, 'true');
      });

      listKeys.forEach((lk) => {
        try {
          const existing = JSON.parse(localStorage.getItem(lk) || '[]');
          const arr = Array.isArray(existing) ? existing : [];
          const hasAcc = arr.some(
            (u) =>
              u &&
              (String(u.username || '').toLowerCase() === String(profile.username).toLowerCase() ||
                String(u.email || '').toLowerCase() === String(profile.email).toLowerCase())
          );
          if (!hasAcc) {
            arr.unshift(profile);
            localStorage.setItem(lk, JSON.stringify(arr));
          }
        } catch {
          localStorage.setItem(lk, JSON.stringify([profile]));
        }
      });

      const currentHtml = htmlPageSelect ? htmlPageSelect.value : '';
      const isAuthPage = /(login|register|dangnhap|dangky|signin|signup)/i.test(currentHtml);
      if (isAuthPage && state.treeData && state.treeData.defaultEntry && state.treeData.repo) {
        htmlPageSelect.value = state.treeData.defaultEntry;
        loadPreviewPage(state.treeData.repo.folder, state.treeData.defaultEntry);
      } else if (previewIframe.src && previewIframe.src !== 'about:blank') {
        previewIframe.src = previewIframe.src;
      }

      HubUI.toast(`Đã đăng nhập nhanh: ${profile.email || profile.username} (${profile.role})`);
    } catch (err) {
      HubUI.toast(`Không thể đăng nhập nhanh: ${err.message}`, 'error');
    }
  }

  function clearTestAuthSession() {
    [
      'currentUser',
      'teknoloj_current_admin',
      'user',
      'loggedInUser',
      'authUser',
      'adminUser',
      'current_user',
      'account',
      'daDangNhap',
      'isLoggedIn',
      'loggedIn',
      'isAdmin'
    ].forEach((k) => localStorage.removeItem(k));
    if (previewIframe.src && previewIframe.src !== 'about:blank') {
      previewIframe.src = previewIframe.src;
    }
    HubUI.toast('Đã xóa phiên đăng nhập test trong trình duyệt.', 'info');
  }

  async function renderQuickAuthDropdown() {
    if (!quickAuthDropdownMenu || !state.activeRepoId) return;
    quickAuthDropdownMenu.innerHTML = '<div class="p-2 text-secondary small"><span class="spinner-border spinner-border-sm me-2"></span>Đang quét tài khoản...</div>';

    const hints = await HubAPI.getAuthHints(state.activeRepoId).catch(() => ({
      accounts: [],
      storageKeys: []
    }));
    state.authHints = hints;

    const accounts = Array.isArray(hints.accounts) ? hints.accounts : [];
    const htmlFiles = (state.treeData && state.treeData.htmlFiles) || [];
    const specialPages = htmlFiles.filter((f) =>
      /(admin|login|dangnhap|register|dangky|index|home|trangchu)/i.test(f)
    );

    const accountsHtml =
      accounts.length > 0
        ? accounts
            .map((acc, idx) => {
              const displayId = acc.email || acc.username || acc.name || `User #${idx + 1}`;
              const subParts = [];
              if (acc.name && acc.name !== displayId) subParts.push(acc.name);
              if (acc.username && acc.email) subParts.push(acc.username);
              if (acc.password) subParts.push(`MK: ${acc.password}`);
              const sourceTag = acc.sourceFile
                ? `<span class="text-secondary font-mono" style="font-size: 0.66rem;" title="Đọc từ ${HubUI.escapeHtml(acc.sourceFile)}"><i class="bi bi-filetype-${acc.sourceKind === 'json' ? 'json text-success' : 'js'} me-1"></i>${HubUI.escapeHtml(acc.sourceFile)}</span>`
                : '';

              return `
                <div class="quick-account-item">
                  <div class="min-w-0 flex-grow-1">
                    <div class="d-flex align-items-center gap-1">
                      <span class="small fw-semibold text-truncate">${HubUI.escapeHtml(displayId)}</span>
                      <span class="badge bg-light text-dark border font-mono" style="font-size: 0.65rem;">${HubUI.escapeHtml(acc.role || 'user')}</span>
                    </div>
                    ${subParts.length ? `<div class="text-secondary font-mono text-truncate" style="font-size: 0.7rem;">${HubUI.escapeHtml(subParts.join(' • '))}</div>` : ''}
                    ${sourceTag ? `<div class="text-truncate">${sourceTag}</div>` : ''}
                  </div>
                  <div class="d-inline-flex gap-1 flex-shrink-0">
                    ${
                      acc.password
                        ? `<button type="button" class="btn btn-sm btn-surface py-0 px-1" data-qa-copy="${HubUI.escapeHtml(acc.password)}" title="Copy mật khẩu"><i class="bi bi-clipboard"></i></button>`
                        : ''
                    }
                    <button type="button" class="btn btn-sm btn-accent py-0 px-2" data-qa-login-idx="${idx}" title="Đăng nhập nhanh bằng tài khoản này">Vào</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="px-2 py-1 small text-secondary">Không tìm thấy tài khoản con nào trong các file .json / .js của bài này.</div>';

    const pagesHtml =
      specialPages.length > 0
        ? `<div class="d-flex flex-wrap gap-1 px-1 mb-2">${specialPages
            .slice(0, 6)
            .map(
              (p) =>
                `<button type="button" class="btn btn-sm btn-surface py-0 px-2 font-mono" style="font-size: 0.74rem;" data-qa-jump-page="${HubUI.escapeHtml(p)}">${HubUI.escapeHtml(p)}</button>`
            )
            .join('')}</div>`
        : '';

    quickAuthDropdownMenu.innerHTML = `
      <div class="d-grid gap-1 mb-2">
        <button type="button" class="btn btn-sm btn-accent d-flex align-items-center justify-content-center gap-1" data-qa-login-admin="true">
          <i class="bi bi-shield-check"></i>
          <span>Đăng nhập nhanh bằng Admin</span>
        </button>
        <button type="button" class="btn btn-sm btn-surface d-flex align-items-center justify-content-center gap-1" data-qa-logout="true">
          <i class="bi bi-box-arrow-right text-danger"></i>
          <span>Đăng xuất test</span>
        </button>
      </div>

      ${pagesHtml ? `<div class="quick-auth-section-title">Chuyển nhanh trang trong bài</div>${pagesHtml}` : ''}

      <div class="quick-auth-section-title d-flex justify-content-between">
        <span>Tài khoản trong bài (${accounts.length})</span>
      </div>
      <div>${accountsHtml}</div>
    `;
  }

  if (btnQuickAdminMenu) {
    btnQuickAdminMenu.addEventListener('show.bs.dropdown', renderQuickAuthDropdown);
  }

  if (quickAuthDropdownMenu) {
    quickAuthDropdownMenu.addEventListener('click', async (e) => {
      const loginAdminBtn = e.target.closest('[data-qa-login-admin]');
      if (loginAdminBtn) {
        await quickLoginAccount(null);
        return;
      }

      const logoutBtn = e.target.closest('[data-qa-logout]');
      if (logoutBtn) {
        clearTestAuthSession();
        return;
      }

      const loginIdxBtn = e.target.closest('[data-qa-login-idx]');
      if (loginIdxBtn) {
        const idx = Number(loginIdxBtn.dataset.qaLoginIdx);
        const acc = state.authHints && state.authHints.accounts && state.authHints.accounts[idx];
        if (acc) await quickLoginAccount(acc);
        return;
      }

      const copyBtn = e.target.closest('[data-qa-copy]');
      if (copyBtn) {
        try {
          await navigator.clipboard.writeText(copyBtn.dataset.qaCopy);
          HubUI.toast(`Đã copy mật khẩu: ${copyBtn.dataset.qaCopy}`);
        } catch {
          HubUI.toast('Không thể copy tự động.', 'error');
        }
        return;
      }

      const jumpBtn = e.target.closest('[data-qa-jump-page]');
      if (jumpBtn && state.treeData && state.treeData.repo) {
        const page = jumpBtn.dataset.qaJumpPage;
        if (htmlPageSelect) htmlPageSelect.value = page;
        loadPreviewPage(state.treeData.repo.folder, page);
      }
    });
  }

  if (btnFabAdminLogin) {
    btnFabAdminLogin.addEventListener('click', () => quickLoginAccount(null));
  }
  if (btnToggleFocusPreview) {
    btnToggleFocusPreview.addEventListener('click', () => setFocusPreviewMode(true));
  }
  if (btnExitFocusPreview) {
    btnExitFocusPreview.addEventListener('click', () => setFocusPreviewMode(false));
  }

  btnSwitchToCodeFromEmpty.addEventListener('click', () => {
    setWorkspaceMode('code');
  });

  fileTreeContainer.addEventListener('click', (e) => {
    const dirRow = e.target.closest('[data-tree-dir]');
    if (dirRow) {
      const dirPath = dirRow.dataset.treeDir;
      if (state.expandedDirs.has(dirPath)) {
        state.expandedDirs.delete(dirPath);
      } else {
        state.expandedDirs.add(dirPath);
      }
      renderFileTree();
      return;
    }

    const fileRow = e.target.closest('[data-tree-file]');
    if (fileRow) {
      loadFileContent(fileRow.dataset.treeFile);
    }
  });

  treeSearchInput.addEventListener('input', (e) => {
    state.treeFilter = e.target.value;
    renderFileTree();
  });

  btnCollapseAll.addEventListener('click', () => {
    state.expandedDirs.clear();
    renderFileTree();
  });

  btnCopyCode.addEventListener('click', async () => {
    if (!state.activeFileText) return;
    try {
      await navigator.clipboard.writeText(state.activeFileText);
      HubUI.toast('Đã sao chép mã nguồn vào clipboard.');
    } catch {
      HubUI.toast('Không thể sao chép tự động.', 'error');
    }
  });

  btnQuickSyncAll.addEventListener('click', async () => {
    const orig = btnQuickSyncAll.innerHTML;
    btnQuickSyncAll.disabled = true;
    btnQuickSyncAll.innerHTML = '<span class="spinner-border spinner-border-sm"></span><span>Đang đồng bộ...</span>';
    try {
      const res = await HubAPI.syncAllRepos();
      const okCount = (res.results || []).filter((r) => r.ok).length;
      const changedCount = (res.results || []).filter((r) => r.changed).length;
      HubUI.toast(
        changedCount > 0
          ? `Đồng bộ xong ${okCount}/${res.results.length} bài — phát hiện ${changedCount} bài có thay đổi mới!`
          : `Đồng bộ xong ${okCount}/${res.results.length} bài (không có thay đổi mới).`
      );
      await loadRepos();
    } catch (err) {
      HubUI.toast(`Lỗi đồng bộ tất cả: ${err.message}`, 'error');
    } finally {
      btnQuickSyncAll.disabled = false;
      btnQuickSyncAll.innerHTML = orig;
    }
  });

  // Init
  loadRepos();
})();
