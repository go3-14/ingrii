import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { DUR, EASE } from '../motion/config';

/** A whole number that counts up from zero when it appears. */
export function CountUp({ to }: { to: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const run = animate(0, to, { duration: DUR.count, ease: EASE.out, onUpdate: (v) => setShown(Math.round(v)) });
    return () => run.stop();
  }, [to, reduce]);
  return <>{reduce ? to : shown}</>;
}
