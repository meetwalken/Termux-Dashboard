# Termux-Dashboard Frontend

A professional, modern dashboard frontend for monitoring and managing your Android device via Termux. This project provides a beautiful, responsive UI for viewing system metrics, managing files, media, documents, and more.

## Features

### Dashboard Pages

- **Dashboard** - Real-time system monitoring (CPU, Memory, Storage, Battery, Network, Processes)
- **Static Sites** - Manage and deploy static websites
- **Apps** - Application management
- **Terminal** - Web-based terminal access
- **Drive** - File browser with drag-and-drop upload
- **Files** - Advanced file management with tiles view
- **Music** - Audio player with playlists, visualizer, and favorites
- **Library** - Document library with book-style cover cards for PDFs, Office docs, text files
- **Gallery** - Image and video gallery with albums, selection mode, lightbox viewer
- **Hub** - Video streaming platform with playlists and YouTube-style interface
- **Mount** - Storage mount management
- **Users** - User management
- **Settings** - System configuration

## Professional Design Features

### Library Page
- Beautiful book-cover style cards with gradient backgrounds based on file type
- Color-coded covers: PDFs (red), Office docs (blue/green), text files (purple/blue)
- Hover animations and smooth transitions
- Search functionality across file names and content
- Drag-and-drop upload support
- Opens documents in dedicated reader page

### Gallery Page
- Album organization with folder structure
- Selection mode for batch operations (download, delete, move)
- Lightbox viewer for images and videos with keyboard navigation
- Video badge indicators
- Lazy loading for performance
- Drag-and-drop media upload

### Hub (Video) Page
- YouTube-style watch page layout
- Playlist management
- Autoplay next video
- Video thumbnails with duration badges
- Grid browse view below player

### Music Page
- Full-featured audio player
- Visualizer with full-screen mode
- Playlists and favorites
- Speed control and volume slider
- Progress bar with time display

## Installation

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Testing

This project uses Jest for unit testing with jsdom for DOM simulation.

### Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- __tests__/library.test.js
npm test -- __tests__/gallery.test.js

# Run tests in watch mode
npm run test:watch
```

### Test Coverage

Tests cover core functionality including:
- File size formatting utilities
- File type detection and icon/class assignment
- Card/tile component rendering
- URL construction for API endpoints
- Selection management
- Album filtering
- Upload handling
- Event binding and initialization

## Project Structure

```
/workspace
├── index.html          # Main dashboard page
├── library.html        # Document library page
├── gallery.html        # Image/video gallery page
├── hub.html           # Video streaming page
├── music.html         # Music player page
├── ...                # Other page HTML files
├── css/
│   ├── base.css       # Base styles and CSS variables
│   ├── clay.css       # Clay design system
│   ├── clay-pages.css # Page-specific clay styles
│   ├── sites.css      # Shared site/app styles
│   └── ...
├── js/
│   ├── common.js      # Shared utilities and helpers
│   ├── library.js     # Library page logic
│   ├── gallery.js     # Gallery page logic
│   ├── hub.js         # Hub page logic
│   ├── music.js       # Music player logic
│   └── ...
├── __tests__/
│   ├── library.test.js    # Library module tests
│   └── gallery.test.js    # Gallery module tests
└── package.json       # Node.js dependencies
```

## User Experience Highlights

1. **Consistent Navigation**: Side navigation with hover-to-open behavior
2. **Live Status**: Real-time device info strip on every page showing battery, storage, network
3. **Responsive Design**: Mobile-friendly layouts with adaptive grids
4. **Drag & Drop**: Intuitive file/media upload across multiple pages
5. **Keyboard Shortcuts**: Lightbox navigation with arrow keys and Escape
6. **Visual Feedback**: Toast notifications, status messages, loading states
7. **Professional Aesthetics**: Dark theme with gradient accents, smooth animations

## API Integration

The frontend communicates with the backend via REST APIs:
- `/api/library/*` - Document operations
- `/api/gallery/*` - Media operations
- `/api/hub/*` - Video operations
- `/api/music/*` - Audio operations
- `/api/snapshot` - System metrics
- `/api/device` - Device information

## Browser Support

Modern browsers with ES6+ support:
- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)

## License

MIT
