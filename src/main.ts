import "./style.css";
import { BlockRenderer } from "./renderer";
import { SECTIONS, TITLE_TEXT, SUBTITLE_TEXT, CLOSING_TITLE, CLOSING_TEXT } from "./content";

// ═══════════════════════════════════════════════════════════════
// Decibel Evolution — Scroll-driven canvas presentation
// Uses Pretext (BlockRenderer) for all text rendering
// ═══════════════════════════════════════════════════════════════

const W = 1200;
const H = 675;
const FONT = "IBM Plex Mono";
const SERIF = "Playfair Display";

const COLORS = {
  bg: "#02060d",
  bgGrad1: "#0b1520",
  bgGrad2: "#091a0d",
  text: "#f6f2df",
  textDim: "#6b7280",
  textMuted: "#4b5563",
  accent: "#10b981",
  accentAlt: "#06b6d4",
  red: "#ef4444",
  gold: "#fbbf24",
  blue: "#3b82f6",
  purple: "#8b5cf6",
  orange: "#f97316",
  gridLine: "#ffffff08",
  panelBg: "#03080fb3",
  panelBorder: "#10b98117",
};

// ═══ STATE ═══
let scrollY = 0;
let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let renderer: BlockRenderer;
let dpr = 1;
let viewW = W;
let viewH = H;

// Precomputed keyword sets per section
const keywordSets: Set<string>[] = SECTIONS.map(
  s => new Set(s.keywords.map(k => k.toLowerCase()))
);

// ═══ SETUP ═══
function setup() {
  const app = document.querySelector<HTMLDivElement>("#app")!;

  // Create a tall container for scrolling
  const totalSections = SECTIONS.length;
  const sectionHeight = 3; // 3x viewport per section
  const totalHeight = (1 + totalSections * sectionHeight + 1) * 100; // vh

  app.innerHTML = `
    <div id="scroll-container" style="height: ${totalHeight}vh; position: relative;">
      <canvas id="presentation" class="fullscreen-canvas" aria-label="Decibel Evolution"></canvas>
    </div>
  `;

  canvas = document.querySelector<HTMLCanvasElement>("#presentation")!;
  const rawCtx = canvas.getContext("2d");
  if (!rawCtx) throw new Error("2D context unavailable");
  ctx = rawCtx;
  renderer = new BlockRenderer();

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", onScroll, { passive: true });
  requestAnimationFrame(frame);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = viewW * dpr;
  canvas.height = viewH * dpr;
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function onScroll() {
  scrollY = window.scrollY;
}

// ═══ DRAWING HELPERS ═══
function drawGradientBg() {
  const grd = ctx.createLinearGradient(0, 0, 0, viewH);
  grd.addColorStop(0, COLORS.bg);
  grd.addColorStop(0.5, COLORS.bgGrad1);
  grd.addColorStop(1, COLORS.bgGrad2);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, viewW, viewH);
}

function drawAccentGlow(x: number, y: number, radius: number, color: string, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const grd = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grd.addColorStop(0, color);
  grd.addColorStop(1, "transparent");
  ctx.fillStyle = grd;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawProgressBar(progress: number) {
  const barW = viewW * 0.4;
  const barH = 2;
  const x = (viewW - barW) / 2;
  const y = viewH - 24;
  ctx.fillStyle = "#ffffff0a";
  ctx.fillRect(x, y, barW, barH);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(x, y, barW * progress, barH);
}

// ═══ TEXT RENDERING WITH PRETEXT ═══
function drawSectionNum(num: string, x: number, y: number) {
  const block = renderer.getBlock(num, `300 ${Math.round(viewW * 0.06)}px "${SERIF}"`, viewW * 0.07);
  renderer.drawBlock(ctx, block, x, y, { color: "#ffffff10", align: "left" });
}

function drawTag(tag: string, x: number, y: number) {
  const block = renderer.getBlock(tag, `700 11px "${FONT}"`, 400);
  renderer.drawBlock(ctx, block, x, y, { color: COLORS.accent, align: "left" });
}

function drawTitle(title: string, x: number, y: number, maxW: number) {
  const size = Math.min(36, viewW * 0.04);
  const block = renderer.getBlock(title, `600 ${Math.round(size)}px "${SERIF}"`, Math.round(size * 1.2), maxW);
  renderer.drawBlock(ctx, block, x, y, { color: COLORS.text, align: "left" });
}

function drawBodyText(
  text: string,
  x: number,
  y: number,
  maxW: number,
  revealPct: number,
  keywords: Set<string>,
) {
  // Split into words, draw each word with reveal animation
  const words = text.split(/\s+/);
  const revealedCount = Math.floor(revealPct * words.length);
  const fontSize = Math.min(16, viewW * 0.018);
  const lineH = Math.round(fontSize * 2);
  const font = `400 ${Math.round(fontSize)}px "${SERIF}"`;
  const boldFont = `800 ${Math.round(fontSize)}px "${SERIF}"`;

  ctx.save();
  ctx.textBaseline = "top";

  let cx = x;
  let cy = y;
  const spaceW = measureText(" ", font);

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const clean = word.replace(/[^a-zA-Z0-9$.,%-]/g, "").toLowerCase();
    const isKw = keywords.has(clean);
    const visible = i < revealedCount;
    const isCurrent = i === revealedCount - 1;

    const f = isKw && visible ? boldFont : font;
    const ww = measureText(word, f);

    if (cx + ww > x + maxW) {
      cx = x;
      cy += lineH;
    }

    ctx.font = f;
    ctx.globalAlpha = visible ? (isCurrent ? 1 : 0.9) : 0.06;

    if (isKw && visible) {
      ctx.fillStyle = COLORS.accent;
      ctx.shadowColor = COLORS.accent;
      ctx.shadowBlur = isCurrent ? 20 : 8;
    } else if (isCurrent) {
      ctx.fillStyle = COLORS.text;
      ctx.shadowColor = COLORS.accent;
      ctx.shadowBlur = 16;
    } else {
      ctx.fillStyle = visible ? COLORS.text : "#333";
      ctx.shadowBlur = 0;
    }

    ctx.fillText(word, cx, cy);
    ctx.shadowBlur = 0;
    cx += ww + spaceW;
  }

  ctx.restore();
}

let measureCanvas: CanvasRenderingContext2D | null = null;
function measureText(text: string, font: string): number {
  if (!measureCanvas) {
    const c = document.createElement("canvas").getContext("2d");
    if (!c) return text.length * 8;
    measureCanvas = c;
  }
  measureCanvas.font = font;
  return measureCanvas.measureText(text).width;
}

// ═══ PHASE BAR ═══
function drawPhaseBar(labels: string[], activePhase: number, subProgress: number, y: number) {
  const totalW = labels.reduce((s, l) => s + measureText(l, `700 11px "${FONT}"`) + 32, 0);
  let cx = (viewW - totalW) / 2;
  const barY = y;

  ctx.save();
  ctx.textBaseline = "top";

  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    const done = i < activePhase;
    const current = i === activePhase;
    const fillPct = done ? 1 : current ? Math.min(1, subProgress * 1.15) : 0;

    const font = `${current ? 700 : done ? 500 : 400} 11px "${FONT}"`;
    ctx.font = font;
    const lw = ctx.measureText(label).width;

    // Letter opacity
    ctx.globalAlpha = done ? 0.5 : current ? 0.4 + fillPct * 0.6 : 0.15;
    ctx.fillStyle = done ? "#999" : current ? COLORS.text : "#555";
    ctx.fillText(label.toUpperCase(), cx, barY);

    // Underline
    if (done || current) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = done ? "#444" : COLORS.text;
      ctx.fillRect(cx, barY + 16, lw * fillPct, 1.5);
    }

    cx += lw + 32;
  }

  ctx.restore();
}

// ═══ METRIC BARS (for S5) ═══
function drawBar(x: number, y: number, w: number, h: number, color: string, label: string, value: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.font = `700 10px "${FONT}"`;
  ctx.fillStyle = COLORS.text;
  ctx.globalAlpha = 0.8;
  ctx.textBaseline = "bottom";
  ctx.fillText(label, x, y - 4);
  ctx.textBaseline = "top";
  ctx.fillText(value, x, y + h + 4);
  ctx.restore();
}

// ═══ SECTION RENDERERS ═══
function drawSection(sIdx: number, phase: number, sub: number) {
  const section = SECTIONS[sIdx];
  const kwSet = keywordSets[sIdx];
  const margin = Math.max(40, viewW * 0.08);
  const contentW = Math.min(600, viewW - margin * 2);
  const leftX = (viewW - contentW) / 2;

  // Section number (large, faint)
  drawSectionNum(section.num, leftX, 40);

  // Tag
  drawTag(section.tag, leftX, 48 + viewW * 0.06);

  // Title
  const titleY = 56 + viewW * 0.06;
  drawTitle(section.title, leftX, titleY, contentW);

  // Phase bar
  drawPhaseBar(section.phases, phase, sub, titleY + 56);

  // Visualization area (center)
  const vizY = titleY + 90;
  const vizH = viewH * 0.32;
  drawVisualization(sIdx, phase, sub, leftX, vizY, contentW, vizH);

  // Body text with reveal
  const textY = vizY + vizH + 16;
  const revealPct = Math.min(1, sub * 1.4);
  drawBodyText(section.texts[phase] || "", leftX, textY, contentW, revealPct, kwSet);
}

// ═══ VISUALIZATIONS (canvas-native, replacing voxels) ═══
function drawVisualization(sIdx: number, phase: number, sub: number, x: number, y: number, w: number, h: number) {
  ctx.save();

  // Subtle panel background
  ctx.fillStyle = "#ffffff04";
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 12);
  ctx.fill();

  switch (sIdx) {
    case 0: drawViz_CLOB(phase, sub, x, y, w, h); break;
    case 1: drawViz_Matching(phase, sub, x, y, w, h); break;
    case 2: drawViz_Absorption(phase, sub, x, y, w, h); break;
    case 3: drawViz_Primitives(phase, sub, x, y, w, h); break;
    case 4: drawViz_Scale(phase, sub, x, y, w, h); break;
    case 5: drawViz_Security(phase, sub, x, y, w, h); break;
  }

  ctx.restore();
}

// S1: CLOB — AVL tree vs B+ shelves
function drawViz_CLOB(phase: number, sub: number, x: number, y: number, w: number, h: number) {
  const cx = x + w / 2;
  const baseY = y + h - 20;
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // AVL tree — binary tree shape, red
    const levels = Math.min(5, Math.round(s * 6));
    for (let lv = 0; lv < levels; lv++) {
      const nodes = Math.pow(2, lv);
      const spacing = w / (nodes + 1);
      for (let n = 0; n < nodes; n++) {
        const nx = x + spacing * (n + 1);
        const ny = y + 20 + lv * 36;
        const size = 14 - lv * 1.5;
        ctx.fillStyle = COLORS.red;
        ctx.globalAlpha = 0.6 + lv * 0.08;
        ctx.fillRect(nx - size, ny - size, size * 2, size * 2);
        // Connecting lines
        if (lv > 0) {
          const parentN = Math.floor(n / 2);
          const parentSpacing = w / (Math.pow(2, lv - 1) + 1);
          const px = x + parentSpacing * (parentN + 1);
          const py = y + 20 + (lv - 1) * 36;
          ctx.strokeStyle = "#ef444440";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py + size + 2);
          ctx.lineTo(nx, ny - size - 2);
          ctx.stroke();
        }
      }
    }
    // Capacity cap (red line)
    if (s > 0.8) {
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(x + 20, y + 14);
      ctx.lineTo(x + w - 20, y + 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 10px "${FONT}"`;
      ctx.fillStyle = COLORS.red;
      ctx.textBaseline = "bottom";
      ctx.globalAlpha = 1;
      ctx.fillText("16,383 ORDER CAP", cx, y + 10);
    }
  } else if (phase === 1) {
    // BigOrderedMap — flat wide shelves, green
    const shelfCount = Math.min(4, Math.round(s * 5));
    for (let i = 0; i < shelfCount; i++) {
      const sw = w * 0.8 - i * 40;
      const sx = cx - sw / 2;
      const sy = y + 24 + i * (h - 60) / 4;
      ctx.fillStyle = i === 0 ? COLORS.accent : `${COLORS.accent}60`;
      ctx.globalAlpha = 0.5 + i * 0.12;
      ctx.fillRect(sx, sy, sw, 12);
      // Data slots on shelf
      if (s > 0.4) {
        const slotCount = Math.min(8, Math.round((s - 0.3) * 12));
        for (let j = 0; j < slotCount; j++) {
          ctx.fillStyle = COLORS.gold;
          ctx.globalAlpha = 0.7;
          ctx.fillRect(sx + 12 + j * (sw / 10), sy - 10, 8, 10);
        }
      }
    }
    // Label
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.globalAlpha = 1;
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    ctx.fillText("UNBOUNDED CAPACITY", cx, baseY);
    ctx.textAlign = "left";
  } else {
    // Side by side
    const halfW = w * 0.42;
    // Econia (left, red)
    ctx.fillStyle = "#ef444420";
    ctx.fillRect(x, y + 10, halfW, h - 40);
    ctx.strokeStyle = COLORS.red;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y + 10, halfW, h - 40);
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.red;
    ctx.globalAlpha = 1;
    ctx.textBaseline = "top";
    ctx.fillText("ECONIA", x + 8, y + 16);
    ctx.font = `400 9px "${FONT}"`;
    ctx.fillStyle = "#ef444480";
    ctx.fillText("8 modules", x + 8, y + 30);
    ctx.fillText("63KB bytecode", x + 8, y + 42);
    ctx.fillText("16K order cap", x + 8, y + 54);
    ctx.fillText("ARCHIVED", x + 8, y + 70);

    // AIP-120 (right, green)
    const rx = x + w - halfW;
    const growW = halfW * Math.min(1, s * 1.2);
    ctx.fillStyle = "#10b98120";
    ctx.fillRect(rx, y + 10, growW, h - 40);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, y + 10, growW, h - 40);
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText("AIP-120 / DECIBEL", rx + 8, y + 16);
    ctx.font = `400 9px "${FONT}"`;
    ctx.fillStyle = "#10b98180";
    ctx.fillText("78 modules", rx + 8, y + 30);
    ctx.fillText("363KB bytecode", rx + 8, y + 42);
    ctx.fillText("unlimited orders", rx + 8, y + 54);
    ctx.fillText("ACTIVE (v11)", rx + 8, y + 70);

    // Arrow
    if (s > 0.3) {
      ctx.strokeStyle = COLORS.accentAlt;
      ctx.lineWidth = 2;
      ctx.globalAlpha = s;
      const arrowX1 = x + halfW + 10;
      const arrowX2 = rx - 10;
      const arrowY = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(arrowX1, arrowY);
      ctx.lineTo(arrowX2, arrowY);
      ctx.moveTo(arrowX2 - 8, arrowY - 6);
      ctx.lineTo(arrowX2, arrowY);
      ctx.lineTo(arrowX2 - 8, arrowY + 6);
      ctx.stroke();
    }
  }
}

// S2: Matching — sync block vs async queue
function drawViz_Matching(phase: number, sub: number, x: number, y: number, w: number, h: number) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // Sync: one big block
    const blockH = h * 0.7 * s;
    const bx = x + w * 0.3;
    ctx.fillStyle = "#ef444430";
    ctx.fillRect(bx, y + h - blockH - 10, w * 0.4, blockH);
    ctx.strokeStyle = COLORS.red;
    ctx.strokeRect(bx, y + h - blockH - 10, w * 0.4, blockH);
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.red;
    ctx.textBaseline = "top";
    ctx.fillText("ATOMIC TX", bx + 8, y + h - blockH - 4);
    if (s > 0.6) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(bx + 10, y + h - blockH + 16, 16, 16);
      ctx.font = `400 8px "${FONT}"`;
      ctx.fillStyle = "#ef444480";
      ctx.fillText("match + margin + funding + position = one tx", bx + 32, y + h - blockH + 20);
    }
  } else if (phase === 1) {
    // Async: queue + engine
    const queueW = w * 0.55;
    const queueH = 28;
    const queueY = y + h / 2 - queueH / 2;
    ctx.fillStyle = "#3b82f620";
    ctx.fillRect(x, queueY, queueW, queueH);
    ctx.strokeStyle = COLORS.blue;
    ctx.strokeRect(x, queueY, queueW, queueH);
    // Orders in queue
    const orderCount = Math.min(6, Math.round(s * 8));
    for (let i = 0; i < orderCount; i++) {
      ctx.fillStyle = i === orderCount - 1 ? COLORS.gold : "#fbbf2460";
      ctx.fillRect(x + 8 + i * (queueW / 8), queueY + 6, 12, 16);
    }
    // Engine box
    if (s > 0.4) {
      const ex = x + queueW + 20;
      ctx.fillStyle = "#10b98120";
      ctx.fillRect(ex, y + 20, w - queueW - 20, h - 40);
      ctx.strokeStyle = COLORS.accent;
      ctx.strokeRect(ex, y + 20, w - queueW - 20, h - 40);
      ctx.font = `700 10px "${FONT}"`;
      ctx.fillStyle = COLORS.accent;
      ctx.textBaseline = "top";
      ctx.fillText("CRANK", ex + 8, y + 28);
    }
    ctx.font = `700 9px "${FONT}"`;
    ctx.fillStyle = COLORS.blue;
    ctx.textBaseline = "bottom";
    ctx.fillText("PENDING QUEUE", x, queueY - 4);
  } else {
    // Processing — queue draining
    const queueW = w * 0.55;
    const queueH = 28;
    const queueY = y + h / 2 - queueH / 2;
    ctx.fillStyle = "#3b82f610";
    ctx.fillRect(x, queueY, queueW, queueH);
    ctx.strokeStyle = "#3b82f640";
    ctx.strokeRect(x, queueY, queueW, queueH);
    const remaining = Math.max(0, 6 - Math.round(s * 6));
    for (let i = 0; i < remaining; i++) {
      ctx.fillStyle = "#fbbf2440";
      ctx.fillRect(x + 8 + i * (queueW / 8), queueY + 6, 12, 16);
    }
    // Engine active
    const ex = x + queueW + 20;
    ctx.fillStyle = "#10b98130";
    ctx.fillRect(ex, y + 20, w - queueW - 20, h - 40);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(ex, y + 20, w - queueW - 20, h - 40);
    // Processed output
    const processed = Math.min(6, Math.round(s * 6));
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText(`${processed}/6 SETTLED`, ex + 8, y + 28);
    for (let i = 0; i < processed; i++) {
      ctx.fillStyle = COLORS.accent;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(ex + 8 + i * 18, y + 48, 12, 12);
    }
    ctx.globalAlpha = 1;
  }
}

// S3: Absorption — boxes merging
function drawViz_Absorption(phase: number, sub: number, x: number, y: number, w: number, h: number) {
  const s = Math.min(1, sub * 1.5);
  const cx = x + w / 2;

  if (phase === 0) {
    // Two separate boxes
    const boxW = w * 0.3;
    ctx.fillStyle = "#ef444420";
    ctx.fillRect(x + 10, y + 20, boxW, h - 50);
    ctx.strokeStyle = COLORS.red;
    ctx.strokeRect(x + 10, y + 20, boxW, h - 50);
    ctx.fillStyle = "#10b98120";
    ctx.fillRect(x + w - boxW - 10, y + 20, boxW, h - 50);
    ctx.strokeStyle = COLORS.accent;
    ctx.strokeRect(x + w - boxW - 10, y + 20, boxW, h - 50);
    // Labels
    ctx.font = `700 9px "${FONT}"`;
    ctx.fillStyle = COLORS.red;
    ctx.textBaseline = "top";
    ctx.fillText("ORDERBOOK", x + 16, y + 26);
    ctx.fillStyle = "#ef444460";
    ctx.font = `400 8px "${FONT}"`;
    ctx.fillText("0x1b3f...", x + 16, y + 40);
    ctx.font = `700 9px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText("DECIBEL", x + w - boxW - 4, y + 26);
    ctx.fillStyle = "#10b98160";
    ctx.font = `400 8px "${FONT}"`;
    ctx.fillText("0x9f83...", x + w - boxW - 4, y + 40);
    // Callback arrows
    if (s > 0.3) {
      ctx.strokeStyle = COLORS.purple;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x + 10 + boxW + 4, y + h / 2);
      ctx.lineTo(x + w - boxW - 14, y + h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `600 8px "${FONT}"`;
      ctx.fillStyle = COLORS.purple;
      ctx.textBaseline = "bottom";
      ctx.textAlign = "center";
      ctx.fillText("8 CALLBACKS", cx, y + h / 2 - 4);
      ctx.textAlign = "left";
    }
  } else if (phase === 1) {
    // Absorbing — green grows, red shrinks inside
    const greenW = w * (0.4 + s * 0.4);
    ctx.fillStyle = "#10b98120";
    ctx.fillRect(cx - greenW / 2, y + 20, greenW, h - 50);
    ctx.strokeStyle = COLORS.accent;
    ctx.strokeRect(cx - greenW / 2, y + 20, greenW, h - 50);
    const redW = w * 0.25 * (1 - s);
    if (redW > 5) {
      ctx.fillStyle = "#ef444420";
      ctx.fillRect(cx - redW / 2, y + 40, redW, h - 90);
      ctx.strokeStyle = "#ef444440";
      ctx.strokeRect(cx - redW / 2, y + 40, redW, h - 90);
    }
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("57 MODULES — ZERO EXTERNAL REFS", cx - greenW / 2 + 8, y + 26);
  } else if (phase === 2) {
    // Re-modularized — grid of colored modules inside green
    ctx.fillStyle = "#10b98110";
    ctx.fillRect(x + 10, y + 20, w - 20, h - 50);
    ctx.strokeStyle = COLORS.accent;
    ctx.strokeRect(x + 10, y + 20, w - 20, h - 50);
    const modColors = [COLORS.accent, COLORS.accentAlt, COLORS.blue, COLORS.purple, COLORS.orange, COLORS.gold];
    const modCount = Math.min(12, Math.round(s * 15));
    for (let i = 0; i < modCount; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const mx = x + 24 + col * ((w - 48) / 6);
      const my = y + 50 + row * 32;
      ctx.fillStyle = modColors[col] + "30";
      ctx.fillRect(mx, my, (w - 48) / 6 - 4, 24);
      ctx.strokeStyle = modColors[col] + "60";
      ctx.strokeRect(mx, my, (w - 48) / 6 - 4, 24);
    }
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("77 MODULES — RE-MODULARIZED", x + 16, y + 26);
  } else {
    // Mainnet — solid green box with stats
    ctx.fillStyle = "#10b98118";
    ctx.fillRect(x + 10, y + 20, w - 20, h - 50);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 10, y + 20, w - 20, h - 50);
    ctx.lineWidth = 1;
    ctx.font = `700 12px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("MAINNET — 0x50ead...", x + 18, y + 28);
    const stats = ["78 modules", "362,728 bytes", "162 entry functions", "15 markets", "$39.5M TVL", "upgrade #11"];
    ctx.font = `400 11px "${FONT}"`;
    stats.forEach((stat, i) => {
      const alpha = Math.max(0, Math.min(1, (s - i * 0.1) * 3));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS.text;
      ctx.fillText(stat, x + 24, y + 52 + i * 20);
    });
    ctx.globalAlpha = 1;
  }
}

// S4: Primitives — feature demos
function drawViz_Primitives(phase: number, sub: number, x: number, y: number, w: number, h: number) {
  const s = Math.min(1, sub * 1.5);
  const baseY = y + h - 20;

  if (phase === 0) {
    // Bulk orders — paired bid/ask columns
    const cols = Math.min(8, Math.round(s * 10));
    for (let i = 0; i < cols; i++) {
      const colH = 20 + Math.sin(i * 0.9) * 30 + 30;
      const colX = x + 20 + i * (w - 40) / 8;
      const colW = (w - 40) / 8 * 0.4;
      ctx.fillStyle = COLORS.gold;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(colX, baseY - colH, colW, colH);
      ctx.fillStyle = COLORS.accent;
      ctx.fillRect(colX + colW + 2, baseY - colH * 0.8, colW, colH * 0.8);
    }
    ctx.globalAlpha = 1;
    ctx.font = `700 9px "${FONT}"`;
    ctx.fillStyle = COLORS.gold;
    ctx.textBaseline = "top";
    ctx.fillText("BIDS", x + 20, y + 8);
    ctx.fillStyle = COLORS.accent;
    ctx.fillText("ASKS", x + 60, y + 8);
  } else if (phase === 1) {
    // TWAP — time slices
    const slices = Math.min(6, Math.round(s * 8));
    for (let i = 0; i < slices; i++) {
      const sx = x + 20 + i * (w - 40) / 6;
      const sw = (w - 40) / 6 - 6;
      const sh = 28;
      const active = i === slices - 1;
      ctx.fillStyle = active ? COLORS.blue : "#3b82f640";
      ctx.fillRect(sx, y + h / 2 - sh / 2, sw, sh);
      ctx.font = `600 8px "${FONT}"`;
      ctx.fillStyle = COLORS.text;
      ctx.globalAlpha = active ? 1 : 0.4;
      ctx.textBaseline = "middle";
      ctx.fillText(`T${i + 1}`, sx + 6, y + h / 2);
    }
    ctx.globalAlpha = 1;
    // Timeline
    ctx.strokeStyle = "#ffffff20";
    ctx.beginPath();
    ctx.moveTo(x + 20, y + h / 2 + 24);
    ctx.lineTo(x + w - 20, y + h / 2 + 24);
    ctx.stroke();
  } else if (phase === 2) {
    // Dead man's switch — heartbeat
    const alive = s < 0.7;
    const pulseR = alive ? 20 + Math.sin(s * 20) * 6 : 16;
    const cx = x + w / 2;
    const cy = y + h * 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
    ctx.fillStyle = alive ? COLORS.accent + "40" : COLORS.red + "40";
    ctx.fill();
    ctx.strokeStyle = alive ? COLORS.accent : COLORS.red;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = alive ? COLORS.accent : COLORS.red;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(alive ? "ALIVE" : "EXPIRED", cx, cy);
    ctx.textAlign = "left";
    // Orders below
    const orderAlpha = alive ? 0.5 : Math.max(0, 1 - (s - 0.7) * 3);
    ctx.globalAlpha = orderAlpha;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(x + 40 + i * 60, y + h * 0.65, 40, 16);
    }
    ctx.globalAlpha = 1;
    if (!alive) {
      ctx.font = `700 10px "${FONT}"`;
      ctx.fillStyle = COLORS.red;
      ctx.textBaseline = "top";
      ctx.fillText("ALL ORDERS CANCELLED", x + 40, y + h * 0.65 + 24);
    }
  } else {
    // Pre-cancellation — cancel arrives before order
    const cancelX = x + w * 0.65;
    const orderX = x + 20 + s * w * 0.5;
    // Cancel signal (already there)
    ctx.fillStyle = COLORS.red + "40";
    ctx.fillRect(cancelX, y + h / 2 - 12, 60, 24);
    ctx.strokeStyle = COLORS.red;
    ctx.strokeRect(cancelX, y + h / 2 - 12, 60, 24);
    ctx.font = `700 8px "${FONT}"`;
    ctx.fillStyle = COLORS.red;
    ctx.textBaseline = "middle";
    ctx.fillText("CANCEL", cancelX + 6, y + h / 2);
    // Order approaching
    if (orderX < cancelX - 10) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(orderX, y + h / 2 - 8, 30, 16);
      ctx.font = `600 8px "${FONT}"`;
      ctx.fillStyle = "#1a1a2e";
      ctx.fillText("ORD", orderX + 4, y + h / 2);
    } else {
      ctx.font = `700 10px "${FONT}"`;
      ctx.fillStyle = COLORS.red;
      ctx.fillText("REJECTED — PRE-CANCELLED", x + 40, y + h / 2 + 28);
    }
    // Book (right)
    ctx.fillStyle = "#10b98120";
    ctx.fillRect(x + w - 80, y + 20, 70, h - 40);
    ctx.strokeStyle = COLORS.accent;
    ctx.strokeRect(x + w - 80, y + 20, 70, h - 40);
    ctx.font = `700 8px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("BOOK", x + w - 72, y + 26);
  }
}

// S5: Scale — gas bars
function drawViz_Scale(phase: number, sub: number, x: number, y: number, w: number, h: number) {
  const s = Math.min(1, sub * 1.5);
  const baseY = y + h - 30;

  if (phase === 0) {
    // Network share bar chart
    const shares = [45.2, 12, 8, 6, 5, 4, 3, 3, 2, 12];
    const labels = ["Decibel", "", "", "", "", "", "", "", "", "Other"];
    const maxH = h - 60;
    for (let i = 0; i < shares.length; i++) {
      const appear = Math.max(0, Math.min(1, (s - i * 0.04) / 0.4));
      const bh = (shares[i] / 50) * maxH * appear;
      const bw = (w - 40) / shares.length - 3;
      const bx = x + 20 + i * ((w - 40) / shares.length);
      ctx.fillStyle = i === 0 ? COLORS.accent : "#ffffff10";
      ctx.fillRect(bx, baseY - bh, bw, bh);
      if (labels[i] && appear > 0.5) {
        ctx.font = `600 8px "${FONT}"`;
        ctx.fillStyle = i === 0 ? COLORS.accent : COLORS.textDim;
        ctx.textBaseline = "top";
        ctx.fillText(labels[i], bx, baseY + 4);
      }
    }
    if (s > 0.6) {
      ctx.font = `800 14px "${FONT}"`;
      ctx.fillStyle = COLORS.accent;
      ctx.textBaseline = "top";
      ctx.fillText("45.2%", x + 20, y + 10);
      ctx.font = `400 10px "${FONT}"`;
      ctx.fillStyle = COLORS.textDim;
      ctx.fillText("of all Aptos mainnet gas", x + 80, y + 13);
    }
  } else if (phase === 1) {
    // Gas breakdown by category
    const cats = [
      { pct: 74.4, color: COLORS.orange, label: "Oracle Updates 74.4%" },
      { pct: 22.3, color: COLORS.gold, label: "Trading 22.3%" },
      { pct: 3.1, color: COLORS.blue, label: "Cranks 3.1%" },
      { pct: 0.1, color: COLORS.accent, label: "Vault 0.1%" },
    ];
    let cy = y + 20;
    for (let i = 0; i < cats.length; i++) {
      const appear = Math.max(0, Math.min(1, (s - i * 0.15) / 0.4));
      const bw = (cats[i].pct / 100) * (w - 40) * appear;
      const bh = 28;
      ctx.fillStyle = cats[i].color + "40";
      ctx.fillRect(x + 20, cy, bw, bh);
      ctx.strokeStyle = cats[i].color;
      ctx.strokeRect(x + 20, cy, bw, bh);
      if (appear > 0.3) {
        ctx.font = `600 9px "${FONT}"`;
        ctx.fillStyle = cats[i].color;
        ctx.textBaseline = "middle";
        ctx.fillText(cats[i].label, x + 28, cy + bh / 2);
      }
      cy += bh + 6;
    }
  } else {
    // AIP-141 comparison
    const currentH = h * 0.25;
    const futureH = h * 0.25 + h * 0.55 * s;
    const barW = w * 0.25;
    // Current
    ctx.fillStyle = COLORS.accent + "40";
    ctx.fillRect(x + w * 0.15, baseY - currentH, barW, currentH);
    ctx.strokeStyle = COLORS.accent;
    ctx.strokeRect(x + w * 0.15, baseY - currentH, barW, currentH);
    // Future
    ctx.fillStyle = COLORS.orange + "40";
    ctx.fillRect(x + w * 0.55, baseY - futureH, barW, futureH);
    ctx.strokeStyle = COLORS.orange;
    ctx.strokeRect(x + w * 0.55, baseY - futureH, barW, futureH);
    // Labels
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("NOW", x + w * 0.15 + 8, baseY + 4);
    ctx.font = `400 9px "${FONT}"`;
    ctx.fillText("$3.4K/day", x + w * 0.15 + 8, baseY + 18);
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.orange;
    ctx.fillText("AIP-141", x + w * 0.55 + 8, baseY + 4);
    ctx.font = `400 9px "${FONT}"`;
    ctx.fillText("$33.7K/day", x + w * 0.55 + 8, baseY + 18);
    ctx.font = `800 12px "${FONT}"`;
    ctx.fillStyle = COLORS.orange;
    ctx.fillText("10×", x + w * 0.45, y + h / 2);
  }
}

// S6: Security — finding blocks
function drawViz_Security(phase: number, sub: number, x: number, y: number, w: number, h: number) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // OtterSec 91 findings — green grid
    const count = Math.min(18, Math.round(s * 22));
    const cols = 6;
    const cellW = (w - 40) / cols;
    const cellH = 18;
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const isHigh = i >= 15; // 3 HIGH findings
      ctx.fillStyle = isHigh ? COLORS.orange + "40" : COLORS.accent + "30";
      ctx.fillRect(x + 20 + col * cellW, y + 20 + row * (cellH + 4), cellW - 4, cellH);
      ctx.strokeStyle = isHigh ? COLORS.orange : COLORS.accent + "60";
      ctx.strokeRect(x + 20 + col * cellW, y + 20 + row * (cellH + 4), cellW - 4, cellH);
    }
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("91 FINDINGS — ALL RESOLVED", x + 20, y + h - 24);
  } else if (phase === 1) {
    // Our 12 findings — severity colored
    const findings = [
      { c: COLORS.red, l: "CRIT" }, { c: COLORS.red, l: "CRIT" },
      { c: COLORS.orange, l: "HIGH" }, { c: COLORS.orange, l: "HIGH" }, { c: COLORS.orange, l: "HIGH" },
      { c: COLORS.gold, l: "MED" }, { c: COLORS.gold, l: "MED" }, { c: COLORS.gold, l: "MED" }, { c: COLORS.gold, l: "MED" },
      { c: COLORS.gold, l: "MED" }, { c: COLORS.gold, l: "MED" }, { c: COLORS.gold, l: "MED" },
    ];
    const count = Math.min(12, Math.round(s * 14));
    const cols = 4;
    const cellW = (w - 40) / cols;
    const cellH = 28;
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.fillStyle = findings[i].c + "30";
      ctx.fillRect(x + 20 + col * cellW, y + 20 + row * (cellH + 6), cellW - 6, cellH);
      ctx.strokeStyle = findings[i].c;
      ctx.strokeRect(x + 20 + col * cellW, y + 20 + row * (cellH + 6), cellW - 6, cellH);
      ctx.font = `700 9px "${FONT}"`;
      ctx.fillStyle = findings[i].c;
      ctx.textBaseline = "middle";
      ctx.fillText(findings[i].l, x + 28 + col * cellW, y + 20 + row * (cellH + 6) + cellH / 2);
    }
    ctx.font = `700 10px "${FONT}"`;
    ctx.fillStyle = COLORS.text;
    ctx.textBaseline = "top";
    ctx.fillText("12 INDEPENDENT FINDINGS", x + 20, y + h - 24);
  } else {
    // ADL regression — green stamp cracking to reveal red
    const stampW = w * 0.35;
    const stampH = h * 0.5;
    const sx = x + 20;
    const sy = y + 20;
    // Green "RESOLVED" stamp
    ctx.fillStyle = COLORS.accent + "30";
    ctx.fillRect(sx, sy, stampW, stampH);
    ctx.strokeStyle = COLORS.accent;
    ctx.strokeRect(sx, sy, stampW, stampH);
    ctx.font = `800 11px "${FONT}"`;
    ctx.fillStyle = COLORS.accent;
    ctx.textBaseline = "top";
    ctx.fillText("RESOLVED", sx + 10, sy + 10);
    ctx.font = `400 9px "${FONT}"`;
    ctx.fillText("OS-DLQ-ADV-00", sx + 10, sy + 26);
    // Red underneath — regression
    if (s > 0.4) {
      const crack = (s - 0.4) / 0.6;
      ctx.fillStyle = COLORS.red + Math.round(crack * 60).toString(16).padStart(2, "0");
      ctx.fillRect(sx + 8, sy + stampH * 0.4, stampW - 16, stampH * 0.4);
      ctx.font = `700 10px "${FONT}"`;
      ctx.fillStyle = COLORS.red;
      ctx.globalAlpha = crack;
      ctx.fillText("STILL BROKEN", sx + 12, sy + stampH * 0.5);
      ctx.globalAlpha = 1;
    }
    // Bytecode proof (right)
    if (s > 0.6) {
      const px = x + stampW + 30;
      ctx.fillStyle = COLORS.accentAlt + "20";
      ctx.fillRect(px, sy, w - stampW - 50, stampH + 30);
      ctx.strokeStyle = COLORS.accentAlt;
      ctx.strokeRect(px, sy, w - stampW - 50, stampH + 30);
      ctx.font = `700 9px "${FONT}"`;
      ctx.fillStyle = COLORS.accentAlt;
      ctx.fillText("V11 BYTECODE DIFF", px + 8, sy + 10);
      ctx.font = `400 8px "${FONT}"`;
      ctx.fillStyle = COLORS.textDim;
      const lines = [
        "backstop_tracker:",
        "  byte-for-byte identical",
        "  to v10",
        "",
        "liquidation.mv:",
        "  track_position_update",
        "  still passes user's",
        "  is_long, not backstop's",
      ];
      lines.forEach((line, i) => {
        ctx.fillText(line, px + 8, sy + 28 + i * 14);
      });
    }
  }
}

// ═══ TITLE SCREEN ═══
function drawTitleScreen(progress: number) {
  drawAccentGlow(viewW * 0.3, viewH * 0.3, 300, COLORS.accent, 0.08);
  drawAccentGlow(viewW * 0.7, viewH * 0.6, 250, COLORS.accentAlt, 0.06);

  const cx = viewW / 2;
  const maxW = Math.min(600, viewW - 80);

  // Badge
  ctx.font = `800 10px "${FONT}"`;
  ctx.fillStyle = COLORS.accent;
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  ctx.letterSpacing = "2px";
  ctx.fillText("RESEARCH — ECONIA TO AIP-120", cx, viewH * 0.25);

  // Title
  const titleBlock = renderer.getBlock(
    TITLE_TEXT,
    `600 ${Math.round(Math.min(42, viewW * 0.05))}px "${SERIF}"`,
    Math.round(Math.min(42, viewW * 0.05) * 1.15),
    maxW,
  );
  renderer.drawBlock(ctx, titleBlock, cx, viewH * 0.32, { color: COLORS.text, align: "center" });

  // Subtitle
  const subBlock = renderer.getBlock(
    SUBTITLE_TEXT,
    `400 ${Math.round(Math.min(14, viewW * 0.016))}px "${SERIF}"`,
    Math.round(Math.min(14, viewW * 0.016) * 1.85),
    maxW,
  );
  renderer.drawBlock(ctx, subBlock, cx, viewH * 0.55, { color: COLORS.textDim, align: "center" });

  // Chapter pills
  const pillLabels = ["AVL vs BigOrderedMap", "Sync vs Async", "The Absorption", "New Primitives", "Gas Analytics", "Security"];
  ctx.font = `500 10px "${FONT}"`;
  ctx.textBaseline = "middle";
  const pillY = viewH * 0.76;
  const totalPillW = pillLabels.reduce((s, l) => s + ctx.measureText(`0${pillLabels.indexOf(l) + 1} ${l}`).width + 24, 0);
  let px = cx - totalPillW / 2;
  pillLabels.forEach((l, i) => {
    const text = `0${i + 1} ${l}`;
    const tw = ctx.measureText(text).width + 16;
    ctx.fillStyle = "#10b98115";
    ctx.beginPath();
    ctx.roundRect(px, pillY - 10, tw, 20, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = "left";
    ctx.fillText(text, px + 8, pillY);
    px += tw + 8;
  });

  // Scroll indicator
  const bounce = Math.sin(Date.now() / 400) * 4;
  ctx.font = `400 20px sans-serif`;
  ctx.fillStyle = "#ffffff30";
  ctx.textAlign = "center";
  ctx.fillText("↓", cx, viewH * 0.9 + bounce);
  ctx.font = `400 10px "${FONT}"`;
  ctx.fillText("SCROLL TO BEGIN", cx, viewH * 0.9 + 20);
  ctx.textAlign = "left";
}

// ═══ CLOSING SCREEN ═══
function drawClosingScreen() {
  drawAccentGlow(viewW * 0.5, viewH * 0.4, 350, COLORS.accent, 0.06);

  const cx = viewW / 2;
  const maxW = Math.min(600, viewW - 80);

  const titleBlock = renderer.getBlock(
    CLOSING_TITLE,
    `600 ${Math.round(Math.min(32, viewW * 0.04))}px "${SERIF}"`,
    Math.round(Math.min(32, viewW * 0.04) * 1.2),
    maxW,
  );
  renderer.drawBlock(ctx, titleBlock, cx, viewH * 0.35, { color: COLORS.text, align: "center" });

  const bodyBlock = renderer.getBlock(
    CLOSING_TEXT,
    `400 ${Math.round(Math.min(14, viewW * 0.016))}px "${SERIF}"`,
    Math.round(Math.min(14, viewW * 0.016) * 1.9),
    maxW,
  );
  renderer.drawBlock(ctx, bodyBlock, cx, viewH * 0.52, { color: COLORS.textDim, align: "center" });

  // Legend
  ctx.font = `400 11px "${FONT}"`;
  ctx.textAlign = "center";
  const legendY = viewH * 0.75;
  ctx.fillStyle = COLORS.red;
  ctx.fillText("Econia (archived)", cx - 120, legendY);
  ctx.fillStyle = COLORS.accent;
  ctx.fillText("AIP-120 (framework)", cx, legendY);
  ctx.fillStyle = COLORS.accentAlt;
  ctx.fillText("Decibel (mainnet)", cx + 130, legendY);
  ctx.textAlign = "left";
}

// ═══ MAIN FRAME LOOP ═══
function frame() {
  drawGradientBg();

  const totalSections = SECTIONS.length;
  const sectionHeightVh = 3;
  const titleHeightPx = viewH;
  const sectionHeightPx = viewH * sectionHeightVh;
  const closingStart = titleHeightPx + totalSections * sectionHeightPx;
  const totalContentPx = closingStart + viewH;
  const overallProgress = Math.min(1, scrollY / Math.max(1, totalContentPx - viewH));

  if (scrollY < titleHeightPx) {
    // Title screen
    drawTitleScreen(scrollY / titleHeightPx);
  } else if (scrollY < closingStart) {
    // Section screens
    const sectionScroll = scrollY - titleHeightPx;
    const rawSection = sectionScroll / sectionHeightPx;
    const sIdx = Math.min(totalSections - 1, Math.floor(rawSection));
    const sectionProgress = rawSection - sIdx;

    const section = SECTIONS[sIdx];
    const phaseCount = section.phases.length;
    const phase = Math.min(phaseCount - 1, Math.floor(sectionProgress * phaseCount));
    const rawSub = (sectionProgress * phaseCount) % 1;
    const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);

    drawSection(sIdx, phase, sub);
  } else {
    drawClosingScreen();
  }

  drawProgressBar(overallProgress);
  requestAnimationFrame(frame);
}

// ═══ INIT ═══
setup();
