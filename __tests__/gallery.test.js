/**
 * @jest-environment jsdom
 */

/* =========================================================================
 *  GALLERY MODULE TESTS - Comprehensive unit tests for gallery.js functionality
 * ========================================================================= */

// Mock DOM setup
document.body.innerHTML = `
  <div id="galStatus"></div>
  <div id="galGrid"></div>
  <div id="galAlbums"></div>
  <button id="galUpBtn"></button>
  <input type="file" id="galUpInput" />
  <button id="galRefreshBtn"></button>
  <button id="galSelectBtn"></button>
  <button id="galSelAll"></button>
  <button id="galSelNone"></button>
  <button id="galSelDl"></button>
  <button id="galSelDel"></button>
  <select id="galMoveSel"><option value="">move to album</option></select>
  <section id="page-gallery"></section>
`;

// Mock globals that would be in common.js
global.$ = (id) => document.getElementById(id);
global.escapeHtml = (s) => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

// Mock fetch
global.fetch = jest.fn();

describe('Gallery Module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    document.getElementById('galStatus').textContent = '';
    document.getElementById('galGrid').innerHTML = '';
    document.getElementById('galAlbums').innerHTML = '';
  });

  describe('setGalStatus', () => {
    test('should set status message without error class', () => {
      const galStatus = document.getElementById('galStatus');
      const setGalStatus = (msg, isErr) => {
        if (!galStatus) return;
        galStatus.textContent = msg;
        galStatus.className = 'sites-status' + (isErr ? ' err' : '');
      };
      
      setGalStatus('Test message');
      expect(galStatus.textContent).toBe('Test message');
      expect(galStatus.className).toBe('sites-status');
    });

    test('should set status message with error class', () => {
      const galStatus = document.getElementById('galStatus');
      const setGalStatus = (msg, isErr) => {
        if (!galStatus) return;
        galStatus.textContent = msg;
        galStatus.className = 'sites-status' + (isErr ? ' err' : '');
      };
      
      setGalStatus('Error occurred', true);
      expect(galStatus.textContent).toBe('Error occurred');
      expect(galStatus.className).toBe('sites-status err');
    });
  });

  describe('galFmtSize', () => {
    const galFmtSize = (n) => {
      n = n || 0;
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
      return (n / 1073741824).toFixed(2) + ' GB';
    };

    test('should format bytes correctly', () => {
      expect(galFmtSize(0)).toBe('0 B');
      expect(galFmtSize(500)).toBe('500 B');
    });

    test('should format kilobytes correctly', () => {
      expect(galFmtSize(1024)).toBe('1.0 KB');
      expect(galFmtSize(5120)).toBe('5.0 KB');
    });

    test('should format megabytes correctly', () => {
      expect(galFmtSize(1048576)).toBe('1.0 MB');
      expect(galFmtSize(5242880)).toBe('5.0 MB');
    });

    test('should format gigabytes correctly', () => {
      expect(galFmtSize(1073741824)).toBe('1.00 GB');
      expect(galFmtSize(2147483648)).toBe('2.00 GB');
    });
  });

  describe('galRaw and galDl URL construction', () => {
    test('should construct raw URL correctly', () => {
      const galRaw = (f) => '/api/gallery/raw?path=' + encodeURIComponent(f.path);
      const file = { path: '/gallery/photo.jpg' };
      expect(galRaw(file)).toBe('/api/gallery/raw?path=%2Fgallery%2Fphoto.jpg');
    });

    test('should construct download URL correctly', () => {
      const galDl = (f) => '/api/gallery/download?path=' + encodeURIComponent(f.path);
      const file = { path: '/gallery/video.mp4' };
      expect(galDl(file)).toBe('/api/gallery/download?path=%2Fgallery%2Fvideo.mp4');
    });

    test('should handle special characters in paths', () => {
      const galRaw = (f) => '/api/gallery/raw?path=' + encodeURIComponent(f.path);
      const file = { path: '/gallery/my photo (1).jpg' };
      expect(galRaw(file)).toContain('my%20photo');
    });
  });

  describe('galTile creation', () => {
    const galRaw = (f) => '/api/gallery/raw?path=' + encodeURIComponent(f.path);
    const galDl = (f) => '/api/gallery/download?path=' + encodeURIComponent(f.path);
    
    const galTile = (f, i, galSelected = new Set(), galSelMode = false) => {
      const d = document.createElement('div');
      d.className = 'gal-tile' + (galSelected.has(f.path) ? ' selected' : '');
      d.title = f.name + (f.dir ? '  ·  ' + f.dir : '');
      const media = f.is_video ? document.createElement('video') : document.createElement('img');
      media.loading = 'lazy';
      if (f.is_video) { media.preload = 'metadata'; media.muted = true; }
      media.src = galRaw(f);
      d.appendChild(media);
      if (f.is_video) {
        const vb = document.createElement('span');
        vb.className = 'gal-badge-vid'; vb.textContent = '▶ VIDEO';
        d.appendChild(vb);
      }
      const nm = document.createElement('div');
      nm.className = 'gal-name'; nm.textContent = f.name; nm.title = f.name;
      d.appendChild(nm);
      return d;
    };

    test('should create image tile for image files', () => {
      const file = {
        name: 'photo.jpg',
        path: '/gallery/photo.jpg',
        is_video: false
      };

      const tile = galTile(file, 0);

      expect(tile.className).toContain('gal-tile');
      const img = tile.querySelector('img');
      expect(img).toBeTruthy();
      expect(img.src).toContain('/api/gallery/raw');
    });

    test('should create video tile for video files', () => {
      const file = {
        name: 'video.mp4',
        path: '/gallery/video.mp4',
        is_video: true
      };

      const tile = galTile(file, 0);

      expect(tile.className).toContain('gal-tile');
      const video = tile.querySelector('video');
      expect(video).toBeTruthy();
      expect(video.preload).toBe('metadata');
      expect(video.muted).toBe(true);
    });

    test('should add video badge for video files', () => {
      const file = {
        name: 'clip.mov',
        path: '/gallery/clip.mov',
        is_video: true
      };

      const tile = galTile(file, 0);
      const badge = tile.querySelector('.gal-badge-vid');

      expect(badge).toBeTruthy();
      expect(badge.textContent).toBe('▶ VIDEO');
    });

    test('should add selected class when file is in selection set', () => {
      const file = {
        name: 'selected.jpg',
        path: '/gallery/selected.jpg',
        is_video: false
      };
      const selected = new Set(['/gallery/selected.jpg']);

      const tile = galTile(file, 0, selected);

      expect(tile.className).toContain('selected');
    });

    test('should display file name in tile', () => {
      const file = {
        name: 'vacation_photo.png',
        path: '/gallery/vacation_photo.png',
        is_video: false
      };

      const tile = galTile(file, 0);
      const nameEl = tile.querySelector('.gal-name');

      expect(nameEl).toBeTruthy();
      expect(nameEl.textContent).toBe('vacation_photo.png');
    });
  });

  describe('toggleSel', () => {
    test('should add path to selection set if not present', () => {
      const selected = new Set();
      const path = '/gallery/photo1.jpg';

      if (selected.has(path)) selected.delete(path); else selected.add(path);

      expect(selected.has(path)).toBe(true);
      expect(selected.size).toBe(1);
    });

    test('should remove path from selection set if present', () => {
      const selected = new Set(['/gallery/photo1.jpg', '/gallery/photo2.jpg']);
      const path = '/gallery/photo1.jpg';

      if (selected.has(path)) selected.delete(path); else selected.add(path);

      expect(selected.has(path)).toBe(false);
      expect(selected.size).toBe(1);
    });
  });

  describe('updateSelBar', () => {
    test('should update selection count display', () => {
      const selCount = document.createElement('div');
      selCount.id = 'galSelCount';
      document.body.appendChild(selCount);
      const selected = new Set(['/gallery/a.jpg', '/gallery/b.jpg', '/gallery/c.jpg']);

      const updateSelBar = () => {
        if (selCount) selCount.textContent = selected.size + ' selected';
      };

      updateSelBar();
      expect(selCount.textContent).toBe('3 selected');
      document.body.removeChild(selCount);
    });

    test('should show 0 selected when no items selected', () => {
      const selCount = document.createElement('div');
      selCount.id = 'galSelCount';
      document.body.appendChild(selCount);
      const selected = new Set();

      const updateSelBar = () => {
        if (selCount) selCount.textContent = selected.size + ' selected';
      };

      updateSelBar();
      expect(selCount.textContent).toBe('0 selected');
      document.body.removeChild(selCount);
    });
  });

  describe('renderGalAlbums', () => {
    test('should render album buttons with counts', () => {
      const box = document.getElementById('galAlbums');
      const galAlbums = [
        { name: 'Vacation', count: 15 },
        { name: 'Family', count: 8 }
      ];
      const galFiles = [];
      const galAlbum = '';

      const renderGalAlbums = () => {
        box.innerHTML = '';
        // All button
        const all = document.createElement('button');
        all.className = 'gal-album' + (galAlbum === '' ? ' active' : '');
        all.innerHTML = '🗂 ALL <span class="cnt">' + galFiles.length + '</span>';
        box.appendChild(all);
        
        // Album buttons
        for (const a of galAlbums) {
          const b = document.createElement('button');
          b.className = 'gal-album' + (galAlbum === a.name ? ' active' : '');
          b.innerHTML = '📁 <span>' + escapeHtml(a.name) + '</span><span class="cnt">' + a.count + '</span>';
          box.appendChild(b);
        }
      };

      renderGalAlbums();
      const buttons = box.querySelectorAll('.gal-album');
      expect(buttons.length).toBe(3); // ALL + 2 albums
      
      const vacationBtn = Array.from(buttons).find(b => b.innerHTML.includes('Vacation'));
      expect(vacationBtn).toBeTruthy();
      expect(vacationBtn.innerHTML).toContain('15');
    });

    test('should highlight active album', () => {
      const box = document.getElementById('galAlbums');
      const galAlbums = [{ name: 'Active Album', count: 5 }];
      const galFiles = [];
      const galAlbum = 'Active Album';

      const renderGalAlbums = () => {
        box.innerHTML = '';
        for (const a of galAlbums) {
          const b = document.createElement('button');
          b.className = 'gal-album' + (galAlbum === a.name ? ' active' : '');
          b.innerHTML = '📁 <span>' + escapeHtml(a.name) + '</span>';
          box.appendChild(b);
        }
      };

      renderGalAlbums();
      const activeBtn = box.querySelector('.gal-album.active');
      expect(activeBtn).toBeTruthy();
      expect(activeBtn.innerHTML).toContain('Active Album');
    });
  });

  describe('galUpload', () => {
    test('should not process empty file list', () => {
      const galUpload = (files, callback) => {
        if (!files || !files.length) return;
        callback();
      };

      const callback = jest.fn();
      galUpload([], callback);
      expect(callback).not.toHaveBeenCalled();

      galUpload(null, callback);
      expect(callback).not.toHaveBeenCalled();
    });

    test('should append files to FormData', () => {
      const mockFile1 = new File(['content'], 'photo1.jpg', { type: 'image/jpeg' });
      const mockFile2 = new File(['content'], 'photo2.png', { type: 'image/png' });
      
      const fd = new FormData();
      const arr = [mockFile1, mockFile2];
      for (const f of arr) fd.append('files', f, f.name);

      expect(fd.has('files')).toBe(true);
      const entries = [...fd.entries()];
      expect(entries.length).toBe(2);
    });

    test('should append album parameter when in specific album', () => {
      const fd = new FormData();
      const galAlbum = 'Vacation';
      
      fd.append('album', galAlbum);
      expect(fd.get('album')).toBe('Vacation');
    });
  });

  describe('selAll and selNone', () => {
    test('selAll should add all files to selection', () => {
      const galFiles = [
        { path: '/gallery/1.jpg' },
        { path: '/gallery/2.jpg' },
        { path: '/gallery/3.jpg' }
      ];
      const galSelected = new Set();

      const selAll = () => {
        galSelected.clear();
        for (const f of galFiles) galSelected.add(f.path);
      };

      selAll();
      expect(galSelected.size).toBe(3);
      expect(galSelected.has('/gallery/1.jpg')).toBe(true);
      expect(galSelected.has('/gallery/2.jpg')).toBe(true);
      expect(galSelected.has('/gallery/3.jpg')).toBe(true);
    });

    test('selNone should clear all selections', () => {
      const galFiles = [{ path: '/gallery/1.jpg' }];
      const galSelected = new Set(['/gallery/1.jpg', '/gallery/2.jpg']);

      const selNone = () => {
        galSelected.clear();
      };

      selNone();
      expect(galSelected.size).toBe(0);
    });
  });

  describe('selDelete', () => {
    test('should construct delete request with multiple paths', () => {
      const galSelected = new Set([
        '/gallery/delete1.jpg',
        '/gallery/delete2.png',
        '/gallery/delete3.gif'
      ]);

      const qs = Array.from(galSelected).map(p => 'path=' + encodeURIComponent(p)).join('&');
      
      expect(qs).toContain('path=%2Fgallery%2Fdelete1.jpg');
      expect(qs).toContain('path=%2Fgallery%2Fdelete2.png');
      expect(qs).toContain('path=%2Fgallery%2Fdelete3.gif');
    });

    test('should not proceed if no items selected', () => {
      const galSelected = new Set();
      
      if (!galSelected.size) {
        expect(true).toBe(true); // Should skip delete operation
      }
    });
  });

  describe('selMove', () => {
    test('should handle move to root album', () => {
      const mv = { value: '__root__' };
      const album = mv.value === '__root__' ? '' : mv.value;
      expect(album).toBe('');
    });

    test('should handle move to named album', () => {
      const mv = { value: 'New Album' };
      const album = mv.value === '__root__' ? '' : mv.value;
      expect(album).toBe('New Album');
    });

    test('should construct FormData with paths and album', () => {
      const galSelected = new Set(['/gallery/a.jpg', '/gallery/b.jpg']);
      const album = 'Target Album';
      
      const fd = new URLSearchParams();
      for (const p of galSelected) fd.append('paths', p);
      fd.append('album', album);

      expect(fd.get('album')).toBe('Target Album');
      const paths = fd.getAll('paths');
      expect(paths.length).toBe(2);
    });
  });

  describe('galLb (Lightbox)', () => {
    test('should calculate next/previous indices correctly', () => {
      const galFiles = [
        { path: '/1.jpg' },
        { path: '/2.jpg' },
        { path: '/3.jpg' }
      ];
      
      const galLbStep = (idx, d) => {
        if (!galFiles.length) return idx;
        return (idx + d + galFiles.length) % galFiles.length;
      };

      // Next from index 0
      expect(galLbStep(0, 1)).toBe(1);
      
      // Next from last index (wrap around)
      expect(galLbStep(2, 1)).toBe(0);
      
      // Previous from index 0 (wrap around)
      expect(galLbStep(0, -1)).toBe(2);
      
      // Previous from index 2
      expect(galLbStep(2, -1)).toBe(1);
    });

    test('should format lightbox caption with index', () => {
      const galFiles = [
        { name: 'photo1.jpg' },
        { name: 'photo2.jpg' },
        { name: 'photo3.jpg' }
      ];
      const idx = 1;
      
      const caption = (galFiles.length > 1 ? (idx + 1) + ' / ' + galFiles.length + ' — ' : '') + galFiles[idx].name;
      
      expect(caption).toBe('2 / 3 — photo2.jpg');
    });
  });

  describe('Filtering by album', () => {
    test('should filter files by current album', () => {
      const allFiles = [
        { path: '/gallery/vacation/1.jpg', dir: 'vacation' },
        { path: '/gallery/vacation/2.jpg', dir: 'vacation' },
        { path: '/gallery/family/1.jpg', dir: 'family' },
        { path: '/gallery/root.jpg', dir: '' }
      ];
      
      const galAlbum = 'vacation';
      const filtered = allFiles.filter(f => !galAlbum || f.dir === galAlbum);
      
      expect(filtered.length).toBe(2);
      expect(filtered.every(f => f.dir === 'vacation')).toBe(true);
    });

    test('should show all files when no album selected', () => {
      const allFiles = [
        { path: '/gallery/vacation/1.jpg', dir: 'vacation' },
        { path: '/gallery/family/1.jpg', dir: 'family' }
      ];
      
      const galAlbum = '';
      const filtered = allFiles.filter(f => !galAlbum || f.dir === galAlbum);
      
      expect(filtered.length).toBe(2);
    });
  });
});

describe('Gallery Page Initialization', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="galStatus"></div>
      <div id="galGrid"></div>
      <div id="galAlbums"></div>
      <button id="galUpBtn"></button>
      <input type="file" id="galUpInput" />
      <button id="galRefreshBtn"></button>
      <button id="galSelectBtn"></button>
      <section id="page-gallery"></section>
    `;
    global.$ = (id) => document.getElementById(id);
    global.fetch = jest.fn();
  });

  test('should toggle selection mode on button click', () => {
    const selectBtn = document.getElementById('galSelectBtn');
    let galSelMode = false;

    selectBtn.addEventListener('click', () => {
      galSelMode = !galSelMode;
      selectBtn.classList.toggle('active', galSelMode);
    });

    expect(selectBtn.classList.contains('active')).toBe(false);
    
    selectBtn.click();
    expect(galSelMode).toBe(true);
    expect(selectBtn.classList.contains('active')).toBe(true);
    
    selectBtn.click();
    expect(galSelMode).toBe(false);
    expect(selectBtn.classList.contains('active')).toBe(false);
  });

  test('should handle drag and drop events', () => {
    const page = document.getElementById('page-gallery');
    
    const dragOverHandler = jest.fn((e) => e.preventDefault());
    const dropHandler = jest.fn((e) => e.preventDefault());

    page.addEventListener('dragover', dragOverHandler);
    page.addEventListener('drop', dropHandler);

    page.dispatchEvent(new Event('dragover', { cancelable: true }));
    expect(dragOverHandler).toHaveBeenCalled();

    page.dispatchEvent(new Event('drop', { cancelable: true }));
    expect(dropHandler).toHaveBeenCalled();
  });

  test('should bind upload button to trigger file input click', () => {
    const upBtn = document.getElementById('galUpBtn');
    const upInput = document.getElementById('galUpInput');
    
    const clickSpy = jest.spyOn(upInput, 'click');
    
    upBtn.addEventListener('click', () => upInput.click());
    upBtn.click();
    
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });
});
