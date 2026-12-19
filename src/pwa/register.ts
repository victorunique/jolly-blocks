import type { SwProbeReply } from './protocol.ts';

export type OfflineStatus = 'checking' | 'ready' | 'not-ready';

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  readonly offlineStatus: OfflineStatus;
  readonly updateAvailable: boolean;
  readonly canInstall: boolean;
  readonly isStandalone: boolean;
  readonly isIosSafari: boolean;
}

export class PwaCoordinator {
  private registration: ServiceWorkerRegistration | null = null;
  private deferredInstall: BeforeInstallPromptEvent | null = null;
  private reloadingForUpdate = false;
  private readonly listeners = new Set<(state: PwaState) => void>();
  private state: PwaState = {
    offlineStatus: 'checking',
    updateAvailable: false,
    canInstall: false,
    isStandalone: detectStandalone(),
    isIosSafari: detectIosSafari(),
  };

  public getState(): PwaState {
    return this.state;
  }

  public subscribe(listener: (state: PwaState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public init(): () => void {
    const onInstallPrompt = (e: Event): void => {
      e.preventDefault();
      this.deferredInstall = e as BeforeInstallPromptEvent;
      this.emit({ canInstall: !this.state.isStandalone });
    };
    const onInstalled = (): void => {
      this.deferredInstall = null;
      this.emit({ canInstall: false, isStandalone: true });
    };
    const onPageShow = (): void => {
      void this.probeOfflineReady();
    };
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('pageshow', onPageShow);

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      void this.registerWorker();
    } else {
      this.emit({ offlineStatus: 'not-ready' });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('pageshow', onPageShow);
    };
  }

  public async promptInstall(): Promise<void> {
    if (!this.deferredInstall) return;
    const prompt = this.deferredInstall;
    this.deferredInstall = null;
    this.emit({ canInstall: false });
    await prompt.prompt();
    await prompt.userChoice;
  }

  public async probeOfflineReady(): Promise<void> {
    if (!('serviceWorker' in navigator)) {
      this.emit({ offlineStatus: 'not-ready' });
      return;
    }
    const controller = navigator.serviceWorker.controller;
    if (!controller) {
      this.emit({ offlineStatus: 'not-ready' });
      return;
    }
    const reply = await sendProbe(controller, __APP_BUILD_ID__);
    this.emit({ offlineStatus: reply?.ready ? 'ready' : 'not-ready' });
  }

  public activateWaitingUpdate(): boolean {
    const waiting = this.registration?.waiting;
    if (!waiting) return false;
    this.reloadingForUpdate = true;
    waiting.postMessage({ type: 'ACTIVATE', buildId: __APP_BUILD_ID__ });
    return true;
  }

  private async registerWorker(): Promise<void> {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.registration = reg;
      if (reg.waiting) this.emit({ updateAvailable: true });
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            this.emit({ updateAvailable: true });
          } else if (installing.state === 'activated') {
            void this.probeOfflineReady();
          }
        });
      });
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (this.reloadingForUpdate) {
          this.reloadingForUpdate = false;
          window.location.reload();
        } else {
          void this.probeOfflineReady();
        }
      });
      await this.probeOfflineReady();
    } catch {
      this.emit({ offlineStatus: 'not-ready' });
    }
  }

  private emit(patch: Partial<PwaState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}

function sendProbe(worker: ServiceWorker, buildId: string): Promise<SwProbeReply | null> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => { resolve(null); }, 1500);
    channel.port1.onmessage = (event: MessageEvent<SwProbeReply>) => {
      window.clearTimeout(timer);
      resolve(event.data);
    };
    worker.postMessage({ type: 'PROBE', buildId }, [channel.port2]);
  });
}

function detectStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function detectIosSafari(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}
