# Web Video Editor

Professional web-based video editor with Premiere Pro inspired interface. Built with React, Canvas API, and modern web technologies.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## ✨ Features

### Core (MVP)
- ✅ **Video Upload** - Import MP4, WebM, MOV files
- ✅ **Timeline Editor** - Visual tracks with drag & drop
- ✅ **Cut/Trim/Split** - Precise clip editing
- ✅ **Dual Monitors** - Source & Program preview
- ✅ **Transport Controls** - Play, pause, frame stepping
- ✅ **Export** - WebM output with MediaRecorder

### Advanced (Phase 2)
- ✅ **Filters & Effects** - Grayscale, blur, brightness, contrast, sepia
- ✅ **Text Overlays** - Animated titles with keyframes
- ✅ **Transitions** - Fade, slide, dissolve effects
- ✅ **In/Out Points** - Professional editing workflow
- ✅ **Keyboard Shortcuts** - Space, arrows, I/O keys

## 🚀 Quick Start

```bash
# Navigate to project
cd web-video-editor

# Install dependencies
npm install

# Start dev server
npm run dev

# Open http://localhost:3000
```

## 🛠️ Tech Stack

| Technology | Purpose |
|------------|---------|
| React 18 | UI Framework |
| Vite | Build Tool |
| Canvas API | Video Rendering |
| MediaRecorder API | Video Export |
| Web Workers | Background Processing |

## 📁 Project Structure

```
web-video-editor/
├── public/              # Static assets
├── src/
│   ├── components/
│   │   ├── VideoEditor.jsx   # Main editor component
│   │   ├── Preview.jsx       # Canvas video preview
│   │   ├── Timeline.jsx      # Timeline with tracks
│   │   └── Properties.jsx    # Effects & text panels
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css           # Premiere Pro theme
├── index.html
├── vite.config.js
└── package.json
```

## ⌨️ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play/Pause |
| `←` `→` | Previous/Next frame |
| `I` | Set In point |
| `O` | Set Out point |
| `Ctrl+C` | Cut/Split clip |
| `Delete` | Delete selected clip |
| `Home` | Go to start |
| `End` | Go to end |

## 🎨 UI Layout

```
┌─────────────────────────────────────────────────────┐
│ Project │  Source    │ Controls │   Program       │
│ Panel   │  Monitor   │+Timecode │   Monitor       │
│         │            │+Transport│                 │
├─────────┴────────────┴──────────┴─────────────────┤
│              T I M E L I N E                      │
│  V1 │ [====CLIP====][====CLIP====]               │
│  A1 │ [=========AUDIO=========]                   │
│  A2 │ [=========AUDIO=========]                   │
├───────────────────────────────────────────────────┤
│ Properties: Effects │ Text │ Transitions          │
└───────────────────────────────────────────────────┘
```

## 🔧 Development

```bash
# Run tests
npm test

# Build for production
npm run build

# Preview production build
npm run preview
```

## 📝 TODO / Roadmap

### Week 1-2: Core ✅
- [x] React setup with Vite
- [x] Canvas video preview
- [x] Basic timeline with tracks
- [x] Video upload (FileReader API)

### Week 3: Editing ✅
- [x] Cut/trim/split clips
- [x] Drag & drop on timeline
- [x] In/Out points
- [x] Keyboard shortcuts

### Week 4: Effects ✅
- [x] Video filters (CSS/Canvas)
- [x] Text overlays with animation
- [x] Transitions system
- [x] Export to WebM

### Week 5: Polish 🚧
- [ ] Web Workers for processing
- [ ] Undo/Redo system
- [ ] Audio waveform visualization
- [ ] Multiple video formats
- [ ] Mobile responsive

## 🐛 Known Issues

1. Export uses MediaRecorder (WebM only) - MP4 requires FFmpeg.wasm
2. Large videos may cause memory issues
3. Audio waveforms are simulated (not real analysis)

## 📄 License

MIT License - feel free to use for any project!

## 🙏 Credits

Inspired by Adobe Premiere Pro and modern NLE software.

---

**Made with ❤️ using React + Canvas API**
