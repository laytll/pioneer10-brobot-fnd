import React, { useRef, useState, useEffect, useCallback } from 'react';
import KeypointAnalysis from './KeypointAnalysis';
import API_CONFIG from '../config/api';

const VideoAnalysis = ({ exerciseType }) => {
  const videoRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [keypointsData, setKeypointsData] = useState(null);
  const [error, setError] = useState(null);
  const [serverStatus, setServerStatus] = useState(null);
  const [refreshRate, setRefreshRate] = useState(2);
  const intervalRef = useRef(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  const checkServerStatus = useCallback(async () => {
    try {
      const response = await fetch(`${API_CONFIG.BASE_URL}/api/status`);
      if (response.ok) {
        const status = await response.json();
        setServerStatus(status);
        setError(null);
        return true;
      } else {
        throw new Error(`Server returned ${response.status}`);
      }
    } catch (err) {
      console.error('Error checking server status:', err);
      setError(`Cannot connect to server at ${API_CONFIG.BASE_URL}: ${err.message}`);
      setServerStatus(null);
      return false;
    }
  }, []);

  const fetchKeypoints = useCallback(async () => {
    try {
      // Fetch detailed data for the first person (person ID 0)
      const personResponse = await fetch(`${API_CONFIG.BASE_URL}/api/keypoints/person/0`);
      if (!personResponse.ok) {
        throw new Error(`Person API returned ${personResponse.status}`);
      }
      
      const personData = await personResponse.json();
      console.log('Person data received:', personData);
      
      // Check if person data exists and has keypoints
      if (personData && personData.keypoints) {
        // Convert the API format to match what KeypointAnalysis expects
        const convertedKeypoints = [];
        const keypointNames = [
          'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
          'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
          'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
          'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
        ];
        
        // Create an array with all 17 keypoints using actual confidence values
        const keypointArray = new Array(17);
        for (let i = 0; i < 17; i++) {
          const keypointName = keypointNames[i];
          if (personData.keypoints[keypointName]) {
            const kp = personData.keypoints[keypointName];
            keypointArray[i] = [
              kp.x,
              kp.y,
              kp.confidence // Use actual confidence from API
            ];
          } else {
            keypointArray[i] = [0, 0, 0]; // Not detected
          }
        }
        
        convertedKeypoints.push(keypointArray);
        
        const convertedData = {
          success: true,
          keypoints: convertedKeypoints,
          keypoint_names: keypointNames,
          people_detected: 1,
          detection_confidence: personData.confidence,
          bbox: personData.bbox,
          timestamp: Date.now() / 1000 // Current timestamp
        };
        
        console.log('Converted data for analysis:', convertedData);
        setKeypointsData(convertedData);
        setLastUpdate(new Date().toLocaleTimeString());
      } else {
        // No people detected or no keypoints data
        setKeypointsData({
          success: true,
          keypoints: [],
          people_detected: 0,
          timestamp: Date.now() / 1000
        });
        console.log('No people detected or no keypoints data');
      }
      setError(null);
    } catch (err) {
      console.error('Error fetching keypoints:', err);
      setError(`Error fetching pose data: ${err.message}`);
    }
  }, []);

  const startStream = async () => {
    const serverOk = await checkServerStatus();
    if (!serverOk) return;
    
    setIsStreaming(true);
    setError(null);
    
    fetchKeypoints();
    const interval = refreshRate * 1000;
    intervalRef.current = setInterval(fetchKeypoints, interval);
  };

  const stopStream = () => {
    setIsStreaming(false);
    setKeypointsData(null);
    setLastUpdate(null);
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const updateRefreshRate = (newRate) => {
    setRefreshRate(newRate);
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      const interval = newRate * 1000;
      intervalRef.current = setInterval(fetchKeypoints, interval);
    }
  };

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    checkServerStatus();
  }, [checkServerStatus]);

  return (
    <div className="video-analysis">
      <div className="layout">
        <div className="panel">
          <h2>🎥 Live Video Stream</h2>
          
          {serverStatus && (
            <div style={{
              backgroundColor: '#d4edda',
              color: '#155724',
              padding: '8px 12px',
              borderRadius: '4px',
              marginBottom: '16px',
              fontSize: '14px',
              border: '1px solid #c3e6cb'
            }}>
              ✅ Connected to server | People detected: {serverStatus.people_detected} | Model: {serverStatus.model}
              {keypointsData && keypointsData.detection_confidence && (
                <span> | Detection confidence: {(keypointsData.detection_confidence * 100).toFixed(1)}%</span>
              )}
            </div>
          )}
          
          {/* Debug info when streaming */}
          {isStreaming && keypointsData && (
            <div style={{
              backgroundColor: '#e2e3e5',
              color: '#383d41',
              padding: '8px 12px',
              borderRadius: '4px',
              marginBottom: '16px',
              fontSize: '12px',
              border: '1px solid #d1d3d4'
            }}>
              🔍 Debug: Keypoints detected: {keypointsData.keypoints && keypointsData.keypoints.length > 0 ? 
                keypointsData.keypoints[0].filter(kp => kp[2] > 0.5).length : 0} | 
              High confidence: {keypointsData.keypoints && keypointsData.keypoints.length > 0 ? 
                keypointsData.keypoints[0].filter(kp => kp[2] > 0.8).length : 0}
            </div>
          )}
          
          <div className="video-controls" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
              {!isStreaming ? (
                <button
                  onClick={startStream}
                  disabled={!serverStatus}
                  className="btn btn-primary"
                  style={{
                    padding: '12px 24px',
                    backgroundColor: serverStatus ? '#28a745' : '#6c757d',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: serverStatus ? 'pointer' : 'not-allowed',
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  📹 Start Live Stream
                </button>
              ) : (
                <button
                  onClick={stopStream}
                  className="btn btn-secondary"
                  style={{
                    padding: '12px 24px',
                    backgroundColor: '#dc3545',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '16px'
                  }}
                >
                  🛑 Stop Stream
                </button>
              )}
              
              <button
                onClick={checkServerStatus}
                className="btn btn-outline"
                style={{
                  padding: '12px 24px',
                  backgroundColor: 'transparent',
                  color: '#007bff',
                  border: '2px solid #007bff',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '16px'
                }}
              >
                🔄 Refresh Status
              </button>
            </div>

            {isStreaming && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                  Pose Analysis Rate: Every {refreshRate} seconds
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.5"
                  value={refreshRate}
                  onChange={(e) => updateRefreshRate(parseFloat(e.target.value))}
                  style={{ width: '200px' }}
                />
                <div style={{ fontSize: '12px', color: '#6c757d', marginTop: '4px' }}>
                  Lower rates reduce server load • Last update: {lastUpdate || 'Never'}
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
            {isStreaming && serverStatus ? (
              <>
                <img
                  ref={videoRef}
                  src={`${API_CONFIG.BASE_URL}/api/video/stream`}
                  alt="Live video stream"
                  style={{
                    width: '100%',
                    height: 'auto',
                    maxHeight: '400px',
                    objectFit: 'contain'
                  }}
                  onError={(e) => {
                    console.error('Video stream error:', e);
                    setError('Video stream connection lost. Please check server status.');
                  }}
                />
                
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
                  {API_CONFIG.BASE_URL.replace('http://', '')}
                </div>
              </>
            ) : (
              <div style={{ 
                textAlign: 'center', 
                color: '#6c757d', 
                padding: '60px 20px',
                backgroundColor: '#f8f9fa',
                minHeight: '300px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {!serverStatus ? (
                  <>
                    <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>
                      🔌 Connecting to pose detection server...
                    </p>
                    <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>
                      Server: {API_CONFIG.BASE_URL}
                    </p>
                  </>
                ) : (
                  <>
                    <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>
                      📹 Click "Start Live Stream" to begin
                    </p>
                    <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>
                      Real-time pose detection from server camera
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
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
              <p>Start the live stream to see pose analysis</p>
              {isStreaming && (
                <p style={{ fontSize: '14px', marginTop: '8px' }}>
                  Waiting for pose data from server...
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoAnalysis;
