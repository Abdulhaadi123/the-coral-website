'use client';

import { useEffect, useRef } from 'react';

/*
 * The timeline animation of the homepage's "How It Works" section (HowItWorksSection.tsx), reused
 * for the process steps of the local landing pages: a lime line fills down the rail as the page
 * scrolls, and each step's dot lights up when the line reaches it.
 *
 * Same rules as the homepage: the "playhead" sits a little below the middle of the screen, the
 * line stays filled behind it, and everything is written straight to the DOM so scrolling never
 * re-renders anything. Before hydration (and without JavaScript) the rail is empty and the dots
 * keep their design colour. This is only a thin client island: the steps themselves stay server
 * rendered, the dots are found inside the same <section>.
 */
export function ProcessRail() {
  const railRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const fill = fillRef.current;
    const section = rail?.closest('section');
    if (!rail || !fill || !section) return;
    const dots = Array.from(section.querySelectorAll<HTMLElement>('.ll-dot'));

    const update = () => {
      const rect = rail.getBoundingClientRect();
      const anchor = window.innerHeight * 0.55;
      const filled = Math.max(0, Math.min(rect.height, anchor - rect.top));
      fill.style.height = `${filled}px`;

      for (const dot of dots) {
        const reached = dot.getBoundingClientRect().top - rect.top <= filled;
        dot.classList.toggle('ll-dot-on', reached);
        dot.classList.toggle('ll-dot-off', !reached);
      }
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div ref={railRef} className="ll-rail" aria-hidden="true">
      <div ref={fillRef} className="ll-rail-fill" />
    </div>
  );
}
