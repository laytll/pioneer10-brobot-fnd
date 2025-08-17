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
    if (data?.poses && data.poses.length > 0) {
      const personData = data.poses[0];
      const keypointArray = new Array(17);
      for (let i = 0; i < 17; i++) {
        const name = keypointNames[i];
        const kp = personData.keypoints?.[name];
        keypointArray[i] = kp ? [kp.x, kp.y, kp.confidence] : [0, 0, 0];
      }
      return {
        success: true,
        keypoints: [keypointArray],
        keypoint_names: keypointNames,
        people_detected: data.people_detected ?? 1,
        detection_confidence: personData.confidence,
        bbox: personData.bbox,
        timestamp: data.timestamp
      };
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
    const ready = isStreaming && websocketService.isReady();
    if (ready) {
      websocketService.subscribeToPoses(handlePoseDataThrottled);
      return () => websocketService.unsubscribe('poses');
    }
    return () => websocketService.unsubscribe('poses');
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
