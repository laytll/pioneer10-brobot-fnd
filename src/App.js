import React, { useState } from 'react';
import BrobotDashboard from './components/BrobotDashboard';

function App() {
  const [exerciseType] = useState('shoulder_press');

  return (
    <div className="App">
      <BrobotDashboard exerciseType={exerciseType} />
    </div>
  );
}

export default App;
