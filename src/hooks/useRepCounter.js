import { useState, useRef } from 'react';

/**
 * useRepCounter
 * - call onPhase(phaseName) with the current pose phase (e.g. 'at_low_rep' or 'at_up_rep')
 * - increments count on a low->up transition and debounces duplicates
 */
export default function useRepCounter({ initialTarget = 10 } = {}) {
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  const [target, setTargetState] = useState(clamp(initialTarget, 2, 20));
  const [count, setCount] = useState(0);

  const prevPhaseRef = useRef(null);
  const waitingForDownRef = useRef(false);
  const sawDownRef = useRef(false);
  const lastCountTimeRef = useRef(0);
  const MIN_MS_BETWEEN_REPS = 350; // simple debounce

  function setTarget(value) {
    setTargetState(clamp(value, 2, 20));
  }

  function incrementTarget() {
    setTargetState(t => clamp(t + 1, 2, 20));
  }

  function decrementTarget() {
    setTargetState(t => clamp(t - 1, 2, 20));
  }

  function reset() {
    setCount(0);
    prevPhaseRef.current = null;
    waitingForDownRef.current = false;
    lastCountTimeRef.current = 0;
  }

  /**
   * onPhase: call with phase string from pose calculations (e.g. 'at_low_rep' / 'at_up_rep')
   */
  function onPhase(phase) {
    if (!phase) return;
    const prev = prevPhaseRef.current;
    // Debug: log incoming phase and previous phase
    try {
      // keep logs minimal
      // eslint-disable-next-line no-console
      console.log('[repCounter] onPhase()', { phase, prev, waitingForDown: waitingForDownRef.current, lastCountTime: lastCountTimeRef.current });
    } catch (e) {}
    if (phase === prev) return;

    const now = Date.now();

    // Track that we've seen a low/down position (allow low -> motion -> up sequences)
    if (phase === 'at_low_rep') {
      sawDownRef.current = true;
      waitingForDownRef.current = false;
    }

    // If we reach the top and we previously saw a low, count the rep
    if (phase === 'at_up_rep') {
      if (sawDownRef.current && !waitingForDownRef.current && now - lastCountTimeRef.current > MIN_MS_BETWEEN_REPS) {
        setCount(c => c + 1);
        lastCountTimeRef.current = now;
        waitingForDownRef.current = true;
        sawDownRef.current = false; // consume the down event
        try {
          // eslint-disable-next-line no-console
          console.log('[repCounter] counted rep, newCount ~ increment scheduled', { time: now });
        } catch (e) {}
      }
    }

    prevPhaseRef.current = phase;
  }

  return {
    count,
    target,
    setTarget,
    incrementTarget,
    decrementTarget,
    reset,
    onPhase
  };
}
