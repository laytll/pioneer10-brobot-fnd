import { useState, useEffect } from 'react';

/**
 * Returns the current visibility state of the document.
 * This function checks if the `document` object is available, making it safe
 * for server-side rendering environments.
 * @returns {boolean} True if the document is visible, false otherwise.
 */
function getIsDocumentVisible() {
  if (typeof document === 'undefined') {
    return true; // Assume visible in non-browser environments
  }
  return !document.hidden;
}

/**
 * A custom React hook that tracks the page's visibility state.
 * It uses the Page Visibility API to determine if the page is currently
 * visible to the user.
 *
 * @returns {boolean} `true` if the page is visible, `false` otherwise.
 */
export function usePageVisibility() {
  const [isVisible, setIsVisible] = useState(getIsDocumentVisible());

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsVisible(getIsDocumentVisible());
    };

    // Ensure this only runs in a browser environment
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);

  return isVisible;
}
