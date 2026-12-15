import './styles/main.css';
import { sfx } from './audio/sfx';
import { BoardLabView } from './views/boardLabView';
import { LibraryView } from './views/libraryView';
import { OpeningsView } from './views/openingsView';
import { PlayAiView } from './views/playAiView';
import { TacticsView } from './views/tacticsView';

type TabId = 'lab' | 'openings' | 'tactics' | 'play' | 'library';

const THEME_KEY = 'chess_lens_theme';

function getCurrentTheme(): 'light' | 'dark' {
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'dark' ? 'dark' : 'light';
}

function setTheme(theme: 'light' | 'dark'): void {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
  }
}

function updateSoundButton(): void {
  const btn = document.getElementById('sound-toggle');
  if (!btn) return;
  const muted = sfx.isMuted();
  btn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  btn.classList.toggle('muted', muted);
}

function bootstrap(): void {
  setTheme(getCurrentTheme());
  updateSoundButton();

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    setTheme(getCurrentTheme() === 'dark' ? 'light' : 'dark');
  });

  document.getElementById('sound-toggle')?.addEventListener('click', () => {
    sfx.toggleMute();
    updateSoundButton();
  });

  const tabPanels: Record<TabId, HTMLElement> = {
    lab: document.getElementById('tab-lab')!,
    openings: document.getElementById('tab-openings')!,
    tactics: document.getElementById('tab-tactics')!,
    play: document.getElementById('tab-play')!,
    library: document.getElementById('tab-library')!
  };

  let boardLab: BoardLabView | null = null;
  let openingsView: OpeningsView | null = null;
  let tacticsView: TacticsView | null = null;
  let playAiView: PlayAiView | null = null;
  let libraryView: LibraryView | null = null;

  const ensureMounted = (tab: TabId): void => {
    if (tab === 'lab' && !boardLab) {
      boardLab = new BoardLabView(tabPanels.lab);
    } else if (tab === 'openings' && !openingsView) {
      openingsView = new OpeningsView(tabPanels.openings, {
        onSendToBoardLab: (title, moves) => {
          ensureMounted('lab');
          boardLab?.loadCustomMoves(title, moves);
          switchTab('lab');
        }
      });
    } else if (tab === 'tactics' && !tacticsView) {
      tacticsView = new TacticsView(tabPanels.tactics);
    } else if (tab === 'play' && !playAiView) {
      playAiView = new PlayAiView(tabPanels.play, {
        onSendToBoardLab: (title, moves) => {
          ensureMounted('lab');
          boardLab?.loadCustomMoves(title, moves);
          switchTab('lab');
        }
      });
    } else if (tab === 'library' && !libraryView) {
      libraryView = new LibraryView(tabPanels.library);
    }
  };

  const switchTab = (tab: TabId): void => {
    ensureMounted(tab);
    (Object.keys(tabPanels) as TabId[]).forEach((k) => {
      tabPanels[k].hidden = k !== tab;
    });
    document.querySelectorAll<HTMLButtonElement>('.nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
  };

  document.querySelectorAll<HTMLButtonElement>('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = (btn.dataset.tab as TabId) ?? 'lab';
      switchTab(tab);
    });
  });

  // Initialize default view immediately
  switchTab('lab');
}

bootstrap();
