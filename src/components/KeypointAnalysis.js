import React, { useMemo, useEffect } from 'react';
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
    if (!processedData || !repController) return;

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

    try {
      // eslint-disable-next-line no-console
      console.log('[KeypointAnalysis] computed phase ->', phase);
    } catch (e) {}

    if (typeof onPhaseComputed === 'function') {
      try { onPhaseComputed(phase); } catch (e) {}
    }

    if (repController && typeof repController.onPhase === 'function') repController.onPhase(phase);
  }, [processedData, exerciseType, repController, onPhaseComputed]);

  // Provide technical metrics (quality, avgConfidence) upward for bottom bar display
  useEffect(() => {
    if (!processedData || typeof onMetricsComputed !== 'function') return;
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
    try {
      onMetricsComputed({ quality: angles.quality || null, avgConfidence });
    } catch (e) {}
  }, [processedData, onMetricsComputed]);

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
        <BarChart3 size={16} />
        <strong>Angle Analysis</strong>
      </div>

      {noArms && (
        <div style={{ backgroundColor: '#fff3cd', color: '#856404', padding: '8px 12px', borderRadius: 6, marginBottom: 12, border: '1px solid #ffeeba' }}>
          ⚠️ No arms visible — analysis shown with best-effort defaults.
        </div>
      )}

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px', minWidth: 240 }}>
          {formAssessment && (
            <div style={{ marginBottom: 16 }}>
              <h4>Overall Form Score</h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 80, height: 80, borderRadius: 40, border: `4px solid ${formAssessment.overallScore >= 80 ? '#4CAF50' : formAssessment.overallScore >= 60 ? '#FF9800' : '#F44336'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                  {formAssessment.overallScore}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{(formAssessment.exerciseType || '').replace('_', ' ').toUpperCase()}</div>
                  <div style={{ color: '#666', marginTop: 6 }}>{formAssessment.hasCriticalIssue ? '⚠️ Critical issue detected' : 'Form assessment available'}</div>
                </div>
              </div>
            </div>
          )}

          <div style={{ backgroundColor: '#f8f9fa', padding: 12, borderRadius: 8, border: '1px solid #e9ecef' }}>
            <h4 style={{ marginTop: 0 }}>Range of Motion</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #dee2e6', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#666' }}>Overall</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: rom.overall.color }}>{rom.overall.emoji}</div>
                <div style={{ fontSize: 12, color: '#666' }}>{rom.overall.phase.replace('_', ' ')}</div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 6 }}>{rom.overall.description}</div>
              </div>

              <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #dee2e6', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#666' }}>Avg Angle</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#007bff' }}>{rom.avgAngle ? rom.avgAngle + '°' : '—'}</div>
              </div>

              <div style={{ background: '#fff', padding: 12, borderRadius: 8, border: '1px solid #dee2e6', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#666' }}>Asymmetry</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#555' }}>{rom.asymmetry ? rom.asymmetry + '°' : '—'}</div>
              </div>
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
