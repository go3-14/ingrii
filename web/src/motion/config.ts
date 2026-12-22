import type { Transition } from 'motion/react';

/** Every spring and timing in the app lives here, so all motion feels the same. */
export const SPRING = {
  /** Small, quick controls: the tab pill, a pressed card, guide corners. */
  snap: { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 },
  /** Things arriving on screen: list rows, cards. */
  pop: { type: 'spring', stiffness: 380, damping: 26 },
  /** Larger surfaces: sheets and pages. */
  soft: { type: 'spring', stiffness: 220, damping: 28 },
  /** Background glows following a finger or mouse. Slow on purpose. */
  lean: { stiffness: 50, damping: 20, mass: 1.2 },
} satisfies Record<string, Transition>;

/** Seconds. */
export const DUR = {
  fast: 0.15,
  base: 0.25,
  slow: 0.45,
  /** The headline number counting up. */
  count: 0.9,
  /** A line drawing from a word to its card, then how long it stays. */
  trace: 0.7,
  traceHold: 1.8,
} as const;

export const EASE = {
  out: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

/** Seconds between items that arrive one after another. */
export const STAGGER = 0.055;
