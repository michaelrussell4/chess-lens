"""Build and validate the ChessLens Field Guide EPUB 3 book."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from html import escape
from pathlib import Path
import uuid
import xml.etree.ElementTree as ET
import zipfile

ROOT_DIR = Path(__file__).resolve().parent.parent
EPUB_OUT = ROOT_DIR / "public" / "ChessLens-Field-Guide.epub"

UNICODE_PIECES = {
    "K": "♔", "Q": "♕", "R": "♖", "B": "♗", "N": "♘", "P": "♙",
    "k": "♚", "q": "♛", "r": "♜", "b": "♝", "n": "♞", "p": "♟",
}


def fen_to_svg(fen: str, caption: str) -> str:
    placement = fen.split(" ")[0]
    rows = placement.split("/")
    sq = 32
    pad = 16
    size = pad * 2 + sq * 8
    cells: list[str] = []

    for r_idx, row in enumerate(rows[:8]):
        f_idx = 0
        for ch in row:
            if ch.isdigit():
                for _ in range(int(ch)):
                    is_light = (r_idx + f_idx) % 2 == 0
                    x = pad + f_idx * sq
                    y = pad + r_idx * sq
                    fill = "#e8e2d5" if is_light else "#93a792"
                    cells.append(f'<rect x="{x}" y="{y}" width="{sq}" height="{sq}" fill="{fill}"/>')
                    f_idx += 1
            else:
                is_light = (r_idx + f_idx) % 2 == 0
                x = pad + f_idx * sq
                y = pad + r_idx * sq
                fill = "#e8e2d5" if is_light else "#93a792"
                glyph = UNICODE_PIECES.get(ch, ch)
                color = "#ffffff" if ch.isupper() else "#0f172a"
                stroke = "#0f172a" if ch.isupper() else "none"
                sw = ' stroke="#0f172a" stroke-width="0.6"' if ch.isupper() else ""
                cells.append(f'<rect x="{x}" y="{y}" width="{sq}" height="{sq}" fill="{fill}"/>')
                cells.append(
                    f'<text x="{x + sq / 2}" y="{y + sq * 0.76}" text-anchor="middle" '
                    f'font-size="23" fill="{color}"{sw}>{glyph}</text>'
                )
                f_idx += 1

    coords = []
    for i, f_ch in enumerate("abcdefgh"):
        cx = pad + i * sq + sq / 2
        coords.append(f'<text x="{cx}" y="{size - 3}" text-anchor="middle" font-size="10" fill="#475569">{f_ch}</text>')
    for i in range(8):
        cy = pad + i * sq + sq * 0.62
        coords.append(f'<text x="8" y="{cy}" text-anchor="middle" font-size="10" fill="#475569">{8 - i}</text>')

    return f"""<figure class="diagram">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="260" height="260" role="img" aria-label="{escape(caption)}">
    <rect x="{pad - 1}" y="{pad - 1}" width="{sq * 8 + 2}" height="{sq * 8 + 2}" fill="none" stroke="#334155" stroke-width="1.5"/>
    {''.join(cells)}
    {''.join(coords)}
  </svg>
  <figcaption>{escape(caption)}</figcaption>
</figure>"""


CHAPTERS = [
    {
        "id": "ch1",
        "filename": "chapter1.xhtml",
        "title": "1. The Geometry of Control & Heatmaps",
        "fen": "r2qk2r/pp3ppp/2p1bn2/3p4/3P4/2NBP3/PP3PPP/R2Q1RK1 w kq - 0 10",
        "caption": "Diagram 1: Central square control radiates out from balanced minor-piece coordination.",
        "body": """
<p>Classical chess authors described "space advantage" qualitatively. Data science turns the 64 squares into a measurable vector field. For every square <code>s</code>, count the pseudo-legal attackers from White minus the attackers from Black:</p>
<pre>ControlDelta(s) = WhiteAttackers(s) - BlackAttackers(s)</pre>
<p>Two regions govern middlegame dominance:</p>
<ul>
  <li><strong>The Sweet Center (d4, e4, d5, e5):</strong> Holding a net delta of +2 or higher restricts enemy piece rerouting and fuels central breaks.</li>
  <li><strong>King Zone Ring:</strong> The 3x3 grid centered on each king. When enemy attackers outnumber allied defenders in the king zone, tactical sacrifices become mathematically sound before a single check is given.</li>
</ul>
<p>Contested squares (where both sides exert equal non-zero control) are tactical pivot points where pawn breaks and piece exchanges determine the structural future of the game.</p>
""",
    },
    {
        "id": "ch2",
        "filename": "chapter2.xhtml",
        "title": "2. Chess as a Directed Interaction Graph",
        "fen": "r3kb1r/pp1qnppp/2p5/4p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 2 10",
        "caption": "Diagram 2: Opera Game tension — bishops, queen, and knights form dense attack and x-ray edges.",
        "body": """
<p>Treat every occupied square as a <strong>vertex</strong> and every attack or defense line as a <strong>directed edge</strong>:</p>
<ul>
  <li><strong>Attack Edges (Red):</strong> Piece A captures enemy Piece B legally by ray or jump.</li>
  <li><strong>Defense Edges (Green):</strong> Piece A protects friendly Piece B against capture.</li>
  <li><strong>X-Ray / Pin Edges (Violet):</strong> Slider A hits enemy Piece B with a higher-value enemy target C directly behind B on the same ray.</li>
</ul>
<p>Graph centrality immediately surfaces two critical tactical vulnerabilities:</p>
<pre>Hanging(p)    := AttackedBy(p) &gt; 0 and (DefendedBy(p) == 0 or MinAttackerVal &lt; Val(p))
Overloaded(p) := OutgoingDefensesToAttackedTargets(p) &gt;= 2</pre>
<p>In Paul Morphy's 1858 <em>Opera Game</em>, White's graph centrality climbs almost monotonically even while sacrificing material, because Black's trapped rook on h8 and bishop on f8 contribute zero edges to the board graph.</p>
""",
    },
    {
        "id": "ch3",
        "filename": "chapter3.xhtml",
        "title": "3. Opening Taxonomy & Win Probability",
        "fen": "r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 5",
        "caption": "Diagram 3: Ruy Lopez (Morphy Defense) — rich long-term tension balancing draw rate vs. edge.",
        "body": """
<p>Master corpora translate centipawn evaluations (<code>cp</code>) into smooth Elo win probabilities via the logistic curve:</p>
<pre>P(White Win) = 1 / (1 + 10^(-eval_cp / 400))</pre>
<p>An evaluation shift of +150 centipawns moves White's expected win probability from 50.0% to roughly 70.3%. Plotting openings on a two-dimensional frontier of <strong>Tactical Sharpness</strong> versus <strong>Decisive Rate (100% - Draw%)</strong> highlights a clear strategic trade-off:</p>
<ul>
  <li><strong>High-Variance Arenas:</strong> Sicilian Najdorf, King's Indian, and King's Gambit amplify sharpness (&gt;85) and push decisive game rates above 70%.</li>
  <li><strong>Low-Variance Systems:</strong> Petroff, Queen's Gambit Declined, and Catalan compress variance and leverage small structural endgame edges.</li>
</ul>
""",
    },
    {
        "id": "ch4",
        "filename": "chapter4.xhtml",
        "title": "4. The Six Tactical Motifs Through Graph Theory",
        "fen": "r4rk1/pp3ppp/2q5/3N4/8/6P1/PP3P1P/4R1K1 w - - 0 1",
        "caption": "Diagram 4: 1. Ne7+ creates two simultaneous high-value red edges onto g8 and c6.",
        "body": """
<p>Every tactical combination is a discrete topological jump in the board graph:</p>
<ol>
  <li><strong>Fork:</strong> One vertex jumps so its attack out-degree jumps to 2+ higher-value or undefended targets simultaneously.</li>
  <li><strong>Pin:</strong> A violet X-ray edge turns into a legal movement lock because stepping aside exposes the king or queen behind it.</li>
  <li><strong>Skewer:</strong> Reverse pin — force the high-value target out of check and harvest the piece behind it along the ray.</li>
  <li><strong>Discovered Attack:</strong> Moving a vertex off an allied slider's ray activates two threats in one ply (especially deadly as double check).</li>
  <li><strong>Back-Rank Mate:</strong> An enemy king has zero escape vertices past unmoved f/g/h pawns while an overload sacrifice clears its rank defender.</li>
  <li><strong>Forced Mate in 2:</strong> Cutting all escape edges first with a forcing check or attraction sacrifice.</li>
</ol>
""",
    },
    {
        "id": "ch5",
        "filename": "chapter5.xhtml",
        "title": "5. PeSTO Evaluation & Glass-Box Search",
        "fen": "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
        "caption": "Diagram 5: Zero-mobility king cage — a classic endgame & back-rank horizon pattern.",
        "body": """
<p>ChessLens runs a compact TypeScript Alpha-Beta engine inside a browser Web Worker so every AI move exposes real search telemetry (depth, nodes, beta-cutoffs, nodes/sec, and top-3 candidate trees).</p>
<p>Instead of static piece values, <strong>PeSTO (Piece-Square Tables Only) Tapered Evaluation</strong> blends Middlegame and Endgame weights smoothly by remaining non-pawn material phase (<code>0..24</code>):</p>
<pre>Score = (MG_Score * phase + EG_Score * (24 - phase)) / 24</pre>
<p>Pairings with <strong>MVV-LVA move ordering</strong> (Most Valuable Victim - Least Valuable Attacker) and <strong>Quiescence Search</strong> over unstable captures dramatically boost Alpha-Beta cutoff rates without hiding a black-box heuristic from the student.</p>
""",
    },
]

STYLES_CSS = """body {
  font-family: Georgia, serif;
  line-height: 1.55;
  color: #1e293b;
  margin: 1.2em;
}
h1, h2 {
  font-family: sans-serif;
  color: #0f172a;
}
pre, code {
  font-family: monospace;
  background: #f1f5f9;
  padding: 0.2em 0.4em;
  border-radius: 4px;
}
pre {
  padding: 0.7em;
  overflow-x: auto;
}
figure.diagram {
  text-align: center;
  margin: 1.2em auto;
}
figcaption {
  font-size: 0.88em;
  color: #475569;
  margin-top: 0.4em;
}
"""


def build_chapter_xhtml(title: str, body: str, svg_fig: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>{escape(title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <h1>{escape(title)}</h1>
  {svg_fig}
  {body}
</body>
</html>
"""


def build_epub(out_path: Path = EPUB_OUT) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    book_uuid = str(uuid.uuid5(uuid.NAMESPACE_URL, "https://michaelrussell4.github.io/chess-lens/"))
    modified = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    nav_items = "\n".join(
        f'        <li><a href="{c["filename"]}">{escape(c["title"])}</a></li>' for c in CHAPTERS
    )
    nav_xhtml = f"""<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>ChessLens Field Guide</h1>
    <ol>
{nav_items}
    </ol>
  </nav>
</body>
</html>
"""

    ncx_points = "\n".join(
        f"""    <navPoint id="navPoint-{idx}" playOrder="{idx}">
      <navLabel><text>{escape(c["title"])}</text></navLabel>
      <content src="{c["filename"]}"/>
    </navPoint>"""
        for idx, c in enumerate(CHAPTERS, start=1)
    )
    toc_ncx = f"""<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:{book_uuid}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>The ChessLens Field Guide: Geometry, Graphs &amp; Search</text></docTitle>
  <navMap>
{ncx_points}
  </navMap>
</ncx>
"""

    manifest_items = "\n".join(
        f'    <item id="{c["id"]}" href="{c["filename"]}" media-type="application/xhtml+xml"/>'
        for c in CHAPTERS
    )
    spine_items = "\n".join(f'    <itemref idref="{c["id"]}"/>' for c in CHAPTERS)

    content_opf = f"""<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">urn:uuid:{book_uuid}</dc:identifier>
    <dc:title>The ChessLens Field Guide: Geometry, Graphs &amp; Search</dc:title>
    <dc:creator>ChessLens Press</dc:creator>
    <dc:language>en</dc:language>
    <dc:description>A compact data-science field guide to chess square control heatmaps, attack graphs, opening expectancy, tactical motifs, and PeSTO engine search.</dc:description>
    <meta property="dcterms:modified">{modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="css" href="styles.css" media-type="text/css"/>
{manifest_items}
  </manifest>
  <spine toc="ncx">
{spine_items}
  </spine>
</package>
"""

    container_xml = """<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
"""

    with zipfile.ZipFile(out_path, "w") as zf:
        zf.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        zf.writestr("META-INF/container.xml", container_xml, compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/content.opf", content_opf, compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/nav.xhtml", nav_xhtml, compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/toc.ncx", toc_ncx, compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/styles.css", STYLES_CSS, compress_type=zipfile.ZIP_DEFLATED)
        for ch in CHAPTERS:
            svg_fig = fen_to_svg(ch["fen"], ch["caption"])
            html_doc = build_chapter_xhtml(ch["title"], ch["body"], svg_fig)
            zf.writestr(f'OEBPS/{ch["filename"]}', html_doc, compress_type=zipfile.ZIP_DEFLATED)

    return out_path


def verify_epub(epub_path: Path) -> None:
    with zipfile.ZipFile(epub_path, "r") as zf:
        infos = zf.infolist()
        assert infos[0].filename == "mimetype", f"First entry must be mimetype, got {infos[0].filename}"
        assert infos[0].compress_type == zipfile.ZIP_STORED, "mimetype must be ZIP_STORED"
        assert zf.read("mimetype") == b"application/epub+zip"
        for info in infos:
            if info.filename.endswith((".xml", ".opf", ".xhtml", ".ncx")):
                ET.fromstring(zf.read(info.filename))
    print(f"Verified EPUB 3 OK: {epub_path} ({epub_path.stat().st_size} bytes, {len(CHAPTERS)} chapters)")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    out = build_epub()
    if args.verify:
        verify_epub(out)
    else:
        print(f"Built {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
