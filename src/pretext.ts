/**
 * Pretext — a lightweight text layout engine for canvas.
 *
 * Handles word segmentation (via Intl.Segmenter), text measurement,
 * line breaking / wrapping, and block-based rendering.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SegmentKind =
  | "text"
  | "space"
  | "preserved-space"
  | "glue"
  | "zero-width-break"
  | "soft-hyphen"
  | "hard-break"
  | "tab";

export interface SegmentedText {
  len: number;
  texts: string[];
  isWordLike: boolean[];
  kinds: SegmentKind[];
  starts: number[];
  normalized: string;
  chunks: Chunk[];
}

interface Chunk {
  startSegmentIndex: number;
  endSegmentIndex: number;
  consumedEndSegmentIndex: number;
}

export interface PreparedText {
  widths: number[];
  kinds: SegmentKind[];
  breakableWidths: (number[] | null)[];
  breakablePrefixWidths: (number[] | null)[];
  chunks: Chunk[];
  segments?: string[];
}

export interface TextPosition {
  segmentIndex: number;
  graphemeIndex: number;
}

export interface LineRange {
  startSegmentIndex: number;
  startGraphemeIndex: number;
  endSegmentIndex: number;
  endGraphemeIndex: number;
  width: number;
}

export interface Line {
  text: string;
  width: number;
}

export interface LineResult {
  text: string;
  width: number;
  start: TextPosition;
  end: TextPosition;
}

export interface TextBlock {
  text: string;
  font: string;
  lineHeight: number;
  maxWidth: number;
  lineCount: number;
  width: number;
  height: number;
  prepared: PreparedText;
  lines: Line[];
}

// ---------------------------------------------------------------------------
// Shared segmenter instances
// ---------------------------------------------------------------------------

let wordSegmenter: Intl.Segmenter | null = null;
let graphemeSegmenter: Intl.Segmenter | null = null;

function getWordSegmenter(): Intl.Segmenter {
  if (wordSegmenter === null) wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });
  return wordSegmenter;
}

function getGraphemeSegmenter(): Intl.Segmenter {
  if (graphemeSegmenter === null) graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return graphemeSegmenter;
}

// ---------------------------------------------------------------------------
// Canvas measurement context
// ---------------------------------------------------------------------------

let measureCtx: CanvasRenderingContext2D | null = null;
const measureCache = new Map<string, Map<string, { width: number }>>();

function getMeasureContext(): CanvasRenderingContext2D {
  if (measureCtx !== null) return measureCtx;
  if (typeof OffscreenCanvas !== "undefined") {
    measureCtx = new OffscreenCanvas(1, 1).getContext("2d") as unknown as CanvasRenderingContext2D;
    return measureCtx;
  }
  measureCtx = document.createElement("canvas").getContext("2d")!;
  return measureCtx;
}

function getFontCache(font: string): Map<string, { width: number }> {
  let cache = measureCache.get(font);
  if (!cache) {
    cache = new Map();
    measureCache.set(font, cache);
  }
  return cache;
}

function measureSegment(text: string, fontCache: Map<string, { width: number }>): { width: number } {
  let entry = fontCache.get(text);
  if (entry === undefined) {
    const ctx = getMeasureContext();
    entry = { width: ctx.measureText(text).width };
    fontCache.set(text, entry);
  }
  return entry;
}

// ---------------------------------------------------------------------------
// Text classification
// ---------------------------------------------------------------------------

function classifyChar(ch: string): SegmentKind {
  if (ch === " ") return "space";
  if (ch === "\u00A0" || ch === "\u2007" || ch === "\u2060" || ch === "\uFEFF") return "glue";
  if (ch === "\u200B") return "zero-width-break";
  if (ch === "\u00AD") return "soft-hyphen";
  return "text";
}

function isBreakKind(kind: SegmentKind): boolean {
  return kind === "space" || kind === "preserved-space" || kind === "zero-width-break" || kind === "hard-break";
}

function isSkippableKind(kind: SegmentKind): boolean {
  return kind === "space" || kind === "preserved-space" || kind === "tab" || kind === "zero-width-break" || kind === "soft-hyphen";
}

// ---------------------------------------------------------------------------
// Text normalization
// ---------------------------------------------------------------------------

const COLLAPSE_RE = /[ \t\n\r\f]+/g;
const NEEDS_COLLAPSE_RE = /[\t\n\r\f]| {2,}|^ | $/;

function normalizeText(text: string): string {
  if (!NEEDS_COLLAPSE_RE.test(text)) return text;
  let result = text.replace(COLLAPSE_RE, " ");
  if (result.charCodeAt(0) === 32) result = result.slice(1);
  if (result.length > 0 && result.charCodeAt(result.length - 1) === 32) result = result.slice(0, -1);
  return result;
}

// ---------------------------------------------------------------------------
// Segmentation
// ---------------------------------------------------------------------------

function tokenize(text: string, isWordLike: boolean, startIndex: number): Array<{ text: string; isWordLike: boolean; kind: SegmentKind; start: number }> {
  const tokens: Array<{ text: string; isWordLike: boolean; kind: SegmentKind; start: number }> = [];
  let currentKind: SegmentKind | null = null;
  let currentText = "";
  let currentStart = startIndex;
  let currentWordLike = false;
  let offset = 0;

  for (const ch of text) {
    const kind = classifyChar(ch);
    const wl = kind === "text" && isWordLike;

    if (currentKind !== null && kind === currentKind && wl === currentWordLike) {
      currentText += ch;
      offset += ch.length;
      continue;
    }

    if (currentKind !== null) {
      tokens.push({ text: currentText, isWordLike: currentWordLike, kind: currentKind, start: currentStart });
    }
    currentKind = kind;
    currentText = ch;
    currentStart = startIndex + offset;
    currentWordLike = wl;
    offset += ch.length;
  }

  if (currentKind !== null) {
    tokens.push({ text: currentText, isWordLike: currentWordLike, kind: currentKind, start: currentStart });
  }
  return tokens;
}

export function segmentText(inputText: string, whiteSpace: string = "normal"): SegmentedText {
  const text = whiteSpace === "pre-wrap" ? inputText : normalizeText(inputText);
  if (text.length === 0) {
    return { normalized: text, chunks: [], len: 0, texts: [], isWordLike: [], kinds: [], starts: [] };
  }

  const segmenter = getWordSegmenter();
  const texts: string[] = [];
  const isWordLike: boolean[] = [];
  const kinds: SegmentKind[] = [];
  const starts: number[] = [];

  for (const seg of segmenter.segment(text)) {
    const tokens = tokenize(seg.segment, seg.isWordLike ?? false, seg.index);
    for (const token of tokens) {
      // Merge adjacent text segments (punctuation attached to preceding word)
      const last = texts.length - 1;
      if (
        token.kind === "text" &&
        !token.isWordLike &&
        last >= 0 &&
        kinds[last] === "text"
      ) {
        texts[last] += token.text;
        continue;
      }
      texts.push(token.text);
      isWordLike.push(token.isWordLike);
      kinds.push(token.kind);
      starts.push(token.start);
    }
  }

  const len = texts.length;
  const chunks: Chunk[] = [{ startSegmentIndex: 0, endSegmentIndex: len, consumedEndSegmentIndex: len }];

  return { normalized: text, chunks, len, texts, isWordLike, kinds, starts };
}

// ---------------------------------------------------------------------------
// Text preparation (segmentation + measurement)
// ---------------------------------------------------------------------------

export function prepareText(
  text: string,
  font: string,
  includeSegments: boolean = false,
  whiteSpace: string = "normal",
): PreparedText {
  const segmented = segmentText(text, whiteSpace);

  const ctx = getMeasureContext();
  ctx.font = font;
  const fontCache = getFontCache(font);

  const widths: number[] = [];
  const prepKinds: SegmentKind[] = [];
  const breakableWidths: (number[] | null)[] = [];
  const breakablePrefixWidths: (number[] | null)[] = [];
  const segments: string[] | undefined = includeSegments ? [] : undefined;

  // Map from segmented index → prepared index range
  const startMap: number[] = new Array(segmented.len);
  const endMap: number[] = new Array(segmented.len);

  for (let i = 0; i < segmented.len; i++) {
    startMap[i] = widths.length;

    const segText = segmented.texts[i];
    const kind = segmented.kinds[i];
    const wl = segmented.isWordLike[i];

    const m = measureSegment(segText, fontCache);
    const w = m.width;

    // For word-like segments with multiple graphemes, compute per-grapheme widths
    // to allow breaking long words
    if (wl && segText.length > 1) {
      const gWidths: number[] = [];
      const gSeg = getGraphemeSegmenter();
      for (const g of gSeg.segment(segText)) {
        gWidths.push(measureSegment(g.segment, fontCache).width);
      }
      if (gWidths.length > 1) {
        widths.push(w);
        prepKinds.push(kind);
        breakableWidths.push(gWidths);
        breakablePrefixWidths.push(null);
        segments?.push(segText);
        endMap[i] = widths.length;
        continue;
      }
    }

    widths.push(w);
    prepKinds.push(kind);
    breakableWidths.push(null);
    breakablePrefixWidths.push(null);
    segments?.push(segText);

    endMap[i] = widths.length;
  }

  // Remap chunks
  const chunks: Chunk[] = segmented.chunks.map((c) => ({
    startSegmentIndex: c.startSegmentIndex < startMap.length ? startMap[c.startSegmentIndex] : widths.length,
    endSegmentIndex: c.endSegmentIndex < startMap.length ? startMap[c.endSegmentIndex] : widths.length,
    consumedEndSegmentIndex: c.consumedEndSegmentIndex < startMap.length ? startMap[c.consumedEndSegmentIndex] : widths.length,
  }));

  return { widths, kinds: prepKinds, breakableWidths, breakablePrefixWidths, chunks, segments };
}

// ---------------------------------------------------------------------------
// Line breaking
// ---------------------------------------------------------------------------

interface WalkLineCallback {
  (range: LineRange): void;
}

export function walkLines(prepared: PreparedText, maxWidth: number, callback?: WalkLineCallback): number {
  const { widths, kinds, breakableWidths } = prepared;
  if (widths.length === 0) return 0;

  const EPS = 0.005;
  let lineCount = 0;
  let lineWidth = 0;
  let started = false;

  // Track line start position
  let lineStartSeg = 0;
  let lineStartG = 0;
  // Track current end position
  let endSeg = 0;
  let endG = 0;

  // Track last break opportunity
  let breakSeg = -1;
  let breakWidth = 0;

  function emitLine(es = endSeg, eg = endG, w = lineWidth) {
    lineCount++;
    callback?.({
      startSegmentIndex: lineStartSeg,
      startGraphemeIndex: lineStartG,
      endSegmentIndex: es,
      endGraphemeIndex: eg,
      width: w,
    });
    lineWidth = 0;
    started = false;
    breakSeg = -1;
    breakWidth = 0;
  }

  function startLine(seg: number, w: number) {
    started = true;
    lineStartSeg = seg;
    lineStartG = 0;
    endSeg = seg + 1;
    endG = 0;
    lineWidth = w;
  }

  function startLineAt(seg: number, g: number, w: number) {
    started = true;
    lineStartSeg = seg;
    lineStartG = g;
    endSeg = seg;
    endG = g + 1;
    lineWidth = w;
  }

  function addToLine(seg: number, w: number) {
    if (!started) {
      startLine(seg, w);
      return;
    }
    lineWidth += w;
    endSeg = seg + 1;
    endG = 0;
  }

  function recordBreak(seg: number, w: number) {
    if (isSkippableKind(kinds[seg])) {
      breakSeg = seg + 1;
      breakWidth = lineWidth - w;
    }
  }

  function breakLongWord(seg: number) {
    const gw = breakableWidths[seg]!;
    for (let g = 0; g < gw.length; g++) {
      const w = gw[g];
      if (!started) {
        startLineAt(seg, g, w);
        continue;
      }
      if (lineWidth + w > maxWidth + EPS) {
        emitLine();
        startLineAt(seg, g, w);
        continue;
      }
      lineWidth += w;
      endSeg = seg;
      endG = g + 1;
    }
    if (started && endSeg === seg && endG === gw.length) {
      endSeg = seg + 1;
      endG = 0;
    }
  }

  for (let i = 0; i < widths.length; i++) {
    const w = widths[i];
    const kind = kinds[i];

    if (!started) {
      if (w > maxWidth && breakableWidths[i] !== null) {
        breakLongWord(i);
      } else {
        startLine(i, w);
      }
      recordBreak(i, w);
      continue;
    }

    if (lineWidth + w > maxWidth + EPS) {
      // Overflow — try to break
      if (isSkippableKind(kind)) {
        // Just skip trailing whitespace
        continue;
      }
      if (breakSeg >= 0) {
        // Break at last opportunity
        const savedEnd = { seg: endSeg, g: endG, w: lineWidth };
        endSeg = breakSeg;
        endG = 0;
        lineWidth = breakWidth;
        emitLine();
        // Restart from current segment
        i--;
        continue;
      }
      if (w > maxWidth && breakableWidths[i] !== null) {
        emitLine();
        breakLongWord(i);
        continue;
      }
      emitLine();
      i--;
      continue;
    }

    addToLine(i, w);
    recordBreak(i, w);
  }

  if (started) emitLine();
  return lineCount;
}

// ---------------------------------------------------------------------------
// Line count / height measurement
// ---------------------------------------------------------------------------

export function measureLineCount(prepared: PreparedText, maxWidth: number): number {
  return walkLines(prepared, maxWidth);
}

export function measureHeight(prepared: PreparedText, maxWidth: number, lineHeight: number): number {
  return measureLineCount(prepared, maxWidth) * lineHeight;
}

// ---------------------------------------------------------------------------
// Full layout (get all lines with text)
// ---------------------------------------------------------------------------

interface LayoutResult {
  lineCount: number;
  height: number;
  lines: LineResult[];
}

export function layoutLines(prepared: PreparedText, maxWidth: number, lineHeight: number): LayoutResult {
  const lines: LineResult[] = [];
  const segs = prepared.segments;
  if (!segs) throw new Error("prepareText must be called with includeSegments=true for layoutLines");

  const graphemeCache = new Map<number, string[]>();

  function getGraphemes(segIndex: number): string[] {
    let cached = graphemeCache.get(segIndex);
    if (cached) return cached;
    cached = [];
    const gSeg = getGraphemeSegmenter();
    for (const g of gSeg.segment(segs![segIndex])) cached.push(g.segment);
    graphemeCache.set(segIndex, cached);
    return cached;
  }

  const lineCount = walkLines(prepared, maxWidth, (range) => {
    let text = "";
    for (let s = range.startSegmentIndex; s < range.endSegmentIndex; s++) {
      if (prepared.kinds[s] === "soft-hyphen" || prepared.kinds[s] === "hard-break") continue;
      if (s === range.startSegmentIndex && range.startGraphemeIndex > 0) {
        text += getGraphemes(s).slice(range.startGraphemeIndex).join("");
      } else {
        text += segs[s];
      }
    }
    // Handle partial end segment
    if (range.endGraphemeIndex > 0 && range.endSegmentIndex < segs.length) {
      const gs = getGraphemes(range.endSegmentIndex);
      const startG = range.startSegmentIndex === range.endSegmentIndex ? range.startGraphemeIndex : 0;
      text += gs.slice(startG, range.endGraphemeIndex).join("");
    }

    lines.push({
      text,
      width: range.width,
      start: { segmentIndex: range.startSegmentIndex, graphemeIndex: range.startGraphemeIndex },
      end: { segmentIndex: range.endSegmentIndex, graphemeIndex: range.endGraphemeIndex },
    });
  });

  return { lineCount, height: lineCount * lineHeight, lines };
}

// ---------------------------------------------------------------------------
// Extract a single line of text starting from a position
// ---------------------------------------------------------------------------

export function extractLine(
  prepared: PreparedText,
  from: TextPosition,
  maxWidth: number,
): LineResult | null {
  const { widths, kinds, breakableWidths } = prepared;
  if (from.segmentIndex >= widths.length) return null;

  // Skip leading whitespace
  let seg = from.segmentIndex;
  let g = from.graphemeIndex;
  if (g === 0) {
    while (seg < widths.length) {
      const k = kinds[seg];
      if (k !== "space" && k !== "zero-width-break" && k !== "soft-hyphen") break;
      seg++;
    }
    if (seg >= widths.length) return null;
  }

  const EPS = 0.005;
  let lineWidth = 0;
  let started = false;
  let startSeg = seg;
  let startG = g;
  let endSeg = seg;
  let endG = g;

  // If starting mid-grapheme in a breakable word
  if (g > 0 && breakableWidths[seg] !== null) {
    const gw = breakableWidths[seg]!;
    for (let gi = g; gi < gw.length; gi++) {
      const w = gw[gi];
      if (!started) {
        started = true;
        startSeg = seg;
        startG = gi;
        endSeg = seg;
        endG = gi + 1;
        lineWidth = w;
        continue;
      }
      if (lineWidth + w > maxWidth + EPS) {
        return buildLineResult(prepared, startSeg, startG, endSeg, endG, lineWidth);
      }
      lineWidth += w;
      endSeg = seg;
      endG = gi + 1;
    }
    if (started && endSeg === seg && endG === gw.length) {
      endSeg = seg + 1;
      endG = 0;
    }
    seg++;
    g = 0;
  }

  for (let i = seg; i < widths.length; i++) {
    const w = widths[i];
    const kind = kinds[i];

    if (!started) {
      if (w > maxWidth && breakableWidths[i] !== null) {
        // Long word — break at grapheme level
        const gw = breakableWidths[i]!;
        for (let gi = 0; gi < gw.length; gi++) {
          const gWidth = gw[gi];
          if (!started) {
            started = true;
            startSeg = i;
            startG = gi;
            endSeg = i;
            endG = gi + 1;
            lineWidth = gWidth;
            continue;
          }
          if (lineWidth + gWidth > maxWidth + EPS) {
            return buildLineResult(prepared, startSeg, startG, endSeg, endG, lineWidth);
          }
          lineWidth += gWidth;
          endSeg = i;
          endG = gi + 1;
        }
        if (started && endSeg === i && endG === gw.length) {
          endSeg = i + 1;
          endG = 0;
        }
        continue;
      }
      started = true;
      startSeg = i;
      startG = 0;
      endSeg = i + 1;
      endG = 0;
      lineWidth = w;
      continue;
    }

    if (lineWidth + w > maxWidth + EPS) {
      if (isSkippableKind(kind)) {
        return buildLineResult(prepared, startSeg, startG, i + 1, 0, lineWidth);
      }
      return buildLineResult(prepared, startSeg, startG, endSeg, endG, lineWidth);
    }

    lineWidth += w;
    endSeg = i + 1;
    endG = 0;
  }

  if (!started) return null;
  return buildLineResult(prepared, startSeg, startG, endSeg, endG, lineWidth);
}

function buildLineResult(
  prepared: PreparedText,
  startSeg: number,
  startG: number,
  endSeg: number,
  endG: number,
  width: number,
): LineResult {
  const segs = prepared.segments;
  if (!segs) throw new Error("segments required for extractLine");

  const graphemeCache = new Map<number, string[]>();
  function getGraphemes(i: number): string[] {
    let cached = graphemeCache.get(i);
    if (cached) return cached;
    cached = [];
    for (const g of getGraphemeSegmenter().segment(segs![i])) cached.push(g.segment);
    graphemeCache.set(i, cached);
    return cached;
  }

  let text = "";
  const actualEnd = endG > 0 ? endSeg + 1 : endSeg;
  for (let s = startSeg; s < Math.min(actualEnd, segs.length); s++) {
    const kind = prepared.kinds[s];
    if (kind === "soft-hyphen" || kind === "hard-break") continue;

    if (s === startSeg && startG > 0) {
      text += getGraphemes(s).slice(startG).join("");
    } else if (s === endSeg && endG > 0) {
      const gs = getGraphemes(s);
      const sg = s === startSeg ? startG : 0;
      text += gs.slice(sg, endG).join("");
    } else {
      text += segs[s];
    }
  }

  return {
    text,
    width,
    start: { segmentIndex: startSeg, graphemeIndex: startG },
    end: { segmentIndex: endSeg, graphemeIndex: endG },
  };
}
