# AIRSPACE ✦
### Your Hands. Your Imagination. No Limits.

AIRSPACE is a gesture-controlled virtual studio that transforms your webcam into an interactive creative space. Using computer vision and hand tracking, users can draw in the air, create 3D objects, and interact with virtual elements using natural hand gestures — without touching a keyboard or mouse.

## ✨ Features

### 🎨 Air Drawing
- Real-time finger tracking using your webcam.
- Draw on a virtual canvas using hand movements.
- Gesture-controlled drawing with pinch detection.
- Multiple brush colours and sizes.
- Eraser, undo and clear canvas functionality.
- Download your artwork.

### 🪄 3D Gesture Studio
- Interactive 3D objects rendered over the live webcam feed.
- Create and manipulate virtual objects using hand gestures.
- Support for basic 3D shapes such as cubes, spheres and toruses.
- Move, resize and rotate objects through gestures.
- Real-time hand tracking and object interaction.

### 🖥️ User Experience
- Modern futuristic interface.
- Real-time webcam preview.
- Interactive dashboard with multiple modes.
- Responsive layout.
- Camera permission and error handling.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend UI |
| Vite | Development and build tool |
| JavaScript | Application logic |
| MediaPipe | Hand tracking and gesture detection |
| Three.js | 3D object rendering |
| CSS | Styling and animations |

## 🚀 Getting Started

### Prerequisites
- Node.js and npm installed.
- A laptop or desktop with a webcam.
- Google Chrome or another supported browser.

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/itsnehaabansal-git/AIRSPACE.git
   ```

2. Navigate to the project directory:

   ```bash
   cd AIRSPACE
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the localhost URL displayed in your terminal and allow webcam access.

## 🖐️ Gesture Controls

| Gesture | Action |
|---|---|
| Pinch (index + thumb) | Draw / Select object |
| Hand movement | Move cursor / Object |
| Open palm | Release object |
| Closed fist | Hide or remove selected object |
| Two-hand gesture | Resize or rotate objects (if enabled) |

## 📁 Project Structure

```text
AIRSPACE/
├── public/
├── src/
│   ├── components/
│   ├── modes/
│   ├── assets/
│   ├── App.jsx
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```
