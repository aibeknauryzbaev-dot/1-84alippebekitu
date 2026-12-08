/* =====================================================================
   ВЕЛОСИПЕД ЖАРЫСЫ – МӘРЕГЕ ЖЕТ! (1-сынып Әліппе, Вв дыбысы және әрпі)
   Offline HTML5 / CSS3 / Vanilla JS / Web Audio API
   ===================================================================== */
(function () {
  'use strict';

  // Helper so standalone.html can inject Base64 URIs seamlessly
  function assetUrl(relPath) {
    if (window.EMBEDDED_ASSETS && window.EMBEDDED_ASSETS[relPath]) {
      return window.EMBEDDED_ASSETS[relPath];
    }
    return relPath;
  }

  // ==================== EXACT ROAD CENTERLINE (NORMALIZED 0..1) ====================
  // Visually verified against background.png (1920x1080)
  const DEFAULT_ROAD_POINTS = [
    { x: 0.055, y: 0.960 }, // Start
    { x: 0.145, y: 0.885 },
    { x: 0.240, y: 0.805 },
    { x: 0.350, y: 0.775 },
    { x: 0.455, y: 0.800 },
    { x: 0.545, y: 0.855 }, // Wooden bridge
    { x: 0.665, y: 0.895 },
    { x: 0.785, y: 0.860 },
    { x: 0.852, y: 0.765 },
    { x: 0.858, y: 0.655 }, // Right hairpin
    { x: 0.805, y: 0.555 },
    { x: 0.715, y: 0.495 },
    { x: 0.590, y: 0.478 },
    { x: 0.450, y: 0.505 },
    { x: 0.320, y: 0.505 },
    { x: 0.218, y: 0.455 },
    { x: 0.178, y: 0.365 }, // Left hairpin
    { x: 0.215, y: 0.275 },
    { x: 0.300, y: 0.210 },
    { x: 0.415, y: 0.165 },
    { x: 0.530, y: 0.158 },
    { x: 0.665, y: 0.168 },
    { x: 0.785, y: 0.150 },
    { x: 0.875, y: 0.095 }, // Finish gate stretch
    { x: 0.945, y: 0.038 }  // Finish exit
  ];

  // ==================== CATMULL-ROM SPLINE & ARC LENGTH ====================
  function buildSplineSamples(points, samplesPerSeg) {
    const raw = [];
    const n = points.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(n - 1, i + 2)];
      for (let s = 0; s < samplesPerSeg; s++) {
        const t = s / samplesPerSeg;
        const t2 = t * t;
        const t3 = t2 * t;
        const x = 0.5 * (
          (2 * p1.x) +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
        );
        const y = 0.5 * (
          (2 * p1.y) +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
        );
        raw.push({ x, y, dist: 0 });
      }
    }
    raw.push({ x: points[n - 1].x, y: points[n - 1].y, dist: 0 });

    let total = 0;
    for (let i = 1; i < raw.length; i++) {
      const dx = (raw[i].x - raw[i - 1].x) * 16;
      const dy = (raw[i].y - raw[i - 1].y) * 9;
      total += Math.hypot(dx, dy);
      raw[i].dist = total;
    }
    return { samples: raw, totalLength: total };
  }

  function getPointAtFraction(spline, frac) {
    const f = Math.max(0, Math.min(1, frac));
    const targetDist = f * spline.totalLength;
    const arr = spline.samples;
    let lo = 0;
    let hi = arr.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].dist < targetDist) lo = mid;
      else hi = mid;
    }
    const a = arr[lo];
    const b = arr[hi];
    const segLen = b.dist - a.dist || 1;
    const localT = (targetDist - a.dist) / segLen;
    const x = a.x + (b.x - a.x) * localT;
    const y = a.y + (b.y - a.y) * localT;
    const dx = (b.x - a.x) * 16;
    const dy = (b.y - a.y) * 9;
    return { x, y, dx, dy };
  }

  function pickDirectionSprite(dx, dy) {
    const angle = Math.atan2(dy, dx) * (180 / Math.PI); // -180..180, 0 = right, -90 = up, 90 = down
    if (angle >= -22.5 && angle < 22.5) return 'assets/velosha_right.png';
    if (angle >= 22.5 && angle < 67.5) return 'assets/velosha_down_right.png';
    if (angle >= 67.5 && angle < 112.5) return 'assets/velosha_down.png';
    if (angle >= 112.5 && angle < 157.5) return 'assets/velosha_down_left.png';
    if (angle >= 157.5 || angle < -157.5) return 'assets/velosha_left.png';
    if (angle >= -157.5 && angle < -112.5) return 'assets/velosha_up_left.png';
    if (angle >= -112.5 && angle < -67.5) return 'assets/velosha_up.png';
    return 'assets/velosha_up_right.png';
  }

  // ==================== WEB AUDIO API SOUND ENGINE ====================
  const SoundEngine = {
    ctx: null,
    muted: false,
    volume: 0.75,

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
    },

    tone(freq, dur, type, gainVal, delay) {
      if (this.muted || this.volume <= 0) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = (gainVal || 0.18) * this.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },

    click() {
      this.tone(580, 0.06, 'triangle', 0.15, 0);
    },

    bell() {
      this.tone(1568, 0.25, 'sine', 0.22, 0);
      this.tone(2349, 0.2, 'sine', 0.12, 0.02);
      this.tone(1568, 0.35, 'sine', 0.2, 0.14);
    },

    countdown(isGo) {
      if (isGo) {
        this.tone(523.25, 0.12, 'triangle', 0.22, 0);
        this.tone(659.25, 0.12, 'triangle', 0.22, 0.08);
        this.tone(783.99, 0.14, 'triangle', 0.24, 0.16);
        this.tone(1046.5, 0.32, 'sine', 0.26, 0.24);
        setTimeout(() => this.bell(), 240);
      } else {
        this.tone(520, 0.14, 'triangle', 0.2, 0);
      }
    },

    openTask() {
      this.tone(440, 0.1, 'sine', 0.15, 0);
      this.tone(660, 0.15, 'sine', 0.16, 0.07);
    },

    correct() {
      this.tone(523.25, 0.14, 'triangle', 0.22, 0);
      this.tone(659.25, 0.14, 'triangle', 0.22, 0.09);
      this.tone(783.99, 0.16, 'triangle', 0.24, 0.18);
      this.tone(1046.5, 0.34, 'sine', 0.26, 0.27);
    },

    wrong() {
      // Gentle encouraging marimba dip (never harsh or scary)
      this.tone(330, 0.14, 'sine', 0.14, 0);
      this.tone(277, 0.2, 'sine', 0.13, 0.11);
    },

    star() {
      this.tone(987.77, 0.1, 'sine', 0.18, 0);
      this.tone(1318.5, 0.24, 'sine', 0.2, 0.07);
    },

    pedalTick() {
      this.tone(240 + Math.random() * 45, 0.045, 'triangle', 0.05, 0);
    },

    checkpointReached() {
      this.tone(659.25, 0.12, 'sine', 0.18, 0);
      this.tone(880, 0.2, 'sine', 0.2, 0.09);
    },

    victory() {
      const notes = [
        [523.25, 0.14, 0.0],
        [659.25, 0.14, 0.12],
        [783.99, 0.14, 0.24],
        [1046.5, 0.24, 0.36],
        [880.0, 0.14, 0.56],
        [1046.5, 0.5, 0.70]
      ];
      notes.forEach(([f, d, t]) => this.tone(f, d, 'triangle', 0.25, t));
      setTimeout(() => this.bell(), 420);
    }
  };

  // ==================== PERSISTENT SETTINGS & STATE ====================
  const STORAGE_KEY = 'velosiped_zharysy_v1';

  const defaultSettings = {
    mode: 'full', // express (5), standard (6), full (10), random (10 from 20)
    timerSeconds: 0, // 0, 180, 300
    animSpeed: 1, // 0.7, 1, 1.5
    volume: 75,
    muted: false,
    showTeacherHintBtn: false,
    customCheckpoints: null // optional array of {x, y} overrides
  };

  let settings = Object.assign({}, defaultSettings);
  let questionBank = JSON.parse(JSON.stringify(window.DEFAULT_QUESTIONS || []));
  let selectedQuestionIds = questionBank.filter(q => q.pool === 'main').map(q => q.id);

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.settings) settings = Object.assign({}, defaultSettings, parsed.settings);
      if (Array.isArray(parsed.questionBank) && parsed.questionBank.length >= 10) {
        questionBank = parsed.questionBank;
      }
      if (Array.isArray(parsed.selectedQuestionIds) && parsed.selectedQuestionIds.length >= 5) {
        selectedQuestionIds = parsed.selectedQuestionIds;
      }
    } catch (e) {
      // Ignore storage errors in restricted environments
    }
  }

  function saveStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        settings,
        questionBank,
        selectedQuestionIds
      }));
    } catch (e) {
      // Ignore storage errors
    }
  }

  loadStorage();
  SoundEngine.volume = settings.volume / 100;
  SoundEngine.muted = !!settings.muted;

  // ==================== RUNTIME GAME STATE ====================
  const spline = buildSplineSamples(DEFAULT_ROAD_POINTS, 22);
  let activeTasks = [];
  let checkpointFractions = [];
  let checkpointCoords = []; // {x, y}
  let currentIndex = 0; // 0 .. activeTasks.length
  let completedSet = new Set();
  let starsEarned = 0;
  let resultsLog = [];
  let currentTaskOpen = null;
  let taskResolved = false;
  let isAnimating = false;
  let currentVeloshaFrac = 0.015;
  let timerInterval = null;
  let timerRemaining = 0;
  let timerNotified = false;
  let isCalibrating = false;
  let editingQuestionId = null;
  let confettiRaf = null;

  // Syllable builder state
  let syllableSlotsState = [];
  let syllableUsedIndices = new Set();

  // ==================== DOM REFERENCES ====================
  const $ = id => document.getElementById(id);

  const startScreen = $('start-screen');
  const gameScreen = $('game-screen');
  const victoryScreen = $('victory-screen');
  const countdownOverlay = $('countdown-overlay');
  const countdownText = $('countdown-text');

  const hudTaskCount = $('hud-task-count');
  const hudStarsCount = $('hud-stars-count');
  const hudStarsTarget = $('hud-stars-target');
  const hudProgressFill = $('hud-progress-fill');
  const hudProgressPct = $('hud-progress-pct');
  const hudTimerPill = $('hud-timer-pill');
  const hudTimerVal = $('hud-timer-val');

  const mapStage = $('map-stage');
  const trackGuidePath = $('track-guide-path');
  const checkpointsLayer = $('checkpoints-layer');
  const trailLayer = $('trail-layer');
  const veloshaRider = $('velosha-rider');
  const veloshaSprite = $('velosha-sprite');
  const algyrEl = $('algyr-el');
  const zerekEl = $('zerek-el');
  const mapPromptText = $('map-prompt-text');
  const openActiveBtn = $('open-active-btn');
  const calibrationBar = $('calibration-bar');

  const taskModalBackdrop = $('task-modal-backdrop');
  const taskBadge = $('task-badge');
  const taskQuestion = $('task-question');
  const taskVisualArea = $('task-visual-area');
  const taskInteractiveArea = $('task-interactive-area');
  const taskExtraActions = $('task-extra-actions');
  const taskVeloshaImg = $('task-velosha-img');
  const taskFeedbackPill = $('task-feedback-pill');
  const taskTeacherHintBtn = $('task-teacher-hint-btn');

  const rulesModalBackdrop = $('rules-modal-backdrop');
  const teacherModalBackdrop = $('teacher-modal-backdrop');
  const summaryModalBackdrop = $('summary-modal-backdrop');
  const toastBanner = $('toast-banner');

  // ==================== HELPER UI FUNCTIONS ====================
  let toastTimer = null;
  function showToast(msg, duration) {
    toastBanner.textContent = msg;
    toastBanner.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastBanner.classList.add('hidden');
    }, duration || 2800);
  }

  function highlightLetterV(word) {
    return word.replace(/([Вв])/g, '<span class="letter-v">$1</span>');
  }

  function updateSoundButtons() {
    const icon = SoundEngine.muted ? '🔇' : '🔊';
    $('start-sound-btn').textContent = icon;
    $('hud-sound-btn').textContent = icon;
  }

  function toggleSound() {
    SoundEngine.muted = !SoundEngine.muted;
    settings.muted = SoundEngine.muted;
    saveStorage();
    updateSoundButtons();
    if (!SoundEngine.muted) SoundEngine.bell();
  }

  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      }
    } catch (e) {
      // Ignore fullscreen restrictions
    }
  }

  function switchScreen(target) {
    [startScreen, gameScreen, victoryScreen].forEach(sc => {
      if (sc === target) sc.classList.remove('screen-hidden');
      else sc.classList.add('screen-hidden');
    });
  }

  // ==================== BUILD ACTIVE SESSION TASKS ====================
  function buildSessionTasks() {
    const poolById = new Map(questionBank.map(q => [q.id, q]));
    let list = [];
    if (settings.mode === 'express') {
      // 5 key tasks covering sound, color, picture, syllable, story
      const ids = [1, 2, 3, 7, 10];
      list = ids.map(id => poolById.get(id)).filter(Boolean);
    } else if (settings.mode === 'standard') {
      const ids = [1, 2, 3, 6, 7, 10];
      list = ids.map(id => poolById.get(id)).filter(Boolean);
    } else if (settings.mode === 'random') {
      const shuffled = questionBank.slice().sort(() => Math.random() - 0.5);
      list = shuffled.slice(0, Math.min(10, shuffled.length));
    } else {
      // Full mode: use selectedQuestionIds in order (default 1..10)
      list = selectedQuestionIds.map(id => poolById.get(id)).filter(Boolean);
      if (list.length === 0) list = questionBank.slice(0, 10);
    }
    return list;
  }

  // ==================== TRACK GUIDE & CHECKPOINTS ====================
  function renderTrackGuide() {
    const pts = spline.samples;
    if (!pts.length) return;
    let d = `M ${(pts[0].x * 1920).toFixed(1)} ${(pts[0].y * 1080).toFixed(1)}`;
    for (let i = 3; i < pts.length; i += 3) {
      d += ` L ${(pts[i].x * 1920).toFixed(1)} ${(pts[i].y * 1080).toFixed(1)}`;
    }
    trackGuidePath.setAttribute('d', d);
  }

  function computeCheckpointPositions(count) {
    // Spread checkpoints evenly from frac 0.08 to 0.87 so Start is at 0.015 and Finish Gate is at 0.94
    checkpointFractions = [];
    checkpointCoords = [];
    const startFrac = 0.085;
    const endFrac = 0.865;
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0.5 : startFrac + (i / (count - 1)) * (endFrac - startFrac);
      checkpointFractions.push(f);
      if (settings.customCheckpoints && settings.customCheckpoints.length === count) {
        checkpointCoords.push({
          x: settings.customCheckpoints[i].x,
          y: settings.customCheckpoints[i].y
        });
      } else {
        const pt = getPointAtFraction(spline, f);
        checkpointCoords.push({ x: pt.x, y: pt.y });
      }
    }
  }

  function renderCheckpoints() {
    checkpointsLayer.innerHTML = '';
    activeTasks.forEach((task, idx) => {
      const coord = checkpointCoords[idx];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'checkpoint-node';
      btn.dataset.index = String(idx);
      btn.style.left = (coord.x * 100).toFixed(2) + '%';
      btn.style.top = (coord.y * 100).toFixed(2) + '%';

      const isDone = completedSet.has(idx);
      const isActive = idx === currentIndex && !isDone;
      let imgPath = 'assets/checkpoint_locked.png';
      if (isDone) {
        btn.classList.add('completed');
        imgPath = 'assets/checkpoint_completed.png';
      } else if (isActive) {
        btn.classList.add('active');
        imgPath = 'assets/checkpoint_active.png';
      } else {
        btn.classList.add('locked');
      }

      if (isCalibrating) btn.classList.add('calibrating');

      btn.innerHTML = `
        <img src="${assetUrl(imgPath)}" alt="${idx + 1}-бақылау нүктесі">
        <span class="checkpoint-num">${idx + 1}</span>
      `;

      btn.addEventListener('click', () => {
        if (isCalibrating) return;
        if (isAnimating) return;
        if (idx === currentIndex && !completedSet.has(idx)) {
          openTaskModal(idx);
        } else if (idx > currentIndex) {
          SoundEngine.click();
          showToast(`Алдымен ${currentIndex + 1}-бақылау нүктесін орындаңыз!`, 1800);
        }
      });

      // Drag support in Track Calibration Mode
      btn.addEventListener('pointerdown', e => {
        if (!isCalibrating) return;
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        const onMove = ev => {
          const rect = mapStage.getBoundingClientRect();
          const nx = Math.max(0.04, Math.min(0.96, (ev.clientX - rect.left) / rect.width));
          const ny = Math.max(0.11, Math.min(0.95, (ev.clientY - rect.top) / rect.height));
          checkpointCoords[idx] = { x: nx, y: ny };
          btn.style.left = (nx * 100).toFixed(2) + '%';
          btn.style.top = (ny * 100).toFixed(2) + '%';
        };
        const onUp = ev => {
          btn.releasePointerCapture(ev.pointerId);
          btn.removeEventListener('pointermove', onMove);
          btn.removeEventListener('pointerup', onUp);
        };
        btn.addEventListener('pointermove', onMove);
        btn.addEventListener('pointerup', onUp);
      });

      checkpointsLayer.appendChild(btn);
    });
  }

  function positionVeloshaAt(x, y, spritePath) {
    veloshaRider.style.left = (x * 100).toFixed(2) + '%';
    veloshaRider.style.top = (y * 100).toFixed(2) + '%';
    if (spritePath) {
      const targetSrc = assetUrl(spritePath);
      if (veloshaSprite.getAttribute('src') !== targetSrc) {
        veloshaSprite.src = targetSrc;
      }
    }
  }

  function spawnTrailSparkle(x, y) {
    const dot = document.createElement('div');
    dot.className = 'sparkle-dot';
    dot.style.left = (x * 100).toFixed(2) + '%';
    dot.style.top = (y * 100).toFixed(2) + '%';
    trailLayer.appendChild(dot);
    setTimeout(() => dot.remove(), 760);
  }

  // Smoothly animate Velosha along the road spline from fromFrac to toFrac
  function animateVeloshaAlongTrack(fromFrac, toFrac, onDone) {
    isAnimating = true;
    veloshaRider.classList.add('riding');
    openActiveBtn.disabled = true;

    const baseDuration = 1450; // ~1.45s
    const duration = Math.max(700, baseDuration / (settings.animSpeed || 1));
    const startTime = performance.now();
    let lastSparkleTime = 0;
    let lastPedalTime = 0;

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function step(now) {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / duration);
      const eased = easeInOutCubic(rawT);
      const f = fromFrac + (toFrac - fromFrac) * eased;
      const pt = getPointAtFraction(spline, f);
      const dirSprite = pickDirectionSprite(pt.dx, pt.dy);
      positionVeloshaAt(pt.x, pt.y, dirSprite);

      if (now - lastSparkleTime > 55) {
        spawnTrailSparkle(pt.x, pt.y);
        lastSparkleTime = now;
      }
      if (now - lastPedalTime > 170) {
        SoundEngine.pedalTick();
        lastPedalTime = now;
      }

      if (rawT < 1) {
        requestAnimationFrame(step);
      } else {
        currentVeloshaFrac = toFrac;
        veloshaRider.classList.remove('riding');
        isAnimating = false;
        openActiveBtn.disabled = false;
        SoundEngine.checkpointReached();
        if (onDone) onDone();
      }
    }
    requestAnimationFrame(step);
  }

  // ==================== HUD & TIMER ====================
  function updateHud() {
    const total = activeTasks.length;
    const shownTask = Math.min(currentIndex + 1, total);
    hudTaskCount.textContent = `${shownTask}/${total}`;
    hudStarsCount.textContent = String(starsEarned);
    const pct = total > 0 ? Math.round((completedSet.size / total) * 100) : 0;
    hudProgressFill.style.width = pct + '%';
    hudProgressPct.textContent = pct + '%';

    if (currentIndex < total) {
      mapPromptText.textContent = `${currentIndex + 1}-бақылау нүктесі ашық! Тапсырманы бастау үшін нүктені басыңыз.`;
      openActiveBtn.textContent = `${currentIndex + 1}-тапсырманы ашу`;
      openActiveBtn.classList.remove('hidden');
    } else {
      mapPromptText.textContent = 'Мәреге жеттік! Жарайсыңдар!';
      openActiveBtn.classList.add('hidden');
    }
  }

  function startTimerIfEnabled() {
    clearInterval(timerInterval);
    timerNotified = false;
    hudTimerPill.classList.remove('timer-ended');
    if (!settings.timerSeconds || settings.timerSeconds <= 0) {
      hudTimerPill.classList.add('hidden');
      return;
    }
    timerRemaining = settings.timerSeconds;
    hudTimerPill.classList.remove('hidden');
    renderTimerDisplay();
    timerInterval = setInterval(() => {
      if (timerRemaining > 0) {
        timerRemaining--;
        renderTimerDisplay();
        if (timerRemaining === 0 && !timerNotified) {
          timerNotified = true;
          hudTimerPill.classList.add('timer-ended');
          SoundEngine.bell();
          showToast('⏱ Уақыт аяқталды! Ойынды жалғастыруға болады.', 4200);
        }
      }
    }, 1000);
  }

  function renderTimerDisplay() {
    const m = Math.floor(timerRemaining / 60);
    const s = timerRemaining % 60;
    hudTimerVal.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ==================== FLYING STAR ANIMATION ====================
  function launchFlyingStar(fromX, fromY) {
    const targetRect = hudStarsTarget.getBoundingClientRect();
    const star = document.createElement('img');
    star.src = assetUrl('assets/star.png');
    star.className = 'flying-star';
    star.style.left = fromX + 'px';
    star.style.top = fromY + 'px';
    document.body.appendChild(star);

    SoundEngine.star();
    requestAnimationFrame(() => {
      star.style.left = (targetRect.left + targetRect.width / 2 - 28) + 'px';
      star.style.top = (targetRect.top + targetRect.height / 2 - 28) + 'px';
      star.style.transform = 'scale(0.55) rotate(360deg)';
      star.style.opacity = '0.9';
    });

    setTimeout(() => {
      star.remove();
      hudStarsTarget.style.transform = 'scale(1.18)';
      setTimeout(() => { hudStarsTarget.style.transform = ''; }, 180);
    }, 760);
  }

  // ==================== START & RESET GAME ====================
  function initNewRace(skipCountdown) {
    stopConfetti();
    activeTasks = buildSessionTasks();
    completedSet = new Set();
    currentIndex = 0;
    starsEarned = 0;
    resultsLog = [];
    currentTaskOpen = null;
    taskResolved = false;
    isAnimating = false;
    currentVeloshaFrac = 0.018;

    algyrEl.classList.remove('excited');
    zerekEl.classList.remove('excited');
    taskModalBackdrop.classList.add('hidden');
    summaryModalBackdrop.classList.add('hidden');

    computeCheckpointPositions(activeTasks.length);
    renderTrackGuide();
    renderCheckpoints();

    const startPt = getPointAtFraction(spline, currentVeloshaFrac);
    positionVeloshaAt(startPt.x, startPt.y, 'assets/velosha_right.png');
    updateHud();

    if (skipCountdown) {
      switchScreen(gameScreen);
      startTimerIfEnabled();
      return;
    }

    runCountdown(() => {
      switchScreen(gameScreen);
      startTimerIfEnabled();
    });
  }

  function runCountdown(onComplete) {
    const steps = ['3...', '2...', '1...', 'Алға!'];
    let i = 0;
    countdownOverlay.classList.remove('hidden');

    function nextStep() {
      if (i >= steps.length) {
        countdownOverlay.classList.add('hidden');
        onComplete();
        return;
      }
      countdownText.textContent = steps[i];
      // Retrigger CSS animation
      countdownText.style.animation = 'none';
      void countdownText.offsetWidth;
      countdownText.style.animation = 'popCount 0.7s cubic-bezier(0.22, 1.25, 0.36, 1)';
      SoundEngine.countdown(i === steps.length - 1);
      i++;
      setTimeout(nextStep, i === steps.length ? 780 : 720);
    }
    nextStep();
  }

  // ==================== TASK MODAL RENDERING ====================
  function setVeloshaMood(mood, text) {
    const map = {
      normal: 'assets/velosha.png',
      happy: 'assets/velosha_happy.png',
      thinking: 'assets/velosha_thinking.png'
    };
    taskVeloshaImg.src = assetUrl(map[mood] || map.normal);
    taskVeloshaImg.classList.remove('bounce-happy');
    if (mood === 'happy') {
      void taskVeloshaImg.offsetWidth;
      taskVeloshaImg.classList.add('bounce-happy');
    }
    taskFeedbackPill.classList.remove('success', 'try-again');
    if (mood === 'happy') taskFeedbackPill.classList.add('success');
    if (mood === 'thinking') taskFeedbackPill.classList.add('try-again');
    taskFeedbackPill.textContent = text;
  }

  function openTaskModal(idx) {
    if (isAnimating || idx !== currentIndex) return;
    const task = activeTasks[idx];
    if (!task) return;

    currentTaskOpen = { idx, task, attempts: 0 };
    taskResolved = false;

    SoundEngine.openTask();
    taskBadge.textContent = task.badge || `${idx + 1}-ТАПСЫРМА`;
    taskQuestion.textContent = task.question;
    taskVisualArea.innerHTML = '';
    taskInteractiveArea.innerHTML = '';
    taskExtraActions.innerHTML = '';
    taskExtraActions.classList.add('hidden');

    taskTeacherHintBtn.classList.toggle('hidden', !settings.showTeacherHintBtn || task.type === 'story_open');
    setVeloshaMood('normal', 'Ойланып, дұрыс жауапты таңда!');

    renderTaskContent(task);
    taskModalBackdrop.classList.remove('hidden');
  }

  function renderTaskContent(task) {
    const type = task.type;

    if (type === 'choice') {
      if (task.image) {
        taskVisualArea.innerHTML = `<img class="task-hero-img" src="${assetUrl(task.image)}" alt="">`;
      }
      task.options.forEach((optText, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn';
        btn.dataset.optIdx = String(i);
        btn.textContent = optText;
        btn.addEventListener('click', () => handleChoiceClick(btn, i === task.correctIndex, task));
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'color') {
      task.options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-circle-btn';
        btn.dataset.optIdx = String(i);
        btn.style.background = `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45), ${opt.color} 55%, ${opt.ring} 100%)`;
        btn.textContent = opt.label;
        btn.addEventListener('click', () => handleChoiceClick(btn, i === task.correctIndex, task));
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'image_choice' || type === 'letter_position') {
      task.options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn';
        btn.dataset.optIdx = String(i);
        const labelHtml = task.hideLabelsInitially
          ? `<span class="option-label hidden" data-word="${opt.label}"></span>`
          : `<span class="option-label" data-word="${opt.label}">${opt.label}</span>`;
        btn.innerHTML = `<img class="option-img" src="${assetUrl(opt.img)}" alt="">${labelHtml}`;
        btn.addEventListener('click', () => {
          handleChoiceClick(btn, i === task.correctIndex, task, () => {
            const lbl = btn.querySelector('.option-label');
            if (lbl) {
              lbl.classList.remove('hidden');
              lbl.innerHTML = highlightLetterV(opt.label);
            }
          });
        });
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'syllable_count') {
      taskVisualArea.innerHTML = `
        <img class="task-hero-img" src="${assetUrl(task.image)}" alt="">
        <div id="syllable-word-box" class="task-word-display">${task.displayWord}</div>
      `;
      task.options.forEach((optText, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn';
        btn.dataset.optIdx = String(i);
        btn.textContent = optText;
        btn.addEventListener('click', () => {
          handleChoiceClick(btn, i === task.correctIndex, task, () => {
            const box = $('syllable-word-box');
            if (box && task.syllableReveal) {
              box.textContent = task.syllableReveal;
              box.classList.add('syllable-revealed');
            }
          });
        });
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'odd_one_out') {
      const opts = task.options.slice();
      if (task.shuffleOptions) {
        for (let i = opts.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [opts[i], opts[j]] = [opts[j], opts[i]];
        }
      }
      opts.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn';
        btn.style.flex = '1 1 21%';
        btn.dataset.optIdx = String(i);
        btn.dataset.isCorrect = String(opt.label === task.correctLabel);
        btn.innerHTML = `
          <img class="option-img" style="height:clamp(68px,9.5cqw,165px);" src="${assetUrl(opt.img)}" alt="">
          <span class="option-label" data-has-v="${opt.hasV}">${opt.label}</span>
        `;
        btn.addEventListener('click', () => {
          handleChoiceClick(btn, opt.label === task.correctLabel, task, () => {
            taskInteractiveArea.querySelectorAll('.option-label').forEach(el => {
              if (el.dataset.hasV === 'true') {
                el.innerHTML = highlightLetterV(el.textContent);
              }
            });
          });
        });
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'missing_letter') {
      taskVisualArea.innerHTML = `
        <img class="task-hero-img" src="${assetUrl(task.image)}" alt="">
        <div id="missing-word-box" class="task-word-display">
          <span>${task.wordBefore || ''}</span><span id="missing-slot-el" class="missing-slot">_</span><span>${task.wordAfter || ''}</span>
        </div>
      `;
      task.options.forEach((letter, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn letter-option-btn';
        btn.dataset.optIdx = String(i);
        btn.textContent = letter;
        btn.addEventListener('click', () => {
          handleChoiceClick(btn, i === task.correctIndex, task, () => {
            const slot = $('missing-slot-el');
            if (slot) {
              slot.textContent = letter;
              slot.classList.add('filled');
            }
            const box = $('missing-word-box');
            if (box) {
              box.classList.add('syllable-revealed');
              setTimeout(() => {
                box.innerHTML = highlightLetterV(task.fullWord);
              }, 320);
            }
          });
        });
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'syllable_order') {
      renderSyllableBuilder(task);
    } else if (type === 'suffix_speak') {
      let imgs = '';
      const cnt = task.repeatImageCount || 3;
      for (let k = 0; k < cnt; k++) {
        imgs += `<img class="task-hero-img small-repeat" src="${assetUrl(task.image)}" alt="">`;
      }
      taskVisualArea.innerHTML = `
        <div style="display:flex;gap:0.8cqw;align-items:center;justify-content:center;">${imgs}</div>
        <div id="suffix-word-box" class="task-word-display">${task.baseWord} + ...</div>
      `;
      task.options.forEach((suf, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'option-btn';
        btn.dataset.optIdx = String(i);
        btn.textContent = suf;
        btn.addEventListener('click', () => {
          if (taskResolved) return;
          currentTaskOpen.attempts++;
          if (i === task.correctIndex) {
            taskResolved = true;
            btn.classList.add('correct');
            SoundEngine.correct();
            const box = $('suffix-word-box');
            if (box) {
              box.innerHTML = highlightLetterV(task.mergedWord);
              box.classList.add('syllable-revealed');
            }
            setVeloshaMood('happy', task.correctFeedback);
            taskExtraActions.classList.remove('hidden');
            taskExtraActions.innerHTML = `
              <div class="speak-instruction">🗣 ${task.speakPrompt || 'Сөзді дауыстап оқы!'}</div>
              <button id="suffix-continue-btn" class="btn-3d btn-green">Жалғастыру ➡</button>
            `;
            $('suffix-continue-btn').addEventListener('click', () => {
              completeCurrentTask(btn);
            });
          } else {
            handleWrongAttempt(btn);
          }
        });
        taskInteractiveArea.appendChild(btn);
      });
    } else if (type === 'story_open') {
      const qListHtml = (task.guidingQuestions || []).map(q => `<li>${q}</li>`).join('');
      taskVisualArea.style.width = '100%';
      taskVisualArea.innerHTML = `
        <div class="story-layout">
          <img class="story-img" src="${assetUrl(task.image)}" alt="Саябақта велосипед тепкен балалар">
          <div class="story-guide-box">
            <div class="story-guide-title">Жетекші сұрақтар:</div>
            <ul class="story-questions-list">${qListHtml}</ul>
            <div id="story-helper-box" class="story-helper-box hidden">
              Тірек сөздер: <strong>${task.helperWords}</strong>
            </div>
          </div>
        </div>
      `;
      setVeloshaMood('normal', 'Суретке мұқият қарап, 2–3 сөйлемнен тұратын әңгіме құра!');
      taskInteractiveArea.innerHTML = `
        <div class="story-actions">
          <button id="story-help-btn" type="button" class="btn-3d btn-cream">💡 Қосымша көмек</button>
          <button id="story-done-btn" type="button" class="btn-3d btn-green">✅ Тапсырма орындалды</button>
        </div>
      `;
      $('story-help-btn').addEventListener('click', () => {
        SoundEngine.click();
        $('story-helper-box').classList.remove('hidden');
        setVeloshaMood('normal', 'Тірек сөздерді пайдаланып әңгіме құра!');
      });
      $('story-done-btn').addEventListener('click', ev => {
        if (taskResolved) return;
        taskResolved = true;
        SoundEngine.correct();
        setVeloshaMood('happy', task.correctFeedback);
        setTimeout(() => completeCurrentTask(ev.currentTarget), 900);
      });
    }
  }

  // ==================== SYLLABLE BUILDER (TASK 7 — CLICK + DRAG) ====================
  function renderSyllableBuilder(task) {
    const totalSlots = task.correctOrder.length;
    syllableSlotsState = new Array(totalSlots).fill(null); // stores bank index or null
    syllableUsedIndices = new Set();

    taskVisualArea.innerHTML = `
      <img class="task-hero-img small-repeat" src="${assetUrl(task.image)}" alt="">
      <div id="syllable-result-word" class="task-word-display hidden"></div>
    `;

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:1.1cqw;width:100%;';

    const slotsEl = document.createElement('div');
    slotsEl.className = 'syllable-slots';

    const bankEl = document.createElement('div');
    bankEl.className = 'syllable-bank';

    const actionsEl = document.createElement('div');
    actionsEl.style.cssText = 'display:flex;gap:0.9cqw;justify-content:center;';
    actionsEl.innerHTML = `
      <button id="syl-reset-btn" type="button" class="btn-3d btn-cream" style="padding:0.65cqw 1.4cqw;font-size:clamp(15px,1.4cqw,25px);">Қайта реттеу</button>
      <button id="syl-check-btn" type="button" class="btn-3d btn-green" style="padding:0.65cqw 1.9cqw;font-size:clamp(16px,1.55cqw,28px);">✔ Тексеру</button>
    `;

    wrap.appendChild(slotsEl);
    wrap.appendChild(bankEl);
    wrap.appendChild(actionsEl);
    taskInteractiveArea.appendChild(wrap);

    function redrawBuilder() {
      slotsEl.innerHTML = '';
      for (let s = 0; s < totalSlots; s++) {
        const slot = document.createElement('div');
        slot.className = 'syllable-slot';
        slot.dataset.slotIdx = String(s);
        const bankIdx = syllableSlotsState[s];
        if (bankIdx !== null) {
          slot.classList.add('filled');
          slot.textContent = task.scrambled[bankIdx];
          slot.title = 'Алып тастау үшін басыңыз';
        } else {
          slot.textContent = String(s + 1);
          slot.style.color = '#9CC3E8';
        }

        // Click filled slot to return syllable to bank
        slot.addEventListener('click', () => {
          if (taskResolved) return;
          if (syllableSlotsState[s] !== null) {
            SoundEngine.click();
            syllableUsedIndices.delete(syllableSlotsState[s]);
            syllableSlotsState[s] = null;
            redrawBuilder();
          }
        });

        // HTML5 drag-over/drop
        slot.addEventListener('dragover', e => {
          e.preventDefault();
          slot.classList.add('drag-over');
        });
        slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
        slot.addEventListener('drop', e => {
          e.preventDefault();
          slot.classList.remove('drag-over');
          if (taskResolved) return;
          const bIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
          if (!isNaN(bIdx)) placeSyllableInSlot(bIdx, s);
        });

        slotsEl.appendChild(slot);
      }

      bankEl.innerHTML = '';
      task.scrambled.forEach((syl, bIdx) => {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'syllable-tile';
        tile.textContent = syl;
        tile.draggable = true;
        if (syllableUsedIndices.has(bIdx)) tile.classList.add('used');

        // Click to place into first empty slot
        tile.addEventListener('click', () => {
          if (taskResolved || syllableUsedIndices.has(bIdx)) return;
          const emptySlot = syllableSlotsState.indexOf(null);
          if (emptySlot !== -1) {
            SoundEngine.click();
            placeSyllableInSlot(bIdx, emptySlot);
          }
        });

        // Desktop drag
        tile.addEventListener('dragstart', e => {
          e.dataTransfer.setData('text/plain', String(bIdx));
        });

        // Touch/pointer drag support for interactive boards
        let draggingGhost = null;
        let moved = false;
        tile.addEventListener('pointerdown', e => {
          if (taskResolved || syllableUsedIndices.has(bIdx) || e.pointerType === 'mouse') return;
          moved = false;
          const startX = e.clientX;
          const startY = e.clientY;
          tile.setPointerCapture(e.pointerId);

          const onMove = ev => {
            if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) {
              moved = true;
              draggingGhost = tile.cloneNode(true);
              draggingGhost.style.cssText = 'position:fixed;z-index:200;pointer-events:none;transform:translate(-50%,-50%) scale(1.1);opacity:0.92;';
              document.body.appendChild(draggingGhost);
            }
            if (draggingGhost) {
              draggingGhost.style.left = ev.clientX + 'px';
              draggingGhost.style.top = ev.clientY + 'px';
            }
          };

          const onUp = ev => {
            tile.releasePointerCapture(ev.pointerId);
            tile.removeEventListener('pointermove', onMove);
            tile.removeEventListener('pointerup', onUp);
            if (draggingGhost) {
              draggingGhost.remove();
              draggingGhost = null;
              const target = document.elementFromPoint(ev.clientX, ev.clientY);
              const slotEl = target ? target.closest('.syllable-slot') : null;
              if (slotEl) {
                const sIdx = parseInt(slotEl.dataset.slotIdx, 10);
                if (!isNaN(sIdx)) {
                  SoundEngine.click();
                  placeSyllableInSlot(bIdx, sIdx);
                }
              }
            }
          };

          tile.addEventListener('pointermove', onMove);
          tile.addEventListener('pointerup', onUp);
        });

        bankEl.appendChild(tile);
      });
    }

    function placeSyllableInSlot(bIdx, sIdx) {
      if (syllableSlotsState[sIdx] !== null) {
        syllableUsedIndices.delete(syllableSlotsState[sIdx]);
      }
      syllableSlotsState[sIdx] = bIdx;
      syllableUsedIndices.add(bIdx);
      redrawBuilder();
    }

    $('syl-reset-btn').addEventListener('click', () => {
      if (taskResolved) return;
      SoundEngine.click();
      syllableSlotsState = new Array(totalSlots).fill(null);
      syllableUsedIndices = new Set();
      redrawBuilder();
    });

    $('syl-check-btn').addEventListener('click', ev => {
      if (taskResolved) return;
      if (syllableSlotsState.includes(null)) {
        SoundEngine.wrong();
        setVeloshaMood('thinking', 'Барлық буындарды бос ұяшықтарға орналастыр!');
        return;
      }
      currentTaskOpen.attempts++;
      const built = syllableSlotsState.map(bIdx => task.scrambled[bIdx]);
      const isRight = built.every((val, i) => val === task.correctOrder[i]);
      if (isRight) {
        taskResolved = true;
        SoundEngine.correct();
        const resWord = $('syllable-result-word');
        if (resWord) {
          resWord.innerHTML = highlightLetterV(task.fullWord);
          resWord.classList.remove('hidden');
          resWord.classList.add('syllable-revealed');
        }
        setVeloshaMood('happy', task.correctFeedback);
        setTimeout(() => completeCurrentTask(ev.currentTarget), 1150);
      } else {
        handleWrongAttempt(ev.currentTarget);
      }
    });

    redrawBuilder();
  }

  // ==================== CHOICE EVALUATION ====================
  function handleChoiceClick(btn, isCorrect, task, onCorrectVisual) {
    if (taskResolved) return;
    currentTaskOpen.attempts++;

    if (isCorrect) {
      taskResolved = true;
      btn.classList.add('correct');
      SoundEngine.correct();
      if (onCorrectVisual) onCorrectVisual();

      const praiseList = window.PRAISE_WORDS || ['Жарайсың!'];
      const praise = praiseList[Math.floor(Math.random() * praiseList.length)];
      setVeloshaMood('happy', task.correctFeedback || praise);

      setTimeout(() => completeCurrentTask(btn), 1150);
    } else {
      handleWrongAttempt(btn);
    }
  }

  function handleWrongAttempt(btn) {
    SoundEngine.wrong();
    btn.classList.remove('wrong');
    void btn.offsetWidth;
    btn.classList.add('wrong');
    const encList = window.ENCOURAGE_WORDS || ['Тағы бір рет ойланып көр!'];
    const msg = encList[Math.floor(Math.random() * encList.length)];
    setVeloshaMood('thinking', msg);
    setTimeout(() => btn.classList.remove('wrong'), 700);
  }

  function completeCurrentTask(sourceEl) {
    if (!currentTaskOpen) return;
    const { idx, task, attempts } = currentTaskOpen;
    if (completedSet.has(idx)) return; // Strictly one star per task

    completedSet.add(idx);
    starsEarned++;
    resultsLog.push({
      order: idx + 1,
      id: task.id,
      question: task.question,
      attempts: Math.max(1, attempts),
      completedAt: new Date().toLocaleTimeString('kk-KZ')
    });

    const rect = sourceEl ? sourceEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    taskModalBackdrop.classList.add('hidden');
    currentTaskOpen = null;

    // Launch flying star toward HUD
    launchFlyingStar(rect.left + rect.width / 2 - 28, rect.top + rect.height / 2 - 28);

    const targetFrac = checkpointFractions[idx];
    const isFinalTask = idx === activeTasks.length - 1;

    // Move Velosha along the track to the completed checkpoint
    animateVeloshaAlongTrack(currentVeloshaFrac, targetFrac, () => {
      currentIndex = idx + 1;
      renderCheckpoints();
      updateHud();

      if (isFinalTask) {
        triggerFinishSequence();
      }
    });
  }

  // ==================== CINEMATIC VICTORY SEQUENCE ====================
  function triggerFinishSequence() {
    algyrEl.classList.add('excited');
    zerekEl.classList.add('excited');
    showToast('🏁 Мәреге жеттік! Жарайсыңдар!', 2600);

    // Ride from final checkpoint through the finish gate
    animateVeloshaAlongTrack(currentVeloshaFrac, 0.945, () => {
      veloshaSprite.src = assetUrl('assets/velosha_happy.png');
      SoundEngine.victory();

      setTimeout(() => {
        $('v-stat-tasks').textContent = `${completedSet.size}/${activeTasks.length}`;
        $('v-stat-stars').textContent = String(starsEarned);
        $('v-stat-checkpoints').textContent = String(completedSet.size);
        clearInterval(timerInterval);
        switchScreen(victoryScreen);
        startConfetti();
      }, 650);
    });
  }

  // ==================== CONFETTI CANVAS ====================
  function startConfetti() {
    const canvas = $('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.offsetWidth || 1280;
    canvas.height = canvas.offsetHeight || 720;

    const colors = ['#FFCF5A', '#3284D6', '#72BF86', '#FF9B54', '#E84A5F', '#FFFFFF'];
    const pieces = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 8 + Math.random() * 10,
      h: 6 + Math.random() * 8,
      vy: 2.2 + Math.random() * 3.5,
      vx: -1.2 + Math.random() * 2.4,
      rot: Math.random() * Math.PI * 2,
      vrot: -0.08 + Math.random() * 0.16,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > canvas.height + 20) {
          p.y = -15;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      confettiRaf = requestAnimationFrame(draw);
    }
    stopConfetti();
    confettiRaf = requestAnimationFrame(draw);
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
  }

  // ==================== TEACHER PANEL LOGIC ====================
  function openTeacherPanel() {
    SoundEngine.click();
    syncTeacherUI();
    teacherModalBackdrop.classList.remove('hidden');
  }

  function syncTeacherUI() {
    document.querySelectorAll('#mode-pills .mode-pill').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === settings.mode);
    });
    document.querySelectorAll('#timer-pills .mode-pill').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.timer) === Number(settings.timerSeconds));
    });
    document.querySelectorAll('#speed-pills .mode-pill').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.speed) === Number(settings.animSpeed));
    });
    $('volume-slider').value = String(settings.volume);
    $('volume-val').textContent = settings.volume + '%';
    $('chk-show-answer-btn').checked = !!settings.showTeacherHintBtn;

    renderTeacherQuestionList();
    $('t-results-summary').textContent = `Ағымдағы сессия: орындалған тапсырмалар — ${completedSet.size}/${activeTasks.length || 10}, жиналған жұлдыздар — ${starsEarned}.`;
  }

  function renderTeacherQuestionList() {
    const listEl = $('teacher-q-list');
    listEl.innerHTML = '';
    questionBank.forEach((q, idx) => {
      const row = document.createElement('div');
      row.className = 'q-item';
      const checked = selectedQuestionIds.includes(q.id);
      const canEdit = q.type === 'choice' || q.type === 'missing_letter' || q.type === 'syllable_count';
      row.innerHTML = `
        <div class="q-item-main">
          <input type="checkbox" ${checked ? 'checked' : ''} data-qid="${q.id}">
          <span class="q-item-text">${idx + 1}. ${q.question}</span>
        </div>
        <div class="q-item-btns">
          <button type="button" class="mini-btn" data-act="up" data-idx="${idx}" title="Жоғары">▲</button>
          <button type="button" class="mini-btn" data-act="down" data-idx="${idx}" title="Төмен">▼</button>
          ${canEdit ? `<button type="button" class="mini-btn" data-act="edit" data-qid="${q.id}">Өңдеу</button>` : ''}
        </div>
      `;

      row.querySelector('input[type="checkbox"]').addEventListener('change', e => {
        if (e.target.checked) {
          if (!selectedQuestionIds.includes(q.id)) selectedQuestionIds.push(q.id);
        } else {
          if (selectedQuestionIds.length <= 1) {
            e.target.checked = true;
            showToast('Кемінде 1 тапсырма таңдаулы болуы керек!');
            return;
          }
          selectedQuestionIds = selectedQuestionIds.filter(id => id !== q.id);
        }
        saveStorage();
      });

      row.querySelectorAll('.mini-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.act;
          if (act === 'up' && idx > 0) {
            [questionBank[idx - 1], questionBank[idx]] = [questionBank[idx], questionBank[idx - 1]];
            syncSelectedOrder();
          } else if (act === 'down' && idx < questionBank.length - 1) {
            [questionBank[idx + 1], questionBank[idx]] = [questionBank[idx], questionBank[idx + 1]];
            syncSelectedOrder();
          } else if (act === 'edit') {
            openQuestionEditor(q);
          }
        });
      });

      listEl.appendChild(row);
    });
  }

  function syncSelectedOrder() {
    const selSet = new Set(selectedQuestionIds);
    selectedQuestionIds = questionBank.filter(q => selSet.has(q.id)).map(q => q.id);
    saveStorage();
    renderTeacherQuestionList();
  }

  function openQuestionEditor(q) {
    editingQuestionId = q.id;
    $('q-editor-title').textContent = `Тапсырманы өңдеу (#${q.id})`;
    $('edit-q-text').value = q.question;
    $('edit-opt-0').value = typeof q.options[0] === 'string' ? q.options[0] : (q.options[0]?.label || '');
    $('edit-opt-1').value = typeof q.options[1] === 'string' ? q.options[1] : (q.options[1]?.label || '');
    $('edit-opt-2').value = typeof q.options[2] === 'string' ? q.options[2] : (q.options[2]?.label || '');
    $('edit-correct-idx').value = String(q.correctIndex || 0);
    $('q-editor-box').classList.remove('hidden');
  }

  function exportResultsCSV() {
    const header = 'Реті,Тапсырма ID,Сұрақ,Әрекет саны,Аяқталған уақыты\n';
    const rows = resultsLog.map(r =>
      `${r.order},${r.id},"${String(r.question).replace(/"/g, '""')}",${r.attempts},${r.completedAt}`
    ).join('\n');
    const bom = '\uFEFF';
    const blob = new Blob([bom + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'velosiped_zharysy_natizheler.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('📥 Нәтижелер CSV форматында сақталды!');
  }

  // ==================== EVENT LISTENERS ====================
  $('start-sound-btn').addEventListener('click', toggleSound);
  $('hud-sound-btn').addEventListener('click', toggleSound);
  $('start-fs-btn').addEventListener('click', toggleFullscreen);
  $('hud-fs-btn').addEventListener('click', toggleFullscreen);

  $('btn-start-race').addEventListener('click', () => {
    SoundEngine.init();
    SoundEngine.click();
    initNewRace(false);
  });

  $('btn-open-rules').addEventListener('click', () => {
    SoundEngine.click();
    rulesModalBackdrop.classList.remove('hidden');
  });
  $('rules-close-btn').addEventListener('click', () => rulesModalBackdrop.classList.add('hidden'));
  $('rules-ok-btn').addEventListener('click', () => rulesModalBackdrop.classList.add('hidden'));

  $('btn-open-teacher-start').addEventListener('click', openTeacherPanel);
  $('hud-teacher-btn').addEventListener('click', openTeacherPanel);
  $('teacher-close-btn').addEventListener('click', () => teacherModalBackdrop.classList.add('hidden'));

  $('open-active-btn').addEventListener('click', () => {
    if (!isAnimating && currentIndex < activeTasks.length) {
      openTaskModal(currentIndex);
    }
  });

  $('task-close-btn').addEventListener('click', () => {
    if (!isAnimating) {
      SoundEngine.click();
      taskModalBackdrop.classList.add('hidden');
      currentTaskOpen = null;
    }
  });

  taskTeacherHintBtn.addEventListener('click', () => {
    if (!currentTaskOpen || taskResolved) return;
    SoundEngine.click();
    const { task } = currentTaskOpen;
    if (task.type === 'syllable_order') {
      showToast(`Дұрыс реті: ${task.correctOrder.join(' – ')}`, 3000);
      return;
    }
    const btns = taskInteractiveArea.querySelectorAll('[data-opt-idx]');
    btns.forEach(b => {
      const idx = Number(b.dataset.optIdx);
      const isRight = task.type === 'odd_one_out'
        ? b.dataset.isCorrect === 'true'
        : idx === task.correctIndex;
      if (isRight) b.classList.add('hint-glow');
    });
  });

  // Victory buttons
  $('btn-lesson-summary').addEventListener('click', () => {
    SoundEngine.click();
    summaryModalBackdrop.classList.remove('hidden');
  });
  $('summary-close-btn').addEventListener('click', () => summaryModalBackdrop.classList.add('hidden'));
  $('summary-replay-btn').addEventListener('click', () => {
    SoundEngine.click();
    initNewRace(false);
  });
  $('summary-home-btn').addEventListener('click', () => {
    SoundEngine.click();
    summaryModalBackdrop.classList.add('hidden');
    stopConfetti();
    switchScreen(startScreen);
  });
  $('btn-play-again').addEventListener('click', () => {
    SoundEngine.click();
    initNewRace(false);
  });
  $('btn-back-home').addEventListener('click', () => {
    SoundEngine.click();
    stopConfetti();
    switchScreen(startScreen);
  });

  // Teacher panel tabs
  document.querySelectorAll('.teacher-tabs .tab-btn').forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
      SoundEngine.click();
      document.querySelectorAll('.teacher-tabs .tab-btn').forEach(b => b.classList.remove('active'));
      tabBtn.classList.add('active');
      document.querySelectorAll('.teacher-tab-pane').forEach(p => p.classList.add('hidden'));
      $(tabBtn.dataset.tab).classList.remove('hidden');
    });
  });

  // Teacher settings controls
  document.querySelectorAll('#mode-pills .mode-pill').forEach(b => {
    b.addEventListener('click', () => {
      SoundEngine.click();
      settings.mode = b.dataset.mode;
      settings.customCheckpoints = null;
      saveStorage();
      syncTeacherUI();
      showToast('Ойын режимі жаңартылды! Жаңа ойында іске қосылады.');
    });
  });

  document.querySelectorAll('#timer-pills .mode-pill').forEach(b => {
    b.addEventListener('click', () => {
      SoundEngine.click();
      settings.timerSeconds = Number(b.dataset.timer);
      saveStorage();
      syncTeacherUI();
      if (!gameScreen.classList.contains('screen-hidden')) startTimerIfEnabled();
    });
  });

  document.querySelectorAll('#speed-pills .mode-pill').forEach(b => {
    b.addEventListener('click', () => {
      SoundEngine.click();
      settings.animSpeed = Number(b.dataset.speed);
      saveStorage();
      syncTeacherUI();
    });
  });

  $('volume-slider').addEventListener('input', e => {
    settings.volume = Number(e.target.value);
    SoundEngine.volume = settings.volume / 100;
    $('volume-val').textContent = settings.volume + '%';
    saveStorage();
  });

  $('chk-show-answer-btn').addEventListener('change', e => {
    settings.showTeacherHintBtn = e.target.checked;
    saveStorage();
  });

  $('save-q-edit-btn').addEventListener('click', () => {
    const q = questionBank.find(item => item.id === editingQuestionId);
    if (!q) return;
    q.question = $('edit-q-text').value.trim() || q.question;
    q.options = [
      $('edit-opt-0').value.trim() || '1',
      $('edit-opt-1').value.trim() || '2',
      $('edit-opt-2').value.trim() || '3'
    ];
    q.correctIndex = Number($('edit-correct-idx').value);
    saveStorage();
    $('q-editor-box').classList.add('hidden');
    renderTeacherQuestionList();
    showToast('Тапсырма сақталды!');
  });

  $('cancel-q-edit-btn').addEventListener('click', () => {
    $('q-editor-box').classList.add('hidden');
  });

  $('add-new-q-btn').addEventListener('click', () => {
    const qText = $('new-q-text').value.trim();
    const o0 = $('new-opt-0').value.trim();
    const o1 = $('new-opt-1').value.trim();
    const o2 = $('new-opt-2').value.trim();
    if (!qText || !o0 || !o1 || !o2) {
      showToast('Сұрақ пен барлық 3 нұсқаны толтырыңыз!');
      return;
    }
    const newId = Math.max(20, ...questionBank.map(q => q.id)) + 1;
    questionBank.push({
      id: newId,
      pool: 'extra',
      badge: `${newId}-ТАПСЫРМА — МҰҒАЛІМ СҰРАҒЫ`,
      type: 'choice',
      question: qText,
      options: [o0, o1, o2],
      correctIndex: Number($('new-correct-idx').value),
      correctFeedback: 'Жарайсың! Дұрыс жауап!'
    });
    selectedQuestionIds.push(newId);
    saveStorage();
    $('new-q-text').value = '';
    $('new-opt-0').value = '';
    $('new-opt-1').value = '';
    $('new-opt-2').value = '';
    renderTeacherQuestionList();
    showToast('Жаңа тапсырма қорға қосылды!');
  });

  $('t-restart-btn').addEventListener('click', () => {
    teacherModalBackdrop.classList.add('hidden');
    initNewRace(true);
    showToast('Ойын қайта басталды!');
  });

  $('t-export-csv-btn').addEventListener('click', exportResultsCSV);

  $('t-clear-results-btn').addEventListener('click', () => {
    resultsLog = [];
    starsEarned = 0;
    completedSet = new Set();
    currentIndex = 0;
    updateHud();
    renderCheckpoints();
    syncTeacherUI();
    showToast('Нәтижелер тазартылды!');
  });

  // Track calibration mode
  $('t-calibrate-btn').addEventListener('click', () => {
    teacherModalBackdrop.classList.add('hidden');
    if (gameScreen.classList.contains('screen-hidden')) {
      initNewRace(true);
    }
    isCalibrating = true;
    calibrationBar.classList.remove('hidden');
    renderCheckpoints();
  });

  $('cal-save-btn').addEventListener('click', () => {
    settings.customCheckpoints = checkpointCoords.map(c => ({ x: c.x, y: c.y }));
    saveStorage();
    isCalibrating = false;
    calibrationBar.classList.add('hidden');
    renderCheckpoints();
    showToast('📍 Бақылау нүктелерінің орны сақталды!');
  });

  $('cal-reset-btn').addEventListener('click', () => {
    settings.customCheckpoints = null;
    saveStorage();
    computeCheckpointPositions(activeTasks.length);
    renderCheckpoints();
    showToast('Нүктелер әдепкі жолға қайтарылды!');
  });

  $('cal-exit-btn').addEventListener('click', () => {
    isCalibrating = false;
    calibrationBar.classList.add('hidden');
    renderCheckpoints();
  });

  // ==================== KEYBOARD SHORTCUTS ====================
  document.addEventListener('keydown', e => {
    // Ignore when typing inside teacher inputs
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

    if (e.shiftKey && (e.key === 'M' || e.key === 'm')) {
      e.preventDefault();
      if (teacherModalBackdrop.classList.contains('hidden')) openTeacherPanel();
      else teacherModalBackdrop.classList.add('hidden');
      return;
    }

    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
      return;
    }

    if (e.key === 'Escape') {
      if (!taskModalBackdrop.classList.contains('hidden') && !isAnimating) {
        taskModalBackdrop.classList.add('hidden');
        currentTaskOpen = null;
      } else if (!rulesModalBackdrop.classList.contains('hidden')) {
        rulesModalBackdrop.classList.add('hidden');
      } else if (!teacherModalBackdrop.classList.contains('hidden')) {
        teacherModalBackdrop.classList.add('hidden');
      } else if (!summaryModalBackdrop.classList.contains('hidden')) {
        summaryModalBackdrop.classList.add('hidden');
      }
      return;
    }

    // Task modal active shortcuts: 1-4 and Enter
    if (!taskModalBackdrop.classList.contains('hidden') && currentTaskOpen) {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const btn = taskInteractiveArea.querySelector(`[data-opt-idx="${idx}"]`);
        if (btn) btn.click();
      } else if (e.key === 'Enter') {
        const checkBtn = $('syl-check-btn');
        const contBtn = $('suffix-continue-btn');
        const doneBtn = $('story-done-btn');
        if (contBtn) contBtn.click();
        else if (checkBtn) checkBtn.click();
        else if (doneBtn) doneBtn.click();
      }
      return;
    }

    // Map screen shortcut: Space opens active checkpoint
    if (!gameScreen.classList.contains('screen-hidden') && e.code === 'Space') {
      e.preventDefault();
      if (!isAnimating && currentIndex < activeTasks.length) {
        openTaskModal(currentIndex);
      }
    }
  });

  // ==================== INITIALIZE ====================
  updateSoundButtons();
  // Pre-hydrate static images if running in standalone mode
  if (window.EMBEDDED_ASSETS) {
    document.querySelectorAll('img[src^="assets/"]').forEach(img => {
      const key = img.getAttribute('src');
      if (window.EMBEDDED_ASSETS[key]) img.src = window.EMBEDDED_ASSETS[key];
    });
  }
})();
