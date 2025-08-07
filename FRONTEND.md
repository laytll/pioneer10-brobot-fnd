#!/usr/bin/env python
from axelera.app import config, display
from axelera.app.stream import create_inference_stream
import numpy as np
import cv2
from io import BytesIO
import base64
from PIL import Image
from flask import Flask, jsonify, request
from flask_socketio import SocketIO, emit
from flask_cors import CORS
import threading
import time

stream = create_inference_stream(
        network="yolov8spose-yolov8n",
    sources=[
        "usb:20",
    ],
)

def frame_to_jpeg_base64(frame_result, quality=60):
    """Convert frame result to base64-encoded JPEG string with optimized settings"""
    try:
        # Get the frame as numpy array
        frame = frame_result.image.asarray()
        
        # Debug: Check frame properties
        if frame is None:
            print("❌ Frame is None")
            return None
        
        if len(frame.shape) != 3:
            print(f"❌ Unexpected frame shape: {frame.shape}")
            return None
            
        # Resize frame for faster encoding (optional - reduces quality but much faster)
        height, width = frame.shape[:2]
        # Skip resizing for better latency - comment out the resize block
        # if width > 640:  # Resize if larger than 640px wide
        #     scale = 640.0 / width
        #     new_width = 640
        #     new_height = int(height * scale)
        #     frame = cv2.resize(frame, (new_width, new_height), interpolation=cv2.INTER_LINEAR)
        
        # mirror the frame to match how arms actually move
        frame = cv2.flip(frame, 1)  # 1 = horizontal flip, 0 = vertical flip
        # flip colours
        frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        # Encode as JPEG with lower quality for speed

        encode_param = [int(cv2.IMWRITE_JPEG_QUALITY), quality]  # quality% (faster)
        success, buffer = cv2.imencode('.jpg', frame, encode_param)
        
        if success:
            # Convert to base64
            jpg_as_text = base64.b64encode(buffer).decode('utf-8')
            return jpg_as_text
        else:
            print("❌ JPEG encoding failed")
            return None
    except Exception as e:
        print(f"❌ Exception in frame_to_jpeg_base64: {e}")
        return None

# COCO keypoint names for reference
COCO_KEYPOINTS = [
    'nose',           # 0
    'left_eye',       # 1
    'right_eye',      # 2
    'left_ear',       # 3
    'right_ear',      # 4
    'left_shoulder',  # 5
    'right_shoulder', # 6
    'left_elbow',     # 7
    'right_elbow',    # 8
    'left_wrist',     # 9
    'right_wrist',    # 10
    'left_hip',       # 11
    'right_hip',      # 12
    'left_knee',      # 13
    'right_knee',     # 14
    'left_ankle',     # 15
    'right_ankle'     # 16
]

# Global variables for API
current_poses = []
last_update_time = 0
current_frame = None
current_frame_jpeg = None

# Flask API setup
app = Flask(__name__)
CORS(app)
socketio = SocketIO(app, cors_allowed_origins='*')

# globals for the socket
connected_clients = set()
subscribed_poses = set()
subscribed_video = set() 
subscribed_combined = set()

@app.route('/api/keypoints', methods=['GET'])
def get_keypoints():
    """Get current pose keypoints"""
    return jsonify({
        'timestamp': last_update_time,
        'people_detected': len(current_poses),
        'poses': current_poses
    })

@app.route('/api/keypoints/simple', methods=['GET'])
def get_keypoints_simple():
    """Get simplified keypoint data - just coordinates"""
    simple_poses = []
    for pose in current_poses:
        simple_pose = {
            'person_id': pose['person_id'],
            'confidence': pose.get('confidence', 0),
            'keypoints': {name: {'x': kp['x'], 'y': kp['y']} 
                         for name, kp in pose['keypoints'].items() if kp['visible']}
        }
        simple_poses.append(simple_pose)
    
    return jsonify({
        'timestamp': last_update_time,
        'people_detected': len(simple_poses),
        'poses': simple_poses
    })

@app.route('/api/keypoints/person/<int:person_id>', methods=['GET'])
def get_person_keypoints(person_id):
    """Get keypoints for a specific person"""
    for pose in current_poses:
        if pose['person_id'] == person_id:
            return jsonify(pose)
    
    return jsonify({'error': f'Person {person_id} not found'}), 404

@app.route('/api/status', methods=['GET'])
def get_status():
    """Get API status"""
    return jsonify({
        'status': 'running',
        'people_detected': len(current_poses),
        'last_update': last_update_time,
        'model': 'yolov8spose-yolov8n',
        'websocket_clients': {
            'total': len(connected_clients),
            'pose_subscribers': len(subscribed_poses),
            'video_subscribers': len(subscribed_video),
            'combined_subscribers': len(subscribed_combined)
        }
    })

@app.route('/api/video/frame', methods=['GET'])
def get_video_frame():
    """Get current video frame as base64-encoded JPEG"""
    global current_frame_jpeg
    
    if current_frame_jpeg is None:
        return jsonify({'error': 'No frame available'}), 404
    
    return jsonify({
        'timestamp': last_update_time,
        'frame': current_frame_jpeg,
        'format': 'jpeg_base64'
    })

@app.route('/api/video/stream')
def video_stream():
    """MJPEG video stream endpoint"""
    def generate_frames():
        while True:
            if current_frame_jpeg is not None:
                # Create MJPEG frame
                frame_data = base64.b64decode(current_frame_jpeg)
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + frame_data + b'\r\n')
            else:
                # Send empty frame if no data available
                yield (b'--frame\r\n'
                       b'Content-Type: text/plain\r\n\r\n' + b'No frame available' + b'\r\n')
            
            time.sleep(0.033)  # ~30 FPS
    
    from flask import Response
    return Response(generate_frames(),
                   mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route('/api/video/combined', methods=['GET'])
def get_combined_data():
    """Get both keypoints and video frame in one request"""
    return jsonify({
        'timestamp': last_update_time,
        'people_detected': len(current_poses),
        'poses': current_poses,
        'frame': current_frame_jpeg,
        'frame_format': 'jpeg_base64'
    })

# WebSocket event handlers
@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    connected_clients.add(request.sid)
    emit('status', {'message': 'Connected to pose detection server'})
    print(f"Client {request.sid} connected. Total clients: {len(connected_clients)}")

@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    connected_clients.discard(request.sid)
    subscribed_poses.discard(request.sid)
    subscribed_video.discard(request.sid)
    subscribed_combined.discard(request.sid)
    print(f"Client {request.sid} disconnected. Total clients: {len(connected_clients)}")

@socketio.on('subscribe_poses')
def handle_subscribe_poses():
    """Handle pose data subscription"""
    subscribed_poses.add(request.sid)
    print(f"Client {request.sid} subscribed to pose updates")
    
    # Send current pose data immediately
    emit('pose_data', {
        'timestamp': last_update_time,
        'people_detected': len(current_poses),
        'poses': current_poses
    })

@socketio.on('subscribe_video')
def handle_subscribe_video():
    """Handle video frame subscription"""
    subscribed_video.add(request.sid)
    print(f"Client {request.sid} subscribed to video updates")
    
    # Send current frame immediately
    if current_frame_jpeg:
        emit('video_frame', {
            'timestamp': last_update_time,
            'frame': current_frame_jpeg,
            'format': 'jpeg_base64'
        })

@socketio.on('subscribe_combined')
def handle_subscribe_combined():
    """Handle combined data subscription"""
    subscribed_combined.add(request.sid)
    print(f"Client {request.sid} subscribed to combined updates")
    
    # Send current combined data immediately
    emit('combined_data', {
        'timestamp': last_update_time,
        'people_detected': len(current_poses),
        'poses': current_poses,
        'frame': current_frame_jpeg,
        'frame_format': 'jpeg_base64'
    })


def start_api_server():
    """Start the SocketIO API server in a separate thread"""
    # app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
    socketio.run(app, host='0.0.0.0', port=5000, debug=False)



def extract_keypoint_data(frame_result):
    poses = []

    # Access the metadata from frame_result
    if hasattr(frame_result, 'meta') and frame_result.meta:
        for task_name, task_meta in frame_result.meta.items():
            # Check for keypoints in the metadata
            if hasattr(task_meta, 'keypoints') and task_meta.keypoints is not None:
                keypoints = task_meta.keypoints
                
                # Also get bounding boxes and scores if available
                boxes = getattr(task_meta, 'boxes', None)
                scores = getattr(task_meta, 'scores', None)
                
                # Process each detected person
                for i, person_keypoints in enumerate(keypoints):
                    person_data = {
                        'person_id': i,
                        'keypoints': {}
                    }
                    
                    # Add bounding box and score if available - CONVERT TO NATIVE PYTHON TYPES
                    if boxes is not None and i < len(boxes):
                        # Convert numpy array to Python list
                        bbox = boxes[i]
                        if hasattr(bbox, 'tolist'):
                            person_data['bbox'] = bbox.tolist()
                        else:
                            person_data['bbox'] = [float(x) for x in bbox]
                    
                    if scores is not None and i < len(scores):
                        # Convert numpy scalar to Python float
                        score = scores[i]
                        person_data['confidence'] = float(score)
                    
                    # Handle different keypoint formats
                    if len(person_keypoints) == 17:
                        # Format: 17 keypoints with [x, y, confidence] arrays
                        for j, keypoint_name in enumerate(COCO_KEYPOINTS):
                            if j < len(person_keypoints):
                                try:
                                    raw_value = person_keypoints[j]
                                    arr = np.asarray(raw_value)
                                    
                                    if arr.size == 3:
                                        # Standard format: [x, y, confidence]
                                        person_data['keypoints'][keypoint_name] = {
                                            'x': float(arr[0]),
                                            'y': float(arr[1]),
                                            'confidence': float(arr[2]),
                                            'visible': float(arr[2]) > 0.3
                                        }
                                    else:
                                        # Fallback for unexpected formats
                                        person_data['keypoints'][keypoint_name] = {
                                            'x': 0.0,
                                            'y': 0.0,
                                            'confidence': 0.0,
                                            'visible': False
                                        }
                                        
                                except Exception as e:
                                    # Silent error handling - set default values
                                    person_data['keypoints'][keypoint_name] = {
                                        'x': 0.0, 'y': 0.0, 'confidence': 0.0, 'visible': False
                                    }
                    
                    elif len(person_keypoints) == 34:
                        # Format: 17 keypoints * 2 values each (x, y only)
                        for j, keypoint_name in enumerate(COCO_KEYPOINTS):
                            try:
                                # Handle numpy arrays safely
                                raw_x = person_keypoints[j * 2]
                                raw_y = person_keypoints[j * 2 + 1]
                                
                                x = float(np.asarray(raw_x).item())
                                y = float(np.asarray(raw_y).item())
                                
                                person_data['keypoints'][keypoint_name] = {
                                    'x': x,
                                    'y': y,
                                    'confidence': 1.0,  # Assume visible if coordinates provided
                                    'visible': x > 0 or y > 0  # Visible if not (0,0)
                                }
                            except Exception as e:
                                person_data['keypoints'][keypoint_name] = {
                                    'x': 0.0, 'y': 0.0, 'confidence': 0.0, 'visible': False
                                }
                    
                    elif len(person_keypoints) >= 51:
                        # Format: 17 keypoints * 3 values each (x, y, confidence)
                        for j, keypoint_name in enumerate(COCO_KEYPOINTS):
                            try:
                                # Handle numpy arrays safely
                                raw_x = person_keypoints[j * 3]
                                raw_y = person_keypoints[j * 3 + 1]
                                raw_conf = person_keypoints[j * 3 + 2]
                                
                                x = float(np.asarray(raw_x).item())
                                y = float(np.asarray(raw_y).item())
                                conf = float(np.asarray(raw_conf).item())
                                
                                person_data['keypoints'][keypoint_name] = {
                                    'x': x,
                                    'y': y,
                                    'confidence': conf,
                                    'visible': conf > 0.3
                                }
                            except Exception as e:
                                person_data['keypoints'][keypoint_name] = {
                                    'x': 0.0, 'y': 0.0, 'confidence': 0.0, 'visible': False
                                }
                    
                    else:
                        # Unknown keypoint format - try to extract what we can
                        for j, keypoint_name in enumerate(COCO_KEYPOINTS[:min(len(person_keypoints), 17)]):
                            try:
                                raw_value = person_keypoints[j]
                                value = float(np.asarray(raw_value).item())
                                person_data['keypoints'][keypoint_name] = {
                                    'x': 0.0,
                                    'y': 0.0,
                                    'confidence': value,
                                    'visible': value > 0.1
                                }
                            except Exception as e:
                                person_data['keypoints'][keypoint_name] = {
                                    'x': 0.0, 'y': 0.0, 'confidence': 0.0, 'visible': False
                                }
                    
                    poses.append(person_data)
    
    return poses

def pose_processing_worker(window, stream):
    """Worker function to process poses and update global data with GUI display"""
    global current_poses, last_update_time, current_frame, current_frame_jpeg
    
    window.options(0, title="Pose Detection API - Video Feed")
    
    for frame_result in stream:
        # Show the video frame with pose annotations
        window.show(frame_result.image, frame_result.meta, frame_result.stream_id)
        
        # Convert frame to JPEG for API
        current_frame = frame_result.image.asarray()
        current_frame_jpeg = frame_to_jpeg_base64(frame_result)
        
        # Extract keypoints from the current frame
        poses = extract_keypoint_data(frame_result)
        
        # Update global data
        current_poses = poses
        last_update_time = time.time()

def cleanup_disconnected_clients():
    """Clean up disconnected clients from subscriber sets"""
    global subscribed_poses, subscribed_video, subscribed_combined, connected_clients
    
    # Remove any clients that are no longer connected
    subscribed_poses &= connected_clients
    subscribed_video &= connected_clients  
    subscribed_combined &= connected_clients

def headless_processing_worker(stream):
    """Optimized processing with buffer management and rate limiting"""
    global current_poses, last_update_time, current_frame, current_frame_jpeg
    
    print("Starting OPTIMIZED WebSocket processing with buffer management...")
    frame_count = 0
    last_video_send = 0
    last_pose_send = 0
    
    for frame_result in stream:
        frame_count += 1
        current_time = time.time()
        
        # Extract keypoints
        poses = extract_keypoint_data(frame_result)
        current_poses = poses
        last_update_time = current_time
        
        # Rate-limited pose updates (20 FPS instead of 30 FPS for stability)
        if subscribed_poses and (current_time - last_pose_send) > 0.05:  # 50ms = 20 FPS
            socketio.emit('pose_update', {
                'timestamp': last_update_time,
                'people_detected': len(current_poses),
                'poses': current_poses
            })
            last_pose_send = current_time
        
        # Rate-limited video updates (15 FPS instead of 30 FPS for stability)
        if subscribed_video and (current_time - last_video_send) > 0.067:  # 67ms = 15 FPS
            # Lower quality for faster encoding and smaller data
            current_frame_jpeg = frame_to_jpeg_base64(frame_result, quality=15)
            
            if current_frame_jpeg:
                # Only send to active clients (prevent buffer buildup)
                if len(subscribed_video) > 0:
                    socketio.emit('video_update', {
                        'timestamp': last_update_time,
                        'frame': current_frame_jpeg,
                        'format': 'jpeg_base64'
                    })
            else:
                if frame_count % 60 == 0:
                    print(f"❌ Failed to encode frame {frame_count} to JPEG")
            last_video_send = current_time
        
        # Combined updates with same rate limiting
        if subscribed_combined and (current_time - last_video_send) > 0.067:
            if not current_frame_jpeg:  # Only encode if not already encoded
                current_frame_jpeg = frame_to_jpeg_base64(frame_result, quality=15)
            
            if current_frame_jpeg:
                socketio.emit('combined_update', {
                    'timestamp': last_update_time,
                    'people_detected': len(current_poses),
                    'poses': current_poses,
                    'frame': current_frame_jpeg,
                    'format': 'jpeg_base64'
                })
        
        # Debug and cleanup every 2 seconds
        if frame_count % 60 == 0:  # 60 frames at ~30fps = 2 seconds
            active_clients = len(connected_clients)
            jpeg_size = len(current_frame_jpeg) if current_frame_jpeg else 0
            print(f"📊 Frame {frame_count}: {len(current_poses)} people, {active_clients} clients, "
                  f"video_subs={len(subscribed_video)}, JPEG={jpeg_size//1024}KB")
            
            # Clean up disconnected clients every 2 seconds
            cleanup_disconnected_clients()
        
        # Send video updates EVERY frame (~30 FPS) - or skip frames for lower latency
        if subscribed_video and frame_count % 1 == 0:  # Send every frame (change to % 2 == 0 to skip every other frame)
            # Fast JPEG encoding with reduced quality for minimal latency
            current_frame_jpeg = frame_to_jpeg_base64(frame_result, quality=15)  # Lower quality = faster
            
            # Debug: Check if JPEG encoding worked
            if frame_count % 60 == 0:
                jpeg_size = len(current_frame_jpeg) if current_frame_jpeg else 0
                print(f"📹 Video Debug - Frame {frame_count}: JPEG size = {jpeg_size//1024}KB, subscribers = {len(subscribed_video)}")
            
            if current_frame_jpeg:
                socketio.emit('video_update', {
                    'timestamp': last_update_time,
                    'frame': current_frame_jpeg,
                    'format': 'jpeg_base64'
                })
            else:
                print(f"❌ Failed to encode frame {frame_count} to JPEG")
        
        # Send combined updates EVERY frame if subscribed
        if subscribed_combined:
            if not current_frame_jpeg:  # Only encode if not already encoded
                current_frame_jpeg = frame_to_jpeg_base64(frame_result, quality=50)
            
            socketio.emit('combined_update', {
                'timestamp': last_update_time,
                'people_detected': len(current_poses),
                'poses': current_poses,
                'frame': current_frame_jpeg,
                'format': 'jpeg_base64'
            })

def main():
    """Main function that starts both pose processing and API server"""
    global stream
    
    # Start the API server in a separate thread
    api_thread = threading.Thread(target=start_api_server, daemon=True)
    api_thread.start()
    print("API server started on http://0.0.0.0:5000")
    
    # Display available endpoints
    print("\nWebSocket-Only API - HTTP endpoints removed for performance")
    print("HTTP endpoints (basic only):")
    print("  GET /api/keypoints         - All keypoints data")
    print("  GET /api/keypoints/simple  - Simplified keypoints (just x,y coordinates)")
    print("  GET /api/keypoints/person/<id> - Keypoints for specific person")
    print("  GET /api/status            - API status")
    
    print("\nWebSocket Events (Real-time, low-latency):")
    print("  connect                    - Connect to WebSocket")
    print("  subscribe_poses            - Get real-time pose data (~30 FPS)")
    print("  subscribe_video            - Get real-time video frames (~30 FPS)")
    print("  subscribe_combined         - Get both poses and video (~30 FPS)")
    print("  pose_update                - Real-time pose updates (broadcasted)")
    print("  video_update               - Real-time video updates (broadcasted)")
    print("  combined_update            - Real-time combined updates (broadcasted)")
    
    print("\n🎯 Use the WebSocket HTML test file for best performance!")
    
    print("\nStarting video display window...")
    print("Close the window or press Ctrl+C to stop")
    
    try:
        # # Start the GUI application with video display
        # with display.App(visible=True) as app:
        #     # Create a window for video display
        #     wnd = app.create_window("Pose Detection API - Debug View", (1280, 720))
            
        #     # Start pose processing thread that also handles GUI display
        #     app.start_thread(pose_processing_worker, (wnd, stream), name='PoseProcessingThread')
            
        #     # Run the GUI (this blocks until window is closed)
        #     app.run()

            
        headless_processing_worker(stream)
            
    except KeyboardInterrupt:
        print("\nShutting down...")
    except Exception as e:
        print(f"Error: {e}")
    finally:
        stream.stop()
        print("Stream stopped")

if __name__ == "__main__":
    import time
    main()
