/**
 * Test script for range of motion classification
 */

// Import the functions (in a real environment, you'd import from the module)
// For testing, we'll simulate the key functions
const RANGE_OF_MOTION_PHASES = {
  shoulder_press: {
    too_small: { min: 0, max: 79, name: "Too Small Range", emoji: "❌" },
    at_low_rep: { min: 80, max: 119, name: "Low/Start Position", emoji: "📍" },
    in_motion: { min: 120, max: 159, name: "In Motion", emoji: "🔄" },
    at_up_rep: { min: 160, max: 175, name: "Top Position", emoji: "🎯" },
    hyperextended: { min: 176, max: 180, name: "Hyperextended", emoji: "🚨" }
  }
};

function classifyRangeOfMotion(angle, exerciseType = 'shoulder_press') {
  const phases = RANGE_OF_MOTION_PHASES[exerciseType];
  if (!phases) return { phase: 'unknown', name: 'Unknown' };

  for (const [phaseKey, phaseData] of Object.entries(phases)) {
    if (angle >= phaseData.min && angle <= phaseData.max) {
      return {
        phase: phaseKey,
        name: phaseData.name,
        emoji: phaseData.emoji,
        angle: Math.round(angle)
      };
    }
  }
  return { phase: 'unknown', name: 'Unknown' };
}

// Test different angle ranges for shoulder press
console.log('=== Range of Motion Classification Test - Shoulder Press ===\n');

const testAngles = [45, 90, 110, 130, 150, 165, 175, 178];

testAngles.forEach(angle => {
  const result = classifyRangeOfMotion(angle, 'shoulder_press');
  console.log(`${angle}° → ${result.emoji} ${result.name} (${result.phase})`);
});

console.log('\n=== Full Workout Simulation ===');
const workoutSequence = [95, 110, 125, 140, 155, 170, 165, 150, 135, 120, 105, 90];

workoutSequence.forEach((angle, index) => {
  const result = classifyRangeOfMotion(angle, 'shoulder_press');
  console.log(`Step ${index + 1}: ${angle}° → ${result.emoji} ${result.name}`);
});
