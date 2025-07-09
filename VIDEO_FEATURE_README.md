# Live Video Pose Analysis Feature

## Overview

The application now includes a live video analysis feature that allows real-time pose estimation using your device's camera. Users can switch between still image analysis and live video analysis using the navigation tabs.

## Features

### 🎥 Live Video Analysis
- **Real-time camera feed**: Access your device's camera for live pose analysis
- **Adjustable frame rate**: Control analysis frequency (0.5-5 FPS) to balance performance and responsiveness
- **Live feedback**: Get instant pose analysis and form assessment
- **Exercise selection**: All exercise types (shoulder press, bicep curl, overhead press, lateral raise) work with live video

### 📁 Image Analysis (Existing)
- Upload still images for detailed pose analysis
- Drag-and-drop interface
- CSV export of keypoint data
- High-resolution analysis

## Usage Instructions

### Starting Live Video Analysis

1. **Navigate to Video Tab**: Click the "🎥 Live Video" tab in the navigation
2. **Start Camera**: Click "📹 Start Camera" to access your device's camera
   - Browser will request camera permissions
   - Grant permission to proceed
3. **Start Analysis**: Click "▶️ Start Analysis" to begin real-time pose analysis
4. **Adjust Frame Rate**: Use the slider to control how often frames are analyzed
   - Lower rates (0.5-1 FPS): Better performance, less CPU usage
   - Higher rates (2-5 FPS): More responsive, higher CPU usage

### Controls

- **📹 Start Camera**: Begin camera stream
- **▶️ Start Analysis** / **⏹️ Stop Analysis**: Toggle pose analysis
- **🛑 Stop Camera**: End camera stream and return to initial state
- **Frame Rate Slider**: Adjust analysis frequency (0.5-5 FPS)

### Performance Tips

1. **Frame Rate**: Start with 1-2 FPS for optimal performance
2. **Lighting**: Ensure good lighting for better pose detection
3. **Camera Position**: Position camera to capture full upper body
4. **Browser**: Use Chrome or Firefox for best WebRTC support

## Technical Details

### Browser Requirements
- Modern browser with WebRTC support (Chrome, Firefox, Safari, Edge)
- Camera access permissions
- HTTPS required for camera access in production

### How It Works
1. Browser captures video frames from camera using WebRTC
2. Frames are captured to canvas at specified intervals
3. Canvas frames are sent to Flask backend for pose analysis
4. Backend processes frames using YOLOv8 pose model
5. Keypoint data is returned and displayed in real-time

### API Integration
The video feature uses the same `/api/extract-keypoints` endpoint as image analysis:
- Accepts video frames as JPEG blobs
- Returns identical keypoint data format
- Same pose analysis and scoring logic

## Troubleshooting

### Camera Access Issues
- **Permission Denied**: Check browser permissions for camera access
- **Camera Not Found**: Ensure camera is connected and not used by other apps
- **HTTPS Required**: Camera access requires HTTPS in production

### Performance Issues
- **Slow Analysis**: Reduce frame rate or check CPU usage
- **High CPU Usage**: Lower frame rate or use fewer concurrent processes
- **Network Issues**: Ensure stable connection to backend

### Browser-Specific Issues
- **Safari**: May require user interaction before camera access
- **Mobile Browsers**: Performance may vary, prefer desktop for best experience
- **Older Browsers**: Consider using latest browser versions

## Development Notes

### Components Added
- `Navigation.js`: Tab-based navigation between image and video modes
- `VideoAnalysis.js`: Complete video analysis interface with camera controls
- Enhanced `App.js`: Manages state between image and video modes

### Key Technologies
- **WebRTC**: Browser camera access
- **Canvas API**: Frame capture from video stream
- **Fetch API**: Sending frames to backend
- **React Hooks**: State management and lifecycle handling

## Future Enhancements

- **Recording**: Save video sessions with pose analysis overlay
- **Multiple Cameras**: Support for different camera sources
- **Performance Metrics**: Display FPS and analysis timing
- **Pose Tracking**: Track pose changes over time
- **Exercise Counting**: Automatic rep counting for exercises
