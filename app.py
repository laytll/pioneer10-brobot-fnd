from flask import Flask, render_template, Response, jsonify
import cv2
from ultralytics import YOLO
from yolov8_utils import run_on_image, get_keypoints, classify_pose

app = Flask(__name__)
model = YOLO('yolov8n-pose.pt')

latest_keypoints = []
latest_classification = {}

def gen_frames():
    global latest_keypoints, latest_classification
    cap = cv2.VideoCapture(1)
    while True:
        success, frame = cap.read()
        if not success:
            break
        # Process frame with YOLOv8
        result_img = run_on_image(model, frame)
        keypoints_list = get_keypoints(model, frame)
        latest_keypoints = keypoints_list
        # Only classify the first detected person
        if keypoints_list:
            latest_classification = classify_pose(keypoints_list[0])
        else:
            latest_classification = {}
        ret, buffer = cv2.imencode('.jpg', result_img)
        frame = buffer.tobytes()
        yield (b'--frame\r\n'
               b'Content-Type: image/jpeg\r\n\r\n' + frame + b'\r\n')
    cap.release()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/video_feed')
def video_feed():
    return Response(gen_frames(),
                    mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route('/keypoints_feed')
def keypoints_feed():
    global latest_keypoints
    return jsonify(latest_keypoints)

@app.route('/classification_feed')
def classification_feed():
    global latest_classification
    return jsonify(latest_classification)

if __name__ == '__main__':
    app.run(debug=True)