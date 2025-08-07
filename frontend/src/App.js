import React, { useState } from 'react';
import KeypointAnalysis from './components/KeypointAnalysis';
import Navigation from './components/Navigation';
import VideoAnalysis from './components/VideoAnalysis';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('video');
  const [exerciseType, setExerciseType] = useState('shoulder_press');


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

        {activeTab === 'video' && (
          <VideoAnalysis exerciseType={exerciseType} />
        )}
      </div>
    </div>
  );
}

export default App;
