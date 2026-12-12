import type { Transition, Variants } from 'framer-motion';

export const IOS_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.85,
};

export const SNAPPY_SPRING: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 34,
};

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: IOS_SPRING,
  },
};

export const TAB_VARIANTS: Variants = {
  initial: { opacity: 0, scale: 0.99 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.18, ease: [0.2, 0, 0, 1] } },
  exit: { opacity: 0, scale: 0.99, transition: { duration: 0.12, ease: [0.2, 0, 0, 1] } },
};

export const STACK_VARIANTS: Variants = {
  initial: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 28 : -28,
  }),
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: [0.2, 0, 0, 1] },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -20 : 20,
    transition: { duration: 0.16, ease: [0.2, 0, 0, 1] },
  }),
};
