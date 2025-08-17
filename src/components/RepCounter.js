import React from 'react';
import useRepCounter from '../hooks/useRepCounter';

export default function RepCounter({ initialTarget = 10, className = '', controller = null }) {
  // If a controller is provided (from useRepCounter), use it; otherwise create an internal one
  const internal = useRepCounter({ initialTarget });
  const ctrl = controller || internal;

  const { count, target, incrementTarget, decrementTarget, reset } = ctrl;

  return (
    <div
      className={`rep-counter ${className}`}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}
    >
      <div style={{ fontSize: 24, fontWeight: 800 }}>Reps</div>
      <div style={{ fontSize: 192, lineHeight: 1, fontWeight: 900 }}>{count}</div>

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
        <div style={{ minWidth: 180, textAlign: 'center', fontSize: 24, fontWeight: 700 }}>
          Target: {target}
        </div>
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

      <div>
        <button
          onClick={reset}
          style={{
            padding: '14px 24px',
            fontSize: 24,
            fontWeight: 700,
            borderRadius: 14,
            border: '3px solid #dee2e6',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
