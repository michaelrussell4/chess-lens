export type TacticalMotif =
  | 'Fork'
  | 'Pin'
  | 'Skewer'
  | 'Discovered Attack'
  | 'Back-Rank Mate'
  | 'Mate in 2';

export interface TacticalPuzzle {
  id: string;
  title: string;
  motif: TacticalMotif;
  rating: number;
  fen: string;
  solution: string[];
  hint: string;
  explanation: string;
}

export const TACTICAL_MOTIFS: TacticalMotif[] = [
  'Fork',
  'Pin',
  'Skewer',
  'Discovered Attack',
  'Back-Rank Mate',
  'Mate in 2'
];

export const TACTICAL_PUZZLES: TacticalPuzzle[] = [
  // FORK (3)
  {
    id: 'fork-1',
    title: 'The Royal Knight Fork',
    motif: 'Fork',
    rating: 1120,
    fen: 'r4rk1/pp3ppp/2q5/3N4/8/6P1/PP3P1P/4R1K1 w - - 0 1',
    solution: ['Ne7+', 'Kh8', 'Nxc6'],
    hint: 'Find the checking square where your Knight targets both the King and Queen.',
    explanation: '1. Ne7+ places the Black king on g8 in check while simultaneously aiming at the c6 queen. After 1...Kh8, 2. Nxc6 wins the queen.'
  },
  {
    id: 'fork-2',
    title: 'Central Pawn Fork',
    motif: 'Fork',
    rating: 1050,
    fen: 'r4rk1/pp3ppp/2b1n3/8/3PP3/8/PP3PPP/3R2K1 w - - 0 1',
    solution: ['d5'],
    hint: 'Push a supported central pawn to attack two minor pieces on the 6th rank at once.',
    explanation: '1. d5 forks both the bishop on c6 and the knight on e6 while safely supported by e4 and Rd1.'
  },
  {
    id: 'fork-3',
    title: 'Queen Geometry Double Attack',
    motif: 'Fork',
    rating: 1180,
    fen: 'r3k2r/pp3ppp/4p3/3p3n/6b1/2N2N2/PP3PPP/R2QKB1R w KQkq - 0 1',
    solution: ['Qa4+'],
    hint: 'Deliver check along the a4–e8 diagonal while aligning horizontally with an undefended bishop.',
    explanation: '1. Qa4+ checks the Black king on e8 and attacks the undefended g4 bishop on the 4th rank at the same time.'
  },

  // PIN (3)
  {
    id: 'pin-1',
    title: 'Absolute Diagonal Queen Pin',
    motif: 'Pin',
    rating: 1210,
    fen: '3rk2r/pp3ppp/2q2n2/8/2B1P3/2N5/PP3PPP/R2QK2R w - - 0 1',
    solution: ['Bb5'],
    hint: 'Step your bishop onto the a4–e8 diagonal to glue Black’s Queen to the King.',
    explanation: '1. Bb5 pins the c6 queen directly against the e8 king, defended by Nc3. Black must surrender the queen for a minor piece.'
  },
  {
    id: 'pin-2',
    title: 'Piling Up on the Pinned Defender',
    motif: 'Pin',
    rating: 1280,
    fen: '3k4/pp3ppp/3n4/8/5B2/8/PP3PPP/R5K1 w - - 0 1',
    solution: ['Rd1', 'Ke7', 'Bxd6+'],
    hint: 'Bring a rook to the d-file to immobilize the knight against the king, then cash in.',
    explanation: '1. Rd1 pins the d6 knight to the d8 king and adds a second attacker. Even after 1...Ke7 defends once, 2. Bxd6+ wins the piece cleanly.'
  },
  {
    id: 'pin-3',
    title: 'Long-Diagonal X-Ray Pin',
    motif: 'Pin',
    rating: 1320,
    fen: '7k/5p1p/5r2/6p1/8/8/2P2PPP/2B3K1 w - - 0 1',
    solution: ['Bb2', 'Kg7', 'Bxf6+'],
    hint: 'Line your dark-squared bishop up along the a1–h8 diagonal to trap the rook in front of h8.',
    explanation: '1. Bb2 pins the f6 rook against the h8 king. After 1...Kg7 tries to guard it, 2. Bxf6+ wins the Exchange.'
  },

  // SKEWER (3)
  {
    id: 'skewer-1',
    title: 'Seventh-Rank Rook Skewer',
    motif: 'Skewer',
    rating: 1080,
    fen: '8/q2k4/8/8/8/8/5PP1/6KR w - - 0 1',
    solution: ['Rh7+'],
    hint: 'Check the Black king along the 7th rank so it is forced to abandon the queen behind it.',
    explanation: '1. Rh7+ drives the d7 king off the 7th rank, leaving the a7 queen defenseless against 2. Rxa7.'
  },
  {
    id: 'skewer-2',
    title: 'Diagonal Bishop Skewer',
    motif: 'Skewer',
    rating: 1190,
    fen: '5r2/pp3ppp/3k4/8/8/8/PB3PPP/6K1 w - - 0 1',
    solution: ['Ba3+'],
    hint: 'Check on a3 to pierce straight through the d6 king to the f8 rook.',
    explanation: '1. Ba3+ skewers the d6 king and the f8 rook along the a3–f8 diagonal; Black has no blocking pawn on c5 and loses the rook.'
  },
  {
    id: 'skewer-3',
    title: 'Long-Diagonal Queen Skewer',
    motif: 'Skewer',
    rating: 1260,
    fen: '7r/pp4pp/8/4k3/8/8/PP3PPP/2Q3K1 w - - 0 1',
    solution: ['Qc3+'],
    hint: 'Slide the queen up the c-file to land a diagonal check that lines up through e5 to h8.',
    explanation: '1. Qc3+ hits the e5 king along the c3–h8 diagonal and captures the h8 rook on the next turn.'
  },

  // DISCOVERED ATTACK (3)
  {
    id: 'disc-1',
    title: 'Classic Unmasked Rook Discovery',
    motif: 'Discovered Attack',
    rating: 1340,
    fen: '2r3k1/pp3ppp/3q4/8/8/3B4/PP3PPP/3R2K1 w - - 0 1',
    solution: ['Bxh7+', 'Kxh7', 'Rxd6'],
    hint: 'Move the bishop away from the d-file with check to expose your rook to Black’s queen.',
    explanation: '1. Bxh7+ delivers discovered check while clearing the d-file; after 1...Kxh7, 2. Rxd6 captures the Black queen.'
  },
  {
    id: 'disc-2',
    title: 'Discovered Check Trapping the Queen',
    motif: 'Discovered Attack',
    rating: 1390,
    fen: '1q2k2r/pp3ppp/8/4B3/8/8/PP3PPP/4R1K1 w - - 0 1',
    solution: ['Bc7+'],
    hint: 'Step the e5 bishop out of the rook’s path onto a square that simultaneously attacks b8.',
    explanation: '1. Bc7+ unleashes discovered check from Re1 on Ke8 while attacking the b8 queen (and blocking the b8/e5 line). Black loses the queen.'
  },
  {
    id: 'disc-3',
    title: 'Double-Check Rook Harvest',
    motif: 'Discovered Attack',
    rating: 1450,
    fen: '3knb1r/pp2pppp/3N4/5B2/8/8/PP3PPP/3R2K1 w - - 0 1',
    solution: ['Nxf7+', 'Kc7', 'Nxh8'],
    hint: 'Unleash a double check with the d6 knight so only a king move is legal, while forking h8.',
    explanation: '1. Nxf7+ triggers double check (Rd1 + Nf7) while eyeing h8; 1...Kc7 is the sole legal move, allowing 2. Nxh8.'
  },

  // BACK-RANK MATE (3)
  {
    id: 'backrank-1',
    title: 'Corridor Back-Rank Strike',
    motif: 'Back-Rank Mate',
    rating: 900,
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['Re8#'],
    hint: 'Black’s unmoved kingside pawns form a cage — invade the 8th rank.',
    explanation: '1. Re8# is immediate checkmate because f7, g7, and h7 seal the Black king on the back rank.'
  },
  {
    id: 'backrank-2',
    title: 'Battery Overpower Sacrifice',
    motif: 'Back-Rank Mate',
    rating: 1220,
    fen: '1r2r1k1/5ppp/8/8/8/4Q3/5PPP/4R1K1 w - - 0 1',
    solution: ['Qxe8+', 'Rxe8', 'Rxe8#'],
    hint: 'Lead with your queen along the e-file battery to overload the back-rank defenders.',
    explanation: '1. Qxe8+ forces 1...Rxe8, clearing the square for 2. Rxe8# checkmate.'
  },
  {
    id: 'backrank-3',
    title: 'Deflecting the Back-Rank Guardian',
    motif: 'Back-Rank Mate',
    rating: 1360,
    fen: '3r2k1/p4ppp/1q6/8/8/1Q5P/5PPK/3R4 w - - 0 1',
    solution: ['Qxb6', 'axb6', 'Rxd8#'],
    hint: 'Capture the Black queen defending d8 — if Black recaptures the queen, the back rank collapses.',
    explanation: '1. Qxb6 deflects the sole defender of d8. After 1...axb6, White delivers 2. Rxd8# back-rank checkmate.'
  },

  // MATE IN 2 (3)
  {
    id: 'mate2-1',
    title: 'Opera House Queen Sacrifice',
    motif: 'Mate in 2',
    rating: 1400,
    fen: '4kb1r/3npppp/8/B7/8/1Q6/PP3PPP/3R2K1 w - - 0 1',
    solution: ['Qb8+', 'Nxb8', 'Rd8#'],
    hint: 'Sacrifice the queen on b8 to lure the d7 knight away from guarding d8.',
    explanation: 'Just like Paul Morphy in 1858: 1. Qb8+ forces 1...Nxb8, unplugging the d-file for 2. Rd8#!'
  },
  {
    id: 'mate2-2',
    title: 'Corner Queen-Sacrifice Finish',
    motif: 'Mate in 2',
    rating: 1300,
    fen: 'r5k1/4pppp/8/6N1/8/3Q4/5PPP/6K1 w - - 0 1',
    solution: ['Qxh7+', 'Kf8', 'Qh8#'],
    hint: 'Use the g5 knight’s support to dive into h7 with check and drive the king onto f8.',
    explanation: '1. Qxh7+ (guarded by Ng5) forces 1...Kf8, and 2. Qh8# finishes cleanly on the 8th rank.'
  },
  {
    id: 'mate2-3',
    title: 'Smothered Mate Finale',
    motif: 'Mate in 2',
    rating: 1480,
    fen: '5r1k/6pp/7N/8/8/1Q6/PP3PPP/6K1 w - - 0 1',
    solution: ['Qg8+', 'Rxg8', 'Nf7#'],
    hint: 'Seal the king’s last escape square by forcing Black’s own rook onto g8.',
    explanation: 'Philidor’s classic motif: 1. Qg8+ forces 1...Rxg8 (since Nh6 covers g8), smothering the king for 2. Nxf7#.'
  }
];
