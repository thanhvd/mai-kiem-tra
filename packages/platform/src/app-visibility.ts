/**
 * Reports when the app goes to the background and when it comes back. Browsers
 * and the WebViews of both apps send the same event. Returns the unsubscriber.
 */
export function watchAppVisibility(onChange: (visible: boolean) => void): () => void {
  const report = () => {
    onChange(document.visibilityState === 'visible');
  };
  document.addEventListener('visibilitychange', report);
  return () => {
    document.removeEventListener('visibilitychange', report);
  };
}
