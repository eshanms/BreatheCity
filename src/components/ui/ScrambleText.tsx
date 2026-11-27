import React, { useEffect, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface ScrambleTextProps {
  text: string;
  className?: string;
  durationMs?: number;
  delayMs?: number;
}

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Restrained character scramble reveal for headlines and hero statements.
 * Respects prefers-reduced-motion and settles reliably without layout jitter.
 */
export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  className = '',
  durationMs = 680,
  delayMs = 0,
}) => {
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(text);

  useEffect(() => {
    if (reducedMotion) {
      setRendered(text);
      return;
    }

    let rafId = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const totalLength = text.length;

    const runAnimation = () => {
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const settledCount = Math.floor(progress * totalLength);

        let next = '';
        for (let i = 0; i < totalLength; i++) {
          const ch = text[i];
          if (i < settledCount || ch === ' ' || ch === '.' || ch === ',' || ch === '—' || ch === "'") {
            next += ch;
          } else {
            const idx = Math.floor((now * 0.08 + i * 7) % SCRAMBLE_GLYPHS.length);
            const glyph = SCRAMBLE_GLYPHS[idx];
            next += ch === ch.toLowerCase() ? glyph.toLowerCase() : glyph;
          }
        }
        setRendered(next);

        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          setRendered(text);
        }
      };

      rafId = requestAnimationFrame(step);
    };

    if (delayMs > 0) {
      timeoutId = setTimeout(runAnimation, delayMs);
    } else {
      runAnimation();
    }

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
    };
  }, [text, durationMs, delayMs, reducedMotion]);

  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">{rendered}</span>
    </span>
  );
};
