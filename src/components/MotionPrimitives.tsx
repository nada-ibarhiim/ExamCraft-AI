import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps, type Variants } from 'motion/react';

export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

export const TACTILE_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 26,
  mass: 0.85,
} as const;

export const pageTransitionVariants: Variants = {
  initial: {
    opacity: 0,
    y: 16,
    scale: 0.992,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.34,
      ease: STUDIO_EASE,
    },
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.995,
    transition: {
      duration: 0.2,
      ease: STUDIO_EASE,
    },
  },
};

export const subViewTransitionVariants: Variants = {
  initial: {
    opacity: 0,
    y: 14,
    scale: 0.994,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.28,
      ease: STUDIO_EASE,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.996,
    transition: {
      duration: 0.18,
      ease: STUDIO_EASE,
    },
  },
};

export const staggerContainerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.03,
    },
  },
};

export const staggerItemVariants: Variants = {
  initial: {
    opacity: 0,
    y: 14,
    scale: 0.985,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.32,
      ease: STUDIO_EASE,
    },
  },
};

export const interactiveButtonMotion = {
  whileHover: { y: -2, scale: 1.025 },
  whileTap: { y: 0, scale: 0.965 },
  transition: TACTILE_SPRING,
};

export const primaryCtaMotion = {
  whileHover: {
    y: -2,
    scale: 1.02,
    boxShadow: '0 12px 28px rgba(15, 23, 42, 0.22)',
  },
  whileTap: { y: 0, scale: 0.96 },
  transition: TACTILE_SPRING,
};

interface RevealSectionProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  delay?: number;
}

export function RevealSection({
  children,
  delay = 0,
  className = '',
  ...props
}: RevealSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.992 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.34, delay, ease: STUDIO_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}
