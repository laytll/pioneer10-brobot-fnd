# Pose Estimation React Frontend

A modern React application for pose estimation keypoint extraction and analysis. This frontend connects to a Flask backend running the YOLOv8 pose model.

React SPA with a single entry point (src/index.js) mounting App (src/App.js).
UI components under src/components, a custom counting hook in src/hooks, utility math in src/utils, and a WebSocket abstraction in src/services. API endpoints/config live in src/config.
Likely Create React App (judging by structure), but confirm via package.json.


Video source (camera/file) -> keypoints (either locally in VideoAnalysis or from server via websocketService in VideoAnalysis_WebSocket)
keypoints -> utils/poseCalculations -> phase string
phase -> useRepCounter.onPhase -> count state
count/target -> RepCounter UI
Optional DebugOverlay shows current phase/count for on-screen debugging

## Features

- 🖼️ **Image Upload**: Drag & drop or file selection for image upload
- 🎯 **Keypoint Detection**: Automatic pose keypoint extraction using YOLOv8
- 📐 **Angle Analysis**: Real-time arm angle calculations for workout form analysis
- 📊 **Data Export**: CSV export with keypoint coordinates and confidence scores
- 🎨 **Modern UI**: Clean, responsive design with gradient backgrounds
- 📱 **Mobile Friendly**: Responsive layout that works on all devices

## Setup

### Prerequisites

- Node.js 16+ 
- npm or yarn
- Flask backend running on port 5000

### Installation

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

The app will open in your browser at `http://localhost:3000`.

### Backend Setup

Make sure the Flask backend is running on port 5000:

```bash
cd ..  # Back to main directory
python app.py
```

## Usage

1. **Upload Image**: Drag and drop an image or click "Choose File" to select an image
2. **View Results**: The processed image with keypoints will be displayed
3. **Analyze Angles**: Switch to the "Angle Analysis" tab to see arm angle calculations
4. **Export Data**: Use the "CSV Export" tab to copy or download keypoint data

## Architecture

- **Frontend**: React with modern hooks and functional components
- **Backend**: Flask with YOLOv8 pose estimation model
- **API**: RESTful JSON API for image processing
- **Calculations**: Client-side pose analysis (angles, form, metrics)

## API Endpoints

- `POST /api/extract_keypoints`: Upload image and get keypoints + annotated image

## File Structure

```
frontend/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   ├── ImageUpload.js        # Image upload component
│   │   └── KeypointAnalysis.js   # Analysis and visualization
│   ├── utils/
│   │   └── poseCalculations.js   # Pose analysis utilities
│   ├── App.js                    # Main application
│   ├── App.css                   # Application styles
│   ├── index.js                  # React entry point
│   └── index.css                 # Global styles
└── package.json
```

## Technologies

- **React 18**: Modern React with hooks
- **Axios**: HTTP client for API calls
- **React Dropzone**: Drag & drop file upload
- **Lucide React**: Beautiful icons
- **CSS Grid/Flexbox**: Modern responsive layouts

## Future Enhancements

- Real-time video analysis
- Multiple workout type analysis
- Rep counting algorithms
- Form scoring and feedback
- Progress tracking
- Additional pose analysis features
