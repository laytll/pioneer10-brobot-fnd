import React, { useState } from 'react';

export default function DebugOverlay({ phase = null, count = null, visible: visibleProp = true }) {
  const [visible, setVisible] = useState(visibleProp);

  if (!visible) return (
    <div style={{ position: 'fixed', right: 12, bottom: 12, zIndex: 9999 }}>
      <button onClick={() => setVisible(true)} style={{ padding: '6px 10px' }}>Show debug</button>
    </div>
  );

  return (
    <div style={{
      position: 'fixed',
      right: 12,
      bottom: 12,
      zIndex: 9999,
      background: 'rgba(0,0,0,0.7)',
      color: 'white',
      padding: '10px 12px',
      borderRadius: 8,
      minWidth: 160,
      boxShadow: '0 6px 18px rgba(0,0,0,0.2)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong style={{ fontSize: 14 }}>Debug</strong>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setVisible(false)} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'white', padding: '2px 6px', borderRadius: 4 }}>Hide</button>
        </div>
      </div>

      <div style={{ fontSize: 13, marginBottom: 6 }}><strong>Phase:</strong> {phase || '—'}</div>
      <div style={{ fontSize: 13 }}><strong>Count:</strong> {typeof count === 'number' ? count : '—'}</div>
    </div>
  );
}
