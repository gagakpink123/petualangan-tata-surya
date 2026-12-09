import * as THREE from 'three';
import * as xb from 'xrblocks';
import { KidAudioSystem } from '../audio/KidAudioSystem';
import { CELESTIAL_DATA, CELESTIAL_MAP } from '../data/celestialData';
import {
  advanceFactIndex,
  evaluateQuizGuess,
  pickNextQuizTarget,
  resolveFocusedTapAction,
  resolveInitialGameState,
  tokenizeWordsForKaraoke,
  type KaraokeWordToken,
} from '../game/gameLogic';
import type { SolarSystemScene } from '../scene/SolarSystemScene';

type GameMode = 'explore' | 'quiz';

export class HudController {
  private root: HTMLElement;
  private scene: SolarSystemScene;
  private audio: KidAudioSystem;

  private mode: GameMode = 'explore';
  private quizTargetId: string | null = null;
  private starCount = 0;
  private factIndexMap: Record<string, number> = {};
  private focusedFactCursor = 0;
  private lastFocusedId: string | null = null;
  private dockExpanded = true;

  // Karaoke subtitle state
  private karaokeTokens: KaraokeWordToken[] = [];
  private karaokeSpans: HTMLSpanElement[] = [];
  private subtitleHideTimer: number | null = null;
  private toastTimer: number | null = null;
  private quizAdvanceTimer: number | null = null;

  // Parent gate hold state
  private parentUnlocked = false;
  private holdRafId: number | null = null;
  private holdStartTs = 0;

  // Key DOM refs
  private titleScreen!: HTMLElement;
  private playingHud!: HTMLElement;
  private btnExplore!: HTMLButtonElement;
  private btnQuiz!: HTMLButtonElement;
  private starCountEl!: HTMLElement;
  private btnSound!: HTMLButtonElement;
  private soundOnIcon!: SVGElement;
  private soundOffIcon!: SVGElement;
  private btnXR!: HTMLButtonElement;
  private quizBanner!: HTMLElement;
  private quizQuestionText!: HTMLElement;
  private subtitleBox!: HTMLElement;
  private subtitleTextEl!: HTMLElement;
  private focusCard!: HTMLElement;
  private focusDot!: HTMLElement;
  private focusName!: HTMLElement;
  private focusCategory!: HTMLElement;
  private selectedObjectBar!: HTMLElement;
  private dockEl!: HTMLElement;
  private btnToggleDock!: HTMLButtonElement;
  private toastEl!: HTMLElement;
  private toastTextEl!: HTMLElement;
  private aboutModal!: HTMLElement;
  private parentGateLocked!: HTMLElement;
  private parentGateUnlocked!: HTMLElement;
  private parentHoldFill!: HTMLElement;
  private btnCopySocial!: HTMLButtonElement;

  private dockButtons = new Map<string, HTMLButtonElement>();
  private worldPosScratch = new THREE.Vector3();

  constructor(
    root: HTMLElement,
    scene: SolarSystemScene,
    audio: KidAudioSystem
  ) {
    this.root = root;
    this.scene = scene;
    this.audio = audio;

    this.renderMarkup();
    this.bindElements();
    this.buildDockItems();
    this.bindEvents();
    this.wireAudioKaraoke();

    this.scene.onCelestialTap = (id) => this.handleCelestialSelected(id);
    this.scene.onInteractionStart = () => this.audio.unlock();

    const initialState = resolveInitialGameState(window.location.search);
    if (initialState === 'playing') {
      this.enterPlayingState(false);
    } else {
      document.body.dataset.state = 'title';
      this.scene.setTitleMode(true);
    }
  }

  private renderMarkup(): void {
    this.root.innerHTML = `
      <!-- TITLE SCREEN -->
      <div id="title-screen" class="title-screen hud-interactive">
        <div class="clay-card title-card">
          <div class="title-emblem" aria-hidden="true">
            <svg viewBox="0 0 100 100" width="82" height="82">
              <circle cx="50" cy="50" r="28" fill="#FFFBEB"/>
              <circle cx="50" cy="50" r="24" fill="#FFD166"/>
              <ellipse cx="50" cy="52" rx="43" ry="12" fill="none" stroke="#38BDF8" stroke-width="7" stroke-linecap="round" transform="rotate(-18 50 50)"/>
              <circle cx="40" cy="46" r="3.8" fill="#1E1B4B"/>
              <circle cx="60" cy="46" r="3.8" fill="#1E1B4B"/>
              <circle cx="38.5" cy="44.5" r="1.4" fill="#FFFFFF"/>
              <circle cx="58.5" cy="44.5" r="1.4" fill="#FFFFFF"/>
              <ellipse cx="34" cy="53" rx="4.2" ry="2.6" fill="#F472B6" opacity="0.8"/>
              <ellipse cx="66" cy="53" rx="4.2" ry="2.6" fill="#F472B6" opacity="0.8"/>
              <path d="M 43 55 Q 50 62 57 55" fill="none" stroke="#1E1B4B" stroke-width="3.4" stroke-linecap="round"/>
              <path d="M18 22 L20 27 L25 29 L20 31 L18 36 L16 31 L11 29 L16 27 Z" fill="#FFFFFF"/>
              <path d="M82 18 L84 22 L88 24 L84 26 L82 30 L80 26 L76 24 L80 22 Z" fill="#FDE047"/>
            </svg>
          </div>
          <h1 class="title-heading">
            Petualangan<br /><span class="title-heading-accent">Tata Surya 3D</span>
          </h1>
          <p class="title-sub">
            Dunia Claymation Lucu &amp; Suara Interaktif Ramah Balita
          </p>
          <button id="btn-start" data-start="true" class="clay-btn clay-btn-amber title-start-btn">
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
              <path d="M7 5.5v13l11-6.5-11-6.5z" fill="#451A03" stroke="#451A03" stroke-width="1.5" stroke-linejoin="round"/>
            </svg>
            <span>Mulai Bermain!</span>
          </button>
          <p class="title-hint-line">Ketuk planet · Geser putar · Cubit perbesar</p>
          <p class="title-credit-row">Karya Adnan Jogja · @adnanjogja</p>
        </div>
      </div>

      <!-- PLAYING HUD -->
      <div id="playing-hud" class="hud-shell is-hidden">
        <div class="hud-top-stack">
          <div class="hud-top-bar">
            <!-- TOP LEFT: JELAJAH & TEBAK YUK -->
            <div class="hud-top-left-group hud-interactive">
              <button id="btn-mode-explore" class="clay-btn clay-btn-amber hud-mode-btn" aria-label="Mode Jelajah">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/>
                  <polygon points="10,10 16,8 14,14 8,16" fill="currentColor"/>
                </svg>
                <span>Jelajah</span>
              </button>
              <button id="btn-mode-quiz" class="clay-btn clay-btn-ghost hud-mode-btn" aria-label="Mode Tebak Yuk">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/>
                  <path d="M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.6-2.5 2-2.5 3.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
                  <circle cx="12" cy="17.2" r="1.3" fill="currentColor"/>
                </svg>
                <span>Tebak Yuk!</span>
              </button>
            </div>

            <div class="hud-top-bar-spacer"></div>

            <!-- TOP RIGHT: STAR, SOUND, FULLSCREEN, XR, ABOUT -->
            <div class="hud-utility-group hud-interactive">
              <div class="clay-pill hud-star-badge" aria-label="Jumlah Bintang">
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <path d="M12 2.6l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 16.9l-5.6 2.9 1.1-6.2L3 9.2l6.2-.9L12 2.6z" fill="#F59E0B" stroke="#B45309" stroke-width="1.3" stroke-linejoin="round"/>
                </svg>
                <span id="star-count">0</span>
              </div>

              <button id="btn-sound" class="clay-btn clay-pill hud-icon-btn" aria-label="Matikan atau Nyalakan Suara" title="Suara">
                <svg id="icon-sound-on" viewBox="0 0 24 24" width="15" height="15">
                  <path d="M4 9h4l5-4v14l-5-4H4V9z" fill="#312E81"/>
                  <path d="M16.5 8.5c1.8 1.9 1.8 5.1 0 7M19 6c3 3.3 3 8.7 0 12" fill="none" stroke="#312E81" stroke-width="2.2" stroke-linecap="round"/>
                </svg>
                <svg id="icon-sound-off" viewBox="0 0 24 24" width="15" height="15" class="is-hidden">
                  <path d="M4 9h4l5-4v14l-5-4H4V9z" fill="#94A3B8"/>
                  <path d="M16 9l5 6M21 9l-5 6" stroke="#E11D48" stroke-width="2.4" stroke-linecap="round"/>
                </svg>
              </button>

              <button id="btn-fullscreen" class="clay-btn clay-pill hud-icon-btn" aria-label="Layar Penuh" title="Layar Penuh">
                <svg viewBox="0 0 24 24" width="14" height="14">
                  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="#312E81" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>

              <button id="btn-enter-xr" class="clay-btn clay-btn-purple hud-pill-btn is-hidden" aria-label="Masuk Mode XR">
                <span>Mode XR</span>
              </button>

              <button id="btn-about" class="clay-btn clay-pill hud-pill-btn" aria-label="Tentang Aplikasi">
                <span>Tentang</span>
              </button>
            </div>
          </div>

          <!-- SELECTED OBJECT BAR (NAMA PLANET, FAKTA SERU, DENGAR LAGI) IN TOP AREA -->
          <div id="selected-object-bar" class="selected-object-bar hud-interactive is-hidden">
            <div id="focus-card" class="clay-pill focus-card">
              <span id="focus-dot" class="focus-dot"></span>
              <div class="focus-card-meta">
                <span id="focus-name" class="focus-title"></span>
                <span id="focus-category" class="focus-category"></span>
              </div>
            </div>

            <button id="btn-more-fact" class="clay-btn clay-btn-pink side-action-btn" aria-label="Fakta Seru" title="Fakta Seru">
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="M12 2a7 7 0 0 0-4.5 12.3c.6.5 1 1.2 1.1 2h6.8c.1-.8.5-1.5 1.1-2A7 7 0 0 0 12 2zm-3 18h6m-5 3h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              </svg>
              <span>Fakta Seru!</span>
            </button>

            <button id="btn-speak-again" class="clay-btn clay-btn-purple side-action-btn" aria-label="Dengar Ulang" title="Dengar Ulang">
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="M4 9h4l5-4v14l-5-4H4V9zm12 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5z" fill="currentColor"/>
              </svg>
              <span>Dengar Lagi</span>
            </button>
          </div>

          <!-- QUIZ BANNER -->
          <div id="quiz-banner" class="clay-card quiz-banner hud-interactive is-hidden">
            <div class="quiz-banner-tag">Ayo Cari Teman Angkasa!</div>
            <p id="quiz-question-text" class="quiz-banner-text"></p>
            <div style="margin-top: 6px;">
              <button id="btn-repeat-quiz" class="clay-btn clay-btn-sky" style="min-height: 30px; padding: 3px 12px; font-size: 0.8rem;">
                Ulangi Petunjuk
              </button>
            </div>
          </div>
        </div>

        <!-- BOTTOM INTERACTION STACK: PLAIN SUBTITLE & PLANET DOCK -->
        <div class="hud-bottom-stack">
          <!-- PLAIN SUBTITLE -->
          <div id="subtitle-box" class="subtitle-box subtitle-hidden">
            <p id="subtitle-text" class="subtitle-text"></p>
          </div>

          <!-- DOCK WRAPPER -->
          <div class="dock-wrapper hud-interactive">
            <button id="btn-toggle-dock" class="clay-btn clay-btn-ghost dock-toggle-btn" aria-label="Buka atau Tutup Daftar Planet" title="Daftar Planet">
              <svg viewBox="0 0 24 24" width="18" height="18">
                <path d="M6 15l6-6 6 6" fill="none" stroke="#312E81" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
            <div id="celestial-dock" class="celestial-dock"></div>
          </div>
        </div>
      </div>

      <!-- CHEERFUL TOAST -->
      <div id="feedback-toast" class="feedback-toast">
        <div class="clay-card feedback-toast-card">
          <p id="feedback-toast-text" class="feedback-toast-text"></p>
        </div>
      </div>

      <!-- PARENT-GATED ABOUT MODAL -->
      <div id="about-modal" class="modal-backdrop hud-interactive is-hidden">
        <div class="clay-card about-card">
          <h2 class="font-display" style="font-size: 1.5rem; margin: 0 0 8px; color: #1e1b4b;">
            Tentang Aplikasi
          </h2>
          <p style="font-size: 0.92rem; font-weight: 700; color: #312e81; line-height: 1.5; margin: 0;">
            <strong>Petualangan Tata Surya &amp; Galaksi 3D</strong> adalah permainan edukasi bergaya <em>claymation</em> yang dirancang khusus untuk balita dengan animasi lucu, suara lembut ramah telinga, dan tombol besar yang mudah disentuh.
          </p>

          <div class="about-panel">
            <p class="font-display" style="font-size: 1rem; font-weight: 700; margin: 0 0 2px; color: #1e1b4b;">
              Dibuat oleh Adnan Jogja
            </p>
            <p style="font-size: 0.85rem; font-weight: 800; color: #4338ca; margin: 0 0 10px;">
              Instagram &amp; Threads: <span style="color: #db2777;">@adnanjogja</span>
            </p>

            <div id="parent-gate-locked">
              <button id="btn-parent-hold" class="clay-btn clay-btn-sky parent-hold-btn">
                <span id="parent-hold-fill" class="parent-hold-fill"></span>
                <span class="parent-hold-label">Tahan 2 detik untuk Tautan Orang Tua</span>
              </button>
            </div>

            <div id="parent-gate-unlocked" class="is-hidden">
              <div class="social-links-row">
                <a href="https://instagram.com/adnanjogja" target="_blank" rel="noopener noreferrer" class="clay-btn clay-btn-pink" style="padding: 8px 14px; font-size: 0.85rem; text-decoration: none;">
                  Instagram
                </a>
                <a href="https://threads.net/@adnanjogja" target="_blank" rel="noopener noreferrer" class="clay-btn clay-btn-sky" style="padding: 8px 14px; font-size: 0.85rem; text-decoration: none;">
                  Threads
                </a>
                <button id="btn-copy-social" class="clay-btn clay-pill" style="padding: 8px 14px; font-size: 0.85rem;">
                  Salin @adnanjogja
                </button>
              </div>
            </div>
          </div>

          <button id="btn-close-about" class="clay-btn clay-btn-amber" style="width: 100%; min-height: 54px; font-size: 1.05rem;">
            Tutup
          </button>
        </div>
      </div>
    `;
  }

  private bindElements(): void {
    const q = <T extends HTMLElement>(id: string): T =>
      document.getElementById(id) as T;

    this.titleScreen = q('title-screen');
    this.playingHud = q('playing-hud');
    this.btnExplore = q('btn-mode-explore');
    this.btnQuiz = q('btn-mode-quiz');
    this.starCountEl = q('star-count');
    this.btnSound = q('btn-sound');
    this.soundOnIcon = document.getElementById('icon-sound-on') as unknown as SVGElement;
    this.soundOffIcon = document.getElementById('icon-sound-off') as unknown as SVGElement;
    this.btnXR = q('btn-enter-xr');
    this.quizBanner = q('quiz-banner');
    this.quizQuestionText = q('quiz-question-text');
    this.subtitleBox = q('subtitle-box');
    this.subtitleTextEl = q('subtitle-text');
    this.focusCard = q('focus-card');
    this.focusDot = q('focus-dot');
    this.focusName = q('focus-name');
    this.focusCategory = q('focus-category');
    this.selectedObjectBar = q('selected-object-bar');
    this.dockEl = q('celestial-dock');
    this.btnToggleDock = q('btn-toggle-dock');
    this.toastEl = q('feedback-toast');
    this.toastTextEl = q('feedback-toast-text');
    this.aboutModal = q('about-modal');
    this.parentGateLocked = q('parent-gate-locked');
    this.parentGateUnlocked = q('parent-gate-unlocked');
    this.parentHoldFill = q('parent-hold-fill');
    this.btnCopySocial = q('btn-copy-social');

    // Reveal XR button only when WebXR is supported by this browser/headset
    void Promise.resolve(xb.core.webXRSessionManager?.isXRSupported?.())
      .then((supported) => {
        if (supported) {
          this.btnXR.classList.remove('is-hidden');
        }
      })
      .catch(() => {
        // Ignore XR support check failures
      });
  }

  private buildDockItems(): void {
    CELESTIAL_DATA.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'clay-dock-item';
      btn.dataset.id = item.id;
      btn.setAttribute('aria-label', item.name);

      const swatch = document.createElement('span');
      swatch.className = 'dock-swatch';
      swatch.style.background = item.color;

      const label = document.createElement('span');
      label.textContent = item.name;

      btn.append(swatch, label);
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.handleCelestialSelected(item.id);
      });
      this.dockEl.appendChild(btn);
      this.dockButtons.set(item.id, btn);
    });
  }

  private bindEvents(): void {
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.enterPlayingState(true);
    });

    // Keyboard shortcut on Title Screen (Enter / Space)
    window.addEventListener('keydown', (e) => {
      if (document.body.dataset.state === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.enterPlayingState(true);
        }
      }
    });

    this.btnExplore.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playPop();
      this.setMode('explore');
    });

    this.btnQuiz.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playPop();
      this.setMode('quiz');
    });

    document
      .getElementById('btn-repeat-quiz')
      ?.addEventListener('click', () => {
        this.audio.unlock();
        const target = this.quizTargetId
          ? CELESTIAL_MAP.get(this.quizTargetId)
          : null;
        if (target) {
          this.audio.speak(`Ayo cari siapa aku? ${target.quizHint}`);
        }
      });

    this.btnSound.addEventListener('click', () => {
      this.audio.enabled = !this.audio.enabled;
      if (this.audio.enabled) {
        this.audio.unlock();
        this.audio.playPop();
      } else {
        this.audio.stopSpeech();
      }
      this.soundOnIcon.classList.toggle('is-hidden', !this.audio.enabled);
      this.soundOffIcon.classList.toggle('is-hidden', this.audio.enabled);
    });

    document
      .getElementById('btn-fullscreen')
      ?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playPop();
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          void document.exitFullscreen?.().catch(() => {});
        }
      });

    this.btnXR.addEventListener('click', () => {
      this.audio.unlock();
      try {
        xb.core.webXRSessionManager?.startSession?.();
      } catch {
        // Ignore session start errors on unsupported devices
      }
    });

    document.getElementById('btn-more-fact')?.addEventListener('click', () => {
      this.audio.unlock();
      const id = this.scene.getFocusedId() ?? this.lastFocusedId;
      if (!id) return;
      const item = CELESTIAL_MAP.get(id);
      if (!item) return;
      const idx = this.factIndexMap[id] ?? 0;
      const fact = item.facts[idx % item.facts.length];
      this.factIndexMap[id] = advanceFactIndex(idx, item.facts.length);
      this.focusedFactCursor = Math.min(
        item.facts.length,
        this.focusedFactCursor + 1
      );
      this.scene.triggerBounce(id, true);
      this.audio.playSoundForProfile(item.soundProfile);
      this.audio.speak(fact);
    });

    document
      .getElementById('btn-speak-again')
      ?.addEventListener('click', () => {
        this.audio.unlock();
        const id = this.scene.getFocusedId() ?? this.lastFocusedId;
        if (!id) return;
        const item = CELESTIAL_MAP.get(id);
        if (item) {
          this.audio.playSoundForProfile(item.soundProfile);
          this.audio.speak(item.intro);
        }
      });

    this.btnToggleDock.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playPop();
      this.dockExpanded = !this.dockExpanded;
      this.dockEl.classList.toggle('is-hidden', !this.dockExpanded);
      this.btnToggleDock.style.transform = this.dockExpanded
        ? 'rotate(0deg)'
        : 'rotate(180deg)';
    });

    // About Modal + 2s Parent Hold Gate
    document.getElementById('btn-about')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playPop();
      this.openAboutModal();
    });

    document
      .getElementById('btn-close-about')
      ?.addEventListener('click', () => {
        this.audio.playPop();
        this.closeAboutModal();
      });

    this.aboutModal.addEventListener('click', (e) => {
      if (e.target === this.aboutModal) {
        this.closeAboutModal();
      }
    });

    const parentHoldBtn = document.getElementById('btn-parent-hold');
    if (parentHoldBtn) {
      const startHold = (): void => {
        if (this.parentUnlocked) return;
        this.holdStartTs = performance.now();
        const tick = (): void => {
          const elapsed = performance.now() - this.holdStartTs;
          const pct = Math.min(100, (elapsed / 2000) * 100);
          this.parentHoldFill.style.width = `${pct}%`;
          if (pct >= 100) {
            this.parentUnlocked = true;
            this.parentGateLocked.classList.add('is-hidden');
            this.parentGateUnlocked.classList.remove('is-hidden');
            this.audio.playSparkle();
            return;
          }
          this.holdRafId = window.requestAnimationFrame(tick);
        };
        this.holdRafId = window.requestAnimationFrame(tick);
      };

      const cancelHold = (): void => {
        if (this.holdRafId !== null) {
          window.cancelAnimationFrame(this.holdRafId);
          this.holdRafId = null;
        }
        if (!this.parentUnlocked) {
          this.parentHoldFill.style.width = '0%';
        }
      };

      parentHoldBtn.addEventListener('pointerdown', startHold);
      parentHoldBtn.addEventListener('pointerup', cancelHold);
      parentHoldBtn.addEventListener('pointerleave', cancelHold);
      parentHoldBtn.addEventListener('pointercancel', cancelHold);
    }

    this.btnCopySocial.addEventListener('click', () => {
      void navigator.clipboard
        ?.writeText('@adnanjogja')
        .then(() => {
          this.btnCopySocial.textContent = 'Disalin!';
          window.setTimeout(() => {
            this.btnCopySocial.textContent = 'Salin @adnanjogja';
          }, 2000);
        })
        .catch(() => {
          this.showToast('Instagram & Threads: @adnanjogja');
        });
    });
  }

  private wireAudioKaraoke(): void {
    this.audio.setKaraokeCallbacks({
      onInit: (text) => this.initKaraokeSubtitle(text),
      onSegmentStart: (offset) => this.updateKaraokeBoundary(offset),
      onWordBoundary: (charIndex) => this.updateKaraokeBoundary(charIndex),
      onSegmentFinish: (endOffset) => this.finishKaraokeSegment(endOffset),
      onDone: (delayMs) => this.hideNarrationSubtitle(delayMs),
    });
  }

  private enterPlayingState(withWelcomeAudio: boolean): void {
    this.titleScreen.classList.add('is-hidden');
    this.playingHud.classList.remove('is-hidden');
    document.body.dataset.state = 'playing';
    this.scene.setTitleMode(false);

    if (withWelcomeAudio) {
      this.audio.unlock();
      this.audio.playSparkle();
      this.audio.speak(
        'Selamat datang di Tata Surya kita! Ketuk planet atau teman angkasa yang ingin kamu kenali ya!'
      );
    }
  }

  private openAboutModal(): void {
    this.parentUnlocked = false;
    this.parentHoldFill.style.width = '0%';
    this.parentGateLocked.classList.remove('is-hidden');
    this.parentGateUnlocked.classList.add('is-hidden');
    this.aboutModal.classList.remove('is-hidden');
    document.body.dataset.state = 'modal';
  }

  private closeAboutModal(): void {
    this.aboutModal.classList.add('is-hidden');
    document.body.dataset.state = 'playing';
  }

  private setMode(newMode: GameMode): void {
    if (this.quizAdvanceTimer !== null) {
      window.clearTimeout(this.quizAdvanceTimer);
      this.quizAdvanceTimer = null;
    }
    this.mode = newMode;
    this.audio.stopSpeech();

    if (newMode === 'explore') {
      this.btnExplore.className = 'clay-btn clay-btn-amber hud-mode-btn';
      this.btnQuiz.className = 'clay-btn clay-btn-ghost hud-mode-btn';
      this.quizBanner.classList.add('is-hidden');
      if (this.scene.getFocusedId() ?? this.lastFocusedId) {
        this.selectedObjectBar.classList.remove('is-hidden');
      }
    } else {
      this.btnQuiz.className = 'clay-btn clay-btn-coral hud-mode-btn';
      this.btnExplore.className = 'clay-btn clay-btn-ghost hud-mode-btn';
      this.quizBanner.classList.remove('is-hidden');
      this.lastFocusedId = null;
      this.focusedFactCursor = 0;
      this.hideFocusCard();
      this.setDockSelection(null);
      this.scene.resetCameraOverview();
      this.startNextQuiz();
    }
  }

  private startNextQuiz(): void {
    const next = pickNextQuizTarget(CELESTIAL_DATA, this.quizTargetId);
    this.quizTargetId = next.id;
    this.quizQuestionText.textContent = next.quizHint;
    this.audio.speak(`Ayo cari siapa aku? ${next.quizHint}`);
  }

  public handleCelestialSelected(id: string): void {
    const item = CELESTIAL_MAP.get(id);
    if (!item) return;

    if (this.mode === 'explore') {
      const alreadyFocused = this.scene.getFocusedId() === id;

      if (!alreadyFocused) {
        this.lastFocusedId = id;
        this.focusedFactCursor = 0;
        this.factIndexMap[id] = 0;
        this.scene.focusCameraOn(id);
        this.scene.triggerBounce(id, false);
        this.showFocusCard(item.name, item.category, item.color);
        this.setDockSelection(id);
        this.audio.playSoundForProfile(item.soundProfile);
        this.audio.speak(item.intro);
      } else {
        const action = resolveFocusedTapAction(
          this.audio.isSpeaking(),
          this.focusedFactCursor,
          item.facts.length
        );
        if (action.type === 'wait-bounce') {
          this.scene.triggerBounce(id, true);
          this.audio.playBounceGiggle();
        } else if (action.type === 'speak-fact') {
          this.focusedFactCursor = action.nextFactCursor;
          this.factIndexMap[id] = advanceFactIndex(
            action.factIndex,
            item.facts.length
          );
          this.scene.triggerBounce(id, true);
          this.audio.playBounceGiggle();
          this.audio.speak(item.facts[action.factIndex]);
        } else {
          this.lastFocusedId = null;
          this.focusedFactCursor = 0;
          this.audio.stopSpeech();
          this.scene.resetCameraOverview();
          this.hideFocusCard();
          this.setDockSelection(null);
          this.audio.playSoftWhoosh();
        }
      }
    } else if (this.mode === 'quiz' && this.quizTargetId) {
      const res = evaluateQuizGuess(id, this.quizTargetId, this.starCount);
      if (res.correct) {
        this.starCount = res.nextStars;
        this.starCountEl.textContent = String(this.starCount);
        this.scene.focusCameraOn(id);
        this.scene.triggerBounce(id, true);
        const worldPos = this.scene.getWorldPositionForId(
          id,
          this.worldPosScratch
        );
        if (worldPos) {
          this.scene.spawnCelebrationBurst(worldPos, 32);
        }
        this.audio.playSparkle();
        this.showToast(`Hebat! Itu ${item.name}!`);
        this.audio.speak(`Hore, betul sekali! Kamu menemukan ${item.name}!`);

        this.quizAdvanceTimer = window.setTimeout(() => {
          if (this.mode === 'quiz') {
            this.scene.resetCameraOverview();
            this.startNextQuiz();
          }
        }, 3600);
      } else {
        this.audio.playGentleBoing();
        this.scene.triggerBounce(id, false);
        this.showToast(`Itu ${item.name}. Ayo coba lagi!`);
        this.audio.speak(
          `Ups, itu teman kita ${item.name}! Ayo cari lagi pelan-pelan ya!`
        );
      }
    }
  }

  private showFocusCard(name: string, category: string, color: string): void {
    this.focusDot.style.background = color;
    this.focusName.textContent = name;
    this.focusCategory.textContent = category;
    this.selectedObjectBar.classList.remove('is-hidden');
  }

  private hideFocusCard(): void {
    this.selectedObjectBar.classList.add('is-hidden');
  }

  private setDockSelection(selectedId: string | null): void {
    this.dockButtons.forEach((btn, id) => {
      const isSelected = id === selectedId;
      btn.classList.toggle('is-selected', isSelected);
      if (isSelected) {
        btn.scrollIntoView({
          behavior: 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    });
  }

  private showToast(msg: string): void {
    this.toastTextEl.textContent = msg;
    this.toastEl.classList.add('is-visible');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 2400);
  }

  private initKaraokeSubtitle(text: string): void {
    if (this.subtitleHideTimer !== null) {
      window.clearTimeout(this.subtitleHideTimer);
      this.subtitleHideTimer = null;
    }
    this.karaokeTokens = tokenizeWordsForKaraoke(text);
    this.karaokeSpans = [];
    this.subtitleTextEl.innerHTML = '';

    this.karaokeTokens.forEach((tok) => {
      const span = document.createElement('span');
      span.className = 'karaoke-word';
      span.textContent = tok.word;
      this.subtitleTextEl.appendChild(span);
      this.karaokeSpans.push(span);
    });

    this.subtitleBox.classList.remove('subtitle-hidden');
  }

  private updateKaraokeBoundary(charIndex: number): void {
    if (this.karaokeTokens.length === 0) return;
    let activeIdx = 0;
    for (let i = 0; i < this.karaokeTokens.length; i++) {
      if (this.karaokeTokens[i].startOffset <= charIndex + 2) {
        activeIdx = i;
      } else {
        break;
      }
    }
    for (let i = 0; i < this.karaokeSpans.length; i++) {
      const span = this.karaokeSpans[i];
      span.classList.toggle('is-spoken', i < activeIdx);
      span.classList.toggle('is-active', i === activeIdx);
    }
  }

  private finishKaraokeSegment(endOffset: number): void {
    for (let i = 0; i < this.karaokeTokens.length; i++) {
      if (this.karaokeTokens[i].endOffset <= endOffset + 1) {
        this.karaokeSpans[i]?.classList.remove('is-active');
        this.karaokeSpans[i]?.classList.add('is-spoken');
      }
    }
  }

  private hideNarrationSubtitle(delayMs: number): void {
    if (this.subtitleHideTimer !== null) {
      window.clearTimeout(this.subtitleHideTimer);
    }
    if (delayMs <= 0) {
      this.subtitleBox.classList.add('subtitle-hidden');
      return;
    }
    this.subtitleHideTimer = window.setTimeout(() => {
      this.subtitleBox.classList.add('subtitle-hidden');
    }, delayMs);
  }
}
