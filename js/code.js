/* ================= CODE EDITOR (Monaco Editor + Git + Terminal) ================= */

let editor = null;
let currentFilePath = '';
let isDirty = false;
let terminalSocket = null;
let terminalInstance = null;
let terminalFit = null;

const CODE = {
  rootPath: '/data/data/com.termux/files/home',
  files: [],
  gitStatus: null,
};

// File type icons
const FILE_ICONS = {
  js: '🟨', ts: '🔷', jsx: '⚛️', tsx: '⚛️',
  py: '🐍', rb: '💎', php: '🐘', java: '☕',
  c: '⚙️', cpp: '⚙️', h: '⚙️', hpp: '⚙️',
  go: '🔵', rs: '🦀', swift: '🍎', kt: '📱',
  html: '🌐', css: '🎨', scss: '🎨', less: '🎨',
  json: '📋', xml: '📄', yaml: '📝', yml: '📝',
  md: '📝', txt: '📄', log: '📜',
  sh: '📟', bash: '📟', zsh: '📟',
  gitignore: '🙈', git: '🌿',
  default: '📄'
};

const FOLDER_ICONS = {
  default: '📁',
  src: '📂', lib: '📚', dist: '📦', build: '🏗️',
  node_modules: '📦', vendor: '📦', test: '🧪', tests: '🧪',
  __tests__: '🧪', docs: '📖', public: '🌐', static: '🗄️',
  assets: '🎨', images: '🖼️', img: '🖼️', css: '🎨', js: '📜'
};

function getFileIcon(name) {
  const lower = name.toLowerCase();
  if (lower === 'gitignore') return FILE_ICONS.gitignore;
  const ext = lower.split('.').pop();
  return FILE_ICONS[ext] || FILE_ICONS.default;
}

function getFolderIcon(name) {
  const lower = name.toLowerCase();
  return FOLDER_ICONS[lower] || FOLDER_ICONS.default;
}

async function loadExplorer() {
  const tree = $('explorerTree');
  if (!tree) return;
  
  try {
    const res = await fetch('/api/files/list?path=' + encodeURIComponent(CODE.rootPath));
    const data = await res.json();
    CODE.files = data.files || [];
    renderExplorer(tree, CODE.files, 0);
  } catch (e) {
    tree.innerHTML = '<div class="explorer-loading">Failed to load files</div>';
  }
}

function renderExplorer(container, items, depth) {
  container.innerHTML = '';
  
  // Sort: folders first, then files
  const sorted = [...items].sort((a, b) => {
    if (a.type === b.type) return a.name.localeCompare(b.name);
    return a.type === 'directory' ? -1 : 1;
  });
  
  sorted.forEach(item => {
    const div = document.createElement('div');
    div.className = 'explorer-item';
    div.style.paddingLeft = (12 + depth * 16) + 'px';
    
    const icon = item.type === 'directory' ? getFolderIcon(item.name) : getFileIcon(item.name);
    div.innerHTML = `
      <span class="icon">${icon}</span>
      <span class="name ${item.type === 'directory' ? 'explorer-folder' : ''}">${escapeHtml(item.name)}</span>
    `;
    
    div.addEventListener('click', () => {
      if (item.type === 'directory') {
        // Expand folder (simplified - in full version would toggle)
        loadSubDirectory(item.path, div);
      } else {
        openFile(item.path);
      }
    });
    
    container.appendChild(div);
  });
}

async function loadSubDirectory(path, element) {
  // In full implementation, this would expand/collapse
  console.log('Loading subdirectory:', path);
}

async function openFile(path) {
  try {
    const res = await fetch('/api/files/content?path=' + encodeURIComponent(path));
    const data = await res.json();
    
    currentFilePath = path;
    const content = data.content || '';
    
    // Show editor, hide overlay
    $('codeEditorOverlay').style.display = 'none';
    
    // Set language based on extension
    const ext = path.split('.').pop().toLowerCase();
    const languageMap = {
      js: 'javascript', ts: 'typescript', jsx: 'javascript', tsx: 'typescript',
      py: 'python', rb: 'ruby', php: 'php', java: 'java',
      c: 'c', cpp: 'cpp', h: 'c', hpp: 'cpp',
      go: 'go', rs: 'rust', swift: 'swift', kt: 'kotlin',
      html: 'html', css: 'css', scss: 'scss', less: 'less',
      json: 'json', xml: 'xml', yaml: 'yaml', yml: 'yaml',
      md: 'markdown', txt: 'plaintext', sh: 'shell', bash: 'shell'
    };
    const language = languageMap[ext] || 'plaintext';
    
    // Update status bar
    $('codeFileType').textContent = language.toUpperCase();
    $('statusCodeStatus').textContent = '✓ Ready';
    
    if (editor) {
      editor.setValue(content);
      monaco.editor.setModelLanguage(editor.getModel(), language);
    }
    
    // Highlight active file in explorer
    document.querySelectorAll('.explorer-item').forEach(el => el.classList.remove('active'));
    
    isDirty = false;
  } catch (e) {
    showToast('Failed to open file: ' + e.message);
  }
}

async function saveFile() {
  if (!currentFilePath || !editor) return;
  
  try {
    const content = editor.getValue();
    const res = await fetch('/api/files/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: currentFilePath, content })
    });
    
    const data = await res.json();
    if (data.success) {
      isDirty = false;
      $('statusCodeStatus').textContent = '✓ Saved';
      setTimeout(() => { $('statusCodeStatus').textContent = '✓ Ready'; }, 2000);
    } else {
      throw new Error(data.error || 'Save failed');
    }
  } catch (e) {
    showToast('Failed to save: ' + e.message);
    $('statusCodeStatus').textContent = '✕ Error';
  }
}

async function formatDocument() {
  if (!editor) return;
  editor.getAction('editor.action.formatDocument').run();
}

function initGitModal() {
  const backdrop = $('gitModalBackdrop');
  const closeBtn = $('gitModalClose');
  const gitBtn = $('codeGitBtn');
  
  if (!backdrop || !closeBtn || !gitBtn) return;
  
  gitBtn.addEventListener('click', async () => {
    backdrop.style.display = 'flex';
    await loadGitStatus();
  });
  
  closeBtn.addEventListener('click', () => {
    backdrop.style.display = 'none';
  });
  
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.style.display = 'none';
  });
  
  // Git operations
  $('gitInitBtn')?.addEventListener('click', runGitCommand.bind(null, 'init'));
  $('gitAddBtn')?.addEventListener('click', runGitCommand.bind(null, 'add .'));
  $('gitCommitBtn')?.addEventListener('click', runGitCommit);
  $('gitPushBtn')?.addEventListener('click', runGitCommand.bind(null, 'push'));
  $('gitPullBtn')?.addEventListener('click', runGitCommand.bind(null, 'pull'));
}

async function loadGitStatus() {
  try {
    const res = await fetch('/api/git/status?path=' + encodeURIComponent(currentFilePath || CODE.rootPath));
    const data = await res.json();
    $('gitCurrentDir').textContent = data.cwd || '-';
    $('gitStatusOutput').textContent = data.status || 'Not a git repository';
  } catch (e) {
    $('gitStatusOutput').textContent = 'Error loading status';
  }
}

async function runGitCommand(cmd) {
  try {
    const res = await fetch('/api/git/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cmd, path: currentFilePath || CODE.rootPath })
    });
    const data = await res.json();
    $('gitStatusOutput').textContent = data.output || data.error || 'Command executed';
    await loadGitStatus();
  } catch (e) {
    $('gitStatusOutput').textContent = 'Error: ' + e.message;
  }
}

async function runGitCommit() {
  const msg = $('gitCommitMsg')?.value.trim();
  if (!msg) {
    showToast('Please enter a commit message');
    return;
  }
  await runGitCommand('commit -m "' + msg.replace(/"/g, '\\"') + '"');
  $('gitCommitMsg').value = '';
}

function initTerminal() {
  const toggleBtn = $('codeTermToggleBtn');
  const closeBtn = $('termCloseBtn');
  const panel = $('codeTerminalPanel');
  
  if (!toggleBtn || !panel) return;
  
  toggleBtn.addEventListener('click', () => {
    panel.classList.toggle('active');
    if (panel.classList.contains('active') && !terminalInstance) {
      initCodeTerminal();
    }
  });
  
  closeBtn?.addEventListener('click', () => {
    panel.classList.remove('active');
  });
}

function initCodeTerminal() {
  const container = $('codeTerminalBody');
  if (!container || typeof Terminal === 'undefined') return;
  
  terminalInstance = new Terminal({
    cursorBlink: true,
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 12,
    theme: {
      background: '#0a0a0a',
      foreground: '#cfe8d8',
      cursor: '#00ff88',
    }
  });
  
  terminalInstance.open(container);
  
  if (typeof FitAddon !== 'undefined') {
    terminalFit = new FitAddon.FitAddon();
    terminalInstance.loadAddon(terminalFit);
    terminalFit.fit();
  }
  
  terminalSocket = io('/term');
  terminalSocket.on('term_data', (d) => terminalInstance.write(d));
  terminalSocket.on('connect', () => {
    terminalSocket.emit('term_resize', { 
      cols: terminalInstance.cols, 
      rows: terminalInstance.rows 
    });
  });
  
  terminalInstance.onData((data) => {
    terminalSocket.emit('term_input', data);
  });
}

function initEditor() {
  require.config({ paths: { vs: '/static/vendor/monaco-editor/min/vs' } });
  
  require(['vs/editor/editor.main'], function() {
    editor = monaco.editor.create($('codeEditor'), {
      value: '// Select a file to start editing\n// Use the explorer or enter a path above',
      language: 'plaintext',
      theme: 'vs-dark',
      automaticLayout: true,
      minimap: { enabled: true },
      fontSize: 14,
      fontFamily: "'JetBrains Mono', monospace",
      scrollBeyondLastLine: false,
      renderWhitespace: 'selection',
      bracketPairColorization: { enabled: true },
    });
    
    editor.onDidChangeModelContent(() => {
      isDirty = true;
      $('statusCodeStatus').textContent = '● Modified';
      
      const pos = editor.getPosition();
      $('codeCursorPosition').textContent = 'Ln ' + pos.lineNumber + ', Col ' + pos.column;
    });
    
    // Keyboard shortcuts
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      saveFile();
    });
    
    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => {
      formatDocument();
    });
  });
}

function initPathInput() {
  const input = $('codePathInput');
  const openBtn = $('codeOpenBtn');
  
  if (!input || !openBtn) return;
  
  openBtn.addEventListener('click', () => {
    const path = input.value.trim();
    if (path) openFile(path);
  });
  
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const path = input.value.trim();
      if (path) openFile(path);
    }
  });
}

function initExplorerRefresh() {
  $('explorerRefreshBtn')?.addEventListener('click', loadExplorer);
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  loadExplorer();
  initPathInput();
  initEditor();
  initGitModal();
  initTerminal();
  initExplorerRefresh();
});
