import type { Variants } from 'framer-motion';

export const pageContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  show: {
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export const fadeLeft: Variants = {
  hidden: { opacity: 0, x: -16 },
  show: {
    opacity: 1, x: 0,
    transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export const fadeRight: Variants = {
  hidden: { opacity: 0, x: 16 },
  show: {
    opacity: 1, x: 0,
    transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export const hoverLift = {
  whileHover: { y: -4, boxShadow: "0 12px 28px rgba(0,0,0,0.09)", transition: { duration: 0.18 } },
  whileTap: { scale: 0.98 },
};

export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.7 },
  show: {
    opacity: 1, scale: 1,
    transition: { type: "spring" as const, stiffness: 260, damping: 18 },
  },
};
