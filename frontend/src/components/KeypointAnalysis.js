import React, { useState, useMemo } from 'react';
import { Copy, Download, BarChart3, Target, Info } from 'lucide-react';
import { calculateArmAngles, filterKeypoints, generateCSV } from '../utils/poseCalculations';

const KeypointAnalysis = ({ data, exerciseType = 'shoulder_press' }) => {
  const [activeTab, setActiveTab] = useState('angles');

  // Process the keypoints data
  const processedData = useMemo(() => {
    if (!data || !data.keypoints || data.keypoints.length === 0) {
      return null;
    }

    // Handle the keypoints data structure
    // Backend returns keypoints as a flat array for the best person
    let keypoints = data.keypoints;
    
    // If keypoints is empty or not an array, try to use the first person from all_people
    if (!Array.isArray(keypoints) || keypoints.length === 0) {
      if (data.all_people && Array.isArray(data.all_people) && data.all_people.length > 0) {
        keypoints = data.all_people[0];
      } else {
        console.error('No valid keypoints found in data');
        return null;
      }
    }
    
    const keypointNames = data.keypoint_names || [];

    // Validate keypoints structure
    if (!Array.isArray(keypoints)) {
      console.error('Keypoints is not an array:', keypoints);
      return null;
    }

    // Filter keypoints (remove hip and leg keypoints)
    const filtered = filterKeypoints(keypoints, keypointNames);
    
    // Calculate arm angles with the selected exercise type
    const angleData = calculateArmAngles(keypoints, exerciseType);
    
    // Generate CSV data
    const csvData = generateCSV(filtered.keypoints, filtered.names, data.filename || 'uploaded_image');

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
    
    if (!angles || (angles.leftArm === null && angles.rightArm === null)) {
      return (
        <div style={{ textAlign: 'center', color: '#6c757d', padding: '20px' }}>
          <Info size={24} />
          <p>No arm angles could be calculated. Make sure arms are clearly visible.</p>
        </div>
      );
    }

    // Use the new form assessment data if available
    const { formAssessment } = angles;
    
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
