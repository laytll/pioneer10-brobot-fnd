import React from 'react';
import API_CONFIG from '../config/api';
import websocketService from '../services/websocketService';
import { useEffect, useState, useCallback, useRef } from 'react';
import logger from '../utils/logger';

const VideoFeedPanel = React.memo(function VideoFeedPanel({
  isStreaming,
  connectionStatus,
  serverStatus,
  // callbacks
  onVideoError,
}) {
  const [hasFrame, setHasFrame] = useState(false);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const pendingBitmapRef = useRef(null);
  const drawingRef = useRef(false);

  const ensureCanvasSize = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const w = container.clientWidth || 0;
    const h = container.clientHeight || 0;
    if ((w && h) && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  }, []);

  useEffect(() => {
    ensureCanvasSize();
    const onResize = () => ensureCanvasSize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [ensureCanvasSize]);

  const drawBitmap = useCallback((bitmap) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ensureCanvasSize();
    const ctx = canvas.getContext('2d');
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = bitmap.width;
    const ih = bitmap.height;
    // contain fit
    const scale = Math.min(cw / iw, ch / ih);
    const dw = Math.max(1, Math.floor(iw * scale));
    const dh = Math.max(1, Math.floor(ih * scale));
    const dx = Math.floor((cw - dw) / 2);
    const dy = Math.floor((ch - dh) / 2);
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(bitmap, dx, dy, dw, dh);
    if (typeof bitmap.close === 'function') {
      try { bitmap.close(); } catch (e) {}
    }
  }, [ensureCanvasSize]);

  const scheduleDraw = useCallback(() => {
    if (drawingRef.current) return;
    drawingRef.current = true;
    requestAnimationFrame(() => {
      drawingRef.current = false;
      const bmp = pendingBitmapRef.current;
      if (bmp) {
        pendingBitmapRef.current = null;
        drawBitmap(bmp);
      }
    });
  }, [drawBitmap]);

  function base64ToBlob(b64, mime = 'image/jpeg') {
    try {
      const byteStr = atob(b64);
      const len = byteStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = byteStr.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch (e) {
      return null;
    }
  }

  const handleVideoData = useCallback(async (data) => {
    if (!data?.frame) return;
    const blob = base64ToBlob(data.frame, 'image/jpeg');
    if (!blob) return;
    try {
      const bmp = await createImageBitmap(blob);
      pendingBitmapRef.current = bmp;
      scheduleDraw();
      if (!hasFrame) setHasFrame(true);
      // Clear any prior transient video errors once frames are flowing
      onVideoError?.(null);
    } catch (e) {
      logger.warn('WebSocket video decode error:', e);
    }
  }, [scheduleDraw, hasFrame, onVideoError]);

  useEffect(() => {
    const ready = isStreaming && connectionStatus.connected && websocketService.isReady();
    if (ready) {
      websocketService.subscribeToVideo(handleVideoData);
      return () => websocketService.unsubscribe('video');
    }
    return () => websocketService.unsubscribe('video');
  }, [isStreaming, connectionStatus.connected, handleVideoData]);
  return (
    <div ref={containerRef} className="video-container" style={{ position: 'relative', width: '100%', height: '100%' }}>
    {isStreaming && connectionStatus.connected ? (
          <>
      {hasFrame ? (
              <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block', background: '#000' }} />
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
