import React from 'react';
import useRepCounter from '../hooks/useRepCounter';

export default function RepCounter({ initialTarget = 10, className = '', controller = null }) {
  // If a controller is provided (from useRepCounter), use it; otherwise create an internal one
  const internal = useRepCounter({ initialTarget });
  const ctrl = controller || internal;

  const { count, target, incrementTarget, decrementTarget, reset } = ctrl;

  return (
    <div className={`rep-counter ${className}`} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8}}>
      <div style={{fontSize: 18, fontWeight: 600}}>Reps</div>
      <div style={{fontSize: 48, fontWeight: 700}}>{count}</div>

      <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
        <button onClick={decrementTarget} aria-label="decrease target">-</button>
        <div style={{minWidth: 64, textAlign: 'center'}}>Target: {target}</div>
        <button onClick={incrementTarget} aria-label="increase target">+</button>
      </div>

      <div>
        <button onClick={reset}>Reset</button>
      </div>
    </div>
  );
}
