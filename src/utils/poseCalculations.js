const KEYPOINTS = {
  nose: 0,
  left_eye: 1,
  right_eye: 2,
  left_ear: 3,
  right_ear: 4,
  left_shoulder: 5,
  right_shoulder: 6,
  left_elbow: 7,
  right_elbow: 8,
  left_wrist: 9,
  right_wrist: 10,
  left_hip: 11,
  right_hip: 12,
  left_knee: 13,
  right_knee: 14,
  left_ankle: 15,
  right_ankle: 16
};

/**
 * Calculates the angle between three points (p1, p2, p3), where p2 is the vertex.
 * @param {Array<number>} p1 - The first point [x, y, confidence].
 * @param {Array<number>} p2 - The vertex point [x, y, confidence].
 * @param {Array<number>} p3 - The third point [x, y, confidence].
 * @returns {number|null} The angle in degrees, or null if any point is invalid.
 */
function calculateAngle(p1, p2, p3) {
  if (!p1 || !p2 || !p3) return null;

  const radians = Math.atan2(p3[1] - p2[1], p3[0] - p2[0]) - Math.atan2(p1[1] - p2[1], p1[0] - p2[0]);
  let angle = Math.abs(radians * 180.0 / Math.PI);

  if (angle > 180.0) {
    angle = 360 - angle;
  }
  return angle;
}

// ================================================================================================
// 1. CONFIGURATION
// ================================================================================================

/**
 * New configuration model.
 * Separates positional state definitions from quality scoring logic.
 */
export const EXERCISE_CONFIG = {
  shoulder_press: {
    // Defines the keypoints used to calculate the primary angle for this exercise.
    angle_points: {
      p1: 'shoulder',
      p2: 'elbow', // The vertex of the angle
      p3: 'wrist'
    },

    // Defines the angle ranges for different phases of the movement.
    phases: {
      // The 'up' position of the repetition.
      up_position:   { min: 140, max: 170, name: 'Top Position' },
      // The 'down' or starting position of the repetition.
      down_position: { min: 40,  max: 69,  name: 'Starting Position' },
      // The transitional phases.
      in_motion_up:  { min: 90,  max: 139, name: 'In Motion' },
      in_motion_down:{ min: 70,  max: 89,  name: 'In Motion' },
      // Error/Warning states.
      hyperextension:  { min: 171, max: 180, name: 'Hyperextended' },
      insufficient:    { min: 0,   max: 39,  name: 'Insufficient Range' }
    },

    // Defines how to score the quality of the pose based on angle.
    scoring_map: {
      excellent: { min: 160, max: 170, score: 100 },
      good:      { min: 140, max: 159, score: 85 },
      fair:      { min: 120, max: 139, score: 70 },
      poor:      { min: 0,   max: 119, score: 50 }
    },
    
    // Defines scoring for symmetry between left and right side.
    symmetry_scoring: {
      excellent: { max_diff: 10, score: 100 },
      good:      { max_diff: 20, score: 80 },
      fair:      { max_diff: 30, score: 60 },
      poor:      { max_diff: Infinity, score: 40 }
    }
  },
  // ... other exercises can be added here
};


// ================================================================================================
// 2. CORE LOGIC PIPELINE
// ================================================================================================

/**
 * Extracts keypoints and calculates the primary angles for left and right sides.
 * @param {Array<Array<number>>} keypoints - The full array of keypoints.
 * @param {object} config - The configuration for the specific exercise.
 * @returns {object} An object containing leftArmAngle and rightArmAngle.
 */
function getArmAngles(keypoints, config) {
  const { p1, p2, p3 } = config.angle_points;

  const leftP1 = keypoints[KEYPOINTS[`left_${p1}`]];
  const leftP2 = keypoints[KEYPOINTS[`left_${p2}`]];
  const leftP3 = keypoints[KEYPOINTS[`left_${p3}`]];
  const leftArmAngle = calculateAngle(leftP1, leftP2, leftP3);

  const rightP1 = keypoints[KEYPOINTS[`right_${p1}`]];
  const rightP2 = keypoints[KEYPOINTS[`right_${p2}`]];
  const rightP3 = keypoints[KEYPOINTS[`right_${p3}`]];
  const rightArmAngle = calculateAngle(rightP1, rightP2, rightP3);

  return { leftArmAngle, rightArmAngle };
}

/**
 * Classifies the current phase of the movement for a single side.
 * @param {number} angle - The angle of the limb.
 * @param {object} config - The exercise configuration.
 * @returns {object|null} The phase object {min, max, name} or null.
 */
function classifyPhase(angle, config) {
  if (angle === null) return null;
  for (const phaseKey in config.phases) {
    const phase = config.phases[phaseKey];
    if (angle >= phase.min && angle <= phase.max) {
      return { key: phaseKey, ...phase };
    }
  }
  return null;
}

/**
 * Scores the quality of a given angle based on the scoring map.
 * @param {number} angle - The angle to score.
 * @param {object} config - The exercise configuration.
 * @returns {object} A quality object { quality: string, score: number }.
 */
function scoreAngleQuality(angle, config) {
  if (angle === null) return { quality: 'unknown', score: 0 };
  for (const qualityKey in config.scoring_map) {
    const quality = config.scoring_map[qualityKey];
    if (angle >= quality.min && angle <= quality.max) {
      return { quality: qualityKey, score: quality.score };
    }
  }
  return { quality: 'out_of_range', score: 0 };
}

/**
 * Scores the symmetry between the left and right side angles.
 * @param {number} leftAngle - The left side angle.
 * @param {number} rightAngle - The right side angle.
 * @param {object} config - The exercise configuration.
 * @returns {object} A quality object for symmetry.
 */
function scoreSymmetry(leftAngle, rightAngle, config) {
  if (leftAngle === null || rightAngle === null) {
    return { quality: 'unknown', score: 0, diff: null };
  }
  const diff = Math.abs(leftAngle - rightAngle);
  for (const qualityKey in config.symmetry_scoring) {
    const quality = config.symmetry_scoring[qualityKey];
    if (diff <= quality.max_diff) {
      return { quality: qualityKey, score: quality.score, diff };
    }
  }
  return { quality: 'unknown', score: 0, diff };
}


// ================================================================================================
// 3. MAIN ORCHESTRATOR
// ================================================================================================

/**
 * Analyzes the user's pose for a given exercise.
 * This is the new primary export that orchestrates the analysis pipeline.
 * @param {Array<Array<number>>} keypoints - The keypoints for a single person.
 * @param {string} exerciseType - The type of exercise (e.g., 'shoulder_press').
 * @returns {object|null} A comprehensive analysis object or null if inputs are invalid.
 */
export function analyzePose(keypoints, exerciseType) {
  const config = EXERCISE_CONFIG[exerciseType];
  if (!keypoints || keypoints.length === 0 || !config) {
    return null;
  }

  // --- Pipeline Start ---

  // 1. Calculate raw angles
  const { leftArmAngle, rightArmAngle } = getArmAngles(keypoints, config);

  // 2. Classify movement phase for each arm
  const leftPhase = classifyPhase(leftArmAngle, config);
  const rightPhase = classifyPhase(rightArmAngle, config);

  // 3. Score quality for each arm
  const leftQuality = scoreAngleQuality(leftArmAngle, config);
  const rightQuality = scoreAngleQuality(rightArmAngle, config);

  // 4. Score symmetry
  const symmetry = scoreSymmetry(leftArmAngle, rightArmAngle, config);

  // 5. Determine overall phase and form score
  // (A simple approach: use the average angle for overall phase classification)
  const avgAngle = (leftArmAngle !== null && rightArmAngle !== null) ? (leftArmAngle + rightArmAngle) / 2 : (leftArmAngle || rightArmAngle);
  const overallPhase = classifyPhase(avgAngle, config);
  
  // Overall score can be a weighted average of individual arms and symmetry
  const formScore = (leftQuality.score + rightQuality.score + symmetry.score) / 3;

  // --- Pipeline End ---

  return {
    angles: {
      left: leftArmAngle,
      right: rightArmAngle,
    },
    phases: {
      left: leftPhase,
      right: rightPhase,
      overall: overallPhase,
    },
    quality: {
      left: leftQuality,
      right: rightQuality,
      symmetry: symmetry,
    },
    scores: {
      left: leftQuality.score,
      right: rightQuality.score,
      symmetry: symmetry.score,
      form: Math.round(formScore),
    },
    config: config, // Add the config to the returned object
    // For direct use in rep counter logic
    at_up_rep: overallPhase?.key === 'up_position',
    at_low_rep: overallPhase?.key === 'down_position',
  };
}

// Note: The old functions (calculateArmAngles, etc.) are removed and replaced by the pipeline above.
// The calling code in KeypointAnalysis.js will need to be updated to use `analyzePose`.