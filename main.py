import cv2
import numpy as np
import os
from ultralytics import YOLO
import time

# Best to use a virtual environment to avoid conflicts with other packages. Set that up by:
# python -m venv yolov8-env
# source yolov8-env/bin/activate  # On Windows use: yolov8-env\Scripts\activate
# Then install the required packages in that environment.
# pip install ultralytics opencv-python


def run_on_image(model, image_path, conf=0.25):
    """Run YOLOv8 pose detection on a single image"""
    # Load image
    img = cv2.imread(image_path)
    if img is None:
        print(f"Error: Could not load image from {image_path}")
        return None
    
    # Run inference
    results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
    
    # Visualize results
    for result in results:
        # Get keypoints
        if result.keypoints is not None:
            keypoints = result.keypoints.data
            
            # Draw keypoints and skeletons
            annotated_frame = result.plot()
            
            # Display additional info
            for i, kps in enumerate(keypoints):
                # Only use keypoints 5-10
                selected_kps = kps[5:11]  # Upper bound is exclusive
                confidence = selected_kps[:, 2].mean().item()
                cv2.putText(
                    annotated_frame, 
                    f"Person {i+1}, Conf: {confidence:.2f}", 
                    (int(kps[5, 0]), int(kps[5, 1] - 10)),  # Using keypoint 5 as anchor point
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2
                )

        for result in results:
            # Get keypoints
            if result.keypoints is not None:
            # Draw keypoints and skeletons
                annotated_frame = result.plot()
                # Print keypoints for each person detected
                keypoints = result.keypoints.data
                for i, kps in enumerate(keypoints):
                    print(f"\nPerson {i+1} keypoints:")
                    # Loop through all keypoints (0-16)
                    for j in range(17):  # YOLOv8 pose model has 17 keypoints
                        x, y, conf = kps[j]
                        if conf > 0:  # Only print if confidence is above 0
                            print(f"Keypoint {j}: x={x:.1f}, y={y:.1f}, confidence={conf:.2f}")
            
            return annotated_frame
    return None

def run_on_webcam(model, conf=0.25):
    """Run YOLOv8 pose detection on webcam feed - single person mode"""
    # Initialize webcam
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("Error: Could not open webcam.")
        return
    
    print("Press 'q' to quit")
    print("SINGLE PERSON MODE: Displaying keypoints with index numbers")
    
    # Increase these parameters to filter out false positives
    person_conf = 0.5  # Higher confidence for person detection
    keypoint_conf = 0.3  # Higher threshold for keypoints
    
    while True:
        # Read frame from webcam
        ret, frame = cap.read()
        if not ret:
            print("Error: Failed to capture image")
            break
        
        # Run inference with higher confidence threshold
        start_time = time.time()
        results = model.predict(
            source=frame, 
            conf=float(person_conf),  # Higher person detection threshold
            verbose=False
        )
        inference_time = time.time() - start_time
        
        # Process results
        annotated_frame = frame.copy()
        
        # Single person mode - only process the first/best detection
        if len(results) > 0:
            result = results[0]  # Take only the first result
            
        # Get keypoints
        if result.keypoints is not None and len(result.keypoints.data) > 0:
            # Get the person with highest confidence (usually the first one)
            keypoints = result.keypoints.data
            
            # Filter by size - keep only the largest detection
            if len(keypoints) > 1:
                # Calculate bounding box area for each person based on keypoints
                areas = []
                for kps in keypoints:
                    valid_kps = kps[kps[:, 2] > keypoint_conf]
                    if len(valid_kps) > 0:
                        x_min, y_min = valid_kps[:, :2].min(axis=0)
                        x_max, y_max = valid_kps[:, :2].max(axis=0)
                        area = (x_max - x_min) * (y_max - y_min)
                        areas.append(area)
                    else:
                        areas.append(0)
                
                # Get index of largest detected person
                if areas:
                    best_idx = np.argmax(areas)
                    keypoints = keypoints[best_idx:best_idx+1]
                    print(f"Multiple people detected! Keeping only the largest one.")
            
            # Check if we still have valid keypoints after filtering
            if len(keypoints) > 0:
                # Draw keypoints and skeletons for the single person
                annotated_frame = result.plot()
                
                # Print keypoints for the single person
                kps = keypoints[0]  # First (and only) person
                
                # Loop through ALL keypoints with higher confidence threshold
                for j in range(len(kps)):
                    x, y, conf = kps[j]
                    if conf > keypoint_conf:  # Only show high confidence keypoints
                        print(f"Keypoint {j}: x={x:.1f}, y={y:.1f}, confidence={conf:.2f}")

                        # Draw keypoint index on the image
                        cv2.putText(
                            annotated_frame,
                            f"{j}",  # Just the keypoint index number
                            (int(x) + 5, int(y) - 5),  # Position slightly offset from point
                            cv2.FONT_HERSHEY_SIMPLEX,
                            0.5,  # Font scale
                            (0, 0, 255),  # Red color
                            1  # Line thickness
                        )
            else:
                # No valid person found after filtering
                cv2.putText(
                    annotated_frame,
                    "No valid person detected",
                    (50, 100),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    1,
                    (0, 0, 255),
                    2
                )
        
        # Display the result
        cv2.imshow("YOLOv8 Pose Estimation (Single Person)", annotated_frame)
        
        # Break the loop if 'q' is pressed
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break
    
    # Release resources
    cap.release()
    cv2.destroyAllWindows()

def main():
    print("Loading YOLOv8 pose model...")
    # Load a pretrained YOLOv8 pose model
    model = YOLO('yolov8n-pose.pt')  # Use the smallest model variant (nano)
    
    # Choose the mode (uncomment one):

    # 1. Run on a sample image, using dataset from https://www.kaggle.com/datasets/hasyimabdillah/workoutexercises-images?select=shoulder+press
    # If you want to run on your own image, replace 'path/to/your/image.jpg'
    
    # image_path = './shoulderPressImage/shoulder press_200441.jpg' #down
    # image_path = './shoulderPressImage/shoulder press_200451.jpg' #up
    image_path = 'shoulderPressImage/shoulder press_g10.jpg'
    if os.path.exists(image_path):
        result_img = run_on_image(model, image_path)
        if result_img is not None:
            # Add instructions directly on the image
            cv2.putText(
                result_img,
                "Press any key to exit",
                (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2
            )
            # Draw keypoint index on the image
            cv2.putText(
                result_img,
                "Keypoints are numbered 0-16",
                (10, 60),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255), 2
            )
            
            # Get keypoints from the results
            results = model.predict(source=image_path, conf=0.25, save=False, verbose=False)
            for result in results:
                if result.keypoints is not None:
                    keypoints = result.keypoints.data
                    for person in keypoints:
                        for j in range(len(person)):
                            x, y, conf = person[j]
                            if conf > 0:  # Only show confident keypoints
                                cv2.putText(
                                    result_img,
                                    f"{j}",  # Display keypoint index
                                    (int(x) + 5, int(y) - 5),  # Offset text slightly from point
                                    cv2.FONT_HERSHEY_SIMPLEX,
                                    0.7,  # Font scale
                                    (255, 255, 0),  # Red color
                                    2  # Line thickness
                                )
        
            cv2.imshow("YOLOv8 Pose Result", result_img)
            cv2.waitKey(0)  # Wait for a single keypress
            cv2.destroyAllWindows()
            print("Image window closed")
        else:
            print("No pose detection results")
    else:
        print(f"Image not found at {image_path}")



    
    # 2. Run on webcam (default)
    # print("Starting webcam pose detection...")
    # run_on_webcam(model)

if __name__ == "__main__":
    main()