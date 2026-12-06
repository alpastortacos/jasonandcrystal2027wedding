import { useLayoutEffect } from 'react';

/**
 * Fades elements in the first time they scroll into view; once shown they stay
 * shown. Elements matching `selector` inside `ref` get the `reveal` class
 * (hidden) before paint, then `revealed` once their top passes the reveal line
 * near the bottom of the window. Anything above that line is revealed too, so a
 * jump (End key, restored scroll) never strands hidden text. Does nothing under
 * prefers-reduced-motion.
 */
export default function useScrollReveal(ref, selector, deps = []) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Fade each unit once: skip anything inside another match (a card's text
    // fades with the card).
    const all = new Set(root.querySelectorAll(selector));
    const nested = (el) => {
      for (let p = el.parentElement; p && p !== root; p = p.parentElement) if (all.has(p)) return true;
      return false;
    };
    let pending = [...all].filter((el) => !nested(el) && !el.classList.contains('revealed'));
    pending.forEach((el) => el.classList.add('reveal'));

    let frame = 0;
    const check = () => {
      frame = 0;
      const line = window.innerHeight * 0.92;
      let n = 0;
      pending = pending.filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top > line) return true;
        // Stagger items that appear together; no delay for ones already passed.
        el.style.transitionDelay = r.bottom > 0 ? `${Math.min(n++, 4) * 90}ms` : '0ms';
        el.classList.add('revealed');
        return false;
      });
      if (!pending.length) stop();
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    const stop = () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    // Let the hidden state paint once so the first screen fades in too.
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(check); });
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
