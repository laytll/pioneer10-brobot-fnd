import React, { useRef, useState, useEffect, useCallback } from 'react';
import KeypointAnalysis from './KeypointAnalysis';

const VideoAnalysis = ({ exerciseType }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [keypointsData, setKeypointsData] = useState(null);
  const [error, setError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [frameRate, setFrameRate] = useState(2); // Process every 500ms by default
  const intervalRef = useRef(null);

  // Start camera stream
  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsStreaming(true);
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('Could not access camera. Please check permissions and try again.');
    }
  };

  // Stop camera stream
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setKeypointsData(null);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  // Capture frame and send for analysis
  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isProcessing) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw current video frame to canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert canvas to blob
    canvas.toBlob(async (blob) => {
      if (!blob) return;

      setIsProcessing(true);
      try {
        const formData = new FormData();
        formData.append('image', blob, 'frame.jpg');

        const response = await fetch('/api/extract_keypoints', {
          method: 'POST',
          body: formData,
        });

        console.log('API Response status:', response.status);
        console.log('API Response ok:', response.ok);

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();
        console.log('API Response data:', data);
        console.log('Keypoints received:', data.keypoints);
        console.log('Keypoints length:', data.keypoints ? data.keypoints.length : 0);
        
        setKeypointsData(data);  // Pass the full data object, not just keypoints
        setError(null);
      } catch (err) {
        console.error('Error processing frame:', err);
        setError('Error processing video frame: ' + err.message);
      } finally {
        setIsProcessing(false);
      }
    }, 'image/jpeg', 0.8);
  }, [isProcessing]);

  // Start/stop frame analysis
  const toggleAnalysis = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      setKeypointsData(null);
    } else {
      const interval = 1000 / frameRate; // Convert fps to ms
      intervalRef.current = setInterval(captureAndAnalyze, interval);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return (
    <div className="video-analysis">
      <div className="layout">
        <div className="panel">
          <h2>🎥 Live Video Analysis</h2>
          
          <div className="video-controls" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
              {!isStreaming ? (
                <button
                  onClick={startCamera}
                  className="btn btn-primary"
                  style={{
                    padding: '12px 24px',
                    backgroundColor: '#28a745',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  📹 Start Camera
                </button>
              ) : (
                <>
                  <button
                    onClick={toggleAnalysis}
                    className="btn btn-primary"
                    style={{
                      padding: '12px 24px',
                      backgroundColor: intervalRef.current ? '#dc3545' : '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    {intervalRef.current ? '⏹️ Stop Analysis' : '▶️ Start Analysis'}
                  </button>
                  
                  <button
                    onClick={stopCamera}
                    className="btn btn-secondary"
                    style={{
                      padding: '12px 24px',
                      backgroundColor: '#6c757d',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '16px'
                    }}
                  >
                    🛑 Stop Camera
                  </button>
                </>
              )}
            </div>

            {isStreaming && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                  Analysis Rate: {frameRate} FPS
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={frameRate}
                  onChange={(e) => setFrameRate(parseFloat(e.target.value))}
                  style={{ width: '200px' }}
                />
                <div style={{ fontSize: '12px', color: '#6c757d', marginTop: '4px' }}>
                  Lower rates use less CPU/bandwidth
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="error" style={{
              backgroundColor: '#f8d7da',
              color: '#721c24',
              padding: '12px',
              borderRadius: '6px',
              marginBottom: '16px',
              border: '1px solid #f5c6cb'
            }}>
              <strong>Error:</strong> {error}
            </div>
          )}

          <div className="video-container" style={{
            position: 'relative',
            backgroundColor: '#000',
            borderRadius: '8px',
            overflow: 'hidden',
            marginBottom: '16px'
          }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                height: 'auto',
                maxHeight: '400px',
                objectFit: 'contain',
                transform: 'scaleX(-1)' // Mirror the video horizontally
              }}
            />
            
            {isProcessing && (
              <div style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
                backgroundColor: 'rgba(0, 123, 255, 0.8)',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '12px'
              }}>
                Processing...
              </div>
            )}
            
            {intervalRef.current && (
              <div style={{
                position: 'absolute',
                top: '10px',
                left: '10px',
                backgroundColor: 'rgba(220, 53, 69, 0.8)',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                🔴 LIVE
              </div>
            )}
          </div>

          {!isStreaming && !error && (
            <div style={{ 
              textAlign: 'center', 
              color: '#6c757d', 
              padding: '40px',
              backgroundColor: '#f8f9fa',
              borderRadius: '8px'
            }}>
              <p style={{ margin: 0, fontSize: '16px' }}>
                📹 Click "Start Camera" to begin live pose analysis
              </p>
            </div>
          )}

          {/* Hidden canvas for frame capture */}
          <canvas
            ref={canvasRef}
            style={{ display: 'none' }}
          />
        </div>

        <div className="panel">
          <h2>📊 Live Analysis Results</h2>
          
          {keypointsData ? (
            <KeypointAnalysis data={keypointsData} exerciseType={exerciseType} />
          ) : (
            <div style={{ 
              textAlign: 'center', 
              color: '#6c757d', 
              padding: '40px'
            }}>
              <p>Start camera and analysis to see live pose feedback</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoAnalysis;
