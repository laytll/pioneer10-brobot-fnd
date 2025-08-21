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
  const CONFIDENCE_THRESHOLD = 0.5; // hide joints/bones below this score
  const [hasFrame, setHasFrame] = useState(false);
  const [fps, setFps] = useState(0);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const pendingFrameRef = useRef(null); // { bitmap, kps, mirrored }
  const drawingRef = useRef(false);
  const lastDrawInfoRef = useRef({ dx: 0, dy: 0, dw: 0, dh: 0, iw: 0, ih: 0 });
  const defaultMirrored = true; // assume selfie mirroring by default unless server provides flag
  const latestCombinedKpsRef = useRef(null);
  const lastCombinedMetaAtRef = useRef(0);
  const lastCombinedFrameAtRef = useRef(0);
  const lastKnownMirroredRef = useRef(defaultMirrored);
  const videoFallbackActiveRef = useRef(false);
  const fpsTimesRef = useRef([]);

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

  const drawBitmap = useCallback((bitmap, kps, mirrored, isNewFrame = false) => {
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
    // Visual hint on new decoded frames
    if (isNewFrame) {
      ctx.save();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0, 200, 255, 0.6)';
      ctx.strokeRect(dx + 3, dy + 3, dw - 6, dh - 6);
      ctx.restore();
    }
    // Update FPS on new frames
    if (isNewFrame) {
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const times = fpsTimesRef.current;
      times.push(now);
      while (times.length && times[0] <= now - 1000) times.shift();
      setFps(times.length);
    }
    // Save draw metrics for overlay mapping
    lastDrawInfoRef.current = { dx, dy, dw, dh, iw, ih };

    // Draw overlay keypoints (shoulder, elbow, wrist)
    if (kps && Array.isArray(kps) && kps.length >= 11) {
      const { dx: ox, dy: oy, dw: ow, dh: oh, iw: sw, ih: sh } = lastDrawInfoRef.current;
      const s = Math.min(ow / sw, oh / sh);
      const flip = !!mirrored;
      const IDX = { L_SH: 5, R_SH: 6, L_EL: 7, R_EL: 8, L_WR: 9, R_WR: 10 };
      const inBounds = (x, y) => (
        x >= ox && x <= (ox + ow) && y >= oy && y <= (oy + oh)
      );
      const mapPt = (i) => {
        const kp = kps[i];
        if (!kp) return null;
        const c = kp[2] ?? 0;
        if (c < CONFIDENCE_THRESHOLD) return null;
        const xSrc = flip ? (sw - kp[0]) : kp[0];
        const ySrc = kp[1];
        const x = ox + xSrc * s;
        const y = oy + ySrc * s;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        if (!inBounds(x, y)) return null;
        return { x, y, c };
      };
      const L = { sh: mapPt(IDX.L_SH), el: mapPt(IDX.L_EL), wr: mapPt(IDX.L_WR) };
      const R = { sh: mapPt(IDX.R_SH), el: mapPt(IDX.R_EL), wr: mapPt(IDX.R_WR) };
      const drawBone = (a, b, color) => {
        if (!a || !b) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      };
      const drawJoint = (p, color) => {
        if (!p) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      };
      // Left (blue)
      drawBone(L.sh, L.el, 'rgba(0,123,255,0.9)');
      drawBone(L.el, L.wr, 'rgba(0,123,255,0.9)');
      drawJoint(L.sh, 'rgba(0,123,255,1)');
      drawJoint(L.el, 'rgba(0,123,255,1)');
      drawJoint(L.wr, 'rgba(0,123,255,1)');
      // Right (red)
      drawBone(R.sh, R.el, 'rgba(220,53,69,0.9)');
      drawBone(R.el, R.wr, 'rgba(220,53,69,0.9)');
      drawJoint(R.sh, 'rgba(220,53,69,1)');
      drawJoint(R.el, 'rgba(220,53,69,1)');
      drawJoint(R.wr, 'rgba(220,53,69,1)');
    }
    if (typeof bitmap.close === 'function') {
      try { bitmap.close(); } catch (e) {}
    }
  }, [ensureCanvasSize]);

  const scheduleDraw = useCallback(() => {
    if (drawingRef.current) return;
    drawingRef.current = true;
    requestAnimationFrame(() => {
      drawingRef.current = false;
      const pack = pendingFrameRef.current;
      if (pack && pack.bitmap) {
        pendingFrameRef.current = null;
  drawBitmap(pack.bitmap, pack.kps, pack.mirrored, !!pack.isNewFrame);
      }
    });
  }, [drawBitmap]);

  function base64ToBlob(b64, mime = 'image/jpeg') {
    try {
      if (typeof b64 !== 'string') return null;
      // Strip data URL prefix if present
      const commaIdx = b64.indexOf(',');
      let base64 = b64.startsWith('data:') && commaIdx !== -1 ? b64.slice(commaIdx + 1) : b64;
      // Remove whitespace/newlines
      base64 = base64.replace(/\s+/g, '');
      // URL-safe to standard base64
      base64 = base64.replace(/-/g, '+').replace(/_/g, '/');
      // Pad to multiple of 4
      const pad = base64.length % 4;
      if (pad) base64 = base64 + '='.repeat(4 - pad);
      const byteStr = atob(base64);
      const len = byteStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = byteStr.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    } catch (e) {
      return null;
    }
  }

  async function toImageBitmap(blob) {
    if (!blob) return null;
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(blob); } catch (_) { /* fallthrough */ }
    }
    // Fallback via HTMLImageElement
    try {
      const url = URL.createObjectURL(blob);
      const img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = (e) => rej(e);
        im.src = url;
      });
      // Draw to an offscreen canvas to get ImageBitmap-like source
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const cx = c.getContext('2d');
      cx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      // Some browsers support createImageBitmap from canvas
      if (typeof createImageBitmap === 'function') {
        try { return await createImageBitmap(c); } catch (_) { /* continue */ }
      }
      // As last resort, return the canvas itself (compatible with drawImage)
      return c;
    } catch (e) {
      return null;
    }
  }

  function extractBase64Frame(data) {
    if (!data || typeof data !== 'object') return null;
    const candidates = [
      data.frame,
      data.image,
      data.jpeg,
      data.jpg,
      data.frame_base64,
      data.frameB64,
      data.video_frame,
    ];
    for (const v of candidates) {
      if (typeof v === 'string' && v.length > 100) return v;
    }
    // Shallow scan nested objects by common keys
    for (const key of Object.keys(data)) {
      const v = data[key];
      if (v && typeof v === 'object') {
        for (const k of Object.keys(v)) {
          if (/^(frame|image|jpeg|jpg)$/i.test(k)) {
            const inner = v[k];
            if (typeof inner === 'string' && inner.length > 100) return inner;
          }
        }
      }
    }
    return null;
  }

  function extractBinaryFrame(data) {
    if (!data || typeof data !== 'object') return null;
    const candidates = [data.frame, data.image, data.jpeg, data.jpg, data.video_frame];
    for (const v of candidates) {
      if (v && (v instanceof ArrayBuffer || ArrayBuffer.isView(v))) return v;
    }
    return null;
  }

  // Subscribe to combined updates to get synchronized frames and meta (keypoints)
  const sourceCanvasRef = useRef(null); // keep last decoded frame for meta-only redraws
  const lastFrameSigRef = useRef(null);
  async function computeBlobSignature(blob) {
    try {
      const size = blob.size;
      if (size === 0) return '0';
      const sliceLen = Math.min(256, Math.floor(size / 8) || 1);
      const midStart = Math.max(0, Math.floor(size / 2) - Math.floor(sliceLen / 2));
      const tailStart = Math.max(0, size - sliceLen);
      const [h1, h2, h3] = await Promise.all([
        blob.slice(0, sliceLen).arrayBuffer(),
        blob.slice(midStart, midStart + sliceLen).arrayBuffer(),
        blob.slice(tailStart, tailStart + sliceLen).arrayBuffer(),
      ]);
      const hashChunk = (buf) => {
        const a = new Uint8Array(buf);
        let h = 2166136261 >>> 0; // FNV-1a
        for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619); }
        return h >>> 0;
      };
      const h = ((hashChunk(h1) * 31) ^ (hashChunk(h2) * 17) ^ hashChunk(h3)) >>> 0;
      return size.toString(16) + ':' + h.toString(16);
    } catch {
      return String(blob.size);
    }
  }

  const framesDecodedRef = useRef(0);
  const metasSeenRef = useRef(0);
  const [statsTick, setStatsTick] = useState(0);

  useEffect(() => {
    const ready = isStreaming && connectionStatus.connected && websocketService.isReady();
    if (!ready) return () => websocketService.unsubscribe('combined');

    const handleCombined = async (data) => {
      try {
        metasSeenRef.current += 1;
        const meta = data?.meta;
        let selectedKps = null;
        if (meta && typeof meta === 'object') {
          const task = meta.master_detections ? 'master_detections' : Object.keys(meta).find(k => Array.isArray(meta[k]?.keypoints));
          if (task) {
            const kpAll = Array.isArray(meta[task].keypoints) ? meta[task].keypoints : [];
            const scores = Array.isArray(meta[task].scores) ? meta[task].scores : null;
            let idx = 0;
            if (scores && scores.length === kpAll.length && scores.length > 0) {
              let max = -Infinity;
              for (let i = 0; i < scores.length; i++) { if (scores[i] > max) { max = scores[i]; idx = i; } }
            }
            selectedKps = kpAll.length ? kpAll[idx] : null;
          }
        }
        latestCombinedKpsRef.current = selectedKps;
        lastCombinedMetaAtRef.current = Date.now();

        // Prefer server-provided mirrored flag, else default
        const mirrored = typeof data?.mirrored === 'boolean' ? data.mirrored : defaultMirrored;
        lastKnownMirroredRef.current = mirrored;

        // Try base64 first, then binary. Honor explicit format hint when present.
        let blob = null;
        const fmt = typeof data?.format === 'string' ? data.format.toLowerCase() : '';
        const b64 = extractBase64Frame(data);
        if (b64 && (fmt.includes('base64') || fmt === '' || fmt.includes('jpeg'))) {
          blob = base64ToBlob(b64, 'image/jpeg');
        }
        if (!blob) {
          const bin = extractBinaryFrame(data);
          if (bin) blob = new Blob([bin], { type: 'image/jpeg' });
        }
        if (blob) {
          // better duplicate signature based on content slices
          lastFrameSigRef.current = await computeBlobSignature(blob);

          const bmp = await toImageBitmap(blob);
          if (bmp) {
            // Update retained canvas for meta-only redraws
            const sc = sourceCanvasRef.current || (sourceCanvasRef.current = document.createElement('canvas'));
            sc.width = bmp.width; sc.height = bmp.height;
            const scx = sc.getContext('2d');
            scx.drawImage(bmp, 0, 0);

            // Draw live using the freshly decoded ImageBitmap (smoother pipelines)
            pendingFrameRef.current = { bitmap: bmp, kps: selectedKps, mirrored, isNewFrame: true };
            scheduleDraw();
            if (!hasFrame) setHasFrame(true);
            onVideoError?.(null);
            lastCombinedFrameAtRef.current = Date.now();
            framesDecodedRef.current += 1;
          }
        } else {
          // No frame in this combined message; if we have a retained source, redraw with new keypoints
          const sc = sourceCanvasRef.current;
          if (sc) {
            pendingFrameRef.current = { bitmap: sc, kps: selectedKps, mirrored: lastKnownMirroredRef.current, isNewFrame: false };
            scheduleDraw();
          }
        }
        // trigger lightweight state tick for debug overlay
        if ((metasSeenRef.current + framesDecodedRef.current) % 5 === 0) {
          setStatsTick((t) => (t + 1) % 1000000);
        }
      } catch (e) {
        logger.warn('Combined handler error:', e);
      }
    };

    websocketService.subscribeToCombined(handleCombined);
    return () => websocketService.unsubscribe('combined', handleCombined);
  }, [isStreaming, connectionStatus.connected, scheduleDraw, hasFrame, onVideoError]);

  // Combined-only: no standalone video fallback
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

            <div style={{ position: 'absolute', top: 10, left: 10, color: '#fff', fontSize: 12, background: 'rgba(0,0,0,0.45)', padding: '4px 8px', borderRadius: 6 }}>
              {connectionStatus.connected ? '🟢' : '🔴'} {fps > 0 ? `${fps} fps` : '— fps'}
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
