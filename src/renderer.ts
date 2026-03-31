/**
 * BlockRenderer — measures, caches, and draws text blocks on a canvas.
 *
 * A "block" is a pre-measured, line-broken piece of text ready for rendering.
 */

import {
  type TextBlock,
  type PreparedText,
  type Line,
  type TextPosition,
  type LineResult,
  prepareText,
  layoutLines,
  extractLine,
  measureHeight,
} from "./pretext";

const MAX_WIDTH_DEFAULT = 1e5;

export class BlockRenderer {
  private blockCache = new Map<string, TextBlock>();
  private heightCache = new Map<string, number>();
  private preparedCache = new Map<string, PreparedText>();
  private preparedSegmentCache = new Map<string, PreparedText>();

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  measureParagraphHeight(
    text: string,
    font: string,
    lineHeight: number,
    maxWidth: number,
    whiteSpace: string = "normal",
  ): number {
    const key = `h::${font}::${lineHeight}::${maxWidth}::${whiteSpace}::${text}`;
    const cached = this.heightCache.get(key);
    if (cached !== undefined) return cached;

    const prepared = this.getPrepared(text, font, whiteSpace);
    const h = measureHeight(prepared, maxWidth, lineHeight);
    this.heightCache.set(key, h);
    return h;
  }

  getBlock(
    text: string,
    font: string,
    lineHeight: number,
    maxWidth: number = MAX_WIDTH_DEFAULT,
    whiteSpace: string = "pre-wrap",
  ): TextBlock {
    const key = `b::${font}::${lineHeight}::${maxWidth}::${whiteSpace}::${text}`;
    const cached = this.blockCache.get(key);
    if (cached !== undefined) return cached;

    const prepared = this.getPreparedWithSegments(text, font, whiteSpace);
    const layout = layoutLines(prepared, maxWidth, lineHeight);
    const maxLineWidth = layout.lines.reduce((max, l) => Math.max(max, l.width), 0);

    const block: TextBlock = {
      text,
      font,
      lineHeight,
      maxWidth,
      lineCount: layout.lineCount,
      width: maxLineWidth,
      height: layout.height,
      prepared,
      lines: layout.lines.map((l) => ({ text: l.text, width: l.width })),
    };

    this.blockCache.set(key, block);
    return block;
  }

  drawBlock(
    ctx: CanvasRenderingContext2D,
    block: TextBlock,
    x: number,
    y: number,
    options: DrawOptions = {},
  ): void {
    const align = options.align ?? "left";
    const vAlign = options.verticalAlign ?? "top";
    const baseY = vAlign === "middle" ? y - block.height / 2 : vAlign === "bottom" ? y - block.height : y;

    ctx.save();
    ctx.font = block.font;
    ctx.textBaseline = "top";
    ctx.globalAlpha = options.alpha ?? 1;
    ctx.fillStyle = options.color ?? "#f6f2df";
    ctx.shadowColor = options.shadowColor ?? "transparent";
    ctx.shadowBlur = options.shadowBlur ?? 0;
    ctx.shadowOffsetX = options.shadowOffsetX ?? 0;
    ctx.shadowOffsetY = options.shadowOffsetY ?? 0;

    if (options.strokeColor !== undefined) {
      ctx.strokeStyle = options.strokeColor;
      ctx.lineWidth = options.strokeWidth ?? 1;
      ctx.lineJoin = "round";
    }

    for (let i = 0; i < block.lines.length; i++) {
      const line = block.lines[i];
      const lx = align === "center" ? x - line.width / 2 : align === "right" ? x - line.width : x;
      const ly = baseY + i * block.lineHeight;

      if (options.strokeColor !== undefined) ctx.strokeText(line.text, lx, ly);
      ctx.fillText(line.text, lx, ly);
    }

    ctx.restore();
  }

  // -----------------------------------------------------------------------
  // Prepared text helpers for text-wall streaming
  // -----------------------------------------------------------------------

  getPreparedWithSegments(text: string, font: string, whiteSpace: string = "pre-wrap"): PreparedText {
    const key = `s::${font}::${whiteSpace}::${text}`;
    const cached = this.preparedSegmentCache.get(key);
    if (cached !== undefined) return cached;

    const prepared = prepareText(text, font, true, whiteSpace);
    this.preparedSegmentCache.set(key, prepared);
    return prepared;
  }

  // -----------------------------------------------------------------------
  // Private
  // -----------------------------------------------------------------------

  private getPrepared(text: string, font: string, whiteSpace: string): PreparedText {
    const key = `p::${font}::${whiteSpace}::${text}`;
    const cached = this.preparedCache.get(key);
    if (cached !== undefined) return cached;

    const prepared = prepareText(text, font, false, whiteSpace);
    this.preparedCache.set(key, prepared);
    return prepared;
  }
}

/**
 * Extract a fitted line from prepared text starting at `from`, returning
 * the text and the position to continue from.
 */
export function extractFittedLine(
  prepared: PreparedText,
  from: TextPosition,
  maxWidth: number,
): LineResult | null {
  return extractLine(prepared, from, maxWidth);
}

// -----------------------------------------------------------------------
// Draw options
// -----------------------------------------------------------------------

export interface DrawOptions {
  align?: "left" | "center" | "right";
  verticalAlign?: "top" | "middle" | "bottom";
  alpha?: number;
  color?: string;
  shadowBlur?: number;
  shadowColor?: string;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  strokeColor?: string;
  strokeWidth?: number;
}
