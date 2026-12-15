export interface MasterGame {
  id: string;
  title: string;
  event: string;
  year: number;
  white: string;
  black: string;
  result: string;
  eco: string;
  opening: string;
  defaultPly: number;
  summary: string;
  pgn: string;
}

export const MASTER_GAMES: MasterGame[] = [
  {
    id: 'opera-game',
    title: 'The Opera Game (Morphy, 1858)',
    event: 'Paris Opera House',
    year: 1858,
    white: 'Paul Morphy',
    black: 'Duke Karl / Count Isouard',
    result: '1-0',
    eco: 'C41',
    opening: 'Philidor Defense',
    defaultPly: 19, // Right at 10. Nxb5! where Piece Network & Heatmap light up dramatically
    summary:
      'Morphy sacrifices a knight on b5, then a rook on d7, and crowns the attack with Qb8+!! Rd8# — a textbook study in development tempo and piece centrality.',
    pgn: `[Event "Paris Opera"]
[White "Paul Morphy"]
[Black "Duke Karl & Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`
  },
  {
    id: 'immortal-game',
    title: 'The Immortal Game (Anderssen, 1851)',
    event: 'London Informal',
    year: 1851,
    white: 'Adolf Anderssen',
    black: 'Lionel Kieseritzky',
    result: '1-0',
    eco: 'C33',
    opening: "King's Gambit Accepted",
    defaultPly: 37,
    summary:
      'Anderssen gives up a bishop, both rooks, and his queen so three minor pieces can weave a geometric mating net on the dark squares.',
    pgn: `[Event "London"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5
8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8
15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6
21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`
  },
  {
    id: 'game-of-the-century',
    title: 'Game of the Century (Fischer, 1956)',
    event: 'Rosenwald Memorial, New York',
    year: 1956,
    white: 'Donald Byrne',
    black: 'Robert James Fischer',
    result: '0-1',
    eco: 'D97',
    opening: 'Grünfeld Defense',
    defaultPly: 34, // Right at 17...Be6!! leaving the Black queen en prise on b6!
    summary:
      'Thirteen-year-old Bobby Fischer plays 11...Na4 and 17...Be6!! — hanging his queen on b6 to unleash a windmill discovery across the board.',
    pgn: `[Event "Rosenwald Memorial"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6
8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4
14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+
20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1
26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4
32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+
38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`
  },
  {
    id: 'kasparov-immortal',
    title: "Kasparov's Immortal (Wijk aan Zee, 1999)",
    event: 'Hoogovens Wijk aan Zee',
    year: 1999,
    white: 'Garry Kasparov',
    black: 'Veselin Topalov',
    result: '1-0',
    eco: 'B07',
    opening: 'Pirc Defense',
    defaultPly: 47, // 24. Rxd4!! rook sacrifice
    summary:
      'Kasparov launches 24. Rxd4!! pulling Black’s king from g8 all the way to d1 in a historic king hunt across four ranks.',
    pgn: `[Event "Hoogovens"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6
9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4
15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7
21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6
26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3
32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7
38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`
  },
  {
    id: 'carlsen-anand-2013',
    title: 'Carlsen – Anand, Chennai Game 9 (2013)',
    event: 'World Chess Championship',
    year: 2013,
    white: 'Viswanathan Anand',
    black: 'Magnus Carlsen',
    result: '0-1',
    eco: 'E25',
    opening: 'Nimzo-Indian, Sämisch',
    defaultPly: 50,
    summary:
      'A textbook battle of structural pressure vs. kingside initiative: Black neutralizes White’s pawn storm and punishes a single tactical miscalculation on move 28.',
    pgn: `[Event "WCh 2013"]
[White "Viswanathan Anand"]
[Black "Magnus Carlsen"]
[Result "0-1"]

1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. f3 d5 5. a3 Bxc3+ 6. bxc3 c5 7. cxd5 exd5
8. e3 c4 9. Ne2 Nc6 10. g4 O-O 11. Bg2 Na5 12. O-O Nb3 13. Ra2 b5
14. Ng3 a5 15. g5 Ne8 16. e4 Nxc1 17. Qxc1 Ra6 18. e5 Nc7 19. f4 b4
20. axb4 axb4 21. Rxa6 Nxa6 22. f5 b3 23. Qf4 Nc7 24. f6 g6 25. Qh4 Ne8
26. Qh6 b2 27. Rf4 b1=Q+ 28. Nf1 Qe1 0-1`
  }
];
