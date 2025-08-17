import React, { useState } from 'react';
import BrobotDashboard from './components/BrobotDashboard';
import './App.css';

function App() {
  const [exerciseType, setExerciseType] = useState('shoulder_press');


  const exerciseOptions = [
    { value: 'shoulder_press', label: 'Shoulder Press' },
    { value: 'single_arm_press', label: 'Single Arm Press' },
    { value: 'bicep_curl', label: 'Bicep Curl' },
    { value: 'overhead_press', label: 'Overhead Press' },
    { value: 'lateral_raise', label: 'Lateral Raise' }
  ];

  return (
    <div className="App" style={{ height: '100vh', width: '100vw', overflow: 'hidden' }}>
  <BrobotDashboard exerciseType={exerciseType} />
    </div>
  );
}

export default App;
