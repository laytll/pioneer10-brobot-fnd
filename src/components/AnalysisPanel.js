import React, { useCallback, useEffect, useMemo, useState } from 'react';
import KeypointAnalysis from './KeypointAnalysis';
import websocketService from '../services/websocketService';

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

const AnalysisPanel = React.memo(function AnalysisPanel({ exerciseType, isStreaming, onMetrics }) {
  const [localData, setLocalData] = useState(null);

  const keypointNames = useMemo(() => [
    'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
    'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
    'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
    'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
  ], []);

  const toKeypointsData = useCallback((data) => {
    // New raw meta passthrough shape: data.meta.{task}.keypoints => [N,17,3]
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
        // Choose person index: highest score if available, else 0
        let idx = 0;
        if (Array.isArray(scores) && scores.length === kpAll.length && scores.length > 0) {
          let max = -Infinity;
          for (let i = 0; i < scores.length; i++) {
            if (scores[i] > max) { max = scores[i]; idx = i; }
          }
        }
        const selected = kpAll.length > 0 ? kpAll[idx] : null; // [17,3]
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
      websocketService.unsubscribe('combined');
      return () => websocketService.unsubscribe('poses');
    }

    let active = true;
    let retryTimer;

    const attempt = () => {
      if (!active) return;
      if (websocketService.isReady()) {
        websocketService.subscribeToCombined(handlePoseDataThrottled);
      } else {
        retryTimer = setTimeout(attempt, 200);
      }
    };

    attempt();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      websocketService.unsubscribe('combined');
    };
  }, [isStreaming, handlePoseDataThrottled]);
  return (
    <div className="panel">
      <h2>Brobot 🤖 AI Gym Buddy 💪</h2>
      {localData ? (
        <KeypointAnalysis data={localData} exerciseType={exerciseType} onMetricsComputed={onMetrics} />
      ) : (
        <div style={{ textAlign: 'center', color: '#6c757d', padding: '40px' }}>
          <p>Start the live stream to see pose analysis</p>
          {isStreaming && (
            <p style={{ fontSize: '14px', marginTop: '8px' }}>
              Waiting for pose data from server...
            </p>
          )}
        </div>
      )}
    </div>
  );
});

export default AnalysisPanel;
