import type { ReactElement } from 'react';
import type { PwaState } from '../../pwa/register.ts';
import { ABOUT_COPY, HELP_COPY } from '../../content/en-GB.ts';
import { ASSET_CREDITS } from '../../content/credits.ts';
import { BackIcon } from '../../components/Icons.tsx';

export interface AboutScreenProps {
  readonly pwa: PwaState;
  readonly memoryMode: boolean;
  readonly canActivateUpdate: boolean;
  readonly onInstall: () => void;
  readonly onRetryOffline: () => void;
  readonly onUpdateNow: () => void;
  readonly onBack: () => void;
}

function getOfflineText(status: PwaState['offlineStatus']): string {
  if (status === 'ready') return ABOUT_COPY.offlineReady;
  if (status === 'checking') return ABOUT_COPY.offlineChecking;
  return ABOUT_COPY.offlineNotReady;
}

function PwaStatusCard(props: AboutScreenProps): ReactElement {
  const { pwa } = props;
  return (
    <section className="jb-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong style={{ fontSize: 20, fontFamily: 'var(--font-display)' }}>{ABOUT_COPY.version}</strong>
      <p style={{ margin: 0 }} className={pwa.offlineStatus === 'ready' ? 'jb-notice-success' : 'jb-field-hint'}>{getOfflineText(pwa.offlineStatus)}</p>
      {pwa.offlineStatus === 'not-ready' && <button type="button" className="jb-btn" onClick={props.onRetryOffline}>Retry</button>}
      {pwa.canInstall && !pwa.isStandalone && <button type="button" className="jb-btn jb-btn-primary" onClick={props.onInstall}>{ABOUT_COPY.install}</button>}
      {pwa.isIosSafari && !pwa.isStandalone && <p className="jb-field-hint">{HELP_COPY.iosInstallNote}</p>}
      {pwa.updateAvailable && props.canActivateUpdate && <button type="button" className="jb-btn jb-btn-highlight" onClick={props.onUpdateNow}>{ABOUT_COPY.updateNow}</button>}
    </section>
  );
}

function CreditsCard(): ReactElement {
  return (
    <section className="jb-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>{ABOUT_COPY.creditsHeading}</h2>
      {ASSET_CREDITS.map((c) => (
        <div key={c.title} style={{ fontSize: 14 }}>
          <strong>{c.category}:</strong> {c.title}
          <div className="jb-field-hint">{c.author} · {c.method} · {c.licence}</div>
        </div>
      ))}
    </section>
  );
}

export function AboutScreen(props: AboutScreenProps): ReactElement {
  return (
    <main className="jb-page">
      <header className="jb-page-header">
        <button type="button" className="jb-btn" style={{ padding: 10 }} aria-label="Back" onClick={props.onBack}><BackIcon /></button>
        <h1>{ABOUT_COPY.title}</h1>
        <span className="jb-header-spacer" aria-hidden="true" />
      </header>
      <PwaStatusCard {...props} />
      <section className="jb-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>{ABOUT_COPY.privacyHeading}</h2>
        <p style={{ margin: 0, fontSize: 14 }}>{props.memoryMode ? ABOUT_COPY.privacyMemory : ABOUT_COPY.privacyBrowser}</p>
        <p style={{ margin: 0, fontSize: 14 }}>{ABOUT_COPY.privacyHosting}</p>
      </section>
      <CreditsCard />
    </main>
  );
}
