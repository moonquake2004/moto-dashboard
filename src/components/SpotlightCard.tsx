import { useRef, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  spotlightColor?: string;
  tilt?: boolean;
}

/** React Bits style mouse-tracking spotlight & subtle 3D perspective tilt card */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(255, 74, 31, 0.16)',
  tilt = false,
  onMouseMove,
  onMouseLeave,
  style,
  ...rest
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
      el.style.setProperty('--spot-color', spotlightColor);
      if (tilt && rect.width > 0 && rect.height > 0) {
        const rx = ((y - rect.height / 2) / rect.height) * -4.5;
        const ry = ((x - rect.width / 2) / rect.width) * 4.5;
        el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
      }
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el && tilt) {
      el.style.transform = '';
    }
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={ref}
      className={`spotlight-card ${className}`}
      style={style}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...rest}
    >
      {children}
    </div>
  );
}
