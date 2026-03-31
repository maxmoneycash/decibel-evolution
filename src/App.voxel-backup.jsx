import { useState, useEffect, useRef, useMemo, memo } from "react";

// ═══ MINI HEERICH (oblique-only) ═══
class HE {
  constructor(o = {}) {
    const t = o.tile || [30, 30]; this.ds = o.style || { fill: "#aaa", stroke: "#000", strokeWidth: 1 };
    this.tw = t[0]; this.th = t[1]; const c = o.camera || {}; const rad = Math.PI / 180 * (c.angle || 315);
    this.dx = Math.cos(rad) * (c.distance || 15); this.dy = Math.sin(rad) * (c.distance || 15); this.vox = new Map();
  }
  _k(x, y, z) { return ((x + 512) << 20) | ((y + 512) << 10) | (z + 512) }
  box(p, s, st) {
    for (let z = p[2]; z < p[2] + s[2]; z++) for (let y = p[1]; y < p[1] + s[1]; y++) for (let x = p[0]; x < p[0] + s[0]; x++) {
      const r = st ? (typeof st === 'function' ? { default: st(x, y, z) } : st) : { default: { ...this.ds } };
      this.vox.set(this._k(x, y, z), { x, y, z, s: r, o: true });
    }
  }
  cut(p, s) { for (let z = p[2]; z < p[2]+s[2]; z++) for (let y = p[1]; y < p[1]+s[1]; y++) for (let x = p[0]; x < p[0]+s[0]; x++) this.vox.delete(this._k(x, y, z)) }
  // Single voxel
  v(x, y, z, st) { this.box([x, y, z], [1, 1, 1], st); }
  // Sphere (filled) centered at cx,cy,cz with radius r
  sphere(cx, cy, cz, r, st) {
    const ri = Math.ceil(r);
    for (let dz = -ri; dz <= ri; dz++) for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) {
      if (dx*dx + dy*dy + dz*dz <= r*r) this.v(cx+dx, cy+dy, cz+dz, st);
    }
  }
  // Line of voxels from (x0,y0,z0) to (x1,y1,z1) — Bresenham-ish
  line(x0, y0, z0, x1, y1, z1, st) {
    const steps = Math.max(Math.abs(x1-x0), Math.abs(y1-y0), Math.abs(z1-z0)) || 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.v(Math.round(x0+(x1-x0)*t), Math.round(y0+(y1-y0)*t), Math.round(z0+(z1-z0)*t), st);
    }
  }
  // Cylinder along Y axis
  cylinder(cx, cz, y0, y1, r, st) {
    for (let y = y0; y < y1; y++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (dx*dx + dz*dz <= r*r) this.v(cx+dx, y, cz+dz, st);
    }
  }
  svg(pad = 12) {
    const { tw, th, dx, dy, ds } = this; const lx = dx / tw, ly = dy / th;
    const occ = (x, y, z) => this.vox.has(this._k(x, y, z));
    const fs = [];
    for (const [, v] of this.vox) {
      const { x, y, z, s } = v; const b = s.default ? { ...ds, ...s.default } : ds; const tp = s.top ? { ...b, ...s.top } : b;
      const d = (cx, cy, cz) => cz - cx * lx - cy * ly;
      if (dy < 0 && !occ(x, y-1, z)) fs.push({ p: [[x,y,z],[x+1,y,z],[x+1,y,z+1],[x,y,z+1]], d: d(x+.5,y,z+.5), s: tp });
      if (dx > 0 && !occ(x+1, y, z)) fs.push({ p: [[x+1,y,z],[x+1,y,z+1],[x+1,y+1,z+1],[x+1,y+1,z]], d: d(x+1,y+.5,z+.5), s: b });
      if (dx < 0 && !occ(x-1, y, z)) fs.push({ p: [[x,y,z+1],[x,y,z],[x,y+1,z],[x,y+1,z+1]], d: d(x,y+.5,z+.5), s: b });
      if (!occ(x, y, z-1)) fs.push({ p: [[x,y,z],[x,y+1,z],[x+1,y+1,z],[x+1,y,z]], d: d(x+.5,y+.5,z), s: b });
      if (!occ(x, y, z+1)) fs.push({ p: [[x+1,y,z+1],[x+1,y+1,z+1],[x,y+1,z+1],[x,y,z+1]], d: d(x+.5,y+.5,z+1), s: b });
      if (dy > 0 && !occ(x, y+1, z)) fs.push({ p: [[x,y+1,z+1],[x+1,y+1,z+1],[x+1,y+1,z],[x,y+1,z]], d: d(x+.5,y+1,z+.5), s: b });
    }
    fs.sort((a, b) => b.d - a.d);
    const proj = fs.map(f => ({ pts: f.p.map(([x,y,z]) => [x*tw+z*dx, y*th+z*dy]), s: f.s }));
    if (!proj.length) return '<svg viewBox="0 0 1 1" xmlns="http://www.w3.org/2000/svg"></svg>';
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for (const f of proj) for (const [x,y] of f.pts) { if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y }
    return `<svg viewBox="${x0-pad} ${y0-pad} ${x1-x0+pad*2} ${y1-y0+pad*2}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%"><g>${
      proj.map(f => `<polygon points="${f.pts.map(p=>p[0]+','+p[1]).join(' ')}" stroke-linejoin="round" ${
        Object.entries(f.s).map(([k,v])=>v!=null?`${k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())}="${v}"`:'').filter(Boolean).join(' ')}/>`).join('')}</g></svg>`;
  }
}

const voxCache = new Map();
function buildVox(key, tile, angle, dist, buildFn) {
  if (voxCache.has(key)) return voxCache.get(key);
  const h = new HE({ tile, camera: { angle, distance: dist }, style: { fill: '#e2e8f0', stroke: '#cbd5e1', strokeWidth: 0.4 } });
  buildFn(h);
  const result = h.svg();
  voxCache.set(key, result);
  if (voxCache.size > 80) { const first = voxCache.keys().next().value; voxCache.delete(first); }
  return result;
}

// ═══ FIRE TEXT ═══
const FireText = memo(function FireText({ text, revealed, keywords }) {
  const words = useMemo(() => text.split(/\s+/), [text]);
  const kwSet = useMemo(() => new Set(keywords.map(k => k.toLowerCase())), [keywords]);
  const kwColors = ['#ff6b35', '#ff4500', '#dc2626', '#ea580c', '#f59e0b'];
  return (
    <p style={{ fontSize: 'clamp(16px, 4.2vw, 21px)', lineHeight: 2, fontFamily: "'Playfair Display', Georgia, serif", letterSpacing: '-0.01em', minHeight: 80 }}>
      {words.map((w, i) => {
        const clean = w.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const isKw = kwSet.has(clean);
        const vis = i < revealed;
        const cur = i === revealed - 1;
        const fresh = i >= revealed - 3 && vis;
        const c = isKw ? kwColors[i % kwColors.length] : null;
        return (
          <span key={i} style={{
            opacity: vis ? 1 : 0.06,
            color: !vis ? '#ddd' : isKw ? c : '#1a1a2e',
            fontWeight: isKw && vis ? 800 : cur ? 600 : 400,
            fontStyle: isKw && vis ? 'italic' : 'normal',
            textShadow: cur ? '0 0 25px rgba(255,107,53,0.35), 0 0 50px rgba(255,69,0,0.15)' : isKw && vis ? `0 0 16px ${c}55` : fresh ? '0 0 12px rgba(251,191,36,0.2)' : 'none',
            background: cur ? 'linear-gradient(180deg, transparent 55%, rgba(255,107,53,0.13) 55%)' : isKw && vis ? `linear-gradient(180deg, transparent 60%, ${c}15 60%)` : 'none',
            padding: cur || (isKw && vis) ? '0 2px' : 0,
            borderRadius: 2,
            transition: 'opacity 0.15s, color 0.15s, font-weight 0.1s',
          }}>{w} </span>
        );
      })}
    </p>
  );
});

// ═══ SCROLL SECTION ═══
function ScrollSection({ children, height = '300vh' }) {
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef(null);
  const lastP = useRef(-1);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const h = el.offsetHeight - window.innerHeight;
      const p = Math.max(0, Math.min(1, -rect.top / Math.max(1, h)));
      const quantized = Math.round(p * 500) / 500;
      if (quantized !== lastP.current) { lastP.current = quantized; setProgress(quantized); }
      rafRef.current = null;
    };
    const onScroll = () => { if (!rafRef.current) rafRef.current = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => { window.removeEventListener('scroll', onScroll); if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);
  return (
    <div ref={ref} style={{ height, position: 'relative' }}>
      <div style={{ position: 'sticky', top: 0, height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', willChange: 'transform', transform: 'translateZ(0)' }}>
        {typeof children === 'function' ? children(progress) : children}
      </div>
    </div>
  );
}

const VoxDisplay = memo(function VoxDisplay({ cacheKey, tile, angle, dist, buildFn }) {
  const html = useMemo(() => buildVox(cacheKey, tile, angle, dist, buildFn), [cacheKey]);
  return <div style={{ width: '100%', maxWidth: 440, margin: '0 auto', willChange: 'transform', transform: 'translateZ(0)' }} dangerouslySetInnerHTML={{ __html: html }} />;
});

function SectionHead({ num, label, title }) {
  return (
    <div style={{ marginBottom: 10, padding: '0 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <span style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 38, fontWeight: 300, color: '#f0f0f0', lineHeight: 1 }}>{num}</span>
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.25em', color: '#ff6b35', fontWeight: 700 }}>{label}</span>
      </div>
      <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 'clamp(22px, 5.5vw, 32px)', fontWeight: 600, lineHeight: 1.15, color: '#111' }}>{title}</h2>
    </div>
  );
}

const PhaseBar = memo(function PhaseBar({ labels, active, sub = 0 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(12px, 4vw, 28px)', padding: '14px 20px 6px' }}>
      {labels.map((label, i) => {
        const done = i < active; const current = i === active; const future = i > active;
        const fillPct = done ? 1 : current ? Math.min(1, sub * 1.15) : 0;
        const chars = label.split('');
        return (
          <div key={i} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 0 }}>
            {chars.map((c, ci) => {
              const charThreshold = ci / chars.length;
              const charFill = Math.max(0, Math.min(1, (fillPct - charThreshold) * chars.length));
              const lit = charFill > 0.01; const full = charFill >= 0.99; const mid = lit && !full;
              const yOff = lit ? -charFill * 2 : 1;
              const opacity = future ? 0.18 : done ? 0.55 : lit ? 0.4 + charFill * 0.6 : 0.15;
              const scale = mid ? 1 + charFill * 0.12 : 1;
              const color = done ? '#999' : lit ? '#111' : '#ccc';
              return (
                <span key={ci} style={{
                  display: 'inline-block', fontSize: current ? 11 : 10, fontWeight: current && lit ? 700 : done ? 500 : 400,
                  fontFamily: "'Playfair Display', Georgia, serif", textTransform: 'uppercase', color, opacity,
                  transform: `translateY(${yOff}px) scale(${scale})`, letterSpacing: mid ? 1.5 - charFill * 1.2 : 0.3,
                  transition: 'opacity 0.12s, color 0.12s', willChange: 'transform',
                }}>{c}</span>
              );
            })}
            {(done || current) && (
              <div style={{ position: 'absolute', bottom: -4, left: 0, width: `${fillPct * 100}%`, height: 1.5, background: done ? '#d1d5db' : '#111', borderRadius: 1, transition: 'width 0.1s ease-out' }} />
            )}
          </div>
        );
      })}
    </div>
  );
});

// ═══════════════════════════════════════════════════════════════
// VISUAL LANGUAGE:
//   Red (#ef4444)    = Econia / old / deprecated / dead
//   Green (#10b981)  = AIP-120 / Decibel / new / improved
//   Gold (#fbbf24)   = Orders / value / active trades
//   Gray (#94a3b8)   = Infrastructure / blockchain base
//   Blue (#3b82f6)   = Async queue / pending work
//   Purple (#8b5cf6) = Callbacks / clearinghouse hooks
//   Cyan (#06b6d4)   = BigOrderedMap / framework stdlib
//   Orange (#f97316) = Gas / cost / performance metric
//
// METAPHOR:
//   Tall tree = AVL queue (Econia) — rigid, capacity-limited
//   Flat wide shelf = BigOrderedMap (AIP-120) — expandable
//   Small cubes traveling = orders in transit
//   Stacked columns = order book levels (price priority)
//   Rotating gears = matching engine processing
//   Platform base = the Aptos blockchain
// ═══════════════════════════════════════════════════════════════

const BASE = (w = 14) => ({ pos: [-1, 11, -1], size: [w, 1, 6], style: { default: { fill: '#f1f5f9', stroke: '#e2e8f0', strokeWidth: 0.3 }, top: { fill: '#f8fafc', stroke: '#f1f5f9' } } });

// Styles
const RED =   { default: { fill: '#fca5a5', stroke: '#ef4444', strokeWidth: 0.5 }, top: { fill: '#fee2e2' } };
const DRED =  { default: { fill: '#ef4444', stroke: '#dc2626', strokeWidth: 0.5 }, top: { fill: '#fca5a5' } };
const GREEN = { default: { fill: '#6ee7b7', stroke: '#059669', strokeWidth: 0.4 }, top: { fill: '#a7f3d0' } };
const DGREEN ={ default: { fill: '#34d399', stroke: '#059669', strokeWidth: 0.5 }, top: { fill: '#6ee7b7' } };
const GOLD =  { default: { fill: '#fbbf24', stroke: '#d97706', strokeWidth: 0.5 }, top: { fill: '#fde68a' } };
const GRAY =  { default: { fill: '#94a3b8', stroke: '#64748b', strokeWidth: 0.4 }, top: { fill: '#cbd5e1' } };
const BLUE =  { default: { fill: '#93c5fd', stroke: '#3b82f6', strokeWidth: 0.4 }, top: { fill: '#bfdbfe' } };
const DBLUE = { default: { fill: '#3b82f6', stroke: '#2563eb', strokeWidth: 0.5 }, top: { fill: '#60a5fa' } };
const PURPLE ={ default: { fill: '#c4b5fd', stroke: '#7c3aed', strokeWidth: 0.4 }, top: { fill: '#ddd6fe' } };
const ORANGE ={ default: { fill: '#fdba74', stroke: '#ea580c', strokeWidth: 0.5 }, top: { fill: '#fed7aa' } };
const CYAN =  { default: { fill: '#67e8f9', stroke: '#0891b2', strokeWidth: 0.4 }, top: { fill: '#a5f3fc' } };
const LGRAY = { default: { fill: '#e2e8f0', stroke: '#cbd5e1', strokeWidth: 0.3 }, top: { fill: '#f1f5f9' } };

// ═══ S1: AVL TREE → B+ TREE ═══
// Phase 0: Branching AVL tree growing from trunk, with sphere nodes and connecting branches
// Phase 1: Tree dissolves into wide layered B+ shelves with gold data cubes populating them
// Phase 2: Both side by side — cramped capped tree vs expansive growing shelves
function buildS1(phase, qSub) {
  return (h) => {
    const b = BASE(16); h.box(b.pos, b.size, b.style);
    const s = Math.min(1, qSub * 1.8);
    if (phase === 0) {
      // AVL TREE — real branching tree structure
      const grow = Math.min(1, s * 1.3);
      // Trunk — tapered column
      h.cylinder(7, 2, Math.round(11 - 8 * grow), 11, 1, RED);
      // Root node (sphere)
      if (grow > 0.15) h.sphere(7, Math.round(11 - 8 * grow), 2, 1, DRED);
      // Level 1 branches
      if (grow > 0.3) {
        h.line(7, Math.round(5), 2, 4, 3, 2, RED);
        h.line(7, Math.round(5), 2, 10, 3, 2, RED);
        h.sphere(4, 3, 2, 1, RED); h.sphere(10, 3, 2, 1, RED);
      }
      // Level 2 leaves
      if (grow > 0.5) {
        h.line(4, 3, 2, 2, 2, 1, RED); h.line(4, 3, 2, 5, 2, 3, RED);
        h.line(10, 3, 2, 9, 2, 1, RED); h.line(10, 3, 2, 12, 2, 3, RED);
        h.sphere(2, 2, 1, 1, RED); h.sphere(5, 2, 3, 1, RED);
        h.sphere(9, 2, 1, 1, RED); h.sphere(12, 2, 3, 1, RED);
      }
      // Capacity ceiling — red barrier with X marks
      if (grow > 0.8) {
        h.box([0, 0, 0], [14, 1, 4], DRED);
        // X marks (two diagonal crosses)
        h.v(3, 0, 1, GOLD); h.v(5, 0, 3, GOLD);
        h.v(9, 0, 1, GOLD); h.v(11, 0, 3, GOLD);
      }
    } else if (phase === 1) {
      // B+ TREE — wide flat shelves with hierarchical routing
      const grow = Math.min(1, s * 1.2);
      // Root shelf (narrow, top)
      if (grow > 0) h.box([5, 2, 1], [Math.round(4 * grow), 1, 2], DGREEN);
      // Mid-level routing nodes
      if (grow > 0.25) {
        h.box([2, 5, 0], [Math.round(5 * grow), 1, 4], GREEN);
        h.box([9, 5, 0], [Math.round(5 * grow), 1, 4], GREEN);
        // Connecting pillars
        h.line(6, 3, 2, 4, 5, 2, LGRAY);
        h.line(6, 3, 2, 11, 5, 2, LGRAY);
      }
      // Leaf shelves (widest, bottom) — where data lives
      if (grow > 0.4) {
        h.box([0, 8, 0], [14, 1, 4], GREEN);
        // Gold order cubes populating leaves
        const cubes = Math.min(10, Math.round((grow - 0.4) * 16));
        for (let i = 0; i < cubes; i++) {
          const cx = 1 + (i * 13 / 10) | 0;
          h.v(cx, 7, 1 + (i % 3), GOLD);
        }
      }
      // "∞" capacity — no ceiling, open sky
    } else {
      // SIDE BY SIDE
      const grow = Math.min(1, s * 1.2);
      // Left: cramped AVL tree with red cap
      h.cylinder(3, 2, 4, 11, 1, RED);
      h.sphere(3, 4, 2, 1, RED);
      h.sphere(1, 2, 1, 1, RED); h.sphere(5, 2, 3, 1, RED);
      h.line(3, 4, 2, 1, 2, 1, RED); h.line(3, 4, 2, 5, 2, 3, RED);
      h.box([0, 1, 0], [6, 1, 4], DRED); // ceiling

      // Right: expanding B+ shelves with flowing orders
      const shelfW = Math.round(3 + 5 * grow);
      h.box([8, 4, 0], [shelfW, 1, 4], GREEN);
      h.box([8, 7, 0], [shelfW, 1, 4], GREEN);
      h.box([8, 10, 0], [shelfW, 1, 4], GREEN);
      // Orders filling in
      const orderN = Math.min(8, Math.round(grow * 10));
      for (let i = 0; i < orderN; i++) {
        h.v(9 + (i % (shelfW - 1)), 6 + Math.floor(i / (shelfW - 1)) * 3, 1 + (i % 3), GOLD);
      }
    }
  };
}

// ═══ S2: SYNC vs ASYNC MATCHING ═══
// Phase 0: Monolithic block trying to swallow everything at once
// Phase 1: Assembly line — orders enter queue belt, feed into processing cube
// Phase 2: Crank spins, orders transform from gold → green as they settle
function buildS2(phase, qSub) {
  return (h) => {
    const b = BASE(18); h.box(b.pos, b.size, b.style);
    const s = Math.min(1, qSub * 1.5);
    if (phase === 0) {
      // SYNC: one massive block that everything gets crammed into
      const grow = Math.min(1, s * 1.5);
      const ht = Math.max(1, Math.round(9 * grow));
      // The monolith — tall red block
      h.box([5, 11 - ht, 1], [6, ht, 3], RED);
      // Layers inside showing everything jammed together
      if (ht > 3) { h.box([6, 11 - ht + 1, 2], [4, 1, 1], GOLD); } // order
      if (ht > 5) { h.box([6, 11 - ht + 3, 2], [4, 1, 1], PURPLE); } // margin check
      if (ht > 7) { h.box([6, 11 - ht + 5, 2], [4, 1, 1], ORANGE); } // funding
      if (ht > 8) { h.box([6, 11 - ht + 7, 2], [4, 1, 1], BLUE); }  // position
      // Stress cracks
      if (grow > 0.85) {
        h.v(5, 11 - ht + 2, 1, DRED); h.v(10, 11 - ht + 4, 3, DRED);
      }
    } else if (phase === 1) {
      // ASYNC: conveyor belt queue → processing engine
      // Conveyor belt (blue track)
      h.box([0, 8, 1], [12, 1, 2], BLUE);
      h.box([0, 9, 1], [12, 1, 2], LGRAY); // belt surface

      // Orders entering the queue
      const orderN = Math.min(6, Math.round(s * 8));
      for (let i = 0; i < orderN; i++) {
        const entering = i === orderN - 1;
        const ox = 1 + i * 2;
        const oy = entering ? 7 : 8;
        h.box([ox, oy, 1], [1, 1, 2], entering ? GOLD : { default: { fill: '#fde68a', stroke: '#fbbf24', strokeWidth: 0.4 }, top: { fill: '#fde68a' } });
      }

      // Processing engine — gear-like structure (right side)
      if (s > 0.35) {
        // Main body
        h.box([13, 5, 0], [4, 5, 4], DGREEN);
        // Gear teeth around edges
        h.v(13, 6, 0, GREEN); h.v(13, 8, 0, GREEN);
        h.v(16, 6, 0, GREEN); h.v(16, 8, 0, GREEN);
        h.v(13, 6, 3, GREEN); h.v(16, 6, 3, GREEN);
        // Funnel input
        h.box([12, 7, 1], [1, 2, 2], CYAN);
      }
    } else {
      // PROCESSING: queue draining, orders transforming
      // Belt (fading)
      h.box([0, 8, 1], [12, 1, 2], { default: { fill: '#93c5fd50', stroke: '#3b82f640', strokeWidth: 0.3 }, top: { fill: '#bfdbfe40' } });
      h.box([0, 9, 1], [12, 1, 2], LGRAY);
      // Remaining orders draining
      const remaining = Math.max(0, 6 - Math.round(s * 6));
      for (let i = 0; i < remaining; i++) { h.v(1 + i * 2, 8, 2, GOLD); }

      // Engine spinning (alternating gear teeth)
      h.box([13, 5, 0], [4, 5, 4], DGREEN);
      const tick = Math.round(s * 4) % 2;
      if (tick === 0) { h.v(13, 6, 0, GREEN); h.v(16, 8, 3, GREEN); }
      else { h.v(13, 8, 0, GREEN); h.v(16, 6, 3, GREEN); }

      // Settled output — green cubes emerging above engine
      const settled = Math.min(6, Math.round(s * 7));
      for (let i = 0; i < settled; i++) {
        h.v(14 + (i % 2), 4 - Math.floor(i / 2), 1 + (i % 3), DGREEN);
      }
    }
  };
}

// ═══ S3: THE ABSORPTION ═══
// Phase 0: Two buildings with a bridge (callbacks) between them
// Phase 1: Bridge dissolves, red building slides into green
// Phase 2: Green building grows internal rooms (modules)
// Phase 3: Final unified structure with glowing grid inside
function buildS3(phase, qSub) {
  return (h) => {
    const b = BASE(18); h.box(b.pos, b.size, b.style);
    const s = Math.min(1, qSub * 1.5);
    if (phase === 0) {
      // Two separate buildings
      // Orderbook building (red, left) — with roof peak
      h.box([0, 4, 0], [5, 7, 4], RED);
      h.box([1, 3, 1], [3, 1, 2], DRED); // peaked roof
      // Decibel building (green, right) — taller
      h.box([11, 3, 0], [6, 8, 4], GREEN);
      h.box([12, 2, 1], [4, 1, 2], DGREEN); // peaked roof
      // Bridge between them (purple, with supports)
      if (s > 0.25) {
        const bridgeLen = Math.min(5, Math.round(s * 7));
        h.box([5, 7, 1], [bridgeLen, 1, 2], PURPLE);
        // Callback labels — small cubes traveling across bridge
        if (s > 0.5) {
          const flyPos = Math.round(5 + ((s - 0.5) / 0.5) * bridgeLen);
          if (flyPos < 11) h.v(flyPos, 6, 2, GOLD);
        }
      }
    } else if (phase === 1) {
      // ABSORPTION — red shrinks, green engulfs
      const redW = Math.max(0, Math.round(5 * (1 - s)));
      const greenX = Math.max(2, Math.round(11 - 8 * s));
      const greenW = Math.min(15, Math.round(6 + 8 * s));
      // Growing green building
      h.box([greenX, 3, 0], [greenW, 8, 4], GREEN);
      h.box([greenX + 1, 2, 1], [greenW - 2, 1, 2], DGREEN);
      // Shrinking red building inside
      if (redW > 0) {
        h.box([greenX + 1, 5, 1], [redW, 4, 2], RED);
      }
    } else if (phase === 2) {
      // RE-MODULARIZED — rooms appearing inside
      h.box([1, 2, 0], [15, 9, 4], GREEN);
      h.box([2, 1, 1], [13, 1, 2], DGREEN);
      // Internal module rooms appearing
      const moduleColors = [DGREEN, CYAN, PURPLE, ORANGE, GOLD, BLUE];
      const roomCount = Math.min(6, Math.round(s * 8));
      for (let i = 0; i < roomCount; i++) {
        const col = i % 3; const row = Math.floor(i / 3);
        const rx = 2 + col * 4 + col;
        const ry = 4 + row * 4;
        h.box([rx, ry, 1], [3, 3, 2], moduleColors[i]);
        // Door opening
        h.cut([rx + 1, ry + 1, 1], [1, 1, 1]);
      }
    } else {
      // MAINNET — unified glowing structure
      h.box([1, 2, 0], [15, 9, 5], DGREEN);
      // Glowing internal grid — 78 modules as small lit cells
      const cellCount = Math.min(18, Math.round(s * 22));
      for (let i = 0; i < cellCount; i++) {
        const col = i % 6; const row = Math.floor(i / 6);
        const cx = 2 + col * 2;
        const cy = 3 + row * 2;
        const cz = 1 + ((i + row) % 3);
        h.v(cx, cy, cz, GOLD);
      }
      // Antenna/beacon on top
      if (s > 0.5) {
        h.cylinder(8, 2, 0, 2, 0, DGREEN);
        h.v(8, 0, 2, GOLD); // beacon light
      }
    }
  };
}

// ═══ S4: NEW PRIMITIVES ═══
// Phase 0: BULK ORDERS — two-sided quote wall (bid/ask columns like an order book)
// Phase 1: TWAP — clock face with slices appearing around it
// Phase 2: DEAD MAN'S SWITCH — beating heart that flatlines, orders dissolve
// Phase 3: PRE-CANCEL — shield blocks incoming order
function buildS4(phase, qSub) {
  return (h) => {
    const b = BASE(18); h.box(b.pos, b.size, b.style);
    const s = Math.min(1, qSub * 1.5);
    if (phase === 0) {
      // ORDER BOOK — bid/ask columns mirrored around a spread
      const levels = Math.min(7, Math.round(s * 9));
      const bidHeights = [7, 6, 5, 4, 3, 2, 1];
      const askHeights = [6, 5, 4, 3, 3, 2, 1];
      // Bids (gold, left side, descending from center)
      for (let i = 0; i < levels; i++) {
        const bh = bidHeights[i];
        h.box([7 - i, 11 - bh, 0], [1, bh, 2], GOLD);
        h.box([7 - i, 11 - bh, 2], [1, bh, 1], { default: { fill: '#fde68a', stroke: '#d97706', strokeWidth: 0.3 } });
      }
      // Asks (green, right side, descending from center)
      for (let i = 0; i < levels; i++) {
        const ah = askHeights[i];
        h.box([9 + i, 11 - ah, 0], [1, ah, 2], DGREEN);
        h.box([9 + i, 11 - ah, 2], [1, ah, 1], { default: { fill: '#a7f3d0', stroke: '#059669', strokeWidth: 0.3 } });
      }
      // Spread marker (thin line at center)
      h.box([8, 5, 0], [1, 6, 3], LGRAY);
    } else if (phase === 1) {
      // TWAP — clock-like ring with slices
      const cx = 8, cy = 6, r = 4;
      // Clock face ring
      for (let a = 0; a < 12; a++) {
        const angle = (a / 12) * Math.PI * 2;
        const px = Math.round(cx + Math.cos(angle) * r);
        const pz = Math.round(2 + Math.sin(angle) * r * 0.5);
        h.v(px, cy, pz, LGRAY);
      }
      // TWAP slices appearing around the clock
      const slices = Math.min(6, Math.round(s * 8));
      for (let i = 0; i < slices; i++) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const px = Math.round(cx + Math.cos(angle) * (r - 1));
        const pz = Math.round(2 + Math.sin(angle) * (r - 1) * 0.5);
        const active = i === slices - 1;
        h.box([px, cy - 1, pz], [1, 2, 1], active ? DBLUE : BLUE);
      }
      // Center timestamp marker
      h.sphere(cx, cy, 2, 1, GOLD);
    } else if (phase === 2) {
      // DEAD MAN'S SWITCH — heart shape that beats then flatlines
      const alive = s < 0.65;
      const beat = alive ? Math.sin(s * 25) * 0.3 + 1 : 0;
      // Heart shape (two overlapping spheres + point)
      const cx = 8, cy = 5, cz = 2;
      const r = alive ? Math.round(1 + beat) : 1;
      const heartStyle = alive ? DGREEN : DRED;
      h.sphere(cx - 1, cy, cz, r, heartStyle);
      h.sphere(cx + 1, cy, cz, r, heartStyle);
      h.v(cx, cy + 2, cz, heartStyle); // bottom point
      if (alive && r > 1) { h.v(cx, cy - 1, cz, heartStyle); } // top

      // Order book below
      h.box([3, 8, 0], [11, 3, 4], GREEN);
      // Orders dissolving if dead
      if (!alive) {
        const dissolve = Math.min(1, (s - 0.65) / 0.35);
        const keepRows = Math.max(0, 3 - Math.round(dissolve * 3));
        if (keepRows < 3) h.cut([3, 8, 0], [11, 3 - keepRows, 4]);
        // Particles floating away
        if (dissolve > 0.3) {
          for (let i = 0; i < Math.round(dissolve * 5); i++) {
            h.v(4 + i * 2, Math.round(7 - dissolve * 3 - i * 0.5), 1 + (i % 3), { default: { fill: '#fca5a580', stroke: '#ef444440', strokeWidth: 0.3 } });
          }
        }
      }
    } else {
      // PRE-CANCELLATION — shield blocks incoming order
      // Order book (right)
      h.box([12, 4, 0], [5, 7, 4], GREEN);
      // Shield (red/orange barrier in front of book)
      h.box([10, 4, 1], [2, 5, 2], DRED);
      h.v(10, 3, 1, DRED); h.v(11, 3, 2, DRED); // shield top points

      // Incoming order (gold, approaching from left)
      const orderX = Math.round(s * 9);
      if (orderX < 9) {
        h.box([orderX, 7, 1], [2, 2, 2], GOLD);
      } else {
        // Order impact — particles scattering
        for (let i = 0; i < 4; i++) {
          const scatter = (s - 0.9) * 20;
          h.v(9 - Math.round(scatter) - i, 6 + (i % 3), 1 + (i % 2), { default: { fill: '#fbbf2460', stroke: '#d9770640', strokeWidth: 0.3 } });
        }
      }
      // "CANCEL" signal already at shield (arrived first)
      h.v(11, 5, 1, ORANGE); h.v(10, 5, 2, ORANGE);
    }
  };
}

// ═══ S5: GAS SCALE ═══
// Phase 0: City skyline where Decibel tower dwarfs everything
// Phase 1: Decibel tower explodes into colored stacked layers
// Phase 2: Current tower vs 10x future tower growing menacingly
function buildS5(phase, qSub) {
  return (h) => {
    const b = BASE(20); h.box(b.pos, b.size, b.style);
    const s = Math.min(1, qSub * 1.5);
    if (phase === 0) {
      // SKYLINE — Decibel dwarfs everything
      const heights = [9, 3, 2, 2, 1, 1, 1, 1, 1, 1];
      const widths =  [2, 1, 1, 1, 1, 1, 1, 1, 1, 2];
      for (let i = 0; i < 10; i++) {
        const appear = Math.max(0, Math.min(1, (s - i * 0.04) / 0.4));
        const ht = Math.max(0, Math.round(heights[i] * appear));
        if (ht > 0) {
          const isDecibel = i === 0;
          h.box([i * 2, 11 - ht, 0], [widths[i], ht, 2 + (isDecibel ? 1 : 0)], isDecibel ? DGREEN : LGRAY);
          // Windows on Decibel tower
          if (isDecibel && ht > 4) {
            for (let w = 0; w < ht - 1; w += 2) {
              h.v(i * 2, 11 - ht + w + 1, 3, GOLD);
            }
          }
        }
      }
      // Antenna on Decibel tower
      if (s > 0.9) h.v(1, 1, 1, GOLD);
    } else if (phase === 1) {
      // BREAKDOWN — stacked layers showing composition
      const layers = [
        { h: 7, style: ORANGE, label: 'oracle' },
        { h: 2, style: GOLD, label: 'trading' },
        { h: 1, style: BLUE, label: 'cranks' },
      ];
      let cy = 11;
      for (let i = 0; i < layers.length; i++) {
        const appear = Math.max(0, Math.min(1, (s - i * 0.15) / 0.45));
        const lh = Math.max(0, Math.round(layers[i].h * appear));
        if (lh > 0) {
          cy -= lh;
          h.box([3, cy, 0], [10, lh, 4], layers[i].style);
        }
      }
      // Percentage labels as small cubes
      if (s > 0.5) {
        h.box([14, 4, 1], [2, 1, 1], ORANGE);  // 74%
        h.box([14, 7, 1], [2, 1, 1], GOLD);     // 22%
        h.box([14, 9, 1], [1, 1, 1], BLUE);     // 3%
      }
    } else {
      // AIP-141 PROJECTION — current vs future
      // Current (green, modest)
      h.box([2, 8, 0], [4, 3, 3], DGREEN);
      // Decorative cap
      h.box([3, 7, 1], [2, 1, 1], GREEN);

      // Future (orange, growing menacingly tall)
      const futureH = Math.max(0, Math.round(10 * s));
      if (futureH > 0) {
        h.box([10, 11 - futureH, 0], [4, futureH, 3], ORANGE);
        // Flame-like top
        if (futureH > 5) {
          h.v(11, 11 - futureH - 1, 1, DRED);
          h.v(12, 11 - futureH - 1, 1, DRED);
        }
      }
      // "10×" marker (arrow between)
      if (s > 0.4) {
        h.line(6, 8, 2, 10, 8, 2, LGRAY);
        h.v(9, 7, 2, GOLD); h.v(9, 9, 2, GOLD); // arrow head
      }
    }
  };
}

// ═══ S6: SECURITY ═══
// Phase 0: Grid of 91 green resolved tiles with 3 orange HIGH ones standing out
// Phase 1: Our 12 findings as severity-colored pillars (red tallest, gold shortest)
// Phase 2: RESOLVED stamp cracking apart to reveal red bug inside + bytecode proof block
function buildS6(phase, qSub) {
  return (h) => {
    const b = BASE(18); h.box(b.pos, b.size, b.style);
    const s = Math.min(1, qSub * 1.5);
    if (phase === 0) {
      // 91 FINDINGS — green tiles in a wall pattern
      const count = Math.min(18, Math.round(s * 22));
      for (let i = 0; i < count; i++) {
        const col = i % 6; const row = Math.floor(i / 6);
        const isHigh = i >= 15; // last 3 are HIGH severity
        h.box([col * 2 + 1, 3 + row * 2, 1], [1, 1, 2], isHigh ? ORANGE : DGREEN);
      }
      // "✓ ALL RESOLVED" — green checkmark block
      if (s > 0.7) {
        h.box([14, 3, 1], [3, 2, 2], DGREEN);
        h.v(14, 2, 2, GREEN); // check mark top
      }
    } else if (phase === 1) {
      // OUR 12 FINDINGS — severity pillars
      const findings = [
        { h: 8, s: DRED }, { h: 8, s: DRED },           // 2 critical (tallest)
        { h: 6, s: ORANGE }, { h: 6, s: ORANGE }, { h: 6, s: ORANGE }, // 3 high
        { h: 4, s: GOLD }, { h: 4, s: GOLD }, { h: 4, s: GOLD },     // 3 medium
        { h: 3, s: GOLD }, { h: 3, s: GOLD }, { h: 3, s: GOLD }, { h: 3, s: GOLD }, // 4 medium
      ];
      const count = Math.min(12, Math.round(s * 14));
      for (let i = 0; i < count; i++) {
        const col = i;
        const fh = findings[i].h;
        const appear = Math.max(0, Math.min(1, (s - i * 0.05) / 0.3));
        const ht = Math.round(fh * appear);
        if (ht > 0) {
          h.box([1 + col * 1.3 | 0, 11 - ht, 1], [1, ht, 2], findings[i].s);
        }
      }
    } else {
      // ADL REGRESSION — stamp cracking
      // Green "RESOLVED" stamp
      h.box([1, 4, 0], [6, 5, 4], DGREEN);
      // Crack forming
      if (s > 0.3) {
        const crackDepth = Math.round((s - 0.3) * 5);
        h.cut([2, 5, 1], [4, Math.min(3, crackDepth), 2]);
      }
      // Red bug revealed inside crack
      if (s > 0.5) {
        h.box([3, 6, 1], [2, 2, 2], DRED);
        h.v(3, 5, 2, DRED); // bug antenna
      }
      // Bytecode proof (cyan block, right side)
      if (s > 0.65) {
        h.box([9, 3, 0], [7, 7, 4], CYAN);
        // "v11" text cubes inside
        h.v(10, 4, 2, DBLUE);
        h.v(11, 4, 2, DBLUE);
        h.v(12, 4, 2, DBLUE);
        // Binary data rows
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 5; col++) {
            if ((row + col) % 2 === 0) {
              h.v(10 + col, 6 + row, 2, { default: { fill: '#a5f3fc80', stroke: '#06b6d440', strokeWidth: 0.3 } });
            }
          }
        }
      }
    }
  };
}

// ═══ COPY ═══
const T1 = [
  "Econia built the first on-chain CLOB for Aptos using a custom AVL queue — a self-balancing binary tree with doubly-linked lists at each price level. The implementation was 11,295 bytes of hand-rolled code, storing tree nodes as bit-packed 128-bit integers. Elegant engineering, but with a hard ceiling: 16,383 orders per side. When the tree reached maximum height, it evicted the lowest-priority order to make room.",
  "AIP-120 replaced this entirely with BigOrderedMap — a B+ tree from the Aptos standard library. Zero custom code. The framework team maintains and optimizes it. Leaf nodes hold OrderedMap instances, inner nodes route by composite keys: PriceAscTime for asks, PriceDescTime for bids. No capacity limit. No eviction. Under Block-STM, modifications to keys in different leaf nodes execute in parallel — orders at different price levels don't conflict.",
  "The result: Econia's core orderbook was 30,858 bytes across two modules (market + avl_queue). AIP-120's equivalent is 13,144 bytes across three modules (order_book + single_order_book + price_time_index) — 33% smaller, because BigOrderedMap handles the heavy lifting. And it adds bulk orders, conditional orders, and a dead man's switch that Econia never had. Less code, more features, no ceiling."
];
const K1 = ['avl','queue','bigorderedmap','econia','aip-120','bit-packed','evicted','16,383','framework','b+','parallel','block-stm','ceiling','capacity','conditional','bulk'];

const T2 = [
  "Econia matched orders synchronously — the moment you submitted a taker order, matching happened atomically in the same transaction. Simple, but dangerous for perpetuals: margin checks, funding rate updates, and position calculations are expensive. A single transaction doing all of this could hit Aptos's gas limit, especially during liquidation cascades when the matching engine needs to process dozens of positions.",
  "AIP-120 introduced asynchronous matching with a pending request queue backed by BigOrderedMap. When you place a taker order, it enters the queue with a key of (time, priority, tie_breaker). Priority 0 for liquidations, priority 2 for taker orders. A permissionless crank function — process_perp_market_pending_requests — pops entries from the front and processes them up to a max_match_limit per call. Multiple crank calls can process the full queue.",
  "The crank calls settle_trade — one of nine callbacks registered by Decibel's clearinghouse. If the clearinghouse returns STOP_MATCHING (margin exhausted, position invalid), the matching loop halts immediately. Orders always execute at the maker's price, giving takers price improvement. Self-trade prevention cancels the maker, not the taker. The entire system is permissionless — anyone can call the crank, which means anyone controls when matching happens."
];
const K2 = ['synchronous','asynchronous','queue','crank','permissionless','margin','liquidation','callbacks','clearinghouse','stop_matching','maker','taker','priority','settle_trade','atomic'];

const T3 = [
  "On testnet, Decibel imported the AIP-120 orderbook as an external dependency at a separate contract address (0x1b3fa27b). Eighteen of Decibel's modules contained hard-coded bytecode references to this address. The architecture was clean: Econia-style separation where the orderbook handled matching and Decibel handled perps via eight callback functions — settle_trade, validate_order, place_maker, cleanup, and four more.",
  "In January 2026, Decibel absorbed the orderbook into its own contract. The testnet v2 deployment at 0xd0b2dd had 57 modules with zero external references. The orderbook code was inlined — async_matching_engine grew 4KB, perp_engine grew 2.7KB, perp_positions grew 4.3KB. This eliminated cross-contract call overhead and gave Decibel full upgrade control over the matching logic.",
  "By February's testnet v3, the orderbook was re-modularized — broken back out into named modules (order_book, single_order_book, price_time_index, etc.) under Decibel's own package address. This gave clean internal boundaries while keeping everything in one deployment unit. The callback architecture survived — nine callbacks still connect the generic orderbook to Decibel's perp clearinghouse.",
  "Mainnet launched February 25, 2026 with 78 modules totaling 362,728 bytes. Fully self-contained. Zero references to any external contract. The AIP-120 orderbook is published as the aptos_market sub-package. The perp engine, vault system, liquidation, and 62 other modules live in the private aptos-labs/etna repository. Eleven upgrades later, the core orderbook modules remain byte-for-byte stable."
];
const K3 = ['absorbed','external','inlined','callback','clearinghouse','re-modularized','mainnet','78','362,728','self-contained','aptos_market','etna','private','stable','byte-for-byte'];

const T4 = [
  "Bulk orders let market makers post bids and asks at multiple price levels in a single atomic operation. Four vectors — bid_prices, bid_sizes, ask_prices, ask_sizes — define the entire two-sided quote. The orderbook processes them as one unit: validation, placement, and margin checks happen once, not per-level. Econia had no equivalent — market makers had to submit individual orders, each a separate transaction.",
  "TWAP orders split a large order into time-sliced sub-orders. You specify start_time, frequency_seconds, and end_time. The async matching engine schedules sub-orders as pending requests at each interval. Each slice enters the queue as a regular taker order, matched at the best available price. This is native to the matching engine — not a wrapper or a separate contract. If a slice rounds to zero size, the TWAP continues with the next slice.",
  "The dead man's switch enforces market maker liveness. Traders call keep_alive(timeout_seconds) to maintain a session. If the timeout expires without renewal, all orders placed during that session are invalidated. Anyone can call cleanup_expired_orders to cancel up to 100 stale orders. This prevents ghost liquidity from crashed bots — but creates a griefing surface: a brief lapse in keep-alive lets anyone batch-cancel an MM's entire book.",
  "Pre-cancellation lets you cancel an order before it arrives on-chain. You submit a cancel by client_order_id. When the order eventually lands, the book checks the pre-cancellation tracker and rejects it immediately. This eliminates the 500ms race between order confirmation and cancel submission. Stored in a separate Table from the order book to avoid storage slot conflicts under Block-STM. Econia had none of these four features."
];
const K4 = ['bulk','twap','dead','switch','pre-cancellation','atomic','market','makers','keep_alive','cleanup','griefing','client_order_id','500ms','race','block-stm','native'];

const T5 = [
  "Decibel consumes 45.2% of all Aptos mainnet gas — the single largest consumer on the network. That's 333 million gas units per day, 6.1 million transactions per day, at a cost of 333 APT ($3,370) at the current gas_unit_price of 100 octas. Oracle price updates alone — Chainlink and internal, firing every second per market across 15 markets — account for 74.4% of Decibel's gas, or roughly a third of all gas on Aptos.",
  "The per-transaction efficiency is remarkable. A bulk order placement costs 26 gas. A single order costs 22-116 gas. Matching engine cranks cost 14 gas. Withdrawal processing costs 7 gas. The bottleneck isn't per-operation cost — it's volume. 3.4 million oracle transactions per day. 2 million trading transactions. 700K crank calls. The protocol runs a constant background hum of infrastructure transactions.",
  "AIP-141 proposes a 10x gas price increase — from 100 to 1,000 octas per gas unit. For Decibel, that means daily costs jump from $3,370 to $33,700. Annual cost: $12.3 million. Oracle updates alone would cost $9.2 million per year. This creates enormous economic pressure to batch oracle updates across markets, reduce update frequency, or move oracle logic to native code — exactly the kind of optimization AIP-120 was designed to enable."
];
const K5 = ['45.2%','333','6.1','million','oracle','74.4%','26','14','7','gas','aip-141','10x','$33,700','$12.3','batch','native','optimization','pressure'];

const T6 = [
  "OtterSec audited four components between October 2025 and February 2026: the AIP-120 orderbook (20 findings), the perps exchange (47 findings), liquidation and vaults (17 findings), and the predeposit system (7 findings). Grand total: 91 findings across 75+ pages of reports. Zero critical severity. Three high. Twenty-seven medium. All marked resolved. The code lives in two repos — aptos-labs/aptos-core for the orderbook framework, aptos-labs/etna for the exchange.",
  "Our independent research found 12 vulnerabilities not in OtterSec's reports — 2 critical, 3 high, 4 medium from the original analysis, plus 3 new medium findings in v11's isolated margin feature. The most impactful: permissionless crank functions that let anyone control when matching happens (critical), predictable vault closing orders with 2% slippage on the public book (critical), and the ADL unrealized PnL direction inversion (high).",
  "The ADL bug is the most revealing. OtterSec found it independently — OS-DLQ-ADV-00, 'Incorrect Loss Attribution in ADL,' rated HIGH. They marked it RESOLVED. But our v11 bytecode analysis on March 30 proves the backstop_liquidator_profit_tracker module is byte-for-byte identical to v10. The track_position_update call in liquidate_single_position still passes the user's is_long, not the backstop's. The fix was either incomplete or regressed. The vault's only automated safety valve against insolvency still operates in reverse."
];
const K6 = ['ottersec','91','zero','critical','12','permissionless','slippage','adl','direction','byte-for-byte','regression','resolved','insolvency','safety','reverse','backstop'];

// ═══ SECTIONS ═══
function S1() {
  return (
    <ScrollSection height="600vh">
      {(p) => {
        const phase = Math.min(2, Math.floor(p * 3));
        const rawSub = (p * 3) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.4) * T1[phase].split(/\s+/).length);
        return (
          <div style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
            <SectionHead num="01" label="Data Structure" title="AVL Queue vs BigOrderedMap" />
            <div style={{ padding: '0 20px' }}>
              <VoxDisplay cacheKey={`s1-${phase}-${qSub}`} tile={[18, 18]} angle={318} dist={16} buildFn={buildS1(phase, qSub)} />
            </div>
            <PhaseBar labels={['Econia AVL', 'AIP-120 B+Tree', 'Comparison']} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={T1[phase]} revealed={revealed} keywords={K1} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

function S2() {
  return (
    <ScrollSection height="600vh">
      {(p) => {
        const phase = Math.min(2, Math.floor(p * 3));
        const rawSub = (p * 3) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.4) * T2[phase].split(/\s+/).length);
        return (
          <div style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
            <SectionHead num="02" label="Matching" title="Sync vs Async Engine" />
            <div style={{ padding: '0 20px' }}>
              <VoxDisplay cacheKey={`s2-${phase}-${qSub}`} tile={[16, 16]} angle={320} dist={18} buildFn={buildS2(phase, qSub)} />
            </div>
            <PhaseBar labels={['Atomic Match', 'Queue + Crank', 'Processing']} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={T2[phase]} revealed={revealed} keywords={K2} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

function S3() {
  return (
    <ScrollSection height="800vh">
      {(p) => {
        const phase = Math.min(3, Math.floor(p * 4));
        const rawSub = (p * 4) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.3) * T3[phase].split(/\s+/).length);
        return (
          <div style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
            <SectionHead num="03" label="Evolution" title="The Absorption" />
            <div style={{ padding: '0 20px' }}>
              <VoxDisplay cacheKey={`s3-${phase}-${qSub}`} tile={[20, 20]} angle={315} dist={16} buildFn={buildS3(phase, qSub)} />
            </div>
            <PhaseBar labels={['External', 'Absorb', 'Modularize', 'Mainnet']} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={T3[phase]} revealed={revealed} keywords={K3} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

function S4() {
  return (
    <ScrollSection height="800vh">
      {(p) => {
        const phase = Math.min(3, Math.floor(p * 4));
        const rawSub = (p * 4) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.3) * T4[phase].split(/\s+/).length);
        return (
          <div style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
            <SectionHead num="04" label="Primitives" title="What Econia Never Had" />
            <div style={{ padding: '0 20px' }}>
              <VoxDisplay cacheKey={`s4-${phase}-${qSub}`} tile={[16, 16]} angle={322} dist={18} buildFn={buildS4(phase, qSub)} />
            </div>
            <PhaseBar labels={['Bulk Orders', 'TWAP', 'Dead Man Switch', 'Pre-Cancel']} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={T4[phase]} revealed={revealed} keywords={K4} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

function S5() {
  return (
    <ScrollSection height="600vh">
      {(p) => {
        const phase = Math.min(2, Math.floor(p * 3));
        const rawSub = (p * 3) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.3) * T5[phase].split(/\s+/).length);
        return (
          <div style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
            <SectionHead num="05" label="Scale" title="45% of Aptos Gas" />
            <div style={{ padding: '0 20px' }}>
              <VoxDisplay cacheKey={`s5-${phase}-${qSub}`} tile={[14, 14]} angle={320} dist={20} buildFn={buildS5(phase, qSub)} />
            </div>
            <PhaseBar labels={['Network Share', 'Gas Breakdown', 'AIP-141 Impact']} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={T5[phase]} revealed={revealed} keywords={K5} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

function S6() {
  return (
    <ScrollSection height="600vh">
      {(p) => {
        const phase = Math.min(2, Math.floor(p * 3));
        const rawSub = (p * 3) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.3) * T6[phase].split(/\s+/).length);
        return (
          <div style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
            <SectionHead num="06" label="Security" title="91 + 12 Findings" />
            <div style={{ padding: '0 20px' }}>
              <VoxDisplay cacheKey={`s6-${phase}-${qSub}`} tile={[20, 20]} angle={318} dist={16} buildFn={buildS6(phase, qSub)} />
            </div>
            <PhaseBar labels={['OtterSec 91', 'Our 12', 'ADL Regression']} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={T6[phase]} revealed={revealed} keywords={K6} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

// ═══ APP ═══
export default function App() {
  return (
    <div style={{ background: '#fff', color: '#111', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", WebkitOverflowScrolling: 'touch' }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,800;1,400&display=swap" rel="stylesheet" />

      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '60px 24px 40px', maxWidth: 600, margin: '0 auto' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 20 }}>
          <span style={{ background: 'linear-gradient(135deg, #ff6b35, #f59e0b)', color: '#fff', padding: '4px 12px', borderRadius: 4, fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.15em' }}>Research</span>
          <span style={{ fontSize: 11, color: '#9ca3af', fontWeight: 500 }}>Econia to AIP-120</span>
        </div>
        <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 'clamp(32px, 8.5vw, 52px)', fontWeight: 600, lineHeight: 1.1, letterSpacing: '-0.03em', marginBottom: 20 }}>
          How Aptos replaced Econia{' '}
          <span style={{ background: 'linear-gradient(135deg, #ff6b35, #f59e0b, #dc2626)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>with a framework-level trading engine</span>
        </h1>
        <p style={{ fontSize: 16, color: '#6b7280', lineHeight: 1.85, fontFamily: "'Playfair Display', Georgia, serif" }}>
          Six chapters tracing the evolution from Econia's AVL-queue CLOB to Decibel's AIP-120 async matching engine — from a custom data structure with a 16K order cap to a framework primitive with unlimited capacity. Covering the absorption timeline, four new trading primitives, gas analytics at 45% of network capacity, and 103 security findings across four audits plus independent research.
        </p>
        <div style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {['AVL vs BigOrderedMap', 'Sync vs Async', 'The Absorption', 'New Primitives', 'Gas Analytics', 'Security Audit'].map((s, i) => (
            <span key={i} style={{ fontSize: 10, padding: '3px 8px', borderRadius: 3, background: '#f8f8f8', color: '#666', fontWeight: 500 }}>{String(i+1).padStart(2,'0')} {s}</span>
          ))}
        </div>
        <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: '#d1d5db' }}>
          <span style={{ fontSize: 24, animation: 'bounce 2s ease infinite' }}>↓</span>
          <span style={{ fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase' }}>Scroll to begin</span>
        </div>
        <style>{`@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(8px)}}`}</style>
      </div>

      <S1 />
      <S2 />
      <S3 />
      <S4 />
      <S5 />
      <S6 />

      <div style={{ minHeight: '50vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 24px', maxWidth: 600, margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 'clamp(24px, 6vw, 36px)', fontWeight: 600, marginBottom: 16, lineHeight: 1.2 }}>
          Econia proved the concept.{' '}
          <span style={{ background: 'linear-gradient(135deg, #ff6b35, #f59e0b)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>AIP-120 made it infrastructure.</span>
        </h2>
        <p style={{ fontSize: 14, color: '#6b7280', lineHeight: 1.9, fontFamily: "'Playfair Display', Georgia, serif" }}>
          8 modules became 78. A custom AVL queue became a framework primitive. Synchronous matching became async with work budgets. 16,383 orders became unlimited. The orderbook is now part of Aptos itself — and Decibel is the first exchange built on it, consuming 45% of network gas across 6.1 million daily transactions.
        </p>
        <div style={{ marginTop: 24, fontSize: 12, color: '#9ca3af' }}>
          <span>Data from on-chain bytecode analysis, OtterSec audit reports, AIP-120 source code, and live mainnet telemetry.</span>
        </div>
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center', gap: 16, fontSize: 12 }}>
          <span style={{ color: '#ef4444' }}>Econia (archived)</span>
          <span style={{ color: '#10b981' }}>AIP-120 (framework)</span>
          <span style={{ color: '#06b6d4' }}>Decibel (mainnet)</span>
        </div>
      </div>
    </div>
  );
}
