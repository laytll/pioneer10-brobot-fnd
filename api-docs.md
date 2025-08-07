# Pose Detection API Documentation

## Overview
Real-time human pose detection API built with Axelera Voyager SDK and YOLOv8. Provides keypoint extraction and video streaming capabilities via REST endpoints.

**Base URL**: `http://192.168.0.156:5000`  
**Model**: `yolov8spose-yolov8n` (17 COCO keypoints)  
**Camera Source**: USB camera (`usb:20`)

---

## API Endpoints

### 1. Health & Status

#### `GET /api/status`
Get API server status and detection summary.

**Response:**
```json
{
  "status": "running",
  "people_detected": 1,
  "last_update": 1659012345.67,
  "model": "yolov8spose-yolov8n"
}
```

---

### 2. Keypoint Data

#### `GET /api/keypoints`
Get complete keypoint data for all detected people.

**Response:**
```json
{
  "timestamp": 1659012345.67,
  "people_detected": 1,
  "poses": [
    {
      "person_id": 0,
      "confidence": 0.934,
      "bbox": [635.0, 529.0, 1271.0, 1079.0],
      "keypoints": {
        "nose": {
          "x": 1067.0,
          "y": 630.0,
          "confidence": 0.990,
          "visible": true
        },
        "left_eye": {
          "x": 1093.0,
          "y": 529.0,
          "confidence": 0.942,
          "visible": true
        },
        "right_eye": {
          "x": 966.0,
          "y": 554.0,
          "confidence": 0.995,
          "visible": true
        }
        // ... additional keypoints
      }
    }
  ]
}
```

#### `GET /api/keypoints/simple`
Get simplified keypoint data (only x,y coordinates for visible keypoints).

**Response:**
```json
{
  "timestamp": 1659012345.67,
  "people_detected": 1,
  "poses": [
    {
      "person_id": 0,
      "confidence": 0.934,
      "keypoints": {
        "nose": {"x": 1067.0, "y": 630.0},
        "left_eye": {"x": 1093.0, "y": 529.0},
        "right_eye": {"x": 966.0, "y": 554.0}
        // only visible keypoints included
      }
    }
  ]
}
```

#### `GET /api/keypoints/person/<person_id>`
Get keypoints for a specific person by ID.

**Parameters:**
- `person_id` (int): Person identifier (0-based index)

**Response:** Same format as single pose from `/api/keypoints`

**Error Response (404):**
```json
{
  "error": "Person 1 not found"
}
```

---

### 3. Video Streaming

#### `GET /api/video/frame`
Get current video frame as base64-encoded JPEG.

**Response:**
```json
{
  "timestamp": 1659012345.67,
  "frame": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD...", // base64 JPEG data
  "format": "jpeg_base64"
}
```

**Error Response (404):**
```json
{
  "error": "No frame available"
}
```

#### `GET /api/video/stream`
MJPEG video stream for continuous playback.

**Response:** `multipart/x-mixed-replace` stream
- **Content-Type**: `multipart/x-mixed-replace; boundary=frame`
- **Frame Rate**: ~30 FPS
- **Format**: Motion JPEG

**Usage Example:**
```html
<img src="http://192.168.0.156:5000/api/video/stream" />
```

#### `GET /api/video/combined`
Get both keypoints and video frame in a single request.

**Response:**
```json
{
  "timestamp": 1659012345.67,
  "people_detected": 1,
  "poses": [/* keypoint data */],
  "frame": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD...", // base64 JPEG
  "frame_format": "jpeg_base64"
}
```

---

## Data Formats

### COCO Keypoints (17 points)
```
0: nose           9: left_wrist      
1: left_eye       10: right_wrist    
2: right_eye      11: left_hip       
3: left_ear       12: right_hip      
4: right_ear      13: left_knee      
5: left_shoulder  14: right_knee     
6: right_shoulder 15: left_ankle     
7: left_elbow     16: right_ankle    
8: right_elbow    
```

### Keypoint Structure
```json
{
  "x": 1067.0,           // X coordinate in pixels
  "y": 630.0,            // Y coordinate in pixels  
  "confidence": 0.990,   // Detection confidence (0-1)
  "visible": true        // Whether keypoint is visible (confidence > 0.3)
}
```

### Bounding Box Format
```json
[x1, y1, x2, y2]  // [left, top, right, bottom] in pixels
```

---

## Client Examples

### Python (requests)
```python
import requests
import base64
from PIL import Image
from io import BytesIO

# Get keypoints
response = requests.get('http://192.168.0.156:5000/api/keypoints/simple')
data = response.json()
print(f"Detected {data['people_detected']} people")

# Get video frame
response = requests.get('http://192.168.0.156:5000/api/video/frame')
frame_data = response.json()
image_data = base64.b64decode(frame_data['frame'])
image = Image.open(BytesIO(image_data))
image.show()

# Get combined data
response = requests.get('http://192.168.0.156:5000/api/video/combined')
combined = response.json()
```

### Python (OpenCV MJPEG stream)
```python
import cv2

cap = cv2.VideoCapture('http://192.168.0.156:5000/api/video/stream')
while True:
    ret, frame = cap.read()
    if ret:
        cv2.imshow('Pose Detection', frame)
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break
cap.release()
```

### JavaScript (fetch)
```javascript
// Get keypoints
fetch('http://192.168.0.156:5000/api/keypoints/simple')
  .then(response => response.json())
  .then(data => {
    console.log(`Detected ${data.people_detected} people`);
    data.poses.forEach(pose => {
      console.log(`Person ${pose.person_id}:`, pose.keypoints);
    });
  });

// Display video frame
fetch('http://192.168.0.156:5000/api/video/frame')
  .then(response => response.json())
  .then(data => {
    const img = document.getElementById('video-feed');
    img.src = 'data:image/jpeg;base64,' + data.frame;
  });
```

### cURL
```bash
# Get status
curl http://192.168.0.156:5000/api/status

# Get keypoints
curl http://192.168.0.156:5000/api/keypoints/simple

# Save video frame
curl http://192.168.0.156:5000/api/video/frame | jq -r '.frame' | base64 -d > frame.jpg
```

---

## Technical Details

### Server Configuration
- **Host**: `0.0.0.0` (all interfaces)
- **Port**: `5000`
- **CORS**: Enabled for all origins
- **Threading**: Multi-threaded Flask server

### Performance
- **Video Processing**: Real-time at camera frame rate
- **API Response Time**: < 50ms for keypoint data
- **Frame Encoding**: JPEG quality 85%
- **Base64 Frame Size**: ~30-100KB (varies with scene complexity)

### Error Handling
- **500 errors**: Server-side processing errors (logged to console)
- **404 errors**: Resource not found (no frame available, person not found)
- **Network errors**: Standard HTTP error codes

### Dependencies
```
axelera-voyager-sdk
flask
flask-cors
numpy
opencv-python
pillow
threading
base64
```

---

## Development Notes

### Adding New Endpoints
The Flask app uses global variables for real-time data:
- `current_poses`: List of current pose detections
- `current_frame_jpeg`: Latest frame as base64 JPEG
- `last_update_time`: Timestamp of last update

### Modifying Keypoint Processing
The `extract_keypoint_data()` function handles keypoint extraction. The format expects 17 keypoints with `[x, y, confidence]` arrays.

### Video Format Options
- **Base64 JPEG**: Good for single frames, web-friendly
- **MJPEG Stream**: Best for continuous video playback
- **Raw numpy**: Available via `frame_result.image.asarray()` (not exposed in API)

### Confidence Thresholds
- **Keypoint visibility**: confidence > 0.3
- **Person detection**: Handled by YOLO model
- **Adjustable** in `extract_keypoint_data()` function

---

## Use Cases

1. **Real-time pose analysis**: Exercise form, gesture recognition
2. **Video annotation**: Overlaying keypoints on video streams  
3. **Data collection**: Logging pose data for analysis
4. **Web applications**: Integrating pose detection into web interfaces
5. **Computer vision pipelines**: Feeding pose data to downstream applications
