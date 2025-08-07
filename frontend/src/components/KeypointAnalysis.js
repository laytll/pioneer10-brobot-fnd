import React, { useState, useMemo } from 'react';
import { Copy, Download, BarChart3, Target, Info } from 'lucide-react';
import { calculateArmAngles, filterKeypoints, generateCSV } from '../utils/poseCalculations';

const KeypointAnalysis = ({ data, exerciseType = 'shoulder_press' }) => {
  const [activeTab, setActiveTab] = useState('angles');

  // Process the keypoints data
  const processedData = useMemo(() => {
    console.log('KeypointAnalysis received data:', data);
    
    if (!data || !data.keypoints || data.keypoints.length === 0) {
      console.log('No keypoints data available');
      return null;
    }

    // Handle the keypoints data structure
    let keypoints = data.keypoints;
    
    // For live video stream, keypoints is already an array of [x, y, confidence] arrays
    if (Array.isArray(keypoints) && keypoints.length > 0 && Array.isArray(keypoints[0])) {
      // If keypoints[0] is an array, it means we have the expected format: [[x,y,c], [x,y,c], ...]
      if (keypoints[0].length === 3) {
        // This is already in the correct format for a single person
        console.log('Using keypoints directly (live stream format)');
      } else {
        // This might be the old format where keypoints is an array of people
        console.log('Converting from multi-person format');
        keypoints = keypoints[0]; // Take first person
      }
    } else {
      console.log('Unexpected keypoints format:', keypoints);
      return null;
    }
    
    const keypointNames = data.keypoint_names || [
      'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
      'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
      'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
      'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
    ];

    // Validate keypoints structure
    if (!Array.isArray(keypoints) || keypoints.length === 0) {
      console.error('Invalid keypoints structure:', keypoints);
      return null;
    }

    console.log('Processing keypoints:', keypoints.length, 'points');
    console.log('Sample keypoint:', keypoints[0]);

    // Filter keypoints (remove hip and leg keypoints)
    const filtered = filterKeypoints(keypoints, keypointNames);
    console.log('Filtered keypoints:', filtered.keypoints.length, 'points');
    
    // Calculate arm angles with the selected exercise type
    const angleData = calculateArmAngles(keypoints, exerciseType);
    console.log('Calculated angles:', angleData);
    
    // Generate CSV data
    const csvData = generateCSV(filtered.keypoints, filtered.names, data.filename || 'live_stream');

    return {
      keypoints: filtered.keypoints,
      names: filtered.names,
      angles: angleData,
      csv: csvData,
      originalData: data
    };
  }, [data, exerciseType]);

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      // Could add a toast notification here
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const downloadCSV = (csvContent, filename = 'keypoints.csv') => {
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  if (!processedData) {
    return (
      <div style={{ textAlign: 'center', color: '#6c757d', padding: '20px' }}>
        No keypoints detected in the image.
      </div>
    );
  }

  const renderAngleAnalysis = () => {
    const { angles } = processedData;
    
    console.log('Rendering angle analysis with:', angles);
    
    if (!angles || (angles.leftArm === null && angles.rightArm === null)) {
      return (
        <div style={{ textAlign: 'center', color: '#6c757d', padding: '20px' }}>
          <Info size={24} />
          <p>No arm angles could be calculated. Make sure arms are clearly visible.</p>
          <div style={{ fontSize: '12px', marginTop: '10px', color: '#999' }}>
            Debug: angles = {JSON.stringify(angles, null, 2)}
          </div>
        </div>
      );
    }

    // Use the new form assessment data if available
    const { formAssessment } = angles;
    console.log('Form assessment:', formAssessment);
    
    return (
      <div className="angle-analysis">
        {/* Overall Form Score */}
        {formAssessment && (
          <div className="form-score-card">
            <h3>Overall Form Score</h3>
            <div className="score-display">
              <div className="score-circle" style={{ 
                borderColor: formAssessment.overallScore >= 80 ? '#4CAF50' : 
                            formAssessment.overallScore >= 60 ? '#FF9800' : '#F44336',
                borderWidth: '4px',
                borderStyle: 'solid',
                borderRadius: '50%',
                width: '80px',
                height: '80px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px'
              }}>
                <span className="score-number" style={{ fontSize: '24px', fontWeight: 'bold' }}>
                  {formAssessment.overallScore}
                </span>
                <span className="score-text" style={{ fontSize: '12px', color: '#666' }}>
                  / 100
                </span>
              </div>
              <div className="exercise-type" style={{ textAlign: 'center', marginBottom: '20px' }}>
                <strong>Exercise:</strong> {formAssessment.exerciseType.replace('_', ' ').toUpperCase()}
              </div>
            </div>
          </div>
        )}

        {/* Range of Motion and Symmetry Analysis */}
        {angles.rangeOfMotion && (
          <div className="range-of-motion-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px', justifyContent: 'center' }}>
            {/* Left Arm Card */}
            {angles.leftArm !== null && (
              <div className="angle-card" style={{
                flex: 1,
                minWidth: 120,
                backgroundColor: '#f8f9fa',
                border: '1px solid #dee2e6',
                borderRadius: '8px',
                padding: '12px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                  LEFT ARM
                </div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#007bff' }}>
                  {angles.leftArm.toFixed(1)}°
                </div>
              </div>
            )}
            
            {/* Right Arm Card */}
            {angles.rightArm !== null && (
              <div className="angle-card" style={{
                flex: 1,
                minWidth: 120,
                backgroundColor: '#f8f9fa',
                border: '1px solid #dee2e6',
                borderRadius: '8px',
                padding: '12px',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>
                  RIGHT ARM
                </div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#007bff' }}>
                  {angles.rightArm.toFixed(1)}°
                </div>
              </div>
            )}

            {/* Overall Phase Card */}
            <div className="overall-phase" style={{
              flex: 1,
              minWidth: 180,
              backgroundColor: angles.rangeOfMotion.overall.color + '20',
              border: `2px solid ${angles.rangeOfMotion.overall.color}`,
              borderRadius: '12px',
              padding: '16px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <div style={{ fontSize: '32px', marginBottom: '6px' }}>
                {angles.rangeOfMotion.overall.emoji}
              </div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '2px' }}>
                {angles.rangeOfMotion.overall.phase.replace('_', ' ').toUpperCase()}
              </div>
              <div style={{ fontSize: '13px', color: '#666', marginBottom: '2px' }}>
                {angles.rangeOfMotion.overall.description}
              </div>
              {angles.rangeOfMotion.avgAngle && (
                <div style={{ fontSize: '13px', fontWeight: 'bold', color: angles.rangeOfMotion.overall.color }}>
                  Avg: {angles.rangeOfMotion.avgAngle}°
                </div>
              )}
            </div>

            {/* Arm Symmetry Card */}
            {formAssessment && formAssessment.symmetry && angles.leftArm !== null && angles.rightArm !== null && (
              <div className="angle-card enhanced" style={{
                flex: 1,
                minWidth: 180,
                backgroundColor: formAssessment.symmetry.color + '20',
                border: `2px solid ${formAssessment.symmetry.color}`,
                borderRadius: '12px',
                padding: '16px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <div style={{ fontSize: '32px', marginBottom: '6px' }}>
                  {formAssessment.symmetry.emoji}
                </div>
                <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '2px', color: formAssessment.symmetry.color }}>
                  SYMMETRY
                </div>
                {/* <div style={{ fontSize: '13px', color: '#666', marginBottom: '2px' }}>
                  Difference between arms: {formAssessment.symmetry.difference}°
                </div> */}
                <div style={{ fontSize: '13px', color: '#555' }}>
                  {formAssessment.symmetry.feedback}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Exercise-specific guidance */}
        <div className="exercise-guidance" style={{ 
          backgroundColor: '#f8f9fa', 
          padding: '16px', 
          borderRadius: '8px', 
          marginTop: '20px' 
        }}>
          <h4>📋 Exercise-Specific Guidance:</h4>
          {formAssessment && formAssessment.exerciseType === 'shoulder_press' && (
            <div className="guidance-content">
              <p><strong>💪 Shoulder Press Form Tips:</strong></p>
              <ul style={{ marginLeft: '20px' }}>
                <li>Start with elbows at ~90° (bottom position)</li>
                <li>Press up to ~160-180° (arms nearly straight)</li>
                <li>Keep movements controlled and symmetric</li>
                <li>Maintain core stability throughout</li>
              </ul>
            </div>
          )}
          {formAssessment && formAssessment.exerciseType === 'single_arm_press' && (
            <div className="guidance-content">
              <p><strong>💪 Single Arm Press Form Tips:</strong></p>
              <ul style={{ marginLeft: '20px' }}>
                <li>Start with working arm at ~90° (bottom position)</li>
                <li>Press up to ~160-180° (arm nearly straight)</li>
                <li>Keep non-working arm relaxed or at side</li>
                <li>Engage core to prevent leaning</li>
                <li>Focus on controlled movement with working arm</li>
                <li>Asymmetry is expected and normal for this exercise</li>
              </ul>
            </div>
          )}
          {formAssessment && formAssessment.exerciseType === 'bicep_curl' && (
            <div className="guidance-content">
              <p><strong>💪 Bicep Curl Form Tips:</strong></p>
              <ul style={{ marginLeft: '20px' }}>
                <li>Start with arms extended (~160-180°)</li>
                <li>Curl to maximum contraction (~30-60°)</li>
                <li>Keep elbows stationary</li>
                <li>Control both up and down phases</li>
              </ul>
            </div>
          )}
          {!formAssessment && (
            <div className="guidance-content">
              <p><strong>📊 General Angle Interpretation:</strong></p>
              <ul style={{ marginLeft: '20px' }}>
                <li><strong>~180°:</strong> Arm fully extended (straight)</li>
                <li><strong>90°:</strong> Right angle (perpendicular)</li>
                <li><strong>~0°:</strong> Arm fully flexed (bent)</li>
                <li><strong>Shoulder Press:</strong> Typically 90-180° range</li>
              </ul>
            </div>
          )}
        </div>

        {/* Technical Details */}
        {angles.quality && (
          <div className="technical-details" style={{ 
            marginTop: '16px', 
            padding: '12px', 
            backgroundColor: '#f1f3f5', 
            borderRadius: '6px',
            fontSize: '14px'
          }}>
            <h4>🔧 Technical Details:</h4>
            <p>Detection Quality: <span className={`quality-${angles.quality || 'good'}`}>
              {angles.quality || 'Good'}
            </span></p>
            {angles.metrics && (
              <div className="metrics-info">
                <small>
                  Avg Confidence: {((angles.metrics.leftConfidenceSum + angles.metrics.rightConfidenceSum) / 6).toFixed(2)}
                </small>
              </div>
            )}
                    {/* Tips for improvement */}
        {(angles.quality === 'poor' || (formAssessment && formAssessment.overallScore < 60)) && (
          <div className="tips" style={{ 
            marginTop: '16px', 
            padding: '16px', 
            backgroundColor: '#fff3cd', 
            borderRadius: '8px',
            borderLeft: '4px solid #ffc107'
          }}>
            <h4>🔧 Tips to Improve Form & Accuracy:</h4>
            <ul style={{ marginLeft: '20px' }}>
              <li>Ensure good lighting and clear visibility of arms</li>
              <li>Use consistent camera distance and square on angle</li>
              <li>Keep wrists, elbows, and shoulders in the frame</li>
            </ul>
          </div>
        )}
          </div>
        )}


      </div>
    );
  };

  const renderKeypointsTable = () => {
    const { keypoints, names } = processedData;

    return (
      <div className="table-container">
        <table className="keypoints-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Keypoint</th>
              <th>X</th>
              <th>Y</th>
              <th>Confidence</th>
            </tr>
          </thead>
          <tbody>
            {keypoints.map((kp, index) => {
              const [x, y, conf] = kp;
              const name = names[index] || `kp_${index}`;
              return (
                <tr key={index}>
                  <td>{index}</td>
                  <td>{name}</td>
                  <td>{x.toFixed(1)}</td>
                  <td>{y.toFixed(1)}</td>
                  <td>{conf.toFixed(3)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderCSVData = () => {
    const { csv } = processedData;

    return (
      <div className="csv-container">
        <div style={{ marginBottom: '15px', display: 'flex', gap: '10px' }}>
          <button
            className="btn btn-secondary"
            onClick={() => copyToClipboard(csv.dataOnly)}
          >
            <Copy size={16} />
            Copy Data
          </button>
          <button
            className="btn btn-success"
            onClick={() => downloadCSV(csv.full, 'keypoints.csv')}
          >
            <Download size={16} />
            Download CSV
          </button>
        </div>
        <div className="csv-content">
          {csv.full}
        </div>
      </div>
    );
  };

  return (
    <div className="keypoint-analysis">
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'angles' ? 'active' : ''}`}
          onClick={() => setActiveTab('angles')}
        >
          <BarChart3 size={16} />
          Angle Analysis
        </button>
        <button
          className={`tab ${activeTab === 'keypoints' ? 'active' : ''}`}
          onClick={() => setActiveTab('keypoints')}
        >
          <Target size={16} />
          Keypoints
        </button>
        <button
          className={`tab ${activeTab === 'csv' ? 'active' : ''}`}
          onClick={() => setActiveTab('csv')}
        >
          <Download size={16} />
          CSV Export
        </button>
      </div>

      <div className="tab-content">
        {activeTab === 'angles' && renderAngleAnalysis()}
        {activeTab === 'keypoints' && renderKeypointsTable()}
        {activeTab === 'csv' && renderCSVData()}
      </div>
    </div>
  );
};

export default KeypointAnalysis;
