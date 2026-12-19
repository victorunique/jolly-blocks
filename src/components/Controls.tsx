import { useRef, type ButtonHTMLAttributes, type PointerEvent, type ReactElement } from 'react';
import type { Action } from '../game/model.ts';
import type { HorizontalDirection } from '../input/repeat.ts';
import { GAME_COPY } from '../content/en-GB.ts';
import { ArrowIcon, DropIcon, RotateIcon, SwapIcon } from './Icons.tsx';

export interface ControlsProps {
  readonly holdUsed: boolean;
  readonly getToken: () => number;
  readonly onHorizontalDown: (dir: HorizontalDirection) => void;
  readonly onHorizontalUp: (dir: HorizontalDirection) => void;
  readonly onSoftDropDown: () => void;
  readonly onSoftDropUp: () => void;
  readonly onAction: (action: Action) => void;
  readonly group?: 'all' | 'move' | 'turn';
}

type RepeatKind = HorizontalDirection | 'DOWN';
interface SingleShotMeta { pointerId: number; token: number; inside: boolean; }
type BtnBindings = Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture' | 'onClick'>;

function createRepeatBinder(
  props: ControlsProps,
  pointers: Map<number, RepeatKind>,
  suppressed: Set<string>,
): (kind: RepeatKind) => BtnBindings {
  const release = (id: number): void => {
    const kind = pointers.get(id);
    if (!kind) return;
    pointers.delete(id);
    if (kind === 'DOWN') props.onSoftDropUp();
    else props.onHorizontalUp(kind);
  };
  return (kind: RepeatKind): BtnBindings => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>): void => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, kind);
      suppressed.add(kind);
      if (kind === 'DOWN') props.onSoftDropDown();
      else props.onHorizontalDown(kind);
    },
    onPointerUp: (e) => { release(e.pointerId); },
    onPointerCancel: (e) => { release(e.pointerId); },
    onLostPointerCapture: (e) => { release(e.pointerId); },
    onClick: () => {
      if (suppressed.delete(kind)) return;
      props.onAction(kind === 'DOWN' ? 'SOFT_STEP' : kind);
    },
  });
}

function createSingleShotBinder(
  props: ControlsProps,
  map: Map<string, SingleShotMeta>,
): (key: string, action: Action) => BtnBindings {
  return (key: string, action: Action): BtnBindings => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>): void => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      map.set(key, { pointerId: e.pointerId, token: props.getToken(), inside: true });
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>): void => {
      const meta = map.get(key);
      if (!meta || meta.pointerId !== e.pointerId) return;
      const r = e.currentTarget.getBoundingClientRect();
      meta.inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    },
    onPointerCancel: () => { map.delete(key); },
    onClick: () => {
      const meta = map.get(key);
      map.delete(key);
      if (!meta || (meta.inside && meta.token === props.getToken())) props.onAction(action);
    },
  });
}

function HoldButton({ holdUsed, bind }: { readonly holdUsed: boolean; readonly bind: BtnBindings }): ReactElement {
  return (
    <button
      type="button"
      className="jb-btn jb-btn-highlight jb-ctrl-hold"
      disabled={holdUsed}
      aria-label={holdUsed ? `${GAME_COPY.hold}, ${GAME_COPY.holdAvailableAfterLanding}` : GAME_COPY.hold}
      {...bind}
    >
      {holdUsed ? (
        <span className="jb-hold-disabled-copy">
          <span>{GAME_COPY.hold}</span>
          <small>{GAME_COPY.holdAvailableAfterLanding}</small>
        </span>
      ) : (
        <><SwapIcon /><span>{GAME_COPY.hold}</span></>
      )}
    </button>
  );
}

function MoveButtons({ bindRepeat }: { readonly bindRepeat: (k: RepeatKind) => BtnBindings }): ReactElement {
  return (
    <>
      <button type="button" className="jb-btn jb-ctrl-btn" aria-label={GAME_COPY.leftAria} {...bindRepeat('LEFT')}><ArrowIcon direction="left" /></button>
      <button type="button" className="jb-btn jb-ctrl-btn" aria-label={GAME_COPY.downAria} {...bindRepeat('DOWN')}><ArrowIcon direction="down" /></button>
      <button type="button" className="jb-btn jb-ctrl-btn" aria-label={GAME_COPY.rightAria} {...bindRepeat('RIGHT')}><ArrowIcon direction="right" /></button>
    </>
  );
}

function RotateButtons({ bindShot }: { readonly bindShot: (k: string, a: Action) => BtnBindings }): ReactElement {
  return (
    <>
      <button type="button" className="jb-btn jb-btn-turn jb-ctrl-btn" aria-label={GAME_COPY.rotateLeftAria} {...bindShot('CCW', 'ROTATE_CCW')}><RotateIcon direction="ccw" /></button>
      <button type="button" className="jb-btn jb-btn-turn jb-ctrl-btn" aria-label={GAME_COPY.rotateRightAria} {...bindShot('CW', 'ROTATE_CW')}><RotateIcon direction="cw" /></button>
    </>
  );
}

export function Controls(props: ControlsProps): ReactElement {
  const singleShotRef = useRef<Map<string, SingleShotMeta>>(new Map());
  const repeatPointersRef = useRef<Map<number, RepeatKind>>(new Map());
  const suppressClickRef = useRef<Set<string>>(new Set());
  const bindRepeat = createRepeatBinder(props, repeatPointersRef.current, suppressClickRef.current);
  const bindShot = createSingleShotBinder(props, singleShotRef.current);
  const dropBtn = (
    <button type="button" className="jb-btn jb-btn-primary jb-ctrl-drop" aria-label={GAME_COPY.dropAria} {...bindShot('DROP', 'HARD_DROP')}>
      <DropIcon /><span>{GAME_COPY.drop}</span>
    </button>
  );
  if (props.group === 'move') {
    return <div className="jb-ctrl-side"><div className="jb-ctrl-row-3"><MoveButtons bindRepeat={bindRepeat} /></div><HoldButton holdUsed={props.holdUsed} bind={bindShot('HOLD', 'HOLD')} /></div>;
  }
  if (props.group === 'turn') {
    return <div className="jb-ctrl-side"><div className="jb-ctrl-row-2"><RotateButtons bindShot={bindShot} /></div>{dropBtn}</div>;
  }
  return (
    <div className="jb-ctrl-mobile">
      <div className="jb-ctrl-row-5"><MoveButtons bindRepeat={bindRepeat} /><RotateButtons bindShot={bindShot} /></div>
      <div className="jb-ctrl-row-2"><HoldButton holdUsed={props.holdUsed} bind={bindShot('HOLD', 'HOLD')} />{dropBtn}</div>
    </div>
  );
}
