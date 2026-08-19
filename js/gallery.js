/**
 * Gallery Module - Premium Dark Theme
 * Features: Albums, video support, batch selection, lightbox viewer
 */

class GalleryApp {
    constructor() {
        this.media = [];
        this.albums = JSON.parse(localStorage.getItem('galleryAlbums') || '[]');
        this.favorites = JSON.parse(localStorage.getItem('galleryFavorites') || '[]');
        this.currentView = 'all';
        this.selectedItems = new Set();
        this.currentIndex = 0;
        this.lightboxOpen = false;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadMedia();
        this.renderAlbumsSidebar();
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.btn-nav').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchView(e.target.dataset.view));
        });

        // Upload
        document.getElementById('media-upload').addEventListener('change', (e) => this.handleUpload(e));
        
        // Drop zone
        const dropZone = document.getElementById('upload-drop-zone');
        dropZone.addEventListener('click', () => document.getElementById('drop-upload').click());
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            this.handleDrop(e);
        });
        document.getElementById('drop-upload').addEventListener('change', (e) => this.handleUpload(e));

        // View mode toggle
        document.querySelectorAll('[data-view-mode]').forEach(btn => {
            btn.addEventListener('click', (e) => this.toggleViewMode(e.target.dataset.viewMode));
        });

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (!this.lightboxOpen) return;
            if (e.key === 'ArrowLeft') this.prevMedia();
            if (e.key === 'ArrowRight') this.nextMedia();
            if (e.key === 'Escape') this.closeLightbox();
        });
    }

    async loadMedia() {
        try {
            const response = await fetch('/api/gallery/media');
            if (response.ok) {
                this.media = await response.json();
            } else {
                // Demo data
                this.media = [
                    { id: 1, name: 'Demo Image 1', type: 'image', url: '#', album: 'default', favorite: false },
                    { id: 2, name: 'Demo Video 1', type: 'video', url: '#', album: 'default', favorite: false }
                ];
            }
        } catch (e) {
            console.log('Loading demo media');
            this.media = [];
        }
        this.renderMediaGrid();
    }

    renderMediaGrid() {
        const grid = document.getElementById('media-grid');
        const uploadArea = document.getElementById('upload-drop-zone');
        const albumsGrid = document.getElementById('albums-grid');
        
        uploadArea.style.display = this.currentView === 'all' ? 'block' : 'none';
        albumsGrid.style.display = this.currentView === 'albums' ? 'grid' : 'none';
        
        let displayMedia = this.media;
        
        if (this.currentView === 'videos') {
            displayMedia = this.media.filter(m => m.type === 'video');
        } else if (this.currentView === 'favorites') {
            displayMedia = this.media.filter(m => this.favorites.includes(m.id));
        } else if (this.currentView === 'albums') {
            this.renderAlbumsGrid();
            return;
        }

        grid.innerHTML = displayMedia.map(item => `
            <div class="media-item" data-id="${item.id}" onclick="galleryApp.toggleSelection(${item.id})">
                ${item.type === 'video' ? '<span class="media-badge">🎬 VIDEO</span>' : ''}
                <div class="media-checkbox ${this.selectedItems.has(item.id) ? 'checked' : ''}">
                    ${this.selectedItems.has(item.id) ? '✓' : ''}
                </div>
                <img src="${item.url}" alt="${item.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect fill=%22%236366f1%22 width=%22100%22 height=%22100%22/><text x=%2250%22 y=%2255%22 font-size=%2240%22 text-anchor=%22middle%22 fill=%22white%22>🖼️</text></svg>'">
            </div>
        `).join('');

        document.getElementById('current-view-title').textContent = 
            this.currentView === 'all' ? 'All Media' :
            this.currentView === 'videos' ? 'Videos' :
            this.currentView === 'favorites' ? 'Favorites' : 'Albums';
    }

    renderAlbumsGrid() {
        const grid = document.getElementById('albums-grid');
        grid.innerHTML = this.albums.map(album => {
            const albumMedia = this.media.filter(m => m.album === album.id);
            const cover = albumMedia[0]?.url || '';
            return `
                <div class="album-card" onclick="galleryApp.openAlbum(${album.id})">
                    <div class="album-cover">
                        <img src="${cover}" alt="${album.name}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect fill=%22%236366f1%22 width=%22100%22 height=%22100%22/><text x=%2250%22 y=%2255%22 font-size=%2240%22 text-anchor=%22middle%22 fill=%22white%22>📁</text></svg>'">
                        <div class="album-overlay">
                            <span>${album.name}</span>
                            <span class="album-count">${albumMedia.length} items</span>
                        </div>
                    </div>
                    <div class="album-info">
                        <h3>${album.name}</h3>
                        <p>${albumMedia.length} media files</p>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderAlbumsSidebar() {
        const container = document.getElementById('albums-sidebar-list');
        container.innerHTML = this.albums.map(album => {
            const count = this.media.filter(m => m.album === album.id).length;
            return `
                <div style="padding:0.5rem;cursor:pointer;border-radius:6px;" 
                     onmouseover="this.style.background='var(--bg-tertiary)'" 
                     onmouseout="this.style.background='transparent'"
                     onclick="galleryApp.openAlbum(${album.id})">
                    📁 ${album.name} (${count})
                </div>
            `;
        }).join('');
    }

    switchView(view) {
        this.currentView = view;
        document.querySelectorAll('.btn-nav').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === view);
        });
        this.renderMediaGrid();
    }

    toggleSelection(id) {
        if (this.selectedItems.has(id)) {
            this.selectedItems.delete(id);
        } else {
            this.selectedItems.add(id);
        }
        this.updateSelectionUI();
        
        // Open lightbox if single click without selection
        if (this.selectedItems.size === 0) {
            this.openLightbox(id);
        }
    }

    updateSelectionUI() {
        const bar = document.getElementById('selection-bar');
        const count = document.getElementById('selection-count');
        
        if (this.selectedItems.size > 0) {
            bar.classList.add('active');
            count.textContent = `${this.selectedItems.size} selected`;
        } else {
            bar.classList.remove('active');
        }
        
        this.renderMediaGrid();
    }

    clearSelection() {
        this.selectedItems.clear();
        this.updateSelectionUI();
    }

    createAlbum() {
        const name = prompt('Enter album name:');
        if (!name) return;
        
        const album = { id: Date.now(), name, created: new Date().toISOString() };
        this.albums.push(album);
        localStorage.setItem('galleryAlbums', JSON.stringify(this.albums));
        this.renderAlbumsSidebar();
        this.renderAlbumsGrid();
    }

    openAlbum(albumId) {
        this.currentView = 'album';
        this.currentAlbumId = albumId;
        const album = this.albums.find(a => a.id === albumId);
        document.getElementById('current-view-title').textContent = album?.name || 'Album';
        
        const albumMedia = this.media.filter(m => m.album === albumId);
        this.renderAlbumMedia(albumMedia);
    }

    renderAlbumMedia(albumMedia) {
        const grid = document.getElementById('media-grid');
        document.getElementById('upload-drop-zone').style.display = 'none';
        document.getElementById('albums-grid').style.display = 'none';
        
        grid.innerHTML = albumMedia.map(item => `
            <div class="media-item" data-id="${item.id}" onclick="galleryApp.toggleSelection(${item.id})">
                ${item.type === 'video' ? '<span class="media-badge">🎬 VIDEO</span>' : ''}
                <div class="media-checkbox ${this.selectedItems.has(item.id) ? 'checked' : ''}">
                    ${this.selectedItems.has(item.id) ? '✓' : ''}
                </div>
                <img src="${item.url}" alt="${item.name}">
            </div>
        `).join('');
    }

    moveToAlbum() {
        if (this.selectedItems.size === 0) return;
        
        const albumSelect = this.albums.map(a => 
            `<option value="${a.id}">${a.name}</option>`
        ).join('');
        
        const html = `
            <select id="album-select" style="width:100%;padding:0.75rem;margin:1rem 0;">
                <option value="">Select album...</option>
                ${albumSelect}
            </select>
        `;
        
        // Simple prompt alternative
        const albumNames = this.albums.map(a => a.name).join(', ');
        const albumName = prompt(`Move to album. Available: ${albumNames}`);
        if (!albumName) return;
        
        const album = this.albums.find(a => a.name.toLowerCase() === albumName.toLowerCase());
        if (!album) {
            alert('Album not found');
            return;
        }
        
        // Update media items
        this.selectedItems.forEach(id => {
            const item = this.media.find(m => m.id === id);
            if (item) item.album = album.id;
        });
        
        this.clearSelection();
        this.renderMediaGrid();
        this.renderAlbumsSidebar();
    }

    deleteSelected() {
        if (this.selectedItems.size === 0) return;
        if (!confirm(`Delete ${this.selectedItems.size} items?`)) return;
        
        this.selectedItems.forEach(id => {
            const idx = this.media.findIndex(m => m.id === id);
            if (idx >= 0) this.media.splice(idx, 1);
        });
        
        this.clearSelection();
        this.renderMediaGrid();
    }

    downloadSelected() {
        alert(`Downloading ${this.selectedItems.size} items...`);
        // Implementation would trigger downloads
    }

    // Lightbox functions
    openLightbox(id) {
        this.currentIndex = this.media.findIndex(m => m.id === id);
        if (this.currentIndex < 0) return;
        
        const item = this.media[this.currentIndex];
        const lightbox = document.getElementById('lightbox');
        const img = document.getElementById('lightbox-media');
        const video = document.getElementById('lightbox-video');
        
        if (item.type === 'video') {
            img.style.display = 'none';
            video.style.display = 'block';
            video.src = item.url;
            video.play();
        } else {
            video.style.display = 'none';
            video.pause();
            img.style.display = 'block';
            img.src = item.url;
        }
        
        lightbox.classList.add('active');
        this.lightboxOpen = true;
    }

    closeLightbox() {
        const lightbox = document.getElementById('lightbox');
        const video = document.getElementById('lightbox-video');
        video.pause();
        lightbox.classList.remove('active');
        this.lightboxOpen = false;
    }

    prevMedia() {
        if (this.currentIndex > 0) {
            this.currentIndex--;
            this.openLightbox(this.media[this.currentIndex].id);
        }
    }

    nextMedia() {
        if (this.currentIndex < this.media.length - 1) {
            this.currentIndex++;
            this.openLightbox(this.media[this.currentIndex].id);
        }
    }

    toggleFavorite() {
        const item = this.media[this.currentIndex];
        if (!item) return;
        
        const idx = this.favorites.indexOf(item.id);
        if (idx >= 0) {
            this.favorites.splice(idx, 1);
        } else {
            this.favorites.push(item.id);
        }
        localStorage.setItem('galleryFavorites', JSON.stringify(this.favorites));
    }

    downloadCurrent() {
        const item = this.media[this.currentIndex];
        if (!item) return;
        // Trigger download
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.name;
        a.click();
    }

    showMoreActions() {
        document.getElementById('more-actions-modal').style.display = 'flex';
    }

    deleteCurrent() {
        if (!confirm('Delete this item?')) return;
        const item = this.media[this.currentIndex];
        if (item) {
            this.media.splice(this.currentIndex, 1);
            this.closeLightbox();
            this.renderMediaGrid();
        }
        document.getElementById('more-actions-modal').style.display = 'none';
    }

    shareCurrent() {
        const item = this.media[this.currentIndex];
        if (item && navigator.share) {
            navigator.share({ title: item.name, url: item.url });
        }
        document.getElementById('more-actions-modal').style.display = 'none';
    }

    moveToAlbumFromModal() {
        document.getElementById('more-actions-modal').style.display = 'none';
        // Add current item to selection and move
        const item = this.media[this.currentIndex];
        if (item) {
            this.selectedItems.add(item.id);
            this.moveToAlbum();
        }
    }

    // Upload handlers
    async handleUpload(e) {
        const files = e.target.files;
        if (!files.length) return;
        
        const formData = new FormData();
        for (let file of files) {
            formData.append('media', file);
        }
        
        try {
            const response = await fetch('/api/gallery/upload', {
                method: 'POST',
                body: formData
            });
            if (response.ok) {
                await this.loadMedia();
                alert('Media uploaded successfully!');
            }
        } catch (err) {
            console.error('Upload failed:', err);
        }
    }

    handleDrop(e) {
        const files = e.dataTransfer.files;
        const formData = new FormData();
        for (let file of files) {
            if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
                formData.append('media', file);
            }
        }
        this.handleUpload({ target: { files: formData.getAll('media') } });
    }

    toggleViewMode(mode) {
        const grid = document.getElementById('media-grid');
        if (mode === 'list') {
            grid.style.gridTemplateColumns = '1fr';
        } else {
            grid.style.gridTemplateColumns = '';
        }
        document.querySelectorAll('[data-view-mode]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.viewMode === mode);
        });
    }
}

// Initialize gallery
const galleryApp = new GalleryApp();
