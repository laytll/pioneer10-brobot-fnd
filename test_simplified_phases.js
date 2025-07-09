// Test script to validate the simplified phase mapping

const { classifyRangeOfMotion, EXERCISE_CONFIG, RANGE_OF_MOTION_PHASES } = require('./frontend/src/utils/poseCalculations.js');

console.log('=== TESTING SIMPLIFIED PHASE MAPPING ===\n');

const exerciseType = 'shoulder_press';
const config = EXERCISE_CONFIG[exerciseType];

console.log('EXERCISE_CONFIG ranges for shoulder_press:');
console.log(`  poor: ${config.poor.min}-${config.poor.max}°`);
console.log(`  fair: ${config.fair.min}-${config.fair.max}°`);
console.log(`  good: ${config.good.min}-${config.good.max}°`);
console.log(`  excellent: ${config.excellent.min}-${config.excellent.max}°`);

console.log('\nDesired mapping:');
console.log('  poor + fair → in_motion');
console.log('  good + excellent → at_up_rep');

console.log('\nCurrent RANGE_OF_MOTION_PHASES:');
const phases = RANGE_OF_MOTION_PHASES[exerciseType];
Object.entries(phases).forEach(([key, value]) => {
  console.log(`  ${key}: ${value.min}-${value.max}° (${value.name})`);
});

console.log('\n=== TESTING KEY ANGLES ===');
const testAngles = [
  { angle: 25, expected: 'in_motion', note: 'poor range' },
  { angle: 100, expected: 'in_motion', note: 'fair range' },
  { angle: 150, expected: 'at_up_rep', note: 'good range' },
  { angle: 170, expected: 'at_up_rep', note: 'excellent range' }
];

testAngles.forEach(test => {
  const result = classifyRangeOfMotion(test.angle, exerciseType);
  const match = result.phase === test.expected ? '✅' : '❌';
  console.log(`${test.angle}° (${test.note}): ${result.phase} ${match} (expected: ${test.expected})`);
});
