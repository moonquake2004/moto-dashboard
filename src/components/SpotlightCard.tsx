import { useRef, type ReactNode } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  type HTMLMotionProps,
} from 'motion/react';

interface SpotlightCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode;
  spotlightColor?: string;
  tilt?: boolean;
}

const POINTER_SPRING = { stiffness: 240, damping: 26, mass: 0.65 };
const TILT_SPRING = { stiffness: 220, damping: 24, mass: 0.7 };

/** Zero-rerender 3D spring-tilt & specular spotlight card */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(255, 74, 31, 0.16)',
  tilt = false,
  onPointerMove,
  onPointerLeave,
  style,
  ...rest
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const rawX = useMotionValue(50);
  const rawY = useMotionValue(0);
  const rawOpacity = useMotionValue(0);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);

  const springX = useSpring(rawX, POINTER_SPRING);
  const springY = useSpring(rawY, POINTER_SPRING);
  const springOpacity = useSpring(rawOpacity, { stiffness: 220, damping: 26 });
  const rotateX = useSpring(rawRotateX, TILT_SPRING);
  const rotateY = useSpring(rawRotateY, TILT_SPRING);

  const specularBg = useMotionTemplate`radial-gradient(420px circle at ${springX}% ${springY}%, ${spotlightColor}, transparent 64%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        rawX.set(nx * 100);
        rawY.set(ny * 100);
        rawOpacity.set(1);

        if (tilt) {
          rawRotateY.set((nx - 0.5) * 6);
          rawRotateX.set((0.5 - ny) * 5);
        }
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    rawOpacity.set(0);
    if (tilt) {
      rawRotateX.set(0);
      rawRotateY.set(0);
    }
    onPointerLeave?.(e);
  };

  return (
    <motion.div
      ref={ref}
      className={`spotlight-card ${className}`}
      style={{
        position: 'relative',
        ...(tilt
          ? {
              transformPerspective: 1100,
              rotateX,
              rotateY,
              transformStyle: 'preserve-3d' as const,
            }
          : {}),
        ...style,
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      <motion.div
        aria-hidden="true"
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          opacity: springOpacity,
          background: specularBg,
          zIndex: 0,
        }}
      />
      {children}
    </motion.div>
  );
}
