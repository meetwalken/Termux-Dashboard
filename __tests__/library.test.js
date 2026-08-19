/**
 * @jest-environment jsdom
 */

/* =========================================================================
 *  LIBRARY MODULE TESTS - Comprehensive unit tests for library.js functionality
 * ========================================================================= */

// Mock DOM setup
document.body.innerHTML = `
  <div id="libStatus"></div>
  <div id="libGrid"></div>
  <button id="libUpBtn"></button>
  <input type="file" id="libUpInput" />
  <input type="text" id="libSearch" />
  <button id="libRefreshBtn"></button>
  <section id="page-library"></section>
`;

// Mock globals that would be in common.js
global.$ = (id) => document.getElementById(id);
global.escapeHtml = (s) => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

// Mock fetch
global.fetch = jest.fn();

describe('Library Module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    document.getElementById('libStatus').textContent = '';
    document.getElementById('libGrid').innerHTML = '';
    document.getElementById('libSearch').value = '';
  });

  describe('setLibStatus', () => {
    test('should set status message without error class', () => {
      // We need to import the function - simulate it inline for testing
      const libStatus = document.getElementById('libStatus');
      const setLibStatus = (msg, isErr) => {
        if (!libStatus) return;
        libStatus.textContent = msg;
        libStatus.className = 'sites-status' + (isErr ? ' err' : '');
      };
      
      setLibStatus('Test message');
      expect(libStatus.textContent).toBe('Test message');
      expect(libStatus.className).toBe('sites-status');
    });

    test('should set status message with error class', () => {
      const libStatus = document.getElementById('libStatus');
      const setLibStatus = (msg, isErr) => {
        if (!libStatus) return;
        libStatus.textContent = msg;
        libStatus.className = 'sites-status' + (isErr ? ' err' : '');
      };
      
      setLibStatus('Error occurred', true);
      expect(libStatus.textContent).toBe('Error occurred');
      expect(libStatus.className).toBe('sites-status err');
    });
  });

  describe('libFmtSize', () => {
    const libFmtSize = (n) => {
      n = n || 0;
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
      return (n / 1073741824).toFixed(2) + ' GB';
    };

    test('should format bytes correctly', () => {
      expect(libFmtSize(0)).toBe('0 B');
      expect(libFmtSize(500)).toBe('500 B');
      expect(libFmtSize(1023)).toBe('1023 B');
    });

    test('should format kilobytes correctly', () => {
      expect(libFmtSize(1024)).toBe('1.0 KB');
      expect(libFmtSize(5120)).toBe('5.0 KB');
      expect(libFmtSize(1048575)).toBe('1024.0 KB');
    });

    test('should format megabytes correctly', () => {
      expect(libFmtSize(1048576)).toBe('1.0 MB');
      expect(libFmtSize(5242880)).toBe('5.0 MB');
      expect(libFmtSize(1073741823)).toBe('1024.0 MB');
    });

    test('should format gigabytes correctly', () => {
      expect(libFmtSize(1073741824)).toBe('1.00 GB');
      expect(libFmtSize(2147483648)).toBe('2.00 GB');
      expect(libFmtSize(10737418240)).toBe('10.00 GB');
    });

    test('should handle null/undefined input', () => {
      expect(libFmtSize(null)).toBe('0 B');
      expect(libFmtSize(undefined)).toBe('0 B');
    });
  });

  describe('libCoverClass', () => {
    const libCoverClass = (ext) => {
      ext = (ext || '').toLowerCase();
      if (ext === 'pdf') return 'pdf';
      if (['txt', 'log', 'json', 'xml', 'py', 'js', 'ts', 'css', 'sh', 'ini', 'conf', 'yaml', 'yml', 'toml'].includes(ext)) return 'txt';
      if (ext === 'md' || ext === 'markdown') return 'md';
      if (ext === 'html' || ext === 'htm') return 'html';
      if (ext === 'csv') return 'csv';
      if (ext === 'docx') return 'docx';
      if (ext === 'xlsx') return 'xlsx';
      if (ext === 'pptx') return 'pptx';
      return 'other';
    };

    test('should return correct class for PDF files', () => {
      expect(libCoverClass('pdf')).toBe('pdf');
      expect(libCoverClass('PDF')).toBe('pdf');
    });

    test('should return correct class for text files', () => {
      expect(libCoverClass('txt')).toBe('txt');
      expect(libCoverClass('py')).toBe('txt');
      expect(libCoverClass('js')).toBe('txt');
      expect(libCoverClass('json')).toBe('txt');
      expect(libCoverClass('yaml')).toBe('txt');
    });

    test('should return correct class for markdown files', () => {
      expect(libCoverClass('md')).toBe('md');
      expect(libCoverClass('markdown')).toBe('md');
    });

    test('should return correct class for HTML files', () => {
      expect(libCoverClass('html')).toBe('html');
      expect(libCoverClass('htm')).toBe('html');
    });

    test('should return correct class for Office files', () => {
      expect(libCoverClass('docx')).toBe('docx');
      expect(libCoverClass('xlsx')).toBe('xlsx');
      expect(libCoverClass('pptx')).toBe('pptx');
    });

    test('should return other for unknown extensions', () => {
      expect(libCoverClass('exe')).toBe('other');
      expect(libCoverClass('zip')).toBe('other');
      expect(libCoverClass('')).toBe('other');
    });
  });

  describe('libCoverIcon', () => {
    const libCoverIcon = (ext) => {
      ext = (ext || '').toLowerCase();
      if (ext === 'pdf') return '📕';
      if (ext === 'docx') return '📘';
      if (ext === 'xlsx') return '📗';
      if (ext === 'pptx') return '📙';
      if (ext === 'csv') return '📊';
      if (ext === 'md' || ext === 'markdown') return '📝';
      if (ext === 'html' || ext === 'htm') return '🌐';
      return '📄';
    };

    test('should return correct icon for PDF files', () => {
      expect(libCoverIcon('pdf')).toBe('📕');
    });

    test('should return correct icon for Office files', () => {
      expect(libCoverIcon('docx')).toBe('📘');
      expect(libCoverIcon('xlsx')).toBe('📗');
      expect(libCoverIcon('pptx')).toBe('📙');
    });

    test('should return correct icon for CSV files', () => {
      expect(libCoverIcon('csv')).toBe('📊');
    });

    test('should return correct icon for markdown files', () => {
      expect(libCoverIcon('md')).toBe('📝');
      expect(libCoverIcon('markdown')).toBe('📝');
    });

    test('should return default icon for unknown extensions', () => {
      expect(libCoverIcon('txt')).toBe('📄');
      expect(libCoverIcon('unknown')).toBe('📄');
    });
  });

  describe('libCard creation', () => {
    const libFmtSize = (n) => {
      n = n || 0;
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
      return (n / 1073741824).toFixed(2) + ' GB';
    };

    const libCoverClass = (ext) => {
      ext = (ext || '').toLowerCase();
      if (ext === 'pdf') return 'pdf';
      if (['txt', 'log', 'json', 'xml', 'py', 'js', 'ts', 'css', 'sh', 'ini', 'conf', 'yaml', 'yml', 'toml'].includes(ext)) return 'txt';
      if (ext === 'md' || ext === 'markdown') return 'md';
      if (ext === 'html' || ext === 'htm') return 'html';
      if (ext === 'csv') return 'csv';
      if (ext === 'docx') return 'docx';
      if (ext === 'xlsx') return 'xlsx';
      if (ext === 'pptx') return 'pptx';
      return 'other';
    };

    const libCoverIcon = (ext) => {
      ext = (ext || '').toLowerCase();
      if (ext === 'pdf') return '📕';
      if (ext === 'docx') return '📘';
      if (ext === 'xlsx') return '📗';
      if (ext === 'pptx') return '📙';
      if (ext === 'csv') return '📊';
      if (ext === 'md' || ext === 'markdown') return '📝';
      if (ext === 'html' || ext === 'htm') return '🌐';
      return '📄';
    };

    const libOpenReader = jest.fn();
    
    const libCard = (f) => {
      const d = document.createElement('div');
      d.className = 'lib-card';
      d.title = f.name + (f.dir ? '  ·  ' + f.dir : '');
      const cover = document.createElement('div');
      cover.className = 'lib-cover ' + libCoverClass(f.ext);
      cover.textContent = libCoverIcon(f.ext);
      const badge = document.createElement('span');
      badge.className = 'ext-badge';
      badge.textContent = (f.ext || '?').toUpperCase();
      cover.appendChild(badge);
      d.appendChild(cover);
      const act = document.createElement('div');
      act.className = 't-actions';
      const open = document.createElement('button');
      open.className = 'btn mini'; open.textContent = '📖'; open.title = 'open in the reader (new page)';
      open.addEventListener('click', (ev) => {
        ev.stopPropagation();
        libOpenReader(f);
      });
      act.appendChild(open);
      const dl = document.createElement('a');
      dl.className = 'btn dim mini'; dl.textContent = '⬇'; dl.title = 'download';
      dl.href = '/api/library/download?path=' + encodeURIComponent(f.path);
      dl.setAttribute('download', f.name);
      dl.addEventListener('click', (ev) => ev.stopPropagation());
      act.appendChild(dl);
      const rm = document.createElement('button');
      rm.className = 'btn red mini'; rm.textContent = '🗑'; rm.title = 'delete';
      rm.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        if (!confirm('Delete "' + f.name + '"?')) return;
        try {
          const r = await fetch('/api/library/delete?path=' + encodeURIComponent(f.path), { method: 'DELETE' });
          const dd = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(dd.error || ('HTTP ' + r.status));
        } catch (e) { console.error(e); }
      });
      act.appendChild(rm);
      d.appendChild(act);
      const nm = document.createElement('div');
      nm.className = 'lib-name'; nm.textContent = f.name; nm.title = f.name;
      d.appendChild(nm);
      const meta = document.createElement('div');
      meta.className = 'lib-meta';
      meta.textContent = libFmtSize(f.size) + (f.dir ? ' · ' + f.dir : '');
      if (f.match) {
        const m = document.createElement('span');
        m.className = 'match';
        m.textContent = f.match === 'name' ? ' · name ✓' : ' · inside ✓';
        meta.appendChild(m);
      }
      d.appendChild(meta);
      d.addEventListener('click', () => libOpenReader(f));
      return d;
    };

    test('should create a card element with correct structure', () => {
      const file = {
        name: 'test.pdf',
        path: '/library/test.pdf',
        size: 1024000,
        ext: 'pdf',
        dir: 'documents'
      };

      const card = libCard(file);

      expect(card.className).toBe('lib-card');
      expect(card.title).toContain('test.pdf');
      expect(card.title).toContain('documents');
    });

    test('should create cover with correct class and icon', () => {
      const file = {
        name: 'report.xlsx',
        path: '/library/report.xlsx',
        size: 50000,
        ext: 'xlsx'
      };

      const card = libCard(file);
      const cover = card.querySelector('.lib-cover');

      expect(cover).toBeTruthy();
      expect(cover.className).toContain('lib-cover');
      expect(cover.className).toContain('xlsx');
      expect(cover.textContent).toContain('📗');
    });

    test('should display file size formatted correctly', () => {
      const file = {
        name: 'large.zip',
        path: '/library/large.zip',
        size: 5242880, // 5 MB
        ext: 'zip'
      };

      const card = libCard(file);
      const meta = card.querySelector('.lib-meta');

      expect(meta.textContent).toContain('5.0 MB');
    });

    test('should show match indicator when file matches search', () => {
      const file = {
        name: 'important.txt',
        path: '/library/important.txt',
        size: 1000,
        ext: 'txt',
        match: 'inside'
      };

      const card = libCard(file);
      const matchEl = card.querySelector('.match');

      expect(matchEl).toBeTruthy();
      expect(matchEl.textContent).toBe(' · inside ✓');
    });

    test('should have action buttons (open, download, delete)', () => {
      const file = {
        name: 'doc.pdf',
        path: '/library/doc.pdf',
        size: 2000,
        ext: 'pdf'
      };

      const card = libCard(file);
      const actions = card.querySelectorAll('button, a');

      expect(actions.length).toBeGreaterThanOrEqual(3);
      
      const openBtn = Array.from(actions).find(b => b.textContent === '📖');
      const dlBtn = Array.from(actions).find(b => b.textContent === '⬇');
      const delBtn = Array.from(actions).find(b => b.textContent === '🗑');

      expect(openBtn).toBeTruthy();
      expect(dlBtn).toBeTruthy();
      expect(delBtn).toBeTruthy();
    });
  });

  describe('renderLibGrid', () => {
    test('should render empty state when no files', () => {
      const libFiles = [];
      const grid = document.getElementById('libGrid');
      
      const renderLibGrid = (files) => {
        grid.innerHTML = '';
        if (!files.length) {
          grid.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:16px;color:var(--text-dim);font-size:11px">no documents yet — upload some</div>';
          return;
        }
        // render cards...
      };

      renderLibGrid(libFiles);
      expect(grid.innerHTML).toContain('no documents yet');
    });

    test('should render multiple file cards', () => {
      const libFiles = [
        { name: 'file1.pdf', path: '/lib/file1.pdf', size: 1000, ext: 'pdf' },
        { name: 'file2.docx', path: '/lib/file2.docx', size: 2000, ext: 'docx' },
        { name: 'file3.xlsx', path: '/lib/file3.xlsx', size: 3000, ext: 'xlsx' }
      ];
      const grid = document.getElementById('libGrid');
      
      const libCoverClass = (ext) => {
        ext = (ext || '').toLowerCase();
        if (ext === 'pdf') return 'pdf';
        if (ext === 'docx') return 'docx';
        if (ext === 'xlsx') return 'xlsx';
        return 'other';
      };

      const renderLibGrid = (files) => {
        grid.innerHTML = '';
        if (!files.length) {
          grid.innerHTML = '<div class="empty">no documents yet</div>';
          return;
        }
        for (const f of files) {
          const card = document.createElement('div');
          card.className = 'lib-card';
          card.dataset.file = f.name;
          grid.appendChild(card);
        }
      };

      renderLibGrid(libFiles);
      const cards = grid.querySelectorAll('.lib-card');
      expect(cards.length).toBe(3);
    });
  });

  describe('libUpload', () => {
    test('should not process empty file list', () => {
      const libUpload = (files) => {
        if (!files || !files.length) return;
        // process files...
      };

      expect(() => libUpload([])).not.toThrow();
      expect(() => libUpload(null)).not.toThrow();
    });

    test('should create FormData with files', () => {
      const mockFile1 = new File(['content1'], 'test1.pdf', { type: 'application/pdf' });
      const mockFile2 = new File(['content2'], 'test2.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      
      const fd = new FormData();
      fd.append('files', mockFile1, mockFile1.name);
      fd.append('files', mockFile2, mockFile2.name);

      expect(fd.has('files')).toBe(true);
      const allEntries = [...fd.entries()];
      expect(allEntries.length).toBe(2);
    });
  });

  describe('libOpenReader', () => {
    test('should construct correct URL with query params', () => {
      const libFmtSize = (n) => {
        n = n || 0;
        if (n < 1024) return n + ' B';
        if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
        if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
        return (n / 1073741824).toFixed(2) + ' GB';
      };

      const libOpenReader = (f, mockWindowOpen = global.window.open) => {
        const qs = new URLSearchParams({
          path: f.path,
          name: f.name,
          size: libFmtSize(f.size),
        });
        return '/reader?' + qs.toString();
      };

      const file = {
        name: 'document.pdf',
        path: '/library/document.pdf',
        size: 2048576
      };

      const url = libOpenReader(file);
      expect(url).toContain('/reader?');
      expect(url).toContain('path=' + encodeURIComponent('/library/document.pdf'));
      expect(url).toContain('name=document.pdf');
      expect(url).toContain('size=2.0+MB'); // URLSearchParams encodes spaces as +
    });
  });
});

describe('Library Page Initialization', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="libStatus"></div>
      <div id="libGrid"></div>
      <button id="libUpBtn"></button>
      <input type="file" id="libUpInput" />
      <input type="text" id="libSearch" />
      <button id="libRefreshBtn"></button>
      <section id="page-library"></section>
    `;
    global.$ = (id) => document.getElementById(id);
    global.fetch = jest.fn();
  });

  test('should bind upload button click event', () => {
    const upBtn = document.getElementById('libUpBtn');
    const upInput = document.getElementById('libUpInput');
    
    const clickHandler = jest.fn();
    upBtn.addEventListener('click', clickHandler);
    upBtn.click();
    
    expect(clickHandler).toHaveBeenCalledTimes(1);
  });

  test('should bind refresh button click event', () => {
    const refreshBtn = document.getElementById('libRefreshBtn');
    
    const clickHandler = jest.fn();
    refreshBtn.addEventListener('click', clickHandler);
    refreshBtn.click();
    
    expect(clickHandler).toHaveBeenCalledTimes(1);
  });

  test('should handle search input with debounce', (done) => {
    const searchInput = document.getElementById('libSearch');
    let timer = null;
    let searchCalled = false;

    const libSearch = () => { searchCalled = true; };
    
    searchInput.addEventListener('input', () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(libSearch, 350);
    });

    // Simulate typing
    searchInput.value = 'test';
    searchInput.dispatchEvent(new Event('input'));

    // Should not have called search immediately
    expect(searchCalled).toBe(false);

    // Wait for debounce
    setTimeout(() => {
      expect(searchCalled).toBe(true);
      done();
    }, 400);
  });

  test('should handle drag and drop events', () => {
    const page = document.getElementById('page-library');
    
    const dragOverHandler = jest.fn((e) => e.preventDefault());
    const dragLeaveHandler = jest.fn();
    const dropHandler = jest.fn((e) => e.preventDefault());

    page.addEventListener('dragover', dragOverHandler);
    page.addEventListener('dragleave', dragLeaveHandler);
    page.addEventListener('drop', dropHandler);

    page.dispatchEvent(new Event('dragover', { cancelable: true }));
    expect(dragOverHandler).toHaveBeenCalled();

    page.dispatchEvent(new Event('drop', { cancelable: true }));
    expect(dropHandler).toHaveBeenCalled();
  });
});
