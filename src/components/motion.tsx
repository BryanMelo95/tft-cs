"use client";

import { MotionConfig } from "motion/react";

// Quem pede menos movimento no sistema vê o site sem as animações de deslocamento.
export function Motion({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 34 }}>
      {children}
    </MotionConfig>
  );
}
