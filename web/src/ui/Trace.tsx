import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { DUR, EASE } from '../motion/config';

/**
 * A glowing curve from a word in the label to the card of the additive it matched. It bends
 * through the left margin so it does not cross the text, and follows both ends while the page
 * scrolls. It draws itself, holds for a moment and fades.
 */
export function Trace({ from, to, onDone }: { from: HTMLElement; to: HTMLElement; onDone: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const line = path.current;
    const end = dot.current;
    const box = svg.current;
    if (!line || !end || !box) return;
    let frame = 0;
    const place = () => {
      const a = from.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const x1 = a.left;
      const y1 = a.top + a.height / 2;
      const x2 = b.left;
      const y2 = b.top + Math.min(32, b.height / 2);
      // Control points chosen so the curve's leftmost point sits about 36px left of the card
      // (never closer than 4px to the screen edge), clear of the text it leaves from.
      const bulge = Math.max(4, Math.min(x1, x2) - 36);
      const cx = (bulge - 0.125 * (x1 + x2)) / 0.75;
      line.setAttribute('d', `M${x1} ${y1}C${cx} ${y1} ${cx} ${y2} ${x2} ${y2}`);
      end.setAttribute('cx', String(x2));
      end.setAttribute('cy', String(y2));
      frame = requestAnimationFrame(place);
    };
    place();
    const draw = reduce
      ? undefined
      : animate(0, 1, {
          duration: DUR.trace,
          ease: EASE.out,
          onUpdate: (v) => {
            line.style.strokeDashoffset = String(1 - v);
            end.style.opacity = v > 0.92 ? '1' : '0';
          },
        });
    if (reduce) {
      line.style.strokeDashoffset = '0';
      end.style.opacity = '1';
    }
    const hold = window.setTimeout(
      () => {
        void animate(box, { opacity: 0 }, { duration: DUR.base }).then(onDone);
      },
      (DUR.trace + DUR.traceHold) * 1000,
    );
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(hold);
      draw?.stop();
    };
  }, [from, to, onDone, reduce]);

  return (
    <svg ref={svg} className="trace" aria-hidden="true">
      <path ref={path} pathLength={1} fill="none" strokeDasharray="1" strokeDashoffset="1" />
      <circle ref={dot} r="5" style={{ opacity: 0 }} />
    </svg>
  );
}
