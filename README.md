For frontend-only setup, see [README.md](http://_vscodecontentref_/5)

# Pose Estimation Application

A modern web application for pose estimation and workout form analysis using YOLOv8 and React. This application processes images to extract human pose keypoints and provides detailed analysis including arm angle calculations for fitness monitoring.

## 🚀 Quick Start

1. **Manage the application**:
   ```bash
   ./start.sh (automatically opens a browser at http://localhost:3000)
   ./stop.sh
   ```

2. **Application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5001

That's it! The script will automatically install dependencies and start both services.

## 📋 Manual Setup

### Backend (Flask + YOLOv8)

```bash
# Install Python dependencies
pip install flask opencv-python ultralytics numpy torch

# Start the Flask server
python app.py
```

### Frontend (React)

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start the development server
npm start
```

## 🏗️ Architecture

```
┌─────────────────┐     ┌─────────────────┐
│   React Frontend │────▶│   Flask Backend │
│   (Port 3000)   │     │   (Port 5001)   │
└─────────────────┘     └─────────────────┘
         │                        │
         │                        ▼
         │               ┌─────────────────┐
         │               │   YOLOv8 Model  │
         │               │  Pose Detection │
         │               └─────────────────┘
         │
         ▼
┌─────────────────┐
│ Client-side     │
│ Calculations:   │
│ • Angles        │
│ • Form Analysis │
│ • CSV Export    │
└─────────────────┘
```

### Key Design Decisions

- **Client-side Processing**: All pose analysis calculations (angles, form scoring, rep counting) happen in the React frontend
- **Backend Focus**: Flask backend only provides raw model inference (keypoints, bounding boxes, confidence scores)
- **Decoupled Architecture**: Frontend and backend can be developed and scaled independently
- **Modern Stack**: React with hooks, modern CSS, responsive design

## 📁 Project Structure

```
├── app.py                          # Flask backend
├── yolov8_utils.py                 # Pose analysis utilities  
├── frontend/                       # React frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── ImageUpload.js     # Drag & drop image upload
│   │   │   └── KeypointAnalysis.js # Analysis and visualization
│   │   ├── utils/
│   │   │   └── poseCalculations.js # Client-side pose math
│   │   ├── App.js                 # Main React app
│   │   └── index.js               # React entry point
│   └── package.json
├── start.sh                       # Quick start script
└── README.md                      # This file
```

## 🔌 API Endpoints

### POST `/api/extract_keypoints`

Processes an uploaded image and returns keypoints with annotated image.

**Request:**
- Form data with `image` field containing image

**Response:**
```json
{
  "success": true,
  "image": "base64_encoded_annotated_image",
  "keypoints": [[x, y, confidence], ...],
  "keypoint_names": ["nose", "left_eye", ...],
  "filename": "uploaded_filename.jpg",
  "detection_confidence": 0.85,
  "person_count": 1
}
```

## 🎯 Features

### Current Features
- **Image Upload**: Drag & drop or file selection
- **Pose Detection**: YOLOv8-based human pose keypoint extraction
- **Angle Analysis**: Real-time arm angle calculations
- **Data Export**: CSV export with keypoint coordinates
- **Modern UI**: Responsive React interface with gradient design
- **Quality Metrics**: Detection confidence and consistency scoring

### Client-side Calculations
All analysis happens in the browser for better performance and privacy:

- **Arm Angles**: Wrist-elbow-shoulder angle calculations
- **Quality Assessment**: Confidence-based quality scoring
- **Consistency Analysis**: Left/right arm symmetry checking
- **Data Filtering**: Hip/leg keypoint filtering for upper body focus
- **CSV Generation**: Multiple export formats

## 🔧 Configuration

### Model Selection
The backend uses YOLOv8 nano model by default. Change in `app.py`:

```python
model = YOLO('yolov8n-pose.pt')  # Nano (fastest)
# model = YOLO('yolov8s-pose.pt')  # Small
# model = YOLO('yolov8m-pose.pt')  # Medium  
# model = YOLO('yolov8l-pose.pt')  # Large
# model = YOLO('yolov8x-pose.pt')  # Extra Large (most accurate)
```

### Frontend Proxy
The React app proxies API calls to Flask. Change in `frontend/package.json`:

```json
"proxy": "http://localhost:5001"
```

## 🎨 Customization

### Adding New Analysis Features
1. Add calculation functions to `frontend/src/utils/poseCalculations.js`
2. Create UI components in `frontend/src/components/`
3. Update the analysis display in `KeypointAnalysis.js`

### Styling
- Global styles: `frontend/src/index.css`
- Component styles: Inline or CSS modules
- Modern CSS features: Grid, Flexbox, custom properties

## 🚦 Development

### Debug Mode
Both services run in debug mode by default:
- Flask: Hot reloading enabled
- React: Hot module replacement enabled

## 🔮 Future Enhancements

### Planned Features
- **Video Analysis**: Real-time pose analysis from webcam or uploaded videos
- **Workout Types**: Support for different exercise types (squats, deadlifts, etc.)
- **Rep Counting**: Automatic repetition counting algorithms
- **Form Scoring**: Comprehensive form analysis with feedback
- **Progress Tracking**: Save and track workout progress over time
- **Multi-person**: Support for multiple people in frame
