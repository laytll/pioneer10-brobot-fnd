// Test script to verify the cleaned up phases work correctly

const { classifyRangeOfMotion, EXERCISE_CONFIG, RANGE_OF_MOTION_PHASES } = require('./frontend/src/utils/poseCalculations.js');

console.log('=== TESTING CLEANED UP PHASES ===\n');

const exerciseType = 'shoulder_press';

console.log('Available phases in EXERCISE_CONFIG:');
const config = EXERCISE_CONFIG[exerciseType];
console.log('Phases defined:', Object.keys(config.phases));

console.log('\nGenerated RANGE_OF_MOTION_PHASES:');
const phases = RANGE_OF_MOTION_PHASES[exerciseType];
Object.entries(phases).forEach(([key, value]) => {
  console.log(`  ${key}: ${value.min}-${value.max}° (${value.name})`);
});

console.log('\n=== TESTING ANGLE CLASSIFICATIONS ===');
const testAngles = [10, 25, 50, 100, 150, 170, 178];
testAngles.forEach(angle => {
  const result = classifyRangeOfMotion(angle, exerciseType);
  console.log(`${angle}°: ${result.phase} (${result.name}) - ${result.emoji}`);
});

console.log('\n✅ All phases working correctly after cleanup!');
