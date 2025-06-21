import cv2
import numpy as np
import os
from ultralytics import YOLO
import time
from flask import Flask, request

app = Flask(__name__)
model = YOLO('yolov8n-pose.pt')  # Initialize the YOLO model

# Best to use a virtual environment to avoid conflicts with other packages. Set that up by:
# python -m venv yolov8-env
# source yolov8-env/bin/activate  # On Windows use: yolov8-env\Scripts\activate
# Then install the required packages in that environment.
# pip install ultralytics opencv-python


def run_on_image(model, img, conf=0.25):
    """Run YOLOv8 pose detection on a numpy image (frame) and draw axes and center line between the eyes"""
    results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
    for result in results:
        if result.keypoints is not None:
            annotated_frame = result.plot()
            keypoints = result.keypoints.data
            for i, kps in enumerate(keypoints):
                # Draw keypoint indices
                for j in range(len(kps)):
                    x, y, c = kps[j]
                    if c > 0:
                        cv2.putText(
                            annotated_frame,
                            f"{j}",
                            (int(x) + 5, int(y) - 5),
                            cv2.FONT_HERSHEY_SIMPLEX,
                            0.7,
                            (0, 0, 255),
                            2
                        )
                # Draw vertical line between the eyes (keypoints 1 and 2)
                kp1 = kps[1]  # left eye
                kp2 = kps[2]  # right eye
                if kp1[2] > 0.2 and kp2[2] > 0.2:
                    x_center = int((kp1[0] + kp2[0]) / 2)
                    h = annotated_frame.shape[0]
                    cv2.line(annotated_frame, (x_center, 0), (x_center, h), (255, 0, 255), 2)
            return annotated_frame
    return img  # Return original if no detection


def get_keypoints(model, img, conf=0.25):
    """Extract keypoints from a numpy image (frame) in [[x, y, conf], ...] format for each person"""
    results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
    keypoints_list = []
    for result in results:
        if result.keypoints is not None:
            keypoints = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
            for i, kps in enumerate(keypoints):
                person_kps = []
                for j in range(len(kps)):
                    x, y, c = kps[j]
                    person_kps.append([float(x), float(y), float(c)])
                keypoints_list.append(person_kps)
    return keypoints_list


def classify_pose(keypoints, tolerance=10):
    """
    Classify the pose based on keypoints.
    Example: If left shoulder (5) and right shoulder (6) y-coordinates are within tolerance, shoulders are level.
    Args:
        keypoints: list of dicts for one person (from get_keypoints)
        tolerance: pixel tolerance for y-difference
    Returns:
        dict with classification results
    """
    result = {}
    # Shoulders level check
    kp5 = next((kp for kp in keypoints if kp['index'] == 5), None)
    kp6 = next((kp for kp in keypoints if kp['index'] == 6), None)
    if kp5 and kp6 and kp5['conf'] > 0.2 and kp6['conf'] > 0.2:
        y_diff = abs(kp5['y'] - kp6['y'])
        result['shoulders_level'] = y_diff <= tolerance
        result['shoulders_y_diff'] = y_diff
    else:
        result['shoulders_level'] = None  # Not enough confidence
        result['shoulders_y_diff'] = None

    # Wrists level check (left wrist is 9, right wrist is 10)
    kp9 = next((kp for kp in keypoints if kp['index'] == 9), None)
    kp10 = next((kp for kp in keypoints if kp['index'] == 10), None)
    if kp9 and kp10 and kp9['conf'] > 0.2 and kp10['conf'] > 0.2:
        wrist_y_diff = abs(kp9['y'] - kp10['y'])
        result['wrists_level'] = wrist_y_diff <= tolerance
        result['wrists_y_diff'] = wrist_y_diff
    else:
        result['wrists_level'] = None  # Not enough confidence
        result['wrists_y_diff'] = None

    # Arms straign chec (wrist is above elbow   
    kp7 = next((kp for kp in keypoints if kp['index'] == 7), None)  # Left elbow
    kp8 = next((kp for kp in keypoints if kp['index'] == 8), None)  # Right elbow
    if kp7 and kp8 and kp7['conf'] > 0.2 and kp8['conf'] > 0.2:
        result['arms_straight'] = (kp9['y'] < kp7['y']) and (kp10['y'] < kp8['y'])
    else:
        result['arms_straight'] = None  # Not enough confidence
    # Add more checks as needed
    result['timestamp'] = time.time()  # Add timestamp for reference
    # Return the classification result 

    return result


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