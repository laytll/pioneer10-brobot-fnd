import React from 'react';

const RepProgressBar = ({ angle, config, title }) => {
  const MAX_ANGLE = 180;
  const safeAngle = typeof angle === 'number' ? Math.min(Math.max(angle, 0), MAX_ANGLE) : 0;
  const progressPercent = (safeAngle / MAX_ANGLE) * 100;

  // Shared container + bar styles (we are not using Tailwind so define explicitly)
  const wrapperStyle = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 };
  const barStyle = {
    width: 64, // Tailwind w-16 equivalent (px)
    height: 256, // Tailwind h-64 equivalent (px)
    background: '#e5e7eb',
    border: '2px solid #d1d5db',
    borderRadius: 8,
    position: 'relative',
    overflow: 'hidden'
  };
  const titleStyle = { fontSize: 14, fontWeight: 600, color: '#4b5563' };
  const angleTextStyle = { fontSize: 20, fontWeight: 700, color: '#1f2937' };

  if (!config || !config.phases) {
    return (
      <div style={wrapperStyle}>
        <h4 style={titleStyle}>{title}</h4>
        <div style={{ ...barStyle, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 12, color: '#6b7280' }}>Loading…</span>
        </div>
        <p style={angleTextStyle}>{angle?.toFixed?.(0) ?? 'N/A'}°</p>
      </div>
    );
  }

  const { phases } = config;

  const getZoneStyle = (phase, color) => {
    if (!phase) return { display: 'none' };
    const top = (1 - (phase.max / MAX_ANGLE)) * 100;
    const height = ((phase.max - phase.min) / MAX_ANGLE) * 100;
    return {
      position: 'absolute',
      left: 0,
      width: '100%',
      top: `${top}%`,
      height: `${height}%`,
      background: color,
      opacity: 0.55
    };
  };

  return (
    <div style={wrapperStyle}>
      <h4 style={titleStyle}>{title}</h4>
      <div style={barStyle}>
        <div style={getZoneStyle(phases.insufficient, '#fecaca')}></div>
        <div style={getZoneStyle(phases.down_position, '#fed7aa')}></div>
        <div style={getZoneStyle(phases.in_motion_down, '#bfdbfe')}></div>
        <div style={getZoneStyle(phases.in_motion_up, '#93c5fd')}></div>
        <div style={getZoneStyle(phases.up_position, '#bbf7d0')}></div>
        <div style={getZoneStyle(phases.hyperextension, '#fca5a5')}></div>
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: '100%', background: '#2563eb', height: `${progressPercent}%`, transition: 'height 100ms linear' }}></div>
      </div>
      <p style={angleTextStyle}>{safeAngle.toFixed(0)}°</p>
    </div>
  );
};

export default RepProgressBar;
