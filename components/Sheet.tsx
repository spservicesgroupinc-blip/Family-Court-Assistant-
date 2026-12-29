import React, { useEffect, useRef } from 'react';

type Props = {
  side: 'bottom' | 'right';
  labelledBy?: string;
  label?: string;
  locked?: boolean;
  onClose: () => void;
  children: (close: () => void) => React.ReactNode;
};

const EXIT = 300;
const phone = () => window.matchMedia('(max-width: 767px)').matches;

/**
 * A native modal dialog that slides in from a screen edge while the page behind it settles back.
 * On larger screens the bottom sheet becomes a centered dialog. Swipe, Escape, the backdrop and
 * any button that calls `close` all dismiss it.
 */
export default function Sheet({ side, label, labelledBy, locked = false, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const timer = useRef(0);
  const drag = useRef<{ x: number; y: number; time: number; moved: number; active: boolean } | null>(null);

  useEffect(() => {
    const element = dialog.current!;
    closing.current = false;
    element.showModal();
    void element.offsetHeight; // commit the off-screen position so the entrance animates
    element.dataset.open = '';
    document.documentElement.dataset.sheet = side;
    return () => {
      clearTimeout(timer.current);
      delete element.dataset.open;
      delete document.documentElement.dataset.sheet;
      element.close();
    };
  }, [side]);

  const close = () => {
    if (locked || closing.current) return;
    closing.current = true;
    const element = dialog.current!;
    element.style.transition = '';
    element.style.transform = '';
    delete element.dataset.open;
    delete document.documentElement.dataset.sheet;
    timer.current = window.setTimeout(onClose, EXIT);
  };

  const down = (e: React.PointerEvent) => {
    const target = e.target as Element;
    if (locked || closing.current || !phone() || e.button) return;
    if (side === 'bottom' && (!target.closest('[data-grab]') || target.closest('button'))) return;
    drag.current = { x: e.clientX, y: e.clientY, time: e.timeStamp, moved: 0, active: false };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const along = side === 'bottom' ? e.clientY - d.y : e.clientX - d.x;
    const across = side === 'bottom' ? e.clientX - d.x : e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(across) > 10 && Math.abs(across) > Math.abs(along)) drag.current = null;
      if (along < 8 || !drag.current) return;
      d.active = true;
      dialog.current!.setPointerCapture(e.pointerId);
      dialog.current!.style.transition = 'none';
    }
    d.moved = Math.max(0, along);
    dialog.current!.style.transform =
      side === 'bottom' ? `translate3d(0, ${d.moved}px, 0)` : `translate3d(${d.moved}px, 0, 0)`;
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    const speed = d.moved / Math.max(1, e.timeStamp - d.time);
    if (e.type === 'pointerup' && (d.moved > 110 || (speed > 0.5 && d.moved > 30))) close();
    else {
      dialog.current!.style.transition = '';
      dialog.current!.style.transform = '';
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      aria-labelledby={labelledBy}
      className={`sheet sheet-${side}`}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        // Only the backdrop reports the dialog itself as the target outside its box.
        if (e.target !== dialog.current) return;
        const box = dialog.current!.getBoundingClientRect();
        const inside =
          e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        if (!inside) close();
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {side === 'bottom' && (
        <div data-grab className="md:hidden pt-3 pb-1 touch-none cursor-grab" aria-hidden="true">
          <div className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
        </div>
      )}
      {children(close)}
    </dialog>
  );
}
