/*
 * game.js
 * Central game state, screen state machine, level unlock tracking, and optical state.
 * Phase 5-7: Navigation, Renderer lifecycle, SunlightSource, and beam propagation state.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const SCREENS = Object.freeze({
    MAIN_MENU: "MAIN_MENU",
    LEVEL_SELECT: "LEVEL_SELECT",
    HOW_TO_PLAY: "HOW_TO_PLAY",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    VICTORY: "VICTORY",
    DEFEAT: "DEFEAT"
  });

  const LEVEL_CATALOG = Object.freeze([
    { id: 1, title: "First Reflection", difficulty: "Easy" },
    { id: 2, title: "Resonant Crystals", difficulty: "Medium" },
    { id: 3, title: "Multiple Receivers", difficulty: "Medium" },
    { id: 4, title: "Crystal Maze", difficulty: "Hard" },
    { id: 5, title: "Geode Master", difficulty: "Expert" }
  ]);

  const SOUND_STORAGE_KEY = "geodeCatoptric.soundEnabled";

  const state = {
    screen: SCREENS.MAIN_MENU,
    currentLevel: 1,
    highestUnlockedLevel: 1,
    soundEnabled: true,
    movesRemaining: "--",
    receiversStatus: "0 / 0",
    statusMessage: "Main Menu",
    sunlightSource: null,
    beamSegments: [],
    beamDirty: false,
    debugMode: false
  };

  // Reusable render snapshot object to avoid per-frame allocations in RAF loop
  const renderSnapshot = {
    screen: SCREENS.MAIN_MENU,
    sunlightSource: null,
    beamSegments: [],
    debugMode: false
  };

  /**
   * Loads saved sound preference safely if browser storage is accessible.
   */
  function loadSoundPreference() {
    try {
      const saved = global.localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === "true" || saved === "false") {
        state.soundEnabled = saved === "true";
      }
    } catch (err) {
      // Ignore storage errors (e.g., restricted file:// privacy settings)
    }
  }

  /**
   * Saves sound preference safely for future audio integration.
   */
  function saveSoundPreference() {
    try {
      global.localStorage.setItem(SOUND_STORAGE_KEY, String(state.soundEnabled));
    } catch (err) {
      // Ignore storage errors gracefully
    }
  }

  /**
   * Checks whether a given level number is currently unlocked.
   * Prepared for progression in Phases 12-13.
   * @param {number} levelId
   * @returns {boolean}
   */
  function isLevelUnlocked(levelId) {
    return levelId >= 1 && levelId <= LEVEL_CATALOG.length && levelId <= state.highestUnlockedLevel;
  }

  /**
   * Reusable helper to unlock up to a given level in future phases.
   * @param {number} levelId
   */
  function unlockLevel(levelId) {
    if (levelId > state.highestUnlockedLevel && levelId <= LEVEL_CATALOG.length) {
      state.highestUnlockedLevel = levelId;
      syncView();
    }
  }

  /**
   * Finds metadata for a given level number.
   * @param {number} levelId
   * @returns {{id: number, title: string, difficulty: string}}
   */
  function getLevelMeta(levelId) {
    return LEVEL_CATALOG.find(function (lvl) {
      return lvl.id === levelId;
    }) || LEVEL_CATALOG[0];
  }

  /**
   * Refreshes UI overlays, HUD values, and temporary verification Canvas if visible.
   * @param {boolean} [shouldFocus=false]
   */
  function syncView(shouldFocus) {
    if (NS.UI && typeof NS.UI.render === "function") {
      NS.UI.render(getState(), Boolean(shouldFocus));
    }
  }

  /**
   * Updates the Renderer environment seed deterministically for the active level
   * without restarting or duplicating the requestAnimationFrame loop.
   */
  function syncChamberEnvironment() {
    if (NS.Renderer && typeof NS.Renderer.setEnvironmentSeed === "function") {
      NS.Renderer.setEnvironmentSeed(1263 + state.currentLevel * 101);
    }
  }

  /**
   * Recomputes light beam segments only when beamDirty is flagged.
   */
  function recalculateBeam() {
    if (!state.beamDirty) {
      return;
    }

    if (
      state.sunlightSource &&
      NS.Physics &&
      typeof NS.Physics.propagateBeam === "function"
    ) {
      state.beamSegments = NS.Physics.propagateBeam(
        state.sunlightSource,
        NS.Physics.DEFAULT_BOUNDS
      );
    } else {
      state.beamSegments = [];
    }

    state.beamDirty = false;
  }

  /**
   * Initializes the configurable SunlightSource for the active chamber.
   * @param {number} levelId
   */
  function initLevelOptics(levelId) {
    void levelId;
    if (NS.Objects && typeof NS.Objects.createSunlightSource === "function") {
      state.sunlightSource = NS.Objects.createSunlightSource({
        x: 92,
        y: 72,
        angleDeg: 36,
        intensity: 1.0,
        enabled: true
      });
    } else {
      state.sunlightSource = null;
    }

    state.beamDirty = true;
    recalculateBeam();
  }

  /**
   * Transitions safely to a valid screen state.
   * @param {string} nextScreen
   * @param {boolean} [shouldFocus=true]
   */
  function setScreen(nextScreen, shouldFocus) {
    if (!Object.values(SCREENS).includes(nextScreen)) {
      console.warn("Invalid screen transition requested:", nextScreen);
      return;
    }

    state.screen = nextScreen;
    syncView(shouldFocus !== false);
  }

  function goToMainMenu() {
    state.statusMessage = "Main Menu";
    state.sunlightSource = null;
    state.beamSegments = [];
    state.beamDirty = false;
    setScreen(SCREENS.MAIN_MENU, true);
  }

  function openLevelSelect() {
    state.statusMessage = "Selecting Level";
    setScreen(SCREENS.LEVEL_SELECT, true);
  }

  function openHowToPlay() {
    state.statusMessage = "Viewing Instructions";
    setScreen(SCREENS.HOW_TO_PLAY, true);
  }

  /**
   * Opens the temporary Level gameplay screen for the chosen unlocked level.
   * @param {number} [levelId=1]
   */
  function startLevel(levelId) {
    const targetLevel = typeof levelId === "number" ? levelId : state.currentLevel;
    if (!isLevelUnlocked(targetLevel)) {
      return;
    }

    state.currentLevel = targetLevel;
    state.movesRemaining = "--";
    state.receiversStatus = "0 / 0";
    state.statusMessage = "Sunlight Beam Active";
    syncChamberEnvironment();
    initLevelOptics(targetLevel);
    setScreen(SCREENS.PLAYING, true);
  }

  function pauseGame() {
    if (state.screen !== SCREENS.PLAYING) {
      return;
    }
    state.statusMessage = "Paused";
    setScreen(SCREENS.PAUSED, true);
  }

  function resumeGame() {
    if (state.screen !== SCREENS.PAUSED) {
      return;
    }
    state.statusMessage = "Sunlight Beam Active";
    setScreen(SCREENS.PLAYING, true);
  }

  function togglePause() {
    if (state.screen === SCREENS.PLAYING) {
      pauseGame();
    } else if (state.screen === SCREENS.PAUSED) {
      resumeGame();
    }
  }

  function restartLevel() {
    const meta = getLevelMeta(state.currentLevel);
    state.movesRemaining = "--";
    state.receiversStatus = "0 / 0";
    state.statusMessage = "Level " + meta.id + " Reset — Beam Active";
    syncChamberEnvironment();
    initLevelOptics(state.currentLevel);
    setScreen(SCREENS.PLAYING, true);
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    saveSoundPreference();
    syncView(false);
  }

  /**
   * Prepared navigation handlers for future Victory / Defeat overlays (Phase 11).
   */
  function handleVictoryNext() {
    const nextId = state.currentLevel + 1;
    if (isLevelUnlocked(nextId)) {
      startLevel(nextId);
    } else {
      openLevelSelect();
    }
  }

  function getRenderState() {
    renderSnapshot.screen = state.screen;
    renderSnapshot.sunlightSource = state.sunlightSource;
    renderSnapshot.beamSegments = state.beamSegments;
    renderSnapshot.debugMode = state.debugMode;
    return renderSnapshot;
  }

  function getState() {
    return {
      screen: state.screen,
      currentLevel: state.currentLevel,
      highestUnlockedLevel: state.highestUnlockedLevel,
      soundEnabled: state.soundEnabled,
      movesRemaining: state.movesRemaining,
      receiversStatus: state.receiversStatus,
      statusMessage: state.statusMessage,
      debugMode: state.debugMode,
      levels: LEVEL_CATALOG.map(function (lvl) {
        return {
          id: lvl.id,
          title: lvl.title,
          difficulty: lvl.difficulty,
          unlocked: isLevelUnlocked(lvl.id)
        };
      })
    };
  }

  function init() {
    loadSoundPreference();
    if (NS.UI && typeof NS.UI.init === "function") {
      NS.UI.init();
    }
    // Start on Main Menu automatically
    state.screen = SCREENS.MAIN_MENU;
    state.statusMessage = "Main Menu";
    syncView(false);

    // Start the single Canvas animation loop with zero-allocation render snapshot
    if (NS.Renderer && typeof NS.Renderer.start === "function") {
      NS.Renderer.start(getRenderState);
    }
  }

  // Optional debug helpers (disabled by default)
  NS.Debug = {
    isEnabled: function () {
      return state.debugMode;
    },
    setEnabled: function (enabled) {
      state.debugMode = Boolean(enabled);
    },
    testAngle: function (angleDeg) {
      if (!state.sunlightSource || !NS.Physics) {
        return [];
      }
      state.sunlightSource.angleDeg = angleDeg;
      state.sunlightSource.direction = NS.Physics.angleToDirection(angleDeg);
      state.beamDirty = true;
      recalculateBeam();
      return state.beamSegments;
    },
    runMathTests: function () {
      if (!NS.Physics || typeof NS.Physics.runValidationSuite !== "function") {
        return null;
      }
      return NS.Physics.runValidationSuite();
    }
  };

  NS.SCREENS = SCREENS;
  NS.Game = {
    init: init,
    getState: getState,
    setScreen: setScreen,
    goToMainMenu: goToMainMenu,
    openLevelSelect: openLevelSelect,
    openHowToPlay: openHowToPlay,
    startLevel: startLevel,
    pauseGame: pauseGame,
    resumeGame: resumeGame,
    togglePause: togglePause,
    restartLevel: restartLevel,
    toggleSound: toggleSound,
    handleVictoryNext: handleVictoryNext,
    isLevelUnlocked: isLevelUnlocked,
    unlockLevel: unlockLevel
  };
})(window);
