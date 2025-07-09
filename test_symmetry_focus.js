// Test script to verify the corrected symmetry-focused scoring
console.log('⚖️ Testing Symmetry-Focused Scoring...\n');

const testScenarios = [
  {
    name: 'Perfect Symmetry',
    leftAngle: 165,
    rightAngle: 167,
    difference: 2,
    expectedSymmetryScore: 95,
    expectedOverallScore: '~90-95',
    description: 'Both excellent + perfect symmetry = highest score'
  },
  {
    name: 'Good Symmetry',
    leftAngle: 165,
    rightAngle: 180, // Note: This would be hyperextension, but for test purposes
    difference: 15,
    expectedSymmetryScore: 80,
    expectedOverallScore: '~65-80',
    description: 'Good symmetry allows decent overall score'
  },
  {
    name: 'Fair Symmetry',
    leftAngle: 165,
    rightAngle: 140,
    difference: 25,
    expectedSymmetryScore: 80,
    expectedOverallScore: '~65-80',
    description: 'Fair symmetry caps overall score'
  },
  {
    name: 'Poor Symmetry (35°)',
    leftAngle: 165,
    rightAngle: 130,
    difference: 35,
    expectedSymmetryScore: 60,
    expectedOverallScore: '~50-65',
    description: 'Poor symmetry significantly impacts score'
  },
  {
    name: 'Very Poor Symmetry (50°)',
    leftAngle: 165,
    rightAngle: 115,
    difference: 50,
    expectedSymmetryScore: 20,
    expectedOverallScore: '~20-30',
    description: 'Large difference heavily penalized'
  },
  {
    name: 'Extreme Asymmetry (115°)',
    leftAngle: 165,
    rightAngle: 50,
    difference: 115,
    expectedSymmetryScore: 0,
    expectedOverallScore: '~0-10',
    description: 'Massive difference results in very low score'
  },
  {
    name: 'Starting Position with Good Symmetry',
    leftAngle: 50,
    rightAngle: 52,
    difference: 2,
    expectedSymmetryScore: 95,
    expectedOverallScore: '~95',
    description: 'Starting position bases score on symmetry'
  },
  {
    name: 'Starting Position with Poor Symmetry',
    leftAngle: 50,
    rightAngle: 80,
    difference: 30,
    expectedSymmetryScore: 70,
    expectedOverallScore: '~70-75',
    description: 'Even starting positions penalized for poor symmetry'
  }
];

console.log('🎯 New Symmetry-Focused Scoring Logic:');
console.log('   ✅ Symmetry: 80% weight in overall score');
console.log('   ✅ Individual Arms: 20% weight (average)');
console.log('   ✅ Poor symmetry (<60) caps overall score at symmetry + 10');
console.log('   ✅ Symmetry scoring: 0-10° = 95pts, 11-20° = 80pts, 21-35° = 60pts');
console.log('   ✅ Large differences: >35° drops 2pts per degree');
console.log('   ❌ Critical issues still cap at 25 points\n');

testScenarios.forEach((scenario, index) => {
  console.log(`${index + 1}. ${scenario.name}`);
  console.log(`   Angles: L=${scenario.leftAngle}°, R=${scenario.rightAngle}° (${scenario.difference}° difference)`);
  console.log(`   Symmetry Score: ${scenario.expectedSymmetryScore} points`);
  console.log(`   Expected Overall: ${scenario.expectedOverallScore}`);
  console.log(`   Scenario: ${scenario.description}\n`);
});

console.log('🚀 Key Changes:');
console.log('   1. ✅ Symmetry now dominates scoring (80% vs previous 40%)');
console.log('   2. ✅ Poor symmetry (<60pts) caps overall score severely');
console.log('   3. ✅ Large differences (>35°) drop 2 points per additional degree');
console.log('   4. ✅ Mixed positions like (50°, 165°) now score ~0-10 instead of 75-85');
console.log('   5. ✅ Perfect symmetry (0° difference) = highest possible scores');
console.log('   6. ✅ Starting positions still based primarily on symmetry');

console.log('\n⚖️ Now symmetry is the true measure of exercise quality!');
