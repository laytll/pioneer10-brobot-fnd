import React from 'react';
import API_CONFIG from '../config/api';
import websocketService from '../services/websocketService';
import { useEffect, useState, useCallback } from 'react';

const VideoFeedPanel = React.memo(function VideoFeedPanel({
  isStreaming,
  connectionStatus,
  serverStatus,
  // Parent-level error and callbacks
  error,
  onStartStream,
  onStopStream,
  onRefreshStatus,
  onVideoError,
}) {
  const [localFrame, setLocalFrame] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  const handleVideoData = useCallback((data) => {
    if (data?.frame) {
      setLocalFrame(`data:image/jpeg;base64,${data.frame}`);
      setLastUpdate(new Date().toLocaleTimeString());
  // Clear any prior transient video errors once frames are flowing
  onVideoError?.(null);
    }
  }, []);

  useEffect(() => {
    if (isStreaming && connectionStatus.connected) {
      websocketService.subscribeToVideo(handleVideoData);
      return () => {
        websocketService.unsubscribe('video');
      };
    }
    // If not streaming or not connected, ensure any stale subscription is cleared
    websocketService.unsubscribe('video');
    return undefined;
  }, [isStreaming, connectionStatus.connected, handleVideoData]);
  return (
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
          ✅ HTTP Server: {serverStatus.model} | People: {serverStatus.people_detected}
        </div>
      )}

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
          </>
        )}
      </div>

      <div className="video-controls" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          {!isStreaming ? (
            <button
              onClick={onStartStream}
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
              onClick={onStopStream}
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
            onClick={() => { onVideoError?.(null); onRefreshStatus?.(); }}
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

        <div style={{ fontSize: '12px', color: '#666', marginTop: '8px' }}>
          🚀 WebSocket Real-time (~30 FPS) • Last update: {lastUpdate || 'Never'}
          {serverStatus?.websocket_clients && (
            <span> • Active clients: {serverStatus.websocket_clients.total}</span>
          )}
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
      {localFrame ? (
              <img
        src={localFrame}
                alt="WebSocket video stream"
                style={{ width: '100%', height: 'auto', maxHeight: '400px', objectFit: 'contain' }}
                onError={(e) => {
                  console.error('WebSocket video error:', e);
                  onVideoError?.('WebSocket video display error.');
                }}
              />
      ) : (
              <div style={{
                width: '100%', maxHeight: '400px', minHeight: '300px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#adb5bd', background: '#111'
              }}>
                Waiting for first WebSocket frame...
              </div>
            )}

            <div style={{
              position: 'absolute', top: '10px', left: '10px',
              backgroundColor: connectionStatus.connected ? 'rgba(34, 197, 94, 0.8)' : 'rgba(220, 53, 69, 0.8)',
              color: 'white', padding: '4px 8px', borderRadius: '4px', fontSize: '12px',
              display: 'flex', alignItems: 'center', gap: '4px'
            }}>
              {connectionStatus.connected ? '🟢 WebSocket' : '🔴 MJPEG'} LIVE
            </div>

            <div style={{
              position: 'absolute', top: '10px', right: '10px',
              backgroundColor: 'rgba(0, 123, 255, 0.8)', color: 'white',
              padding: '4px 8px', borderRadius: '4px', fontSize: '12px'
            }}>
              {API_CONFIG.BASE_URL.replace('http://', '')}
            </div>
          </>
        ) : (
          <div style={{
            textAlign: 'center', color: '#6c757d', padding: '60px 20px',
            backgroundColor: '#f8f9fa', minHeight: '300px', display: 'flex',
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
    </div>
  );
});

export default VideoFeedPanel;
