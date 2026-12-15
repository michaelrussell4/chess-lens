# ChessLens — Interactive Chess & Data Science Lab

A static web application exploring chess through graph theory, square-control vector fields, logistic win-probability curves, and a glass-box alpha-beta AI engine.

**Live Site:** https://michaelrussell4.github.io/chess-lens/

## Modules

1. **Board Lab (Telemetry & Piece Networks)**
   - Live square-control differential heatmaps ($\Delta = \text{White} - \text{Black}$ attackers)
   - Vector arrow overlays for Attacks (red), Defenses (green), and Pins / X-Rays (violet dashed)
   - Bipartite interactive **Piece Interaction Graph** highlighting hanging & overloaded pieces
   - Synchronized **Win Probability / PeSTO Eval / Center Control / Mobility** timeline chart
   - Iconic master games (Morphy, Anderssen, Fischer, Kasparov, Carlsen) plus custom PGN & FEN paste support
2. **Openings Explorer & Repertoire Drill**
   - 24 curated ECO openings mapped on a **Risk vs. Reward (Sharpness vs. Decisive Rate)** scatter plot
   - 5-axis **Opening DNA Radar** (`Aggression`, `Theory`, `Symmetry`, `Tactics`, `Endgame`)
   - Clickable branching move tree with W/D/L bars and interactive **Practice Drill Mode**
3. **Tactics Pattern Trainer & Skill Radar**
   - 18 verified tactical puzzles across 6 motifs (`Fork`, `Pin`, `Skewer`, `Discovered Attack`, `Back-Rank Mate`, `Mate in 2`)
   - Graph-powered hints, live attack vectors, clean streak tracking, and 6-axis Skill Radar persisted in `localStorage`
4. **Play vs. Glass-Box Engine**
   - Tapered PeSTO (Middlegame/Endgame phase-blended) evaluation + Alpha-Beta Negamax + Quiescence + MVV-LVA ordering running inside a Web Worker
   - 4 skill levels (`Casual` through `Master Search`), transparent node/depth/cutoff telemetry, Top-3 candidate evaluations, evaluation bar decomposition, and one-click **"Analyze Game in Board Lab"**
5. **Library & Companion EPUB 3**
   - Includes the custom-generated `ChessLens-Field-Guide.epub` (5 chapters with embedded vector SVG board diagrams) plus interactive chapter previews and curated links to classic public-domain Capablanca & Lasker EPUBs on Project Gutenberg and open Lichess datasets.

## Development

```bash
npm install
npm test          # Vitest suite (analytics, engine, and chess.js validation of all PGNs/openings/puzzles)
npm run build     # Type-check and build static bundle into dist/
uv run python scripts/build_epub.py --verify
```
