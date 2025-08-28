import React from 'react';
import useRepCounter from '../hooks/useRepCounter';

export default function RepCounter({ initialTarget = 10, className = '', controller = null }) {
  // If a controller is provided (from useRepCounter), use it; otherwise create an internal one
  const internal = useRepCounter({ initialTarget });
  const ctrl = controller || internal;

  const { count, target, incrementTarget, decrementTarget, reset } = ctrl;

  // Visual state based on proximity to target
  const delta = target - count;
  const isMet = delta <= 0;
  const isClose = !isMet && delta <= 2; // within 2 reps
  const accent = isMet ? '#28a745' : isClose ? '#ff9800' : '#212529';
  const ringColor = isMet ? '#28a745' : isClose ? '#ff9800' : '#dee2e6';
  const glow = isMet
    ? '0 0 0 10px rgba(40,167,69,0.18)'
    : isClose
    ? '0 0 0 10px rgba(255,152,0,0.15)'
    : 'none';
  const progress = Math.max(0, Math.min(1, count / Math.max(1, target)));

  return (
    <div
      className={`rep-counter ${className}`}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}
    >
      {/* Fixed-size circular counter to avoid layout shift */}
      <div style={{
        width: 220,
        height: 220,
        borderRadius: 110,
        border: `8px solid ${ringColor}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: glow,
        background: '#fff',
      }}>
        <div style={{ fontSize: 160, lineHeight: 1, fontWeight: 900, color: accent }}>{count}</div>
      </div>

      {/* Subtle progress bar */}
      <div style={{ width: 320, height: 10, background: '#f1f3f5', borderRadius: 6, overflow: 'hidden', border: '1px solid #e9ecef' }}>
        <div style={{ width: `${progress * 100}%`, height: '100%', background: accent, transition: 'width 120ms ease-out' }} />
      </div>

      {/* Caption */}
      <div style={{ minHeight: 28, fontSize: 26, color: isMet ? '#28a745' : isClose ? '#ff9800' : '#6c757d', fontWeight: 700 }}>
        {isMet ? 'Target met ✅' : isClose ? `${delta} to go` : `Target: ${target}`}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <button
          onClick={decrementTarget}
          aria-label="decrease target"
          style={{
            padding: '14px 20px',
            minWidth: 96,
            height: 112,
            fontSize: 56,
            fontWeight: 800,
            borderRadius: 14,
            border: '3px solid #dee2e6',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          −
        </button>
        <button
          onClick={reset}
          style={{
            padding: '14px 24px',
            minWidth: 180,
            height: 112,
            fontSize: 28,
            fontWeight: 800,
            borderRadius: 14,
            border: '3px solid #dee2e6',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
        <button
          onClick={incrementTarget}
          aria-label="increase target"
          style={{
            padding: '14px 20px',
            minWidth: 96,
            height: 112,
            fontSize: 56,
            fontWeight: 800,
            borderRadius: 14,
            border: '3px solid #dee2e6',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          +
        </button>
      </div>

    </div>
  );
}
