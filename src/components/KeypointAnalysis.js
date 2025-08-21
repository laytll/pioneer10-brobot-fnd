import React, { useMemo, useEffect, useRef } from 'react';
import logger from '../utils/logger';
import { BarChart3 } from 'lucide-react';
import { calculateArmAngles, filterKeypoints, getRangePhaseFromKeypoints } from '../utils/poseCalculations';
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
      if (keypoints[0].length !== 3) {
        keypoints = keypoints[0];
      }
    } else return null;

    const keypointNames = data.keypoint_names || [
      'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
      'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
      'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
      'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
    ];

    if (!Array.isArray(keypoints) || keypoints.length === 0) return null;

    const filtered = filterKeypoints(keypoints, keypointNames);
    const angles = calculateArmAngles(keypoints, exerciseType);

    return { keypoints: filtered.keypoints, names: filtered.names, angles, originalData: data };
  }, [data, exerciseType]);

  useEffect(() => {
    if (!processedData) return;

    // Prefer the already-calculated phase from angles.rangeOfMotion if present
    let phase = null;
    if (processedData.angles && processedData.angles.rangeOfMotion && processedData.angles.rangeOfMotion.overall) {
      phase = processedData.angles.rangeOfMotion.overall.phase;
    }

    // Fallback: use the normalized keypoints that we stored on processedData (not originalData)
    if (!phase) {
      const normalized = processedData.keypoints || null;
      phase = getRangePhaseFromKeypoints(normalized, exerciseType);
    }

  logger.debug('[KeypointAnalysis] phase', phase);

    const phaseCb = onPhaseCbRef.current;
    if (typeof phaseCb === 'function') {
      try { phaseCb(phase); } catch (e) {}
    }

    const onPhaseFn = onPhaseHandlerRef.current;
    if (typeof onPhaseFn === 'function') onPhaseFn(phase);
  }, [processedData, exerciseType]);

  // Provide technical metrics (quality, avgConfidence) upward for bottom bar display
  const lastMetricsRef = useRef(null);
  useEffect(() => {
    if (!processedData) return;
    const angles = processedData.angles || null;
    if (!angles) return;
    let avgConfidence = null;
    try {
      if (angles.metrics &&
          typeof angles.metrics.leftConfidenceSum === 'number' &&
          typeof angles.metrics.rightConfidenceSum === 'number') {
        avgConfidence = (angles.metrics.leftConfidenceSum + angles.metrics.rightConfidenceSum) / 6;
      }
    } catch (e) {}
    const nextMetrics = { quality: angles.quality || null, avgConfidence };
    const prev = lastMetricsRef.current;
    const changed = !prev || prev.quality !== nextMetrics.quality || prev.avgConfidence !== nextMetrics.avgConfidence;
    if (changed) {
      lastMetricsRef.current = nextMetrics;
      const metricsCb = onMetricsCbRef.current;
      if (typeof metricsCb === 'function') {
        try { metricsCb(nextMetrics); } catch (e) {}
      }
    }
  }, [processedData]);

  if (!processedData) {
    return (
      <div style={{ textAlign: 'center', color: '#6c757d', padding: '20px' }}>
        No keypoints detected.
      </div>
    );
  }

  const { angles } = processedData;
  const formAssessment = angles ? angles.formAssessment : null;
  const leftArm = angles ? angles.leftArm : null;
  const rightArm = angles ? angles.rightArm : null;
  const noArms = leftArm === null && rightArm === null;

  const rom = (angles && angles.rangeOfMotion) ? angles.rangeOfMotion : {
    overall: { phase: 'no_data', description: 'No arms visible for analysis', color: '#6c757d', emoji: '❓' },
    left: { phase: 'no_data', name: 'No Data', isValid: false },
    right: { phase: 'no_data', name: 'No Data', isValid: false },
    asymmetry: 0,
    isSymmetric: false,
    avgAngle: null
  };

  return (
    <div className="keypoint-analysis">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      </div>

  {/* Keep layout stable: integrate state messaging inside cards instead of a separate banner */}

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px', minWidth: 240 }}>
          {/* Always show score card to avoid jolt when data appears/disappears */}
          <div style={{ marginBottom: 16 }}>
            {(() => {
              const hasForm = !!formAssessment;
              const score = hasForm && typeof formAssessment.overallScore === 'number' ? formAssessment.overallScore : '—';
              // Choose card colors by level (green/yellow/red) or neutral when no data
              let cardBg = '#f8f9fa';
              let cardBorder = '#e9ecef';
              let textColor = '#343a40';
              if (hasForm) {
                if (formAssessment.overallScore >= 80) {
                  cardBg = '#d4edda'; // green
                  cardBorder = '#c3e6cb';
                  textColor = '#155724';
                } else if (formAssessment.overallScore >= 60) {
                  cardBg = '#fff3cd'; // yellow
                  cardBorder = '#ffeeba';
                  textColor = '#856404';
                } else {
                  cardBg = '#f8d7da'; // red
                  cardBorder = '#f5c6cb';
                  textColor = '#721c24';
                }
              }
              const title = ((formAssessment?.exerciseType || exerciseType || '')).replace('_', ' ').toUpperCase();
              const subtitle = noArms
                ? '⚠️ No arms visible — showing defaults'
                : (hasForm && formAssessment.hasCriticalIssue ? '⚠️ Critical issue detected' : 'Form assessment available');
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, backgroundColor: cardBg, border: `1px solid ${cardBorder}`, borderRadius: 8, padding: 12 }}>
                  <div style={{ width: 80, height: 80, borderRadius: 40, border: '2px solid #dee2e6', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: textColor }}>
                    {score}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: textColor }}>{title}</div>
                    <div style={{ color: textColor, opacity: 0.85, marginTop: 6 }}>{subtitle}</div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div style={{ backgroundColor: '#f8f9fa', padding: 12, borderRadius: 8, border: '1px solid #e9ecef' }}>
            <h4 style={{ marginTop: 0 }}>Range of Motion</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(() => {
                const phase = (rom && rom.overall && rom.overall.phase) ? rom.overall.phase : 'unknown';
                const isUp = phase === 'at_up_rep';
                const isDown = phase === 'at_low_rep';
        const bg = isUp ? '#28a745' : isDown ? '#fd7e14' : '#fff';
        const text = isUp || isDown ? '#fff' : '#222';
        const phaseText = (phase || '').replace('_', ' ');
                return (
                  <div style={{ background: bg, padding: 12, borderRadius: 8, border: '1px solid #dee2e6', textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: text, letterSpacing: 0.5 }}>{phaseText}</div>
                  </div>
                );
              })()}

              <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #dee2e6', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#666' }}>Avg Angle</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#007bff' }}>{rom.avgAngle ? rom.avgAngle + '°' : '—'}</div>
              </div>

              <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #dee2e6', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#666' }}>Asymmetry</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#555' }}>{rom.asymmetry ? rom.asymmetry + '°' : '—'}</div>
              </div>
              {/* Tips hidden for now */}
            </div>
          </div>

          {/* Technical details moved to bottom bar via onMetricsComputed */}
        </div>

        <div style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 16 }}>
            <RepCounter controller={repController} />
          </div>
        </div>
      </div>
    </div>
  );
}
