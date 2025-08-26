import { useState, useEffect } from 'react';

function getIsDocumentHidden() {
  return typeof document !== 'undefined' && document.hidden;
}

/**
 * A custom hook that tracks whether the current browser tab is visible or hidden.
 * It uses the Page Visibility API.
 *
 * @returns {boolean} `true` if the page is visible, `false` if it is hidden.
 */
export function usePageVisibility() {
  const [isVisible, setIsVisible] = useState(!getIsDocumentHidden());

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      setIsVisible(!document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return isVisible;
}
