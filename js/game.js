/*
 * game.js
 * Central game state, screen state machine, level unlock tracking, and sound preference.
 * Phase 5: Navigation and screen state management without puzzle gameplay mechanics.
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
    statusMessage: "Main Menu"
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
   * Refreshes the Phase 3/5 temporary verification Canvas for the current level.
   * @param {string} [subtitle]
   */
  function refreshVerificationCanvas(subtitle) {
    if (NS.App && typeof NS.App.renderTemporaryScreen === "function") {
      const meta = getLevelMeta(state.currentLevel);
      NS.App.renderTemporaryScreen({
        heading: "Level " + meta.id + ": " + meta.title + " (" + meta.difficulty + ")",
        subheading: subtitle || "Gameplay Foundation Ready (Phase 5) • 960 × 540 Canvas"
      });
    }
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
    state.statusMessage = "Gameplay Foundation Ready";
    refreshVerificationCanvas();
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
    state.statusMessage = "Gameplay Foundation Ready";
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
    state.statusMessage = "Level " + meta.id + " Reset — Foundation Ready";
    refreshVerificationCanvas("Level " + meta.id + " Reset • Gameplay Foundation Ready (Phase 5)");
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

  function getState() {
    return {
      screen: state.screen,
      currentLevel: state.currentLevel,
      highestUnlockedLevel: state.highestUnlockedLevel,
      soundEnabled: state.soundEnabled,
      movesRemaining: state.movesRemaining,
      receiversStatus: state.receiversStatus,
      statusMessage: state.statusMessage,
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
  }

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
