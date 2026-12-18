const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');
const crypto = require('crypto');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const WEB_DIST_DIR = path.resolve(ROOT_DIR, '..', 'apps', 'web', 'dist');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DATA_FILE = path.join(DATA_DIR, 'repos.json');
const CLASSES_FILE = path.join(DATA_DIR, 'classes.json');
const SOURCES_DIR = path.join(ROOT_DIR, 'sources');

// Ensure directories exist
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(SOURCES_DIR, { recursive: true });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.bmp']);
const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp3', '.wav', '.ogg', '.mp4', '.webm', '.avi', '.mov',
  '.pdf', '.zip', '.rar', '.7z', '.tar', '.gz', '.exe', '.dll', '.bin'
]);

const IGNORED_DIRS = new Set(['.git', 'node_modules', '.next', '.nuxt', '__pycache__']);

function readRepos() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, '[]', 'utf8');
      return [];
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to read repos.json:', err.message);
    return [];
  }
}

function writeRepos(repos) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(repos, null, 2), 'utf8');
}

const VALID_CLASS_COLORS = new Set(['yellow', 'mint', 'sky', 'lavender', 'peach', 'rose']);
const VALID_TRACKS = new Set(['web', 'app', 'gamemaker']);

function normalizeTrack(raw) {
  const val = String(raw || 'web').trim().toLowerCase();
  return VALID_TRACKS.has(val) ? val : 'web';
}

function readClassColors() {
  try {
    if (!fs.existsSync(CLASSES_FILE)) {
      fs.writeFileSync(CLASSES_FILE, '{}', 'utf8');
      return {};
    }
    const raw = fs.readFileSync(CLASSES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeClassColors(map) {
  fs.writeFileSync(CLASSES_FILE, JSON.stringify(map, null, 2), 'utf8');
}

function sanitizeFolderName(name) {
  return String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseGitUrlInfo(rawUrl) {
  const cleaned = String(rawUrl || '').trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  const parts = parsed.pathname.split('/').filter(Boolean);
  const owner = parts[0] || 'repo';
  const repoName = (parts[1] || 'project').replace(/\.git$/i, '');

  let normalizedUrl = cleaned;
  let extractedBranch = '';

  // Support GitHub/Gitea URLs pasted with /tree/<branch> or /blob/<branch>/...
  if (parts.length >= 3 && (parts[2] === 'tree' || parts[2] === 'blob' || parts[2] === 'commits')) {
    normalizedUrl = `${parsed.origin}/${owner}/${repoName}`;
    if (parts[2] === 'tree' && parts.length >= 4) {
      extractedBranch = decodeURIComponent(parts.slice(3).join('/'));
    }
  } else if (parts.length >= 4 && parts[2] === '-' && parts[3] === 'tree') {
    // Support GitLab URLs pasted with /-/tree/<branch>
    normalizedUrl = `${parsed.origin}/${owner}/${repoName}`;
    if (parts.length >= 5) {
      extractedBranch = decodeURIComponent(parts.slice(4).join('/'));
    }
  }

  return {
    normalizedUrl,
    extractedBranch,
    owner,
    repoName,
    defaultFolder: sanitizeFolderName(`${owner}-${repoName}`),
    defaultTitle: `${repoName} (${owner})`
  };
}

function isInsideDir(baseDir, targetPath) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget === resolvedBase) return true;
  return resolvedTarget.startsWith(resolvedBase + path.sep);
}

function runGit(args, cwd) {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      {
        cwd,
        timeout: 120000,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }
      },
      (error, stdout, stderr) => {
        resolve({
          ok: !error,
          code: error ? error.code : 0,
          stdout: (stdout || '').trim(),
          stderr: (stderr || '').trim(),
          error: error ? error.message : null
        });
      }
    );
  });
}

function resolveRepoDir(repo) {
  if (repo && repo.sourceType === 'local' && repo.localMode === 'link' && repo.localPath) {
    return path.resolve(repo.localPath);
  }
  return path.join(SOURCES_DIR, repo.folder);
}

function copyProjectFolder(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (
      entry.isDirectory() &&
      (IGNORED_DIRS.has(entry.name) || entry.name === 'venv' || entry.name === '.venv')
    ) {
      continue;
    }
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyProjectFolder(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function pickLocalFolderWindows() {
  return new Promise((resolve) => {
    const psScript = [
      'Add-Type -AssemblyName System.Windows.Forms;',
      '$f = New-Object System.Windows.Forms.FolderBrowserDialog;',
      '$f.Description = "Chon thu muc bai lam cua hoc vien";',
      '$f.ShowNewFolderButton = $false;',
      '$top = New-Object System.Windows.Forms.Form;',
      '$top.TopMost = $true;',
      'if ($f.ShowDialog($top) -eq [System.Windows.Forms.DialogResult]::OK) {',
      '  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8;',
      '  Write-Output $f.SelectedPath',
      '}'
    ].join(' ');

    execFile(
      'powershell.exe',
      ['-NoProfile', '-STA', '-Command', psScript],
      { timeout: 120000, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        if (err) {
          return resolve({ ok: false, error: 'Không mở được hộp thoại chọn thư mục.' });
        }
        const selected = (stdout || '').trim();
        if (!selected) {
          return resolve({ ok: true, cancelled: true, path: '' });
        }
        return resolve({
          ok: true,
          cancelled: false,
          path: selected,
          folderName: sanitizeFolderName(path.basename(selected))
        });
      }
    );
  });
}

function scanRepoDisk(targetDir) {
  if (!targetDir || !fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
    return {
      existsOnDisk: false,
      fileCount: 0,
      dirCount: 0,
      totalBytes: 0,
      htmlFiles: [],
      defaultEntry: null,
      tree: []
    };
  }

  let fileCount = 0;
  let dirCount = 0;
  let totalBytes = 0;
  let pyCount = 0;
  let uiCount = 0;
  const htmlFiles = [];

  function walk(currentDir, relPrefix) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return [];
    }

    entries.sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1;
      if (!a.isDirectory() && b.isDirectory()) return 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });

    const nodes = [];
    for (const entry of entries) {
      if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        dirCount++;
        const children = walk(fullPath, relPath);
        nodes.push({
          name: entry.name,
          path: relPath,
          type: 'dir',
          children
        });
      } else if (entry.isFile()) {
        fileCount++;
        let size = 0;
        try {
          size = fs.statSync(fullPath).size;
        } catch {
          size = 0;
        }
        totalBytes += size;
        const ext = path.extname(entry.name).toLowerCase();
        if (ext === '.html' || ext === '.htm') {
          htmlFiles.push(relPath);
        } else if (ext === '.py') {
          pyCount++;
        } else if (ext === '.ui') {
          uiCount++;
        }
        nodes.push({
          name: entry.name,
          path: relPath,
          type: 'file',
          ext,
          size
        });
      }
    }
    return nodes;
  }

  const tree = walk(targetDir, '');

  // Pick best default HTML entry point (index.html > home/trangchu/main > shallowest)
  let defaultEntry = null;
  if (htmlFiles.length > 0) {
    const rankName = (filePath) => {
      const base = path.basename(filePath).toLowerCase();
      if (base === 'index.html' || base === 'index.htm') return 0;
      if (
        base === 'home.html' ||
        base === 'trangchu.html' ||
        base === 'trang-chu.html' ||
        base === 'trang_chu.html' ||
        base === 'main.html'
      ) {
        return 1;
      }
      return 2;
    };

    const sorted = [...htmlFiles].sort((a, b) => {
      const aRank = rankName(a);
      const bRank = rankName(b);
      if (aRank !== bRank) return aRank - bRank;
      const aDepth = a.split('/').length;
      const bDepth = b.split('/').length;
      if (aDepth !== bDepth) return aDepth - bDepth;
      return a.localeCompare(b);
    });
    defaultEntry = sorted[0];
  }

  return {
    existsOnDisk: true,
    fileCount,
    dirCount,
    totalBytes,
    pyCount,
    uiCount,
    htmlFiles,
    defaultEntry,
    tree
  };
}

function parseQtUiSummary(fullPath) {
  try {
    const raw = fs.readFileSync(fullPath, 'utf8');
    const classMatch = raw.match(/<class>([^<]+)<\/class>/i);
    const titleMatch = raw.match(
      /<property\s+name="windowTitle"[^>]*>[\s\S]*?<string[^>]*>([^<]*)<\/string>/i
    );
    const widgetMatches = [...raw.matchAll(/<widget\s+class="([^"]+)"/gi)];
    const typeCounts = new Map();
    for (const m of widgetMatches) {
      const wType = m[1];
      typeCounts.set(wType, (typeCounts.get(wType) || 0) + 1);
    }
    const topWidgets = Array.from(typeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));

    return {
      windowClass: classMatch ? classMatch[1].trim() : null,
      windowTitle: titleMatch ? titleMatch[1].trim() : null,
      widgetCount: widgetMatches.length,
      topWidgets
    };
  } catch {
    return { windowClass: null, windowTitle: null, widgetCount: 0, topWidgets: [] };
  }
}

function scanAppResources(repoDir, folderKey) {
  if (!repoDir || !fs.existsSync(repoDir) || !fs.statSync(repoDir).isDirectory()) {
    return {
      existsOnDisk: false,
      pythonFiles: [],
      defaultPythonEntry: null,
      uiFiles: [],
      images: [],
      stylesAndData: []
    };
  }

  const pythonFiles = [];
  const uiFiles = [];
  const images = [];
  const stylesAndData = [];
  const styleDataExts = new Set([
    '.qss', '.css', '.json', '.csv', '.db', '.sqlite', '.sqlite3', '.txt', '.md', '.ini', '.yml', '.yaml', '.xml'
  ]);

  function walk(currentDir, relPrefix) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory() && (IGNORED_DIRS.has(entry.name) || entry.name === 'venv' || entry.name === '.venv')) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, relPath);
      } else if (entry.isFile()) {
        let size = 0;
        try {
          size = fs.statSync(fullPath).size;
        } catch {
          size = 0;
        }
        const ext = path.extname(entry.name).toLowerCase();
        const rawUrl = `/preview/${encodeURIComponent(folderKey)}/${relPath
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`;

        if (ext === '.py') {
          let hasMain = false;
          let hasQt = false;
          try {
            const snippet = fs.readFileSync(fullPath, 'utf8').slice(0, 12000);
            hasMain = /if\s+__name__\s*==\s*['"]__main__['"]/.test(snippet);
            hasQt = /(PyQt5|PyQt6|PySide6|PySide2|QApplication|uic\.loadUi)/.test(snippet);
          } catch {
            // ignore read error
          }
          pythonFiles.push({ path: relPath, name: entry.name, size, hasMain, hasQt });
        } else if (ext === '.ui') {
          const summary = parseQtUiSummary(fullPath);
          uiFiles.push({ path: relPath, name: entry.name, size, ...summary });
        } else if (IMAGE_EXTS.has(ext)) {
          images.push({ path: relPath, name: entry.name, ext, size, rawUrl });
        } else if (styleDataExts.has(ext)) {
          const kind = ext === '.qss' || ext === '.css' ? 'style' : 'data';
          stylesAndData.push({ path: relPath, name: entry.name, ext, size, kind, rawUrl });
        }
      }
    }
  }

  walk(repoDir, '');

  const rankPy = (item) => {
    const base = item.name.toLowerCase();
    const depth = item.path.split('/').length;
    if (base === 'main.py' && depth === 1) return 0;
    if (base === 'app.py' && depth === 1) return 1;
    if (base === 'run.py' && depth === 1) return 2;
    if (base === 'main.py') return 3;
    if (item.hasMain && item.hasQt) return 4;
    if (item.hasMain) return 5;
    if (item.hasQt) return 6;
    return 10 + depth;
  };

  pythonFiles.sort((a, b) => rankPy(a) - rankPy(b) || a.path.localeCompare(b.path));
  uiFiles.sort((a, b) => a.path.localeCompare(b.path));
  images.sort((a, b) => a.path.localeCompare(b.path));
  stylesAndData.sort((a, b) => a.path.localeCompare(b.path));

  return {
    existsOnDisk: true,
    pythonFiles,
    defaultPythonEntry: pythonFiles.length > 0 ? pythonFiles[0].path : null,
    uiFiles,
    images,
    stylesAndData
  };
}

function scanProjectAuthHints(repoDir) {
  if (!repoDir || !fs.existsSync(repoDir) || !fs.statSync(repoDir).isDirectory()) {
    return { accounts: [], storageKeys: [] };
  }

  const accounts = [];
  const seenAccounts = new Set();
  const storageKeys = new Set();
  const authKeyPattern = /(current|login|logged|auth|user|admin|session|dangnhap|taikhoan)/i;

  function addAccount(acc) {
    if (!acc || (!acc.username && !acc.email && !acc.name)) return;
    const key = `${String(acc.username || '').toLowerCase()}|${String(acc.email || '').toLowerCase()}|${String(acc.sourceFile || '')}`;
    if (seenAccounts.has(key)) return;
    seenAccounts.add(key);
    accounts.push(acc);
  }

  function extractAccountsFromJsonValue(node, relFile, depth = 0) {
    if (!node || depth > 5) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        extractAccountsFromJsonValue(item, relFile, depth + 1);
      }
      return;
    }
    if (typeof node !== 'object') return;

    const username = node.username ?? node.userName ?? node.tenDangNhap ?? node.taiKhoan ?? node.account ?? '';
    const email = node.email ?? node.mail ?? '';
    const password = node.password ?? node.pass ?? node.matKhau ?? node.mk ?? '';
    const name = node.fullName ?? node.fullname ?? node.name ?? node.hoTen ?? node.ten ?? '';
    const role = node.role ?? node.vaiTro ?? node.quyen ?? node.type ?? '';

    const hasIdentity = Boolean(String(username).trim() || String(email).trim());
    const hasCredentialOrRole = Boolean(
      String(password).trim() ||
      String(role).trim() ||
      node.password !== undefined ||
      node.matKhau !== undefined
    );

    if (hasIdentity && hasCredentialOrRole) {
      addAccount({
        id: node.id || 1,
        username: String(username || '').trim(),
        email: String(email || '').trim(),
        name: String(name || '').trim(),
        password: String(password || '').trim(),
        role: String(role || 'user').trim(),
        active: node.active !== false && node.trangThai !== false,
        sourceFile: relFile,
        sourceKind: 'json'
      });
      return;
    }

    for (const val of Object.values(node)) {
      if (val && typeof val === 'object') {
        extractAccountsFromJsonValue(val, relFile, depth + 1);
      }
    }
  }

  function walk(dir, relPrefix = '') {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        walk(path.join(dir, entry.name), relPrefix ? `${relPrefix}/${entry.name}` : entry.name);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (ext !== '.js' && ext !== '.json') continue;

      const relFile = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      const fullPath = path.join(dir, entry.name);
      let stat;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        continue;
      }
      if (stat.size > 400 * 1024) continue;

      let content = '';
      try {
        content = fs.readFileSync(fullPath, 'utf8');
      } catch {
        continue;
      }

      // 1. Detect localStorage keys related to auth/session
      const lsMatches = content.matchAll(/localStorage\.(?:get|set)Item\(\s*['"]([^'"]+)['"]/g);
      for (const m of lsMatches) {
        if (authKeyPattern.test(m[1])) {
          storageKeys.add(m[1]);
        }
      }

      // 2. Deep-scan JSON user/admin records
      if (ext === '.json') {
        try {
          const parsed = JSON.parse(content);
          extractAccountsFromJsonValue(parsed, relFile, 0);
        } catch {
          // ignore non-standard json
        }
      }

      // 3. Detect inline JS account literals (e.g. { username: "admin", email: "...", password: "...", role: "Admin" })
      if (ext === '.js') {
        const objMatches = content.matchAll(/\{[^{}]{10,320}(?:username|email|tenDangNhap|taiKhoan)[^{}]{5,220}(?:password|matKhau)[^{}]{0,200}\}/gi);
        for (const om of objMatches) {
          const block = om[0];
          const uMatch = block.match(/(?:username|tenDangNhap|taiKhoan)\s*:\s*['"]([^'"]+)['"]/i);
          const eMatch = block.match(/email\s*:\s*['"]([^'"]+)['"]/i);
          const pMatch = block.match(/(?:password|matKhau)\s*:\s*['"]([^'"]+)['"]/i);
          const rMatch = block.match(/(?:role|vaiTro)\s*:\s*['"]([^'"]+)['"]/i);
          const nMatch = block.match(/(?:fullName|name|hoTen)\s*:\s*['"]([^'"]+)['"]/i);
          if (uMatch || eMatch) {
            addAccount({
              id: 1,
              username: uMatch ? uMatch[1] : '',
              email: eMatch ? eMatch[1] : '',
              name: nMatch ? nMatch[1] : '',
              password: pMatch ? pMatch[1] : '',
              role: rMatch ? rMatch[1] : 'user',
              active: true,
              sourceFile: relFile,
              sourceKind: 'js'
            });
          }
        }
      }
    }
  }

  walk(repoDir, '');

  // Sort: JSON accounts + Admin accounts first
  accounts.sort((a, b) => {
    const aAdm = /admin/i.test(`${a.role} ${a.username} ${a.email}`) ? 0 : 1;
    const bAdm = /admin/i.test(`${b.role} ${b.username} ${b.email}`) ? 0 : 1;
    if (aAdm !== bAdm) return aAdm - bAdm;
    const aJson = a.sourceKind === 'json' ? 0 : 1;
    const bJson = b.sourceKind === 'json' ? 0 : 1;
    return aJson - bJson;
  });

  return {
    accounts: accounts.slice(0, 50),
    storageKeys: Array.from(storageKeys)
  };
}

function runLocalPython(repoDir, relPyPath) {
  return new Promise((resolve) => {
    const fullPy = path.join(repoDir, relPyPath);
    if (!isInsideDir(repoDir, fullPy) || !fs.existsSync(fullPy)) {
      return resolve({ statusCode: 404, payload: { ok: false, error: 'Không tìm thấy file Python.' } });
    }

    const pyCwd = path.dirname(fullPy);
    const pyFile = path.basename(fullPy);
    let stdout = '';
    let stderr = '';
    let settled = false;

    const child = spawn('python', [pyFile], {
      cwd: pyCwd,
      windowsHide: false,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    child.stdout.on('data', (d) => {
      if (stdout.length < 16000) stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      if (stderr.length < 16000) stderr += d.toString();
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      resolve({
        statusCode: 500,
        payload: { ok: false, error: `Không chạy được Python: ${err.message}` }
      });
    });

    child.on('exit', (code) => {
      if (settled) return;
      settled = true;
      const output = [stdout.trim(), stderr.trim()].filter(Boolean).join('\n');
      if (code === 0) {
        resolve({
          statusCode: 200,
          payload: {
            ok: true,
            status: 'exited',
            message: `Đã chạy xong ${relPyPath} (exit code 0).`,
            logs: output
          }
        });
      } else {
        resolve({
          statusCode: 200,
          payload: {
            ok: false,
            status: 'crashed',
            error: `Ứng dụng dừng sớm (exit code ${code}).`,
            logs: output || 'Không có thông báo lỗi chi tiết.'
          }
        });
      }
    });

    // If the GUI window stays alive after 1.6s, detach streams and report launched!
    setTimeout(() => {
      if (settled) return;
      settled = true;
      const output = [stdout.trim(), stderr.trim()].filter(Boolean).join('\n');
      resolve({
        statusCode: 200,
        payload: {
          ok: true,
          status: 'running',
          pid: child.pid,
          message: `Đang mở ứng dụng ${relPyPath} trên máy tính (PID ${child.pid}).`,
          logs: output
        }
      });
    }, 1600);
  });
}

function launchLocalTool(command, args, cwd) {
  return new Promise((resolve) => {
    try {
      const child = spawn(command, args, {
        cwd,
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      });
      child.on('error', (err) => resolve({ ok: false, error: err.message }));
      child.unref();
      resolve({ ok: true });
    } catch (err) {
      resolve({ ok: false, error: err.message });
    }
  });
}

function normalizeOptionalUrl(rawUrl) {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) return { ok: true, value: '' };
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Đường link Canva phải bắt đầu bằng https:// hoặc http://' };
    }
    return { ok: true, value: cleaned };
  } catch {
    return { ok: false, error: 'Đường link Canva không hợp lệ.' };
  }
}

function isValidBranchName(name) {
  const s = String(name || '').trim();
  if (!s || s.length > 180) return false;
  if (s.startsWith('-') || s.startsWith('/') || s.endsWith('/') || s.endsWith('.')) return false;
  if (s.includes('..') || s.includes('@{') || s.includes('\\') || /\s/.test(s)) return false;
  return /^[A-Za-z0-9._/-]+$/.test(s);
}

async function resolveGitBranchRef(repoDir, branchName) {
  const remoteRef = `refs/remotes/origin/${branchName}`;
  const checkRemote = await runGit(['show-ref', '--verify', '--quiet', remoteRef], repoDir);
  if (checkRemote.ok) return `origin/${branchName}`;
  const localRef = `refs/heads/${branchName}`;
  const checkLocal = await runGit(['show-ref', '--verify', '--quiet', localRef], repoDir);
  if (checkLocal.ok) return branchName;
  return null;
}

async function listGitBranches(repoDir, forceFetch = false) {
  const hasGit = fs.existsSync(path.join(repoDir, '.git'));
  if (!hasGit) {
    return { isGit: false, currentBranch: '', branches: [] };
  }

  const headRes = await runGit(['rev-parse', '--abbrev-ref', 'HEAD'], repoDir);
  const currentBranch = headRes.ok ? headRes.stdout.trim() : '';

  const existingRemotes = await runGit(
    ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin'],
    repoDir
  );
  const remoteList = existingRemotes.ok
    ? existingRemotes.stdout.split('\n').map((s) => s.trim()).filter((s) => s && s !== 'origin/HEAD')
    : [];

  if (forceFetch || remoteList.length <= 1) {
    await runGit(['config', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*'], repoDir);
    await runGit(['fetch', '--depth', '1', '--prune', 'origin'], repoDir);
  }

  const branchMap = new Map();
  const fmt = '%(refname:short)|%(objectname:short)|%(committerdate:iso)|%(subject)';

  const remoteRefs = await runGit(['for-each-ref', `--format=${fmt}`, 'refs/remotes/origin'], repoDir);
  if (remoteRefs.ok && remoteRefs.stdout) {
    for (const line of remoteRefs.stdout.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('|');
      const fullRef = (parts[0] || '').trim();
      if (!fullRef || fullRef === 'origin/HEAD' || fullRef === 'origin') continue;
      const shortName = fullRef.replace(/^origin\//, '');
      branchMap.set(shortName, {
        name: shortName,
        ref: fullRef,
        hash: (parts[1] || '').trim(),
        date: (parts[2] || '').trim(),
        subject: parts.slice(3).join('|').trim(),
        isCurrent: shortName === currentBranch,
        source: 'remote'
      });
    }
  }

  const localRefs = await runGit(['for-each-ref', `--format=${fmt}`, 'refs/heads'], repoDir);
  if (localRefs.ok && localRefs.stdout) {
    for (const line of localRefs.stdout.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('|');
      const shortName = (parts[0] || '').trim();
      if (!shortName) continue;
      if (!branchMap.has(shortName)) {
        branchMap.set(shortName, {
          name: shortName,
          ref: shortName,
          hash: (parts[1] || '').trim(),
          date: (parts[2] || '').trim(),
          subject: parts.slice(3).join('|').trim(),
          isCurrent: shortName === currentBranch,
          source: 'local'
        });
      }
    }
  }

  const branches = Array.from(branchMap.values()).sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    if (a.name === 'main' || a.name === 'master') return -1;
    if (b.name === 'main' || b.name === 'master') return 1;
    return a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });
  });

  return { isGit: true, currentBranch, branches };
}

function readTextFileSmart(fullPath) {
  const buf = fs.readFileSync(fullPath);
  if (buf.length === 0) return '';

  let decoded = '';

  // 1. UTF-8 BOM (EF BB BF)
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    decoded = buf.subarray(3).toString('utf8');
  }
  // 2. UTF-16 LE BOM (FF FE)
  else if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    decoded = buf.subarray(2).toString('utf16le');
  }
  // 3. UTF-16 BE BOM (FE FF)
  else if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const body = Buffer.from(buf.subarray(2));
    for (let i = 0; i + 1 < body.length; i += 2) {
      const tmp = body[i];
      body[i] = body[i + 1];
      body[i + 1] = tmp;
    }
    decoded = body.toString('utf16le');
  } else {
    // 4. Heuristic UTF-16 without BOM (check null-byte distribution in first 512 bytes)
    const sampleLen = Math.min(buf.length, 512);
    let evenNulls = 0;
    let oddNulls = 0;
    for (let i = 0; i < sampleLen; i++) {
      if (buf[i] === 0x00) {
        if (i % 2 === 0) evenNulls++;
        else oddNulls++;
      }
    }
    const pairs = Math.floor(sampleLen / 2);
    if (pairs >= 4 && oddNulls > pairs * 0.3 && evenNulls < pairs * 0.1) {
      decoded = buf.toString('utf16le');
    } else if (pairs >= 4 && evenNulls > pairs * 0.3 && oddNulls < pairs * 0.1) {
      const swapped = Buffer.from(buf);
      for (let i = 0; i + 1 < swapped.length; i += 2) {
        const tmp = swapped[i];
        swapped[i] = swapped[i + 1];
        swapped[i + 1] = tmp;
      }
      decoded = swapped.toString('utf16le');
    } else {
      // 5. Try strict UTF-8; fall back to Windows-1258 (Vietnamese legacy) / Windows-1252
      try {
        decoded = new TextDecoder('utf-8', { fatal: true }).decode(buf);
      } catch {
        try {
          decoded = new TextDecoder('windows-1258').decode(buf);
        } catch {
          decoded = buf.toString('latin1');
        }
      }
    }
  }

  return decoded.replace(/^\uFEFF/, '').normalize('NFC');
}

function enrichRepo(repo) {
  const repoDir = resolveRepoDir(repo);
  const scan = scanRepoDisk(repoDir);
  const effectiveStatus =
    repo.status === 'error'
      ? 'error'
      : scan.existsOnDisk
      ? 'cloned'
      : 'pending';

  return {
    ...repo,
    track: normalizeTrack(repo.track),
    sourceType: repo.sourceType === 'local' ? 'local' : 'git',
    localMode: repo.localMode === 'link' ? 'link' : 'copy',
    localPath: repo.localPath || '',
    resolvedDir: repoDir,
    studentName: (repo.studentName || repo.title || repo.author || 'Chưa phân loại').trim(),
    canvaUrl: (repo.canvaUrl || '').trim(),
    hasUnreadUpdate: Boolean(repo.hasUnreadUpdate),
    lastChangedAt: repo.lastChangedAt || null,
    lastChangeNote: repo.lastChangeNote || '',
    status: effectiveStatus,
    existsOnDisk: scan.existsOnDisk,
    fileCount: scan.fileCount,
    dirCount: scan.dirCount,
    totalBytes: scan.totalBytes,
    pyCount: scan.pyCount || 0,
    uiCount: scan.uiCount || 0,
    htmlFiles: scan.htmlFiles,
    defaultEntry: scan.defaultEntry,
    previewUrl: scan.defaultEntry
      ? `/preview/${encodeURIComponent(repo.folder)}/${scan.defaultEntry
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`
      : null
  };
}

async function syncSingleRepo(repoId) {
  const repos = readRepos();
  const idx = repos.findIndex((r) => r.id === repoId);
  if (idx === -1) {
    return { statusCode: 404, payload: { error: 'Không tìm thấy repository.' } };
  }

  let repo = repos[idx];
  if (repo.sourceType !== 'local' && repo.url) {
    const parsedGit = parseGitUrlInfo(repo.url);
    if (parsedGit && (parsedGit.normalizedUrl !== repo.url || (!repo.branch && parsedGit.extractedBranch))) {
      repo = {
        ...repo,
        url: parsedGit.normalizedUrl,
        branch: repo.branch || parsedGit.extractedBranch || ''
      };
      repos[idx] = repo;
      writeRepos(repos);
    }
  }

  if (repo.sourceType === 'local') {
    const targetDir = resolveRepoDir(repo);
    const beforeScan = scanRepoDisk(targetDir);
    if (repo.localMode === 'copy' && repo.localPath && fs.existsSync(repo.localPath)) {
      if (isInsideDir(SOURCES_DIR, targetDir) && targetDir !== path.resolve(SOURCES_DIR)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
        copyProjectFolder(repo.localPath, targetDir);
      }
    }
    const afterScan = scanRepoDisk(targetDir);
    const exists = afterScan.existsOnDisk;
    const changed =
      exists &&
      (beforeScan.fileCount !== afterScan.fileCount ||
        beforeScan.totalBytes !== afterScan.totalBytes);
    const nowIso = new Date().toISOString();
    repos[idx] = {
      ...repo,
      status: exists ? 'cloned' : 'error',
      lastSyncedAt: nowIso,
      hasUnreadUpdate: changed ? true : Boolean(repo.hasUnreadUpdate),
      lastChangedAt: changed ? nowIso : repo.lastChangedAt || null,
      lastChangeNote: changed
        ? `Cập nhật thư mục (${afterScan.fileCount} files)`
        : repo.lastChangeNote || '',
      lastError: exists ? null : `Không tìm thấy thư mục: ${targetDir}`
    };
    writeRepos(repos);
    return {
      statusCode: exists ? 200 : 404,
      payload: {
        ok: exists,
        changed,
        action: 'rescan',
        logs: exists
          ? `Đã quét lại thư mục local: ${targetDir}${changed ? ' (phát hiện có thay đổi)' : ''}`
          : `Không tìm thấy thư mục: ${targetDir}`,
        repo: enrichRepo(repos[idx])
      }
    };
  }

  const targetDir = path.join(SOURCES_DIR, repo.folder);
  if (!isInsideDir(SOURCES_DIR, targetDir) || targetDir === path.resolve(SOURCES_DIR)) {
    return { statusCode: 400, payload: { error: 'Tên thư mục không hợp lệ.' } };
  }

  const hasGitDir = fs.existsSync(path.join(targetDir, '.git'));
  let result;
  let action;

  if (hasGitDir) {
    action = 'pull';
    result = await runGit(['pull', '--ff-only'], targetDir);
    if (!result.ok) {
      // Fallback: fetch + reset hard to origin HEAD for clean student repo sync
      const fetchRes = await runGit(['fetch', '--depth', '1', 'origin'], targetDir);
      if (fetchRes.ok) {
        const resetRes = await runGit(['reset', '--hard', 'FETCH_HEAD'], targetDir);
        if (resetRes.ok) {
          result = {
            ok: true,
            stdout: [fetchRes.stdout, resetRes.stdout].filter(Boolean).join('\n'),
            stderr: [fetchRes.stderr, resetRes.stderr].filter(Boolean).join('\n')
          };
        }
      }
    }
  } else {
    action = 'clone';
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    const cloneArgs = ['clone', '--depth', '1'];
    if (repo.branch && repo.branch.trim()) {
      cloneArgs.push('--branch', repo.branch.trim());
    }
    cloneArgs.push(repo.url, targetDir);
    result = await runGit(cloneArgs, SOURCES_DIR);
  }

  const logs = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();

  if (result.ok) {
    const commitRes = await runGit(
      ['log', '-1', '--pretty=format:%h|%s|%ci'],
      targetDir
    );
    let lastCommit = null;
    if (commitRes.ok && commitRes.stdout) {
      const [hash, message, date] = commitRes.stdout.split('|');
      lastCommit = { hash, message, date };
    }

    const prevHash = repo.lastCommit && repo.lastCommit.hash ? repo.lastCommit.hash : null;
    const newHash = lastCommit && lastCommit.hash ? lastCommit.hash : null;
    const changed = action === 'clone' || (Boolean(newHash) && newHash !== prevHash);
    const nowIso = new Date().toISOString();

    repos[idx] = {
      ...repo,
      status: 'cloned',
      lastSyncedAt: nowIso,
      lastCommit,
      hasUnreadUpdate: changed ? true : Boolean(repo.hasUnreadUpdate),
      lastChangedAt: changed ? nowIso : repo.lastChangedAt || null,
      lastChangeNote: changed
        ? action === 'clone'
          ? 'Mới clone về máy'
          : `Commit mới ${newHash}${lastCommit && lastCommit.message ? `: ${lastCommit.message}` : ''}`
        : repo.lastChangeNote || '',
      lastError: null
    };
    writeRepos(repos);

    return {
      statusCode: 200,
      payload: {
        ok: true,
        changed,
        action,
        logs: logs || (action === 'clone' ? 'Cloned successfully.' : 'Already up to date.'),
        repo: enrichRepo(repos[idx])
      }
    };
  } else {
    repos[idx] = {
      ...repo,
      status: 'error',
      lastError: logs || result.error || 'Git operation failed'
    };
    writeRepos(repos);

    return {
      statusCode: 500,
      payload: {
        ok: false,
        action,
        error: logs || result.error || 'Không thể clone/pull repository.',
        repo: enrichRepo(repos[idx])
      }
    };
  }
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const base = path.basename(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = { 'Content-Type': contentType };
    if (ext === '.html' || base === 'sw.js' || base === 'registersw.js' || ext === '.webmanifest') {
      headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
    }
    res.writeHead(200, headers);
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500);
      }
      res.end();
    });
    stream.pipe(res);
  });
}

function isAllowedLocalHost(hostHeader) {
  if (!hostHeader) return false;
  const host = String(hostHeader).toLowerCase().trim();
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

function isAllowedLocalOrigin(originHeader) {
  if (!originHeader) return true;
  try {
    const u = new URL(originHeader);
    return (u.protocol === 'http:' || u.protocol === 'https:') &&
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  if (!isAllowedLocalHost(req.headers.host)) {
    return sendJson(res, 403, { error: 'Forbidden host' });
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  if (pathname.startsWith('/api/') && !isAllowedLocalOrigin(req.headers.origin)) {
    return sendJson(res, 403, { error: 'Forbidden origin' });
  }

  try {
    // 1. API Routes
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, sourcesDir: SOURCES_DIR });
    }

    if (pathname === '/api/system/pick-folder' && method === 'POST') {
      const picked = await pickLocalFolderWindows();
      return sendJson(res, picked.ok ? 200 : 500, picked);
    }

    if (pathname === '/api/system/inspect-folder' && method === 'POST') {
      const body = await readRequestBody(req);
      const rawPath = String(body.path || '').trim();
      if (!rawPath) {
        return sendJson(res, 200, { ok: false, exists: false, error: 'Chưa nhập đường dẫn thư mục.' });
      }
      const resolved = path.resolve(rawPath);
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
        return sendJson(res, 200, {
          ok: false,
          exists: false,
          error: `Không tìm thấy thư mục trên máy: ${resolved}`
        });
      }
      const scan = scanRepoDisk(resolved);
      const appRes = scanAppResources(resolved, sanitizeFolderName(path.basename(resolved)) || 'preview');
      return sendJson(res, 200, {
        ok: true,
        exists: true,
        path: resolved,
        folderName: sanitizeFolderName(path.basename(resolved)),
        fileCount: scan.fileCount,
        pyCount: appRes.pythonFiles.length,
        uiCount: appRes.uiFiles.length,
        imageCount: appRes.images.length,
        styleDataCount: appRes.stylesAndData.length,
        defaultPythonEntry: appRes.defaultPythonEntry,
        sampleUiFiles: appRes.uiFiles.slice(0, 4).map((u) => u.name)
      });
    }

    if (pathname === '/api/repos' && method === 'GET') {
      const repos = readRepos().map(enrichRepo);
      const classColors = readClassColors();
      return sendJson(res, 200, { repos, classColors, sourcesDir: SOURCES_DIR });
    }

    if (pathname === '/api/classes' && method === 'GET') {
      return sendJson(res, 200, { classColors: readClassColors() });
    }

    const classAckMatch = pathname.match(/^\/api\/classes\/([^/]+)\/ack-updates$/);
    if (classAckMatch && method === 'POST') {
      const className = decodeURIComponent(classAckMatch[1]).trim();
      const repos = readRepos();
      let count = 0;
      const updated = repos.map((r) => {
        if ((r.category || 'Chung').trim() === className && r.hasUnreadUpdate) {
          count++;
          return { ...r, hasUnreadUpdate: false };
        }
        return r;
      });
      writeRepos(updated);
      return sendJson(res, 200, { ok: true, className, clearedCount: count });
    }

    const classMatch = pathname.match(/^\/api\/classes\/([^/]+)$/);
    if (classMatch && method === 'PUT') {
      const className = decodeURIComponent(classMatch[1]).trim();
      if (!className) return sendJson(res, 400, { error: 'Tên lớp không hợp lệ.' });
      const body = await readRequestBody(req);
      const color = String(body.color || '').trim().toLowerCase();
      if (!VALID_CLASS_COLORS.has(color)) {
        return sendJson(res, 400, { error: 'Mã màu không hợp lệ.' });
      }
      const colors = readClassColors();
      colors[className] = color;
      writeClassColors(colors);
      return sendJson(res, 200, { ok: true, className, color, classColors: colors });
    }

    if (pathname === '/api/repos' && method === 'POST') {
      const body = await readRequestBody(req);
      const track = normalizeTrack(body.track);
      const sourceType = body.sourceType === 'local' ? 'local' : 'git';
      const repos = readRepos();

      const canvaCheck = normalizeOptionalUrl(body.canvaUrl);
      if (!canvaCheck.ok) {
        return sendJson(res, 400, { error: canvaCheck.error });
      }

      if (sourceType === 'local') {
        const rawLocalPath = String(body.localPath || '').trim();
        if (!rawLocalPath) {
          return sendJson(res, 400, { error: 'Vui lòng chọn hoặc nhập đường dẫn thư mục bài làm.' });
        }
        const resolvedLocal = path.resolve(rawLocalPath);
        if (!fs.existsSync(resolvedLocal) || !fs.statSync(resolvedLocal).isDirectory()) {
          return sendJson(res, 400, { error: `Thư mục không tồn tại trên máy: ${resolvedLocal}` });
        }

        const localMode = body.localMode === 'link' ? 'link' : 'copy';
        const baseName = path.basename(resolvedLocal);
        const folder = sanitizeFolderName(body.folder || baseName);
        if (!folder) {
          return sendJson(res, 400, { error: 'Tên thư mục lưu trữ không hợp lệ.' });
        }
        if (repos.some((r) => r.folder.toLowerCase() === folder.toLowerCase())) {
          return sendJson(res, 409, {
            error: `Thư mục "${folder}" đã tồn tại trong danh sách. Hãy chọn tên khác.`
          });
        }

        if (localMode === 'copy') {
          const destDir = path.join(SOURCES_DIR, folder);
          if (fs.existsSync(destDir)) {
            fs.rmSync(destDir, { recursive: true, force: true });
          }
          copyProjectFolder(resolvedLocal, destDir);
        }

        const id =
          sanitizeFolderName(`${folder}-${crypto.randomBytes(2).toString('hex')}`).toLowerCase();

        const newRepo = {
          id,
          track,
          sourceType: 'local',
          localMode,
          localPath: resolvedLocal,
          title: (body.title || baseName).trim(),
          studentName: (body.studentName || body.title || baseName).trim(),
          author: (body.author || body.studentName || 'Local').trim(),
          category: (body.category || (track === 'app' ? 'PTA01' : 'Chung')).trim(),
          url: '',
          canvaUrl: canvaCheck.value,
          folder,
          description: (body.description || '').trim(),
          branch: '',
          status: 'cloned',
          lastSyncedAt: new Date().toISOString(),
          lastCommit: null,
          lastError: null,
          createdAt: new Date().toISOString()
        };

        repos.push(newRepo);
        writeRepos(repos);

        return sendJson(res, 201, {
          ok: true,
          created: true,
          logs:
            localMode === 'copy'
              ? `Đã copy & quét thư mục "${resolvedLocal}" -> sources/${folder}`
              : `Đã liên kết & quét trực tiếp thư mục "${resolvedLocal}"`,
          repo: enrichRepo(newRepo)
        });
      }

      const urlInfo = parseGitUrlInfo(body.url);
      if (!urlInfo) {
        return sendJson(res, 400, {
          error: 'Đường link Git không hợp lệ. Vui lòng nhập URL bắt đầu bằng https:// hoặc http://'
        });
      }

      const folder = sanitizeFolderName(body.folder || urlInfo.defaultFolder);
      if (!folder) {
        return sendJson(res, 400, { error: 'Tên thư mục không hợp lệ.' });
      }
      if (repos.some((r) => r.folder.toLowerCase() === folder.toLowerCase())) {
        return sendJson(res, 409, {
          error: `Thư mục "${folder}" đã tồn tại trong danh sách. Hãy chọn tên thư mục khác.`
        });
      }

      const id =
        sanitizeFolderName(`${folder}-${crypto.randomBytes(2).toString('hex')}`).toLowerCase();

      const newRepo = {
        id,
        track,
        sourceType: 'git',
        localMode: 'copy',
        localPath: '',
        title: (body.title || urlInfo.defaultTitle).trim(),
        studentName: (body.studentName || body.title || urlInfo.owner).trim(),
        author: (body.author || urlInfo.owner).trim(),
        category: (body.category || 'Chung').trim(),
        url: urlInfo.normalizedUrl,
        canvaUrl: canvaCheck.value,
        folder,
        description: (body.description || '').trim(),
        branch: (body.branch || urlInfo.extractedBranch || '').trim(),
        status: 'pending',
        lastSyncedAt: null,
        lastCommit: null,
        lastError: null,
        createdAt: new Date().toISOString()
      };

      repos.push(newRepo);
      writeRepos(repos);

      if (body.autoClone) {
        const syncRes = await syncSingleRepo(newRepo.id);
        return sendJson(res, syncRes.statusCode === 200 ? 201 : syncRes.statusCode, {
          ...syncRes.payload,
          created: true
        });
      }

      return sendJson(res, 201, { ok: true, repo: enrichRepo(newRepo) });
    }

    if (pathname === '/api/repos/sync-all' && method === 'POST') {
      const repos = readRepos();
      const results = [];
      for (const repo of repos) {
        const syncRes = await syncSingleRepo(repo.id);
        results.push({
          id: repo.id,
          folder: repo.folder,
          title: repo.title,
          ok: syncRes.statusCode === 200,
          changed: Boolean(syncRes.payload && syncRes.payload.changed),
          action: syncRes.payload.action,
          logs: syncRes.payload.logs || syncRes.payload.error
        });
      }
      const updated = readRepos().map(enrichRepo);
      return sendJson(res, 200, { ok: true, results, repos: updated });
    }

    // Dynamic /api/repos/:id routes
    const repoMatch = pathname.match(/^\/api\/repos\/([^/]+)(?:\/(sync|tree|file|resources|action|ack-update|auth-hints|branches|branch-diff|checkout-branch))?$/);
    if (repoMatch) {
      const repoId = decodeURIComponent(repoMatch[1]);
      const subAction = repoMatch[2] || null;

      if (subAction === 'sync' && method === 'POST') {
        const syncRes = await syncSingleRepo(repoId);
        return sendJson(res, syncRes.statusCode, syncRes.payload);
      }

      if (subAction === 'branches' && method === 'GET') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });
        const repoDir = resolveRepoDir(repo);
        if (!fs.existsSync(repoDir)) {
          return sendJson(res, 200, { ok: true, isGit: false, currentBranch: '', branches: [] });
        }
        const forceFetch = parsedUrl.searchParams.get('refresh') === '1';
        const info = await listGitBranches(repoDir, forceFetch);
        return sendJson(res, 200, { ok: true, repoId, ...info });
      }

      if (subAction === 'branch-diff' && method === 'GET') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });
        const repoDir = resolveRepoDir(repo);
        if (!fs.existsSync(path.join(repoDir, '.git'))) {
          return sendJson(res, 400, { error: 'Dự án này không phải kho Git.' });
        }

        const base = (parsedUrl.searchParams.get('base') || '').trim();
        const compare = (parsedUrl.searchParams.get('compare') || '').trim();
        if (!isValidBranchName(base) || !isValidBranchName(compare)) {
          return sendJson(res, 400, { error: 'Tên branch so sánh không hợp lệ.' });
        }

        const baseRef = await resolveGitBranchRef(repoDir, base);
        const compareRef = await resolveGitBranchRef(repoDir, compare);
        if (!baseRef || !compareRef) {
          return sendJson(res, 404, { error: 'Không tìm thấy một trong hai branch để so sánh.' });
        }

        const [statusRes, numstatRes] = await Promise.all([
          runGit(['diff', '--name-status', baseRef, compareRef], repoDir),
          runGit(['diff', '--numstat', baseRef, compareRef], repoDir)
        ]);

        if (!statusRes.ok) {
          return sendJson(res, 500, { error: statusRes.stderr || 'Không thể so sánh 2 branch.' });
        }

        const numMap = new Map();
        if (numstatRes.ok && numstatRes.stdout) {
          for (const line of numstatRes.stdout.split('\n')) {
            if (!line.trim()) continue;
            const parts = line.split('\t');
            if (parts.length >= 3) {
              const ins = parts[0] === '-' ? null : parseInt(parts[0], 10) || 0;
              const del = parts[1] === '-' ? null : parseInt(parts[1], 10) || 0;
              const filePath = parts.slice(2).join('\t');
              numMap.set(filePath, { insertions: ins, deletions: del });
            }
          }
        }

        const summary = { total: 0, added: 0, modified: 0, deleted: 0, renamed: 0, insertions: 0, deletions: 0 };
        const files = [];
        for (const line of (statusRes.stdout || '').split('\n')) {
          if (!line.trim()) continue;
          const parts = line.split('\t');
          const rawStatus = (parts[0] || '').trim();
          const code = rawStatus.charAt(0).toUpperCase();
          const filePath = code === 'R' && parts.length >= 3 ? `${parts[1]} → ${parts[2]}` : (parts[1] || '').trim();
          const lookupKey = code === 'R' && parts.length >= 3 ? parts[2] : filePath;
          const stats = numMap.get(lookupKey) || { insertions: 0, deletions: 0 };

          summary.total++;
          if (code === 'A') summary.added++;
          else if (code === 'D') summary.deleted++;
          else if (code === 'R') summary.renamed++;
          else summary.modified++;

          if (typeof stats.insertions === 'number') summary.insertions += stats.insertions;
          if (typeof stats.deletions === 'number') summary.deletions += stats.deletions;

          files.push({
            status: code,
            path: filePath,
            insertions: stats.insertions,
            deletions: stats.deletions
          });
        }

        return sendJson(res, 200, {
          ok: true,
          base,
          compare,
          summary,
          files
        });
      }

      if (subAction === 'checkout-branch' && method === 'POST') {
        const repos = readRepos();
        const idx = repos.findIndex((r) => r.id === repoId);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });

        const repo = repos[idx];
        const repoDir = resolveRepoDir(repo);
        if (!fs.existsSync(path.join(repoDir, '.git'))) {
          return sendJson(res, 400, { error: 'Dự án này không phải kho Git.' });
        }

        const body = await readRequestBody(req);
        const branch = String(body.branch || '').trim();
        if (!isValidBranchName(branch)) {
          return sendJson(res, 400, { error: 'Tên branch không hợp lệ.' });
        }

        let targetRef = await resolveGitBranchRef(repoDir, branch);
        if (!targetRef) {
          await runGit(['fetch', '--depth', '1', 'origin', `${branch}:refs/remotes/origin/${branch}`], repoDir);
          targetRef = await resolveGitBranchRef(repoDir, branch);
        }
        if (!targetRef) {
          return sendJson(res, 404, { error: `Không tìm thấy branch "${branch}".` });
        }

        const checkoutArgs = targetRef.startsWith('origin/')
          ? ['checkout', '-B', branch, targetRef]
          : ['checkout', branch];
        const checkoutRes = await runGit(checkoutArgs, repoDir);
        if (!checkoutRes.ok) {
          return sendJson(res, 500, { error: checkoutRes.stderr || checkoutRes.error || 'Không thể chuyển branch.' });
        }
        await runGit(['reset', '--hard'], repoDir);

        const commitRes = await runGit(['log', '-1', '--pretty=format:%h|%s|%ci'], repoDir);
        let lastCommit = repo.lastCommit || null;
        if (commitRes.ok && commitRes.stdout) {
          const [hash, message, date] = commitRes.stdout.split('|');
          lastCommit = { hash, message, date };
        }

        repos[idx] = {
          ...repo,
          branch,
          lastCommit
        };
        writeRepos(repos);

        return sendJson(res, 200, {
          ok: true,
          branch,
          repo: enrichRepo(repos[idx])
        });
      }

      if (subAction === 'auth-hints' && method === 'GET') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });
        const hints = scanProjectAuthHints(resolveRepoDir(repo));
        return sendJson(res, 200, { ok: true, repoId, ...hints });
      }

      if (subAction === 'ack-update' && method === 'POST') {
        const repos = readRepos();
        const idx = repos.findIndex((r) => r.id === repoId);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });
        repos[idx] = { ...repos[idx], hasUnreadUpdate: false };
        writeRepos(repos);
        return sendJson(res, 200, { ok: true, repo: enrichRepo(repos[idx]) });
      }

      if (subAction === 'resources' && method === 'GET') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });
        const resources = scanAppResources(resolveRepoDir(repo), repo.folder);
        return sendJson(res, 200, {
          repo: enrichRepo(repo),
          ...resources
        });
      }

      if (subAction === 'action' && method === 'POST') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });

        const repoDir = resolveRepoDir(repo);
        if (!fs.existsSync(repoDir)) {
          return sendJson(res, 404, { error: 'Thư mục bài làm chưa tồn tại trên máy.' });
        }

        const body = await readRequestBody(req);
        const actionType = String(body.action || '').trim();

        if (actionType === 'run-python') {
          const entry = String(body.file || '').trim();
          if (!entry || !entry.toLowerCase().endsWith('.py')) {
            return sendJson(res, 400, { error: 'Vui lòng chọn tệp .py hợp lệ để chạy.' });
          }
          const runRes = await runLocalPython(repoDir, entry);
          return sendJson(res, runRes.statusCode, runRes.payload);
        }

        if (actionType === 'open-folder') {
          const resOpen = await launchLocalTool('explorer.exe', [repoDir], repoDir);
          return sendJson(res, resOpen.ok ? 200 : 500, {
            ok: resOpen.ok,
            message: resOpen.ok ? `Đã mở thư mục ${repo.folder} trong Explorer.` : resOpen.error
          });
        }

        if (actionType === 'open-vscode') {
          const resCode = await launchLocalTool('cmd.exe', ['/c', 'code', repoDir], repoDir);
          return sendJson(res, resCode.ok ? 200 : 500, {
            ok: resCode.ok,
            message: resCode.ok ? `Đã mở ${repo.folder} bằng VS Code.` : resCode.error
          });
        }

        if (actionType === 'open-ui') {
          const uiRel = String(body.file || '').trim();
          const fullUi = path.join(repoDir, uiRel);
          if (!uiRel || !isInsideDir(repoDir, fullUi) || !fs.existsSync(fullUi)) {
            return sendJson(res, 404, { error: 'Không tìm thấy tệp .ui.' });
          }
          const resUi = await launchLocalTool('cmd.exe', ['/c', 'start', '', fullUi], path.dirname(fullUi));
          return sendJson(res, resUi.ok ? 200 : 500, {
            ok: resUi.ok,
            message: resUi.ok ? `Đang mở ${uiRel} trên máy tính (Qt Designer / ứng dụng mặc định).` : resUi.error
          });
        }

        return sendJson(res, 400, { error: 'Thao tác local không được hỗ trợ.' });
      }

      if (subAction === 'tree' && method === 'GET') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });
        const scan = scanRepoDisk(resolveRepoDir(repo));
        return sendJson(res, 200, {
          repo: enrichRepo(repo),
          ...scan
        });
      }

      if (subAction === 'file' && method === 'GET') {
        const repos = readRepos();
        const repo = repos.find((r) => r.id === repoId);
        if (!repo) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });

        const relPath = parsedUrl.searchParams.get('path') || '';
        if (!relPath) return sendJson(res, 400, { error: 'Thiếu tham số path.' });

        const repoDir = resolveRepoDir(repo);
        const fullPath = path.join(repoDir, relPath);
        if (!isInsideDir(repoDir, fullPath) || !fs.existsSync(fullPath)) {
          return sendJson(res, 404, { error: 'Không tìm thấy file.' });
        }

        const stat = fs.statSync(fullPath);
        if (!stat.isFile()) {
          return sendJson(res, 400, { error: 'Đường dẫn không phải là file.' });
        }

        const ext = path.extname(fullPath).toLowerCase();
        const rawUrl = `/preview/${encodeURIComponent(repo.folder)}/${relPath
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`;

        if (IMAGE_EXTS.has(ext)) {
          return sendJson(res, 200, {
            path: relPath,
            ext,
            size: stat.size,
            kind: 'image',
            rawUrl
          });
        }

        if (BINARY_EXTS.has(ext) || stat.size > 600 * 1024) {
          return sendJson(res, 200, {
            path: relPath,
            ext,
            size: stat.size,
            kind: 'binary',
            rawUrl,
            message:
              stat.size > 600 * 1024
                ? 'File quá lớn để hiển thị trực tiếp (> 600KB).'
                : 'File nhị phân không hỗ trợ xem dạng văn bản.'
          });
        }

        const content = readTextFileSmart(fullPath);
        return sendJson(res, 200, {
          path: relPath,
          ext,
          size: stat.size,
          kind: 'text',
          rawUrl,
          content
        });
      }

      if (!subAction && method === 'PUT') {
        const body = await readRequestBody(req);
        const repos = readRepos();
        const idx = repos.findIndex((r) => r.id === repoId);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });

        const existing = repos[idx];
        let nextUrl = existing.url || '';
        let extractedBranchFromUrl = '';
        if (body.url !== undefined && body.url.trim() !== existing.url) {
          if (body.url.trim() === '' && existing.sourceType === 'local') {
            nextUrl = '';
          } else if (body.url.trim()) {
            const urlInfo = parseGitUrlInfo(body.url);
            if (!urlInfo) {
              return sendJson(res, 400, { error: 'Đường link Git không hợp lệ.' });
            }
            nextUrl = urlInfo.normalizedUrl;
            extractedBranchFromUrl = urlInfo.extractedBranch || '';
          }
        }

        let nextLocalPath = existing.localPath || '';
        if (body.localPath !== undefined && existing.sourceType === 'local') {
          const trimmedLocal = String(body.localPath).trim();
          if (trimmedLocal) {
            const resolvedLocal = path.resolve(trimmedLocal);
            if (!fs.existsSync(resolvedLocal) || !fs.statSync(resolvedLocal).isDirectory()) {
              return sendJson(res, 400, { error: `Thư mục không tồn tại: ${resolvedLocal}` });
            }
            nextLocalPath = resolvedLocal;
          }
        }

        let nextFolder = existing.folder;
        if (body.folder && body.folder.trim() !== existing.folder) {
          const sanitized = sanitizeFolderName(body.folder);
          if (!sanitized) {
            return sendJson(res, 400, { error: 'Tên thư mục không hợp lệ.' });
          }
          if (
            repos.some(
              (r) => r.id !== repoId && r.folder.toLowerCase() === sanitized.toLowerCase()
            )
          ) {
            return sendJson(res, 409, { error: `Thư mục "${sanitized}" đã được sử dụng.` });
          }
          const oldPath = path.join(SOURCES_DIR, existing.folder);
          const newPath = path.join(SOURCES_DIR, sanitized);
          if (fs.existsSync(oldPath) && !fs.existsSync(newPath)) {
            fs.renameSync(oldPath, newPath);
          }
          nextFolder = sanitized;
        }

        let nextCanvaUrl = existing.canvaUrl || '';
        if (body.canvaUrl !== undefined) {
          const canvaCheck = normalizeOptionalUrl(body.canvaUrl);
          if (!canvaCheck.ok) {
            return sendJson(res, 400, { error: canvaCheck.error });
          }
          nextCanvaUrl = canvaCheck.value;
        }

        repos[idx] = {
          ...existing,
          track: body.track !== undefined ? normalizeTrack(body.track) : normalizeTrack(existing.track),
          title: body.title !== undefined ? String(body.title).trim() || existing.title : existing.title,
          studentName:
            body.studentName !== undefined
              ? String(body.studentName).trim() || existing.studentName || existing.title
              : existing.studentName || existing.title,
          author: body.author !== undefined ? String(body.author).trim() : existing.author,
          category: body.category !== undefined ? String(body.category).trim() || 'Chung' : existing.category,
          description: body.description !== undefined ? String(body.description).trim() : existing.description,
          branch:
            body.branch !== undefined
              ? String(body.branch).trim() || extractedBranchFromUrl
              : existing.branch || extractedBranchFromUrl,
          url: nextUrl,
          localPath: nextLocalPath,
          canvaUrl: nextCanvaUrl,
          folder: nextFolder
        };
        writeRepos(repos);
        return sendJson(res, 200, { ok: true, repo: enrichRepo(repos[idx]) });
      }

      if (!subAction && method === 'DELETE') {
        const repos = readRepos();
        const idx = repos.findIndex((r) => r.id === repoId);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy repository.' });

        const [removed] = repos.splice(idx, 1);
        writeRepos(repos);

        const deleteFiles = parsedUrl.searchParams.get('deleteFiles') === 'true';
        const canDeleteInSources =
          removed.folder && !(removed.sourceType === 'local' && removed.localMode === 'link');
        if (deleteFiles && canDeleteInSources) {
          const targetDir = path.join(SOURCES_DIR, removed.folder);
          if (isInsideDir(SOURCES_DIR, targetDir) && fs.existsSync(targetDir)) {
            fs.rmSync(targetDir, { recursive: true, force: true });
          }
        }
        return sendJson(res, 200, { ok: true, deleted: removed.id, deletedFiles: deleteFiles });
      }
    }

    // 2. Preview Cloned Student Projects at /preview/<folder>/...
    if (pathname.startsWith('/preview/')) {
      const rest = pathname.slice('/preview/'.length);
      const segments = rest.split('/').map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return s;
        }
      });
      const folder = segments[0];
      if (!folder) {
        res.writeHead(404);
        return res.end('Not found');
      }

      const repos = readRepos();
      const matchedRepo = repos.find((r) => r.folder === folder);
      const repoRoot = matchedRepo ? resolveRepoDir(matchedRepo) : path.join(SOURCES_DIR, folder);
      if (!matchedRepo && !isInsideDir(SOURCES_DIR, repoRoot)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      if (!fs.existsSync(repoRoot)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Thư mục dự án chưa tồn tại trên máy.');
      }

      const subPath = segments.slice(1).join('/');
      let targetFile = path.join(repoRoot, subPath);

      if (!isInsideDir(repoRoot, targetFile)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
        if (!pathname.endsWith('/')) {
          res.writeHead(301, { Location: pathname + '/' });
          return res.end();
        }
        targetFile = path.join(targetFile, 'index.html');
      }

      return serveStaticFile(res, targetFile);
    }

    // 3. Legacy WhatNote Frontend Files (class.html, admin.html, css/, js/)
    const isLegacyAsset =
      pathname === '/class' ||
      pathname === '/class.html' ||
      pathname === '/admin' ||
      pathname === '/admin.html' ||
      pathname.startsWith('/css/') ||
      pathname.startsWith('/js/');

    if (isLegacyAsset) {
      let publicRelPath = pathname;
      if (publicRelPath === '/class') publicRelPath = '/class.html';
      if (publicRelPath === '/admin') publicRelPath = '/admin.html';
      const staticFile = path.join(PUBLIC_DIR, publicRelPath);
      if (!isInsideDir(PUBLIC_DIR, staticFile)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      return serveStaticFile(res, staticFile);
    }

    // 4. Unified Web App (Launcher + Personal modules built in apps/web/dist)
    if (fs.existsSync(WEB_DIST_DIR)) {
      const distRelPath = pathname === '/' ? '/index.html' : pathname;
      const candidate = path.join(WEB_DIST_DIR, distRelPath);
      if (!isInsideDir(WEB_DIST_DIR, candidate)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return serveStaticFile(res, candidate);
      }
      // SPA fallback for client-side routes (e.g. /personal, /personal/expenses)
      if (!path.extname(pathname)) {
        return serveStaticFile(res, path.join(WEB_DIST_DIR, 'index.html'));
      }
    }

    // Fallback to legacy class.html if apps/web/dist has not been built yet
    if (pathname === '/') {
      return serveStaticFile(res, path.join(PUBLIC_DIR, 'class.html'));
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('404 Not Found');
  } catch (err) {
    console.error('Server error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`WhatNote running at http://${HOST}:${PORT}`);
  console.log(`Launcher    : http://${HOST}:${PORT}/`);
  console.log(`Class Hub   : http://${HOST}:${PORT}/class.html`);
  console.log(`Admin Panel : http://${HOST}:${PORT}/admin.html`);
  console.log(`Sources Dir : ${SOURCES_DIR}`);
});
