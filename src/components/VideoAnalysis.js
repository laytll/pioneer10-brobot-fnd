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
    <div className="video-analysis">
      <div className="layout">
        <VideoFeedPanel
          isStreaming={isStreaming}
          connectionStatus={connectionStatus}
          serverStatus={serverStatus}
          error={error}
          onStartStream={startStream}
          onStopStream={stopStream}
          onRefreshStatus={checkServerStatus}
          onVideoError={(msg) => setError(msg)}
        />

        <AnalysisPanel exerciseType={exerciseType} isStreaming={isStreaming} />
      </div>
    </div>
  );
};

export default VideoAnalysis;
