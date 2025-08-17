import React, { useState, useEffect, useCallback, useRef } from 'react';
import VideoFeedPanel from './VideoFeedPanel';
import AnalysisPanel from './AnalysisPanel';
import API_CONFIG from '../config/api';
import websocketService from '../services/websocketService';

const VideoAnalysis = ({ exerciseType }) => {
  // Track whether connection listeners have been attached to avoid duplicates
  const listenersAttachedRef = useRef(false);
  const [isStreaming, setIsStreaming] = useState(false);
  // Keypoints are now handled entirely in AnalysisPanel
  const [error, setError] = useState(null);
  const [serverStatus, setServerStatus] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState({ connected: false });
  const [analysisMetrics, setAnalysisMetrics] = useState({ quality: null, avgConfidence: null });
  const handleVideoError = useCallback((msg) => setError(msg), []);
  // No lastUpdate tracking at parent level
  // Stream mode selection removed; panels subscribe to their own streams
  // frameData moved into VideoFeedPanel local state

  // Keypoint conversion handled within AnalysisPanel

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
    if (listenersAttachedRef.current) {
      // Already wired; ensure connection
      if (!websocketService.isReady()) websocketService.connect();
      return;
    }
    console.log('🔌 Connecting to WebSocket...');

    websocketService.on('connection_status', (status) => {
      setConnectionStatus(status);
      if (!status.connected) {
        setError(`WebSocket disconnected: ${status.reason || 'Unknown reason'}`);
      } else {
        setError(null);
      }
    });

    websocketService.on('connection_error', (errorData) => {
      setError(`WebSocket connection failed: ${errorData.error}`);
    });

    websocketService.connect();
    listenersAttachedRef.current = true;
  }, []);

  const waitForReady = useCallback(async (maxMs = 4000) => {
    connectWebSocket();
    const start = Date.now();
    while (!websocketService.isReady() && Date.now() - start < maxMs) {
      // wait 100ms between checks
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 100));
    }
    return websocketService.isReady();
  }, [connectWebSocket]);

  // Child panels subscribe directly; keep lastUpdate for status if needed

  const startStream = async () => {
    console.log('🚀 Starting WebSocket stream...');
    const serverOk = await checkServerStatus();
    if (!serverOk) {
      setError('Cannot connect to server - please check server status');
      return;
    }

    const ready = await waitForReady(4000);
    if (!ready) {
      setError('Failed to establish WebSocket connection');
      return;
    }

  // Children will subscribe individually; just mark streaming on

    setIsStreaming(true);
    setError(null);
    console.log('✅ WebSocket stream started successfully');
  };

  const stopStream = () => {
    console.log('🛑 Stopping WebSocket stream...');
    
    setIsStreaming(false);
  // No parent-level keypoints/lastUpdate to clear
    
  // Children will handle their own unsubscriptions; ensure global cleanup
  websocketService.unsubscribe('video');
  websocketService.unsubscribe('poses');
    
    console.log('✅ WebSocket stream stopped');
  };

  // Stream mode no-op retained for backward compatibility with props
  const changeStreamMode = () => {};

  useEffect(() => {
    // Initialize WebSocket connection on component mount
    connectWebSocket();
    
    // Check server status
    checkServerStatus();
    
    return () => {
      // Cleanup on component unmount
      console.log('🧹 Cleaning up VideoAnalysis component...');
      websocketService.unsubscribeAll();
      // remove internal event listeners if available
      if (typeof websocketService.off === 'function') {
        websocketService.off('connection_status');
        websocketService.off('connection_error');
      }
      websocketService.disconnect();
      listenersAttachedRef.current = false;
    };
  }, [connectWebSocket, checkServerStatus]);

  return (
    <div
      className="video-analysis"
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw' }}
    >
      {/* Top content area: analysis (left) and video (right) */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left vertical analysis bar */}
        <div
          style={{
            width: 560,
            flex: '0 0 560px',
            boxSizing: 'border-box',
            borderRight: '1px solid #e9ecef',
            background: '#f8f9fa',
            overflow: 'auto',
          }}
        >
          <div style={{ padding: 16 }}>
            <AnalysisPanel
              exerciseType={exerciseType}
              isStreaming={isStreaming}
              onMetrics={(m) => setAnalysisMetrics(m || { quality: null, avgConfidence: null })}
            />
          </div>
        </div>

        {/* Right video area */}
        <div style={{ flex: 1, background: '#000', position: 'relative' }}>
          <VideoFeedPanel
            isStreaming={isStreaming}
            connectionStatus={connectionStatus}
            serverStatus={serverStatus}
            onVideoError={handleVideoError}
          />
        </div>
      </div>

      {/* Bottom bar: stream controls and information */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: '12px 16px',
          borderTop: '1px solid #dee2e6',
          background: '#fff',
        }}
      >
        {/* Left cluster: controls */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {!isStreaming ? (
            <button
              onClick={startStream}
              disabled={!serverStatus}
              style={{
                padding: '10px 16px',
                backgroundColor: serverStatus ? '#28a745' : '#6c757d',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                cursor: serverStatus ? 'pointer' : 'not-allowed',
                fontSize: 14,
              }}
            >
              📹 Start Live Stream
            </button>
          ) : (
            <button
              onClick={stopStream}
              style={{
                padding: '10px 16px',
                backgroundColor: '#dc3545',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              🛑 Stop Stream
            </button>
          )}

          <button
            onClick={checkServerStatus}
            style={{
              padding: '10px 16px',
              backgroundColor: 'transparent',
              color: '#007bff',
              border: '2px solid #007bff',
              borderRadius: 6,
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            🔄 Refresh Status
          </button>
        </div>

  {/* Middle: status summary */}
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <div
            style={{
              backgroundColor: serverStatus ? '#d4edda' : '#f8d7da',
              color: serverStatus ? '#155724' : '#721c24',
              padding: '6px 10px',
              borderRadius: 6,
              border: `1px solid ${serverStatus ? '#c3e6cb' : '#f5c6cb'}`,
              fontSize: 12,
            }}
          >
            {serverStatus ? (
              <>
                ✅ HTTP Server: {serverStatus.model} • People: {serverStatus.people_detected}
              </>
            ) : (
              <>🔌 Server unavailable: {API_CONFIG.BASE_URL}</>
            )}
          </div>

          <div
            style={{
              backgroundColor: connectionStatus.connected ? '#d4edda' : '#f8d7da',
              color: connectionStatus.connected ? '#155724' : '#721c24',
              padding: '6px 10px',
              borderRadius: 6,
              border: `1px solid ${connectionStatus.connected ? '#c3e6cb' : '#f5c6cb'}`,
              fontSize: 12,
            }}
          >
            {connectionStatus.connected ? (
              <>
                🟢 WebSocket Connected{serverStatus?.websocket_clients ? ` • Clients: ${serverStatus.websocket_clients.total}` : ''}
              </>
            ) : (
              <>🔴 WebSocket Disconnected</>
            )}
          </div>

          {/* Technical details from analysis */}
          {(analysisMetrics.quality || analysisMetrics.avgConfidence != null) && (
            <div
              style={{
                backgroundColor: '#f1f3f5',
                color: '#343a40',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #e9ecef',
                fontSize: 12,
              }}
            >
              {analysisMetrics.quality && <span>Quality: {analysisMetrics.quality}</span>}
              {analysisMetrics.avgConfidence != null && (
                <span style={{ marginLeft: 8 }}>
                  Avg Conf: {analysisMetrics.avgConfidence.toFixed(2)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: error if any */}
        <div style={{ minWidth: 200, textAlign: 'right' }}>
          {error && (
            <div
              style={{
                backgroundColor: '#f8d7da',
                color: '#721c24',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #f5c6cb',
                display: 'inline-block',
                fontSize: 12,
              }}
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoAnalysis;
