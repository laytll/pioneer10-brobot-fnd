import React from 'react';
import API_CONFIG from '../config/api';
import websocketService from '../services/websocketService';
import { useEffect, useState, useCallback } from 'react';

const VideoFeedPanel = React.memo(function VideoFeedPanel({
  isStreaming,
  connectionStatus,
  serverStatus,
  // callbacks
  onVideoError,
}) {
  const [localFrame, setLocalFrame] = useState(null);

  const handleVideoData = useCallback((data) => {
    if (data?.frame) {
      setLocalFrame(`data:image/jpeg;base64,${data.frame}`);
      // Clear any prior transient video errors once frames are flowing
      onVideoError?.(null);
    }
  }, [onVideoError]);

  useEffect(() => {
    const ready = isStreaming && connectionStatus.connected && websocketService.isReady();
    if (ready) {
      websocketService.subscribeToVideo(handleVideoData);
      return () => websocketService.unsubscribe('video');
    }
    return () => websocketService.unsubscribe('video');
  }, [isStreaming, connectionStatus.connected, handleVideoData]);
  return (
    <div className="video-container" style={{ position: 'relative', width: '100%', height: '100%' }}>
    {isStreaming && connectionStatus.connected ? (
          <>
      {localFrame ? (
              <img
        src={localFrame}
                alt="WebSocket video stream"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                onError={(e) => {
                  console.error('WebSocket video error:', e);
                  onVideoError?.('WebSocket video display error.');
                }}
              />
      ) : (
              <div style={{
                width: '100%', height: '100%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#adb5bd', background: '#111'
              }}>
                Waiting for first WebSocket frame...
              </div>
            )}

            <div style={{ position: 'absolute', top: 10, left: 10, color: '#fff', fontSize: 12 }}>
              {connectionStatus.connected ? '🟢 WebSocket LIVE' : '🔴 Waiting'}
            </div>
          </>
        ) : (
          <div style={{
            textAlign: 'center', color: '#6c757d', padding: '60px 20px',
            backgroundColor: '#000', height: '100%', display: 'flex',
            flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
          }}>
            {!serverStatus ? (
              <>
                <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>🔌 Connecting to pose detection server...</p>
                <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>Server: {API_CONFIG.BASE_URL}</p>
              </>
            ) : !connectionStatus.connected ? (
              <>
                <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>🔌 WebSocket not connected</p>
                <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>Check network connection and server status</p>
              </>
            ) : (
              <>
                <p style={{ margin: '0 0 16px 0', fontSize: '18px' }}>📹 Click "Start Live Stream" to begin</p>
                <p style={{ margin: 0, fontSize: '14px', color: '#999' }}>Real-time pose detection via WebSocket</p>
              </>
            )}
          </div>
    )}
  </div>
  );
});

export default VideoFeedPanel;
