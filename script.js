(() => {
  "use strict";

  // ---------- Audio Engine (Web Audio API) ----------
  const SoundEngine = {
    ctx: null,
    enabled: true,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    },
    playTone(freq, duration = 0.14, type = "sine", gainVal = 0.12) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    },
    playSignal() {
      this.playTone(620, 0.08, "sine", 0.08);
      setTimeout(() => this.playTone(880, 0.1, "sine", 0.08), 80);
    },
    playCorrect() {
      this.playTone(523.25, 0.12, "triangle", 0.14);
      setTimeout(() => this.playTone(659.25, 0.12, "triangle", 0.14), 90);
      setTimeout(() => this.playTone(783.99, 0.2, "triangle", 0.14), 180);
    },
    playError() {
      this.playTone(190, 0.18, "sawtooth", 0.12);
      setTimeout(() => this.playTone(140, 0.22, "sawtooth", 0.12), 140);
    },
    playLevelUp() {
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.18, "triangle", 0.14), idx * 110);
      });
    },
    playGameOver() {
      [392, 330, 261, 196].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.2, "sawtooth", 0.1), idx * 130);
      });
    }
  };

  // ---------- Level & Puzzle Configuration ----------
  const ALIEN_SYMBOLS = ["◈", "✦", "⌬", "⍟", "⟁", "⏣", "☍", "⚶", "⟐", "❂"];
  const SPACE_WORDS = [
    "ORBIT", "STAR", "NOVA", "PULSAR", "QUASAR", "COMET",
    "NEBULA", "GALAXY", "SIGNAL", "BEACON", "COSMOS", "ZENITH",
    "ECLIPSE", "METEOR", "PHOTON", "SOLAR"
  ];

  const SignalGenerator = {
    randomSymbolSequence(length = 4) {
      return Array.from({ length }, () => ALIEN_SYMBOLS[randInt(0, ALIEN_SYMBOLS.length - 1)]).join(" ");
    },
    randomWord() {
      return SPACE_WORDS[randInt(0, SPACE_WORDS.length - 1)];
    }
  };

  const LEVELS = [
    {
      id: 1,
      title: "Sector 1: Basic Signal Recognition",
      description: "Match incoming 4-symbol alien transmissions.",
      timeLimit: 45,
      puzzlesPerLevel: 3,
      interferenceLevel: 15,
      interferenceLabel: "LOW",
      inputMode: "options"
    },
    {
      id: 2,
      title: "Sector 2: Simple Signal Decoding",
      description: "Decode Caesar-shifted extraterrestrial words.",
      timeLimit: 50,
      puzzlesPerLevel: 3,
      interferenceLevel: 30,
      interferenceLabel: "MODERATE",
      inputMode: "options"
    },
    {
      id: 3,
      title: "Sector 3: Multiple Signal Patterns",
      description: "Complete numeric alien frequency sequences.",
      timeLimit: 55,
      puzzlesPerLevel: 3,
      interferenceLevel: 50,
      interferenceLabel: "ELEVATED",
      inputMode: "options"
    },
    {
      id: 4,
      title: "Sector 4: Communication Interference",
      description: "Decode A=1..Z=26 signals while avoiding corrupted decoys.",
      timeLimit: 60,
      puzzlesPerLevel: 3,
      interferenceLevel: 75,
      interferenceLabel: "HIGH",
      inputMode: "options"
    },
    {
      id: 5,
      title: "Sector 5: Advanced Alien Cryptography",
      description: "Reverse and unshift multi-layer encrypted transmissions.",
      timeLimit: 65,
      puzzlesPerLevel: 3,
      interferenceLevel: 90,
      interferenceLabel: "CRITICAL",
      inputMode: "input"
    }
  ];

  // ---------- Game State ----------
  const state = {
    currentLevelIdx: 0,
    unlockedLevel: Number(localStorage.getItem("alien_unlocked_level")) || 1,
    puzzleIdx: 0,
    score: 0,
    timeLeft: 45,
    timerId: null,
    interferenceTimerId: null,
    isPaused: false,
    isLocked: false,
    attempts: 0,
    correctAnswers: 0,
    completedLevels: 0,
    usedSignatures: new Set(),
    currentPuzzle: null
  };

  // ---------- DOM Elements ----------
  const els = {
    startScreen: document.getElementById("startScreen"),
    gameScreen: document.getElementById("gameScreen"),
    endScreen: document.getElementById("endScreen"),
    startGameBtn: document.getElementById("startGameBtn"),
    levelSelectButtons: document.getElementById("levelSelectButtons"),
    soundToggleBtn: document.getElementById("soundToggleBtn"),
    soundIcon: document.getElementById("soundIcon"),
    levelDisplay: document.getElementById("levelDisplay"),
    progressDisplay: document.getElementById("progressDisplay"),
    scoreDisplay: document.getElementById("scoreDisplay"),
    timerDisplay: document.getElementById("timerDisplay"),
    interferenceBar: document.getElementById("interferenceBar"),
    interferenceLabel: document.getElementById("interferenceLabel"),
    levelTitleDisplay: document.getElementById("levelTitleDisplay"),
    puzzlePrompt: document.getElementById("puzzlePrompt"),
    signalStatusBadge: document.getElementById("signalStatusBadge"),
    signalDisplayBox: document.getElementById("signalDisplayBox"),
    signalContent: document.getElementById("signalContent"),
    signalHint: document.getElementById("signalHint"),
    optionsContainer: document.getElementById("optionsContainer"),
    inputContainer: document.getElementById("inputContainer"),
    decodeInput: document.getElementById("decodeInput"),
    submitDecodeBtn: document.getElementById("submitDecodeBtn"),
    feedbackBanner: document.getElementById("feedbackBanner"),
    pauseBtn: document.getElementById("pauseBtn"),
    restartBtn: document.getElementById("restartBtn"),
    pauseOverlay: document.getElementById("pauseOverlay"),
    resumeBtn: document.getElementById("resumeBtn"),
    quitToMenuBtn: document.getElementById("quitToMenuBtn"),
    levelCompleteOverlay: document.getElementById("levelCompleteOverlay"),
    levelCompleteTitle: document.getElementById("levelCompleteTitle"),
    levelCompleteDesc: document.getElementById("levelCompleteDesc"),
    levelCompleteScore: document.getElementById("levelCompleteScore"),
    levelTimeBonus: document.getElementById("levelTimeBonus"),
    nextLevelBtn: document.getElementById("nextLevelBtn"),
    endIcon: document.getElementById("endIcon"),
    endTitle: document.getElementById("endTitle"),
    endSubtitle: document.getElementById("endSubtitle"),
    finalScoreDisplay: document.getElementById("finalScoreDisplay"),
    completedLevelsDisplay: document.getElementById("completedLevelsDisplay"),
    accuracyDisplay: document.getElementById("accuracyDisplay"),
    playAgainBtn: document.getElementById("playAgainBtn"),
    backHomeBtn: document.getElementById("backHomeBtn")
  };

  // ---------- Helpers ----------
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function caesarShift(word, shift) {
    return word
      .split("")
      .map((ch) => {
        const code = ch.charCodeAt(0) - 65;
        return String.fromCharCode(((code + shift + 26) % 26) + 65);
      })
      .join("");
  }

  function decodeCaesar(encoded, shift) {
    return caesarShift(encoded, -shift);
  }

  function switchScreen(screenName) {
    els.startScreen.classList.remove("active");
    els.gameScreen.classList.remove("active");
    els.endScreen.classList.remove("active");
    els[screenName].classList.add("active");
  }

  // ---------- Puzzle Generators ----------
  function generatePuzzleForLevel(levelId) {
    for (let attempt = 0; attempt < 25; attempt++) {
      const puzzle = buildPuzzle(levelId);
      if (!state.usedSignatures.has(puzzle.signature)) {
        state.usedSignatures.add(puzzle.signature);
        return puzzle;
      }
    }
    return buildPuzzle(levelId);
  }

  function buildPuzzle(levelId) {
    if (levelId === 1) {
      // Level 1: Basic alien symbol recognition
      const seq = SignalGenerator.randomSymbolSequence(4);
      const distractors = new Set();
      while (distractors.size < 3) {
        const d = SignalGenerator.randomSymbolSequence(4);
        if (d !== seq) distractors.add(d);
      }
      return {
        signature: `L1-${seq}`,
        prompt: "Identify the exact incoming alien symbol sequence:",
        signal: seq,
        hint: "Match all 4 symbols in exact order.",
        answer: seq,
        options: shuffle([seq, ...distractors]),
        corruptedOptions: []
      };
    }

    if (levelId === 2) {
      // Level 2: Simple Caesar-shift decoding
      const word = SPACE_WORDS[randInt(0, SPACE_WORDS.length - 1)];
      const shift = randInt(1, 3);
      const encoded = caesarShift(word, shift);
      const distractors = shuffle(SPACE_WORDS.filter((w) => w !== word)).slice(0, 3);
      return {
        signature: `L2-${encoded}-${shift}`,
        prompt: `Decode the shifted alien word (Shift -${shift} letters):`,
        signal: encoded,
        hint: `Each letter was shifted forward by ${shift} in the alphabet.`,
        answer: word,
        options: shuffle([word, ...distractors]),
        corruptedOptions: []
      };
    }

    if (levelId === 3) {
      // Level 3: Numeric & symbol pattern completion
      const start = randInt(2, 9);
      const step = randInt(2, 6);
      const seq = [start, start + step, start + step * 2, start + step * 3];
      const answer = String(start + step * 4);
      const distractors = [
        String(start + step * 4 + 2),
        String(start + step * 4 - 1),
        String(start + step * 5)
      ];
      return {
        signature: `L3-${start}-${step}`,
        prompt: "Complete the alien frequency sequence:",
        signal: `${seq.join("  •  ")}  •  [ ? ]`,
        hint: "Find the constant numeric interval between pulses.",
        answer,
        options: shuffle([answer, ...distractors]),
        corruptedOptions: []
      };
    }

    if (levelId === 4) {
      // Level 4: Communication interference + corrupted decoy avoidance
      const word = SPACE_WORDS[randInt(0, SPACE_WORDS.length - 1)];
      const numericCodes = word.split("").map((c) => c.charCodeAt(0) - 64);
      const signal = numericCodes.join(" - ");
      const distractors = shuffle(SPACE_WORDS.filter((w) => w !== word)).slice(0, 3);
      const corrupted = [distractors[0], distractors[1]];
      return {
        signature: `L4-${word}`,
        prompt: "Decode A=1..Z=26 signal & avoid corrupted static decoys:",
        signal,
        hint: "Glitching red-dashed options are interference decoys—avoid them!",
        answer: word,
        options: shuffle([word, ...distractors]),
        corruptedOptions: corrupted
      };
    }

    // Level 5: Advanced alien message decoding (text input)
    const word = SPACE_WORDS[randInt(0, SPACE_WORDS.length - 1)];
    const shift = randInt(2, 4);
    const shifted = caesarShift(word, shift);
    const reversed = shifted.split("").reverse().join("");
    return {
      signature: `L5-${word}-${shift}`,
      prompt: `Decode the reversed + shifted (${shift}) alien transmission:`,
      signal: reversed,
      hint: `Step 1: Reverse "${reversed}". Step 2: Shift each letter back by ${shift}.`,
      answer: word,
      options: [],
      corruptedOptions: []
    };
  }

  // ---------- UI Rendering ----------
  function renderLevelSelect() {
    els.levelSelectButtons.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-pill" + (idx === state.currentLevelIdx ? " selected" : "");
      btn.textContent = `L${lvl.id}`;
      btn.disabled = lvl.id > state.unlockedLevel;
      btn.title = lvl.id > state.unlockedLevel ? "Locked — complete previous sector" : `${lvl.title}: ${lvl.description}`;
      btn.addEventListener("click", () => {
        state.currentLevelIdx = idx;
        renderLevelSelect();
      });
      els.levelSelectButtons.appendChild(btn);
    });
  }

  function updateHUD() {
    const lvl = LEVELS[state.currentLevelIdx];
    els.levelDisplay.textContent = `${lvl.id} / ${LEVELS.length}`;
    els.progressDisplay.textContent = `${state.puzzleIdx + 1} / ${lvl.puzzlesPerLevel}`;
    els.scoreDisplay.textContent = state.score;
    els.timerDisplay.textContent = `${state.timeLeft}s`;

    els.timerDisplay.classList.remove("timer-ok", "timer-warn", "timer-crit");
    if (state.timeLeft > 20) els.timerDisplay.classList.add("timer-ok");
    else if (state.timeLeft > 10) els.timerDisplay.classList.add("timer-warn");
    else els.timerDisplay.classList.add("timer-crit");

    els.interferenceBar.style.width = `${lvl.interferenceLevel}%`;
    els.interferenceLabel.textContent = lvl.interferenceLabel;
  }

  function renderPuzzle() {
    const lvl = LEVELS[state.currentLevelIdx];
    state.currentPuzzle = generatePuzzleForLevel(lvl.id);
    state.isLocked = false;

    els.levelTitleDisplay.textContent = lvl.title;
    els.puzzlePrompt.textContent = state.currentPuzzle.prompt;
    els.signalContent.textContent = state.currentPuzzle.signal;
    els.signalHint.textContent = `💡 ${state.currentPuzzle.hint}`;
    els.feedbackBanner.classList.add("hidden");
    els.feedbackBanner.textContent = "";

    if (lvl.inputMode === "input") {
      els.optionsContainer.classList.add("hidden");
      els.inputContainer.classList.remove("hidden");
      els.decodeInput.value = "";
      els.decodeInput.focus();
    } else {
      els.inputContainer.classList.add("hidden");
      els.optionsContainer.classList.remove("hidden");
      els.optionsContainer.innerHTML = "";

      state.currentPuzzle.options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn";
        if (state.currentPuzzle.corruptedOptions.includes(opt)) {
          btn.classList.add("corrupted-decoy");
          btn.textContent = `⚡ ${opt} ⚡`;
          btn.title = "Corrupted signal decoy — avoid!";
        } else {
          btn.textContent = opt;
        }
        btn.addEventListener("click", () => handleAnswer(opt, btn));
        els.optionsContainer.appendChild(btn);
      });
    }

    updateHUD();
    SoundEngine.playSignal();
  }

  // ---------- Interference Simulation ----------
  function startInterferenceLoop() {
    stopInterferenceLoop();
    const lvl = LEVELS[state.currentLevelIdx];
    const intervalMs = Math.max(1800, 5200 - lvl.interferenceLevel * 32);

    state.interferenceTimerId = setInterval(() => {
      if (state.isPaused || state.isLocked) return;
      if (Math.random() * 100 < lvl.interferenceLevel) {
        els.signalDisplayBox.classList.add("glitching");
        els.signalStatusBadge.textContent = "INTERFERENCE";
        els.signalStatusBadge.classList.add("interfered");
        SoundEngine.playTone(110, 0.06, "sawtooth", 0.04);
        setTimeout(() => {
          els.signalDisplayBox.classList.remove("glitching");
          els.signalStatusBadge.textContent = "RECEIVING";
          els.signalStatusBadge.classList.remove("interfered");
        }, 750);
      }
    }, intervalMs);
  }

  function stopInterferenceLoop() {
    if (state.interferenceTimerId) {
      clearInterval(state.interferenceTimerId);
      state.interferenceTimerId = null;
    }
    els.signalDisplayBox.classList.remove("glitching");
    els.signalStatusBadge.textContent = "RECEIVING";
    els.signalStatusBadge.classList.remove("interfered");
  }

  // ---------- Timer ----------
  function startTimer() {
    stopTimer();
    state.timerId = setInterval(() => {
      if (state.isPaused) return;
      state.timeLeft -= 1;
      if (state.timeLeft > 0 && state.timeLeft <= 5) {
        SoundEngine.playTone(440, 0.05, "sine", 0.06);
      }
      updateHUD();
      if (state.timeLeft <= 0) {
        stopTimer();
        stopInterferenceLoop();
        endGame(false);
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  // ---------- Answer Handling ----------
  function handleAnswer(selected, clickedBtn = null) {
    if (state.isLocked || state.isPaused) return;
    const normalized = String(selected).trim().toUpperCase();
    const expected = String(state.currentPuzzle.answer).trim().toUpperCase();

    state.attempts += 1;

    if (normalized === expected) {
      state.isLocked = true;
      state.correctAnswers += 1;
      const lvl = LEVELS[state.currentLevelIdx];
      const earned = 100 + lvl.id * 25;
      state.score += earned;

      if (clickedBtn) clickedBtn.classList.add("correct");
      showFeedback(`✅ Signal decoded! +${earned} pts`, "success");
      SoundEngine.playCorrect();
      updateHUD();

      setTimeout(() => {
        state.puzzleIdx += 1;
        if (state.puzzleIdx >= lvl.puzzlesPerLevel) {
          completeLevel();
        } else {
          renderPuzzle();
        }
      }, 900);
    } else {
      state.score = Math.max(0, state.score - 25);
      if (clickedBtn) {
        clickedBtn.classList.add("wrong");
        clickedBtn.disabled = true;
      }
      const isCorrupted = clickedBtn && clickedBtn.classList.contains("corrupted-decoy");
      const errMsg = isCorrupted
        ? "⚡ Corrupted interference decoy! Avoid glitching signals (-25 pts)"
        : "❌ Incorrect decode! Try again (-25 pts)";
      showFeedback(errMsg, "error");
      SoundEngine.playError();
      updateHUD();
    }
  }

  function showFeedback(msg, type) {
    els.feedbackBanner.textContent = msg;
    els.feedbackBanner.className = `feedback-banner ${type}`;
    els.feedbackBanner.classList.remove("hidden");
  }

  // ---------- Level & Game Flow ----------
  function startLevel(levelIdx) {
    state.currentLevelIdx = levelIdx;
    state.puzzleIdx = 0;
    state.isPaused = false;
    const lvl = LEVELS[levelIdx];
    state.timeLeft = lvl.timeLimit;

    els.pauseOverlay.classList.add("hidden");
    els.levelCompleteOverlay.classList.add("hidden");
    switchScreen("gameScreen");

    renderPuzzle();
    startTimer();
    startInterferenceLoop();
  }

  function startNewGame() {
    state.score = 0;
    state.attempts = 0;
    state.correctAnswers = 0;
    state.completedLevels = 0;
    state.usedSignatures.clear();
    startLevel(state.currentLevelIdx);
  }

  function completeLevel() {
    stopTimer();
    stopInterferenceLoop();
    SoundEngine.playLevelUp();

    const lvl = LEVELS[state.currentLevelIdx];
    const timeBonus = state.timeLeft * 5;
    state.score += timeBonus;
    state.completedLevels = Math.max(state.completedLevels, lvl.id);

    if (lvl.id >= state.unlockedLevel && lvl.id < LEVELS.length) {
      state.unlockedLevel = lvl.id + 1;
      localStorage.setItem("alien_unlocked_level", String(state.unlockedLevel));
    }

    if (state.currentLevelIdx === LEVELS.length - 1) {
      endGame(true);
      return;
    }

    els.levelCompleteTitle.textContent = `Sector ${lvl.id} Cleared!`;
    els.levelCompleteDesc.textContent = `Sector ${lvl.id + 1} frequency unlocked.`;
    els.levelCompleteScore.textContent = state.score;
    els.levelTimeBonus.textContent = `+${timeBonus}`;
    els.levelCompleteOverlay.classList.remove("hidden");
  }

  function endGame(isVictory) {
    stopTimer();
    stopInterferenceLoop();
    switchScreen("endScreen");

    const accuracy = state.attempts > 0
      ? Math.round((state.correctAnswers / state.attempts) * 100)
      : 0;

    if (isVictory) {
      els.endIcon.textContent = "🏆";
      els.endTitle.textContent = "Mission Accomplished!";
      els.endSubtitle.textContent = "You decoded all alien transmissions and conquered every interference sector.";
    } else {
      SoundEngine.playGameOver();
      els.endIcon.textContent = "📡";
      els.endTitle.textContent = "Transmission Lost — Game Over";
      els.endSubtitle.textContent = "The sector timer expired before the alien signal could be decoded.";
    }

    els.finalScoreDisplay.textContent = state.score;
    const prevBest = Number(localStorage.getItem("alien_best_score")) || 0;
    const bestScore = Math.max(state.score, prevBest);
    if (state.score > prevBest) {
      localStorage.setItem("alien_best_score", String(state.score));
    }
    const bestScoreEl = document.getElementById("bestScoreDisplay");
    if (bestScoreEl) bestScoreEl.textContent = bestScore;
    els.completedLevelsDisplay.textContent = `${state.completedLevels} / ${LEVELS.length}`;
    els.accuracyDisplay.textContent = `${accuracy}%`;
  }

  // ---------- Event Listeners ----------
  els.startGameBtn.addEventListener("click", startNewGame);

  els.soundToggleBtn.addEventListener("click", () => {
    SoundEngine.enabled = !SoundEngine.enabled;
    els.soundIcon.textContent = SoundEngine.enabled ? "🔊" : "🔇";
  });

  els.pauseBtn.addEventListener("click", () => {
    state.isPaused = true;
    els.pauseOverlay.classList.remove("hidden");
  });

  els.resumeBtn.addEventListener("click", () => {
    state.isPaused = false;
    els.pauseOverlay.classList.add("hidden");
  });

  els.restartBtn.addEventListener("click", () => {
    startLevel(state.currentLevelIdx);
  });

  els.quitToMenuBtn.addEventListener("click", () => {
    stopTimer();
    stopInterferenceLoop();
    els.pauseOverlay.classList.add("hidden");
    renderLevelSelect();
    switchScreen("startScreen");
  });

  els.nextLevelBtn.addEventListener("click", () => {
    startLevel(state.currentLevelIdx + 1);
  });

  els.submitDecodeBtn.addEventListener("click", () => {
    if (els.decodeInput.value.trim()) {
      handleAnswer(els.decodeInput.value);
    }
  });

  els.decodeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && els.decodeInput.value.trim()) {
      handleAnswer(els.decodeInput.value);
    }
  });

  // Keyboard shortcuts 1-4 for multiple-choice options and Escape for Pause/Resume
  document.addEventListener("keydown", (e) => {
    if (!els.gameScreen.classList.contains("active")) return;
    if (e.key === "Escape") {
      state.isPaused = !state.isPaused;
      els.pauseOverlay.classList.toggle("hidden", !state.isPaused);
      return;
    }
    if (state.isPaused || state.isLocked) return;
    if (["1", "2", "3", "4"].includes(e.key) && !els.optionsContainer.classList.contains("hidden")) {
      const idx = Number(e.key) - 1;
      const btn = els.optionsContainer.children[idx];
      if (btn && !btn.disabled) btn.click();
    }
  });

  els.playAgainBtn.addEventListener("click", () => {
    state.currentLevelIdx = 0;
    startNewGame();
  });

  els.backHomeBtn.addEventListener("click", () => {
    renderLevelSelect();
    switchScreen("startScreen");
  });

  // Initialize Start Screen
  const navHomeBtn = document.getElementById("navHomeBtn");
  const navInstructionsBtn = document.getElementById("navInstructionsBtn");
  const navAboutBtn = document.getElementById("navAboutBtn");
  const aboutOverlay = document.getElementById("aboutOverlay");
  const closeAboutBtn = document.getElementById("closeAboutBtn");

  if (navHomeBtn) {
    navHomeBtn.addEventListener("click", () => {
      stopTimer();
      stopInterferenceLoop();
      renderLevelSelect();
      switchScreen("startScreen");
    });
  }
  if (navInstructionsBtn) {
    navInstructionsBtn.addEventListener("click", () => {
      switchScreen("startScreen");
      document.querySelector(".instructions-card")?.scrollIntoView({ behavior: "smooth" });
    });
  }
  if (navAboutBtn && aboutOverlay) {
    navAboutBtn.addEventListener("click", () => aboutOverlay.classList.remove("hidden"));
  }
  if (closeAboutBtn && aboutOverlay) {
    closeAboutBtn.addEventListener("click", () => aboutOverlay.classList.add("hidden"));
  }

  renderLevelSelect();
})();
