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


def run_on_image(model, img, conf=0.25):
    """Run YOLOv8 pose detection on a numpy image (frame)"""
    results = model.predict(source=img, conf=float(conf), save=False, verbose=False)
    for result in results:
        if result.keypoints is not None:
            annotated_frame = result.plot()
            # Optionally, draw keypoint indices
            keypoints = result.keypoints.data
            for i, kps in enumerate(keypoints):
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
            return annotated_frame
    return img  # Return original if no detection