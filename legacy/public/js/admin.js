// Archival Library Book Admin Console Controller

(function () {
  const state = {
    repos: [],
    classColors: {},
    activeShelf: 'web', // web | app | all | logs
    search: '',
    classFilter: 'all',
    studentFilter: 'all',
    statusFilter: 'all',
    deletingRepoId: null,
    modalStep: 1, // 1: Choose track, 2: Branch-specific form
    modalTrack: 'web',
    modalSourceType: 'git',
    folderInspectOk: true
  };

  // Spine & Topbar DOM
  const shelfNav = document.getElementById('shelfNav');
  const shelfHeading = document.getElementById('shelfHeading');
  const shelfSubheading = document.getElementById('shelfSubheading');
  const shelfTableView = document.getElementById('shelfTableView');
  const shelfLogsView = document.getElementById('shelfLogsView');
  const adminSourcesDir = document.getElementById('adminSourcesDir');
  const adminTableBody = document.getElementById('adminTableBody');
  const adminSearchInput = document.getElementById('adminSearchInput');
  const adminClassFilter = document.getElementById('adminClassFilter');
  const adminStudentFilter = document.getElementById('adminStudentFilter');
  const classSuggestionsList = document.getElementById('classSuggestionsList');
  const adminStatusFilter = document.getElementById('adminStatusFilter');
  const btnSyncAll = document.getElementById('btnSyncAll');
  const btnOpenAddModal = document.getElementById('btnOpenAddModal');
  const gitConsole = document.getElementById('gitConsole');
  const btnClearLogs = document.getElementById('btnClearLogs');

  // Modal DOM
  const repoModalEl = document.getElementById('repoModal');
  const repoModal = new bootstrap.Modal(repoModalEl);
  const repoForm = document.getElementById('repoForm');
  const repoModalTitle = document.getElementById('repoModalTitle');
  const repoModalBody = document.getElementById('repoModalBody');
  const wizardStepsBar = document.getElementById('wizardStepsBar');
  const wizardPill1 = document.getElementById('wizardPill1');
  const wizardPill2 = document.getElementById('wizardPill2');
  const modalStepTrack = document.getElementById('modalStepTrack');
  const modalStepFields = document.getElementById('modalStepFields');
  const selectedTrackBar = document.getElementById('selectedTrackBar');
  const selectedTrackBadge = document.getElementById('selectedTrackBadge');
  const selectedTrackDesc = document.getElementById('selectedTrackDesc');
  const btnChangeTrackStep = document.getElementById('btnChangeTrackStep');
  const btnModalPrevStep = document.getElementById('btnModalPrevStep');
  const btnModalNextStep = document.getElementById('btnModalNextStep');
  const repoIdInput = document.getElementById('repoIdInput');
  const repoTrackInput = document.getElementById('repoTrackInput');
  const repoSourceTypeInput = document.getElementById('repoSourceTypeInput');
  const modalTrackCards = document.getElementById('modalTrackCards');
  const appSourceSwitchWrap = document.getElementById('appSourceSwitchWrap');
  const appSourceModeToggle = document.getElementById('appSourceModeToggle');
  const localFolderFields = document.getElementById('localFolderFields');
  const localModeOptionsWrap = document.getElementById('localModeOptionsWrap');
  const repoLocalPathInput = document.getElementById('repoLocalPathInput');
  const btnPickLocalFolder = document.getElementById('btnPickLocalFolder');
  const folderInspectBox = document.getElementById('folderInspectBox');
  const gitUrlFields = document.getElementById('gitUrlFields');
  const repoUrlInput = document.getElementById('repoUrlInput');
  const repoCanvaInput = document.getElementById('repoCanvaInput');
  const repoStudentInput = document.getElementById('repoStudentInput');
  const repoTitleInput = document.getElementById('repoTitleInput');
  const repoAuthorInput = document.getElementById('repoAuthorInput');
  const repoCategoryInput = document.getElementById('repoCategoryInput');
  const repoFolderInput = document.getElementById('repoFolderInput');
  const repoFolderLabel = document.getElementById('repoFolderLabel');
  const repoFolderPrefix = document.getElementById('repoFolderPrefix');
  const repoBranchInput = document.getElementById('repoBranchInput');
  const repoDescInput = document.getElementById('repoDescInput');
  const authorFieldWrap = document.getElementById('authorFieldWrap');
  const branchFieldWrap = document.getElementById('branchFieldWrap');
  const autoCloneWrap = document.getElementById('autoCloneWrap');
  const repoAutoCloneCheck = document.getElementById('repoAutoCloneCheck');
  const btnSaveRepo = document.getElementById('btnSaveRepo');

  const deleteModalEl = document.getElementById('deleteModal');
  const deleteModal = new bootstrap.Modal(deleteModalEl);
  const deleteRepoName = document.getElementById('deleteRepoName');
  const deleteFilesWrap = document.getElementById('deleteFilesWrap');
  const deleteFolderPath = document.getElementById('deleteFolderPath');
  const deleteFilesCheck = document.getElementById('deleteFilesCheck');
  const btnConfirmDelete = document.getElementById('btnConfirmDelete');

  function appendLog(line) {
    const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
    gitConsole.textContent += `\n[${time}] ${line}`;
    gitConsole.scrollTop = gitConsole.scrollHeight;
  }

  async function loadRepos() {
    try {
      const data = await HubAPI.getRepos();
      state.repos = data.repos || [];
      state.classColors = {
        ...HubUI.loadLocalClassColors(),
        ...(data.classColors || {})
      };
      if (data.sourcesDir) {
        adminSourcesDir.textContent = data.sourcesDir;
      }
      renderShelfBadges();
      renderActiveShelf();
    } catch (err) {
      HubUI.toast(`Lỗi tải dữ liệu: ${err.message}`, 'error');
    }
  }

  function getReposInShelf(shelf = state.activeShelf) {
    if (shelf === 'web') return state.repos.filter((r) => (r.track || 'web') === 'web');
    if (shelf === 'app') return state.repos.filter((r) => (r.track || 'web') === 'app');
    return state.repos;
  }

  function renderShelfBadges() {
    document.getElementById('badgeShelfWeb').textContent = getReposInShelf('web').length;
    document.getElementById('badgeShelfApp').textContent = getReposInShelf('app').length;
    document.getElementById('badgeShelfAll').textContent = state.repos.length;
  }

  function renderActiveShelf() {
    shelfNav.querySelectorAll('.spine-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.shelf === state.activeShelf);
    });

    if (state.activeShelf === 'logs') {
      shelfHeading.textContent = 'Nhật Ký Hệ Thống';
      shelfSubheading.textContent = 'Theo dõi lịch sử clone/pull Git, quét thư mục App và thực thi local.';
      shelfTableView.classList.add('d-none');
      shelfLogsView.classList.remove('d-none');
      return;
    }

    shelfTableView.classList.remove('d-none');
    shelfLogsView.classList.add('d-none');

    if (state.activeShelf === 'web') {
      shelfHeading.textContent = 'Kệ Lớp Web (HTML / CSS / JS)';
      shelfSubheading.innerHTML = `Quản lý đường link GitHub, Canva và đồng bộ mã nguồn về <span class="font-mono text-dark">${HubUI.escapeHtml(adminSourcesDir.textContent)}</span>`;
    } else if (state.activeShelf === 'app') {
      shelfHeading.textContent = 'Kệ Lớp App (Python / PyQt / Qt Designer)';
      shelfSubheading.textContent = 'Nhập bài làm từ Folder trên máy hoặc GitHub, tự động quét .ui / .py / tài nguyên để xem & chạy ngay.';
    } else {
      shelfHeading.textContent = 'Tất Cả Bài Lưu Trữ';
      shelfSubheading.textContent = 'Tổng hợp toàn bộ bài làm của cả nhánh Web và nhánh App trong thư viện.';
    }

    renderKpis();
    renderClassFilterOptions();
    renderStudentFilterOptions();
    renderTable();
  }

  function renderKpis() {
    const scoped = getReposInShelf();
    const total = scoped.length;
    const ready = scoped.filter((r) => r.status === 'cloned').length;
    const totalFiles = scoped.reduce((acc, r) => acc + (r.fileCount || 0), 0);

    document.getElementById('kpiTotal').textContent = total;
    document.getElementById('kpiCloned').textContent = ready;
    document.getElementById('kpiFiles').textContent = totalFiles.toLocaleString('vi-VN');

    const thirdLabel = document.getElementById('kpiThirdLabel');
    const thirdVal = document.getElementById('kpiThirdVal');
    if (state.activeShelf === 'app') {
      const uiTotal = scoped.reduce((acc, r) => acc + (r.uiCount || 0), 0);
      thirdLabel.textContent = 'Tổng màn hình Qt (.ui)';
      thirdVal.textContent = uiTotal;
    } else {
      const canvaCount = scoped.filter((r) => Boolean(r.canvaUrl)).length;
      thirdLabel.textContent = 'Đã gắn link Canva';
      thirdVal.textContent = canvaCount;
    }
  }

  function renderClassFilterOptions() {
    const scoped = getReposInShelf();
    const classes = Array.from(
      new Set(scoped.map((r) => (r.category || 'Chung').trim()))
    ).sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));

    if (state.classFilter !== 'all' && !classes.includes(state.classFilter)) {
      state.classFilter = 'all';
    }

    adminClassFilter.innerHTML = [
      '<option value="all">Tất cả các lớp</option>',
      ...classes.map(
        (cls) => `<option value="${HubUI.escapeHtml(cls)}">${HubUI.escapeHtml(cls)}</option>`
      )
    ].join('');
    adminClassFilter.value = state.classFilter;

    if (classSuggestionsList) {
      const allClasses = Array.from(
        new Set(state.repos.map((r) => (r.category || 'Chung').trim()))
      ).sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));
      classSuggestionsList.innerHTML = allClasses
        .map((cls) => `<option value="${HubUI.escapeHtml(cls)}"></option>`)
        .join('');
    }
  }

  function renderStudentFilterOptions() {
    const scoped = getReposInShelf().filter((r) => {
      const cls = (r.category || 'Chung').trim();
      return state.classFilter === 'all' || cls === state.classFilter;
    });

    const students = Array.from(
      new Set(
        scoped.map((r) => (r.studentName || r.title || r.author || 'Chưa phân loại').trim())
      )
    ).sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));

    if (state.studentFilter !== 'all' && !students.includes(state.studentFilter)) {
      state.studentFilter = 'all';
    }

    adminStudentFilter.innerHTML = [
      '<option value="all">Tất cả học viên</option>',
      ...students.map(
        (name) => `<option value="${HubUI.escapeHtml(name)}">${HubUI.escapeHtml(name)}</option>`
      )
    ].join('');
    adminStudentFilter.value = state.studentFilter;
  }

  function getFilteredRepos() {
    const q = state.search.trim().toLowerCase();
    return getReposInShelf().filter((r) => {
      const cls = (r.category || 'Chung').trim();
      const student = (r.studentName || r.title || r.author || 'Chưa phân loại').trim();
      if (state.classFilter !== 'all' && cls !== state.classFilter) return false;
      if (state.studentFilter !== 'all' && student !== state.studentFilter) return false;
      if (state.statusFilter === 'has-canva' && !r.canvaUrl) return false;
      if (state.statusFilter === 'no-canva' && r.canvaUrl) return false;
      if (
        state.statusFilter !== 'all' &&
        state.statusFilter !== 'has-canva' &&
        state.statusFilter !== 'no-canva' &&
        r.status !== state.statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        student.toLowerCase().includes(q) ||
        cls.toLowerCase().includes(q) ||
        (r.author || '').toLowerCase().includes(q) ||
        (r.folder || '').toLowerCase().includes(q) ||
        (r.url || '').toLowerCase().includes(q) ||
        (r.localPath || '').toLowerCase().includes(q) ||
        (r.canvaUrl || '').toLowerCase().includes(q)
      );
    });
  }

  function renderTable() {
    const list = getFilteredRepos();
    if (list.length === 0) {
      const emptyHint =
        state.activeShelf === 'app'
          ? 'Chưa có bài App (PyQt) nào trong kệ. Bấm "Thêm bài mới" để chọn Folder bài làm trên máy!'
          : 'Chưa có bài nào khớp bộ lọc trong kệ này.';
      adminTableBody.innerHTML = `<tr><td colspan="6" class="text-center text-secondary py-5">${emptyHint}</td></tr>`;
      return;
    }

    adminTableBody.innerHTML = list
      .map((repo) => {
        const isCloned = repo.status === 'cloned' && repo.existsOnDisk;
        const isApp = (repo.track || 'web') === 'app';
        const isLocal = repo.sourceType === 'local';
        const student = (repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim();
        const cls = (repo.category || 'Chung').trim();
        const noteColor = HubUI.resolveClassColor(cls, state.classColors);

        const sourceLine = isLocal
          ? `<div class="small text-truncate text-secondary font-mono" style="max-width: 280px;" title="${HubUI.escapeHtml(repo.localPath)}">
              <i class="bi bi-hdd me-1"></i>${repo.localMode === 'link' ? 'Link trực tiếp:' : 'Copy từ:'} ${HubUI.escapeHtml(repo.localPath)}
            </div>`
          : `<div class="small text-truncate" style="max-width: 280px;">
              <a href="${HubUI.escapeHtml(repo.url)}" target="_blank" rel="noopener" class="font-mono small">
                <i class="bi bi-github me-1"></i>${HubUI.escapeHtml(repo.url)}
              </a>
            </div>`;

        const canvaHtml = repo.canvaUrl
          ? `<div class="small text-truncate mt-1" style="max-width: 280px;">
              <a href="${HubUI.escapeHtml(repo.canvaUrl)}" target="_blank" rel="noopener" class="font-mono small" style="color: var(--bookmark);">
                <i class="bi bi-easel2 me-1"></i>${HubUI.escapeHtml(repo.canvaUrl)}
              </a>
            </div>`
          : `<div class="mt-1"><span class="canva-chip-empty"><i class="bi bi-easel2"></i><span>Chưa có Canva</span></span></div>`;

        const resourceStats = isCloned
          ? isApp
            ? `<div class="small text-secondary font-mono mt-1">${repo.uiCount || 0} .ui • ${repo.pyCount || 0} .py • ${repo.fileCount} files</div>`
            : `<div class="small text-secondary font-mono mt-1">${repo.fileCount} files • ${HubUI.formatBytes(repo.totalBytes)}</div>`
          : '';

        const primarySyncLabel = isLocal ? 'Quét lại' : isCloned ? 'Pull' : 'Clone';
        const primarySyncIcon = isLocal ? 'bi-arrow-clockwise' : isCloned ? 'bi-arrow-repeat' : 'bi-cloud-download';
        const viewUrl = `/?repo=${encodeURIComponent(repo.id)}&mode=${isApp ? 'resources' : 'preview'}`;

        return `
          <tr>
            <td>
              <div class="d-flex align-items-center gap-2 mb-1">
                <span class="student-initial-badge">${HubUI.escapeHtml(HubUI.studentInitial(student))}</span>
                <span class="fw-semibold">${HubUI.escapeHtml(student)}</span>
              </div>
              <div class="small text-secondary fw-medium">${HubUI.escapeHtml(repo.title)}</div>
              <div class="small text-muted text-truncate" style="max-width: 220px;">
                ${HubUI.escapeHtml(repo.description || 'Không có ghi chú')}
              </div>
            </td>
            <td>
              <div class="d-flex flex-wrap align-items-center gap-1 mb-1">
                ${HubUI.trackBadge(repo.track || 'web')}
                <span class="category-chip note-${HubUI.escapeHtml(noteColor)}">${HubUI.escapeHtml(cls)}</span>
              </div>
              <div class="small text-secondary font-mono">${HubUI.escapeHtml(repo.author || (isLocal ? 'Folder local' : 'N/A'))}</div>
            </td>
            <td>
              <div class="folder-chip mb-1">
                <i class="bi bi-folder2"></i>
                <span>${repo.localMode === 'link' ? 'local-link' : `sources/${HubUI.escapeHtml(repo.folder)}`}</span>
              </div>
              ${sourceLine}
              ${canvaHtml}
            </td>
            <td>
              <div class="d-flex flex-wrap align-items-center gap-1">
                ${HubUI.statusBadge(repo.status)}
                ${
                  repo.hasUnreadUpdate
                    ? `<span class="update-pill-book" title="${HubUI.escapeHtml(repo.lastChangeNote || 'Có thay đổi mới')}"><i class="bi bi-stars"></i>Mới</span>`
                    : ''
                }
              </div>
              ${resourceStats}
            </td>
            <td>
              <div class="small fw-medium">${HubUI.formatDateTime(repo.lastSyncedAt)}</div>
              ${
                repo.lastCommit
                  ? `<div class="small text-secondary font-mono text-truncate" style="max-width: 190px;" title="${HubUI.escapeHtml(repo.lastCommit.message)}"><i class="bi bi-git me-1"></i>${HubUI.escapeHtml(repo.lastCommit.hash)} — ${HubUI.escapeHtml(repo.lastCommit.message)}</div>`
                  : ''
              }
            </td>
            <td class="text-end col-actions">
              <div class="d-inline-flex align-items-center gap-1 flex-nowrap">
                ${
                  isApp && isCloned
                    ? `<a href="${viewUrl}" class="btn btn-sm btn-book-primary d-inline-flex align-items-center gap-1" title="Xem giao diện .ui & chạy App ngay">
                        <i class="bi bi-window-sidebar"></i><span>Xem App</span>
                      </a>`
                    : `<button type="button" class="btn btn-sm btn-book-primary d-inline-flex align-items-center gap-1" data-action="sync" data-id="${HubUI.escapeHtml(repo.id)}">
                        <i class="bi ${primarySyncIcon}"></i><span>${primarySyncLabel}</span>
                      </button>`
                }
                <div class="dropdown">
                  <button
                    type="button"
                    class="btn btn-sm btn-book-secondary"
                    data-bs-toggle="dropdown"
                    data-bs-popper-config='{"strategy":"fixed"}'
                    aria-expanded="false"
                    aria-label="Thao tác khác"
                  >
                    <i class="bi bi-three-dots-vertical"></i>
                  </button>
                  <ul class="dropdown-menu dropdown-menu-end book-dropdown">
                    ${
                      repo.hasUnreadUpdate
                        ? `<li><button type="button" class="dropdown-item text-success" data-action="ack-update" data-id="${HubUI.escapeHtml(repo.id)}"><i class="bi bi-check2-circle"></i><span>Đánh dấu đã check</span></button></li>`
                        : ''
                    }
                    ${
                      isCloned
                        ? `<li><a class="dropdown-item" href="${viewUrl}"><i class="bi bi-eye"></i><span>${isApp ? 'Xem giao diện .ui & Tài nguyên' : 'Xem giao diện & Mã nguồn'}</span></a></li>`
                        : ''
                    }
                    ${
                      isApp
                        ? `<li><button type="button" class="dropdown-item" data-action="sync" data-id="${HubUI.escapeHtml(repo.id)}"><i class="bi ${primarySyncIcon}"></i><span>${primarySyncLabel} thư mục</span></button></li>`
                        : ''
                    }
                    ${
                      isCloned
                        ? `<li><button type="button" class="dropdown-item" data-action="open-folder" data-id="${HubUI.escapeHtml(repo.id)}"><i class="bi bi-folder2-open"></i><span>Mở thư mục trên máy</span></button></li>
                           <li><button type="button" class="dropdown-item" data-action="open-vscode" data-id="${HubUI.escapeHtml(repo.id)}"><i class="bi bi-code-slash"></i><span>Mở bằng VS Code</span></button></li>`
                        : ''
                    }
                    <li>
                      <button type="button" class="dropdown-item" data-action="edit" data-id="${HubUI.escapeHtml(repo.id)}">
                        <i class="bi bi-pencil"></i><span>Chỉnh sửa thông tin</span>
                      </button>
                    </li>
                    <li><hr class="dropdown-divider" /></li>
                    <li>
                      <button type="button" class="dropdown-item text-danger" data-action="delete" data-id="${HubUI.escapeHtml(repo.id)}">
                        <i class="bi bi-trash"></i><span>Xóa khỏi thư viện</span>
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // Inline Validation Helpers
  function setFieldError(inputEl, errId, message) {
    const errEl = document.getElementById(errId);
    if (inputEl) inputEl.classList.toggle('is-invalid', Boolean(message));
    if (errEl) {
      errEl.textContent = message || '';
      errEl.classList.toggle('visible', Boolean(message));
    }
    return !message;
  }

  function clearAllFieldErrors() {
    [
      [repoLocalPathInput, 'errLocalPath'],
      [repoUrlInput, 'errGitUrl'],
      [repoCategoryInput, 'errCategory'],
      [repoStudentInput, 'errStudent'],
      [repoTitleInput, 'errTitle'],
      [repoFolderInput, 'errFolder'],
      [repoCanvaInput, 'errCanva']
    ].forEach(([inp, errId]) => setFieldError(inp, errId, ''));
  }

  function validateStep2Form() {
    clearAllFieldErrors();
    const isEdit = Boolean(repoIdInput.value);
    const isLocal = repoSourceTypeInput.value === 'local';
    let firstInvalid = null;
    let valid = true;

    const check = (inputEl, errId, msg) => {
      if (msg) {
        valid = false;
        if (!firstInvalid) firstInvalid = inputEl;
      }
      setFieldError(inputEl, errId, msg);
    };

    if (isLocal) {
      const p = repoLocalPathInput.value.trim();
      if (!p) {
        check(repoLocalPathInput, 'errLocalPath', 'Vui lòng chọn hoặc dán đường dẫn thư mục bài làm.');
      } else if (!state.folderInspectOk) {
        check(repoLocalPathInput, 'errLocalPath', 'Thư mục không tồn tại trên máy. Hãy kiểm tra lại đường dẫn.');
      }
    } else {
      const u = repoUrlInput.value.trim();
      if (!u) {
        check(repoUrlInput, 'errGitUrl', 'Vui lòng nhập đường link GitHub / Git.');
      } else if (!/^https?:\/\/.+/i.test(u)) {
        check(repoUrlInput, 'errGitUrl', 'Link Git phải bắt đầu bằng https:// hoặc http://.');
      }
    }

    if (!repoCategoryInput.value.trim()) {
      check(repoCategoryInput, 'errCategory', 'Vui lòng nhập tên lớp.');
    }
    if (!repoStudentInput.value.trim()) {
      check(repoStudentInput, 'errStudent', 'Vui lòng nhập tên học viên.');
    }
    if (!repoTitleInput.value.trim()) {
      check(repoTitleInput, 'errTitle', 'Vui lòng nhập tên hiển thị bài làm.');
    }

    const folderVal = repoFolderInput.value.trim();
    if (!folderVal) {
      check(repoFolderInput, 'errFolder', 'Vui lòng nhập mã thư mục lưu trữ.');
    } else if (!isEdit && state.repos.some((r) => r.folder.toLowerCase() === folderVal.toLowerCase())) {
      check(repoFolderInput, 'errFolder', `Mã thư mục "${folderVal}" đã tồn tại. Hãy đổi tên khác.`);
    }

    const canvaVal = repoCanvaInput.value.trim();
    if (canvaVal && !/^https?:\/\/.+/i.test(canvaVal)) {
      check(repoCanvaInput, 'errCanva', 'Link Canva không hợp lệ (cần bắt đầu bằng https://).');
    }

    if (firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstInvalid.focus();
    }
    return valid;
  }

  async function inspectLocalFolderPath(folderPath) {
    const cleaned = String(folderPath || '').trim();
    if (!cleaned) {
      state.folderInspectOk = true;
      folderInspectBox.classList.add('d-none');
      return;
    }
    folderInspectBox.className = 'folder-inspect-box';
    folderInspectBox.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Đang quét nhanh thư mục bài làm...';
    folderInspectBox.classList.remove('d-none');

    try {
      const res = await HubAPI.inspectFolder(cleaned);
      if (!res.exists) {
        state.folderInspectOk = false;
        folderInspectBox.className = 'folder-inspect-box inspect-error';
        folderInspectBox.innerHTML = `<i class="bi bi-exclamation-triangle me-1"></i>${HubUI.escapeHtml(res.error || 'Không tìm thấy thư mục trên máy.')}`;
        setFieldError(repoLocalPathInput, 'errLocalPath', 'Thư mục không tồn tại trên máy.');
        return;
      }

      state.folderInspectOk = true;
      setFieldError(repoLocalPathInput, 'errLocalPath', '');
      const hasAppFiles = res.pyCount > 0 || res.uiCount > 0;
      folderInspectBox.className = `folder-inspect-box ${hasAppFiles ? 'inspect-ok' : 'inspect-warn'}`;
      const uiHint =
        res.sampleUiFiles && res.sampleUiFiles.length > 0
          ? `<div class="small font-mono mt-1 opacity-75">File .ui: ${res.sampleUiFiles.map(HubUI.escapeHtml).join(', ')}</div>`
          : '';
      folderInspectBox.innerHTML = `
        <div><i class="bi ${hasAppFiles ? 'bi-check-circle-fill' : 'bi-info-circle-fill'} me-1"></i>
          <strong>Quét nhanh:</strong> ${res.uiCount} file <code>.ui</code> • ${res.pyCount} file <code>.py</code> • ${res.imageCount} ảnh (${res.fileCount} tệp)
          ${res.defaultPythonEntry ? `• Chạy chính: <code>${HubUI.escapeHtml(res.defaultPythonEntry)}</code>` : ''}
        </div>
        ${uiHint}
      `;
    } catch (err) {
      state.folderInspectOk = true;
      folderInspectBox.className = 'folder-inspect-box inspect-warn';
      folderInspectBox.textContent = `Không quét nhanh được (có thể server chưa khởi động lại): ${err.message}`;
    }
  }

  function updateLocalModeLabel() {
    const isLocal = repoSourceTypeInput.value === 'local';
    const localModeRadio = document.querySelector('input[name="localImportMode"]:checked');
    const isLink = isLocal && localModeRadio && localModeRadio.value === 'link';
    if (repoFolderLabel) {
      repoFolderLabel.innerHTML = isLink
        ? 'Mã định danh bài làm <span class="text-danger">*</span>'
        : 'Mã thư mục lưu trữ <span class="text-danger">*</span>';
    }
    if (repoFolderPrefix) {
      repoFolderPrefix.classList.toggle('d-none', isLink);
    }
  }

  function setModalStep(step) {
    const isEdit = Boolean(repoIdInput.value);
    state.modalStep = isEdit ? 2 : step;

    modalStepTrack.classList.toggle('d-none', state.modalStep !== 1);
    modalStepFields.classList.toggle('d-none', state.modalStep !== 2);

    wizardStepsBar.classList.toggle('d-none', isEdit);
    if (!isEdit) {
      wizardPill1.className = `wizard-step-pill ${state.modalStep === 1 ? 'active' : 'done'}`;
      wizardPill1.innerHTML =
        state.modalStep === 1
          ? '<i class="bi bi-1-circle-fill"></i><span>Chọn nhánh</span>'
          : '<i class="bi bi-check-circle-fill"></i><span>Đã chọn nhánh</span>';
      wizardPill2.className = `wizard-step-pill ${state.modalStep === 2 ? 'active' : ''}`;
    }

    selectedTrackBar.classList.toggle('d-none', isEdit);
    btnModalPrevStep.classList.toggle('d-none', isEdit || state.modalStep === 1);
    btnModalNextStep.classList.toggle('d-none', isEdit || state.modalStep === 2);
    btnSaveRepo.classList.toggle('d-none', !isEdit && state.modalStep === 1);

    if (repoModalBody) {
      repoModalBody.scrollTop = 0;
    }
  }

  // Track-First Modal Form Visibility Logic
  function applyModalBranchUI() {
    const track = state.modalTrack;
    const isEdit = Boolean(repoIdInput.value);
    const isApp = track === 'app';

    repoTrackInput.value = track;

    // Highlight active Track card
    modalTrackCards.querySelectorAll('[data-pick-track]').forEach((card) => {
      card.classList.toggle('active', card.dataset.pickTrack === track);
    });

    // Update Step 2 summary bar
    if (selectedTrackBadge) {
      selectedTrackBadge.innerHTML = HubUI.trackBadge(track);
    }
    if (selectedTrackDesc) {
      selectedTrackDesc.textContent = isApp
        ? 'Biểu mẫu cho Lớp App (Python / PyQt / Qt Designer)'
        : 'Biểu mẫu cho Lớp Web (HTML / CSS / JS)';
    }

    // Web ONLY uses Git; App can choose Local Folder (default) or Git
    if (!isApp) {
      state.modalSourceType = 'git';
      appSourceSwitchWrap.classList.add('d-none');
    } else {
      appSourceSwitchWrap.classList.toggle('d-none', isEdit);
      appSourceModeToggle.querySelectorAll('[data-source-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.sourceMode === state.modalSourceType);
      });
    }

    const isLocal = isApp && state.modalSourceType === 'local';
    repoSourceTypeInput.value = isLocal ? 'local' : 'git';

    localFolderFields.classList.toggle('d-none', !isLocal);
    localModeOptionsWrap.classList.toggle('d-none', isEdit);
    gitUrlFields.classList.toggle('d-none', isLocal);

    // Hide irrelevant Git fields when importing Local Folder
    authorFieldWrap.classList.toggle('d-none', isLocal);
    branchFieldWrap.classList.toggle('d-none', isLocal);
    autoCloneWrap.classList.toggle('d-none', isEdit || isLocal);

    // Helpful class placeholder per branch
    repoCategoryInput.placeholder = isApp ? 'VD: PTA01, PTB12...' : 'VD: JSA18, JSB12...';
    if (!isEdit && (!repoCategoryInput.value || repoCategoryInput.value === 'JSA18' || repoCategoryInput.value === 'PTA01')) {
      repoCategoryInput.value = isApp ? 'PTA01' : 'JSA18';
    }

    updateLocalModeLabel();
  }

  function openAddModal() {
    repoModalTitle.textContent = 'Thêm bài mới vào Thư viện';
    repoIdInput.value = '';
    repoForm.reset();
    clearAllFieldErrors();
    state.folderInspectOk = true;
    folderInspectBox.classList.add('d-none');

    state.modalTrack = state.activeShelf === 'app' ? 'app' : 'web';
    state.modalSourceType = state.modalTrack === 'app' ? 'local' : 'git';
    repoAutoCloneCheck.checked = true;
    document.getElementById('localModeCopy').checked = true;

    applyModalBranchUI();
    setModalStep(1);
    repoModal.show();
  }

  function openEditModal(repoId) {
    const repo = state.repos.find((r) => r.id === repoId);
    if (!repo) return;

    repoModalTitle.textContent = `Chỉnh sửa: ${repo.title}`;
    repoIdInput.value = repo.id;
    clearAllFieldErrors();
    state.folderInspectOk = true;
    folderInspectBox.classList.add('d-none');

    state.modalTrack = (repo.track || 'web') === 'app' ? 'app' : 'web';
    state.modalSourceType = repo.sourceType === 'local' ? 'local' : 'git';

    repoUrlInput.value = repo.url || '';
    repoLocalPathInput.value = repo.localPath || '';
    repoCanvaInput.value = repo.canvaUrl || '';
    repoStudentInput.value = repo.studentName || repo.title || '';
    repoTitleInput.value = repo.title || '';
    repoAuthorInput.value = repo.author || '';
    repoCategoryInput.value = repo.category || 'Chung';
    repoFolderInput.value = repo.folder || '';
    repoBranchInput.value = repo.branch || '';
    repoDescInput.value = repo.description || '';

    applyModalBranchUI();
    setModalStep(2);
    repoModal.show();
  }

  function openDeleteModal(repoId) {
    const repo = state.repos.find((r) => r.id === repoId);
    if (!repo) return;
    state.deletingRepoId = repo.id;
    deleteRepoName.textContent = `${repo.studentName || repo.title} — ${repo.title}`;
    const isLinkedLocal = repo.sourceType === 'local' && repo.localMode === 'link';
    deleteFilesWrap.classList.toggle('d-none', isLinkedLocal);
    deleteFolderPath.textContent = `sources/${repo.folder}`;
    deleteFilesCheck.checked = !isLinkedLocal;
    deleteModal.show();
  }

  function suggestFromGitUrl(urlStr) {
    try {
      const cleaned = urlStr.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
      const u = new URL(cleaned);
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length >= 2) {
        const owner = parts[0];
        const repoName = parts[1].replace(/\.git$/i, '');
        const folder = `${owner}-${repoName}`.replace(/[^a-zA-Z0-9._-]/g, '-');
        if (parts.length >= 4 && parts[2] === 'tree' && repoBranchInput && !repoBranchInput.value.trim()) {
          repoBranchInput.value = decodeURIComponent(parts.slice(3).join('/'));
        } else if (parts.length >= 5 && parts[2] === '-' && parts[3] === 'tree' && repoBranchInput && !repoBranchInput.value.trim()) {
          repoBranchInput.value = decodeURIComponent(parts.slice(4).join('/'));
        }
        if (!repoStudentInput.value.trim()) repoStudentInput.value = owner;
        if (!repoTitleInput.value.trim()) repoTitleInput.value = `${repoName} (${owner})`;
        if (!repoAuthorInput.value.trim()) repoAuthorInput.value = owner;
        if (!repoFolderInput.value.trim()) repoFolderInput.value = folder;
      }
    } catch {
      // ignore partial URL
    }
  }

  function suggestFromLocalPath(fullPath) {
    const cleaned = String(fullPath || '').trim().replace(/[\\/]+$/, '');
    if (!cleaned) return;
    const parts = cleaned.split(/[\\/]/);
    const base = parts[parts.length - 1] || 'app-project';
    const safeFolder = base.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
    if (!repoStudentInput.value.trim()) repoStudentInput.value = base;
    if (!repoTitleInput.value.trim()) repoTitleInput.value = base;
    if (!repoFolderInput.value.trim()) repoFolderInput.value = safeFolder;
  }

  async function syncSingle(repoId, btnEl) {
    const repo = state.repos.find((r) => r.id === repoId);
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
    }
    appendLog(`Bắt đầu đồng bộ/quét ${repo ? repo.title : repoId}...`);
    try {
      const res = await HubAPI.syncRepo(repoId);
      appendLog(`[OK] (${res.action}) ${res.repo.folder}: ${res.logs}`);
      HubUI.toast(`Hoàn tất: ${res.repo.title}`);
      await loadRepos();
    } catch (err) {
      appendLog(`[LỖI] ${repo ? repo.folder : repoId}: ${err.message}`);
      HubUI.toast(`Thất bại: ${err.message}`, 'error');
      await loadRepos();
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origHtml;
      }
    }
  }

  // Events
  shelfNav.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-shelf]');
    if (!btn || btn.disabled) return;
    state.activeShelf = btn.dataset.shelf;
    state.classFilter = 'all';
    state.studentFilter = 'all';
    state.statusFilter = 'all';
    adminStatusFilter.value = 'all';
    renderActiveShelf();
  });

  adminSearchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderTable();
  });

  adminClassFilter.addEventListener('change', (e) => {
    state.classFilter = e.target.value;
    renderStudentFilterOptions();
    renderTable();
  });

  adminStudentFilter.addEventListener('change', (e) => {
    state.studentFilter = e.target.value;
    renderTable();
  });

  adminStatusFilter.addEventListener('change', (e) => {
    state.statusFilter = e.target.value;
    renderTable();
  });

  btnOpenAddModal.addEventListener('click', openAddModal);

  modalTrackCards.addEventListener('click', (e) => {
    const card = e.target.closest('[data-pick-track]');
    if (!card || card.disabled) return;
    state.modalTrack = card.dataset.pickTrack;
    if (!repoIdInput.value) {
      state.modalSourceType = state.modalTrack === 'app' ? 'local' : 'git';
    }
    clearAllFieldErrors();
    applyModalBranchUI();
    setModalStep(2);
  });

  if (btnModalNextStep) {
    btnModalNextStep.addEventListener('click', () => {
      applyModalBranchUI();
      setModalStep(2);
    });
  }

  if (btnModalPrevStep) {
    btnModalPrevStep.addEventListener('click', () => setModalStep(1));
  }

  if (btnChangeTrackStep) {
    btnChangeTrackStep.addEventListener('click', () => setModalStep(1));
  }

  appSourceModeToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-source-mode]');
    if (!btn) return;
    state.modalSourceType = btn.dataset.sourceMode;
    clearAllFieldErrors();
    applyModalBranchUI();
  });

  document.querySelectorAll('input[name="localImportMode"]').forEach((radio) => {
    radio.addEventListener('change', updateLocalModeLabel);
  });

  btnPickLocalFolder.addEventListener('click', async () => {
    const orig = btnPickLocalFolder.innerHTML;
    btnPickLocalFolder.disabled = true;
    btnPickLocalFolder.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Đang mở...';
    try {
      const res = await HubAPI.pickFolder();
      if (!res.cancelled && res.path) {
        repoLocalPathInput.value = res.path;
        suggestFromLocalPath(res.path);
        await inspectLocalFolderPath(res.path);
      }
    } catch (err) {
      HubUI.toast(`Không mở được hộp thoại chọn thư mục: ${err.message}`, 'error');
    } finally {
      btnPickLocalFolder.disabled = false;
      btnPickLocalFolder.innerHTML = orig;
    }
  });

  repoLocalPathInput.addEventListener('blur', () => {
    const val = repoLocalPathInput.value.trim();
    if (!repoIdInput.value && val) suggestFromLocalPath(val);
    if (val) inspectLocalFolderPath(val);
  });

  repoUrlInput.addEventListener('blur', () => {
    const val = repoUrlInput.value.trim();
    if (!repoIdInput.value && val) suggestFromGitUrl(val);
    if (val && !/^https?:\/\/.+/i.test(val)) {
      setFieldError(repoUrlInput, 'errGitUrl', 'Link Git phải bắt đầu bằng https:// hoặc http://.');
    } else {
      setFieldError(repoUrlInput, 'errGitUrl', '');
    }
  });

  repoCanvaInput.addEventListener('blur', () => {
    const val = repoCanvaInput.value.trim();
    if (val && !/^https?:\/\/.+/i.test(val)) {
      setFieldError(repoCanvaInput, 'errCanva', 'Link Canva không hợp lệ (cần bắt đầu bằng https://).');
    } else {
      setFieldError(repoCanvaInput, 'errCanva', '');
    }
  });

  repoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.modalStep === 1 && !repoIdInput.value) {
      setModalStep(2);
      return;
    }
    if (!validateStep2Form()) return;
    const id = repoIdInput.value.trim();
    const isLocal = repoSourceTypeInput.value === 'local';
    const localModeRadio = document.querySelector('input[name="localImportMode"]:checked');

    const payload = {
      track: repoTrackInput.value,
      sourceType: isLocal ? 'local' : 'git',
      localPath: isLocal ? repoLocalPathInput.value.trim() : '',
      localMode: localModeRadio ? localModeRadio.value : 'copy',
      url: isLocal ? '' : repoUrlInput.value.trim(),
      canvaUrl: repoCanvaInput.value.trim(),
      studentName: repoStudentInput.value.trim(),
      title: repoTitleInput.value.trim(),
      author: isLocal ? repoStudentInput.value.trim() : repoAuthorInput.value.trim(),
      category: repoCategoryInput.value.trim() || 'Chung',
      folder: repoFolderInput.value.trim(),
      branch: isLocal ? '' : repoBranchInput.value.trim(),
      description: repoDescInput.value.trim(),
      autoClone: !id && !isLocal && repoAutoCloneCheck.checked
    };

    const orig = btnSaveRepo.innerHTML;
    btnSaveRepo.disabled = true;
    btnSaveRepo.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Đang xử lý...';

    try {
      if (id) {
        const res = await HubAPI.updateRepo(id, payload);
        appendLog(`[CẬP NHẬT] ${res.repo.title} (${res.repo.track})`);
        HubUI.toast('Đã cập nhật thông tin bài làm.');
      } else {
        appendLog(
          isLocal
            ? `[NHẬP FOLDER APP] ${payload.localPath} -> ${payload.folder}`
            : `[THÊM GIT] ${payload.url} -> sources/${payload.folder}`
        );
        const res = await HubAPI.createRepo(payload);
        if (res.logs) appendLog(`[LOG] ${res.logs}`);
        HubUI.toast(
          isLocal
            ? 'Đã nhập & quét thư mục App thành công!'
            : payload.autoClone
            ? 'Đã thêm và clone Git thành công!'
            : 'Đã thêm link Git mới.'
        );
        // Switch active shelf to the created track so user sees it immediately
        if (payload.track === 'app' || payload.track === 'web') {
          state.activeShelf = payload.track;
        }
      }
      repoModal.hide();
      await loadRepos();
    } catch (err) {
      appendLog(`[LỖI] ${err.message}`);
      HubUI.toast(err.message, 'error');
    } finally {
      btnSaveRepo.disabled = false;
      btnSaveRepo.innerHTML = orig;
    }
  });

  adminTableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'sync') {
      syncSingle(id, btn);
    } else if (action === 'edit') {
      openEditModal(id);
    } else if (action === 'delete') {
      openDeleteModal(id);
    } else if (action === 'ack-update') {
      try {
        await HubAPI.ackRepoUpdate(id);
        HubUI.toast('Đã đánh dấu kiểm tra xong bài này.');
        await loadRepos();
      } catch (err) {
        HubUI.toast(err.message, 'error');
      }
    } else if (action === 'open-folder' || action === 'open-vscode') {
      try {
        const res = await HubAPI.runLocalAction(id, { action });
        HubUI.toast(res.message || 'Đã mở thành công.');
      } catch (err) {
        HubUI.toast(err.message, 'error');
      }
    }
  });

  btnConfirmDelete.addEventListener('click', async () => {
    if (!state.deletingRepoId) return;
    const orig = btnConfirmDelete.innerHTML;
    btnConfirmDelete.disabled = true;
    btnConfirmDelete.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Đang xóa...';
    try {
      const deleteFiles = !deleteFilesWrap.classList.contains('d-none') && deleteFilesCheck.checked;
      await HubAPI.deleteRepo(state.deletingRepoId, deleteFiles);
      appendLog(`[XÓA] Đã xóa ${state.deletingRepoId}`);
      HubUI.toast('Đã xóa bài làm khỏi thư viện.');
      deleteModal.hide();
      state.deletingRepoId = null;
      await loadRepos();
    } catch (err) {
      HubUI.toast(`Không thể xóa: ${err.message}`, 'error');
    } finally {
      btnConfirmDelete.disabled = false;
      btnConfirmDelete.innerHTML = orig;
    }
  });

  btnSyncAll.addEventListener('click', async () => {
    const orig = btnSyncAll.innerHTML;
    btnSyncAll.disabled = true;
    btnSyncAll.innerHTML = '<span class="spinner-border spinner-border-sm"></span><span>Đang đồng bộ...</span>';
    appendLog('--- Bắt đầu Đồng bộ / Quét toàn bộ thư viện ---');
    try {
      const res = await HubAPI.syncAllRepos();
      (res.results || []).forEach((item) => {
        appendLog(`[${item.ok ? 'OK' : 'LỖI'}] (${item.action}) ${item.folder}: ${item.logs}`);
      });
      const okCount = (res.results || []).filter((r) => r.ok).length;
      const changedCount = (res.results || []).filter((r) => r.changed).length;
      HubUI.toast(
        changedCount > 0
          ? `Đồng bộ xong ${okCount}/${res.results.length} bài — ${changedCount} bài có thay đổi mới!`
          : `Đồng bộ xong ${okCount}/${res.results.length} bài (chưa có thay đổi mới).`
      );
      await loadRepos();
    } catch (err) {
      appendLog(`[LỖI TỔNG] ${err.message}`);
      HubUI.toast(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      btnSyncAll.disabled = false;
      btnSyncAll.innerHTML = orig;
    }
  });

  btnClearLogs.addEventListener('click', () => {
    gitConsole.textContent = '[Đã xóa nhật ký]';
  });

  loadRepos();
})();
