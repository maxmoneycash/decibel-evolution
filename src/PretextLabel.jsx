import { useRef, useEffect, memo } from "react";
import { BlockRenderer } from "./renderer.ts";

const renderer = new BlockRenderer();

/**
 * PretextLabel — renders text on a <canvas> using the Pretext BlockRenderer.
 * Gives crisp text rendering with shadow/glow effects that DOM text can't match.
 *
 * Props:
 *   text: string to render
 *   font: CSS font string (e.g. "800 24px SFMono-Regular, monospace")
 *   color: fill color
 *   maxWidth: max width before line break
 *   lineHeight: line height in px
 *   align: "left" | "center" | "right"
 *   shadowColor: glow color (optional)
 *   shadowBlur: glow radius (optional)
 *   reveal: 0-1, fraction of text to reveal (for scroll animation)
 *   height: canvas height
 */
const PretextLabel = memo(function PretextLabel({
  text = "",
  font = '800 18px SFMono-Regular, Menlo, monospace',
  color = '#ef4444',
  maxWidth = 800,
  lineHeight = 28,
  align = 'left',
  shadowColor = 'transparent',
  shadowBlur = 0,
  reveal = 1,
  height = 40,
  style = {},
}) {
  const canvasRef = useRef(null);
  const dprRef = useRef(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio, 2);
    dprRef.current = dpr;
    const w = canvas.parentElement?.clientWidth || maxWidth;

    canvas.width = w * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, height);

    // Reveal animation: only show first N characters
    const revealedText = reveal < 1
      ? text.slice(0, Math.floor(text.length * reveal))
      : text;

    if (!revealedText) return;

    const block = renderer.getBlock(revealedText, font, lineHeight, maxWidth);
    const x = align === 'center' ? w / 2 : align === 'right' ? w : 0;

    renderer.drawBlock(ctx, block, x, 4, {
      color,
      align,
      shadowColor,
      shadowBlur,
    });
  }, [text, font, color, maxWidth, lineHeight, align, shadowColor, shadowBlur, reveal, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        display: 'block',
        width: '100%',
        height,
        ...style,
      }}
    />
  );
});

export default PretextLabel;
