import React, { useState, useEffect, useCallback, useRef } from 'react';
import VideoFeedPanel from './VideoFeedPanel';
import AnalysisPanel from './AnalysisPanel';
import API_CONFIG from '../config/api';
import websocketService from '../services/websocketService';
import logger from '../utils/logger';
import { usePageVisibility } from '../hooks/usePageVisibility'; // Import the new hook

const BrobotDashboard = ({ exerciseType }) => {
  // Track whether connection listeners have been attached to avoid duplicates
  const listenersAttachedRef = useRef(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState(null);
  const [serverStatus, setServerStatus] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState({ connected: false });
  
  // Updated state to hold the new, richer analysis object
  const [analysisMetrics, setAnalysisMetrics] = useState(null);
  
  // State for the backend URL input
  const [backendUrlInput, setBackendUrlInput] = useState(API_CONFIG.BASE_URL);

  // Use the new hook to track page visibility
  const isPageVisible = usePageVisibility();

  // Updated callback to simply store the entire metrics object
  const updateAnalysisMetrics = useCallback((metrics) => {
    setAnalysisMetrics(metrics);
  }, []);

  const handleVideoError = useCallback((msg) => setError(msg), []);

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
  logger.error('Error checking server status:', err);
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
  logger.info('🔌 Connecting to WebSocket...');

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

  const startStream = async () => {
  logger.info('🚀 Starting WebSocket stream...');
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

    setIsStreaming(true);
    setError(null);
  logger.info('✅ WebSocket stream started successfully');
  };

  const stopStream = useCallback(() => {
    logger.info('🛑 Stopping WebSocket stream...');
    setIsStreaming(false);
    // Children will handle their own unsubscriptions
  }, []);

  // Handler to save the new backend URL
  const handleSaveBackendUrl = () => {
    localStorage.setItem('brobot:backendUrl', backendUrlInput);
    // Reload the page to apply the new settings everywhere
    window.location.reload();
  };

  // Effect to automatically stop the stream when the page is hidden
  useEffect(() => {
    if (!isPageVisible && isStreaming) {
      logger.warn('Tab is hidden, automatically stopping stream to save resources.');
      stopStream();
    }
  }, [isPageVisible, isStreaming, stopStream]);

  useEffect(() => {
    // Initialize WebSocket connection on component mount
    connectWebSocket();
    // Check server status
    checkServerStatus();
    return () => {
      // Cleanup on component unmount
  logger.debug('🧹 Cleaning up BrobotDashboard component...');
      websocketService.unsubscribeAll();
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
      className="brobot-dashboard"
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
              onMetrics={updateAnalysisMetrics}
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

          {/* Technical details from analysis - Updated to show new metrics */}
          {analysisMetrics && (
            <div
              style={{
                backgroundColor: '#f1f3f5',
                color: '#343a40',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #e9ecef',
                fontSize: 12,
                fontWeight: 'bold',
              }}
            >
              {/* {analysisMetrics.formScore != null && <span>Form Score: {analysisMetrics.formScore}</span>} */}
              {analysisMetrics.avgConfidence != null && (
                <span style={{ marginLeft: 8, fontWeight: 'normal', color: '#6c757d' }}>
                  Person Confidence: {analysisMetrics.avgConfidence.toFixed(2)*100}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Backend URL config and error display */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 200, justifyContent: 'flex-end' }}>
          {/* Backend URL Input */}
          <input
            type="text"
            value={backendUrlInput}
            onChange={(e) => setBackendUrlInput(e.target.value)}
            placeholder="http://localhost:5001"
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 4, border: '1px solid #ced4da', width: 180 }}
            title="Set backend server address"
          />
          <button 
            onClick={handleSaveBackendUrl} 
            style={{ fontSize: 12, padding: '6px 10px', cursor: 'pointer', border: '1px solid #007bff', background: '#e7f3ff', color: '#007bff', borderRadius: 4 }}
            title="Save and reload"
          >
            Save
          </button>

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
                marginLeft: 16,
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

export default BrobotDashboard;
