from flask import Flask, render_template, Response, jsonify, request
from flask_cors import CORS
import cv2
import numpy as np
import time
from ultralytics import YOLO
from yolov8_utils import run_on_image, get_keypoints, classify_pose, get_person_direction
import numbers

app = Flask(__name__)
CORS(app)
model = YOLO('models/yolov8x-pose.pt')
# model = YOLO('yolo11l-pose.pt')

latest_keypoints = []
latest_classification = {}
latest_direction = {}

def is_valid_keypoints(person):
    return (
        isinstance(person, (list, tuple, np.ndarray)) and
        len(person) > 5 and
        all(isinstance(x, (list, tuple, np.ndarray)) and len(x) >= 3 for x in person)
    )

def gen_frames():
    global latest_keypoints, latest_classification, latest_direction
    print("[DEBUG] gen_frames called")
    cap = cv2.VideoCapture(1)
    import time
    try:
        # Check if camera opened successfully
        if not cap.isOpened():
            print("[FATAL] Camera could not be opened.")
            # Yield a blank image with error text
            blank = np.zeros((480, 640, 3), dtype=np.uint8)
            cv2.putText(blank, 'Camera not available', (50, 240), cv2.FONT_HERSHEY_SIMPLEX, 1, (0,0,255), 2)
            _, buffer = cv2.imencode('.jpg', blank)
            frame = buffer.tobytes()
            while True:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + frame + b'\r\n')
                time.sleep(0.5)
            return
        frame_count = 0
        while True:
            success, frame = cap.read()
            if not success:
                print("[ERROR] Failed to read frame from camera. Retrying...")
                time.sleep(0.1)
                continue  # Try again instead of breaking
            # Process frame with YOLOv8 - run model once and reuse results
            try:
                # Run model once to get results
                model_results = model.predict(source=frame, conf=0.25, save=False, verbose=False)
                print(f"[DEBUG] gen_frames: Model returned {len(model_results) if model_results else 0} results")
                
                # Extract keypoints from results and select best person
                best_person = None
                best_conf = -1
                best_idx = -1
                all_people = []
                
                if model_results and len(model_results) > 0:
                    result = model_results[0]
                    if result.keypoints is not None and result.keypoints.data is not None:
                        keypoints_data = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
                        print(f"[DEBUG] gen_frames: Found {len(keypoints_data)} people in model results")
                        
                        # Get detection confidence scores (much more reliable than keypoint confidence sums)
                        detection_confidences = []
                        if result.boxes is not None and result.boxes.conf is not None:
                            detection_confidences = result.boxes.conf.cpu().numpy() if hasattr(result.boxes.conf, 'cpu') else result.boxes.conf
                            print(f"[DEBUG] gen_frames: Detection confidences: {detection_confidences}")
                        
                        for i, kps in enumerate(keypoints_data):
                            if kps is not None and len(kps) > 0:
                                # Convert to list format for consistency
                                person_kps = []
                                for j in range(len(kps)):
                                    x, y, c = kps[j]
                                    person_kps.append([float(x), float(y), float(c)])
                                all_people.append(person_kps)
                                
                                # Use model's detection confidence if available, otherwise fall back to keypoint sum
                                if i < len(detection_confidences):
                                    detection_conf = float(detection_confidences[i])
                                    print(f"[DEBUG] gen_frames: Person {i} detection confidence: {detection_conf}")
                                    if detection_conf > best_conf:
                                        best_conf = detection_conf
                                        best_person = person_kps
                                        best_idx = i
                                else:
                                    # Fallback to keypoint confidence sum if no detection confidence
                                    conf_sum = sum(kp[2] for kp in person_kps if len(kp) > 2)
                                    print(f"[DEBUG] gen_frames: Person {i} keypoint confidence sum: {conf_sum} (fallback)")
                                    if conf_sum > best_conf:
                                        best_conf = conf_sum
                                        best_person = person_kps
                                        best_idx = i
                
                latest_keypoints = [best_person] if best_person else []
                print(f"[DEBUG] gen_frames: Selected person {best_idx} with confidence {best_conf}")
                
                person_kps = best_person
                if person_kps:
                    latest_classification = classify_pose(person_kps)
                    latest_direction = get_person_direction(person_kps)
                else:
                    latest_classification = {}
                    latest_direction = {}
                
                # Use the same model results for annotation, but filter to show only best person
                if best_person is not None and best_idx >= 0:
                    # Create modified results showing only the best person
                    import torch
                    modified_result = model_results[0]
                    
                    # Filter keypoints to only the best person
                    best_keypoints_tensor = torch.tensor([keypoints_data[best_idx]], 
                                                       device=modified_result.keypoints.data.device if hasattr(modified_result.keypoints.data, 'device') else 'cpu')
                    modified_result.keypoints.data = best_keypoints_tensor
                    
                    # Filter boxes to match if available
                    if modified_result.boxes is not None and len(modified_result.boxes.data) > best_idx:
                        best_box = modified_result.boxes.data[best_idx:best_idx+1]
                        modified_result.boxes.data = best_box
                    
                    result_img = modified_result.plot()
                    print(f"[DEBUG] gen_frames: Annotated image with best person only")
                else:
                    result_img = frame  # No person found, use original frame
            except Exception as e:
                print(f"[ERROR] Error processing frame: {str(e)}")
                result_img = frame  # Use original frame on error
                latest_classification = {}
                latest_direction = {}
            ret, buffer = cv2.imencode('.jpg', result_img)
            frame = buffer.tobytes()
            try:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + frame + b'\r\n')
            except GeneratorExit:
                print("[DEBUG] Client disconnected, releasing camera.")
                break
            frame_count += 1
    finally:
        cap.release()
        print("[DEBUG] Camera released.")

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/video_feed')
def video_feed():
    return Response(
        gen_frames(),
        mimetype='multipart/x-mixed-replace; boundary=frame',
        headers={
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
        }
    )

@app.route('/keypoints_feed')
def keypoints_feed():
    global latest_keypoints
    keypoint_names = [
        'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
        'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
        'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
        'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
    ]
    # Validate keypoints data before sending it
    try:
        # Make a safe copy for serialization
        safe_keypoints = []
        
        if isinstance(latest_keypoints, list):
            for person in latest_keypoints:
                if isinstance(person, list):
                    person_points = []
                    for point in person:
                        if isinstance(point, list) and len(point) >= 3:
                            # Ensure all values are proper numbers
                            x = float(point[0]) if isinstance(point[0], (int, float)) else 0.0
                            y = float(point[1]) if isinstance(point[1], (int, float)) else 0.0
                            c = float(point[2]) if isinstance(point[2], (int, float)) else 0.0
                            person_points.append([x, y, c])
                        else:
                            person_points.append([0.0, 0.0, 0.0])
                    safe_keypoints.append(person_points)
                    
        return jsonify({'keypoints': safe_keypoints, 'keypoint_names': keypoint_names})
    except Exception as e:
        print(f"[ERROR] Error in keypoints_feed: {str(e)}")
        return jsonify({'keypoints': [], 'keypoint_names': keypoint_names})

@app.route('/classification_feed')
def classification_feed():
    global latest_classification
    return jsonify(latest_classification)

@app.route('/direction_feed')
def direction_feed():
    global latest_direction
    return jsonify(latest_direction)

@app.route('/extract_keypoints_page')
def extract_keypoints_page():
    return render_template('extract_keypoints.html')

@app.route('/extract_keypoints', methods=['POST'])
def extract_keypoints():
    print("[DEBUG] extract_keypoints endpoint called")
    if 'image' not in request.files:
        return jsonify({'error': 'No image uploaded'}), 400
    file = request.files['image']
    file_bytes = file.read()
    npimg = np.frombuffer(file_bytes, np.uint8)
    img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    
    # Run model once and reuse results for consistency
    model_results = model.predict(source=img, conf=0.25, save=False, verbose=False)
    print(f"[DEBUG] extract_keypoints: Model returned {len(model_results) if model_results else 0} results")
    
    best_person = None
    best_conf = -1
    best_idx = -1
    
    if model_results and len(model_results) > 0:
        result = model_results[0]
        if result.keypoints is not None and result.keypoints.data is not None:
            keypoints_data = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
            print(f"[DEBUG] extract_keypoints: Found {len(keypoints_data)} people in model results")
            
            # Get detection confidence scores (much more reliable than keypoint confidence sums)
            detection_confidences = []
            if result.boxes is not None and result.boxes.conf is not None:
                detection_confidences = result.boxes.conf.cpu().numpy() if hasattr(result.boxes.conf, 'cpu') else result.boxes.conf
                print(f"[DEBUG] extract_keypoints: Detection confidences: {detection_confidences}")
            
            for i, kps in enumerate(keypoints_data):
                if kps is not None and len(kps) > 0:
                    # Convert to list format for consistency
                    person_kps = []
                    for j in range(len(kps)):
                        x, y, c = kps[j]
                        person_kps.append([float(x), float(y), float(c)])
                    
                    # Use model's detection confidence if available, otherwise fall back to keypoint sum
                    if i < len(detection_confidences):
                        detection_conf = float(detection_confidences[i])
                        print(f"[DEBUG] extract_keypoints: Person {i} detection confidence: {detection_conf}")
                        if detection_conf > best_conf:
                            best_conf = detection_conf
                            best_person = person_kps
                            best_idx = i
                    else:
                        # Fallback to keypoint confidence sum if no detection confidence
                        conf_sum = sum(kp[2] for kp in person_kps if len(kp) > 2)
                        print(f"[DEBUG] extract_keypoints: Person {i} keypoint confidence sum: {conf_sum} (fallback)")
                        if conf_sum > best_conf:
                            best_conf = conf_sum
                            best_person = person_kps
                            best_idx = i
    
    keypoints_list = [best_person] if best_person else []
    print(f"[DEBUG] extract_keypoints: Returning data for {len(keypoints_list)} people (selected person {best_idx})")
    
    keypoint_names = [
        'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
        'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
        'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
        'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
    ]
    return jsonify({
        'success': True,
        'keypoints': keypoints_list, 
        'keypoint_names': keypoint_names
    })

@app.route('/extract_keypoints_image', methods=['POST'])
def extract_keypoints_image():
    print("[DEBUG] extract_keypoints_image endpoint called")
    if 'image' not in request.files:
        return '', 400
    file = request.files['image']
    file_bytes = file.read()
    npimg = np.frombuffer(file_bytes, np.uint8)
    img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    
    # Run model once and reuse results for consistency
    model_results = model.predict(source=img, conf=0.25, save=False, verbose=False)
    print(f"[DEBUG] extract_keypoints_image: Model returned {len(model_results) if model_results else 0} results")
    
    best_person = None
    best_conf = -1
    best_idx = -1
    
    if model_results and len(model_results) > 0:
        result = model_results[0]
        if result.keypoints is not None and result.keypoints.data is not None:
            keypoints_data = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
            print(f"[DEBUG] extract_keypoints_image: Found {len(keypoints_data)} people in model results")
            
            # Get detection confidence scores (much more reliable than keypoint confidence sums)
            detection_confidences = []
            if result.boxes is not None and result.boxes.conf is not None:
                detection_confidences = result.boxes.conf.cpu().numpy() if hasattr(result.boxes.conf, 'cpu') else result.boxes.conf
                print(f"[DEBUG] extract_keypoints_image: Detection confidences: {detection_confidences}")
            
            for i, kps in enumerate(keypoints_data):
                if kps is not None and len(kps) > 0:
                    # Convert to list format for consistency
                    person_kps = []
                    for j in range(len(kps)):
                        x, y, c = kps[j]
                        person_kps.append([float(x), float(y), float(c)])
                    
                    # Use model's detection confidence if available, otherwise fall back to keypoint sum
                    if i < len(detection_confidences):
                        detection_conf = float(detection_confidences[i])
                        print(f"[DEBUG] extract_keypoints_image: Person {i} detection confidence: {detection_conf}")
                        if detection_conf > best_conf:
                            best_conf = detection_conf
                            best_person = person_kps
                            best_idx = i
                    else:
                        # Fallback to keypoint confidence sum if no detection confidence
                        conf_sum = sum(kp[2] for kp in person_kps if len(kp) > 2)
                        print(f"[DEBUG] extract_keypoints_image: Person {i} keypoint confidence sum: {conf_sum} (fallback)")
                        if conf_sum > best_conf:
                            best_conf = conf_sum
                            best_person = person_kps
                            best_idx = i
    
    # Generate annotated image using the same detection results
    if best_person is not None and best_idx >= 0:
        print(f"[DEBUG] extract_keypoints_image: Selected person {best_idx} with confidence {best_conf}")
        # Create modified results showing only the best person
        import torch
        modified_result = model_results[0]
        
        # Filter keypoints to only the best person
        best_keypoints_tensor = torch.tensor([keypoints_data[best_idx]], 
                                           device=modified_result.keypoints.data.device if hasattr(modified_result.keypoints.data, 'device') else 'cpu')
        modified_result.keypoints.data = best_keypoints_tensor
        
        # Filter boxes to match if available
        if modified_result.boxes is not None and len(modified_result.boxes.data) > best_idx:
            best_box = modified_result.boxes.data[best_idx:best_idx+1]
            modified_result.boxes.data = best_box
        
        result_img = modified_result.plot()
        print(f"[DEBUG] extract_keypoints_image: Annotated image with best person only")
    else:
        print("[DEBUG] extract_keypoints_image: No person found")
        result_img = img
    
    _, img_encoded = cv2.imencode('.jpg', result_img)
    return app.response_class(img_encoded.tobytes(), mimetype='image/jpeg')

@app.route('/api/extract_keypoints', methods=['POST'])
def api_extract_keypoints():
    """API endpoint for React frontend - returns JSON with image and keypoints data"""
    print("[DEBUG] api_extract_keypoints endpoint called")
    
    if 'image' not in request.files:
        return jsonify({'success': False, 'error': 'No image provided'}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({'success': False, 'error': 'No file selected'}), 400
    
    try:
        # Read and decode image
        file_bytes = file.read()
        npimg = np.frombuffer(file_bytes, np.uint8)
        img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
        
        if img is None:
            return jsonify({'success': False, 'error': 'Invalid image file'}), 400
        
        # Run model once and reuse results for consistency
        model_results = model.predict(source=img, conf=0.25, save=False, verbose=False)
        print(f"[DEBUG] api_extract_keypoints: Model returned {len(model_results) if model_results else 0} results")
        
        best_person = None
        best_conf = -1
        best_idx = -1
        all_people = []
        
        if model_results and len(model_results) > 0:
            result = model_results[0]
            if result.keypoints is not None and result.keypoints.data is not None:
                keypoints_data = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
                print(f"[DEBUG] api_extract_keypoints: Found {len(keypoints_data)} people in model results")
                
                # Get detection confidence scores
                detection_confidences = []
                if result.boxes is not None and result.boxes.conf is not None:
                    detection_confidences = result.boxes.conf.cpu().numpy() if hasattr(result.boxes.conf, 'cpu') else result.boxes.conf
                    print(f"[DEBUG] api_extract_keypoints: Detection confidences: {detection_confidences}")
                
                for i, kps in enumerate(keypoints_data):
                    if kps is not None and len(kps) > 0:
                        # Convert to list format for consistency
                        person_kps = []
                        for j in range(len(kps)):
                            x, y, c = kps[j]
                            person_kps.append([float(x), float(y), float(c)])
                        all_people.append(person_kps)
                        
                        # Use model's detection confidence if available
                        if i < len(detection_confidences):
                            detection_conf = float(detection_confidences[i])
                            print(f"[DEBUG] api_extract_keypoints: Person {i} detection confidence: {detection_conf}")
                            if detection_conf > best_conf:
                                best_conf = detection_conf
                                best_person = person_kps
                                best_idx = i
                        else:
                            # Fallback to keypoint confidence sum
                            conf_sum = sum(kp[2] for kp in person_kps if len(kp) > 2)
                            print(f"[DEBUG] api_extract_keypoints: Person {i} keypoint confidence sum: {conf_sum} (fallback)")
                            if conf_sum > best_conf:
                                best_conf = conf_sum
                                best_person = person_kps
                                best_idx = i
        
        # Generate annotated image
        if best_person is not None and best_idx >= 0:
            print(f"[DEBUG] api_extract_keypoints: Selected person {best_idx} with confidence {best_conf}")
            # Create modified results showing only the best person
            import torch
            modified_result = model_results[0]
            
            # Filter keypoints to only the best person
            best_keypoints_tensor = torch.tensor([keypoints_data[best_idx]], 
                                               device=modified_result.keypoints.data.device if hasattr(modified_result.keypoints.data, 'device') else 'cpu')
            modified_result.keypoints.data = best_keypoints_tensor
            
            # Filter boxes to match if available
            if modified_result.boxes is not None and len(modified_result.boxes.data) > best_idx:
                best_box = modified_result.boxes.data[best_idx:best_idx+1]
                modified_result.boxes.data = best_box
            
            result_img = modified_result.plot()
            print(f"[DEBUG] api_extract_keypoints: Annotated image with best person only")
        else:
            print("[DEBUG] api_extract_keypoints: No person found")
            result_img = img
        
        # Encode image to base64
        _, img_encoded = cv2.imencode('.jpg', result_img)
        import base64
        img_base64 = base64.b64encode(img_encoded.tobytes()).decode('utf-8')
        
        # Prepare keypoint names
        keypoint_names = [
            'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
            'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
            'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
            'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
        ]
        
        # Return JSON response
        response_data = {
            'success': True,
            'image': img_base64,
            'keypoints': best_person if best_person else [],
            'all_people': all_people,
            'keypoint_names': keypoint_names,
            'filename': file.filename,
            'detection_confidence': float(best_conf) if best_conf > -1 else 0.0,
            'person_count': len(all_people)
        }
        
        print(f"[DEBUG] api_extract_keypoints: Returning data for {len(all_people)} people, selected person {best_idx}")
        return jsonify(response_data)
        
    except Exception as e:
        print(f"[ERROR] api_extract_keypoints: {str(e)}")
        return jsonify({'success': False, 'error': f'Processing failed: {str(e)}'}), 500

if __name__ == '__main__':
    app.run(debug=True, use_reloader=False, threaded=True, port=5001)