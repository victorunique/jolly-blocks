import { useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { HOME_COPY } from '../content/en-GB.ts';

interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly body: string;
  readonly badge?: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly danger?: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly children?: ReactNode;
}

function trapTabFocus(event: KeyboardEvent, container: HTMLElement): void {
  const nodes = container.querySelectorAll<HTMLElement>(
    'button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex="-1"])',
  );
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function useDialogFocus(
  open: boolean,
  onCancel: () => void,
  cancelRef: RefObject<HTMLButtonElement | null>,
  dialogRef: RefObject<HTMLDivElement | null>,
): void {
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') { event.preventDefault(); onCancel(); }
      else if (event.key === 'Tab' && dialogRef.current) trapTabFocus(event, dialogRef.current);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); prev?.focus(); };
  }, [open, onCancel, cancelRef, dialogRef]);
}

export function ConfirmDialog(props: ConfirmDialogProps): ReactElement | null {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(props.open, props.onCancel, cancelRef, dialogRef);
  if (!props.open) return null;
  return (
    <div className="jb-scrim" role="presentation">
      <div ref={dialogRef} className="jb-card jb-dialog" role="alertdialog" aria-modal="true" aria-labelledby="jb-dialog-title" aria-describedby="jb-dialog-body">
        <h2 id="jb-dialog-title" className="jb-dialog-title">{props.title}</h2>
        <p id="jb-dialog-body" className="jb-dialog-body">{props.body}</p>
        {props.badge && <div className="jb-dialog-badge">{props.badge}</div>}
        {props.children}
        <div className="jb-dialog-actions">
          <button ref={cancelRef} type="button" className="jb-btn" onClick={props.onCancel}>
            {props.cancelLabel ?? HOME_COPY.cancel}
          </button>
          <button type="button" className={props.danger === false ? 'jb-btn jb-btn-primary' : 'jb-btn jb-btn-danger-text'} onClick={props.onConfirm}>
            {props.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
