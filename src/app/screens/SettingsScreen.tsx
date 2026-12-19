import type { ReactElement } from 'react';
import type { Preferences } from '../../storage/types.ts';
import { SETTINGS_COPY } from '../../content/en-GB.ts';
import { BackIcon, HelpIcon } from '../../components/Icons.tsx';

export interface SettingsScreenProps {
  readonly preferences: Preferences;
  readonly canResetData: boolean;
  readonly devicePrefersReducedMotion: boolean;
  readonly memoryMode: boolean;
  readonly audioBlocked: boolean;
  readonly saveError: string | null;
  readonly onChange: (patch: Partial<Preferences>) => void;
  readonly onEnableSound: () => void;
  readonly onOpenAbout: () => void;
  readonly onRequestReset: () => void;
  readonly onBack: () => void;
}

function VolumeRow({ id, label, ariaLabel, enabled, volume, onToggle, onVolume }: {
  readonly id: string;
  readonly label: string;
  readonly ariaLabel: string;
  readonly enabled: boolean;
  readonly volume: number;
  readonly onToggle: () => void;
  readonly onVolume: (v: number) => void;
}): ReactElement {
  return (
    <div className="jb-setting-row">
      <div className="jb-setting-head">
        <label htmlFor={id}><strong>{label}</strong></label>
        <button type="button" className="jb-toggle" aria-pressed={enabled} onClick={onToggle}>
          {enabled ? SETTINGS_COPY.on : SETTINGS_COPY.off}
        </button>
      </div>
      <div className="jb-range-wrap">
        <input id={id} type="range" min={0} max={100} step={1} className="jb-range" aria-label={ariaLabel} value={volume} onChange={(e) => { onVolume(Number(e.target.value)); }} />
        <span className="tabular-nums" style={{ minWidth: 42, textAlign: 'right', fontWeight: 700 }}>{volume}%</span>
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, hint, noBorder, onToggle }: {
  readonly label: string;
  readonly checked: boolean;
  readonly hint?: string;
  readonly noBorder?: boolean;
  readonly onToggle: () => void;
}): ReactElement {
  return (
    <div className="jb-setting-row" style={noBorder ? { borderBottom: 0 } : undefined}>
      <div className="jb-setting-head">
        <strong>{label}</strong>
        <button type="button" className="jb-toggle" aria-pressed={checked} onClick={onToggle}>
          {checked ? SETTINGS_COPY.on : SETTINGS_COPY.off}
        </button>
      </div>
      {hint && <p className="jb-field-hint">{hint}</p>}
    </div>
  );
}

function SettingsCard({ preferences: p, devicePrefersReducedMotion, onChange }: {
  readonly preferences: Preferences;
  readonly devicePrefersReducedMotion: boolean;
  readonly onChange: (patch: Partial<Preferences>) => void;
}): ReactElement {
  const motionHint =
    !p.reducedMotion && devicePrefersReducedMotion
      ? `${SETTINGS_COPY.reduceMotionHint} ${SETTINGS_COPY.reduceMotionDeviceActive}`
      : SETTINGS_COPY.reduceMotionHint;
  return (
    <section className="jb-card" style={{ padding: '8px 16px' }}>
      <VolumeRow id="jb-music-vol" label={SETTINGS_COPY.music} ariaLabel="Music volume" enabled={p.musicEnabled} volume={p.musicVolume} onToggle={() => { onChange({ musicEnabled: !p.musicEnabled }); }} onVolume={(v) => { onChange({ musicVolume: v }); }} />
      <VolumeRow id="jb-sfx-vol" label={SETTINGS_COPY.soundEffects} ariaLabel="Sound effects volume" enabled={p.sfxEnabled} volume={p.sfxVolume} onToggle={() => { onChange({ sfxEnabled: !p.sfxEnabled }); }} onVolume={(v) => { onChange({ sfxVolume: v }); }} />
      <ToggleRow label={SETTINGS_COPY.landingGuide} checked={p.ghostEnabled} onToggle={() => { onChange({ ghostEnabled: !p.ghostEnabled }); }} />
      <ToggleRow label={SETTINGS_COPY.touchGestures} checked={p.gesturesEnabled} onToggle={() => { onChange({ gesturesEnabled: !p.gesturesEnabled }); }} />
      <ToggleRow label={SETTINGS_COPY.reduceMotion} checked={p.reducedMotion} hint={motionHint} noBorder onToggle={() => { onChange({ reducedMotion: !p.reducedMotion }); }} />
    </section>
  );
}

export function SettingsScreen(props: SettingsScreenProps): ReactElement {
  return (
    <main className="jb-page">
      <header className="jb-page-header">
        <button type="button" className="jb-btn" style={{ padding: 10 }} aria-label="Back" onClick={props.onBack}><BackIcon /></button>
        <h1>{SETTINGS_COPY.title}</h1>
        <span className="jb-header-spacer" aria-hidden="true" />
      </header>
      {props.memoryMode && <div className="jb-notice" role="status"><span>{SETTINGS_COPY.memorySaveNotice}</span></div>}
      {props.saveError && <div className="jb-notice jb-notice-error" role="alert"><span>{props.saveError}</span></div>}
      {props.audioBlocked && <button type="button" className="jb-btn jb-btn-highlight" onClick={props.onEnableSound}>{SETTINGS_COPY.enableSound}</button>}
      <SettingsCard preferences={props.preferences} devicePrefersReducedMotion={props.devicePrefersReducedMotion} onChange={props.onChange} />
      <button type="button" className="jb-btn" onClick={props.onOpenAbout}><HelpIcon size={18} /><span>{SETTINGS_COPY.about}</span></button>
      {props.canResetData && <button type="button" className="jb-btn jb-btn-danger-text" style={{ marginTop: 8 }} onClick={props.onRequestReset}>{SETTINGS_COPY.resetData}</button>}
    </main>
  );
}
