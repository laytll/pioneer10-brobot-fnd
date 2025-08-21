# WebSocket Pose Detection API - Frontend Developer Guide

## 🚀 What changed (simplified server)

- No server-side reformatting of pose data. The server now passes through the SDK’s meta as-is (made JSON-safe only).
- HTTP endpoints trimmed to metadata/status only.
- WebSocket is the real‑time transport for video and meta.

### Server behavior
- Rate limiting: ~15 FPS video, ~20 FPS meta.
- Memory hygiene: periodic client cleanup; latest-only emission pattern.
- Video frames: JPEG base64, horizontally mirrored for “selfie” view.

---

## WebSocket Events

### subscribe_poses
Subscribe to real-time raw meta (20 FPS max)
```javascript
socket.emit('subscribe_poses');
```

### subscribe_video
Subscribe to video stream (15 FPS max)
```javascript
socket.emit('subscribe_video');
```

### subscribe_combined
Subscribe to both meta and video (15 FPS max)
```javascript
socket.emit('subscribe_combined');
```

### pose_update
Real-time raw meta with timestamps (no server reformatting)
```javascript
socket.on('pose_update', (data) => {
  const latency = Date.now() - (data.timestamp * 1000);
  const tasks = Object.keys(data.meta || {});
  console.log('Latency:', latency, 'ms');
  console.log('Tasks in meta:', tasks);

  // Example: derive people count from keypoints length for the first task
  const t = tasks[0];
  let people = 0;
  if (t && Array.isArray(data.meta[t].keypoints)) {
    people = data.meta[t].keypoints.length;
  }
  console.log('People:', people);
});
```

### video_update
Base64 JPEG frames with timestamps
```javascript
socket.on('video_update', (data) => {
  const latency = Date.now() - (data.timestamp * 1000);
  if (latency > 800) return; // simple frame drop policy
  videoElement.src = 'data:image/jpeg;base64,' + data.frame;
});
```

### combined_update
Meta and frame in a single event
```javascript
socket.on('combined_update', (data) => {
  videoElement.src = 'data:image/jpeg;base64,' + data.frame;
  // data.meta is identical to pose_update.meta
});
```

---

## HTTP Endpoints

- GET /api/status — API status and subscriber counts
- GET /api/meta — Latest raw meta (JSON-safe)

Example
```bash
curl http://SERVER_IP:5000/api/meta
```
Response
```json
{
  "timestamp": 1724245200.12,
  "meta": {
    "yolov8spose-yolov8n": {
      "keypoints": [[...]],
      "boxes": [[...]],
      "scores": [...]
    }
  }
}
```

---

## Data Format (raw meta passthrough)

The server forwards the SDK’s meta with no semantic changes. Arrays are converted to lists for JSON.

### pose_update (raw meta)
```json
{
  "timestamp": 1724245200.12,
  "meta": {
    "yolov8spose-yolov8n": {
      "keypoints": [
        [
          [1067.0, 630.0, 0.99],
          [1093.0, 529.0, 0.94],
          [1041.0, 531.0, 0.96]
          // ... up to 17 entries per person (COCO order, typically)
        ]
        // ... one array per detected person
      ],
      "boxes": [
        [x1, y1, x2, y2]
        // ... one per detected person
      ],
      "scores": [
        0.934
        // ... one per detected person
      ]
    }
  }
}
```

Notes on default structure (typical YOLOv8 Pose):
- keypoints shape: [N, 17, 3] => N persons, 17 COCO points, per‑point [x, y, conf]
- boxes shape: [N, 4] => [x1, y1, x2, y2]
- scores shape: [N] => per-person confidence
- Task name key (e.g., "yolov8spose-yolov8n") may vary with the configured network.

### video_update (base64 JPEG)
```json
{
  "timestamp": 1724245200.12,
  "frame": "/9j/4AAQSkZJRgABAQAAAQ...",
  "format": "jpeg_base64"
}
```

### combined_update (meta + frame)
```json
{
  "timestamp": 1724245200.12,
  "meta": { /* same structure as pose_update.meta */ },
  "frame": "/9j/4AAQSkZJRgABAQAAAQ...",
  "format": "jpeg_base64"
}
```

---

## Client performance tips

- Implement frame dropping based on latency to avoid memory buildup.
- Prefer drawing frames on a <canvas> or use ImageBitmap for better GC behavior.
- Avoid storing prior base64 strings; reuse elements.
- Consider switching to binary frames (Blob/ObjectURL) for heavy usage.

Example drop policy
```javascript
let dropped = 0;
socket.on('video_update', (data) => {
  const latency = Date.now() - (data.timestamp * 1000);
  if (latency > 800) { dropped++; return; }
  videoElement.src = 'data:image/jpeg;base64,' + data.frame;
});
```

---

## Simple Working Example
```html
<!DOCTYPE html>
<html>
<head>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/socket.io/4.0.1/socket.io.js"></script>
</head>
<body>
  <img id="video" style="max-width: 640px;" />
  <pre id="meta" style="max-width: 640px; white-space: pre-wrap;"></pre>

  <script>
    const socket = io('http://192.168.0.156:5000');

    socket.on('connect', () => {
      socket.emit('subscribe_video');
      socket.emit('subscribe_poses');
    });

    socket.on('video_update', (data) => {
      document.getElementById('video').src = 'data:image/jpeg;base64,' + data.frame;
    });

    socket.on('pose_update', (data) => {
      const tasks = Object.keys(data.meta || {});
      const first = tasks[0];
      let people = 0;
      if (first && Array.isArray(data.meta[first].keypoints)) {
        people = data.meta[first].keypoints.length;
      }
      document.getElementById('meta').textContent = JSON.stringify({
        timestamp: data.timestamp,
        tasks,
        people
      }, null, 2);
    });
  </script>
</body>
</html>
```

---

## Performance expectations
- Latency: 25–100 ms typical
- FPS: ~15 video, ~20 meta (server-limited)
- Image: Mirrored, low JPEG quality for small frames