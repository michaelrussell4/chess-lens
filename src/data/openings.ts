export interface OpeningDna {
  aggression: number;   // 0..100
  theoryLoad: number;   // 0..100
  symmetry: number;     // 0..100 (100 = symmetrical, 0 = imbalanced)
  tacticalDensity: number;
  endgameBias: number;  // 0..100
}

export interface OpeningNodeData {
  id: string;
  eco: string;
  name: string;
  category: 'Open Game' | 'Semi-Open' | 'Closed Game' | 'Indian Defense' | 'Flank';
  moves: string[];
  whiteWinPct: number;
  drawPct: number;
  blackWinPct: number;
  sharpness: number; // 0..100
  avgPlies: number;
  pawnStructure: string;
  strategicTheme: string;
  whitePlan: string;
  blackPlan: string;
  dna: OpeningDna;
}

export interface OpeningTreeChild {
  san: string;
  eco: string;
  label: string;
  freqPct: number;
  whiteWinPct: number;
  drawPct: number;
  blackWinPct: number;
  children?: OpeningTreeChild[];
}

export const OPENINGS_DATASET: OpeningNodeData[] = [
  {
    id: 'ruy-lopez',
    eco: 'C65',
    name: 'Ruy López (Spanish Game)',
    category: 'Open Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'],
    whiteWinPct: 37,
    drawPct: 39,
    blackWinPct: 24,
    sharpness: 62,
    avgPlies: 84,
    pawnStructure: 'Fixed e4/e5 tension, slow d3/c3 buildup',
    strategicTheme: 'Long-term pressure on e5 and the c6 knight with deep strategic maneuvering.',
    whitePlan: 'Castle early, bolster e4 with Re1 and c3, then expand in the center with d4.',
    blackPlan: 'Challenge the bishop with ...a6, fight for the d5/e4 squares, and activate the bishop pair.',
    dna: { aggression: 60, theoryLoad: 92, symmetry: 58, tacticalDensity: 65, endgameBias: 82 }
  },
  {
    id: 'italian-giuoco',
    eco: 'C50',
    name: 'Italian Game: Giuoco Piano',
    category: 'Open Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
    whiteWinPct: 38,
    drawPct: 36,
    blackWinPct: 26,
    sharpness: 64,
    avgPlies: 78,
    pawnStructure: 'Flexible center (d3 or d4 break)',
    strategicTheme: 'Classical control of d4 and rapid targeting of f7 without overcommitting early.',
    whitePlan: 'Prepare d4 or play d3, Nbd2-f1-g3 toward kingside dark squares.',
    blackPlan: 'Play ...d6 and ...a6/...Ba7, countering White’s kingside knight maneuver in the center.',
    dna: { aggression: 66, theoryLoad: 74, symmetry: 72, tacticalDensity: 68, endgameBias: 70 }
  },
  {
    id: 'evans-gambit',
    eco: 'C51',
    name: 'Italian: Evans Gambit',
    category: 'Open Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5'],
    whiteWinPct: 45,
    drawPct: 21,
    blackWinPct: 34,
    sharpness: 92,
    avgPlies: 62,
    pawnStructure: 'Gambited b-pawn for open diagonals and quick c3+d4 center',
    strategicTheme: 'Trade a flank pawn for two tempi, the a3-f8 diagonal, and a rolling center.',
    whitePlan: 'Strike quickly with d4, Qb3, and Ba3 to prevent Black from castling safely.',
    blackPlan: 'Consolidate with ...d6 and ...Bb6, returning the extra pawn only to trade queens.',
    dna: { aggression: 95, theoryLoad: 78, symmetry: 28, tacticalDensity: 94, endgameBias: 35 }
  },
  {
    id: 'scotch-game',
    eco: 'C45',
    name: 'Scotch Game',
    category: 'Open Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'],
    whiteWinPct: 39,
    drawPct: 32,
    blackWinPct: 29,
    sharpness: 74,
    avgPlies: 72,
    pawnStructure: 'Asymmetrical open center after exd4',
    strategicTheme: 'Immediate central resolution giving White space and open lines at the cost of a tempo.',
    whitePlan: 'Develop Bc4/Be3 or Nxc6 bxc6 Bd3, attacking the slightly compromised queenside pawns.',
    blackPlan: 'Use active piece play (...Bc5 or ...Nf6/...Bb4) to put pressure on e4 and d4.',
    dna: { aggression: 76, theoryLoad: 68, symmetry: 36, tacticalDensity: 78, endgameBias: 60 }
  },
  {
    id: 'kings-gambit',
    eco: 'C33',
    name: "King's Gambit Accepted",
    category: 'Open Game',
    moves: ['e4', 'e5', 'f4', 'exf4', 'Nf3'],
    whiteWinPct: 44,
    drawPct: 19,
    blackWinPct: 37,
    sharpness: 96,
    avgPlies: 58,
    pawnStructure: 'Deflected e-pawn, open f-file for White rook',
    strategicTheme: 'Romantic era f-file battering ram trading kingside safety for raw initiative.',
    whitePlan: 'Occupy the center with d4, retake f4 with Bxf4, and target f7 with Bc4 + O-O.',
    blackPlan: 'Challenge the center immediately with ...d5 and hold f4 only if king safety stays intact.',
    dna: { aggression: 98, theoryLoad: 64, symmetry: 18, tacticalDensity: 96, endgameBias: 25 }
  },
  {
    id: 'petroff-defense',
    eco: 'C42',
    name: 'Petroff Defense',
    category: 'Open Game',
    moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4'],
    whiteWinPct: 30,
    drawPct: 49,
    blackWinPct: 21,
    sharpness: 38,
    avgPlies: 88,
    pawnStructure: 'Symmetrical open e-file',
    strategicTheme: 'Solid counter-attacking defense emphasizing exact symmetry and piece equality.',
    whitePlan: 'Aim for subtle queenside pressure with d4, Bd3, O-O, and c4.',
    blackPlan: 'Maintain an outpost on e4 or trade smoothly into a drawn opposite/major-piece endgame.',
    dna: { aggression: 34, theoryLoad: 72, symmetry: 92, tacticalDensity: 45, endgameBias: 88 }
  },
  {
    id: 'philidor-defense',
    eco: 'C41',
    name: 'Philidor Defense (Hanham)',
    category: 'Open Game',
    moves: ['e4', 'e5', 'Nf3', 'd6', 'd4', 'Nf6', 'Nc3', 'Nbd7'],
    whiteWinPct: 40,
    drawPct: 31,
    blackWinPct: 29,
    sharpness: 56,
    avgPlies: 76,
    pawnStructure: 'Black solid d6/e5 chain behind minor pieces',
    strategicTheme: 'Compact, flexible stronghold waiting for White to overextend.',
    whitePlan: 'Expand on both wings, castle queenside against passive setups, and dominate d5.',
    blackPlan: 'Prepare ...Be7, ...O-O, ...c6, and break with ...d5 or ...b5 once coordinated.',
    dna: { aggression: 48, theoryLoad: 54, symmetry: 44, tacticalDensity: 58, endgameBias: 66 }
  },
  {
    id: 'sicilian-najdorf',
    eco: 'B90',
    name: 'Sicilian Defense: Najdorf',
    category: 'Semi-Open',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    whiteWinPct: 39,
    drawPct: 29,
    blackWinPct: 32,
    sharpness: 91,
    avgPlies: 74,
    pawnStructure: 'Asymmetrical e4 vs d6/e6, half-open c-file vs d-file',
    strategicTheme: 'The ultimate asymmetrical battleground: White attacks the kingside while Black owns the c-file.',
    whitePlan: 'Launch Be3/Bg5 + f3/g4 + O-O-O or play positional Be2 setups targeting d6.',
    blackPlan: 'Control b5/e5 with ...a6 and ...e5 or ...e6, counterattacking along the c-file.',
    dna: { aggression: 88, theoryLoad: 96, symmetry: 12, tacticalDensity: 93, endgameBias: 64 }
  },
  {
    id: 'sicilian-dragon',
    eco: 'B70',
    name: 'Sicilian: Accelerated / Dragon',
    category: 'Semi-Open',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
    whiteWinPct: 41,
    drawPct: 25,
    blackWinPct: 34,
    sharpness: 93,
    avgPlies: 64,
    pawnStructure: 'Fianchetto kingside shell vs Yugoslav h4-h5 storm',
    strategicTheme: 'Opposite-side castling race where every single tempo in pawn storms counts.',
    whitePlan: 'Be3, f3, Qd2, O-O-O followed by h4-h5 and Bh6 to trade the Dragon bishop.',
    blackPlan: 'Fianchetto ...Bg7, park ...Rc8, and unleash ...Rxc3! exchanges on the c-file.',
    dna: { aggression: 94, theoryLoad: 86, symmetry: 14, tacticalDensity: 95, endgameBias: 42 }
  },
  {
    id: 'sicilian-classical',
    eco: 'B40',
    name: 'Sicilian: Kan / Taimanov',
    category: 'Semi-Open',
    moves: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'Nc6'],
    whiteWinPct: 38,
    drawPct: 31,
    blackWinPct: 31,
    sharpness: 76,
    avgPlies: 78,
    pawnStructure: 'Small center e6/d6 ("hedgehog" potential)',
    strategicTheme: 'Flexible piece placement forcing White to commit before Black declares a pawn setup.',
    whitePlan: 'Grab central bind with c4 (Maróczy) or develop aggressively with Nxc6 + Bd3.',
    blackPlan: 'Target c4/e4 via ...Qc7, ...a6, ...Nf6, and ...Bb4.',
    dna: { aggression: 72, theoryLoad: 78, symmetry: 22, tacticalDensity: 78, endgameBias: 70 }
  },
  {
    id: 'french-winawer',
    eco: 'C18',
    name: 'French Defense: Winawer',
    category: 'Semi-Open',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5'],
    whiteWinPct: 40,
    drawPct: 30,
    blackWinPct: 30,
    sharpness: 84,
    avgPlies: 76,
    pawnStructure: 'Locked e5/d4 vs e6/d5 chain, doubled c-pawns',
    strategicTheme: 'Hyper-imbalanced pawn chains where White raids the g7 square and Black mines the d4 base.',
    whitePlan: 'Use the dark-square bishop on a3/d3 and Queen on g4 to punish Black’s empty dark squares.',
    blackPlan: 'Hammer White’s center with ...c5, ...Ne7-c6, and ...Qa5.',
    dna: { aggression: 84, theoryLoad: 88, symmetry: 18, tacticalDensity: 84, endgameBias: 68 }
  },
  {
    id: 'caro-kann-classical',
    eco: 'B18',
    name: 'Caro-Kann Defense: Classical',
    category: 'Semi-Open',
    moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'],
    whiteWinPct: 36,
    drawPct: 39,
    blackWinPct: 25,
    sharpness: 52,
    avgPlies: 86,
    pawnStructure: 'Rock-solid c6/e6/f7 fortress',
    strategicTheme: 'Black solves the light-square bishop problem cleanly before settling into a resilient structure.',
    whitePlan: 'Gain space with Ng3 Bg6 h4 h5 and launch an optical initiative.',
    blackPlan: 'Trade pieces smoothly and exploit any overextension on White’s kingside.',
    dna: { aggression: 48, theoryLoad: 74, symmetry: 54, tacticalDensity: 56, endgameBias: 84 }
  },
  {
    id: 'scandinavian',
    eco: 'B01',
    name: 'Scandinavian Defense',
    category: 'Semi-Open',
    moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5'],
    whiteWinPct: 41,
    drawPct: 28,
    blackWinPct: 31,
    sharpness: 60,
    avgPlies: 74,
    pawnStructure: 'Caro-style c6/e6 shell without the closed e-pawn problem',
    strategicTheme: 'Immediate e4 confrontation with active bishop development and fast queenside castling options.',
    whitePlan: 'Use free tempi from Nc3 and d4/Bd2 to outpace Black in development.',
    blackPlan: 'Tuck the queen safely, develop ...Bf5/...Bg4, and lock down the light squares.',
    dna: { aggression: 55, theoryLoad: 58, symmetry: 38, tacticalDensity: 62, endgameBias: 72 }
  },
  {
    id: 'pirc-defense',
    eco: 'B07',
    name: 'Pirc Defense',
    category: 'Semi-Open',
    moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'],
    whiteWinPct: 42,
    drawPct: 27,
    blackWinPct: 31,
    sharpness: 78,
    avgPlies: 72,
    pawnStructure: 'Hypermodern fianchetto conceding full pawn center initially',
    strategicTheme: 'Invite White to build an ambitious center, then shatter it with ...c5 or ...e5 strikes.',
    whitePlan: 'Choose Austrian (f4) aggression or Classical (Be2/Be3/Qd2) kingside pawn storm.',
    blackPlan: 'Target d4 with ...Bg7, ...c6/...b5, or ...e5.',
    dna: { aggression: 76, theoryLoad: 66, symmetry: 20, tacticalDensity: 80, endgameBias: 54 }
  },
  {
    id: 'queens-gambit-declined',
    eco: 'D37',
    name: "Queen's Gambit Declined",
    category: 'Closed Game',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5'],
    whiteWinPct: 36,
    drawPct: 42,
    blackWinPct: 22,
    sharpness: 46,
    avgPlies: 90,
    pawnStructure: 'Classical Carlsbad or d5 anchor',
    strategicTheme: 'Grandmaster benchmark for central tension, minority attacks, and piece harmony.',
    whitePlan: 'Pin on g5, complete kingside castling, and play either e3/minority attack or e4 breaks.',
    blackPlan: 'Challenge the center with ...c5 or ...dxc4 at the exact right moment to liberate c8.',
    dna: { aggression: 44, theoryLoad: 84, symmetry: 66, tacticalDensity: 50, endgameBias: 86 }
  },
  {
    id: 'queens-gambit-accepted',
    eco: 'D20',
    name: "Queen's Gambit Accepted",
    category: 'Closed Game',
    moves: ['d4', 'd5', 'c4', 'dxc4', 'e3', 'Nf6', 'Bxc4'],
    whiteWinPct: 37,
    drawPct: 38,
    blackWinPct: 25,
    sharpness: 58,
    avgPlies: 80,
    pawnStructure: 'Open d-file, isolated d-pawn structures possible',
    strategicTheme: 'Black surrenders d5 temporarily for dynamic piece freedom and an eventual ...c5 strike.',
    whitePlan: 'Build a smooth central majority and keep active minor-piece pressure on Black’s queenside.',
    blackPlan: 'Strike with ...c5 and ...a6/...b5 to win tempi against the c4 bishop.',
    dna: { aggression: 55, theoryLoad: 70, symmetry: 42, tacticalDensity: 60, endgameBias: 74 }
  },
  {
    id: 'slav-defense',
    eco: 'D15',
    name: 'Slav Defense',
    category: 'Closed Game',
    moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3'],
    whiteWinPct: 35,
    drawPct: 41,
    blackWinPct: 24,
    sharpness: 54,
    avgPlies: 86,
    pawnStructure: 'c6 supports d5 while keeping c8-h3 diagonal open',
    strategicTheme: 'Rock-solid defense preserving light-square bishop development before capturing on c4.',
    whitePlan: 'Maintain central tension or force an early e4 break.',
    blackPlan: 'Play ...dxc4 followed by ...Bf5 or ...b5 to hold dynamic equality.',
    dna: { aggression: 50, theoryLoad: 82, symmetry: 60, tacticalDensity: 58, endgameBias: 80 }
  },
  {
    id: 'london-system',
    eco: 'D02',
    name: 'London System',
    category: 'Closed Game',
    moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3'],
    whiteWinPct: 36,
    drawPct: 35,
    blackWinPct: 29,
    sharpness: 44,
    avgPlies: 82,
    pawnStructure: 'Pyramid d4/e3/c3 supporting dark-square outpost e5',
    strategicTheme: 'Low-theory structural fortress planting a knight on e5 and launching a slow kingside attack.',
    whitePlan: 'Develop Bd3, Nbd2, Ngf3, plant Ne5, and push g4/h4 if Black castles short prematurely.',
    blackPlan: 'Strike immediately with ...c5, ...Qb6 targeting b2, and ...Bd6 to challenge the f4 bishop.',
    dna: { aggression: 46, theoryLoad: 42, symmetry: 52, tacticalDensity: 46, endgameBias: 74 }
  },
  {
    id: 'nimzo-indian',
    eco: 'E20',
    name: 'Nimzo-Indian Defense',
    category: 'Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
    whiteWinPct: 34,
    drawPct: 39,
    blackWinPct: 27,
    sharpness: 68,
    avgPlies: 84,
    pawnStructure: 'Flexible — often traded for bishop pair vs doubled c3/c4 pawns',
    strategicTheme: 'Hypermodern control of e4 through piece pressure before committing central pawns.',
    whitePlan: 'Claim the bishop pair and play f3+e4 to build a massive center.',
    blackPlan: 'Lock down White’s doubled c-pawns with ...c5/...b6/...Ba6 and blockade dark squares.',
    dna: { aggression: 64, theoryLoad: 88, symmetry: 30, tacticalDensity: 70, endgameBias: 78 }
  },
  {
    id: 'kings-indian',
    eco: 'E97',
    name: "King's Indian Defense (Mar del Plata)",
    category: 'Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5'],
    whiteWinPct: 40,
    drawPct: 26,
    blackWinPct: 34,
    sharpness: 90,
    avgPlies: 70,
    pawnStructure: 'Locked d5/e4 vs d6/e5 dragon chain — mutual wing pawn races',
    strategicTheme: 'Opposite-wing pawn storms: White breaks open the queenside c-file while Black storms g5-g4!',
    whitePlan: 'Lock d5, play b4-c5, and penetrate on the c-file before Black mates on h2.',
    blackPlan: 'Launch ...Nh5, ...f5, ...f4, ...g5-g4 with a thunderous kingside sacrifice.',
    dna: { aggression: 92, theoryLoad: 88, symmetry: 10, tacticalDensity: 92, endgameBias: 48 }
  },
  {
    id: 'grunfeld-defense',
    eco: 'D85',
    name: 'Grünfeld Defense (Exchange)',
    category: 'Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3', 'bxc3', 'Bg7'],
    whiteWinPct: 37,
    drawPct: 36,
    blackWinPct: 27,
    sharpness: 84,
    avgPlies: 78,
    pawnStructure: 'Broad White center (c3/d4/e4) vs Black’s fianchetto & queenside majority',
    strategicTheme: 'Hypermodern assault on White’s pawn center using the g7 sniper and ...c5 breaks.',
    whitePlan: 'Support d4/e4 dynamically with Bc4, Ne2, O-O and push f4-f5 or d5.',
    blackPlan: 'Pressure d4 mercilessly with ...c5, ...Nc6, ...Bg4, and aim for a winning 2v1 queenside endgame.',
    dna: { aggression: 80, theoryLoad: 94, symmetry: 16, tacticalDensity: 84, endgameBias: 80 }
  },
  {
    id: 'benoni-modern',
    eco: 'A70',
    name: 'Modern Benoni',
    category: 'Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6', 'Nc3', 'exd5', 'cxd5', 'd6'],
    whiteWinPct: 43,
    drawPct: 25,
    blackWinPct: 32,
    sharpness: 87,
    avgPlies: 68,
    pawnStructure: 'Asymmetrical central majority vs 3-on-2 queenside majority',
    strategicTheme: 'Razor-sharp imbalance where Black pushes ...b5 and uses e5 for minor pieces.',
    whitePlan: 'Break in the center with e4-e5 or f4 before Black activates the dark squares.',
    blackPlan: 'Anchor ...g6/...Bg7, play ...a6/...b5, and pressure White’s e4 pawn.',
    dna: { aggression: 86, theoryLoad: 78, symmetry: 14, tacticalDensity: 86, endgameBias: 60 }
  },
  {
    id: 'english-symmetrical',
    eco: 'A15',
    name: 'English Opening (Botvinnik / Four Knights)',
    category: 'Flank',
    moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3'],
    whiteWinPct: 36,
    drawPct: 38,
    blackWinPct: 26,
    sharpness: 58,
    avgPlies: 84,
    pawnStructure: 'Reversed Sicilian with g3/Bg2 long-diagonal pressure',
    strategicTheme: 'Strategic flanking control of d5 where White combines light-square fianchetto with b4/d4 breaks.',
    whitePlan: 'Develop Bg2, O-O, a3/Rb1/b4 to grab space on the queenside.',
    blackPlan: 'Challenge the center early with ...Bb4 or ...d5 before White completes consolidation.',
    dna: { aggression: 56, theoryLoad: 72, symmetry: 46, tacticalDensity: 60, endgameBias: 78 }
  },
  {
    id: 'catalan-opening',
    eco: 'E06',
    name: 'Catalan Opening',
    category: 'Flank',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O'],
    whiteWinPct: 38,
    drawPct: 40,
    blackWinPct: 22,
    sharpness: 66,
    avgPlies: 88,
    pawnStructure: 'Fianchettoed light-square bishop raking h1-a8',
    strategicTheme: 'Positional squeeze combining QGD soundness with ferocious long-diagonal pressure.',
    whitePlan: 'Recapture or ignore the c4 pawn while dominating c6, b7, and the dark center squares.',
    blackPlan: 'Develop smoothly with ...dxc4 + ...a6/...b5 or return c4 to neutralize the g2 monster.',
    dna: { aggression: 60, theoryLoad: 90, symmetry: 48, tacticalDensity: 66, endgameBias: 88 }
  }
];

export const OPENING_TREE: OpeningTreeChild[] = [
  {
    san: 'e4',
    eco: 'B00',
    label: "King's Pawn Opening",
    freqPct: 47,
    whiteWinPct: 38,
    drawPct: 32,
    blackWinPct: 30,
    children: [
      {
        san: 'e5',
        eco: 'C20',
        label: 'Open Game',
        freqPct: 34,
        whiteWinPct: 37,
        drawPct: 37,
        blackWinPct: 26,
        children: [
          {
            san: 'Nf3',
            eco: 'C40',
            label: "King's Knight Opening",
            freqPct: 86,
            whiteWinPct: 37,
            drawPct: 37,
            blackWinPct: 26,
            children: [
              { san: 'Nc6', eco: 'C44', label: 'Two Knights / Ruy / Italian', freqPct: 76, whiteWinPct: 38, drawPct: 36, blackWinPct: 26 },
              { san: 'Nf6', eco: 'C42', label: 'Petroff Defense', freqPct: 16, whiteWinPct: 30, drawPct: 49, blackWinPct: 21 },
              { san: 'd6', eco: 'C41', label: 'Philidor Defense', freqPct: 8, whiteWinPct: 40, drawPct: 31, blackWinPct: 29 }
            ]
          },
          { san: 'Bc4', eco: 'C23', label: "Bishop's Opening", freqPct: 8, whiteWinPct: 37, drawPct: 32, blackWinPct: 31 },
          { san: 'f4', eco: 'C30', label: "King's Gambit", freqPct: 4, whiteWinPct: 44, drawPct: 19, blackWinPct: 37 }
        ]
      },
      {
        san: 'c5',
        eco: 'B20',
        label: 'Sicilian Defense',
        freqPct: 42,
        whiteWinPct: 38,
        drawPct: 30,
        blackWinPct: 32,
        children: [
          {
            san: 'Nf3',
            eco: 'B27',
            label: 'Open Sicilian Setup',
            freqPct: 79,
            whiteWinPct: 39,
            drawPct: 29,
            blackWinPct: 32,
            children: [
              { san: 'd6', eco: 'B50', label: 'Najdorf / Dragon Route', freqPct: 46, whiteWinPct: 39, drawPct: 28, blackWinPct: 33 },
              { san: 'Nc6', eco: 'B30', label: 'Rossolimo / Sveshnikov', freqPct: 31, whiteWinPct: 38, drawPct: 32, blackWinPct: 30 },
              { san: 'e6', eco: 'B40', label: 'Taimanov / Kan', freqPct: 23, whiteWinPct: 38, drawPct: 31, blackWinPct: 31 }
            ]
          },
          { san: 'Nc3', eco: 'B23', label: 'Closed Sicilian', freqPct: 11, whiteWinPct: 37, drawPct: 30, blackWinPct: 33 },
          { san: 'c3', eco: 'B22', label: 'Alapin Sicilian', freqPct: 8, whiteWinPct: 37, drawPct: 33, blackWinPct: 30 }
        ]
      },
      {
        san: 'e6',
        eco: 'C00',
        label: 'French Defense',
        freqPct: 12,
        whiteWinPct: 39,
        drawPct: 32,
        blackWinPct: 29,
        children: [
          { san: 'd4', eco: 'C01', label: 'Main French Tension', freqPct: 90, whiteWinPct: 40, drawPct: 31, blackWinPct: 29 }
        ]
      },
      {
        san: 'c6',
        eco: 'B10',
        label: 'Caro-Kann Defense',
        freqPct: 10,
        whiteWinPct: 36,
        drawPct: 38,
        blackWinPct: 26,
        children: [
          { san: 'd4', eco: 'B12', label: 'Classical / Advance Setup', freqPct: 88, whiteWinPct: 36, drawPct: 39, blackWinPct: 25 }
        ]
      }
    ]
  },
  {
    san: 'd4',
    eco: 'A40',
    label: "Queen's Pawn Opening",
    freqPct: 35,
    whiteWinPct: 38,
    drawPct: 37,
    blackWinPct: 25,
    children: [
      {
        san: 'Nf6',
        eco: 'A45',
        label: 'Indian Systems',
        freqPct: 58,
        whiteWinPct: 37,
        drawPct: 37,
        blackWinPct: 26,
        children: [
          {
            san: 'c4',
            eco: 'E00',
            label: 'Indian Mainline',
            freqPct: 82,
            whiteWinPct: 38,
            drawPct: 37,
            blackWinPct: 25,
            children: [
              { san: 'e6', eco: 'E20', label: 'Nimzo / Queen’s Indian / Catalan', freqPct: 54, whiteWinPct: 36, drawPct: 40, blackWinPct: 24 },
              { san: 'g6', eco: 'E60', label: "King's Indian / Grünfeld", freqPct: 38, whiteWinPct: 39, drawPct: 31, blackWinPct: 30 },
              { san: 'c5', eco: 'A56', label: 'Benoni / Benko Gambit', freqPct: 8, whiteWinPct: 42, drawPct: 26, blackWinPct: 32 }
            ]
          },
          { san: 'Nf3', eco: 'A46', label: 'Torre / London Move Order', freqPct: 12, whiteWinPct: 36, drawPct: 36, blackWinPct: 28 }
        ]
      },
      {
        san: 'd5',
        eco: 'D00',
        label: 'Closed Double Queen’s Pawn',
        freqPct: 36,
        whiteWinPct: 37,
        drawPct: 39,
        blackWinPct: 24,
        children: [
          {
            san: 'c4',
            eco: 'D06',
            label: "Queen's Gambit",
            freqPct: 78,
            whiteWinPct: 37,
            drawPct: 40,
            blackWinPct: 23,
            children: [
              { san: 'e6', eco: 'D30', label: "Queen's Gambit Declined", freqPct: 46, whiteWinPct: 36, drawPct: 42, blackWinPct: 22 },
              { san: 'c6', eco: 'D10', label: 'Slav Defense', freqPct: 36, whiteWinPct: 35, drawPct: 41, blackWinPct: 24 },
              { san: 'dxc4', eco: 'D20', label: "Queen's Gambit Accepted", freqPct: 18, whiteWinPct: 37, drawPct: 38, blackWinPct: 25 }
            ]
          },
          { san: 'Bf4', eco: 'D02', label: 'London System', freqPct: 16, whiteWinPct: 36, drawPct: 35, blackWinPct: 29 }
        ]
      }
    ]
  },
  {
    san: 'c4',
    eco: 'A10',
    label: 'English Opening',
    freqPct: 10,
    whiteWinPct: 36,
    drawPct: 38,
    blackWinPct: 26,
    children: [
      { san: 'e5', eco: 'A20', label: 'Reversed Sicilian', freqPct: 38, whiteWinPct: 36, drawPct: 38, blackWinPct: 26 },
      { san: 'Nf6', eco: 'A15', label: 'Anglo-Indian System', freqPct: 35, whiteWinPct: 36, drawPct: 39, blackWinPct: 25 },
      { san: 'c5', eco: 'A30', label: 'Symmetrical English', freqPct: 22, whiteWinPct: 35, drawPct: 41, blackWinPct: 24 }
    ]
  },
  {
    san: 'Nf3',
    eco: 'A06',
    label: 'Réti / Zukertort Opening',
    freqPct: 8,
    whiteWinPct: 36,
    drawPct: 39,
    blackWinPct: 25,
    children: [
      { san: 'd5', eco: 'A09', label: 'Réti Counter-Center', freqPct: 44, whiteWinPct: 36, drawPct: 39, blackWinPct: 25 },
      { san: 'Nf6', eco: 'A05', label: 'Symmetrical Knight', freqPct: 38, whiteWinPct: 35, drawPct: 41, blackWinPct: 24 }
    ]
  }
];
