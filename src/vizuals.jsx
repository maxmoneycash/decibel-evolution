import { memo, useMemo } from "react";
import { motion } from "motion/react";

const MONO = "SFMono-Regular, Menlo, Monaco, Consolas, monospace";
const T = (ms = 500) => ({ duration: ms / 1000, ease: "easeOut" });

// ═══ Shared primitives ═══

function Label({ children, color = '#6b7280', size = 10, weight = 600, style = {} }) {
  return <span style={{ fontFamily: MONO, fontSize: size, fontWeight: weight, color, letterSpacing: '0.04em', ...style }}>{children}</span>;
}

function DiagramBox({ children, height = 280 }) {
  return (
    <div style={{ position: 'relative', width: '100%', height, background: '#fafafa', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden', padding: 16 }}>
      {children}
    </div>
  );
}

// A node (circle) with label
function Node({ x, y, label, color = '#ef4444', size = 36, opacity = 1, scale = 1, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity, scale }}
      transition={{ ...T(400), delay }}
      style={{
        position: 'absolute', left: x - size/2, top: y - size/2,
        width: size, height: size, borderRadius: '50%',
        background: color, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: MONO, fontSize: Math.max(7, size * 0.28), fontWeight: 700, color: '#fff',
        boxShadow: `0 2px 8px ${color}33`,
      }}
    >{label}</motion.div>
  );
}

// Line between two points
function Line({ x1, y1, x2, y2, color = '#d1d5db', width = 1.5, delay = 0 }) {
  const len = Math.sqrt((x2-x1)**2 + (y2-y1)**2);
  const angle = Math.atan2(y2-y1, x2-x1) * 180 / Math.PI;
  return (
    <motion.div
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ ...T(300), delay }}
      style={{
        position: 'absolute', left: x1, top: y1 - width/2,
        width: len, height: width, background: color,
        transformOrigin: '0 50%', transform: `rotate(${angle}deg)`,
      }}
    />
  );
}

// Horizontal bar
function Bar({ x, y, w, h = 20, color, label, value, delay = 0, maxW }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', alignItems: 'center', gap: 8 }}>
      {label && <Label color="#6b7280" size={9} style={{ width: 60, textAlign: 'right' }}>{label}</Label>}
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: w }}
        transition={{ ...T(600), delay }}
        style={{ height: h, background: color, borderRadius: 4, minWidth: 2 }}
      />
      {value && <Label color={color} size={9}>{value}</Label>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// S1: AVL Tree → BigOrderedMap
// Phase 0: Animated AVL tree with nodes growing + capacity wall
// Phase 1: Limitations — bars comparing Phoenix vs Econia
// Phase 2: B+ tree morphing from the AVL tree
// ═══════════════════════════════════════════════════════════

export const Viz1 = memo(function Viz1({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // Animated AVL tree growing
    const nodes = [
      { x: 50, y: 12, label: '$50.1K', delay: 0 },
      { x: 25, y: 32, label: '$50.0K', delay: 0.15 },
      { x: 75, y: 32, label: '$50.2K', delay: 0.15 },
      { x: 12, y: 55, label: '$50.01', delay: 0.3 },
      { x: 37, y: 55, label: '$50.08', delay: 0.3 },
      { x: 62, y: 55, label: '$50.15', delay: 0.45 },
      { x: 88, y: 55, label: '$50.30', delay: 0.45 },
    ];
    const edges = [
      [50, 12, 25, 32], [50, 12, 75, 32],
      [25, 32, 12, 55], [25, 32, 37, 55],
      [75, 32, 62, 55], [75, 32, 88, 55],
    ];
    const visibleNodes = Math.min(7, Math.floor(s * 9));

    return (
      <DiagramBox height={300}>
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          {/* Title */}
          <Label color="#ef4444" size={11} style={{ position: 'absolute', top: 0, left: 0 }}>ECONIA AVL QUEUE</Label>
          <Label color="#9ca3af" size={9} style={{ position: 'absolute', top: 0, right: 0 }}>11,295 bytes hand-rolled</Label>

          {/* Tree area */}
          <div style={{ position: 'absolute', left: '5%', right: '5%', top: 30, bottom: 80 }}>
            {/* Edges */}
            {edges.map(([x1,y1,x2,y2], i) => i < visibleNodes - 1 && (
              <Line key={`e${i}`} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`} color="#fca5a5" delay={nodes[Math.floor(i/2)+1]?.delay || 0} />
            ))}
            {/* Nodes */}
            {nodes.map((n, i) => i < visibleNodes && (
              <Node key={i} x={`${n.x}%`} y={`${n.y}%`} label={n.label} color={i === 0 ? '#dc2626' : '#ef4444'} size={i < 3 ? 44 : 36} delay={n.delay * s} />
            ))}
            {/* FIFO chains under leaf nodes */}
            {s > 0.6 && nodes.slice(3).map((n, i) => (
              <motion.div key={`fifo${i}`} initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ delay: 0.5 }}
                style={{ position: 'absolute', left: `${n.x - 5}%`, top: '72%', fontFamily: MONO, fontSize: 8, color: '#ef4444' }}>
                {['A→B→C', 'D→E', 'F→G', 'H'][i]}
              </motion.div>
            ))}
          </div>

          {/* Capacity ceiling */}
          {s > 0.7 && (
            <motion.div initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={T(500)}
              style={{
                position: 'absolute', bottom: 30, left: '5%', right: '5%', height: 3,
                background: 'repeating-linear-gradient(90deg, #ef4444 0px, #ef4444 8px, transparent 8px, transparent 12px)',
              }} />
          )}
          {s > 0.8 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              style={{ position: 'absolute', bottom: 8, left: 0, right: 0, textAlign: 'center' }}>
              <Label color="#ef4444" size={11} weight={800}>CAPACITY: 16,383 orders per side</Label>
            </motion.div>
          )}

          {/* Bit-packing info */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: s > 0.3 ? 0.6 : 0 }}
            style={{ position: 'absolute', bottom: 50, left: 0, fontFamily: MONO, fontSize: 9, color: '#9ca3af' }}>
            struct TreeNode {'{'} bits: u128 {'}'} — 16 bytes, every field bit-packed
          </motion.div>
        </div>
      </DiagramBox>
    );
  }

  if (phase === 1) {
    // Limitations — visual comparison bars
    const limits = [
      { label: 'Capacity', econia: '16,383', phoenix: '∞', pct: 0.16 },
      { label: 'Perps', econia: 'No', phoenix: 'Yes', pct: 0 },
      { label: 'Crank', econia: 'None', phoenix: 'None', pct: 0.5 },
      { label: 'Volume', econia: '$500M', phoenix: '$75B+', pct: 0.007 },
      { label: 'Status', econia: 'Archived', phoenix: 'Active', pct: 0 },
    ];
    const visCount = Math.min(5, Math.floor(s * 7));

    return (
      <DiagramBox height={280}>
        <Label color="#ef4444" size={11} style={{ marginBottom: 12, display: 'block' }}>ECONIA LIMITATIONS</Label>

        <div style={{ display: 'flex', gap: 16, marginTop: 8, marginBottom: 16 }}>
          <div style={{ flex: 1 }}>
            <Label color="#ef4444" size={10}>Econia (Aptos)</Label>
          </div>
          <div style={{ flex: 1 }}>
            <Label color="#10b981" size={10}>Phoenix (Solana)</Label>
          </div>
        </div>

        {limits.map((lim, i) => i < visCount && (
          <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}
            style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10, fontFamily: MONO, fontSize: 11 }}>
            <span style={{ width: 70, color: '#6b7280', fontSize: 10 }}>{lim.label}</span>
            <div style={{ flex: 1, display: 'flex', gap: 8 }}>
              <span style={{ color: '#ef4444', fontWeight: 600, width: 80 }}>{lim.econia}</span>
              <div style={{ flex: 1, height: 6, background: '#f3f4f6', borderRadius: 3, overflow: 'hidden' }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${lim.pct * 100}%` }} transition={{ delay: i * 0.1 + 0.2 }}
                  style={{ height: '100%', background: '#fca5a5', borderRadius: 3, minWidth: lim.pct > 0 ? 4 : 0 }} />
              </div>
              <span style={{ color: '#10b981', fontWeight: 600, width: 80, textAlign: 'right' }}>{lim.phoenix}</span>
            </div>
          </motion.div>
        ))}

        {s > 0.8 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 16, textAlign: 'center' }}>
            <Label color="#ef4444" size={10} weight={800}>ARCHIVED Sep 8, 2025 · No maintainer</Label>
          </motion.div>
        )}
      </DiagramBox>
    );
  }

  // Phase 2: B+ tree — flat shelves growing
  const shelfCount = Math.min(3, Math.floor(s * 4));
  const orderCount = Math.min(8, Math.floor(s * 12));

  return (
    <DiagramBox height={280}>
      <Label color="#10b981" size={11} style={{ marginBottom: 8, display: 'block' }}>AIP-120: BigOrderedMap</Label>
      <Label color="#9ca3af" size={9} style={{ display: 'block', marginBottom: 16 }}>Aptos Framework stdlib B+ tree — 0 bytes custom code</Label>

      {/* B+ tree shelves */}
      <div style={{ position: 'relative', height: 160 }}>
        {/* Root */}
        {shelfCount >= 1 && (
          <motion.div initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={T(400)}
            style={{ position: 'absolute', left: '30%', right: '30%', top: 0, height: 28, background: '#10b981', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', transformOrigin: 'center' }}>
            <Label color="#fff" size={9}>root (degree=64)</Label>
          </motion.div>
        )}
        {/* Inner nodes */}
        {shelfCount >= 2 && <>
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            style={{ position: 'absolute', left: '8%', width: '35%', top: 44, height: 24, background: '#6ee7b7', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Label color="#059669" size={8}>inner {'<'} $50K</Label>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            style={{ position: 'absolute', right: '8%', width: '35%', top: 44, height: 24, background: '#6ee7b7', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Label color="#059669" size={8}>inner {'>='} $50K</Label>
          </motion.div>
        </>}
        {/* Leaf level */}
        {shelfCount >= 3 && (
          <motion.div initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: 0.4, ...T(500) }}
            style={{ position: 'absolute', left: '3%', right: '3%', top: 84, height: 60, background: '#ecfdf5', border: '1.5px solid #a7f3d0', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 4, padding: '0 8px', flexWrap: 'wrap', transformOrigin: 'center' }}>
            {Array.from({ length: orderCount }, (_, i) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 + i * 0.06 }}
                style={{
                  width: 28, height: 28, borderRadius: 4,
                  background: i % 2 === 0 ? '#f59e0b' : '#10b981',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 7, fontWeight: 700, color: '#fff', fontFamily: MONO,
                }}>
                {i % 2 === 0 ? 'bid' : 'ask'}
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>

      {/* Stats */}
      {s > 0.6 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <Label color="#10b981" size={10} weight={800}>∞ capacity · no eviction</Label>
          <Label color="#9ca3af" size={9}>13,144B vs Econia's 30,858B (−57%)</Label>
        </motion.div>
      )}
    </DiagramBox>
  );
});

// ═══ S2: keep as ASCII (the call stack and queue entries read well as monospace) ═══
// Will use Code component from main file

// ═══ S3: The Absorption — animated merge ═══
export const Viz3 = memo(function Viz3({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // Two boxes with callback arrows between them
    const packetX = 38 + s * 24; // packet travels from left box to right
    return (
      <DiagramBox height={240}>
        {/* Left box: Orderbook */}
        <motion.div animate={{ x: 0 }} style={{
          position: 'absolute', left: '2%', top: 20, width: '38%', bottom: 40,
          border: '2px solid #fca5a5', borderRadius: 10, background: '#fff5f5', padding: 12,
        }}>
          <Label color="#ef4444" size={11} weight={800}>AIP-120 ORDERBOOK</Label>
          <div style={{ fontFamily: MONO, fontSize: 9, color: '#ef4444', marginTop: 8, lineHeight: 1.8 }}>
            order_book{'\n'}order_placement{'\n'}market_types{'\n'}price_time_index{'\n'}single_order_book
          </div>
          <Label color="#9ca3af" size={8} style={{ position: 'absolute', bottom: 8, left: 12 }}>27 modules · 116KB</Label>
        </motion.div>

        {/* Right box: Decibel */}
        <motion.div style={{
          position: 'absolute', right: '2%', top: 20, width: '38%', bottom: 40,
          border: '2px solid #6ee7b7', borderRadius: 10, background: '#f0fdf4', padding: 12,
        }}>
          <Label color="#10b981" size={11} weight={800}>DECIBEL PERPS</Label>
          <div style={{ fontFamily: MONO, fontSize: 9, color: '#10b981', marginTop: 8, lineHeight: 1.8 }}>
            perp_engine{'\n'}clearinghouse{'\n'}vault{'\n'}liquidation{'\n'}accounts_collateral
          </div>
          <Label color="#9ca3af" size={8} style={{ position: 'absolute', bottom: 8, left: 12 }}>51 modules · 159KB</Label>
        </motion.div>

        {/* Callback arrows */}
        <div style={{ position: 'absolute', left: '40%', right: '40%', top: '45%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <Label color="#8b5cf6" size={8}>8 callbacks</Label>
          <div style={{ width: '100%', height: 2, background: '#c4b5fd', position: 'relative' }}>
            <motion.div animate={{ left: `${(s * 100) % 100}%` }} transition={{ duration: 1.5, repeat: Infinity }}
              style={{ position: 'absolute', top: -4, width: 10, height: 10, borderRadius: '50%', background: '#8b5cf6' }} />
          </div>
          <Label color="#8b5cf6" size={7}>settle · validate · place · cleanup</Label>
        </div>
      </DiagramBox>
    );
  }

  if (phase === 1) {
    // Absorption — left box shrinks into right box
    const mergeProgress = Math.min(1, s * 1.3);
    const leftWidth = 38 * (1 - mergeProgress);
    const rightX = 60 - 58 * mergeProgress;

    return (
      <DiagramBox height={240}>
        {/* Shrinking orderbook */}
        {leftWidth > 2 && (
          <motion.div animate={{ width: `${leftWidth}%`, opacity: 1 - mergeProgress }} style={{
            position: 'absolute', left: '2%', top: 20, bottom: 40,
            border: '2px solid #fca5a5', borderRadius: 10, background: '#fff5f5', padding: 12, overflow: 'hidden',
          }}>
            <Label color="#ef4444" size={9}>absorbing...</Label>
          </motion.div>
        )}

        {/* Growing unified box */}
        <motion.div animate={{ left: `${rightX}%`, width: `${36 + 58 * mergeProgress}%` }} transition={T(300)} style={{
          position: 'absolute', top: 20, bottom: 40,
          border: '2px solid #6ee7b7', borderRadius: 10, background: '#f0fdf4', padding: 16,
        }}>
          <Label color="#10b981" size={12} weight={800}>
            {mergeProgress > 0.8 ? '57 modules · ZERO external refs' : 'Absorbing...'}
          </Label>
          {mergeProgress > 0.5 && (
            <div style={{ marginTop: 12, fontFamily: MONO, fontSize: 9, color: '#059669', lineHeight: 1.8 }}>
              async_matching_engine ... +4,045B{'\n'}
              perp_engine ............ +2,710B{'\n'}
              perp_positions ......... +4,340B
            </div>
          )}
        </motion.div>

        {/* Date label */}
        <motion.div animate={{ opacity: mergeProgress > 0.6 ? 1 : 0 }}
          style={{ position: 'absolute', bottom: 8, left: 0, right: 0, textAlign: 'center' }}>
          <Label color="#10b981" size={10} weight={700}>January 21, 2026 — the absorption</Label>
        </motion.div>
      </DiagramBox>
    );
  }

  if (phase === 2) {
    // Re-modularized — colored module grid appearing
    const modules = [
      { name: 'order_book', color: '#10b981' },
      { name: 'perp_engine', color: '#8b5cf6' },
      { name: 'vault', color: '#f59e0b' },
      { name: 'liquidation', color: '#ef4444' },
      { name: 'oracle', color: '#f97316' },
      { name: 'accounts', color: '#06b6d4' },
      { name: 'matching', color: '#3b82f6' },
      { name: 'fees', color: '#6b7280' },
    ];
    const visCount = Math.min(8, Math.floor(s * 10));

    return (
      <DiagramBox height={240}>
        <Label color="#10b981" size={11} weight={800} style={{ display: 'block', marginBottom: 12 }}>77 MODULES — RE-MODULARIZED</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {modules.map((m, i) => (
            <motion.div key={i} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: i < visCount ? 1 : 0.1, scale: i < visCount ? 1 : 0.9 }}
              transition={{ delay: i * 0.08 }}
              style={{
                height: 44, borderRadius: 8, background: `${m.color}15`, border: `1.5px solid ${m.color}40`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
              <Label color={m.color} size={8} weight={700}>{m.name}</Label>
            </motion.div>
          ))}
        </div>
        {s > 0.7 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 12 }}>
            <Label color="#9ca3af" size={9}>9 callback hooks connect orderbook → perps clearinghouse</Label>
          </motion.div>
        )}
      </DiagramBox>
    );
  }

  // Phase 3: Mainnet stats appearing
  const stats = [
    ['Package', '0x50ead22a...dfdb06'],
    ['Modules', '78 compiled · 162 entry functions'],
    ['Size', '362,728 bytes deployed'],
    ['Markets', 'BTC ETH SOL APT HYPE (+10 more)'],
    ['TVL', '$39.5M locked'],
    ['Gas Share', '45.2% of ALL Aptos gas'],
    ['Volume', '6.1M transactions/day'],
  ];
  const visCount = Math.min(7, Math.floor(s * 9));

  return (
    <DiagramBox height={260}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        style={{ textAlign: 'center', marginBottom: 16 }}>
        <Label color="#10b981" size={14} weight={800}>▲ MAINNET LIVE ▲</Label>
      </motion.div>
      {stats.map(([key, val], i) => (
        <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: i < visCount ? 1 : 0, x: i < visCount ? 0 : -20 }}
          transition={{ delay: i * 0.08 }}
          style={{ display: 'flex', gap: 12, marginBottom: 6, fontFamily: MONO, fontSize: 11 }}>
          <span style={{ width: 80, color: '#10b981', fontWeight: 700 }}>{key}</span>
          <span style={{ color: '#374151' }}>{val}</span>
        </motion.div>
      ))}
      {s > 0.8 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 12, borderTop: '1px solid #e5e7eb', paddingTop: 8 }}>
          <Label color="#9ca3af" size={9}>orderbook: frozen across 11 upgrades · perp layer: evolving · source: aptos-labs/etna (private)</Label>
        </motion.div>
      )}
    </DiagramBox>
  );
});

// ═══ S4: New Primitives — all animated visuals ═══
export const Viz4 = memo(function Viz4({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // Bulk orders — animated depth chart
    const bids = [2.4, 4.1, 7.8, 11.2, 14.6, 8.3, 5.7, 3.2, 1.1];
    const asks = [1.9, 3.5, 6.2, 10.4, 13.8, 9.1, 6.6, 4.0, 1.5];
    const maxVal = 15;
    const visLevels = Math.min(9, Math.floor(s * 12));

    return (
      <DiagramBox height={280}>
        <Label color="#374151" size={11} weight={700} style={{ display: 'block', marginBottom: 4 }}>BULK ORDERS — atomic two-sided quote</Label>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 220, gap: 0 }}>
          {/* Bids (left, gold) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-end', flex: 1 }}>
            {bids.map((v, i) => (
              <motion.div key={i} initial={{ width: 0 }} animate={{ width: i < visLevels ? `${(v / maxVal) * 100}%` : 0 }}
                transition={{ delay: i * 0.06, ...T(400) }}
                style={{ height: 18, background: '#f59e0b', borderRadius: '4px 0 0 4px', minWidth: 0 }} />
            ))}
          </div>
          {/* Spread line */}
          <div style={{ width: 2, background: '#d1d5db', alignSelf: 'stretch', margin: '0 2px' }} />
          {/* Asks (right, green) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start', flex: 1 }}>
            {asks.map((v, i) => (
              <motion.div key={i} initial={{ width: 0 }} animate={{ width: i < visLevels ? `${(v / maxVal) * 100}%` : 0 }}
                transition={{ delay: i * 0.06, ...T(400) }}
                style={{ height: 18, background: '#10b981', borderRadius: '0 4px 4px 0', minWidth: 0 }} />
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 8px' }}>
          <Label color="#f59e0b" size={10} weight={700}>BIDS ←</Label>
          <Label color="#9ca3af" size={9}>spread</Label>
          <Label color="#10b981" size={10} weight={700}>→ ASKS</Label>
        </div>
      </DiagramBox>
    );
  }

  if (phase === 1) {
    // TWAP — animated timeline
    const slices = Math.min(6, Math.floor(s * 8));
    return (
      <DiagramBox height={200}>
        <Label color="#3b82f6" size={11} weight={700} style={{ display: 'block', marginBottom: 16 }}>TWAP — time-sliced execution</Label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 100, padding: '0 8px' }}>
          {Array.from({ length: 6 }, (_, i) => {
            const active = i === slices - 1 && slices > 0;
            const done = i < slices - 1;
            return (
              <motion.div key={i} initial={{ opacity: 0, scaleY: 0 }} animate={{ opacity: i < slices ? 1 : 0.2, scaleY: i < slices ? 1 : 0.3 }}
                transition={{ delay: i * 0.1 }}
                style={{
                  flex: 1, height: '100%', borderRadius: 6,
                  background: done ? '#93c5fd' : active ? '#3b82f6' : '#e5e7eb',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  transformOrigin: 'bottom',
                  boxShadow: active ? '0 0 12px #3b82f633' : 'none',
                }}>
                <Label color={done || active ? '#fff' : '#9ca3af'} size={10} weight={700}>T{i + 1}</Label>
                {(done || active) && <Label color={done || active ? '#fff' : '#9ca3af'} size={7}>14:{String(i * 5).padStart(2, '0')}</Label>}
              </motion.div>
            );
          })}
        </div>
        <div style={{ marginTop: 12 }}>
          <Label color="#9ca3af" size={9}>Each slice → regular taker order → matched at best available price</Label>
        </div>
      </DiagramBox>
    );
  }

  if (phase === 2) {
    // Dead Man's Switch — heartbeat that flatlines
    const alive = s < 0.65;
    const pulsePhase = s * 20;

    return (
      <DiagramBox height={200}>
        <Label color={alive ? '#10b981' : '#ef4444'} size={11} weight={700} style={{ display: 'block', marginBottom: 8 }}>
          DEAD MAN'S SWITCH — {alive ? 'ALIVE' : 'EXPIRED'}
        </Label>
        {/* Heartbeat SVG */}
        <svg viewBox="0 0 400 80" style={{ width: '100%', height: 80 }}>
          <polyline
            points={Array.from({ length: 40 }, (_, i) => {
              const x = i * 10;
              let y;
              if (!alive && i > 26) { y = 40; } // flatline
              else if (i % 8 === 3) { y = 10; } // peak up
              else if (i % 8 === 4) { y = 70; } // peak down
              else { y = 40; }
              return `${x},${y}`;
            }).join(' ')}
            fill="none" stroke={alive ? '#10b981' : '#ef4444'} strokeWidth="2.5" strokeLinejoin="round"
          />
          {!alive && <text x="280" y="35" fill="#ef4444" fontFamily={MONO} fontSize="12" fontWeight="800">FLATLINE</text>}
        </svg>
        <Label color={alive ? '#059669' : '#ef4444'} size={9} style={{ display: 'block' }}>
          {alive ? '✓ 847 resting orders valid · keep_alive(30s)' : '✕ ALL ORDERS INVALIDATED · cleanup_expired_orders() → permissionless'}
        </Label>
      </DiagramBox>
    );
  }

  // Phase 3: Pre-cancellation race
  const cancelPos = Math.min(100, s * 150);
  const orderPos = Math.min(100, Math.max(0, (s - 0.3) * 150));
  const blocked = orderPos >= 70;

  return (
    <DiagramBox height={180}>
      <Label color="#374151" size={11} weight={700} style={{ display: 'block', marginBottom: 16 }}>PRE-CANCELLATION — cancel wins the race</Label>
      {/* Cancel signal track */}
      <div style={{ position: 'relative', height: 30, marginBottom: 8 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 13, height: 2, background: '#fca5a5' }} />
        <motion.div animate={{ left: `${Math.min(cancelPos, 75)}%` }} style={{ position: 'absolute', top: 4, width: 20, height: 20, borderRadius: '50%', background: '#ef4444' }} />
        <Label color="#ef4444" size={8} style={{ position: 'absolute', left: 0, top: -4 }}>CANCEL</Label>
        <Label color="#ef4444" size={8} style={{ position: 'absolute', right: 0, top: -4 }}>✓ arrives first</Label>
      </div>
      {/* Order track */}
      <div style={{ position: 'relative', height: 30, marginBottom: 16 }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 13, height: 2, background: '#fde68a' }} />
        <motion.div animate={{ left: `${Math.min(orderPos, 68)}%`, opacity: blocked ? 0.3 : 1 }}
          style={{ position: 'absolute', top: 4, width: 20, height: 20, borderRadius: '50%', background: '#f59e0b' }} />
        <Label color="#f59e0b" size={8} style={{ position: 'absolute', left: 0, top: -4 }}>ORDER</Label>
        {blocked && <Label color="#ef4444" size={9} weight={800} style={{ position: 'absolute', right: 0, top: 0 }}>REJECTED ✕</Label>}
      </div>
      {/* Shield at destination */}
      <div style={{ position: 'absolute', right: '18%', top: 60, bottom: 40, width: 3, background: '#ef4444', borderRadius: 2 }} />
      <Label color="#9ca3af" size={9} style={{ display: 'block' }}>Eliminates 500ms cancel race · separate Table storage → no Block-STM conflicts</Label>
    </DiagramBox>
  );
});

// ═══ S5: Gas — animated proportional bars ═══
export const Viz5 = memo(function Viz5({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    const protocols = [
      { name: 'Decibel', pct: 45.2, color: '#10b981' },
      { name: 'Other #2', pct: 12, color: '#e5e7eb' },
      { name: 'Other #3', pct: 8, color: '#e5e7eb' },
      { name: 'Other #4', pct: 6, color: '#e5e7eb' },
      { name: 'Other #5', pct: 5, color: '#e5e7eb' },
      { name: 'Remaining', pct: 23.8, color: '#f3f4f6' },
    ];
    return (
      <DiagramBox height={240}>
        <Label color="#374151" size={11} weight={700} style={{ display: 'block', marginBottom: 16 }}>APTOS MAINNET GAS CONSUMPTION</Label>
        {protocols.map((p, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Label color="#6b7280" size={9} style={{ width: 70, textAlign: 'right' }}>{p.name}</Label>
            <div style={{ flex: 1, height: 22, background: '#f9fafb', borderRadius: 4, overflow: 'hidden' }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${p.pct * Math.min(1, s * 1.5) * 2}%` }}
                transition={{ delay: i * 0.08, ...T(500) }}
                style={{ height: '100%', background: p.color, borderRadius: 4 }} />
            </div>
            <Label color={i === 0 ? '#10b981' : '#9ca3af'} size={10} weight={i === 0 ? 800 : 400}>{Math.round(p.pct * Math.min(1, s * 1.5))}%</Label>
          </div>
        ))}
        {s > 0.7 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', marginTop: 8 }}>
            <Label color="#10b981" size={12} weight={800}>45.2% — single largest consumer</Label>
          </motion.div>
        )}
      </DiagramBox>
    );
  }

  if (phase === 1) {
    const cats = [
      { name: 'Oracle Updates', pct: 74.4, color: '#f97316', detail: '3.4M tx/day' },
      { name: 'User Trading', pct: 22.3, color: '#f59e0b', detail: '2.0M tx/day' },
      { name: 'Protocol Cranks', pct: 3.1, color: '#3b82f6', detail: '695K tx/day' },
      { name: 'Vault Ops', pct: 0.2, color: '#10b981', detail: '41K tx/day' },
    ];
    return (
      <DiagramBox height={220}>
        <Label color="#374151" size={11} weight={700} style={{ display: 'block', marginBottom: 16 }}>GAS BREAKDOWN BY CATEGORY</Label>
        {cats.map((c, i) => (
          <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Label color="#6b7280" size={9} style={{ width: 90, textAlign: 'right' }}>{c.name}</Label>
            <div style={{ flex: 1, height: 28, background: '#f9fafb', borderRadius: 6, overflow: 'hidden', position: 'relative' }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${c.pct * s}%` }} transition={{ delay: i * 0.15 + 0.1, ...T(600) }}
                style={{ height: '100%', background: c.color, borderRadius: 6, display: 'flex', alignItems: 'center', paddingLeft: 8, minWidth: c.pct > 5 ? 50 : 0 }}>
                {c.pct > 5 && <Label color="#fff" size={9} weight={700}>{c.pct}%</Label>}
              </motion.div>
            </div>
            <Label color="#9ca3af" size={8} style={{ width: 80 }}>{c.detail}</Label>
          </motion.div>
        ))}
      </DiagramBox>
    );
  }

  // Phase 2: AIP-141 10x comparison
  const futureHeight = Math.round(s * 200);
  return (
    <DiagramBox height={280}>
      <Label color="#ef4444" size={12} weight={800} style={{ display: 'block', textAlign: 'center', marginBottom: 20 }}>AIP-141: 10× GAS PRICE INCREASE</Label>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: 180, gap: 40 }}>
        {/* Current */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Label color="#10b981" size={9}>$3.4K/day</Label>
          <div style={{ width: 60, height: 30, background: '#10b981', borderRadius: '6px 6px 0 0' }} />
          <Label color="#10b981" size={10} weight={700}>NOW</Label>
        </div>
        {/* Arrow */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: s > 0.3 ? 1 : 0 }}
          style={{ fontSize: 24, fontWeight: 800, color: '#ef4444', marginBottom: 30 }}>10×</motion.div>
        {/* Future */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <Label color="#f97316" size={9}>{s > 0.5 ? '$33.7K/day' : ''}</Label>
          <motion.div initial={{ height: 0 }} animate={{ height: futureHeight }}
            style={{ width: 60, background: 'linear-gradient(to top, #f97316, #ef4444)', borderRadius: '6px 6px 0 0' }} />
          <Label color="#f97316" size={10} weight={700}>AIP-141</Label>
        </div>
      </div>
      {s > 0.8 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', marginTop: 8 }}>
          <Label color="#ef4444" size={10}>$12.3M/year — oracle alone: $9.2M</Label>
        </motion.div>
      )}
    </DiagramBox>
  );
});

// ═══ S6: Security — animated tiles ═══
export const Viz6 = memo(function Viz6({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);

  if (phase === 0) {
    // OtterSec audit tiles filling in
    const audits = [
      { name: 'Orderbook', count: 20, color: '#10b981' },
      { name: 'Perps', count: 47, color: '#10b981' },
      { name: 'Liq & Vaults', count: 17, color: '#10b981' },
      { name: 'Predeposit', count: 7, color: '#10b981' },
    ];
    const totalVisible = Math.min(18, Math.floor(s * 22));

    return (
      <DiagramBox height={240}>
        <Label color="#10b981" size={11} weight={700} style={{ display: 'block', marginBottom: 12 }}>OTTERSEC — 91 FINDINGS, ALL RESOLVED</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4 }}>
          {Array.from({ length: 18 }, (_, i) => {
            const isHigh = i >= 15;
            return (
              <motion.div key={i} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: i < totalVisible ? 1 : 0.1, scale: i < totalVisible ? 1 : 0.5 }}
                transition={{ delay: i * 0.03 }}
                style={{
                  height: 28, borderRadius: 4,
                  background: isHigh ? '#fed7aa' : '#d1fae5',
                  border: `1.5px solid ${isHigh ? '#f97316' : '#10b981'}`,
                }} />
            );
          })}
        </div>
        {s > 0.6 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 12 }}>
            <Label color="#10b981" size={10}>0 Critical · 3 High · 27 Medium · 33 Low</Label>
          </motion.div>
        )}
      </DiagramBox>
    );
  }

  if (phase === 1) {
    // Our 12 findings as severity bars
    const findings = [
      { sev: 'CRIT', color: '#ef4444', h: 100 }, { sev: 'CRIT', color: '#ef4444', h: 100 },
      { sev: 'HIGH', color: '#f97316', h: 75 }, { sev: 'HIGH', color: '#f97316', h: 75 }, { sev: 'HIGH', color: '#f97316', h: 75 },
      { sev: 'MED', color: '#f59e0b', h: 50 }, { sev: 'MED', color: '#f59e0b', h: 50 }, { sev: 'MED', color: '#f59e0b', h: 50 },
      { sev: 'MED', color: '#f59e0b', h: 40 }, { sev: 'MED', color: '#f59e0b', h: 40 },
      { sev: 'v11', color: '#f59e0b', h: 35 }, { sev: 'v11', color: '#f59e0b', h: 35 },
    ];
    const visCount = Math.min(12, Math.floor(s * 15));

    return (
      <DiagramBox height={240}>
        <Label color="#374151" size={11} weight={700} style={{ display: 'block', marginBottom: 12 }}>OUR RESEARCH — 12 INDEPENDENT FINDINGS</Label>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 140, padding: '0 8px' }}>
          {findings.map((f, i) => (
            <motion.div key={i} initial={{ height: 0 }} animate={{ height: i < visCount ? `${f.h}%` : 0 }}
              transition={{ delay: i * 0.06, ...T(400) }}
              style={{
                flex: 1, background: f.color, borderRadius: '4px 4px 0 0', minHeight: 0,
                display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 4,
              }}>
              {i < visCount && <Label color="#fff" size={7} weight={700}>{f.sev}</Label>}
            </motion.div>
          ))}
        </div>
        {s > 0.8 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 8, textAlign: 'center' }}>
            <Label color="#ef4444" size={10} weight={700}>2 CRITICAL · 3 HIGH · 7 MEDIUM</Label>
          </motion.div>
        )}
      </DiagramBox>
    );
  }

  // Phase 2: ADL regression — RESOLVED stamp cracking
  const crackProgress = Math.max(0, (s - 0.3) / 0.7);

  return (
    <DiagramBox height={280}>
      <Label color="#ef4444" size={12} weight={800} style={{ display: 'block', textAlign: 'center', marginBottom: 16 }}>THE ADL REGRESSION</Label>

      <div style={{ display: 'flex', gap: 16, height: 200 }}>
        {/* RESOLVED stamp that cracks */}
        <div style={{ flex: 1, position: 'relative', background: crackProgress > 0.5 ? '#fff5f5' : '#f0fdf4', border: `2px solid ${crackProgress > 0.5 ? '#ef4444' : '#10b981'}`, borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transition: 'all 0.5s' }}>
          <motion.div animate={{ opacity: crackProgress > 0.5 ? 0.3 : 1, scale: crackProgress > 0.5 ? 0.9 : 1, rotate: crackProgress > 0.5 ? -5 : 0 }}>
            <Label color="#10b981" size={20} weight={800}>✓ RESOLVED</Label>
          </motion.div>
          <Label color="#9ca3af" size={9}>OS-DLQ-ADV-00 · Feb 2026</Label>

          {/* Crack overlay */}
          {crackProgress > 0.3 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: crackProgress }}
              style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ef444420' }}>
              <Label color="#ef4444" size={16} weight={800}>STILL BROKEN</Label>
            </motion.div>
          )}
        </div>

        {/* Bytecode proof */}
        {crackProgress > 0.4 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            style={{ flex: 1, background: '#ecfeff', border: '1.5px solid #06b6d4', borderRadius: 10, padding: 12, fontFamily: MONO, fontSize: 9, color: '#0e7490', lineHeight: 1.8 }}>
            <Label color="#06b6d4" size={10} weight={800} style={{ display: 'block', marginBottom: 8 }}>V11 BYTECODE PROOF</Label>
            backstop_tracker:{'\n'}
            {'  '}byte-for-byte identical{'\n'}
            {'  '}to v10{'\n'}{'\n'}
            liquidation.mv:566:{'\n'}
            {'  '}track_position_update(){'\n'}
            {'  '}passes user's is_long{'\n'}
            {'  '}should pass !is_long
          </motion.div>
        )}
      </div>
    </DiagramBox>
  );
});
