import { useState, useEffect, useRef, useMemo, memo, createContext, useContext } from "react";
import { motion } from "motion/react";

import { CHARTS } from "./charts.js";
import PretextLabel from "./PretextLabel.jsx";
const MONO = "SFMono-Regular, Menlo, Monaco, Consolas, monospace";
const SERIF = "'Playfair Display', Georgia, serif";

// ═══ THEME ═══
const THEMES = {
  light: {
    bg: '#ffffff', diagramBg: '#f9f9f9', text: '#1a1a1a', textBody: '#1a1a1a',
    textMuted: '#6b7280', textDim: '#9ca3af', textUnrevealed: '#e5e7eb',
    kwColor: '#1a1a1a', sectionNum: '#d1d5db', phaseDone: '#9ca3af',
    phaseBar: '#e5e7eb', phaseLit: '#1a1a1a', phaseUnlit: '#d1d5db',
    tagBg: '#f9f9f9', tagText: '#6b7280', tagNewBg: '#fef3c7', tagNewText: '#d97706',
    scrollArrow: '#d1d5db', gray1: '#374151', gray2: '#6b7280',
    curBg: 'rgba(255,98,67,0.12)',
  },
  dark: {
    bg: '#1a1a1a', diagramBg: '#222222', text: '#f0f0f0', textBody: '#d4d4d4',
    textMuted: '#9ca3af', textDim: '#6b7280', textUnrevealed: '#333333',
    kwColor: '#ffffff', sectionNum: '#444444', phaseDone: '#6b7280',
    phaseBar: '#444444', phaseLit: '#f0f0f0', phaseUnlit: '#444444',
    tagBg: '#222222', tagText: '#9ca3af', tagNewBg: '#2a2000', tagNewText: '#f59e0b',
    scrollArrow: '#444444', gray1: '#d4d4d4', gray2: '#9ca3af',
    curBg: 'rgba(255,98,67,0.2)',
  },
};
const ThemeContext = createContext(THEMES.light);
function useTheme() { return useContext(ThemeContext); }

// ═══ FIRE TEXT ═══
const FireText = memo(function FireText({ text, revealed, keywords }) {
  const th = useTheme();
  const words = useMemo(() => text.split(/\s+/), [text]);
  const kwSet = useMemo(() => new Set(keywords.map(k => k.toLowerCase())), [keywords]);
  const kwColors = ['#ff6b35', '#ff4500', '#dc2626', '#ea580c', '#f59e0b'];
  return (
    <p style={{ fontSize: 'clamp(13px, 4.2vw, 21px)', lineHeight: 'clamp(1.5, 4vw, 2)', fontFamily: SERIF, letterSpacing: '-0.01em', minHeight: 0 }}>
      {words.map((w, i) => {
        const clean = w.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const isKw = kwSet.has(clean);
        const vis = i < revealed; const cur = i === revealed - 1;
        const fresh = i >= revealed - 3 && vis;
        const c = isKw ? kwColors[i % kwColors.length] : null;
        return (<span key={i} style={{
          opacity: vis ? 1 : 0.06,
          color: !vis ? th.textUnrevealed : isKw ? th.kwColor : th.textBody,
          fontWeight: isKw && vis ? 900 : cur ? 600 : 400,
          textDecoration: isKw && vis ? 'underline' : 'none',
          textDecorationColor: isKw && vis ? c : 'transparent',
          textDecorationThickness: isKw && vis ? '2.5px' : '0',
          textUnderlineOffset: '3px',
          textShadow: cur ? '0 0 25px rgba(255,107,53,0.35), 0 0 50px rgba(255,69,0,0.15)' : fresh ? '0 0 12px rgba(251,191,36,0.2)' : 'none',
          background: cur ? `linear-gradient(180deg, transparent 55%, ${th.curBg} 55%)` : 'none',
          padding: cur || (isKw && vis) ? '0 2px' : 0, borderRadius: 2,
          transition: 'opacity 0.15s, color 0.15s, font-weight 0.1s',
        }}>{w} </span>);
      })}
    </p>
  );
});

// ═══ SCROLL SECTION ═══
function ScrollSection({ children, height = '300vh', phaseCount }) {
  const ref = useRef(null); const [progress, setProgress] = useState(0);
  const rafRef = useRef(null); const lastP = useRef(-1);
  const snapTimer = useRef(null); const isSnapping = useRef(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const getP = () => {
      const rect = el.getBoundingClientRect(); const h = el.offsetHeight - window.innerHeight;
      return Math.max(0, Math.min(1, -rect.top / Math.max(1, h)));
    };
    const update = () => {
      const p = getP(); const q = Math.round(p * 500) / 500;
      if (q !== lastP.current) { lastP.current = q; setProgress(q); } rafRef.current = null;
    };
    const doSnap = () => {
      if (isSnapping.current || !phaseCount || phaseCount <= 1) return;
      const p = getP();
      if (p <= 0.01 || p >= 0.99) return;
      // only fire near a phase boundary — ignore middle-of-phase scroll stops
      const phasePos = (p * phaseCount) % 1;
      if (phasePos > 0.25 && phasePos < 0.75) return;
      const h = el.offsetHeight - window.innerHeight;
      const nearest = Math.round(p * phaseCount) / phaseCount;
      if (nearest <= 0 || nearest >= 1) return; // never snap to section edges
      if (nearest <= p) return;                  // never snap backward
      const targetScroll = el.offsetTop + nearest * h;
      if (Math.abs(window.scrollY - targetScroll) > 20) {
        isSnapping.current = true;
        window.scrollTo({ top: targetScroll, behavior: 'smooth' });
        setTimeout(() => { isSnapping.current = false; }, 800);
      }
    };
    const onScroll = () => {
      if (!rafRef.current) rafRef.current = requestAnimationFrame(update);
      if (!isSnapping.current) {
        clearTimeout(snapTimer.current); snapTimer.current = setTimeout(doSnap, 300);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    return () => { window.removeEventListener('scroll', onScroll); if (rafRef.current) cancelAnimationFrame(rafRef.current); clearTimeout(snapTimer.current); };
  }, [phaseCount]);
  return (
    <div ref={ref} style={{ height, position: 'relative' }}>
      <div className="scroll-sticky" style={{ position: 'sticky', top: 0, height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', willChange: 'transform', transform: 'translateZ(0)', opacity: progress >= 1 ? 0 : 1, pointerEvents: progress >= 1 ? 'none' : 'auto' }}>
        {typeof children === 'function' ? children(progress) : children}
      </div>
    </div>
  );
}

function SectionHead({ num, label, title }) {
  const th = useTheme();
  return (
    <div style={{ marginBottom: 10, padding: '0 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
        <span style={{ fontFamily: MONO, fontSize: 32, fontWeight: 900, color: th.sectionNum, lineHeight: 1, letterSpacing: '-0.05em' }}>{num}</span>
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.25em', color: '#ff6b35', fontWeight: 700 }}>{label}</span>
      </div>
      <h2 style={{ fontFamily: SERIF, fontSize: 'clamp(22px, 5.5vw, 32px)', fontWeight: 600, lineHeight: 1.15, color: th.text }}>{title}</h2>
    </div>
  );
}

const PhaseBar = memo(function PhaseBar({ labels, active, sub = 0 }) {
  const th = useTheme();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(12px, 4vw, 28px)', padding: '14px 20px 6px' }}>
      {labels.map((label, i) => {
        const done = i < active; const current = i === active; const future = i > active;
        const fillPct = done ? 1 : current ? Math.min(1, sub * 1.15) : 0;
        return (
          <div key={i} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            {label.split('').map((c, ci) => {
              if (c === ' ') return <span key={ci} style={{ display: 'inline-block', width: 5 }} />;
              const charFill = Math.max(0, Math.min(1, (fillPct - ci / label.length) * label.length));
              const lit = charFill > 0.01;
              return (<span key={ci} style={{
                display: 'inline-block', fontSize: current ? 11 : 10, fontWeight: current && lit ? 700 : done ? 500 : 400,
                fontFamily: SERIF, textTransform: 'uppercase', color: done ? th.phaseDone : lit ? th.phaseLit : th.phaseUnlit,
                opacity: future ? 0.18 : done ? 0.55 : lit ? 0.4 + charFill * 0.6 : 0.15,
                transform: `translateY(${lit ? -charFill * 2 : 1}px)`, letterSpacing: 0.3,
                transition: 'opacity 0.12s, color 0.12s',
              }}>{c}</span>);
            })}
            {(done || current) && <div style={{ position: 'absolute', bottom: -4, left: 0, width: `${fillPct * 100}%`, height: 1.5, background: done ? th.phaseBar : th.phaseLit, borderRadius: 1, transition: 'width 0.1s ease-out' }} />}
          </div>
        );
      })}
    </div>
  );
});

// ═══ DIAGRAM COMPONENT — no box borders, just horizontal rules + bg ═══
function Diagram({ children, color = '#374151' }) {
  const th = useTheme();
  const c = color === '#374151' ? th.gray1 : color === '#6b7280' ? th.gray2 : color;
  return (
    <pre style={{
      fontFamily: MONO, fontSize: 'clamp(6.5px, 1.4vw, 16px)', lineHeight: 1.75, color: c,
      whiteSpace: 'pre', margin: '8px 0', padding: 'clamp(8px, 2vw, 20px) clamp(8px, 2vw, 24px)',
      overflowX: 'hidden', overflowY: 'hidden',
      background: th.diagramBg, borderRadius: 12,
      maxWidth: '100%',
    }}>{children}</pre>
  );
}

// ═══ VIZ COMPONENTS — ASCII art with horizontal rules, no box borders ═══

const Viz1 = memo(function Viz1({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  // Phase 0: The Problem
  if (phase === 0) return (
    <Diagram color="#ef4444">
{`THE PROBLEM: an on-chain order book needs two things at once
${'━'.repeat(74)}
  1. SORTED ACCESS ── find the best bid/ask instantly
  2. TIME PRIORITY ── at the same price, first order gets filled first

  Standard BSTs can't handle duplicate prices efficiently.
  Regular queues can't give fast price-range lookups.
  Hash maps? Fast lookup, but no ordering.
  Red-black trees? 2x the height of AVL = more gas on Aptos.

  Econia's answer: a HYBRID ── AVL tree + doubly linked list
  One structure that solves BOTH problems.`}
    </Diagram>
  );
  // Phase 1: How It Works
  if (phase === 1) return (
    <div>
      <Diagram color="#b91c1c">
{`THE AVL QUEUE ── AVL tree for prices, linked list for time priority
${'━'.repeat(74)}
  BID SIDE (descending price order):

              100 (best bid)
             ╱       ╲
           98         102
          ╱  ╲       ╱   ╲
        95    99   101    103

  Each price node holds a doubly-linked FIFO queue:

    Price 100 → [Order A (earliest) ↔ Order B ↔ Order C (newest)]
    Price 98  → [Order D ↔ Order E]
    Price 95  → [Order F]

  HOW MATCHING WORKS:
    1. Best price = root of AVL tree ────────────── O(1)
    2. Best order = head of linked list at that price ── O(1)
    3. Match & dequeue from list head ───────────── O(1)
    4. If list empties → remove node, rebalance ─── O(log n)

  ALL IN ONE TRANSACTION. No crank. No second step. Atomic.
  ⚡ One of only 3 crankless on-chain CLOBs ever (+ Phoenix, Manifest)`}
      </Diagram>
    </div>
  );
  if (phase === 1) return (
    <Diagram color={s > 0.5 ? '#ef4444' : '#94a3b8'}>
{`ECONIA LIMITATIONS
${'─'.repeat(74)}

  ✗ CAPACITY: 16,383 orders per side
    14-bit node IDs -> max 2^14 - 1 = 16,383 per type
    Tree height 18 -> involuntary EVICTION of lowest-priority order

  ✗ SPOT ONLY: no perps, no margin, no leverage
    No native funding rates, liquidation, or auto-deleveraging

  ✗ INTRA-MARKET CONTENTION: single AVL queue per side
    All BTC/USD bid makers contend for the same data structure

  ✗ GAS: linear in fill count, no work budgets
    Deep taker order -> O(n) state mutations -> gas limit risk

  ✗ ATOMIC = GAS BOMB: match + settle + fees all in one TX

${'─'.repeat(74)}
  Econia (Aptos):  16,383 orders   $500M volume    ARCHIVED
  Phoenix (Solana): unlimited       $75B+ volume    ACTIVE
${'─'.repeat(74)}`}
    </Diagram>
  );
  return (
    <Diagram color="#10b981">
{`AIP-120: B+ TREE · WHAT CHANGED AND WHY IT MATTERS
${'━'.repeat(74)}

THE SWITCH      ╢  Econia: AVL tree · data at every node · rebalances on insert
                ║  AIP-120: B+ tree · data only in leaves · inner nodes = pure index
                ║  leaf split = amortized O(1) · no rotation cascade · flat gas cost

CAPACITY        ╢  Econia: 16,383 order cap · 14-bit node IDs · hard ceiling
                ║  B+ tree: leaf nodes split dynamically when full · no ceiling
                ║  1,000 MMs × 20 levels × 2 sides = 40,000 orders · no overflow

PARALLELISM     ╢  Block-STM runs txs in parallel threads, replays on conflict
                ║  Econia: every insert touches root + all ancestors → contention
                ║  AIP-120: ask@50 and bid@100 live in separate leaf storage slots
                ║  different slots = no conflict · two MMs can refresh simultaneously

GAS CONTROL     ╢  reuse_slots: cancelled slots stay allocated · no realloc spike
                ║  allocate_spare: pre-warm N slots before first expensive write
                ║  batch_replace 20 orders: 677 gas = 34 gas/order amortized
                ║  20 standalone cancel+place: ~1,560 gas · amortization saves 56%

ZERO UPKEEP     ╢  0 custom tree code · entire B+ tree lives in Aptos stdlib
                ║  no rotation logic to audit · bytecode: 30,858B → 13,144B (-57%)
                ║  VM team ships B+ optimizations · Decibel absorbs them for free
                ╚══════════════════════════════════════════════════════════════════

  -57% bytecode while adding: bulk orders · TWAP execution · dead man's switch · pre-cancel
  AVL rebalance: O(log n) unpredictable gas · B+ leaf split: amortized O(1) flat gas`}
    </Diagram>
  );
});

const Viz2 = memo(function Viz2({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <div>
      <Diagram color="#6b7280">
{`HOW ECONIA MATCHES: everything in ONE transaction
${'━'.repeat(74)}

  You submit an order. In that SAME transaction:

    1. FIND BEST PRICE ──── walk the AVL tree to the best bid/ask
    2. FILL THE ORDER ───── transfer coins directly: your quote for their base
    3. CHECK SELF-TRADE ─── if you're matching against yourself: cancel one side
    4. CHARGE FEES ──────── split between protocol, integrator (7 tiers), maker
    5. UPDATE THE BOOK ──── post unfilled remainder as a resting limit order
    6. EMIT EVENTS ──────── on-chain proof of every fill

  When you call swap coins, coins go in, coins come out.
  That's it. No waiting. No second step. No crank.

  This is what made Econia special: ATOMIC COMPOSABILITY.
  Any smart contract could call swap coins and get instant settlement.

${'━'.repeat(74)}
  ⚡ One of only 3 exchanges that ever achieved this (with Phoenix on Solana)`}
      </Diagram>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <Diagram color="#059669">
{`✓ Atomic: submit -> match -> settle -> done
✓ No MEV from delayed matching
✓ swap coins composable: coins in, coins out`}
        </Diagram>
        <Diagram color="#ef4444">
{`✗ Deep book walk -> gas O(n) with fill count
✗ Can't handle perp complexity in one TX
✗ Liquidation cascade = transaction abort`}
        </Diagram>
      </div>
      {s > 0.5 && <Diagram color="#374151">{CHARTS.atomicGas}</Diagram>}
    </div>
  );
  if (phase === 1) return (
    <div>
      <Diagram color="#3b82f6">
{`AIP-120: ASYNC QUEUE + PERMISSIONLESS CRANK
${'━'.repeat(74)}

  PENDING QUEUE   BigOrderedMap<RequestKey, PendingRequest>
  key: (time: u64, priority: u8, tie_breaker: u128)

  P0  BackstopLiquidation  0xaf3d..  BTC/USD  ← liquidation (urgent)
  P0  MarginCall           0x3b91..  ETH/USD  ← margin call
  P0  CheckADL             0x____..  BTC/USD  ← auto-deleverage check
  P2  TakerOrder           0xc1e7..  BTC/USD  ← taker sell 0.5 BTC
  P2  TakerOrder           0xd7a2..  SOL/USD  ← taker buy 100 SOL
  P2  TwapSlice            0x92f0..  APT/USD  ← TWAP T3/6 executing
  P2  ContinuedOrder       0x55b8..  ETH/USD  ← partial fill cont.

                             ▼
  process_perp_market_pending_requests(market, work_units)

  → PERMISSIONLESS: anyone can call this function
  → Pops front, processes up to the configured match limit per call
  → Multiple calls drain full queue ── no single-TX gas bomb
  → tie_breaker = monotonically_increasing_counter()`}
      </Diagram>
      {s > 0.4 && <Diagram color="#374151">{CHARTS.queuePriority}</Diagram>}
    </div>
  );
  const done = Math.min(5, Math.round(s * 6));
  const checks = [
    'validate taker margin ─────────────── sufficient collateral?',
    'validate maker margin ─────────────── still solvent after fill?',
    'execute at MAKER price ────────────── taker gets improvement',
    'commit positions ──────────────────── update both accounts',
    'distribute fees + TP/SL ───────────── trading + builder + referral',
  ];
  return (
    <div>
      <Diagram color={done >= 5 ? '#10b981' : '#374151'}>
{`settle_trade() ── 1 of 9 clearinghouse callbacks
${'━'.repeat(74)}

${checks.map((c, i) => `  ${i < done ? '✓' : '○'} ${c}`).join('\n')}

  Fills: ${done}/5     ${done >= 5 ? '→ STOP_MATCHING (margin exhausted)' : '→ continuing...'}`}
      </Diagram>
      {s > 0.3 && <Diagram color="#374151">{CHARTS.callbacks}</Diagram>}
      {s > 0.6 && (
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <Diagram color="#6b7280">
{`Self-trade → cancels MAKER (not taker)
Orders execute at MAKER's price`}
          </Diagram>
          <Diagram color="#ef4444">
{`⚠ Anyone calls crank → controls timing
⚠ This enables sandwich attacks`}
          </Diagram>
        </div>
      )}
    </div>
  );
});

const Viz3 = memo(function Viz3({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <Diagram color="#374151">
{`TESTNET: TWO SEPARATE CONTRACTS
${'─'.repeat(74)}

  0x1b3f.. (AIP-120 ORDERBOOK)       0x9f83.. (DECIBEL PERPS)
  ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄       ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
  ◆ order_book                        ◆ perp_engine
  ◆ order_placement                   ◆ clearinghouse_perp
  ◆ market_types              <-8->   ◆ vault
  ◆ single_order_book         cbs     ◆ liquidation
  ◆ price_time_index                  ◆ accounts_collateral
  ◆ dead_mans_switch                  ◆ oracle

  27 modules · 116KB                  51 modules · 159KB

${'─'.repeat(74)}
  18 modules contain hard-coded refs to 0x1b3f..
  cross-contract call on EVERY order: settle · validate · place · cleanup`}
    </Diagram>
  );
  if (phase === 1) return (
    <Diagram color="#10b981">
{`ABSORPTION: Jan 21, 2026
${'─'.repeat(74)}

  0xd0b2.. (UNIFIED)    57 modules · ZERO external references

  INLINED INTO EXISTING MODULES:
  ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
    async_matching_engine .......... +4,045 bytes
    perp_engine .................... +2,710 bytes
    perp_positions ................. +4,340 bytes
    clearinghouse_perp ............. +3,122 bytes
    order_placement ................ +2,887 bytes

  ✓ No more cross-contract calls
  ✓ Full upgrade control over matching logic
  ✓ Callback architecture preserved internally`}
    </Diagram>
  );
  if (phase === 2) {
    const mods = Math.min(8, Math.round(s * 10));
    const names = ['order_book', 'perp_engine', 'vault', 'liquidation', 'oracle', 'accounts', 'async_match', 'fees'];
    return (
      <Diagram color="#059669">
{`RE-MODULARIZED: 77 modules
${'─'.repeat(74)}

${names.map((n, i) => `  ${i < mods ? '██' : '░░'} ${n}${i < mods ? '  ✓' : ''}`).join('\n')}

${'─'.repeat(74)}
  9 callback hooks connect orderbook -> perps clearinghouse`}
      </Diagram>
    );
  }
  return (
    <Diagram color="#10b981">
{`MAINNET LIVE: 0x50ead22a..dfdb06
${'═'.repeat(74)}

${s > 0.1 ? '  ◆ 78 modules             ◆ 362,728 bytes' : ''}
${s > 0.2 ? '  ◆ 162 entry functions     ◆ 15 markets' : ''}
${s > 0.3 ? '  ◆ $39.5M TVL             ◆ upgrade #11' : ''}
${s > 0.4 ? '  ◆ 6.1M tx/day            ◆ 45.2% of all Aptos gas' : ''}

${'─'.repeat(74)}
${s > 0.6 ? '  orderbook: byte-for-byte stable across 11 upgrades' : ''}
${s > 0.7 ? '  perp layer: rapidly evolving (v11 = isolated margin)' : ''}
${s > 0.8 ? '  source: aptos-labs/etna (PRIVATE repository)' : ''}
${'═'.repeat(74)}`}
    </Diagram>
  );
});

// Helper: reveal N lines of a pre-generated chart
function revealChart(chart, progress) {
  const lines = chart.split('\n');
  const visible = Math.min(lines.length, Math.round(progress * lines.length * 1.3));
  return lines.slice(0, visible).join('\n');
}

const Viz4 = memo(function Viz4({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <Diagram color="#374151">
{`BULK ORDERS -- atomic two-sided quote
${'─'.repeat(74)}

  BTC/USD Order Book Depth
${revealChart(CHARTS.orderBookDepth, s)}

${'─'.repeat(74)}
  Econia:  9 TXs x 22 gas = 198 gas · 9 round trips
  AIP-120: 1 TX  x 26 gas =  26 gas · 1 round trip`}
    </Diagram>
  );
  if (phase === 1) return (
    <Diagram color="#3b82f6">
{`TWAP -- time-sliced execution
${'─'.repeat(74)}

  Order: 3.0 BTC   Start: 14:00   Freq: 5min   End: 14:30

${revealChart(CHARTS.twapSlices, s)}

${'─'.repeat(74)}
  Native to async matching engine -- not a wrapper contract`}
    </Diagram>
  );
  if (phase === 2) {
    const alive = s < 0.65;
    return (
      <Diagram color={alive ? '#10b981' : '#ef4444'}>
{`DEAD MAN'S SWITCH -- MM liveness
${'─'.repeat(74)}

  keep_alive(market_id: 0, timeout: 30s)
  Status: ${alive ? '● ALIVE  --  847 resting orders valid' : '✕ EXPIRED  --  ALL ORDERS INVALIDATED'}

  HEARTBEAT MONITOR:
${alive ? CHARTS.heartbeatAlive : CHARTS.heartbeatDead}

  ${alive ? '✓ Timeout resets on each keep_alive() call' : '✕ cleanup_expired_orders() -> PERMISSIONLESS'}
  ${!alive ? '✕ Anyone can batch-cancel 100 orders at once' : ''}
  ${!alive ? '⚠ Griefing: brief keep_alive lapse -> entire book wiped' : ''}`}
      </Diagram>
    );
  }
  return (
    <Diagram color={s > 0.6 ? '#10b981' : '#374151'}>
{`PRE-CANCELLATION -- cancel before order arrives
${'─'.repeat(74)}

  TIMELINE:

  t=0ms     MM sends CANCEL(client_id: "abc-123")
             --> arrives instantly, stored in tracker

  t=500ms   ORDER(client_id: "abc-123") arrives
             --> book checks pre-cancellation tracker
             --> client_id "abc-123" FOUND
             --> ${s > 0.6 ? 'REJECTED ✗ -- never touches the book' : '...processing...'}

${s > 0.7 ? '  ✓ Eliminates 500ms cancel race condition' : ''}
${s > 0.8 ? '  ✓ Separate Table storage -> no Block-STM conflicts' : ''}
${s > 0.9 ? '  ✓ Econia had NONE of these four features' : ''}`}
    </Diagram>
  );
});

const Viz5 = memo(function Viz5({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <Diagram color="#374151">
{`APTOS MAINNET GAS -- WHO BURNS IT
${'─'.repeat(74)}

${revealChart(CHARTS.gasNetwork, s)}

${s > 0.7 ? '  45.2% -- single largest consumer on ALL of Aptos' : ''}`}
    </Diagram>
  );
  if (phase === 1) return (
    <Diagram color="#374151">
{`DECIBEL GAS BREAKDOWN
${'─'.repeat(74)}

${revealChart(CHARTS.gasBreakdown, s)}

${s > 0.7 ? '  6.1M transactions/day · 333M gas units · 333 APT ($3,370)' : ''}`}
    </Diagram>
  );
  return (
    <Diagram color="#ef4444">
{`AIP-141: 10x GAS PRICE INCREASE
${'─'.repeat(74)}

${revealChart(CHARTS.aip141, s)}

${s > 0.8 ? '  ⚠ Oracle updates alone: $9.15M/year after AIP-141' : ''}
${s > 0.9 ? '  Two paths: (A) batch all 15 market oracle updates into 1 tx  ·  (B) move oracle to native VM code (no gas charge)' : ''}`}
    </Diagram>
  );
});

const Viz6 = memo(function Viz6({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <Diagram color="#10b981">
{`OTTERSEC -- 4 AUDITS, 91 FINDINGS
${'─'.repeat(74)}

${revealChart(CHARTS.ottersec, s)}

${s > 0.5 ? '  0 CRITICAL · 3 HIGH · 27 MEDIUM · ALL RESOLVED' : ''}
${s > 0.7 ? '  Source: aptos-core (public) + aptos-labs/etna (private)' : ''}`}
    </Diagram>
  );
  if (phase === 1) return (
    <Diagram color="#374151">
{`OUR INDEPENDENT RESEARCH -- 12 FINDINGS
${'─'.repeat(74)}

${revealChart(CHARTS.findings, s)}

${s > 0.8 ? '  2 CRITICAL · 3 HIGH · 7 MEDIUM' : ''}`}
    </Diagram>
  );
  return (
    <Diagram color="#ef4444">
{`THE ADL REGRESSION
${'═'.repeat(74)}

  OtterSec: OS-DLQ-ADV-00 "Incorrect Loss Attribution in ADL"
  Severity: HIGH     Status: ✓ RESOLVED     Date: Feb 2026

${s > 0.3 ? '─'.repeat(74) : ''}

${s > 0.4 ? '  OUR V11 BYTECODE ANALYSIS (Mar 30, 2026):' : ''}

${s > 0.5 ? '    backstop_liquidator_profit_tracker.mv:' : ''}
${s > 0.5 ? '      BYTE-FOR-BYTE IDENTICAL to v10' : ''}

${s > 0.6 ? '    liquidation.mv:566 -- track_position_update():' : ''}
${s > 0.7 ? '      passes user is_long      (WRONG)' : ''}
${s > 0.7 ? '      should pass !is_long     (backstop direction)' : ''}

${s > 0.8 ? '    FIX WAS NEVER APPLIED' : ''}

${s > 0.9 ? '═'.repeat(74) : ''}
${s > 0.9 ? '  ⚠ Vault safety valve operates IN REVERSE' : ''}`}
    </Diagram>
  );
});

// ═══ COPY ═══
const T1 = [
  "Building a fully on-chain order book is one of the hardest problems in crypto. You need sorted access to find the best price instantly, and you need FIFO ordering so that at any given price level, the first order placed is the first one filled. Hash maps give you O(1) lookup but no ordering. Sorted arrays give you ordering but O(n) inserts. Red-black trees work but have 2x the height of AVL trees, meaning more storage reads and higher gas on Aptos. Econia invented a new hybrid data structure called the AVL queue to solve both problems in a single structure. It became one of only three exchanges to ever achieve fully atomic, crankless on-chain matching, alongside Phoenix and Manifest on Solana.",
  "The AVL queue is a self-balancing binary tree where each node represents a price level, and each price node contains a doubly linked list of orders in time-priority order. Finding the best price means reading the tree root, which is O(1). Finding the best order at that price means reading the list head, also O(1). Matching and removing that order is O(1) because you just dequeue from the list. Only when a list empties do you need to remove the tree node and rebalance, which is O(log n). Every tree node is bit-packed into a single u128 value, using all 128 bits with zero waste. On Aptos, 15 function calls cost the same gas as a single storage read, so Econia hand-inlined every bit operation. No function calls, no abstraction layers, just raw bit shifts. Dead nodes get recycled through an inactive stack instead of being deallocated, saving the expensive per-item creation cost. The result: 11,295 bytes of hand-rolled Move code across 9,064 lines in avl_queue.move. All matching happens in a single transaction with no crank and no second step.",
  "Econia hit hard limits. The 14-bit node IDs cap capacity at 16,383 orders per side, and when the AVL tree reaches its critical height of 18, it involuntarily evicts the lowest-priority resting order without the owner's consent. The protocol only supports spot trading with no perpetuals, no margin, and no leverage. Within a single market, all makers on the same side contend for the same AVL queue, so Block-STM parallelism only helps across different markets, not within one. Gas scales linearly with the number of fills, so a large taker order walking a deep book risks hitting the transaction gas ceiling. When Aptos needed a perpetuals engine with margin checks, funding rates, liquidation cascades, and auto-deleveraging, Econia's atomic single-transaction model could not handle the computational complexity.",
  "AIP-120 replaced the AVL queue with BigOrderedMap, a B+ tree from the Aptos standard library. It requires zero custom code because the framework team at Aptos Labs maintains and optimizes it. Capacity is unlimited because B+ tree leaf nodes automatically split and merge as they grow. There is no eviction. Under Block-STM, orders at different price levels land in different leaf storage slots and execute in parallel without conflicts. The orderbook configuration uses inner_degree=64 and leaf_degree=32 with rebalance_on_insert enabled, and supports reuse_slots plus allocate_spare_slots for predictable gas costs. Econia's core orderbook was 30,858 bytes across two modules. AIP-120's equivalent is 13,144 bytes across three modules, a 57% reduction in bytecode size, while adding bulk orders, TWAP, dead man's switch, and pre-cancellation that Econia never had.",
];
const K1 = ['avl','queue','bigorderedmap','econia','aip-120','bit-packed','evicted','16,383','framework','b+','parallel','block-stm','ceiling','capacity','crankless','phoenix'];

// ═══ S1.5: DECIBEL SPOTLIGHT ═══
const VizDecibel = memo(function VizDecibel({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <Diagram color="#10b981">
{`DECIBEL = AIP-120 ORDERBOOK + PERPETUALS ENGINE
${'━'.repeat(74)}

  The AIP-120 orderbook is a framework primitive ── part of Aptos itself.
  Decibel is the FIRST and ONLY exchange built on it.

  WHAT DECIBEL INHERITED FROM ECONIA'S VISION:
    ✓ Fully on-chain order matching ── no off-chain components
    ✓ Price-time priority CLOB ── same fairness guarantees
    ✓ Block-STM parallelism ── different markets run in parallel
    ✓ Sub-second finality ── trades settle in under 1 second

  WHAT DECIBEL ADDED:
    ✓ Perpetual futures ── margin, leverage, funding rates
    ✓ Unlimited order capacity ── BigOrderedMap vs 16K cap
    ✓ Bulk orders, TWAP, dead man's switch, pre-cancellation
    ✓ 9-callback clearinghouse ── generic book, pluggable settlement
    ✓ Async matching ── handles perp complexity without gas bombs
    ✓ $39.5M TVL ── real money, real trading, real volume`}
    </Diagram>
  );
  if (phase === 1) return (
    <Diagram color="#059669">
{`THE APTOS ADVANTAGE ── why this couldn't be built anywhere else
${'━'.repeat(74)}

  BLOCK-STM ── optimistic parallel execution
    Different markets execute concurrently. BTC/USD and ETH/USD
    never block each other. Decibel runs 6.1M tx/day because of this.

  MOVE LANGUAGE ── resource safety + linear types
    Assets can't be duplicated or lost. The compiler enforces it.
    No reentrancy attacks. No double-spend bugs. By construction.

  FRAMEWORK-LEVEL ORDERBOOK (AIP-120)
    The CLOB isn't a smart contract ── it's part of the chain itself.
    Optimized at the VM level. Gets faster with every Aptos upgrade.
    Sital Kedia (Aptos Founding Engineer) built it personally.`}
    </Diagram>
  );
  return (
    <Diagram color="#047857">
{`WHAT'S COMING ── the Aptos roadmap makes Decibel even more powerful
${'━'.repeat(74)}

  BLOCK-STM v2 ── next-gen parallel execution
    Even more parallelism for orderbook operations

  ZAPTOS ── sub-100ms latency
    Pipelining consensus for near-instant finality

  CONFIDENTIAL ASSETS (AIP-143)
    Encrypted balances on-chain. Trade without revealing your size.
    Twisted ElGamal + Bulletproofs ── zero-knowledge transfers.

  ARCHON ── fair ordering protocol
    MEV protection at the consensus layer
    Could eliminate the sandwich attack surface we documented

  ENCRYPTED MEMPOOLS
    Orders invisible until execution ── no front-running

  ORDERLESS TRANSACTIONS
    Gas abstraction ── users don't need APT to trade

  Decibel is positioned to absorb ALL of these upgrades because
  AIP-120 is a framework primitive, not a standalone contract.`}
    </Diagram>
  );
});

const TDecibel = [
  "Decibel is not just a replacement for Econia. It is the realization of everything Econia proved was possible, built directly into the Aptos framework by the same team that built the chain. The AIP-120 orderbook lives inside aptos-core itself, authored primarily by Sital Kedia, Aptos Founding Engineer and former Meta/Facebook tech lead. It gets optimized at the VM level and benefits from every Aptos framework upgrade automatically. Decibel is the first and only exchange built on this primitive, running 78 compiled modules across 362,728 bytes of deployed bytecode. It processes 6.1 million transactions per day, holds $39.5M in vault TVL, supports 15 perpetual markets with up to 40x leverage, and has generated over $986 million in cumulative trading volume since launching on February 25, 2026.",
  "Aptos gives Decibel capabilities that no other blockchain can offer. Block-STM is an optimistic parallel execution engine that lets different markets run concurrently. A trade on BTC/USD never blocks a trade on ETH/USD because they touch different storage slots. This is why Decibel can handle 6.1 million transactions per day on a general-purpose L1. The Move language enforces resource safety through linear types at compile time, meaning assets cannot be duplicated, lost, or double-spent. Reentrancy attacks are impossible by construction because Move does not allow recursive calls into mutable references. The framework-level orderbook means the matching engine is not a smart contract running on top of the VM. It is part of the VM itself, compiled and optimized alongside the core execution layer. The Aptos gas schedule directly accounts for orderbook operations, and future native code optimizations can make matching even cheaper without changing a single line of Decibel's application code.",
  "The Aptos roadmap will make Decibel significantly more powerful over the coming months. Block-STM v2 introduces deeper parallelism that benefits high-contention orderbook operations. Zaptos is a pipelining approach to consensus that targets sub-100ms transaction latency, bringing Aptos closer to centralized exchange speeds. Confidential Assets, defined in AIP-143, enable encrypted on-chain balances using Twisted ElGamal encryption and Bulletproof range proofs, allowing traders to execute transfers without revealing their position sizes to other participants. Archon is a fair ordering protocol being developed for the Aptos consensus layer that could provide MEV protection by enforcing ordering fairness at the validator level, potentially eliminating the sandwich attack surface that our security research documented. Encrypted mempools would make pending orders invisible to other participants until they are included in a block, removing front-running entirely. Orderless transactions provide gas abstraction so users do not need to hold APT to trade. Because AIP-120 is a framework primitive and not a standalone contract, Decibel will absorb every single one of these upgrades automatically with zero contract migration.",
];
const KDecibel = ['decibel','aip-120','framework','block-stm','move','parallel','zaptos','confidential','archon','encrypted','mev','sandwich','primitive','tvl','aptos'];

const T2 = [
  "Econia's matching was fully atomic and crankless. When you submitted an order, the matching function looped through the AVL queue head, filled at each price level, transferred coins between maker and taker in-place, assessed fees, posted any unfilled remainder to the book, and returned. All in one transaction. The swap coins function was beautifully composable: pass in base coins, get back quote coins, atomically settled. No external process needed to finalize anything. This was Econia's greatest achievement and what made it comparable to Phoenix on Solana. There was no MEV from delayed matching because there was nothing to delay. The trade was done the moment you submitted it.",
  "Decibel introduced a crank on purpose. Perpetual futures require margin validation, funding rate computation, liquidation cascades, position updates, and auto-deleveraging checks. All of that is too computationally expensive to fit in a single atomic transaction without hitting the gas ceiling. So AIP-120 decouples order placement from matching using an async pending queue. When you place a taker order, it enters a BigOrderedMap keyed by time, priority, and a monotonic tiebreaker counter. Liquidations receive priority 0, which means they always process before regular trades. Taker orders receive priority 2. A permissionless crank function pops entries from the front of the queue and processes them up to the configured match limit per call. Multiple crank calls can drain the full queue. This was the necessary tradeoff to support perpetuals on a fully on-chain CLOB.",
  "The crank invokes nine callback functions registered by Decibel's clearinghouse module. These nine callbacks handle settlement, order validation, bulk validation, maker placement, order cleanup, bulk cleanup, bulk placement, size reduction, and metadata serialization. If the clearinghouse signals to stop matching because a trader's margin is exhausted or a position is invalid, the matching loop halts immediately. Orders always execute at the maker's resting price, which means takers receive price improvement compared to their limit. Self-trade prevention cancels the maker side, not the taker. The critical security tradeoff is that the crank function is permissionless, meaning anyone can call it and control exactly when matching occurs. This is the foundation of the sandwich attack we documented in our security research, where an attacker triggers vault closing orders at predictable prices.",
];
const K2 = ['atomic','crankless','crank','permissionless','queue','callbacks','clearinghouse','priority','margin','liquidation','sandwich','composable','phoenix','taker','maker'];

const T3 = [
  "On testnet, Decibel imported the AIP-120 orderbook as an external dependency deployed at a separate contract address (0x1b3fa27b). Eighteen of Decibel's modules contained hard-coded bytecode references to this external address. The orderbook handled all matching logic and invoked Decibel's code through eight callback functions: settlement, validation, maker placement, cleanup, and four more. This was a clean architectural separation, but it meant cross-contract calls happened on every single order placement, adding latency and gas overhead.",
  "In January 2026, Decibel absorbed the orderbook into its own contract. The testnet v2 deployment at address 0xd0b2dd contained 57 modules with zero external bytecode references. The orderbook code was inlined directly into existing Decibel modules. The async matching engine module grew by 4,045 bytes, the perp engine grew by 2,710 bytes, and the positions module grew by 4,340 bytes. This eliminated all cross-contract call overhead and gave the Decibel team full upgrade control over the matching logic without depending on a separate deployment.",
  "By February's testnet v3, the orderbook was re-modularized. The 77-module deployment included 12 named orderbook modules published under Decibel's own package address, including the core order book, single order book, price-time index, bulk order book, and pending order book index. This restored clean internal boundaries while keeping everything in a single deployment unit. The nine-callback architecture survived this restructuring, connecting the generic orderbook framework to Decibel's perpetuals clearinghouse through the same function-pointer pattern.",
  "Mainnet launched on February 25, 2026 with 78 modules totaling 362,728 bytes of deployed bytecode. The contract is fully self-contained with zero references to any external address. The application code lives in a private repository at aptos-labs/etna, maintained by Aptos Labs engineers. The public orderbook framework lives in aptos-core under the Innovation-Enabling Source Code License. After eleven on-chain upgrades, the core orderbook modules remain byte-for-byte identical to the initial deployment, while the perpetuals layer has evolved rapidly, adding isolated margin, withdrawal rate limiting, and batch oracle updates in version 11 alone.",
];
const K3 = ['absorbed','external','inlined','callback','re-modularized','mainnet','78','362,728','self-contained','byte-for-byte','stable','etna','private','aptos-core'];

const T4 = [
  "Bulk orders let market makers post bids and asks at multiple price levels in a single atomic operation. Four vectors define the entire two-sided quote: bid prices, bid sizes, ask prices, and ask sizes. On Econia, a market maker quoting seven price levels needed to submit seven separate transactions, each costing 22 gas and requiring its own round trip. On AIP-120, the entire quote is processed as one unit. Validation, placement, and margin checks happen once, not per-level. A single bulk order costs 26 gas total. This is why Decibel's market makers submit 1.5 million bulk order transactions per day, accounting for 27.5% of all Decibel activity and making it the single most-called function on the protocol.",
  "TWAP orders split a large order into time-sliced sub-orders to minimize market impact. You specify a start time, frequency in seconds, and end time. The async matching engine automatically schedules each slice as a pending request at the specified interval. Each slice enters the queue as a regular taker order and matches at the best available price at execution time. This is native to the matching engine itself, not a wrapper contract or external scheduler. If a slice rounds to zero size due to integer math, the TWAP skips that slice and continues with the next one. The entire TWAP lifecycle, including scheduling, execution, and partial fill continuation, runs through the same async queue as regular orders.",
  "The dead man's switch enforces market maker liveness to prevent ghost liquidity from crashed or abandoned bots. Traders call the keep-alive function with a configurable timeout to maintain an active session. If the timeout expires without renewal, every order placed during that session is automatically invalidated. The cleanup function is permissionless, meaning anyone can call the cleanup function to cancel up to 100 stale orders for any account. This creates a deliberate griefing surface: if a market maker's keep-alive lapses for even a brief moment, any external party can batch-cancel their entire resting book. The minimum keep-alive duration is configurable per market by the protocol admin.",
  "Pre-cancellation lets you cancel an order before it even arrives on-chain. You submit a cancel request keyed by a client order ID. When the order transaction eventually lands and the book tries to place it, it checks the pre-cancellation tracker first and rejects the order immediately if a matching ID is found. This eliminates the roughly 500-millisecond race condition between when a market maker sees their order confirmed and when they can submit a cancel. The pre-cancellation tracker is stored in a separate Table from the order book specifically to avoid storage slot conflicts under Block-STM, ensuring that pre-cancel and order-place transactions can execute in parallel without contention.",
];
const K4 = ['bulk','twap','dead','switch','pre-cancellation','atomic','market','makers','cleanup','griefing','500ms','race','native','block-stm','liveness'];

const T5 = [
  "Decibel consumes 45.2% of all Aptos mainnet gas, making it the single largest gas consumer on the entire network. That translates to 333 million gas units per day across 6.1 million transactions, costing 333 APT or approximately $3,370 at current prices. Oracle price updates from Chainlink and the internal oracle fire roughly once per second for each of the 15 supported markets. These oracle transactions alone account for 74.4% of Decibel's total gas consumption, which means oracle updates represent approximately one-third of all gas burned on the entire Aptos blockchain.",
  "The per-transaction efficiency is remarkable despite the volume. A bulk order placement costs only 26 gas units. A single limit order costs between 22 and 116 gas depending on whether it includes take-profit or stop-loss attachments. Processing the matching engine crank costs 14 gas. Processing a collateral withdrawal costs just 7 gas, the cheapest recurring operation on the protocol. The bottleneck is not per-operation cost but raw volume. The protocol generates 3.4 million oracle transactions per day, 2 million trading transactions including bulk orders and single orders, and 700,000 crank calls to process the matching queue. The top five wallet addresses account for 89.1% of all transactions, representing the oracle bot, cranker, and three market maker bots.",
  "AIP-141 is a governance proposal to increase the gas unit price from 100 to 1,000 octas, a tenfold increase. For Decibel, this means daily operating costs jump from $3,370 to $33,700. Annual cost rises to $12.3 million. Oracle updates alone would cost $9.15 million per year. This creates enormous economic pressure to fundamentally rethink oracle infrastructure. The most likely responses are batching oracle updates across all 15 markets into fewer transactions, reducing update frequency from once per second to once per few seconds, or moving oracle price computation to native Aptos framework code that bypasses the gas metering system entirely. The AIP-120 architecture was designed with exactly this kind of optimization path in mind.",
];
const K5 = ['45.2%','333','6.1','million','oracle','74.4%','26','14','7','gas','aip-141','10x','$33,700','$12.3','batch','native','octas'];

const T6 = [
  "OtterSec, one of the leading blockchain security firms, audited four separate components between October 2025 and February 2026. The AIP-120 orderbook received 20 findings. The perpetuals exchange received 47 findings. The liquidation and vaults module received 17 findings. The predeposit system received 7 findings. Grand total: 91 findings across more than 75 pages of audit reports. Zero were rated critical severity. Three were rated high. Twenty-seven were rated medium. All 91 findings were marked as resolved. The audited code lives in two repositories: the public aptos-labs/aptos-core for the orderbook framework, and the private aptos-labs/etna for the exchange application layer. The same two lead auditors, Bartlomiej Wierzbinski and Dimitri Shishniashvili, worked on all four engagements.",
  "Our independent security research found 12 vulnerabilities not present in OtterSec's reports. Two are rated critical: permissionless crank functions that allow anyone to control matching timing, and predictable vault closing orders with hardcoded 2% slippage on the public order book. Three are rated high: vault-backstop coupling where the protocol vault and backstop liquidator share the same account creating reflexive risk, deposit-redeem asymmetry with 3-day lockups on deposits but instant redemptions, and the ADL unrealized PnL direction inversion. Seven are rated medium, including three new findings from the v11 isolated margin feature: a margin check bypass when transferring collateral from cross to isolated positions, a global rate limit that can be exhausted via multiple subaccounts, and an admin callback that can censor pending withdrawals.",
  "The ADL direction bug is our most significant finding because it reveals a gap between audit resolution and actual deployment. OtterSec independently discovered the same issue and labeled it OS-DLQ-ADV-00, Incorrect Loss Attribution in ADL, rated HIGH severity, and marked it as RESOLVED in their February 2026 report. However, our bytecode analysis of the v11 mainnet deployment on March 30, 2026 proves that the backstop profit tracker module is byte-for-byte identical to v10. The position tracking call in the liquidation module at line 266 still passes the liquidated user's is_long direction instead of the backstop's actual direction. The fix was either never applied or regressed during a subsequent deployment. The practical impact is that the vault's only automated safety valve against insolvency operates with an inverted trigger condition, meaning it fails to fire when the backstop is losing money and fires unnecessarily when the backstop is profiting.",
];
const K6 = ['ottersec','91','critical','12','permissionless','slippage','adl','direction','byte-for-byte','regression','resolved','insolvency','reverse','backstop','v11'];

// ─── Section 08: Dropset ────────────────────────────────────────────────────

const Viz7 = memo(function Viz7({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <div>
      <Diagram color="#374151">
{`DROPSET — ECONIA'S FOUNDER RETURNS TO HIS ORIGINAL VISION: SPOT
${'━'.repeat(74)}

  BATCH REPLACE (1 transaction):          QUOTE INTENT (2 transactions):
  ─────────────────────────────           ──────────────────────────────
  cancel ALL resting orders               tx1: submit_intent
      ↓                                       → writes ONLY to your own addr
  post 10 bids + 10 asks                      → no order book write
      ↓                                       → multiple makers: parallel ✓
  DONE. One round trip.
                                          tx2: execute_own_intent
  Solana equivalent: BatchReplace             → atomic cancel-all + re-post
  Aptos: batch_replace_v2()                   → 430 gas. Done.

${'━'.repeat(74)}
  Swap (taker): pull FA from wallet → sweep book → deliver output
  1 transaction. No deposit tx. No withdraw tx. No crank.`}
      </Diagram>
    </div>
  );
  if (phase === 1) return (
    <Diagram color="#374151">
{`GAS — LIVE APTOS TESTNET (warm state, APT = $8.50, 100 octas/gas unit)
${'━'.repeat(74)}
  Operation                Gas units    USD cost     Notes
  ──────────────────────────────────────────────────────────────────────
  post_bid (warm book)        78 gas    $0.00066     cheapest place op
  cancel_bid                  77 gas    $0.00065     cheapest cancel
  submit_intent               58 gas    $0.00049     parallel-safe staging
  swap sweep 1 level         187 gas    $0.00159     1 tx, no deposit/withdraw
  swap sweep 10 levels       268 gas    $0.00228     +81 gas for 9 extra fills
  batch_replace × 10 pairs   677 gas    $0.00576     full ladder in 1 tx

${revealChart(CHARTS.dropsetGas, s)}

${s > 0.85 ? '  ← 58 gas to stage · 268 gas to sweep 10 levels · 677 gas for full ladder refresh' : ''}`}
    </Diagram>
  );
  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Diagram color="#ef4444">
{`AMM SWAP — what you actually pay
${'─'.repeat(36)}
  Input: 10 ETH

  Pool price:   $3,000
  Actual fill:  $2,920 avg
  Slippage:     80 bps = $800
  on a $30,000 trade

  100 trades/day:
  → $80,000/day in slippage
  → $29M/year leakage

  And you can be sandwiched.
  Flash loan + mempool visibility
  = your trade is the exit.`}
        </Diagram>
        <Diagram color="#10b981">
{`CLOB LIMIT ORDER — what you get
${'─'.repeat(36)}
  Post: sell 10 ETH @ $3,000

  Fill:     $3,000.00 exactly
  Slippage: 0 bps = $0
  on a $30,000 trade

  100 fills/day:
  → $0/day in slippage
  → $0/year leakage

  Cannot be sandwiched.
  Price locked at post-time.
  No mempool footprint to exploit.`}
        </Diagram>
      </div>
      {s > 0.5 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Diagram color="#374151">
{`CLOB vs AMM — the real comparison
${'━'.repeat(74)}
  Speed?       IDENTICAL — same chain, same block, same consensus
  Gas?         Both sub-cent — not the differentiator
  Price?       CLOB wins: 0 slippage vs 10–200 bps on AMMs  ← this is the moat
  MEV?         CLOB wins: post-only = no sandwich surface
  IL risk?     CLOB wins: no impermanent loss for makers`}
          </Diagram>
        </motion.div>
      )}
    </div>
  );
});

const T7 = [
  "Alex built Econia — one of only three fully atomic, crankless on-chain CLOBs ever built alongside Phoenix and Manifest on Solana. Dropset is his fourth. When Aptos Labs iterated on the data structure and Decibel launched on top of it, everything they added — the async queue, margin checks, funding rates, liquidation cascades, auto-deleveraging, TWAP execution — was the machinery required to run leverage trading. The AIP-120 BigOrderedMap framework handles the orderbook; the perpetuals engine sits on top. None of that complexity applies to spot. Spot was always atomic; Econia proved it. And every edge case from the previous section — the permissionless crank, the sandwich attack surface, the ADL regression — exists because of that perpetuals layer, not despite good engineering. Dropset is Alex returning to his original vision, stripped of it. Where Decibel added the async queue because perpetuals require it, Dropset keeps spot matching fully atomic. A taker swap pulls fungible assets from a wallet, sweeps the order book, and delivers the output — all in one transaction, no crank, no second step. For market makers, the batch replace instruction cancels the entire resting book and posts fresh bids and asks — up to ten on each side — in a single atomic operation. The two-phase QuoteIntent goes further: a staging transaction writes the new quotes only to the maker's own address, then an execution transaction does the full atomic cancel-and-replace. The staging step never touches the order book, so multiple market makers can stage their next refresh in parallel without any Block-STM conflict.",
  "The gas numbers on live Aptos testnet tell the story clearly. Placing a resting order costs 78 gas — roughly $0.00066. Canceling costs 77 gas. A full ten-pair batch replace costs 677 gas, or $0.0058. Sweeping ten resting orders in an atomic swap costs 268 gas — $0.0023. The QuoteIntent staging transaction is the cheapest operation in the system at 58 gas, because it only writes to the maker's own address and never touches the shared order book. These numbers come from a key architectural decision: Dropset uses SmartTable rather than the standard Table for all order storage. The standard Table creates a new global storage item for every single order at approximately 4,500 gas per write — the obvious choice would have been 58 to 120 times more expensive on the hot path. SmartTable modifies existing storage buckets instead, costing around 77 gas per standalone operation. Batch replace amortizes the fixed transaction overhead across all twenty orders in one call, which is why the per-order cost drops to around 34 gas — less than half a standalone place. The figures came from real transactions submitted to Aptos testnet, measured directly from confirmed transaction responses. The marginal cost of sweeping nine extra levels — going from one fill to ten fills — is only 81 additional gas units.",
  "The CLOB's advantage over an AMM is not speed. Aptos mainnet P50 confirmation runs 650 to 700 milliseconds — not the often-cited 150 milliseconds. A CLOB swap and an AMM swap both wait for the same validators, the same consensus, the same block. They are identical in latency. The real moat is price quality. Resting limit orders fill at exactly the posted price — zero slippage, by definition. An AMM swap on a thin pool carries 10 to 200 basis points of slippage. On a $30,000 trade at 80 basis points, that is $800 per trade. At 100 trades per day, the annual leakage is $29 million. Post-only limit orders cannot be sandwiched. An AMM swap has a visible mempool signature that front-runners exploit with flash loans. A CLOB resting order is priced at post-time, not fill-time, and there is no profitable sandwich vector. Market makers carry no impermanent loss — they post exact spreads, receive exact fills, and manage bounded known risk.",
];
const K7 = ['dropset','alex','econia','atomic','batch','replace','quotedintent','parallel','staging','smarttable','78','677','268','58','120','slippage','sandwich','impermanent','post-only','650','700'];

// ─── Section 09: The Blueprint ──────────────────────────────────────────────

const Viz8 = memo(function Viz8({ phase, sub }) {
  const s = Math.min(1, sub * 1.5);
  if (phase === 0) return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Diagram color="#10b981">
{`DECIBEL PERPS  ✓ LIVE
${'─'.repeat(34)}
  ✓ BigOrderedMap (B+ tree)
  ✓ Unlimited order capacity
  ✓ Async queue + crank
  ✓ Margin / leverage / perps
  ✓ Liquidation cascades
  ✓ Dead man's switch
  ✓ Pre-cancellation
  ✓ TWAP execution
  ✓ $39.5M TVL, 6.1M tx/day
  ✓ 15 markets, 40x leverage`}
        </Diagram>
        <Diagram color="#ef4444">
{`DECIBEL SPOT   ✗ NOT YET
${'─'.repeat(34)}
  ✗ No spot market_order
  ✗ No batch_replace instruction
  ✗ No QuoteIntent staging
  ✗ No post-only mechanics
  ✗ No atomic single-tx fills
  ✗ Async crank not needed
     (but would be inherited)
  ✗ No native maker refresh
  ✗ Composability gap`}
        </Diagram>
      </div>
      {s > 0.5 && (
        <Diagram color="#374151">
{`WHAT NONE OF THEM HAVE TOGETHER — YET
${'━'.repeat(74)}
  Econia    ✓ atomic matching   ✗ unlimited capacity   ✗ batch_replace
  Decibel   ✓ unlimited depth   ✓ framework            ✗ atomic spot
  Dropset   ✓ atomic spot       ✓ batch_replace        ✗ B+ tree depth

  The ideal spot CLOB needs all three. Decibel is closest.`}
        </Diagram>
      )}
    </div>
  );
  if (phase === 1) return (
    <Diagram color="#374151">
{`THE BEST OF BOTH WORLDS
${'━'.repeat(74)}

${revealChart(CHARTS.spotSynthesis, s)}

${s > 0.9 ? '  Decibel has the structure. Dropset has the mechanics. Three instructions close the gap.' : ''}`}
    </Diagram>
  );
  if (phase === 2) return (
    <Diagram color="#374151">
{`THREE ADDITIONS TO DECIBEL'S AIP-120 FRAMEWORK
${'━'.repeat(74)}

  STEP 1 — spot_market_order instruction
    Pull FA from taker's primary store
    Walk BigOrderedMap ask/bid side atomically
    Fill + settle each level in same transaction
    Return output to same session
    NO CRANK REQUIRED for spot

  STEP 2 — native batch_replace instruction
    Accept: bid_prices[], bid_sizes[], ask_prices[], ask_sizes[]
    Cancel ALL existing resting orders for caller (atomic)
    Post new set in same transaction
    1 round trip = full ladder refresh

  STEP 3 — QuoteIntent staging layer
    submit_intent: writes only to maker's own address
                   zero BigOrderedMap writes
                   Block-STM transparent → makers stage in parallel
    execute_own_intent: full atomic cancel-and-replace
                        single transaction, single round trip

${'━'.repeat(74)}
  Decibel already has: data structure  ✓  security primitives  ✓  framework  ✓
  The spot orderbook is three instructions away.`}
    </Diagram>
  );
  return (
    <Diagram color="#374151">
{`THE COMPLETE PICTURE
${'━'.repeat(74)}

${revealChart(CHARTS.fullPicture, s)}`}
    </Diagram>
  );
});

const T8 = [
  "Decibel runs the most sophisticated perpetuals engine ever built on Aptos. Spot is a natural extension — structurally simpler in every way: no margin checks, no funding rates, no liquidation cascades, no auto-deleveraging. The async queue was introduced because perpetuals require it, not because matching requires it. A spot taker order is fully atomic: fungible assets in, fungible assets out, one transaction, no crank, no second step. This is what Econia already proved. Eliminating the crank also has a specific security consequence: the permissionless crank documented as a critical vulnerability in the previous section — the mechanism that lets any external party control matching timing and run predictable sandwich attacks on vault orders — does not exist in an atomic spot design. Spot fills settle immediately or they do not settle at all. There is no window to exploit. A spot orderbook built on AIP-120 matches atomically: no MEV from delayed settlement, full composability — any contract can call in and receive final settlement in the same transaction.",
  "The ideal spot orderbook already exists in two pieces. From Dropset: atomic single-transaction fills with no crank, batch replace as a native protocol primitive, two-phase QuoteIntent for parallel market maker staging, post-only order mechanics enforced at the protocol level, and gas discipline on the hot path — sub-100 gas for place and cancel. From Decibel's AIP-120 framework: the BigOrderedMap B+ tree with unlimited order capacity and no eviction, Block-STM leaf-level parallelism across different price levels, the framework-maintained data structure that improves with every Aptos upgrade automatically, the dead man's switch for market maker liveness, and the pre-cancellation tracker that eliminates the 500-millisecond cancel race. Neither design alone is complete. Together they cover every requirement.",
  "Three concrete additions to Decibel's existing AIP-120 framework deliver a complete spot orderbook. A spot market order instruction pulls fungible assets from the taker's primary store, walks the BigOrderedMap atomically, fills and settles each level in the same transaction — no crank required. A native batch replace instruction accepts vectors of bid prices, bid sizes, ask prices, and ask sizes, atomically cancels all resting orders for the caller, and posts the new set in the same transaction — one round trip for a full ladder refresh. A QuoteIntent staging layer lets market makers submit a staging transaction that writes only to their own address with zero BigOrderedMap writes, making it Block-STM transparent and allowing multiple makers to stage simultaneously, followed by an atomic execute transaction that does the full cancel-and-replace. Pre-cancellation, the dead man's switch, and Block-STM leaf parallelism are already in Decibel's framework — nothing additional needs to be built. The spot orderbook is three instructions away. The team that runs both perpetuals and atomic spot on the same AIP-120 infrastructure owns the complete on-chain CLOB stack on Aptos. No competitor can match that depth.",
  "Every discovery in this deck traces back to one insight: the matching engine and the application logic on top of it are separable. Econia proved atomic matching was possible on Aptos. AIP-120 made it a framework primitive. Decibel proved you could run a full perpetuals exchange on that primitive. Dropset proved you could run atomic spot with batch primitives at sub-100 gas. None of them have all three together. The team that adds spot_market_order, batch_replace, and QuoteIntent to Decibel's existing infrastructure runs the most complete on-chain CLOB stack ever deployed on any chain. Unlimited BigOrderedMap depth. Atomic fills. Parallel market maker staging. No crank. No MEV surface. Four audits of security coverage. Framework-maintained forever. No competitor combines all of this in one protocol.",
];
const K8 = ['spot','atomic','crank','sandwich','batch','replace','quotedintent','staging','parallel','three','instructions','bigorderedmap','block-stm','smarttable','framework','mev','depth'];

// ═══ GENERIC SECTION ═══
function S({ num, tag, title, phases, texts, keywords, Viz, heights = '600vh', phaseCount }) {
  const pc = phaseCount || phases.length;
  return (
    <ScrollSection height={heights} phaseCount={pc}>
      {(p) => {
        const phase = Math.min(pc - 1, Math.floor(p * pc));
        const rawSub = (p * pc) % 1;
        const sub = rawSub < 0.15 ? 0 : Math.min(1, (rawSub - 0.15) / 0.75);
        const qSub = Math.round(sub * 20) / 20;
        const revealed = Math.floor(Math.min(1, sub * 1.4) * (texts[phase] || '').split(/\s+/).length);
        const currentTitle = Array.isArray(title) ? (title[phase] || title[0]) : title;
        return (
          <div style={{ maxWidth: 1400, margin: '0 auto', width: '100%' }}>
            <SectionHead num={num} label={tag} title={currentTitle} />
            <div style={{ padding: '0 clamp(8px, 3vw, 20px)' }}><Viz phase={phase} sub={qSub} /></div>
            <PhaseBar labels={phases} active={phase} sub={qSub} />
            <div style={{ padding: '14px 20px 0' }}><FireText text={texts[phase] || ''} revealed={revealed} keywords={keywords} /></div>
          </div>
        );
      }}
    </ScrollSection>
  );
}

// ═══ APP ═══
export default function App() {
  const [dark, setDark] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTheme = params.get('theme');
    if (urlTheme === 'dark') return true;
    if (urlTheme === 'light') return false;
    try { return localStorage.getItem('theme') === 'dark'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
    const url = new URL(window.location.href);
    url.searchParams.set('theme', dark ? 'dark' : 'light');
    window.history.replaceState(null, '', url.toString());
  }, [dark]);
  const th = dark ? THEMES.dark : THEMES.light;
  return (
    <ThemeContext.Provider value={th}>
    <div style={{ background: th.bg, color: th.text, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", WebkitOverflowScrolling: 'touch', transition: 'background 0.3s, color 0.3s' }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,800;1,400&display=swap" rel="stylesheet" />
      {/* Theme toggle */}
      <button
        onClick={() => setDark(d => !d)}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        style={{
          position: 'fixed', top: 16, right: 16, zIndex: 9999,
          width: 36, height: 36, borderRadius: '50%', cursor: 'pointer',
          border: `1px solid ${dark ? '#333333' : '#e5e7eb'}`,
          background: dark ? '#222222' : '#f9f9f9',
          color: dark ? '#f0f0f0' : '#1a1a1a',
          fontSize: 18, lineHeight: 1,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: dark ? 'inset 0 1px 0 0 rgba(255,255,255,0.02), 0 0 0 rgba(0,0,0,0.25)' : '0 1px 4px rgba(0,0,0,0.06)',
          transition: 'background 0.3s, color 0.3s, border-color 0.3s',
        }}
      >{dark ? '\u2600' : '\u263E'}</button>
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '60px 24px 40px', maxWidth: 1400, margin: '0 auto' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 20 }}>
          <span style={{ background: 'linear-gradient(135deg, #ff6b35, #f59e0b)', color: '#fff', padding: '4px 12px', borderRadius: 4, fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.15em' }}>Research</span>
          <span style={{ fontSize: 11, color: th.textDim, fontWeight: 500 }}>Econia → AIP-120 → Decibel → Spot</span>
        </div>
        <h1 style={{ fontFamily: SERIF, fontSize: 'clamp(32px, 8.5vw, 52px)', fontWeight: 600, lineHeight: 1.1, letterSpacing: '-0.03em', marginBottom: 20 }}>
          From Econia's AVL queue{' '}
          <span style={{ background: 'linear-gradient(135deg, #ff6b35, #f59e0b, #dc2626)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>to a framework-level trading engine</span>
        </h1>
        <p style={{ fontSize: 16, color: th.textMuted, lineHeight: 1.85, fontFamily: SERIF }}>
          How one of three crankless on-chain CLOBs ever built became a framework primitive — the secret sauce behind Econia, why it hit its limits, how AIP-120 solved them, and what Decibel's spot orderbook should look like.
        </p>
        <div style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {['Econia\'s AVL Queue', 'Decibel Spotlight', 'Matching Engine', 'Code Evolution', 'New Primitives', 'Gas Economics', 'Security', 'Dropset Blueprint', 'The Spot Design'].map((s, i) => (
            <span key={i} style={{ fontSize: 10, padding: '3px 8px', borderRadius: 3, background: i >= 7 ? th.tagNewBg : th.tagBg, color: i >= 7 ? th.tagNewText : th.tagText, fontWeight: i >= 7 ? 700 : 500 }}>{String(i+1).padStart(2,'0')} {s}</span>
          ))}
        </div>
        <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: th.scrollArrow }}>
          <span style={{ fontSize: 24, animation: 'bounce 2s ease infinite' }}>↓</span>
          <span style={{ fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase' }}>Scroll to begin</span>
        </div>
        <style>{`@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(8px)}}
@media(max-width:640px){
  .scroll-sticky{justify-content:flex-start!important;padding-top:16px!important}
  pre{font-size:6.5px!important;padding:8px 10px!important;line-height:1.5!important}
  p{font-size:13px!important;line-height:1.6!important;min-height:auto!important}
  h2{font-size:18px!important}
}
@media(max-width:480px){
  pre{font-size:5.5px!important;padding:6px 8px!important}
  p{font-size:12px!important}
  h2{font-size:16px!important}
}`}</style>
      </div>
      <S num="01" tag="Data Structure" title={['Why on-chain order books are hard','How Econia solved it: the AVL Queue','Where Econia hit its limits','How AIP-120 replaced it with BigOrderedMap']} phases={['The Problem','How It Works','The Limits','The Fix']} texts={T1} keywords={K1} Viz={Viz1} heights="800vh" phaseCount={4} />
      <S num="02" tag="Decibel" title={['Everything Econia did right, but better','The Aptos advantage: why no other chain could do this','What\'s coming: the roadmap that makes Decibel unstoppable']} phases={['The Evolution','The Platform','The Future']} texts={TDecibel} keywords={KDecibel} Viz={VizDecibel} heights="500vh" />
      <S num="03" tag="Matching Engine" title={['Econia: atomic matching in one transaction','Decibel: async queue with permissionless crank','How the 9-callback settlement works']} phases={['Econia: Atomic','AIP-120: Async','Settlement']} texts={T2} keywords={K2} Viz={Viz2} heights="500vh" />
      <S num="04" tag="Code Evolution" title={['Testnet: two separate contracts with callbacks','January 2026: the orderbook gets absorbed','77 modules re-modularized under one address','Mainnet launch: 78 modules, 362KB, fully self-contained']} phases={['External Dep','Absorbed','Re-modularized','Mainnet']} texts={T3} keywords={K3} Viz={Viz3} heights="800vh" phaseCount={4} />
      <S num="05" tag="New Primitives" title={['Bulk orders: atomic two-sided quotes','TWAP: time-weighted execution built into the engine','Dead man\'s switch: enforcing market maker liveness','Pre-cancellation: winning the 500ms race']} phases={['Bulk Orders','TWAP','Dead Man Switch','Pre-Cancel']} texts={T4} keywords={K4} Viz={Viz4} heights="800vh" phaseCount={4} />
      <S num="06" tag="Gas Economics" title={['Decibel burns 45.2% of all Aptos gas','Where the 6.1 million daily transactions go','AIP-141: what happens when gas costs 10x more']} phases={['Network Share','Gas Breakdown','AIP-141 Impact']} texts={T5} keywords={K5} Viz={Viz5} heights="500vh" />
      <S num="07" tag="Security Research" title={['OtterSec: 91 findings across 4 audits','Our independent research: 12 new findings','The ADL regression: marked resolved, still broken']} phases={['OtterSec','Our Research','ADL Regression']} texts={T6} keywords={K6} Viz={Viz6} heights="500vh" />
      <S num="08" tag="Dropset Blueprint" title={['Dropset: atomic swaps built for market makers','Gas that makes you rethink what\'s possible','What a CLOB actually wins on']} phases={['The Design','The Numbers','The Advantage']} texts={T7} keywords={K7} Viz={Viz7} heights="500vh" />
      <S num="09" tag="The Spot Design" title={['Decibel still has no spot orderbook','The best of both worlds already exists','How to combine Decibel and Dropset','Everything in one view']} phases={['The Gap','The Synthesis','Three Steps','The Map']} texts={T8} keywords={K8} Viz={Viz8} heights="700vh" />
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 24px', maxWidth: 1400, margin: '0 auto', textAlign: 'center' }}>
        <h2 style={{ fontFamily: SERIF, fontSize: 'clamp(24px, 6vw, 36px)', fontWeight: 600, marginBottom: 16, lineHeight: 1.2, color: th.text }}>
          Econia proved the concept.{' '}
          <span style={{ background: 'linear-gradient(135deg, #ff6b35, #f59e0b)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>AIP-120 made it infrastructure.</span>
        </h2>
        <p style={{ fontSize: 14, color: th.textMuted, lineHeight: 1.9, fontFamily: SERIF }}>
          A custom AVL queue became a framework B+ tree. Atomic matching became async with 9 callbacks. 16,383 orders became unlimited. 8 modules became 78. And the orderbook is now part of Aptos itself.
        </p>
        <p style={{ fontSize: 14, color: '#d97706', lineHeight: 1.9, fontFamily: SERIF, marginTop: 16, fontWeight: 600 }}>
          Dropset proved batch replace and QuoteIntent staging at 58 gas. The spot orderbook is three instructions away.
        </p>
      </div>
      <div style={{ height: 100 }} />
    </div>
    </ThemeContext.Provider>
  );
}
