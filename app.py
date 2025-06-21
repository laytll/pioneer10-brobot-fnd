from flask import Flask, render_template, Response
import cv2
from ultralytics import YOLO
from yolov8_utils import run_on_image

app = Flask(__name__)
model = YOLO('yolov8n-pose.pt')

def gen_frames():
    cap = cv2.VideoCapture(0)
    while True:
        success, frame = cap.read()
        if not success:
            break
        # Process frame with YOLOv8
        result_img = run_on_image(model, frame)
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

if __name__ == '__main__':
    app.run(debug=True)