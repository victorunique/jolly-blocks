import { useEffect, useRef, type PointerEvent, type ReactElement, type RefObject } from 'react';
import type { Action } from '../game/model.ts';
import { BoardGestureRecogniser } from '../input/gestures.ts';
import { GAME_COPY } from '../content/en-GB.ts';

interface BoardCanvasProps {
  readonly gesturesEnabled: boolean;
  readonly getToken: () => number;
  readonly onAttachCanvas: (canvas: HTMLCanvasElement | null) => void;
  readonly onResize: (width: number, height: number, dpr: number) => number;
  readonly onAction: (action: Action) => void;
}

function useBoardObserver(
  wrapRef: RefObject<HTMLDivElement | null>,
  cellSizeRef: RefObject<number>,
  onResize: (w: number, h: number, dpr: number) => number,
): void {
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = (): void => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        cellSizeRef.current = onResize(rect.width - 12, rect.height - 12, window.devicePixelRatio || 1);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => { observer.disconnect(); };
  }, [wrapRef, cellSizeRef, onResize]);
}

function makeGestureHandlers(
  enabled: boolean,
  recogniser: BoardGestureRecogniser,
  cellSizeRef: RefObject<number>,
  getToken: () => number,
  onAction: (action: Action) => void,
): {
  readonly onPointerDown: (e: PointerEvent<HTMLCanvasElement>) => void;
  readonly onPointerMove: (e: PointerEvent<HTMLCanvasElement>) => void;
  readonly onPointerUp: (e: PointerEvent<HTMLCanvasElement>) => void;
  readonly onPointerCancel: (e: PointerEvent<HTMLCanvasElement>) => void;
} {
  return {
    onPointerDown: (e) => {
      if (!enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      recogniser.onPointerDown(e.pointerId, e.clientX, e.clientY, performance.now(), cellSizeRef.current, getToken());
    },
    onPointerMove: (e) => {
      if (!enabled) return;
      for (const a of recogniser.onPointerMove(e.pointerId, e.clientX, e.clientY, getToken())) onAction(a);
    },
    onPointerUp: (e) => {
      if (!enabled) return;
      for (const a of recogniser.onPointerUp(e.pointerId, performance.now(), getToken())) onAction(a);
    },
    onPointerCancel: (e) => { recogniser.onPointerCancel(e.pointerId); },
  };
}

export function BoardCanvas({ gesturesEnabled, getToken, onAttachCanvas, onResize, onAction }: BoardCanvasProps): ReactElement {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recogniserRef = useRef<BoardGestureRecogniser>(new BoardGestureRecogniser());
  const cellSizeRef = useRef<number>(24);

  useEffect(() => { onAttachCanvas(canvasRef.current); return () => { onAttachCanvas(null); }; }, [onAttachCanvas]);
  useEffect(() => { if (!gesturesEnabled) recogniserRef.current.cancelAll(); }, [gesturesEnabled]);
  useBoardObserver(wrapRef, cellSizeRef, onResize);
  const handlers = makeGestureHandlers(gesturesEnabled, recogniserRef.current, cellSizeRef, getToken, onAction);

  return (
    <div ref={wrapRef} className="jb-board-wrap">
      <div className="jb-board-frame">
        <canvas ref={canvasRef} className="jb-board-canvas" role="img" aria-label={GAME_COPY.boardAria} style={{ touchAction: gesturesEnabled ? 'none' : 'auto' }} {...handlers} />
      </div>
    </div>
  );
}
