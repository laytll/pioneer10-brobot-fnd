import React, { useMemo, useEffect, useRef } from 'react';
import logger from '../utils/logger';
import { BarChart3 } from 'lucide-react';
import { analyzePose } from '../utils/poseCalculations'; // Import the new orchestrator
import useRepCounter from '../hooks/useRepCounter';
import RepCounter from './RepCounter';

/**
 * KeypointAnalysis
 * - Always renders analysis fields (Form score, ROM, symmetry, technical details)
 * - Shows a non-blocking warning when no arms are visible instead of hiding the analysis
 * - Accepts optional `repController` prop (created at a higher level) and will call repController.onPhase(phase)
 */
export default function KeypointAnalysis({ data, exerciseType = 'shoulder_press', repController: externalRepController = null, onPhaseComputed = null, onMetricsComputed = null }) {
  const internalController = useRepCounter({ initialTarget: 10 });
  const repController = externalRepController || internalController;

  // Keep latest callbacks and rep onPhase in refs so effect deps don't retrigger every render
  const onPhaseCbRef = useRef(onPhaseComputed);
  const onMetricsCbRef = useRef(onMetricsComputed);
  const onPhaseHandlerRef = useRef(repController?.onPhase);

  useEffect(() => {
    onPhaseCbRef.current = onPhaseComputed;
  }, [onPhaseComputed]);

  useEffect(() => {
    onMetricsCbRef.current = onMetricsComputed;
  }, [onMetricsComputed]);

  useEffect(() => {
    onPhaseHandlerRef.current = repController?.onPhase;
  }, [repController]);

  const processedData = useMemo(() => {
    if (!data || !data.keypoints || data.keypoints.length === 0) return null;

    let keypoints = data.keypoints;
    // Normalize format: sometimes keypoints is [people], sometimes a single person array
    if (Array.isArray(keypoints) && keypoints.length > 0 && Array.isArray(keypoints[0])) {
      keypoints = keypoints[0];
    }

    if (!Array.isArray(keypoints) || keypoints.length === 0) return null;

    // The new `analyzePose` function is now the single source of truth for all calculations.
    const analysis = analyzePose(keypoints, exerciseType);

    return { analysis, originalData: data };
  }, [data, exerciseType]);

  useEffect(() => {
    if (!processedData || !processedData.analysis) return;

    // Extract the overall phase from the new analysis object.
    const phase = processedData.analysis.phases.overall?.key || null;
    
    logger.debug('[KeypointAnalysis] phase', phase);

    const phaseCb = onPhaseCbRef.current;
    if (typeof phaseCb === 'function') {
      try { phaseCb(phase); } catch (e) {}
    }

    const onPhaseFn = onPhaseHandlerRef.current;
    if (typeof onPhaseFn === 'function') onPhaseFn(phase);
  }, [processedData]);

  // Provide technical metrics (quality, avgConfidence) upward for bottom bar display
  const lastMetricsRef = useRef(null);
  useEffect(() => {
    if (!processedData || !processedData.analysis) return;
    
    const { analysis } = processedData;
    const { quality, scores } = analysis;

    // Calculate average confidence from the original data if needed, or it could be added to analyzePose.
    let avgConfidence = data.detection_confidence || 0;

    const metrics = {
      quality: quality,
      avgConfidence: avgConfidence,
      formScore: scores.form,
    };

    // Debounce metrics update to avoid flooding consumers
    if (JSON.stringify(metrics) !== JSON.stringify(lastMetricsRef.current)) {
      lastMetricsRef.current = metrics;
      const metricsCb = onMetricsCbRef.current;
      if (typeof metricsCb === 'function') {
        try { metricsCb(metrics); } catch (e) {}
      }
    }
  }, [processedData, data.detection_confidence]);

  const analysis = processedData?.analysis;

  if (!analysis) {
    return (
      <div style={{ textAlign: 'center', color: '#6c757d', padding: '20px' }}>
        No keypoints detected.
      </div>
    );
  }

  const { angles, phases, scores } = analysis;
  const overallPhaseName = phases.overall?.name || 'N/A';
  const atUpRep = analysis.at_up_rep;
  const atLowRep = analysis.at_low_rep;

  const getPhaseColor = () => {
    if (atUpRep) return 'bg-green-500 text-white';
    if (atLowRep) return 'bg-orange-500 text-white';
    return 'bg-gray-200 text-gray-800';
  };

  return (
    <div className="keypoint-analysis p-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Rep Counter */}
        <div className="col-span-1 md:col-span-1">
          <RepCounter controller={repController} />
        </div>

        {/* Form Score */}
        <div className="p-4 bg-gray-100 rounded-lg text-center">
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Overall Form Score</h3>
          <p className="text-5xl font-bold text-blue-600">{scores.form}</p>
        </div>

        {/* Range of Motion */}
        <div className={`p-4 rounded-lg text-center transition-colors duration-300 ${getPhaseColor()}`}>
          <h3 className="text-lg font-semibold mb-2">Range of Motion</h3>
          <p className="text-3xl font-bold">{overallPhaseName}</p>
        </div>

      </div>

      {/* Technical Details */}
      <div className="p-4 bg-gray-50 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-700 mb-3 flex items-center">
          <BarChart3 className="mr-2" />
          Technical Details
        </h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p><strong>Left Arm Angle:</strong> {angles.left?.toFixed(1) ?? 'N/A'}</p>
            <p><strong>Right Arm Angle:</strong> {angles.right?.toFixed(1) ?? 'N/A'}</p>
          </div>
          <div>
            <p><strong>Symmetry Score:</strong> {scores.symmetry}</p>
            <p><strong>Symmetry Diff:</strong> {analysis.quality.symmetry.diff?.toFixed(1) ?? 'N/A'}°</p>
          </div>
        </div>
      </div>

    </div>
  );
}
