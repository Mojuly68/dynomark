import { useEffect, type RefObject } from 'react';

// iPhone Duo, inner screen upright: the fold runs across the middle of the page.
// (Held sideways it runs down the page at a fixed place, so the `duo:` classes handle that one: see index.css. UPRIGHT is the same size as `duo-up` there.)
const UPRIGHT = '(min-width: 500px) and (max-width: 660px) and (min-height: 780px) and (max-height: 940px)';
const CONTROLS = 'a[href], button, input, select, textarea';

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
          need = fold + 4 - top;
          return r.width > 1 && top < fold - 2 && top + r.height > fold + 2 && !c.closest('.fixed');
        });
        const row = hit?.closest<HTMLElement>('[data-row], #main > div > *');
        if (!row) return;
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
