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
            print("[DEBUG] run_on_image: No detection results")
            return img  # Return original if no detection
        
        result = results[0]  # Get first result
        if result.keypoints is None:
            print("[DEBUG] run_on_image: No keypoints detected")
            return result.plot()  # Return the plotted frame with just bounding boxes if no keypoints
            
        # Try to extract keypoints safely
        try:
            keypoints = result.keypoints.data
            if keypoints is None or len(keypoints) == 0:
                print("[DEBUG] run_on_image: Keypoints data is empty")
                return result.plot()
                
            print(f"[DEBUG] run_on_image: Found {len(keypoints)} people initially")
                
            # Select only the person with the highest total keypoint confidence
            best_person = None
            best_conf = -1
            best_idx = -1
            for i, kps in enumerate(keypoints):
                try:
                    # Convert tensor to numpy if needed
                    if hasattr(kps, 'cpu'):
                        kps = kps.cpu().numpy()
                    
                    # Calculate total confidence for this person
                    if len(kps) > 0:
                        conf_sum = sum(kp[2] for kp in kps if len(kp) > 2)
                        print(f"[DEBUG] run_on_image: Person {i} confidence sum: {conf_sum}")
                        if conf_sum > best_conf:
                            best_conf = conf_sum
                            best_person = kps
                            best_idx = i
                except Exception as e:
                    print(f"[ERROR] Error evaluating person {i}: {str(e)}")
            
            print(f"[DEBUG] run_on_image: Selected person {best_idx} with confidence {best_conf}")
            
            # Create a new result with only the best person
            if best_person is not None:
                # Create new keypoints tensor with only the best person
                import torch
                if hasattr(keypoints, 'device'):
                    device = keypoints.device
                else:
                    device = 'cpu'
                
                # Create single-person keypoints tensor
                best_keypoints_tensor = torch.tensor([best_person], device=device)
                
                # Create a modified result with only the best person
                modified_result = result
                modified_result.keypoints.data = best_keypoints_tensor
                
                # Also filter boxes to match
                if result.boxes is not None and len(result.boxes.data) > best_idx:
                    best_box = result.boxes.data[best_idx:best_idx+1]  # Keep as tensor
                    modified_result.boxes.data = best_box
                
                print(f"[DEBUG] run_on_image: Modified result to show only best person")
                
                # Plot the frame with only the best person
                annotated_frame = modified_result.plot()
                
                # Process only the best person
                kps = best_person
                kps = best_person
                try:
                    # Check if we have enough keypoints (at least 3 for eyes)
                    if len(kps) < 3:
                        return annotated_frame
                    
                    # Draw vertical line between eyes and direction arrow
                    if len(kps) > 2:
                        kp_left_eye = kps[1]   # left eye
                        kp_right_eye = kps[2]  # right eye
                        
                        if (len(kp_left_eye) >= 3 and len(kp_right_eye) >= 3 and 
                            kp_left_eye[2] > 0.3 and kp_right_eye[2] > 0.3):
                            
                            x_center = int((kp_left_eye[0] + kp_right_eye[0]) / 2)
                            y_center = int((kp_left_eye[1] + kp_right_eye[1]) / 2)
                            
                            # Draw vertical center line
                            h = annotated_frame.shape[0]
                            cv2.line(annotated_frame, (x_center, 0), (x_center, h), (255, 0, 255), 2)
                            
                            # Calculate direction
                            direction_score = 0
                            confidence_factors = []
                            
                            # Get camera-facing analysis
                            camera_analysis = is_looking_at_camera(kps)
                            is_looking_at_camera_flag = camera_analysis['looking_at_camera']
                            camera_confidence = camera_analysis['confidence']
                            
                            # Method 1: Eye confidence comparison
                            eye_diff = kp_right_eye[2] - kp_left_eye[2]
                            if abs(eye_diff) > 0.1:
                                direction_score += eye_diff * 2
                                confidence_factors.append(abs(eye_diff))
                            
                            # Method 2: Nose position if available
                            if len(kps) > 0:
                                kp_nose = kps[0]
                                if len(kp_nose) >= 3 and kp_nose[2] > 0.3:
                                    nose_offset = kp_nose[0] - x_center
                                    eye_distance = abs(kp_right_eye[0] - kp_left_eye[0])
                                    if eye_distance > 10:
                                        normalized_offset = nose_offset / eye_distance
                                        direction_score += normalized_offset * 1.5
                                        confidence_factors.append(min(kp_nose[2], 0.8))
                            
                            # Method 3: Shoulder angle if available
                            if len(kps) > 6:
                                kp_left_shoulder = kps[5]
                                kp_right_shoulder = kps[6]
                                if (len(kp_left_shoulder) >= 3 and len(kp_right_shoulder) >= 3 and
                                    kp_left_shoulder[2] > 0.3 and kp_right_shoulder[2] > 0.3):
                                    
                                    shoulder_angle = np.arctan2(
                                        kp_right_shoulder[1] - kp_left_shoulder[1],
                                        kp_right_shoulder[0] - kp_left_shoulder[0]
                                    )
                                    direction_score += np.sin(shoulder_angle) * 1.0
                                    confidence_factors.append(0.7)
                            
                            # Calculate overall confidence
                            confidence = min(sum(confidence_factors) / max(len(confidence_factors), 1), 1.0) if confidence_factors else 0
                            
                            # Draw direction indicators
                            arrow_length = 60
                            
                            if confidence > 0.2 or camera_confidence > 0.4:  # Lower threshold for testing
                                if is_looking_at_camera_flag and camera_confidence > 0.6:
                                    cv2.circle(annotated_frame, (x_center, y_center), 30, (255, 255, 0), 4)  # Cyan circle
                                    cv2.circle(annotated_frame, (x_center, y_center), 15, (255, 255, 0), -1)  # Filled center
                                    cv2.putText(annotated_frame, f"Looking at Camera ({camera_confidence:.2f})", 
                                              (x_center - 80, y_center - 45), 
                                              cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 0), 2)
                                elif abs(direction_score) > 0.15:  # Facing left or right
                                    if direction_score > 0:  # Facing right
                                        end_x = x_center + arrow_length
                                        color = (0, 255, 0)  # Green
                                        direction_text = "Right"
                                    else:  # Facing left
                                        end_x = x_center - arrow_length
                                        color = (0, 255, 0)  # Green
                                        direction_text = "Left"
                                    cv2.arrowedLine(annotated_frame, 
                                                  (x_center, y_center), 
                                                  (end_x, y_center), 
                                                  color, 3, tipLength=0.3)
                                    cv2.putText(annotated_frame, f"{direction_text} ({confidence:.2f})", 
                                              (x_center - 40, y_center - 30), 
                                              cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)
                                else:
                                    cv2.circle(annotated_frame, (x_center, y_center), 25, (0, 255, 255), 3)
                                    cv2.putText(annotated_frame, f"Forward ({confidence:.2f})", 
                                              (x_center - 40, y_center - 35), 
                                              cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
                            else:
                                cv2.circle(annotated_frame, (x_center, y_center), 10, (128, 128, 128), 2)
                                cv2.putText(annotated_frame, "Uncertain", 
                                          (x_center - 30, y_center - 20), 
                                          cv2.FONT_HERSHEY_SIMPLEX, 0.5, (128, 128, 128), 1)
                                
                except Exception as e:
                    print(f"[ERROR] Error processing best person: {str(e)}")
                    
        except Exception as e:
            print(f"[ERROR] Error extracting keypoints: {str(e)}")
            return annotated_frame
            
        return annotated_frame
        
    except Exception as e:
        print(f"[ERROR] Error in run_on_image: {str(e)}")
        return img  # Return original image on error


def get_keypoints(model, img, conf=0.25):
    """Extract keypoints from a numpy image (frame) in [[x, y, conf], ...] format for each person"""
    try:
        results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
        keypoints_list = []
        
        # Empty results check
        if not results or len(results) == 0:
            print("[DEBUG] get_keypoints: No detections")
            return []
            
        for result in results:
            if result.keypoints is None:
                print("[DEBUG] get_keypoints: No keypoints in result")
                continue
                
            try:
                keypoints = result.keypoints.data.cpu().numpy() if hasattr(result.keypoints.data, 'cpu') else result.keypoints.data
                
                # Check if keypoints is empty
                if keypoints is None or len(keypoints) == 0:
                    print("[DEBUG] get_keypoints: Empty keypoints array")
                    continue
                
                print(f"[DEBUG] get_keypoints: Found {len(keypoints)} people initially")
                
                # Find the person with the highest total keypoint confidence
                best_person = None
                best_conf = -1
                best_idx = -1
                
                for i, kps in enumerate(keypoints):
                    # Skip invalid detections
                    if kps is None or not isinstance(kps, (list, tuple, np.ndarray)) or len(kps) == 0:
                        print(f"[DEBUG] get_keypoints: Invalid keypoints for person {i}")
                        continue
                    
                    # Calculate total confidence for this person
                    try:
                        conf_sum = sum(kp[2] for kp in kps if len(kp) > 2)
                        print(f"[DEBUG] get_keypoints: Person {i} confidence sum: {conf_sum}")
                        if conf_sum > best_conf:
                            best_conf = conf_sum
                            best_person = kps
                            best_idx = i
                    except Exception as e:
                        print(f"[ERROR] Error calculating confidence for person {i}: {str(e)}")
                        continue
                
                print(f"[DEBUG] get_keypoints: Selected person {best_idx} with confidence {best_conf}")
                
                # Process only the best person
                if best_person is not None:
                    person_kps = []
                    for j in range(len(best_person)):
                        try:
                            if j >= len(best_person):
                                break
                                
                            x, y, c = best_person[j]
                            person_kps.append([float(x), float(y), float(c)])
                        except Exception as e:
                            print(f"[ERROR] Error processing keypoint {j}: {str(e)}")
                            person_kps.append([0.0, 0.0, 0.0])  # Add dummy keypoint on error
                            
                    keypoints_list.append(person_kps)
                    print(f"[DEBUG] get_keypoints: Returning data for 1 person (was {len(keypoints)} initially)")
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


def is_valid_keypoints(person):
    import numpy as np
    return (
        isinstance(person, (list, tuple, np.ndarray)) and
        len(person) > 5 and
        all(isinstance(x, (list, tuple, np.ndarray)) and len(x) >= 3 for x in person)
    )


def is_looking_at_camera(keypoints):
    """
    Determine if a person is looking at the camera based on their keypoints.
    Args:
        keypoints: list of [x, y, conf] for one person
    Returns:
        dict with camera-facing information
    """
    result = {
        'looking_at_camera': False,
        'confidence': 0.0,
        'face_frontal_score': 0.0,
        'eye_visibility_score': 0.0,
        'nose_alignment_score': 0.0,
        'shoulder_alignment_score': 0.0
    }
    
    if not is_valid_keypoints(keypoints):
        return result
    
    try:
        kp_nose = keypoints[0] if len(keypoints) > 0 else None
        kp_left_eye = keypoints[1] if len(keypoints) > 1 else None
        kp_right_eye = keypoints[2] if len(keypoints) > 2 else None
        kp_left_ear = keypoints[3] if len(keypoints) > 3 else None
        kp_right_ear = keypoints[4] if len(keypoints) > 4 else None
        kp_left_shoulder = keypoints[5] if len(keypoints) > 5 else None
        kp_right_shoulder = keypoints[6] if len(keypoints) > 6 else None
        
        confidence_factors = []
        
        # Check if both eyes are visible and confident
        if (
            kp_left_eye is not None and kp_right_eye is not None and
            len(kp_left_eye) >= 3 and len(kp_right_eye) >= 3 and
            float(kp_left_eye[2]) > 0.4 and float(kp_right_eye[2]) > 0.4
        ):
            # Eye visibility score - both eyes should be equally visible when facing camera
            eye_conf_diff = abs(float(kp_left_eye[2]) - float(kp_right_eye[2]))
            eye_visibility_score = max(0, 1.0 - (eye_conf_diff * 3))  # Penalize large differences
            result['eye_visibility_score'] = eye_visibility_score
            confidence_factors.append(eye_visibility_score * 0.4)
            # Eye center for reference
            eye_center_x = (float(kp_left_eye[0]) + float(kp_right_eye[0])) / 2
            eye_distance = abs(float(kp_right_eye[0]) - float(kp_left_eye[0]))
            # Nose alignment score - nose should be centered between eyes
            if kp_nose is not None and len(kp_nose) >= 3 and float(kp_nose[2]) > 0.4:
                nose_offset = abs(float(kp_nose[0]) - eye_center_x)
                if eye_distance > 10:
                    nose_alignment_score = max(0, 1.0 - (nose_offset / (eye_distance * 0.3)))
                    result['nose_alignment_score'] = nose_alignment_score
                    confidence_factors.append(nose_alignment_score * 0.3)
            # Ear visibility - when facing camera, ears should be less visible or equally visible
            ear_visibility_penalty = 0
            if (
                kp_left_ear is not None and kp_right_ear is not None and
                len(kp_left_ear) >= 3 and len(kp_right_ear) >= 3
            ):
                ear_conf_diff = abs(float(kp_left_ear[2]) - float(kp_right_ear[2]))
                if ear_conf_diff > 0.3:  # One ear much more visible than other = side profile
                    ear_visibility_penalty = ear_conf_diff * 0.5
            # Shoulder alignment score
            if (
                kp_left_shoulder is not None and kp_right_shoulder is not None and
                len(kp_left_shoulder) >= 3 and len(kp_right_shoulder) >= 3 and
                float(kp_left_shoulder[2]) > 0.3 and float(kp_right_shoulder[2]) > 0.3
            ):
                # Shoulders should be roughly level when facing camera
                shoulder_y_diff = abs(float(kp_left_shoulder[1]) - float(kp_right_shoulder[1]))
                shoulder_height_tolerance = 30  # pixels
                shoulder_level_score = max(0, 1.0 - (shoulder_y_diff / shoulder_height_tolerance))
                # Shoulder confidence should be similar
                shoulder_conf_diff = abs(float(kp_left_shoulder[2]) - float(kp_right_shoulder[2]))
                shoulder_conf_score = max(0, 1.0 - (shoulder_conf_diff * 2))
                shoulder_alignment_score = (shoulder_level_score + shoulder_conf_score) / 2
                result['shoulder_alignment_score'] = shoulder_alignment_score
                confidence_factors.append(shoulder_alignment_score * 0.3)
            # Calculate overall confidence and apply ear penalty
            if confidence_factors:
                base_confidence = sum(confidence_factors)
                final_confidence = max(0, base_confidence - ear_visibility_penalty)
                result['confidence'] = min(final_confidence, 1.0)
                result['face_frontal_score'] = base_confidence
                # Determine if looking at camera (threshold can be adjusted)
                result['looking_at_camera'] = result['confidence'] > 0.6
    except Exception as e:
        print(f"[ERROR] Error in is_looking_at_camera: {str(e)}")
    
    return result


def is_body_facing_camera(keypoints, y_tol=30, conf_tol=0.3, min_shoulder_dist=40):
    """
    Returns True if both shoulders are visible, level, and similar in confidence (body facing camera).
    """
    if not is_valid_keypoints(keypoints):
        return False
    kp_left_shoulder = keypoints[5] if len(keypoints) > 5 else None
    kp_right_shoulder = keypoints[6] if len(keypoints) > 6 else None
    if (
        kp_left_shoulder is not None and kp_right_shoulder is not None and
        len(kp_left_shoulder) >= 3 and len(kp_right_shoulder) >= 3 and
        float(kp_left_shoulder[2]) > 0.4 and float(kp_right_shoulder[2]) > 0.4
    ):
        y_diff = abs(float(kp_left_shoulder[1]) - float(kp_right_shoulder[1]))
        conf_diff = abs(float(kp_left_shoulder[2]) - float(kp_right_shoulder[2]))
        x_dist = abs(float(kp_left_shoulder[0]) - float(kp_right_shoulder[0]))
        if y_diff < y_tol and conf_diff < conf_tol and x_dist > min_shoulder_dist:
            return True
    return False


def get_person_direction(keypoints):
    """
    Calculate the direction a person is facing based on their keypoints.
    Args:
        keypoints: list of [x, y, conf] for one person
    Returns:
        dict with direction information including camera-facing detection
    """
    result = {
        'direction_score': 0.0,
        'direction_text': 'Unknown',
        'confidence': 0.0,
        'facing_angle': 0.0,
        'looking_at_camera': False,
        'camera_facing_confidence': 0.0,
        'body_facing_camera': False
    }
    
    if not is_valid_keypoints(keypoints):
        return result
    
    try:
        # Get camera-facing analysis
        camera_analysis = is_looking_at_camera(keypoints)
        result['looking_at_camera'] = camera_analysis['looking_at_camera']
        result['camera_facing_confidence'] = camera_analysis['confidence']
        result['body_facing_camera'] = is_body_facing_camera(keypoints)
        
        kp_nose = keypoints[0] if len(keypoints) > 0 else None
        kp_left_eye = keypoints[1] if len(keypoints) > 1 else None
        kp_right_eye = keypoints[2] if len(keypoints) > 2 else None
        kp_left_shoulder = keypoints[5] if len(keypoints) > 5 else None
        kp_right_shoulder = keypoints[6] if len(keypoints) > 6 else None
        
        direction_score = 0
        confidence_factors = []
        
        # Check if eyes are visible
        if (kp_left_eye and kp_right_eye and 
            len(kp_left_eye) >= 3 and len(kp_right_eye) >= 3 and 
            kp_left_eye[2] > 0.3 and kp_right_eye[2] > 0.3):
            
            x_center = (kp_left_eye[0] + kp_right_eye[0]) / 2
            
            # Method 1: Eye confidence comparison
            eye_diff = kp_right_eye[2] - kp_left_eye[2]
            if abs(eye_diff) > 0.1:
                direction_score += eye_diff * 2
                confidence_factors.append(abs(eye_diff))
            
            # Method 2: Nose position
            if kp_nose and len(kp_nose) >= 3 and kp_nose[2] > 0.3:
                nose_offset = kp_nose[0] - x_center
                eye_distance = abs(kp_right_eye[0] - kp_left_eye[0])
                if eye_distance > 10:
                    normalized_offset = nose_offset / eye_distance
                    direction_score += normalized_offset * 1.5
                    confidence_factors.append(min(kp_nose[2], 0.8))
            
            # Method 3: Shoulder angle
            if (kp_left_shoulder and kp_right_shoulder and 
                len(kp_left_shoulder) >= 3 and len(kp_right_shoulder) >= 3 and
                kp_left_shoulder[2] > 0.3 and kp_right_shoulder[2] > 0.3):
                
                shoulder_angle = np.arctan2(
                    kp_right_shoulder[1] - kp_left_shoulder[1],
                    kp_right_shoulder[0] - kp_left_shoulder[0]
                )
                direction_score += np.sin(shoulder_angle) * 1.0
                confidence_factors.append(0.7)
                result['facing_angle'] = float(np.degrees(shoulder_angle))
            
            # Calculate overall confidence
            result['confidence'] = min(sum(confidence_factors) / max(len(confidence_factors), 1), 1.0) if confidence_factors else 0
            result['direction_score'] = float(direction_score)
            
            # Update direction text based on camera-facing analysis
            if result['looking_at_camera']:
                result['direction_text'] = 'Camera'
            elif abs(direction_score) < 0.15:
                result['direction_text'] = 'Forward'
            elif direction_score > 0:
                result['direction_text'] = 'Right'
            else:
                result['direction_text'] = 'Left'
    
    except Exception as e:
        print(f"[ERROR] Error calculating direction: {str(e)}")
    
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