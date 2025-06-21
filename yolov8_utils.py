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
    try:
        results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
        # First check if we have any results
        if not results or len(results) == 0:
            return img  # Return original if no detection
        
        result = results[0]  # Get first result
        if result.keypoints is None:
            return result.plot()  # Return the plotted frame with just bounding boxes if no keypoints
            
        # Plot the frame with keypoints
        annotated_frame = result.plot()
        
        # Try to extract keypoints safely
        try:
            keypoints = result.keypoints.data
            if keypoints is None or len(keypoints) == 0:
                return annotated_frame
                
            # Process each detected person
            for i, kps in enumerate(keypoints):
                # Safety check: Ensure kps is valid and has data
                if kps is None or not isinstance(kps, (list, tuple, np.ndarray)) or len(kps) == 0:
                    continue
                    
                # Draw keypoint indices
                for j in range(len(kps)):
                    try:
                        # More safety checks
                        if j >= len(kps):
                            break
                            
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
                    except Exception as e:
                        print(f"[ERROR] Error drawing keypoint {j}: {str(e)}")
                        continue
                
                # Try to draw vertical line between the eyes (keypoints 1 and 2)
                try:
                    if len(kps) > 2:  # Ensure we have at least 3 keypoints (0, 1, 2)
                        kp1 = kps[1]  # left eye
                        kp2 = kps[2]  # right eye
                        
                        if (len(kp1) > 2 and len(kp2) > 2 and 
                            kp1[2] > 0.2 and kp2[2] > 0.2):
                            
                            x_center = int((kp1[0] + kp2[0]) / 2)
                            h = annotated_frame.shape[0]
                            cv2.line(annotated_frame, (x_center, 0), (x_center, h), (255, 0, 255), 2)
                except Exception as e:
                    print(f"[ERROR] Error drawing eye line: {str(e)}")
            
            return annotated_frame
        except Exception as e:
            print(f"[ERROR] Error processing keypoints: {str(e)}")
            return annotated_frame
    except Exception as e:
        print(f"[ERROR] Error in run_on_image: {str(e)}")
        return img  # Return original on error


def get_keypoints(model, img, conf=0.25):
    """Extract keypoints from a numpy image (frame) in [[x, y, conf], ...] format for each person"""
    try:
        results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
        keypoints_list = []
        
        # Empty results check
        if not results or len(results) == 0:
            print("[INFO] No detections in get_keypoints")
            return []
            
        for result in results:
            if result.keypoints is None:
                print("[INFO] No keypoints in get_keypoints result")
                continue
                
            try:
                keypoints = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
                
                # Check if keypoints is empty
                if keypoints is None or len(keypoints) == 0:
                    print("[INFO] Empty keypoints array in get_keypoints")
                    continue
                
                for i, kps in enumerate(keypoints):
                    # Skip invalid detections
                    if kps is None or not isinstance(kps, (list, tuple, np.ndarray)) or len(kps) == 0:
                        print(f"[INFO] Invalid keypoints for person {i}")
                        continue
                    
                    person_kps = []
                    for j in range(len(kps)):
                        try:
                            if j >= len(kps):
                                break
                                
                            x, y, c = kps[j]
                            person_kps.append([float(x), float(y), float(c)])
                        except Exception as e:
                            print(f"[ERROR] Error processing keypoint {j}: {str(e)}")
                            person_kps.append([0.0, 0.0, 0.0])  # Add dummy keypoint on error
                            
                    keypoints_list.append(person_kps)
            except Exception as e:
                print(f"[ERROR] Error extracting keypoints from result: {str(e)}")
                continue
                
        return keypoints_list
    except Exception as e:
        print(f"[ERROR] Error in get_keypoints: {str(e)}")
        return []


def classify_pose(keypoints, tolerance=10):
    """
    Classify the pose based on keypoints.
    Args:
        keypoints: list of [x, y, conf] for one person (from get_keypoints)
        tolerance: pixel tolerance for y-difference
    Returns:
        dict with classification results
    """
    result = {}
    # Defensive: ensure keypoints is a list of lists
    if not isinstance(keypoints, list) or not keypoints or not isinstance(keypoints[0], (list, tuple)):
        result['shoulders_level'] = None
        result['shoulders_y_diff'] = None
        result['wrists_level'] = None
        result['wrists_y_diff'] = None
        result['arms_straight'] = None
        result['timestamp'] = time.time()
        return result
    # Shoulders level check (left: 5, right: 6)
    kp5 = keypoints[5] if len(keypoints) > 5 else None
    kp6 = keypoints[6] if len(keypoints) > 6 else None
    if kp5 and kp6 and kp5[2] > 0.2 and kp6[2] > 0.2:
        y_diff = abs(kp5[1] - kp6[1])
        result['shoulders_level'] = y_diff <= tolerance
        result['shoulders_y_diff'] = y_diff
    else:
        result['shoulders_level'] = None
        result['shoulders_y_diff'] = None
    # Wrists level check (left: 9, right: 10)
    kp9 = keypoints[9] if len(keypoints) > 9 else None
    kp10 = keypoints[10] if len(keypoints) > 10 else None
    if kp9 and kp10 and kp9[2] > 0.2 and kp10[2] > 0.2:
        wrist_y_diff = abs(kp9[1] - kp10[1])
        result['wrists_level'] = wrist_y_diff <= tolerance
        result['wrists_y_diff'] = wrist_y_diff
    else:
        result['wrists_level'] = None
        result['wrists_y_diff'] = None
    # Arms straight check (wrist above elbow)
    kp7 = keypoints[7] if len(keypoints) > 7 else None  # Left elbow
    kp8 = keypoints[8] if len(keypoints) > 8 else None  # Right elbow
    if kp7 and kp8 and kp7[2] > 0.2 and kp8[2] > 0.2 and kp9 and kp10:
        result['arms_straight'] = (kp9[1] < kp7[1]) and (kp10[1] < kp8[1])
    else:
        result['arms_straight'] = None
    result['timestamp'] = time.time()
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