// Legacy variant retained for reference; main app uses src/components/VideoAnalysis.js
import KeypointAnalysis from '../KeypointAnalysis';
import useRepCounter from '../../hooks/useRepCounter';
import RepCounter from '../RepCounter';
import DebugOverlay from './DebugOverlay';
import API_CONFIG from '../../config/api';
import websocketService from '../../services/websocketService';

const VideoAnalysis = ({ exerciseType }) => {
  const videoRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [keypointsData, setKeypointsData] = useState(null);
  const [error, setError] = useState(null);
  const [serverStatus, setServerStatus] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState({ connected: false });
  const [lastUpdate, setLastUpdate] = useState(null);
  const [streamMode, setStreamMode] = useState('combined'); // 'poses', 'video', 'combined'
  const [frameData, setFrameData] = useState(null);
  const [latestPhase, setLatestPhase] = useState(null);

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

  // WebSocket connection and subscription management
  const connectWebSocket = useCallback(() => {
  // establish websocket listeners
    // Set up connection status listener
    websocketService.on('connection_status', (status) => {
      setConnectionStatus(status);
      if (!status.connected) {
        setError(`WebSocket disconnected: ${status.reason || 'Unknown reason'}`);
      } else {
        setError(null);
      }
    });

    // Set up connection error listener  
    websocketService.on('connection_error', (errorData) => {
      setError(`WebSocket connection failed: ${errorData.error}`);
    });

    // Connect to WebSocket server
    websocketService.connect();
  }, []);

  const handleCombinedData = useCallback((data) => {
  // received combined stream data
    // Update pose data
    if (data.poses && data.poses.length > 0) {
      const personData = data.poses[0]; // Get first person
      
      // Convert to the format expected by KeypointAnalysis
      const convertedKeypoints = [];
      const keypointNames = [
        'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
        'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
        'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
        'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
      ];
      
      const keypointArray = new Array(17);
      for (let i = 0; i < 17; i++) {
        const keypointName = keypointNames[i];
        if (personData.keypoints[keypointName]) {
          const kp = personData.keypoints[keypointName];
          keypointArray[i] = [kp.x, kp.y, kp.confidence];
        } else {
          keypointArray[i] = [0, 0, 0];
        }
      }
      
      convertedKeypoints.push(keypointArray);
      
      const convertedData = {
        success: true,
        keypoints: convertedKeypoints,
        keypoint_names: keypointNames,
        people_detected: data.people_detected,
        detection_confidence: personData.confidence,
        bbox: personData.bbox,
        timestamp: data.timestamp
      };
      
      setKeypointsData(convertedData);
    } else {
      // No people detected
      setKeypointsData({
        success: true,
        keypoints: [],
        people_detected: 0,
        timestamp: data.timestamp
      });
    }
    
    // Update video frame data
    if (data.frame) {
      setFrameData(`data:image/jpeg;base64,${data.frame}`);
    }
    
  setLastUpdate(new Date().toLocaleTimeString());
  setError(null);
  }, []);

  const handlePoseData = useCallback((data) => {
  // received pose-only data
    if (data.poses && data.poses.length > 0) {
      const personData = data.poses[0];
      
      // Convert pose data (same logic as combined)
      const convertedKeypoints = [];
      const keypointNames = [
        'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
        'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
        'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
        'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
      ];
      
      const keypointArray = new Array(17);
      for (let i = 0; i < 17; i++) {
        const keypointName = keypointNames[i];
        if (personData.keypoints[keypointName]) {
          const kp = personData.keypoints[keypointName];
          keypointArray[i] = [kp.x, kp.y, kp.confidence];
        } else {
          keypointArray[i] = [0, 0, 0];
        }
      }
      
      convertedKeypoints.push(keypointArray);
      
      const convertedData = {
        success: true,
        keypoints: convertedKeypoints,
        keypoint_names: keypointNames,
        people_detected: data.people_detected,
        detection_confidence: personData.confidence,
        bbox: personData.bbox,
        timestamp: data.timestamp
      };
      
      setKeypointsData(convertedData);
    } else {
      setKeypointsData({
        success: true,
        keypoints: [],
        people_detected: 0,
        timestamp: data.timestamp
      });
    }
    
    setLastUpdate(new Date().toLocaleTimeString());
    setError(null);
  }, []);

  const handleVideoData = useCallback((data) => {
  // received video frame
    if (data.frame) {
      setFrameData(`data:image/jpeg;base64,${data.frame}`);
    }
    
    setLastUpdate(new Date().toLocaleTimeString());
  }, []);

  const startStream = async () => {
  // start websocket stream
    // Check server status first
    const serverOk = await checkServerStatus();
    if (!serverOk) {
      setError('Cannot connect to server - please check server status');
      return;
    }
    
    // Connect WebSocket if not already connected
    if (!websocketService.isReady()) {
      connectWebSocket();
      
      // Wait a bit for connection to establish
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      if (!websocketService.isReady()) {
        setError('Failed to establish WebSocket connection');
        return;
      }
    }
    
    // Subscribe to the selected stream mode
  // subscribe to selected stream mode
    
    if (streamMode === 'combined') {
      websocketService.subscribeToCombined(handleCombinedData);
    } else if (streamMode === 'poses') {
      websocketService.subscribeToPoses(handlePoseData);
    } else if (streamMode === 'video') {
      websocketService.subscribeToVideo(handleVideoData);
    }
    
  setIsStreaming(true);
  setError(null);
  };

  const stopStream = () => {
  // stop websocket stream
    setIsStreaming(false);
    setKeypointsData(null);
    setFrameData(null);
    setLastUpdate(null);
    
    // Unsubscribe from WebSocket events
    websocketService.unsubscribeAll();
    
  };

  const changeStreamMode = (newMode) => {
  // change stream mode
    if (isStreaming) {
      // Unsubscribe from current mode
      websocketService.unsubscribe(streamMode);
      
      // Subscribe to new mode
      if (newMode === 'combined') {
        websocketService.subscribeToCombined(handleCombinedData);
      } else if (newMode === 'poses') {
        websocketService.subscribeToPoses(handlePoseData);
      } else if (newMode === 'video') {
        websocketService.subscribeToVideo(handleVideoData);
      }
    }
    
  setStreamMode(newMode);
  };

  useEffect(() => {
    // Initialize WebSocket connection on component mount
    connectWebSocket();
    
    // Check server status
    checkServerStatus();
    
    return () => {
    // Cleanup on component unmount
      websocketService.unsubscribeAll();
      websocketService.disconnect();
    };
  }, [connectWebSocket, checkServerStatus]);

  // Rep counter controller lifted to top-level so it can be rendered persistently
  const repController = useRepCounter({ initialTarget: 10 });

  // callback used by KeypointAnalysis to publish phase updates for the overlay
  const onPhaseComputed = React.useCallback((phase) => {
    setLatestPhase(phase);
  }, [setLatestPhase]);

  return (
    <div className="video-analysis">
      <div className="layout">
        <div className="panel">
          <h2>🎥 Live Video Stream</h2>
          
          {/* Server Status */}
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
              ✅ HTTP Server: {serverStatus.model} | People: {serverStatus.people_detected}
              {keypointsData && keypointsData.detection_confidence && (
                <span> | Detection: {(keypointsData.detection_confidence * 100).toFixed(1)}%</span>
              )}
            </div>
          )}

          {/* WebSocket Status */}
          <div style={{
            backgroundColor: connectionStatus.connected ? '#d4edda' : '#f8d7da',
            color: connectionStatus.connected ? '#155724' : '#721c24',
            padding: '8px 12px',
            borderRadius: '4px',
            marginBottom: '16px',
            fontSize: '14px',
            border: connectionStatus.connected ? '1px solid #c3e6cb' : '1px solid #f5c6cb'
          }}>
            {connectionStatus.connected ? '🟢 WebSocket Connected' : '🔴 WebSocket Disconnected'}
            {connectionStatus.connected && (
              <>
                {serverStatus?.websocket_clients && (
                  <span> | Clients: {serverStatus.websocket_clients.total}</span>
                )}
                <span> | Mode: {streamMode.toUpperCase()}</span>
              </>
            )}
          </div>
          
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

            {/* Stream Mode Selection */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
                🎛️ Stream Mode: {streamMode.toUpperCase()}
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => changeStreamMode('combined')}
                  disabled={!connectionStatus.connected}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: streamMode === 'combined' ? '#007bff' : '#f8f9fa',
                    color: streamMode === 'combined' ? 'white' : '#495057',
                    border: '1px solid #dee2e6',
                    borderRadius: '6px',
                    cursor: connectionStatus.connected ? 'pointer' : 'not-allowed',
                    fontSize: '14px'
                  }}
                >
                  📦 Combined (Video + Poses)
                </button>
                <button
                  onClick={() => changeStreamMode('poses')}
                  disabled={!connectionStatus.connected}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: streamMode === 'poses' ? '#007bff' : '#f8f9fa',
                    color: streamMode === 'poses' ? 'white' : '#495057',
                    border: '1px solid #dee2e6',
                    borderRadius: '6px',
                    cursor: connectionStatus.connected ? 'pointer' : 'not-allowed',
                    fontSize: '14px'
                  }}
                >
                  🤸 Poses Only
                </button>
                <button
                  onClick={() => changeStreamMode('video')}
                  disabled={!connectionStatus.connected}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: streamMode === 'video' ? '#007bff' : '#f8f9fa',
                    color: streamMode === 'video' ? 'white' : '#495057',
                    border: '1px solid #dee2e6',
                    borderRadius: '6px',
                    cursor: connectionStatus.connected ? 'pointer' : 'not-allowed',
                    fontSize: '14px'
                  }}
                >
                  📹 Video Only
                </button>
              </div>
              <div style={{ fontSize: '12px', color: '#666', marginTop: '8px' }}>
                🚀 WebSocket Real-time (~30 FPS) • Last update: {lastUpdate || 'Never'}
                {serverStatus?.websocket_clients && (
                  <span> • Active clients: {serverStatus.websocket_clients.total}</span>
                )}
              </div>
            </div>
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
            {isStreaming && connectionStatus.connected ? (
              <>
                {/* Video display - prioritize WebSocket frames, fallback to MJPEG */}
                {(streamMode === 'combined' || streamMode === 'video') && frameData ? (
                  <img
                    ref={videoRef}
                    src={frameData}
                    alt="WebSocket video stream"
                    style={{
                      width: '100%',
                      height: 'auto',
                      maxHeight: '400px',
                      objectFit: 'contain'
                    }}
                    onError={(e) => {
                      console.error('WebSocket video error:', e);
                      setError('WebSocket video display error.');
                    }}
                  />
                ) : streamMode === 'poses' ? (
                  // Poses-only mode - show placeholder or use MJPEG stream
                  <div style={{ 
                    textAlign: 'center', 
                    color: '#fff', 
                    padding: '60px 20px',
                    minHeight: '300px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <p style={{ fontSize: '18px', marginBottom: '10px' }}>
                      🤸 Poses-Only Mode
                    </p>
                    <p style={{ fontSize: '14px', color: '#ccc' }}>
                      Receiving pose data without video frames
                    </p>
                  </div>
                ) : (
                  // Fallback to MJPEG stream if WebSocket frames not available
                  <img
                    ref={videoRef}
                    src={`${API_CONFIG.BASE_URL}/api/video/stream`}
                    alt="MJPEG fallback stream"
                    style={{
                      width: '100%',
                      height: 'auto',
                      maxHeight: '400px',
                      objectFit: 'contain'
                    }}
                    onError={(e) => {
                      console.error('MJPEG fallback error:', e);
                      setError('Video stream connection lost. Please check server status.');
                    }}
                  />
                )}
                
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  left: '10px',
                  backgroundColor: connectionStatus.connected ? 'rgba(34, 197, 94, 0.8)' : 'rgba(220, 53, 69, 0.8)',
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  {connectionStatus.connected ? '🟢 WebSocket' : '🔴 MJPEG'} LIVE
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
                  {streamMode.toUpperCase()} | {API_CONFIG.BASE_URL.replace('http://', '')}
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
                ) : !connectionStatus.connected ? (
                  <>
                    <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>
                      🔌 WebSocket not connected
                    </p>
                    <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>
                      Check network connection and server status
                    </p>
                  </>
                ) : (
                  <>
                    <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>
                      📹 Click "Start Live Stream" to begin
                    </p>
                    <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>
                      Real-time pose detection via WebSocket
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="panel" style={{ position: 'relative' }}>
          <h2>📊 Live Analysis Results</h2>

          <div style={{ position: 'absolute', top: 12, right: 12 }}>
            <div style={{ width: 220 }}>
              <div style={{ position: 'sticky', top: 12 }}>
                <RepCounter controller={repController} />
              </div>
            </div>
          </div>

          {keypointsData ? (
            <KeypointAnalysis data={keypointsData} exerciseType={exerciseType} repController={repController} onPhaseComputed={onPhaseComputed} />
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
  <DebugOverlay phase={latestPhase} count={repController.count} />
      </div>
    </div>
  );
};

export default VideoAnalysis;
