// Test script to validate that 146° gets properly classified

const { classifyRangeOfMotion, EXERCISE_CONFIG, RANGE_OF_MOTION_PHASES } = require('./frontend/src/utils/poseCalculations.js');

console.log('=== TESTING 146° ANGLE CLASSIFICATION ===\n');

// Test the specific angle that was causing issues
const testAngle = 146;
const exerciseType = 'shoulder_press';

console.log(`Testing angle: ${testAngle}° for ${exerciseType}\n`);

// Show the EXERCISE_CONFIG ranges for shoulder_press
console.log('EXERCISE_CONFIG ranges for shoulder_press:');
const config = EXERCISE_CONFIG[exerciseType];
Object.entries(config).forEach(([key, value]) => {
  if (value.min !== undefined && value.max !== undefined) {
    console.log(`  ${key}: ${value.min}-${value.max}°`);
  }
});

console.log('\nRANGE_OF_MOTION_PHASES for shoulder_press:');
const phases = RANGE_OF_MOTION_PHASES[exerciseType];
Object.entries(phases).forEach(([key, value]) => {
  console.log(`  ${key}: ${value.min}-${value.max}° (${value.name})`);
});

// Test the classification
const result = classifyRangeOfMotion(testAngle, exerciseType);

console.log(`\nClassification result for ${testAngle}°:`);
console.log(`  Phase: ${result.phase}`);
console.log(`  Name: ${result.name}`);
console.log(`  Description: ${result.description}`);
console.log(`  Is Valid: ${result.isValid}`);
console.log(`  Color: ${result.color}`);
console.log(`  Emoji: ${result.emoji}`);

// Test a few more angles to ensure coverage
console.log('\n=== TESTING ANGLE COVERAGE ===\n');
const testAngles = [139, 140, 145, 146, 150, 159, 160];
testAngles.forEach(angle => {
  const classification = classifyRangeOfMotion(angle, exerciseType);
  console.log(`${angle}°: ${classification.phase} (${classification.name}) - Valid: ${classification.isValid}`);
});
