import { useEffect, type RefObject } from 'react';

// iPhone Duo, inner screen upright: the fold runs across the middle of the page.
// (Held sideways it runs down the page at a fixed place, so the `duo:` classes handle that one: see index.css. UPRIGHT is the same size as `duo-up` there.)
const UPRIGHT = '(min-width: 640px) and (max-width: 700px) and (min-height: 850px) and (max-height: 970px)';
const CLEAR = 20; // points iOS asks to keep clear either side of the fold
const CONTROLS = 'a[href], button, input, select, textarea';

/** The card in a list (`data-row`) that holds a control, or else its whole block: the outermost element that has a box of its own. */
function block(c: HTMLElement, main: HTMLElement): HTMLElement {
  let row = c;
  for (let e = c; e.parentElement && e.parentElement !== main; e = e.parentElement) {
    if (e.hasAttribute('data-row')) return e;
    if (getComputedStyle(e).display !== 'contents') row = e;
  }
  return row;
}

/**
 * Keeps buttons off the fold when a screen opens on an upright Duo. What sits at the fold depends on the climber's own log,
 * so it is measured: the card holding a button that lies across the fold moves down just far enough. Cards in a list carry
 * `data-row`; anything else moves with its whole block. Does nothing on any other screen size.
 */
export function useFoldGap(main: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const upright = window.matchMedia(UPRIGHT);
    let moved: HTMLElement[] = [];
    const place = () => {
      moved.forEach((r) => { r.style.marginTop = ''; });
      moved = [];
      if (!upright.matches) return;
      const fold = window.innerHeight / 2;
      const controls = Array.from(el.querySelectorAll<HTMLElement>(CONTROLS));
      // Moving one card can bring its next button onto the fold, so look again a few times.
      for (let i = 0; i < 8; i++) {
        let need = 0;
        const hit = controls.find((c) => {
          const r = c.getBoundingClientRect(), top = r.top + window.scrollY;
          need = fold + CLEAR + 2 - top;
          return r.width > 1 && top < fold + CLEAR && top + r.height > fold - CLEAR && !c.closest('.fixed');
        });
        if (!hit) return;
        const row = block(hit, el);
        row.style.marginTop = (parseFloat(row.style.marginTop) || 0) + need + 'px';
        if (!moved.includes(row)) moved.push(row);
      }
    };
    const ro = new ResizeObserver(place);
    ro.observe(el);
    window.addEventListener('resize', place);
    return () => { ro.disconnect(); window.removeEventListener('resize', place); moved.forEach((r) => { r.style.marginTop = ''; }); };
  }, [main]);
}
