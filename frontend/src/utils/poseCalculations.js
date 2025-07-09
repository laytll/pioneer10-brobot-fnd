/**
 * Pose calc  symmetry: {
    excellent: 5,   // Max angle difference between arms - very strict
    good: 10,
    fair: 20,
    poor: 50
  },n utilities - cleaned up version
 */

// ===== CORE CONFIGURATIONS =====

/**
 * Form criteria for exercise assessment
 */
export const FORM_CRITERIA = {
  confidence: {
    excellent: 0.8,
    good: 0.6,
    fair: 0.4,
    poor: 0.0
  },
  symmetry: {
    excellent: 5,   // Max angle difference between arms
    good: 10,
    fair: 20,
    poor: 50
  },
  stability: {
    excellent: 5,   // Max angle variation over time
    good: 10,
    fair: 20,
    poor: 30
  }
};

/**
 * UNIFIED ANGLE THRESHOLDS - Single source of truth for all angle-based assessments
 * Change values here to adjust both quality assessment and range of motion classification
 */
export const EXERCISE_CONFIG = {
  shoulder_press: {
    // Angle ranges for quality assessment
    excellent: {      min: 160, 
                      max: 175 },
    good: {           min: 140, 
                      max: 159 },
    fair: {           min: 70, 
                      max: 139 },
    starting_position: { min: 40, 
                      max: 69 },
    poor: {           min: 20, 
                      max: 39 },
    too_small: {      min: 0, 
                      max: 19 },
    hyperextension: { min: 176, 
                      max: 180 },
    
    // Phase descriptions and styling
    phases: {
      too_small: { name: "Too Small Range", color: "#dc3545", description: "Arms not lifted enough - insufficient range of motion", emoji: "❌" },
      starting_position: { name: "Starting Position", color: "#6c757d", description: "Ready position - press up from here", emoji: "🏁" },
      fair: { name: "In Motion", color: "#17a2b8", description: "Moving through range - keep pressing", emoji: "🔄" },
      excellent: { name: "Top Position", color: "#28a745", description: "Peak position - optimal extension", emoji: "🎯" },
      hyperextension: { name: "Hyperextended", color: "#721c24", description: "DANGER: Overextended - reduce range immediately!", emoji: "🚨" }
    }
  },
  
  overhead_press: {
    excellent: { min: 165, max: 175 },
    good: { min: 150, max: 164 },
    fair: { min: 140, max: 149 },
    starting_position: { min: 130, max: 139 },
    poor: { min: 110, max: 129 },
    too_small: { min: 0, max: 109 },
    hyperextension: { min: 176, max: 180 },
    
    phases: {
      too_small: { name: "Too Small Range", color: "#dc3545", description: "Not pressing high enough", emoji: "❌" },
      starting_position: { name: "Starting Position", color: "#6c757d", description: "Ready to press overhead", emoji: "🏁" },
      fair: { name: "Pressing Up", color: "#17a2b8", description: "Moving toward overhead position", emoji: "🔄" },
      excellent: { name: "Overhead Position", color: "#28a745", description: "Excellent overhead extension", emoji: "🎯" },
      hyperextension: { name: "Hyperextended", color: "#721c24", description: "DANGER: Overextended overhead", emoji: "🚨" }
    }
  },
  
  bicep_curl: {
    excellent: { min: 30, max: 99 },
    good: { min: 100, max: 139 },
    fair: { min: 140, max: 160 },
    starting_position: { min: 161, max: 170 },
    poor: { min: 171, max: 175 },
    too_small: { min: 176, max: 180 },
    hyperextension: { min: 0, max: 29 },
    
    phases: {
      too_small: { name: "Too Small Range", color: "#dc3545", description: "Arms too straight - not curling enough", emoji: "❌" },
      starting_position: { name: "Starting Position", color: "#6c757d", description: "Arms extended - ready to curl", emoji: "🏁" },
      fair: { name: "Starting Curl", color: "#17a2b8", description: "Beginning curl motion", emoji: "🔄" },
      excellent: { name: "Contracted Position", color: "#28a745", description: "Peak contraction - perfect!", emoji: "🎯" },
      hyperextension: { name: "Over-Contracted", color: "#fd7e14", description: "Too much contraction - may cause strain", emoji: "⚠️" }
    }
  },
  
  lateral_raise: {
    excellent: { min: 85, max: 105 },
    good: { min: 70, max: 84 },
    fair: { min: 45, max: 69 },
    starting_position: { min: 25, max: 44 },
    poor: { min: 15, max: 24 },
    too_small: { min: 0, max: 14 },
    hyperextension: { min: 106, max: 180 },
    
    phases: {
      too_small: { name: "Too Small Range", color: "#dc3545", description: "Arms not raised enough", emoji: "❌" },
      starting_position: { name: "Starting Position", color: "#6c757d", description: "Arms at side - ready to lift", emoji: "🏁" },
      fair: { name: "Raising", color: "#17a2b8", description: "Lifting toward shoulder height", emoji: "🔄" },
      excellent: { name: "Shoulder Height", color: "#28a745", description: "Perfect shoulder height", emoji: "🎯" },
      hyperextension: { name: "Too High", color: "#721c24", description: "DANGER: Risk of shoulder impingement", emoji: "🚨" }
    }
  }
};

// Generate ADVANCED_ANGLE_THRESHOLDS from EXERCISE_CONFIG (for backward compatibility)
export const ADVANCED_ANGLE_THRESHOLDS = Object.fromEntries(
  Object.entries(EXERCISE_CONFIG).map(([exercise, config]) => [
    exercise,
    {
      elbow: {
        excellent: config.excellent,
        good: config.good,
        fair: config.fair,
        poor: config.poor, // Now uses the actual poor range
        hyperextension: config.hyperextension
      }
    }
  ])
);

// Generate RANGE_OF_MOTION_PHASES from EXERCISE_CONFIG (for backward compatibility)
export const RANGE_OF_MOTION_PHASES = Object.fromEntries(
  Object.entries(EXERCISE_CONFIG).map(([exercise, config]) => [
    exercise,
    {
      too_small: { min: config.too_small.min, max: config.too_small.max, ...config.phases.too_small },
      at_low_rep: { min: config.starting_position.min, max: config.starting_position.max, ...config.phases.starting_position },
      in_motion: { min: config.poor.min, max: config.fair.max, ...config.phases.fair }, // Poor + Fair = in_motion
      at_up_rep: { min: config.good.min, max: config.excellent.max, ...config.phases.excellent }, // Good + Excellent = at_up_rep
      hyperextended: { min: config.hyperextension.min, max: config.hyperextension.max, ...config.phases.hyperextension }
    }
  ])
);

// ===== CORE CALCULATION FUNCTIONS =====

/**
 * Calculate angle between three points
 */
export function calculateAngle(point1, point2, point3, confidenceThreshold = 0.3) {
  if (!point1 || !point2 || !point3 || 
      point1[2] < confidenceThreshold || 
      point2[2] < confidenceThreshold || 
      point3[2] < confidenceThreshold) {
    return null;
  }
  
  const dx1 = point1[0] - point2[0];
  const dy1 = point1[1] - point2[1];
  const dx2 = point3[0] - point2[0];
  const dy2 = point3[1] - point2[1];
  
  const dot = dx1 * dx2 + dy1 * dy2;
  const mag1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
  const mag2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
  
  if (mag1 < 5.0 || mag2 < 5.0) return null;
  
  const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  const angleRad = Math.acos(cosTheta);
  const angleDeg = angleRad * (180 / Math.PI);
  
  return angleDeg;
}

/**
 * Calculate arm angles for both left and right arms with quality assessment
 */
export function calculateArmAngles(keypoints, exerciseType = 'shoulder_press') {
  if (!keypoints || keypoints.length < 17) {
    return { leftArm: null, rightArm: null, quality: 'insufficient_keypoints' };
  }
  
  const smoothedKeypoints = smoothKeypoints(keypoints);
  
  // YOLO keypoint indices
  const LEFT_WRIST = 9, LEFT_ELBOW = 7, LEFT_SHOULDER = 5;
  const RIGHT_WRIST = 10, RIGHT_ELBOW = 8, RIGHT_SHOULDER = 6;
  
  let leftArmAngle = null, rightArmAngle = null;
  let qualityMetrics = {
    leftConfidenceSum: 0,
    rightConfidenceSum: 0,
    leftMinDistance: 0,
    rightMinDistance: 0
  };
  
  // Calculate left arm angle
  const leftWrist = smoothedKeypoints[LEFT_WRIST];
  const leftElbow = smoothedKeypoints[LEFT_ELBOW];
  const leftShoulder = smoothedKeypoints[LEFT_SHOULDER];
  
  // Check if all required keypoints are visible with good confidence
  if (leftWrist && leftElbow && leftShoulder && 
      leftWrist[2] > 0.5 && leftElbow[2] > 0.5 && leftShoulder[2] > 0.5) {
    leftArmAngle = calculateAngle(leftWrist, leftElbow, leftShoulder);
    qualityMetrics.leftConfidenceSum = leftWrist[2] + leftElbow[2] + leftShoulder[2];
    
    const dist1 = Math.sqrt(Math.pow(leftWrist[0] - leftElbow[0], 2) + Math.pow(leftWrist[1] - leftElbow[1], 2));
    const dist2 = Math.sqrt(Math.pow(leftElbow[0] - leftShoulder[0], 2) + Math.pow(leftElbow[1] - leftShoulder[1], 2));
    qualityMetrics.leftMinDistance = Math.min(dist1, dist2);
  }
  
  // Calculate right arm angle
  const rightWrist = smoothedKeypoints[RIGHT_WRIST];
  const rightElbow = smoothedKeypoints[RIGHT_ELBOW];
  const rightShoulder = smoothedKeypoints[RIGHT_SHOULDER];
  
  // Check if all required keypoints are visible with good confidence
  if (rightWrist && rightElbow && rightShoulder && 
      rightWrist[2] > 0.5 && rightElbow[2] > 0.5 && rightShoulder[2] > 0.5) {
    rightArmAngle = calculateAngle(rightWrist, rightElbow, rightShoulder);
    qualityMetrics.rightConfidenceSum = rightWrist[2] + rightElbow[2] + rightShoulder[2];
    
    const dist1 = Math.sqrt(Math.pow(rightWrist[0] - rightElbow[0], 2) + Math.pow(rightWrist[1] - rightElbow[1], 2));
    const dist2 = Math.sqrt(Math.pow(rightElbow[0] - rightShoulder[0], 2) + Math.pow(rightElbow[1] - rightShoulder[1], 2));
    qualityMetrics.rightMinDistance = Math.min(dist1, dist2);
  }
  
  // Determine overall quality
  const avgConfidence = (qualityMetrics.leftConfidenceSum + qualityMetrics.rightConfidenceSum) / 6;
  let quality = 'fair';
  if (avgConfidence > 0.9) {
    quality = 'excellent';
  } else if (avgConfidence < 0.6) {
    quality = 'poor';
  }

  // Generate form assessment - BUT ONLY IF WE HAVE ARM DATA
  let formAssessment = null;
  let leftConfidence = qualityMetrics.leftConfidenceSum > 0 ? qualityMetrics.leftConfidenceSum / 3 : 0;
  let rightConfidence = qualityMetrics.rightConfidenceSum > 0 ? qualityMetrics.rightConfidenceSum / 3 : 0;

  // Check if we have at least one arm visible
  if (leftArmAngle !== null || rightArmAngle !== null) {
    formAssessment = {
      leftArm: leftArmAngle !== null ? assessAdvancedAngleQuality(leftArmAngle, exerciseType, 'elbow', leftConfidence) : 
        { score: 0, level: 'no_data', feedback: 'Left arm not visible', color: '#6c757d', emoji: '❓' },
      rightArm: rightArmAngle !== null ? assessAdvancedAngleQuality(rightArmAngle, exerciseType, 'elbow', rightConfidence) :
        { score: 0, level: 'no_data', feedback: 'Right arm not visible', color: '#6c757d', emoji: '❓' },
      symmetry: assessSymmetry(leftArmAngle, rightArmAngle),
      exerciseType: exerciseType
    };
  } else {
    // No arms visible at all
    formAssessment = {
      leftArm: { score: 0, level: 'no_data', feedback: 'Left arm not visible - check camera angle', color: '#6c757d', emoji: '❓' },
      rightArm: { score: 0, level: 'no_data', feedback: 'Right arm not visible - check camera angle', color: '#6c757d', emoji: '❓' },
      symmetry: { score: 0, level: 'no_data', feedback: 'Cannot assess symmetry - no arms visible', color: '#6c757d', emoji: '❓' },
      exerciseType: exerciseType
    };
  }

  // Calculate overall score - BUT ONLY IF WE HAVE ARM DATA
  let overallScore = 0;
  let hasCriticalIssue = false;
  let hasStartingPosition = false;
  
  // Only proceed with scoring if we have at least one arm visible
  if (leftArmAngle !== null || rightArmAngle !== null) {
    // Check for critical safety issues that should severely impact score
    if ((leftArmAngle !== null && (formAssessment.leftArm.isTooSmall || formAssessment.leftArm.isHyperextended)) ||
        (rightArmAngle !== null && (formAssessment.rightArm.isTooSmall || formAssessment.rightArm.isHyperextended))) {
      hasCriticalIssue = true;
    }
    
    // Check if either arm is in starting position
    if ((leftArmAngle !== null && formAssessment.leftArm.level === 'starting_position') || 
        (rightArmAngle !== null && formAssessment.rightArm.level === 'starting_position')) {
      hasStartingPosition = true;
    }
    
    // If critical issues exist, cap the score at 25
    if (hasCriticalIssue) {
      let maxScore = 0;
      if (leftArmAngle !== null && formAssessment.leftArm.score > 0) maxScore = Math.max(maxScore, formAssessment.leftArm.score);
      if (rightArmAngle !== null && formAssessment.rightArm.score > 0) maxScore = Math.max(maxScore, formAssessment.rightArm.score);
      if (leftArmAngle !== null && rightArmAngle !== null && formAssessment.symmetry.score > 0) maxScore = Math.max(maxScore, formAssessment.symmetry.score);
      overallScore = Math.min(25, maxScore);
    } else if (hasStartingPosition) {
      // For starting positions, base score primarily on symmetry and readiness
      // Only consider symmetry if BOTH arms are visible
      if (leftArmAngle !== null && rightArmAngle !== null) {
        overallScore = Math.max(formAssessment.symmetry.score || 0, 75);
      } else {
        // Only one arm visible in starting position
        overallScore = 0;
      }
    } else {
      // Only add symmetry score if BOTH arms are visible
      if (leftArmAngle !== null && rightArmAngle !== null) {
        // Symmetry-first scoring: symmetry dominates, individual arms provide minor adjustments
        const symmetryScore = formAssessment.symmetry.score || 0;
        const avgArmScore = ((formAssessment.leftArm.score || 0) + (formAssessment.rightArm.score || 0)) / 2;
        
        // Symmetry gets 80% weight, average arm quality gets 20% weight
        overallScore = (symmetryScore * 0.8) + (avgArmScore * 0.2);
        
        // Cap based on symmetry: if symmetry is poor, overall score can't be high
        if (symmetryScore < 60) {
          overallScore = Math.min(overallScore, symmetryScore + 10);
        }
      } else {
        // Only one arm visible - cannot assess symmetry properly
        overallScore = 0;
      }
    }
  } else {
    // No arms visible at all
    overallScore = 0;
  }
  
  formAssessment.overallScore = Math.round(overallScore);
  formAssessment.hasCriticalIssue = hasCriticalIssue;
  formAssessment.hasStartingPosition = hasStartingPosition;

  // Add range of motion classification - only if we have arm data
  const rangeOfMotionClassification = (leftArmAngle !== null || rightArmAngle !== null) ? 
    classifyBilateralRangeOfMotion(leftArmAngle, rightArmAngle, exerciseType) :
    {
      overall: { phase: 'no_data', description: 'No arms visible for analysis', color: '#6c757d', emoji: '❓', exerciseType },
      left: { phase: 'no_data', name: 'No Data', isValid: false },
      right: { phase: 'no_data', name: 'No Data', isValid: false },
      asymmetry: 0,
      isSymmetric: false,
      avgAngle: null,
      recommendations: ['📹 Adjust camera to show both arms clearly', '💪 Stand back so arms are fully visible']
    };
  
  return { 
    leftArm: leftArmAngle, 
    rightArm: rightArmAngle, 
    quality,
    metrics: qualityMetrics,
    formAssessment,
    exerciseType,
    rangeOfMotion: rangeOfMotionClassification
  };
}

// ===== ASSESSMENT FUNCTIONS =====

/**
 * Assess the quality of an angle based on exercise type and thresholds
 */
export function assessAdvancedAngleQuality(angle, exerciseType = 'shoulder_press', angleType = 'elbow', confidence = 1.0) {
  if (angle === null || angle === undefined) {
    return {
      score: 0, level: 'poor', feedback: 'Unable to calculate angle - check pose visibility',
      color: '#ff4444', emoji: '❌'
    };
  }

  const exerciseThresholds = ADVANCED_ANGLE_THRESHOLDS[exerciseType];
  if (!exerciseThresholds || !exerciseThresholds[angleType]) {
    return assessAngleQualityDefault(angle, confidence);
  }

  const thresholds = exerciseThresholds[angleType];
  let qualityLevel = 'poor', score = 0, isHyperextended = false, isTooSmall = false;

  // Check for critical safety/effectiveness issues first
  if (thresholds.hyperextension && angle >= thresholds.hyperextension.min && angle <= thresholds.hyperextension.max) {
    qualityLevel = 'hyperextension';
    score = Math.max(5, 15 - (angle - 175) * 2); // Very low score for hyperextension
    isHyperextended = true;
  }
  else if (EXERCISE_CONFIG[exerciseType].too_small && angle >= EXERCISE_CONFIG[exerciseType].too_small.min && angle <= EXERCISE_CONFIG[exerciseType].too_small.max) {
    qualityLevel = 'too_small';
    score = Math.max(5, 20 - angle); // Very low score for insufficient range
    isTooSmall = true;
  }
  else if (thresholds.excellent && angle >= thresholds.excellent.min && angle <= thresholds.excellent.max) {
    qualityLevel = 'excellent';
    score = 90 + (confidence * 10);
  }
  else if (thresholds.good && angle >= thresholds.good.min && angle <= thresholds.good.max) {
    qualityLevel = 'good';
    score = 70 + (confidence * 20);
  }
  else if (thresholds.fair && angle >= thresholds.fair.min && angle <= thresholds.fair.max) {
    qualityLevel = 'fair';
    score = 50 + (confidence * 20);
  }
  else if (EXERCISE_CONFIG[exerciseType].starting_position && angle >= EXERCISE_CONFIG[exerciseType].starting_position.min && angle <= EXERCISE_CONFIG[exerciseType].starting_position.max) {
    qualityLevel = 'starting_position';
    score = 75; // Neutral score for starting position - don't penalize normal rest position
  }
  else if (thresholds.poor && angle >= thresholds.poor.min && angle <= thresholds.poor.max) {
    qualityLevel = 'poor';
    score = 25 + (confidence * 20);
  }
  else {
    qualityLevel = 'poor';
    score = Math.max(10, confidence * 25);
  }

  // Adjust for low confidence
  const confidenceThreshold = FORM_CRITERIA.confidence.fair;
  if (!isHyperextended && !isTooSmall && confidence < confidenceThreshold) {
    score *= 0.7;
    qualityLevel = qualityLevel === 'excellent' ? 'good' : qualityLevel === 'good' ? 'fair' : 'poor';
  }

  const feedback = generateAngleFeedback(angle, exerciseType, angleType, qualityLevel, thresholds, isHyperextended);
  const { color, emoji } = getQualityFormatting(qualityLevel);

  return {
    score: Math.round(score), level: qualityLevel, feedback, color, emoji,
    angle: Math.round(angle), confidence: Math.round(confidence * 100) / 100, 
    isHyperextended, isTooSmall
  };
}

/**
 * Assess symmetry between left and right arm angles
 */
export function assessSymmetry(leftAngle, rightAngle) {
  // Check if we have both arms visible
  if (leftAngle === null && rightAngle === null) {
    return {
      score: 0, level: 'no_data', feedback: 'Cannot assess symmetry - no arms visible in frame',
      difference: null, color: '#6c757d', emoji: '❓'
    };
  }
  
  // Check if only one arm is visible
  if (leftAngle === null || rightAngle === null) {
    const visibleArm = leftAngle !== null ? 'right' : 'left';
    const invisibleArm = leftAngle === null ? 'left' : 'right';
    return {
      score: 0, level: 'no_data', 
      feedback: `Cannot assess symmetry - ${invisibleArm} arm not visible (only ${visibleArm} arm detected)`,
      difference: null, color: '#6c757d', emoji: '❓'
    };
  }

  // Both arms are visible - proceed with normal symmetry assessment
  const difference = Math.abs(leftAngle - rightAngle);
  let level = 'poor', score = 0;

  const symmetryThresholds = FORM_CRITERIA.symmetry;

  if (difference <= symmetryThresholds.excellent) {
    level = 'excellent'; score = 100;
  } else if (difference <= symmetryThresholds.good) {
    level = 'good'; score = 85;
  } else if (difference <= symmetryThresholds.fair) {
    level = 'fair'; score = 70;
  } else {
    level = 'poor'; 
    // Heavily penalize large differences - score drops rapidly after fair threshold
    score = Math.max(0, 50 - difference);
  }

  const feedback = `${Math.round(difference)}° difference between arms`;
  const { color, emoji } = getQualityFormatting(level);

  return { score, level, feedback, color, emoji, difference: Math.round(difference) };
}

/**
 * Get color and emoji formatting for quality levels
 */
export function getQualityFormatting(qualityLevel) {
  const formatting = {
    excellent: { color: '#00aa00', emoji: '🏆' },
    good: { color: '#66bb6a', emoji: '✅' },
    fair: { color: '#ff9800', emoji: '⚠️' },
    starting_position: { color: '#6c757d', emoji: '🏁' },
    poor: { color: '#f44336', emoji: '❌' },
    too_small: { color: '#dc3545', emoji: '❌' },
    hyperextension: { color: '#dc3545', emoji: '🚨' },
    no_data: { color: '#6c757d', emoji: '❓' },
    error: { color: '#9e9e9e', emoji: '❓' }
  };
  return formatting[qualityLevel] || formatting.error;
}

// ===== RANGE OF MOTION FUNCTIONS =====

/**
 * Classify the range of motion phase for a given angle and exercise
 */
export function classifyRangeOfMotion(angle, exerciseType = 'shoulder_press') {
  if (angle === null || angle === undefined) {
    return {
      phase: 'unknown', name: 'Unknown', color: '#6c757d',
      description: 'Cannot determine range of motion - angle not available',
      emoji: '❓', angle: null, exerciseType, isValid: false
    };
  }

  const phases = RANGE_OF_MOTION_PHASES[exerciseType];
  if (!phases) {
    return {
      phase: 'unsupported', name: 'Unsupported Exercise', color: '#6c757d',
      description: `Exercise type '${exerciseType}' not supported`,
      emoji: '❓', angle: Math.round(angle), exerciseType, isValid: false
    };
  }

  for (const [phaseKey, phaseData] of Object.entries(phases)) {
    if (angle >= phaseData.min && angle <= phaseData.max) {
      return {
        phase: phaseKey, name: phaseData.name, color: phaseData.color,
        description: phaseData.description, emoji: phaseData.emoji,
        angle: Math.round(angle), exerciseType, isValid: true,
        isDangerous: phaseKey === 'hyperextended' || phaseKey === 'too_small',
        isOptimal: phaseKey === 'at_up_rep',
        isStartPosition: phaseKey === 'at_low_rep'
      };
    }
  }

  return {
    phase: 'unknown', name: 'Unknown Phase', color: '#6c757d',
    description: `Angle ${Math.round(angle)}° doesn't match any known phase`,
    emoji: '❓', angle: Math.round(angle), exerciseType, isValid: false
  };
}

/**
 * Classify range of motion for both arms and provide combined assessment
 */
export function classifyBilateralRangeOfMotion(leftAngle, rightAngle, exerciseType = 'shoulder_press') {
  const leftClassification = classifyRangeOfMotion(leftAngle, exerciseType);
  const rightClassification = classifyRangeOfMotion(rightAngle, exerciseType);
  
  let overallPhase = 'unknown', overallDescription = '', overallColor = '#6c757d', overallEmoji = '❓';

  if (leftClassification.isValid && rightClassification.isValid) {
    if (leftClassification.phase === rightClassification.phase) {
      overallPhase = leftClassification.phase;
      overallDescription = leftClassification.description;
      overallColor = leftClassification.color;
      overallEmoji = leftClassification.emoji;
    } else {
      const phasePriority = { 'hyperextended': 5, 'too_small': 4, 'in_motion': 3, 'at_up_rep': 2, 'at_low_rep': 1 };
      const leftPriority = phasePriority[leftClassification.phase] || 0;
      const rightPriority = phasePriority[rightClassification.phase] || 0;

      if (leftPriority >= rightPriority) {
        overallPhase = leftClassification.phase;
        overallColor = leftClassification.color;
      } else {
        overallPhase = rightClassification.phase;
        overallColor = rightClassification.color;
      }
      overallDescription = `Asymmetric: ${leftClassification.name} (L) vs ${rightClassification.name} (R)`;
      overallEmoji = '⚖️';
    }
  } else if (leftClassification.isValid) {
    overallPhase = leftClassification.phase;
    overallDescription = `Left arm only: ${leftClassification.description}`;
    overallColor = leftClassification.color;
    overallEmoji = leftClassification.emoji;
  } else if (rightClassification.isValid) {
    overallPhase = rightClassification.phase;
    overallDescription = `Right arm only: ${rightClassification.description}`;
    overallColor = rightClassification.color;
    overallEmoji = rightClassification.emoji;
  }

  let asymmetry = 0;
  if (leftAngle !== null && rightAngle !== null) {
    asymmetry = Math.abs(leftAngle - rightAngle);
  }

  return {
    overall: { phase: overallPhase, description: overallDescription, color: overallColor, emoji: overallEmoji, exerciseType },
    left: leftClassification,
    right: rightClassification,
    asymmetry: Math.round(asymmetry),
    isSymmetric: asymmetry <= 15,
    avgAngle: leftAngle !== null && rightAngle !== null ? Math.round((leftAngle + rightAngle) / 2) : null,
    recommendations: generateRangeOfMotionRecommendations(leftClassification, rightClassification, asymmetry)
  };
}

// ===== UTILITY FUNCTIONS =====

/**
 * Apply smoothing to keypoints
 */
export function smoothKeypoints(keypoints) {
  return keypoints; // Simple implementation - could add temporal smoothing
}

/**
 * Filter keypoints to remove hip and leg keypoints
 */
export function filterKeypoints(keypoints, names = []) {
  const filteredKeypoints = [], filteredNames = [];
  
  for (let i = 0; i < keypoints.length; i++) {
    if (i < 11 || i > 16) {
      filteredKeypoints.push(keypoints[i]);
      filteredNames.push(names && names[i] ? names[i] : `kp_${i}`);
    }
  }
  
  return { keypoints: filteredKeypoints, names: filteredNames };
}

/**
 * Generate CSV data from keypoints
 */
export function generateCSV(keypoints, names, filename = 'unknown') {
  if (!Array.isArray(keypoints) || keypoints.length === 0) {
    return { full: 'filename\n' + filename, headers: 'filename', values: filename, dataOnly: filename };
  }

  let headers = ['filename'], values = [filename];
  
  for (let i = 0; i < keypoints.length; i++) {
    const keypoint = keypoints[i];
    if (!Array.isArray(keypoint) || keypoint.length < 3) continue;
    
    const [x, y, conf] = keypoint;
    const name = names && names[i] ? names[i] : `kp_${i}`;
    
    headers.push(`${name}_x`, `${name}_y`, `${name}_conf`);
    values.push(
      (typeof x === 'number' ? x.toFixed(1) : '0.0'),
      (typeof y === 'number' ? y.toFixed(1) : '0.0'),
      (typeof conf === 'number' ? conf.toFixed(3) : '0.000')
    );
  }
  
  const csvHeaders = headers.join(',');
  const csvValues = values.join(',');
  
  return { full: csvHeaders + '\n' + csvValues, headers: csvHeaders, values: csvValues, dataOnly: csvValues };
}

/**
 * Default keypoint names for YOLO pose model
 */
export const DEFAULT_KEYPOINT_NAMES = [
  'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
  'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
  'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
];

/**
 * Validate keypoints data structure
 */
export function isValidKeypoints(keypoints) {
  return (
    Array.isArray(keypoints) &&
    keypoints.length > 5 &&
    keypoints.every(kp => Array.isArray(kp) && kp.length >= 3 && 
      typeof kp[0] === 'number' && typeof kp[1] === 'number' && typeof kp[2] === 'number')
  );
}

// ===== HELPER FUNCTIONS =====

function assessAngleQualityDefault(angle, confidence) {
  let qualityLevel = 'fair', score = 60;
  if (angle >= 30 && angle <= 150) { qualityLevel = 'good'; score = 75; }
  else if (angle < 15 || angle > 165) { qualityLevel = 'poor'; score = 30; }
  
  score = score * confidence;
  const feedback = `${Math.round(angle)}° - General assessment (${Math.round(confidence * 100)}% confidence)`;
  const { color, emoji } = getQualityFormatting(qualityLevel);
  
  return { score: Math.round(score), level: qualityLevel, feedback, color, emoji, angle: Math.round(angle), confidence: Math.round(confidence * 100) / 100 };
}

function generateAngleFeedback(angle, exerciseType, angleType, qualityLevel, thresholds, isHyperextended = false) {
  const roundedAngle = Math.round(angle);
  const exerciseNames = { shoulder_press: 'Shoulder Press', bicep_curl: 'Bicep Curl', overhead_press: 'Overhead Press', lateral_raise: 'Lateral Raise' };
  const exerciseName = exerciseNames[exerciseType] || exerciseType;

  if (qualityLevel === 'hyperextension' || isHyperextended) {
    return `🚨 DANGER: ${exerciseName} hyperextension (${roundedAngle}°) - STOP and reduce range!`;
  }

  switch (qualityLevel) {
    case 'excellent': return `${exerciseName}: Perfect ${angleType} angle (${roundedAngle}°) - optimal form!`;
    case 'good': return `${exerciseName}: Good ${angleType} angle (${roundedAngle}°) - nice form!`;
    case 'fair': 
      if (thresholds.excellent && angle < thresholds.excellent.min) return `${exerciseName}: ${angleType} angle (${roundedAngle}°) - try extending a bit more`;
      else if (thresholds.excellent && angle > thresholds.excellent.max) return `${exerciseName}: ${angleType} angle (${roundedAngle}°) - avoid overextending`;
      return `${exerciseName}: Acceptable ${angleType} angle (${roundedAngle}°)`;
    case 'starting_position': return `${exerciseName}: Starting position (${roundedAngle}°) - ready to begin movement`;
    case 'too_small': return `${exerciseName}: Range too small (${roundedAngle}°) - increase range of motion for effectiveness`;
    case 'poor':
      if (thresholds.fair && angle < thresholds.fair.min) return `${exerciseName}: ${angleType} angle too limited (${roundedAngle}°) - increase range of motion`;
      else if (thresholds.fair && angle > thresholds.fair.max) return `${exerciseName}: ${angleType} angle excessive (${roundedAngle}°) - reduce range for safety`;
      return `${exerciseName}: Poor ${angleType} angle (${roundedAngle}°) - check form`;
    default: return `${exerciseName}: ${angleType} angle ${roundedAngle}°`;
  }
}

function generateRangeOfMotionRecommendations(leftClass, rightClass, asymmetry) {
  const recommendations = [];

  if (leftClass.phase === 'hyperextended' || rightClass.phase === 'hyperextended') {
    recommendations.push('🚨 IMMEDIATE: Reduce range of motion to prevent injury');
    recommendations.push('⚠️ Stop hyperextending - target 160-175° maximum');
    return recommendations;
  }

  if (leftClass.phase === 'too_small' || rightClass.phase === 'too_small') {
    recommendations.push('📈 Increase range of motion for better muscle activation');
    recommendations.push('💪 Focus on full extension while maintaining control');
  }

  if (asymmetry > 15) {
    recommendations.push(`⚖️ Work on symmetry - ${asymmetry}° difference between arms`);
    recommendations.push('🎯 Focus on moving both arms equally');
  }

  if (leftClass.phase === 'at_up_rep' && rightClass.phase === 'at_up_rep') {
    recommendations.push('🏆 Excellent top position - hold briefly then control the descent');
  } else if (leftClass.phase === 'at_low_rep' && rightClass.phase === 'at_low_rep') {
    recommendations.push('📍 Good starting position - ready for the next rep');
  } else if (leftClass.phase === 'in_motion' || rightClass.phase === 'in_motion') {
    recommendations.push('🔄 Keep moving smoothly through the range');
    recommendations.push('⏱️ Control the tempo - don\'t rush the movement');
  }

  if (recommendations.length === 0) {
    recommendations.push('✅ Good form - maintain this range of motion');
    recommendations.push('🎯 Focus on controlled, smooth movement');
  }

  return recommendations;
}