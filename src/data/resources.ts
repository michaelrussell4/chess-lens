export interface BookChapterPreview {
  number: number;
  title: string;
  subtitle: string;
  readingTime: string;
  keyFormula: string;
  summary: string;
  bullets: string[];
}

export interface ExternalResourceLink {
  title: string;
  authorOrOrg: string;
  badge: string;
  url: string;
  description: string;
}

export const EPUB_DOWNLOAD_URL = './ChessLens-Field-Guide.epub';
export const EPUB_FILENAME = 'ChessLens-Field-Guide.epub';

export const EPUB_CHAPTERS: BookChapterPreview[] = [
  {
    number: 1,
    title: 'The Geometry of Control & Heatmaps',
    subtitle: 'Space Advantage as a 64-Dimensional Vector',
    readingTime: '4 min read',
    keyFormula: 'Δ(sq) = Attackers_White(sq) − Attackers_Black(sq)',
    summary:
      'Classical masters called it "space advantage"; data science treats every square as a contested resource node. Counting net directional attackers across the 4 central squares (d4, e4, d5, e5) and the 16-square extended ring turns intuition into a measurable heatmap.',
    bullets: [
      'Net center delta (+3 or higher) strongly correlates with successful middlegame attacks.',
      'Contested 0-delta squares (white = black > 0) mark the sharpest tactical flashpoints.',
      'King-zone heatmaps expose undefended pawn shields long before a check occurs.'
    ]
  },
  {
    number: 2,
    title: 'Chess as a Directed Interaction Graph',
    subtitle: 'Nodes, Defense Edges, Hanging Targets & Overloads',
    readingTime: '5 min read',
    keyFormula: 'Centrality(p) = deg_out(atk + def) + deg_in(atk + def)',
    summary:
      'Every chess piece sits inside an invisible force graph. Red attack edges measure offensive pressure, green defense edges track mutual protection, and violet dashed X-ray edges reveal pins waiting behind a blocker.',
    bullets: [
      'A node is Hanging whenever attackers > 0 and defenders == 0 (or min attacker value < piece value).',
      'Overloaded defenders carry 2+ defense edges to attacked allies — one decoy breaks both.',
      'Degree centrality quantifies piece activity numerically without relying solely on engine search.'
    ]
  },
  {
    number: 3,
    title: 'Opening Taxonomy & Win Probability',
    subtitle: 'From Centipawns to Logistic Win Expectancy',
    readingTime: '5 min read',
    keyFormula: 'P(Win) = 1 / (1 + 10^(−eval_cp / 400))',
    summary:
      'Modern chess analytics converts raw centipawn scores into smooth win probabilities using the Elo-style logistic curve. Even a +150 cp edge jumps White’s expected score from 50% to 70.3%, explaining why minor inaccuracies swing practical games.',
    bullets: [
      'Compare Risk vs. Reward: high-sharpness openings (Najdorf, King’s Gambit) trade draw rate for volatility.',
      'Solid systems (Petroff, Catalan) compress variance and convert slight structural edges in endgames.',
      'Repertoire drills build muscle memory around why each move exists, not blind memorization.'
    ]
  },
  {
    number: 4,
    title: 'The Six Tactical Motifs Through Graph Theory',
    subtitle: 'Forks, Pins, Skewers, Discoveries, Back-Rank & Mate Patterns',
    readingTime: '6 min read',
    keyFormula: 'Tactic = Sudden Spike in Out-Degree or Unblockable X-Ray',
    summary:
      'Every tactical shot corresponds to a discrete transformation of the board graph: a Fork creates two high-value red edges from one origin, a Pin turns an X-ray edge into an immobilization constraint, and a Discovered Attack removes a vertex from a slider ray.',
    bullets: [
      'Forks target undefended nodes or higher-value pieces (royal forks attack King + Queen).',
      'Overload & Deflection cut an ally’s green defense edge so red attack edges cash in.',
      'Back-rank mates exploit zero-degree king escape subgraphs behind unmoved f/g/h pawns.'
    ]
  },
  {
    number: 5,
    title: 'PeSTO Tapered Evaluation & Glass-Box Search',
    subtitle: 'Inside Alpha-Beta Pruning, Quiescence & Game Phase Blending',
    readingTime: '5 min read',
    keyFormula: 'Score = (MG × phase + EG × (24 − phase)) / 24',
    summary:
      'How does a compact TypeScript engine play strong club-level chess in milliseconds? By blending Middlegame and Endgame piece-square tables by remaining material phase, ordering captures via MVV-LVA, and pruning hopeless branches with Alpha-Beta bounds.',
    bullets: [
      'Quiescence search extends tactical captures past depth 0 to stop the Horizon Effect.',
      'MVV-LVA (Most Valuable Victim − Least Valuable Attacker) dramatically raises beta-cutoff rates.',
      'Observing nodes/sec, depth, and cutoff counts turns AI moves into transparent teaching moments.'
    ]
  }
];

export const FREE_CHESS_EPUBS: ExternalResourceLink[] = [
  {
    title: 'Chess Fundamentals (Free EPUB / Kindle / HTML)',
    authorOrOrg: 'José Raúl Capablanca · Project Gutenberg #33870',
    badge: 'Free Classic EPUB',
    url: 'https://www.gutenberg.org/ebooks/33870',
    description:
      'Former World Champion Capablanca’s timeless instructional masterpiece covering endgame technique, pawn promotion, piece coordination, and master game annotations. Download directly in EPUB format.'
  },
  {
    title: 'Chess Strategy (Free EPUB / HTML)',
    authorOrOrg: 'Edward Lasker · Project Gutenberg #5614',
    badge: 'Free Classic EPUB',
    url: 'https://www.gutenberg.org/ebooks/5614',
    description:
      'Clear, systematic manual explaining positional principles, open files, weak squares, and illustrative master games. Available free as EPUB and plain text.'
  },
  {
    title: 'Lichess Practice: Interactive Motifs & Endgames',
    authorOrOrg: 'Lichess.org (Open Source)',
    badge: 'Interactive Practice',
    url: 'https://lichess.org/practice',
    description:
      'Free, ad-free interactive lessons covering piece checkmates, tactical patterns, Lucena/Philidor rook endgames, and knight vs. bishop technique.'
  },
  {
    title: 'Lichess Open Games Database (PGN / Opening Analytics)',
    authorOrOrg: 'Lichess.org Research Dataset',
    badge: 'Open Data',
    url: 'https://database.lichess.org/',
    description:
      'Billions of rated games and Stockfish evaluations released under Creative Commons CC0 for chess data science experiments.'
  },
  {
    title: 'Chessprogramming Wiki',
    authorOrOrg: 'Community Reference',
    badge: 'Engine & Eval Math',
    url: 'https://www.chessprogramming.org/',
    description:
      'The canonical open knowledgebase behind PeSTO tapered evaluation, bitboards, alpha-beta pruning, quiescence search, and transposition tables.'
  }
];
