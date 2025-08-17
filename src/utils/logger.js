// Simple logger with runtime-configurable level via localStorage('brobot:logLevel')
// Levels: 'silent' < 'error' < 'warn' < 'info' < 'debug'
const LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };

function getLevel() {
  try {
    const stored = window.localStorage.getItem('brobot:logLevel');
    if (stored && LEVELS[stored] !== undefined) return stored;
  } catch (_) {}
  // Default to 'warn' in production-like flows
  return 'warn';
}

let currentLevel = getLevel();

function setLevel(level) {
  if (LEVELS[level] === undefined) return;
  currentLevel = level;
  try { window.localStorage.setItem('brobot:logLevel', level); } catch (_) {}
}

function shouldLog(level) {
  return LEVELS[level] <= LEVELS[currentLevel];
}

const logger = {
  setLevel,
  get level() { return currentLevel; },
  debug: (...args) => { if (shouldLog('debug')) console.debug('[brobot]', ...args); },
  info: (...args) => { if (shouldLog('info')) console.info('[brobot]', ...args); },
  warn: (...args) => { if (shouldLog('warn')) console.warn('[brobot]', ...args); },
  error: (...args) => { if (shouldLog('error')) console.error('[brobot]', ...args); },
};

export default logger;
