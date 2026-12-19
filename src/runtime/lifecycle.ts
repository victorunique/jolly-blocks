export interface LifecycleCallbacks {
  readonly onInterruptPause: () => void;
  readonly onPageHide: () => void;
  readonly onVisible: () => void;
}

export function attachLifecycleListeners(
  callbacks: LifecycleCallbacks,
  signal: AbortSignal,
): void {
  const onVisibility = (): void => {
    if (document.hidden) callbacks.onInterruptPause();
    else callbacks.onVisible();
  };
  document.addEventListener('visibilitychange', onVisibility, { signal });
  window.addEventListener('blur', callbacks.onInterruptPause, { signal });
  window.addEventListener('orientationchange', callbacks.onInterruptPause, { signal });
  window.addEventListener('pagehide', callbacks.onPageHide, { signal });
}
