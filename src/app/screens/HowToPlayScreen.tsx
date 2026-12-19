import type { ReactElement, ReactNode } from 'react';
import { HELP_COPY } from '../../content/en-GB.ts';
import { ArrowIcon, BackIcon, RotateIcon, SwapIcon } from '../../components/Icons.tsx';
import { PiecePreview } from '../../components/PiecePreview.tsx';

export interface HowToPlayScreenProps {
  readonly gesturesEnabled: boolean;
  readonly isIosSafari: boolean;
  readonly onClose: () => void;
}

function HelpStepCard({ title, short, detail, diagram }: {
  readonly title: string;
  readonly short: string;
  readonly detail: string;
  readonly diagram: ReactNode;
}): ReactElement {
  return (
    <article className="jb-card jb-help-card">
      <h2>{title}</h2>
      <div className="jb-help-diagram" aria-hidden="true">{diagram}</div>
      <p style={{ margin: 0 }}>{short}</p>
      <p className="jb-field-hint">{detail}</p>
    </article>
  );
}

function HelpStepsGrid(): ReactElement {
  return (
    <div className="jb-help-grid">
      <HelpStepCard {...HELP_COPY.steps[0]} diagram={<><PiecePreview pieceId={1} cellPx={16} /><ArrowIcon direction="right" size={20} /><PiecePreview pieceId={1} cellPx={16} /></>} />
      <HelpStepCard {...HELP_COPY.steps[1]} diagram={<><PiecePreview pieceId={3} cellPx={16} /><RotateIcon direction="cw" size={20} /><div style={{ transform: 'rotate(90deg)' }}><PiecePreview pieceId={3} cellPx={16} /></div></>} />
      <HelpStepCard {...HELP_COPY.steps[2]} diagram={<PiecePreview pieceId={2} cellPx={16} />} />
      <HelpStepCard {...HELP_COPY.steps[3]} diagram={<><PiecePreview pieceId={5} cellPx={15} /><SwapIcon size={20} /><PiecePreview pieceId={3} cellPx={15} /></>} />
    </div>
  );
}

export function HowToPlayScreen({ gesturesEnabled, isIosSafari, onClose }: HowToPlayScreenProps): ReactElement {
  return (
    <main className="jb-page jb-page-wide">
      <header className="jb-page-header">
        <button type="button" className="jb-btn" style={{ padding: 10 }} aria-label="Back" onClick={onClose}><BackIcon /></button>
        <h1>{HELP_COPY.title}</h1>
        <span className="jb-header-spacer" aria-hidden="true" />
      </header>
      {!gesturesEnabled && <div className="jb-notice" role="status"><span>{HELP_COPY.gesturesOffNote}</span></div>}
      <HelpStepsGrid />
      <p className="jb-field-hint" style={{ textAlign: 'center', fontWeight: 700 }}>{HELP_COPY.topRoomTip}</p>
      <section className="jb-card jb-kbd-card">
        <h2>{HELP_COPY.keyboardHeading}</h2>
        {HELP_COPY.shortcuts.map((s) => (
          <div key={s.label} className="jb-kbd-row"><span>{s.label}</span><span className="jb-kbd-chip">{s.keys}</span></div>
        ))}
      </section>
      {isIosSafari && <p className="jb-field-hint" style={{ textAlign: 'center' }}>{HELP_COPY.iosInstallNote}</p>}
      <button type="button" className="jb-btn jb-btn-primary" onClick={onClose}>{HELP_COPY.gotIt}</button>
    </main>
  );
}
