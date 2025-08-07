import React, { useState } from 'react';
import ImageUpload from './components/ImageUpload';
import KeypointAnalysis from './components/KeypointAnalysis';
import Navigation from './components/Navigation';
import VideoAnalysis from './components/VideoAnalysis';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('image');
  const [imageData, setImageData] = useState(null);
  const [keypointsData, setKeypointsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [exerciseType, setExerciseType] = useState('shoulder_press');

  const handleImageProcessed = (data, keypoints) => {
    setImageData(data);
    setKeypointsData(keypoints);
    setError(null);
  };

  const handleError = (errorMessage) => {
    setError(errorMessage);
    setLoading(false);
  };

  const handleLoadingChange = (isLoading) => {
    setLoading(isLoading);
  };

  const exerciseOptions = [
    { value: 'shoulder_press', label: 'Shoulder Press' },
    { value: 'single_arm_press', label: 'Single Arm Press' },
    { value: 'bicep_curl', label: 'Bicep Curl' },
    { value: 'overhead_press', label: 'Overhead Press' },
    { value: 'lateral_raise', label: 'Lateral Raise' }
  ];

  return (
    <div className="App">
      <div className="container">
        <header className="main-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1>Brobot 🤖 Pose Estimation Lab 🏋️ </h1>
            <p>Upload an image or use live video to extract keypoints and analyze workout form</p>
          </div>
          <div className="exercise-selector" style={{ minWidth: 220, marginLeft: 32, display: 'flex', flexDirection: 'column' }}>
            <label htmlFor="exercise-select" style={{ marginBottom: 8 }}>
              <strong>Select Exercise Type:</strong>
            </label>
            <select 
              id="exercise-select"
              value={exerciseType} 
              onChange={(e) => setExerciseType(e.target.value)}
              className="exercise-select"
            >
              {exerciseOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </header>

        <Navigation activeTab={activeTab} onTabChange={setActiveTab} />

        {activeTab === 'image' && (
          <div className="layout">
            <div className="panel">
              <h2>📁 Image Upload</h2>
              <ImageUpload
                onImageProcessed={handleImageProcessed}
                onError={handleError}
                onLoadingChange={handleLoadingChange}
                loading={loading}
              />
              
              {error && (
                <div className="error">
                  <strong>Error:</strong> {error}
                </div>
              )}

              {imageData && (
                <div className="image-container">
                  <img
                    src={`data:image/jpeg;base64,${imageData}`}
                    alt="Processed with keypoints"
                    className="processed-image"
                  />
                </div>
              )}
            </div>

            <div className="panel">
              <h2>📊 Analysis Results</h2>
              {loading && (
                <div className="loading">
                  <div className="loading-spinner">⏳</div>
                  Processing image...
                </div>
              )}
              
              <KeypointAnalysis data={keypointsData} exerciseType={exerciseType} />
              
              {!keypointsData && !loading && !error && (
                <div style={{ textAlign: 'center', color: '#6c757d', padding: '40px' }}>
                  <p>Upload an image to see keypoint analysis</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'video' && (
          <VideoAnalysis exerciseType={exerciseType} />
        )}
      </div>
    </div>
  );
}

export default App;
