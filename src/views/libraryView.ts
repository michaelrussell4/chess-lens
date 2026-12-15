import {
  EPUB_CHAPTERS,
  EPUB_DOWNLOAD_URL,
  EPUB_FILENAME,
  FREE_CHESS_EPUBS
} from '../data/resources';

export class LibraryView {
  private container: HTMLElement;
  private activeChapter = 1;

  constructor(container: HTMLElement) {
    this.container = container;
    this.render();
  }

  private render(): void {
    const ch =
      EPUB_CHAPTERS.find((c) => c.number === this.activeChapter) ?? EPUB_CHAPTERS[0];

    this.container.innerHTML = `
      <div class="lib-layout">
        <div class="card hero-epub-card">
          <div class="epub-hero-copy">
            <span class="status-pill">Original EPUB 3 Companion</span>
            <h2>The ChessLens Field Guide: Geometry, Graphs &amp; Search</h2>
            <p>
              A concise, mathematically grounded chess manual bundled directly with this site —
              complete with vector board diagrams covering square heatmaps, interaction graphs,
              win-probability curves, the six tactical motifs, and PeSTO engine evaluation.
            </p>
            <div class="toolbar-actions">
              <a class="btn btn-primary" href="${EPUB_DOWNLOAD_URL}" download="${EPUB_FILENAME}">
                ⬇ Download Free EPUB (5 Chapters)
              </a>
              <span class="muted-hint">Works in Apple Books, Kindle, Kobo, Calibre &amp; Thorium</span>
            </div>
          </div>

          <div class="epub-cover-mock" aria-hidden="true">
            <div class="cover-kicker">CHESSLENS PRESS</div>
            <div class="cover-title">Geometry, Graphs &amp; Search</div>
            <div class="cover-formula">P(Win) = 1 / (1 + 10<sup>−cp/400</sup>)</div>
            <div class="cover-foot">EPUB 3 EDITION</div>
          </div>
        </div>

        <div class="lib-grid">
          <div class="card reader-card">
            <div class="card-head-sm">
              <h3>Interactive Chapter Preview</h3>
              <span class="muted-hint">${ch.readingTime}</span>
            </div>
            <div class="chapter-tabs">
              ${EPUB_CHAPTERS.map(
                (c) => `
                <button type="button" class="filter-chip ${c.number === ch.number ? 'active' : ''}" data-ch="${c.number}">
                  Ch. ${c.number}: ${c.title.split(':')[0]}
                </button>
              `
              ).join('')}
            </div>

            <article class="chapter-body">
              <h4>Chapter ${ch.number} — ${ch.title}</h4>
              <p class="chapter-sub">${ch.subtitle}</p>
              <div class="formula-box">
                <span class="formula-label">Core Model</span>
                <code>${ch.keyFormula}</code>
              </div>
              <p>${ch.summary}</p>
              <ul class="chapter-bullets">
                ${ch.bullets.map((b) => `<li>${b}</li>`).join('')}
              </ul>
            </article>
          </div>

          <div class="card resources-card">
            <div class="card-head-sm">
              <h3>Classic Public-Domain ePubs &amp; Open Data</h3>
              <span class="muted-hint">Curated free resources</span>
            </div>
            <div class="res-list">
              ${FREE_CHESS_EPUBS.map(
                (res) => `
                <a class="res-item" href="${res.url}" target="_blank" rel="noopener noreferrer">
                  <div class="res-top">
                    <span class="eco-tag">${res.badge}</span>
                    <strong>${res.title} ↗</strong>
                  </div>
                  <div class="res-org">${res.authorOrOrg}</div>
                  <p>${res.description}</p>
                </a>
              `
              ).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.ch);
        if (!Number.isNaN(n)) {
          this.activeChapter = n;
          this.render();
        }
      });
    });
  }
}
