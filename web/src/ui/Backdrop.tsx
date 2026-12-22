import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { SPRING } from '../motion/config';

/**
 * One fixed layer behind the app: three soft glows that drift slowly and lean towards the
 * finger or mouse, plus fine grain. Only transform and opacity move. Left out on the scan page,
 * where the camera and the reader need the power.
 */
export function Backdrop() {
  const { pathname } = useLocation();
  const off = pathname === '/';
  const reduce = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, SPRING.lean);
  const sy = useSpring(py, SPRING.lean);
  const x1 = useTransform(sx, (v) => v * 90);
  const y1 = useTransform(sy, (v) => v * 90);
  const x2 = useTransform(sx, (v) => v * -60);
  const y2 = useTransform(sy, (v) => v * -60);
  const x3 = useTransform(sx, (v) => v * 40);
  const y3 = useTransform(sy, (v) => v * -40);

  useEffect(() => {
    if (off || reduce) return;
    const lean = (e: PointerEvent) => {
      px.set(e.clientX / window.innerWidth - 0.5);
      py.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener('pointermove', lean, { passive: true });
    window.addEventListener('pointerdown', lean, { passive: true });
    return () => {
      window.removeEventListener('pointermove', lean);
      window.removeEventListener('pointerdown', lean);
    };
  }, [off, reduce, px, py]);

  if (off) return null;
  return (
    <div className="backdrop" aria-hidden="true">
      <motion.div className="glow g1" style={{ x: x1, y: y1 }}>
        <i />
      </motion.div>
      <motion.div className="glow g2" style={{ x: x2, y: y2 }}>
        <i />
      </motion.div>
      <motion.div className="glow g3" style={{ x: x3, y: y3 }}>
        <i />
      </motion.div>
      <div className="grain" />
    </div>
  );
}
