// ═══════════════════════════════════════════════════════════════
// CONTENT — All section text, keywords, and phase labels
// ═══════════════════════════════════════════════════════════════

export interface Section {
  num: string;
  tag: string;
  title: string;
  phases: string[];
  texts: string[];
  keywords: string[];
}

export const SECTIONS: Section[] = [
  {
    num: "01",
    tag: "DATA STRUCTURE",
    title: "AVL Queue → BigOrderedMap",
    phases: ["Econia AVL", "AIP-120 B+Tree", "Comparison"],
    texts: [
      "Econia built the first on-chain CLOB for Aptos using a custom AVL queue — a self-balancing binary tree with doubly-linked lists at each price level. The implementation was 11,295 bytes of hand-rolled code, storing tree nodes as bit-packed 128-bit integers. Elegant engineering, but with a hard ceiling: 16,383 orders per side. When the tree reached maximum height, it evicted the lowest-priority order to make room.",
      "AIP-120 replaced this entirely with BigOrderedMap — a B+ tree from the Aptos standard library. Zero custom code. The framework team maintains and optimizes it. Leaf nodes hold OrderedMap instances, inner nodes route by composite keys: PriceAscTime for asks, PriceDescTime for bids. No capacity limit. No eviction. Under Block-STM, modifications to keys in different leaf nodes execute in parallel.",
      "The result: Econia's core orderbook was 30,858 bytes across two modules. AIP-120's equivalent is 13,144 bytes across three modules — 33% smaller, because BigOrderedMap handles the heavy lifting. And it adds bulk orders, conditional orders, and a dead man's switch that Econia never had. Less code, more features, no ceiling.",
    ],
    keywords: ["avl", "queue", "bigorderedmap", "econia", "aip-120", "16,383", "framework", "b+", "parallel", "block-stm", "ceiling", "capacity", "evicted", "bit-packed"],
  },
  {
    num: "02",
    tag: "MATCHING",
    title: "Sync → Async Engine",
    phases: ["Atomic Match", "Queue + Crank", "Processing"],
    texts: [
      "Econia matched orders synchronously — the moment you submitted a taker order, matching happened atomically in the same transaction. Simple, but dangerous for perpetuals: margin checks, funding rate updates, and position calculations are expensive. A single transaction doing all of this could hit Aptos's gas limit, especially during liquidation cascades.",
      "AIP-120 introduced asynchronous matching with a pending request queue backed by BigOrderedMap. Taker orders enter with a key of (time, priority, tie_breaker). Priority 0 for liquidations, priority 2 for takers. A permissionless crank pops entries and processes them up to max_match_limit per call. Multiple crank calls drain the full queue.",
      "The crank invokes nine callbacks registered by Decibel's clearinghouse. If the clearinghouse returns STOP_MATCHING, the loop halts. Orders always execute at the maker's price — takers get price improvement. Self-trade prevention cancels the maker, not the taker. Anyone can call the crank, which means anyone controls when matching happens.",
    ],
    keywords: ["synchronous", "asynchronous", "queue", "crank", "permissionless", "margin", "liquidation", "callbacks", "clearinghouse", "stop_matching", "maker", "taker", "priority"],
  },
  {
    num: "03",
    tag: "EVOLUTION",
    title: "The Absorption",
    phases: ["External Dep", "Absorb", "Modularize", "Mainnet"],
    texts: [
      "On testnet, Decibel imported the AIP-120 orderbook as an external dependency at a separate contract address. Eighteen modules contained hard-coded bytecode references to the orderbook. The architecture was clean: the orderbook handled matching and Decibel handled perps via eight callback functions.",
      "In January 2026, Decibel absorbed the orderbook into its own contract. The testnet v2 deployment had 57 modules with zero external references. The orderbook code was inlined — async_matching_engine grew 4KB, perp_engine grew 2.7KB. This eliminated cross-contract call overhead and gave Decibel full upgrade control.",
      "By February's testnet v3, the orderbook was re-modularized — broken back out into named modules under Decibel's own package address. Clean internal boundaries while keeping everything in one deployment. The callback architecture survived intact.",
      "Mainnet launched February 25, 2026 with 78 modules totaling 362,728 bytes. Fully self-contained. Zero references to any external contract. Eleven upgrades later, the core orderbook modules remain byte-for-byte stable while the perp layer evolves rapidly.",
    ],
    keywords: ["absorbed", "external", "inlined", "callback", "re-modularized", "mainnet", "78", "362,728", "self-contained", "byte-for-byte", "stable", "private", "etna"],
  },
  {
    num: "04",
    tag: "PRIMITIVES",
    title: "What Econia Never Had",
    phases: ["Bulk Orders", "TWAP", "Dead Man Switch", "Pre-Cancel"],
    texts: [
      "Bulk orders let market makers post bids and asks at multiple price levels in a single atomic operation. Four vectors define the entire two-sided quote. The orderbook processes them as one unit. Econia had no equivalent — market makers submitted individual orders, each a separate transaction.",
      "TWAP orders split a large order into time-sliced sub-orders. You specify start_time, frequency, and end_time. The async matching engine schedules sub-orders at each interval. Each slice enters the queue as a regular taker order, matched at the best available price. Native to the matching engine, not a wrapper.",
      "The dead man's switch enforces market maker liveness. Traders call keep_alive to maintain a session. If the timeout expires, all orders from that session are invalidated. Anyone can call cleanup_expired_orders to cancel stale orders. This prevents ghost liquidity — but creates a griefing surface if keep-alive lapses briefly.",
      "Pre-cancellation lets you cancel an order before it arrives on-chain. You submit a cancel by client_order_id. When the order lands, the book rejects it immediately. Eliminates the 500ms race between order confirmation and cancel submission. Stored in a separate Table to avoid Block-STM conflicts.",
    ],
    keywords: ["bulk", "twap", "dead", "switch", "pre-cancellation", "atomic", "market", "makers", "keep_alive", "cleanup", "griefing", "client_order_id", "500ms", "race", "native"],
  },
  {
    num: "05",
    tag: "SCALE",
    title: "45% of Aptos Gas",
    phases: ["Network Share", "Gas Breakdown", "AIP-141 Impact"],
    texts: [
      "Decibel consumes 45.2% of all Aptos mainnet gas — the single largest consumer on the network. 333 million gas units per day, 6.1 million transactions per day, at 333 APT ($3,370). Oracle updates alone — firing every second per market across 15 markets — account for 74.4% of Decibel's gas.",
      "Per-transaction efficiency is remarkable. Bulk order placement: 26 gas. Single order: 22–116 gas. Matching engine crank: 14 gas. Withdrawal processing: 7 gas. The bottleneck is volume, not per-op cost. 3.4 million oracle transactions per day. 2 million trading transactions. 700K crank calls.",
      "AIP-141 proposes a 10x gas price increase. For Decibel, daily costs jump from $3,370 to $33,700. Annual cost: $12.3 million. Oracle updates alone: $9.2 million per year. This creates enormous pressure to batch oracle updates or move oracle logic to native code.",
    ],
    keywords: ["45.2%", "333", "6.1", "million", "oracle", "74.4%", "26", "14", "7", "gas", "aip-141", "10x", "$33,700", "$12.3", "batch", "native"],
  },
  {
    num: "06",
    tag: "SECURITY",
    title: "91 + 12 Findings",
    phases: ["OtterSec 91", "Our 12", "ADL Regression"],
    texts: [
      "OtterSec audited four components: the orderbook (20 findings), perps exchange (47), liquidation and vaults (17), and predeposit (7). Total: 91 findings. Zero critical. Three high. All marked resolved. The code lives in two repos — aptos-core for the orderbook, aptos-labs/etna for the exchange.",
      "Our independent research found 12 vulnerabilities: 2 critical, 3 high, 4 medium from the original analysis, plus 3 new in v11's isolated margin. Most impactful: permissionless cranks letting anyone control matching timing, predictable vault closing orders with 2% slippage, and the ADL direction inversion.",
      "The ADL bug is most revealing. OtterSec found it — OS-DLQ-ADV-00, rated HIGH, marked RESOLVED. But our v11 bytecode analysis proves backstop_liquidator_profit_tracker is byte-for-byte identical to v10. The track_position_update call still passes the user's direction, not the backstop's. The vault's only safety valve against insolvency still operates in reverse.",
    ],
    keywords: ["ottersec", "91", "zero", "critical", "12", "permissionless", "slippage", "adl", "direction", "byte-for-byte", "regression", "resolved", "insolvency", "safety", "reverse"],
  },
];

export const TITLE_TEXT = "How Aptos replaced Econia with a framework-level trading engine";
export const SUBTITLE_TEXT = "Six chapters tracing the evolution from Econia's AVL-queue CLOB to Decibel's AIP-120 async matching engine — from a custom data structure with a 16K order cap to a framework primitive with unlimited capacity.";
export const CLOSING_TITLE = "Econia proved the concept. AIP-120 made it infrastructure.";
export const CLOSING_TEXT = "8 modules became 78. A custom AVL queue became a framework primitive. Synchronous matching became async with work budgets. 16,383 orders became unlimited. The orderbook is now part of Aptos itself.";
