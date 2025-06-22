from flask import Flask, render_template, Response, jsonify, request
import cv2
import numpy as np
import time
from ultralytics import YOLO
from yolov8_utils import run_on_image, get_keypoints, classify_pose, get_person_direction
import numbers

app = Flask(__name__)
model = YOLO('yolov8n-pose.pt')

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
            # Process frame with YOLOv8
            try:
                # Try to get keypoints first
                keypoints_list = get_keypoints(model, frame)
                latest_keypoints = keypoints_list
                
                # Only process the image if we successfully got keypoints (prevents duplicated model calls)
                result_img = run_on_image(model, frame)
                
                # Only classify if we have valid keypoints
                if keypoints_list:
                    try:
                        # Check which format we received (direct or nested)
                        if (isinstance(keypoints_list[0], (list, tuple, np.ndarray)) and
                            keypoints_list[0] and
                            isinstance(keypoints_list[0][0], numbers.Number)):
                            if is_valid_keypoints(keypoints_list[0]):
                                latest_classification = classify_pose(keypoints_list[0])
                                latest_direction = get_person_direction(keypoints_list[0])
                            else:
                                print(f"[WARNING] Skipping analysis: invalid keypoints format in format 1")
                        elif (isinstance(keypoints_list[0], (list, tuple, np.ndarray)) and
                              keypoints_list[0] and
                              isinstance(keypoints_list[0][0], (list, tuple, np.ndarray)) and
                              keypoints_list[0][0] and
                              isinstance(keypoints_list[0][0][0], numbers.Number)):
                            # Only process if the nested list is valid and not empty
                            if is_valid_keypoints(keypoints_list[0][0]):
                                latest_classification = classify_pose(keypoints_list[0][0])
                                latest_direction = get_person_direction(keypoints_list[0][0])
                            # Do not warn for format 2, just skip silently
                        else:
                            print(f"[WARNING] Unexpected keypoints format: {type(keypoints_list[0])}")
                            latest_classification = {}
                            latest_direction = {}
                    except Exception as e:
                        print(f"[ERROR] Error in classification: {str(e)}")
                        latest_classification = {}
                        latest_direction = {}
                else:
                    latest_classification = {}
                    latest_direction = {}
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
    if 'image' not in request.files:
        return jsonify({'error': 'No image uploaded'}), 400
    file = request.files['image']
    file_bytes = file.read()
    npimg = np.frombuffer(file_bytes, np.uint8)
    img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    keypoints_list = get_keypoints(model, img)
    # COCO order for YOLOv8-pose: [nose, left_eye, right_eye, left_ear, right_ear, left_shoulder, right_shoulder, left_elbow, right_elbow, left_wrist, right_wrist, left_hip, right_hip, left_knee, right_knee, left_ankle, right_ankle]
    keypoint_names = [
        'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
        'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
        'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
        'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
    ]
    return jsonify({'keypoints': keypoints_list, 'keypoint_names': keypoint_names})

@app.route('/extract_keypoints_image', methods=['POST'])
def extract_keypoints_image():
    if 'image' not in request.files:
        return '', 400
    file = request.files['image']
    file_bytes = file.read()
    npimg = np.frombuffer(file_bytes, np.uint8)
    img = cv2.imdecode(npimg, cv2.IMREAD_COLOR)
    result_img = run_on_image(model, img)
    _, img_encoded = cv2.imencode('.jpg', result_img)
    return app.response_class(img_encoded.tobytes(), mimetype='image/jpeg')

if __name__ == '__main__':
    app.run(debug=True, use_reloader=False, threaded=True)