/**
 * Dynamically configure the API endpoint.
 * Priority:
 * 1. URL Query Parameter (`?backend=...`)
 * 2. localStorage (`brobot:backendUrl`)
 * 3. Hardcoded default
 */
function getBaseUrl() {
  try {
    // 1. Check for URL query parameter
    const urlParams = new URLSearchParams(window.location.search);
    const backendUrlFromQuery = urlParams.get('backend');
    if (backendUrlFromQuery) {
      // Basic validation to ensure it looks like a URL
      if (backendUrlFromQuery.startsWith('http')) {
        return backendUrlFromQuery;
      }
      return `http://${backendUrlFromQuery}`;
    }

    // 2. Check for localStorage value
    const backendUrlFromStorage = localStorage.getItem('brobot:backendUrl');
    if (backendUrlFromStorage) {
      return backendUrlFromStorage;
    }
  } catch (e) {
    // If window or localStorage is not available (e.g. SSR), fallback safely.
    console.error("Could not access browser storage. Falling back to default API URL.", e);
  }

  // 3. Fallback to the hardcoded default
  return 'http://localhost:5001';
}

const API_CONFIG = {
  BASE_URL: getBaseUrl(),
};

export default API_CONFIG;
