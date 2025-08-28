import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import websocketService from '../services/websocketService';
import logger from '../utils/logger';
import { analyzePose } from '../utils/poseCalculations';
import useRepCounter from '../hooks/useRepCounter';
import RepCounter from './RepCounter';
import RepProgressBar from './RepProgressBar';

function throttleLatest(fn, intervalMs) {
  let last = 0;
  let timerId = null;
  let latestArgs = null;
  return (...args) => {
    const now = Date.now();
    latestArgs = args;
    const invoke = () => {
      last = Date.now();
      const a = latestArgs;
      latestArgs = null;
      fn(...a);
    };
    const remaining = intervalMs - (now - last);
    if (remaining <= 0) {
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      invoke();
    } else if (!timerId) {
      timerId = setTimeout(() => {
        timerId = null;
        invoke();
      }, remaining);
    }
  };
}

const AnalysisPanel = React.memo(function AnalysisPanel({ exerciseType, isStreaming, onMetrics, repController: externalRepController = null }) {
  const [localData, setLocalData] = useState(null);

  const internalController = useRepCounter({ initialTarget: 10 });
  const repController = externalRepController || internalController;

  const onMetricsCbRef = useRef(onMetrics);
  const onPhaseHandlerRef = useRef(repController?.onPhase);

  useEffect(() => {
    onMetricsCbRef.current = onMetrics;
  }, [onMetrics]);

  useEffect(() => {
    onPhaseHandlerRef.current = repController?.onPhase;
  }, [repController]);

  const processedData = useMemo(() => {
    if (!localData || !localData.keypoints || localData.keypoints.length === 0) return null;

    let keypoints = localData.keypoints;
    if (Array.isArray(keypoints) && keypoints.length > 0 && Array.isArray(keypoints[0])) {
      keypoints = keypoints[0];
    }

    if (!Array.isArray(keypoints) || keypoints.length === 0) return null;

    const analysis = analyzePose(keypoints, exerciseType);
    return { analysis, originalData: localData };
  }, [localData, exerciseType]);

  useEffect(() => {
    if (!processedData || !processedData.analysis) return;

    const phase = processedData.analysis.phases.overall?.key || null;
    logger.debug('[AnalysisPanel] phase', phase);

    const onPhaseFn = onPhaseHandlerRef.current;
    if (typeof onPhaseFn === 'function') onPhaseFn(phase);
  }, [processedData]);

  const lastMetricsRef = useRef(null);
  useEffect(() => {
    if (!processedData || !processedData.analysis) return;
    
    const { analysis } = processedData;
  const { quality } = analysis;

    let avgConfidence = localData?.detection_confidence || 0;

    const metrics = {
      quality: quality,
      avgConfidence: avgConfidence,
    };

    if (JSON.stringify(metrics) !== JSON.stringify(lastMetricsRef.current)) {
      lastMetricsRef.current = metrics;
      const metricsCb = onMetricsCbRef.current;
      if (typeof metricsCb === 'function') {
        try { metricsCb(metrics); } catch (e) {}
      }
    }
  }, [processedData, localData]);

  const keypointNames = useMemo(() => [
    'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
    'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
    'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
    'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
  ], []);

  const toKeypointsData = useCallback((data) => {
    if (data?.meta && typeof data.meta === 'object') {
      const meta = data.meta;
      const task = meta.master_detections
        ? 'master_detections'
        : Object.keys(meta).find(k => Array.isArray(meta[k]?.keypoints));
      if (task) {
        const taskMeta = meta[task];
        const kpAll = Array.isArray(taskMeta.keypoints) ? taskMeta.keypoints : [];
        const boxes = Array.isArray(taskMeta.boxes) ? taskMeta.boxes : null;
        const scores = Array.isArray(taskMeta.scores) ? taskMeta.scores : null;
        let idx = 0;
        if (Array.isArray(scores) && scores.length === kpAll.length && scores.length > 0) {
          let max = -Infinity;
          for (let i = 0; i < scores.length; i++) {
            if (scores[i] > max) { max = scores[i]; idx = i; }
          }
        }
        const selected = kpAll.length > 0 ? kpAll[idx] : null;
        return {
          success: true,
          keypoints: selected ? [selected] : [],
          keypoint_names: keypointNames,
          people_detected: kpAll.length,
          detection_confidence: Array.isArray(scores) ? scores[idx] : undefined,
          bbox: Array.isArray(boxes) ? boxes[idx] : undefined,
          timestamp: data.timestamp
        };
      }
    }

    return {
      success: true,
      keypoints: [],
      people_detected: 0,
      timestamp: data?.timestamp
    };
  }, [keypointNames]);

  const handlePoseDataRaw = useCallback((data) => {
    setLocalData(toKeypointsData(data));
  }, [toKeypointsData]);

  const handlePoseDataThrottled = useMemo(() => throttleLatest(handlePoseDataRaw, 150), [handlePoseDataRaw]);

  useEffect(() => {
    if (!isStreaming) {
      websocketService.unsubscribe('combined', handlePoseDataThrottled);
      return;
    }

    console.log('AnalysisPanel: Subscribing to combined stream.');
    websocketService.subscribe('combined', handlePoseDataThrottled);

    return () => {
      console.log('AnalysisPanel: Unsubscribing from combined stream.');
      websocketService.unsubscribe('combined', handlePoseDataThrottled);
    };
  }, [isStreaming, handlePoseDataThrottled]);

  const analysis = processedData?.analysis;

  if (!analysis) {
    return (
      <div className="panel">
        <h2>Brobot 🤖 AI Gym Buddy 💪</h2>
        <div style={{ textAlign: 'center', color: '#6c757d', padding: '40px' }}>
          <p>Start the live stream to see pose analysis</p>
          {isStreaming && (
            <p style={{ fontSize: '14px', marginTop: '8px' }}>
              Waiting for pose data from server...
            </p>
          )}
        </div>
      </div>
    );
  }

  const { angles, phases, scores } = analysis;
  const overallPhase = phases.overall;
  const overallPhaseName = overallPhase?.name || 'N/A';
  const overallPhaseKey = overallPhase?.key;

  // Phase color mapping for glow effect
  const phaseColors = {
    up_position:      { base: '#16a34a', accent: '#22c55e' },
    down_position:    { base: '#16a34a', accent: '#22c55e' },
    in_motion:        { base: '#2563eb', accent: '#3b82f6' },
    insufficient:     { base: '#dc2626', accent: '#ef4444' },
    hyperextension:   { base: '#dc2626', accent: '#ef4444' },
    default:          { base: '#6b7280', accent: '#9ca3af' }
  };

  const activeColors = phaseColors[overallPhaseKey] || phaseColors.default;
  // Width should match the full span from left edge of '-' to right edge of '+' buttons in RepCounter
  // (- 96) + gap(20) + (Reset 180) + gap(20) + (+ 96) = 412
  const BUTTON_WIDTH = 412;
  const phaseCardStyle = {
    background: `linear-gradient(135deg, ${activeColors.base} 0%, ${activeColors.accent} 90%)`,
    color: '#ffffff',
    borderRadius: 10,
    padding: '12px 8px',
    textAlign: 'center',
    boxShadow: `0 0 0 2px ${activeColors.base}55, 0 0 14px 4px ${activeColors.accent}55`,
    transition: 'all 250ms ease',
    transform: 'translateZ(0)',
    width: BUTTON_WIDTH,
    boxSizing: 'border-box'
  };
  const phaseSectionStyle = {
    flex: 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderTop: '2px solid #e5e7eb',
    borderBottom: '2px solid #e5e7eb',
    padding: '12px 0',
    margin: '4px 0'
  };

  return (
    <div className="panel">
      <h2>Brobot 🤖 AI Gym Buddy 💪</h2>
      <div className="keypoint-analysis p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          <div className="col-span-1 md:col-span-1">
            <RepCounter controller={repController} />
          </div>

          {/* Removed Overall Form Score card */}

          <div style={phaseSectionStyle}>
            <div style={phaseCardStyle}>
              <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0, opacity: 0.9 }}>Range Of Motion</h3>
              <p style={{ fontSize: 26, fontWeight: 700, margin: '4px 0 0' }}>{overallPhaseName}</p>
            </div>
          </div>

        </div>

        {/* --- Rep Power Bars (Side-by-Side) --- */}
        <div
          style={{
            display: 'flex',
            gap: 48,
            justifyContent: 'center',
            alignItems: 'flex-end',
            padding: 16,
            background: '#f8fafc',
            borderRadius: 12,
          }}
        >
          <RepProgressBar
            angle={angles.left}
            config={analysis.config}
            title="Left Arm"
          />

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: 12 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#374151', margin: 0 }}>Symmetry</h3>
              <p style={{ fontSize: 40, fontWeight: 700, color: '#1d4ed8', margin: '4px 0 0' }}>{scores.symmetry}</p>
              <p style={{ fontSize: 12, color: '#6b7280', margin: '4px 0 0' }}>Diff: {analysis.quality.symmetry.diff?.toFixed(1) ?? 'N/A'}°</p>
            </div>

          <RepProgressBar
            angle={angles.right}
            config={analysis.config}
            title="Right Arm"
          />
        </div>

      </div>
    </div>
  );
});

export default AnalysisPanel;
