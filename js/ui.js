/*
 * ui.js
 * Screen navigation, Main Menu, Level Select cards, How to Play, Sound toggle, and HUD updates.
 * Phase 5: Centralized UI overlay and event controller.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  let elements = null;
  let isInitialized = false;
  let lastRenderedScreen = null;
  let lastMenuContext = null;

  /**
   * Caches references to all HUD, button, and overlay DOM elements.
   */
  function cacheElements() {
    const SCREENS = NS.SCREENS;
    elements = {
      hud: document.getElementById("hud"),
      hudLevel: document.getElementById("hud-level"),
      hudMoves: document.getElementById("hud-moves"),
      hudReceivers: document.getElementById("hud-receivers"),
      hudStatus: document.getElementById("hud-status"),

      btnRestart: document.getElementById("btn-restart"),
      btnPause: document.getElementById("btn-pause"),
      btnMainMenu: document.getElementById("btn-main-menu"),

      reflectorControlsBar: document.getElementById("reflector-controls-bar"),
      hudSelectedReflector: document.getElementById("hud-selected-reflector"),
      btnTiltCcw: document.getElementById("btn-tilt-ccw"),
      btnTiltCw: document.getElementById("btn-tilt-cw"),
      btnCycleReflector: document.getElementById("btn-cycle-reflector"),
      levelGuidance: document.getElementById("level-guidance"),
      refundToast: document.getElementById("refund-toast"),

      screensContainer: document.getElementById("screens-container"),
      panels: {
        [SCREENS.MAIN_MENU]: document.getElementById("screen-main-menu"),
        [SCREENS.LEVEL_SELECT]: document.getElementById("screen-level-select"),
        [SCREENS.HOW_TO_PLAY]: document.getElementById("screen-how-to-play"),
        [SCREENS.PAUSED]: document.getElementById("screen-pause"),
        [SCREENS.VICTORY]: document.getElementById("screen-victory"),
        [SCREENS.DEFEAT]: document.getElementById("screen-defeat"),
        [SCREENS.CAMPAIGN_COMPLETE]: document.getElementById("screen-campaign-complete")
      },

      // Main Menu controls
      btnMenuPlay: document.getElementById("btn-menu-play"),
      btnMenuLevels: document.getElementById("btn-menu-levels"),
      btnMenuHowto: document.getElementById("btn-menu-howto"),
      btnMenuSound: document.getElementById("btn-menu-sound"),

      // Level Select controls
      levelCardsGrid: document.getElementById("level-cards-grid"),
      btnLevelsBack: document.getElementById("btn-levels-back"),

      // How to Play controls
      btnHowtoBack: document.getElementById("btn-howto-back"),

      // Pause overlay controls
      btnPauseResume: document.getElementById("btn-pause-resume"),
      btnPauseRestart: document.getElementById("btn-pause-restart"),
      btnPauseMenu: document.getElementById("btn-pause-menu"),

      // Victory overlay controls (Phase 11)
      victorySummary: document.getElementById("victory-summary"),
      victoryStats: document.getElementById("victory-stats"),
      btnVictoryNext: document.getElementById("btn-victory-next"),
      btnVictoryReplay: document.getElementById("btn-victory-replay"),
      btnVictoryMenu: document.getElementById("btn-victory-menu"),

      // Defeat overlay controls (Phase 11)
      defeatSummary: document.getElementById("defeat-summary"),
      btnDefeatRetry: document.getElementById("btn-defeat-retry"),
      btnDefeatMenu: document.getElementById("btn-defeat-menu"),

      // Campaign Completion overlay controls (Phase 13)
      campaignSummary: document.getElementById("campaign-summary"),
      campaignStats: document.getElementById("campaign-stats"),
      btnCampaignReplay: document.getElementById("btn-campaign-replay"),
      btnCampaignLevels: document.getElementById("btn-campaign-levels"),
      btnCampaignMenu: document.getElementById("btn-campaign-menu")
    };
  }

  /**
   * Binds click and keyboard listeners once (guarded against duplicate bindings).
   */
  function bindEvents() {
    if (isInitialized || !elements) {
      return;
    }

    const Game = NS.Game;
    const SCREENS = NS.SCREENS;

    if (elements.btnMenuPlay) {
      elements.btnMenuPlay.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.continueGame();
      });
    }
    if (elements.btnMenuLevels) {
      elements.btnMenuLevels.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.openLevelSelect();
      });
    }
    if (elements.btnMenuHowto) {
      elements.btnMenuHowto.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.openHowToPlay();
      });
    }
    if (elements.btnMenuSound) {
      elements.btnMenuSound.addEventListener("click", function () {
        Game.toggleSound();
        if (NS.Audio) NS.Audio.playMenuClick();
      });
    }

    // Level Select & How to Play Back buttons
    if (elements.btnLevelsBack) {
      elements.btnLevelsBack.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }
    if (elements.btnHowtoBack) {
      elements.btnHowtoBack.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }

    // HUD buttons
    if (elements.btnRestart) {
      elements.btnRestart.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.restartLevel();
      });
    }
    if (elements.btnPause) {
      elements.btnPause.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.pauseGame();
      });
    }
    if (elements.btnMainMenu) {
      elements.btnMainMenu.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }

    // Pause screen buttons
    if (elements.btnPauseResume) {
      elements.btnPauseResume.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.resumeGame();
      });
    }
    if (elements.btnPauseRestart) {
      elements.btnPauseRestart.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.restartLevel();
      });
    }
    if (elements.btnPauseMenu) {
      elements.btnPauseMenu.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }

    // Victory screen buttons
    if (elements.btnVictoryNext) {
      elements.btnVictoryNext.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.handleVictoryNext();
      });
    }
    if (elements.btnVictoryReplay) {
      elements.btnVictoryReplay.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.restartLevel();
      });
    }
    if (elements.btnVictoryMenu) {
      elements.btnVictoryMenu.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }

    // Defeat screen buttons
    if (elements.btnDefeatRetry) {
      elements.btnDefeatRetry.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.restartLevel();
      });
    }
    if (elements.btnDefeatMenu) {
      elements.btnDefeatMenu.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }

    // Campaign Completion screen buttons
    if (elements.btnCampaignReplay) {
      elements.btnCampaignReplay.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.restartLevel();
      });
    }
    if (elements.btnCampaignLevels) {
      elements.btnCampaignLevels.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.openLevelSelect();
      });
    }
    if (elements.btnCampaignMenu) {
      elements.btnCampaignMenu.addEventListener("click", function () {
        if (NS.Audio) NS.Audio.playMenuClick();
        Game.goToMainMenu();
      });
    }

    // Global Escape shortcut for Pause / Resume and sub-menu Back
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") {
        return;
      }

      const currentState = Game.getState();
      if (currentState.screen === SCREENS.PLAYING || currentState.screen === SCREENS.PAUSED) {
        event.preventDefault();
        Game.togglePause();
      } else if (
        currentState.screen === SCREENS.LEVEL_SELECT ||
        currentState.screen === SCREENS.HOW_TO_PLAY
      ) {
        event.preventDefault();
        Game.goToMainMenu();
      }
    });

    isInitialized = true;
  }

  /**
   * Builds and updates the five level selection cards inside #level-cards-grid.
   * @param {Array<{id: number, title: string, difficulty: string, unlocked: boolean}>} levels
   */
  function renderLevelCards(levels) {
    if (!elements || !elements.levelCardsGrid) {
      return;
    }

    elements.levelCardsGrid.innerHTML = "";

    levels.forEach(function (lvl) {
      const card = document.createElement("button");
      card.type = "button";
      const stateClass = lvl.completed
        ? "level-card--unlocked level-card--completed"
        : (lvl.unlocked ? "level-card--unlocked" : "level-card--locked");
      card.className = "level-card " + stateClass;
      card.setAttribute("role", "listitem");
      card.dataset.levelId = String(lvl.id);

      const topRow = document.createElement("div");
      topRow.className = "level-card__top";

      const numSpan = document.createElement("span");
      numSpan.className = "level-card__number";
      numSpan.textContent = "Level " + lvl.id;

      const badgeSpan = document.createElement("span");
      badgeSpan.className = "level-card__badge";
      badgeSpan.textContent = lvl.completed ? "Completed" : (lvl.unlocked ? "Unlocked" : "Locked");

      topRow.appendChild(numSpan);
      topRow.appendChild(badgeSpan);

      const titleSpan = document.createElement("span");
      titleSpan.className = "level-card__title";
      titleSpan.textContent = lvl.title;

      const metaSpan = document.createElement("span");
      metaSpan.className = "level-card__meta";
      metaSpan.textContent = "Difficulty: " + lvl.difficulty;

      card.appendChild(topRow);
      card.appendChild(titleSpan);
      card.appendChild(metaSpan);

      if (lvl.description) {
        const descSpan = document.createElement("span");
        descSpan.className = "level-card__desc";
        descSpan.textContent = lvl.description;
        card.appendChild(descSpan);
      }

      if (lvl.unlocked) {
        card.addEventListener("click", function () {
          NS.Game.startLevel(lvl.id);
        });
      } else {
        card.disabled = true;
        card.setAttribute("aria-disabled", "true");
      }

      elements.levelCardsGrid.appendChild(card);
    });
  }

  /**
   * Updates the Sound On/Off button label and visual state.
   * @param {boolean} soundEnabled
   */
  function renderSoundToggle(soundEnabled) {
    if (!elements || !elements.btnMenuSound) {
      return;
    }

    elements.btnMenuSound.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
    elements.btnMenuSound.setAttribute("aria-pressed", String(soundEnabled));
    elements.btnMenuSound.classList.toggle("is-muted", !soundEnabled);
  }

  /**
   * Moves keyboard focus to a sensible primary control on screen transitions.
   * @param {string} screen
   */
  function focusPrimaryControl(screen) {
    const SCREENS = NS.SCREENS;
    let target = null;

    if (screen === SCREENS.MAIN_MENU) {
      target = elements.btnMenuPlay;
    } else if (screen === SCREENS.LEVEL_SELECT) {
      target =
        (elements.levelCardsGrid && elements.levelCardsGrid.querySelector("button:not(:disabled)")) ||
        elements.btnLevelsBack;
    } else if (screen === SCREENS.HOW_TO_PLAY) {
      target = elements.btnHowtoBack;
    } else if (screen === SCREENS.PAUSED) {
      target = elements.btnPauseResume;
    } else if (screen === SCREENS.VICTORY) {
      target =
        elements.btnVictoryNext && !elements.btnVictoryNext.disabled
          ? elements.btnVictoryNext
          : elements.btnVictoryReplay;
    } else if (screen === SCREENS.DEFEAT) {
      target = elements.btnDefeatRetry;
    } else if (screen === SCREENS.CAMPAIGN_COMPLETE) {
      target = elements.btnCampaignReplay;
    } else if (screen === SCREENS.PLAYING) {
      target = elements.btnPause;
    }

    if (target && typeof target.focus === "function") {
      target.focus();
    }
  }

  /**
   * Syncs HUD visibility, values, and active overlay visibility with central game state.
   * @param {object} gameState
   * @param {boolean} [shouldFocus=false]
   */
  function render(gameState, shouldFocus) {
    if (!elements) {
      return;
    }

    const SCREENS = NS.SCREENS;
    const isMenuContext =
      gameState.screen === SCREENS.MAIN_MENU ||
      gameState.screen === SCREENS.LEVEL_SELECT ||
      gameState.screen === SCREENS.HOW_TO_PLAY;

    // Show HUD and Reflector Controls Bar during gameplay screens; hide in menus
    if (elements.hud) {
      elements.hud.classList.toggle("is-hidden", isMenuContext);
      elements.hud.setAttribute("aria-hidden", String(isMenuContext));
    }

    if (elements.reflectorControlsBar) {
      elements.reflectorControlsBar.classList.toggle("is-hidden", isMenuContext);
      elements.reflectorControlsBar.setAttribute("aria-hidden", String(isMenuContext));
    }

    if (elements.hudSelectedReflector) {
      const selectedRef =
        gameState.reflectors &&
        gameState.reflectors.find(function (ref) {
          return ref.id === gameState.selectedReflectorId;
        });

      const isPlaying = gameState.screen === SCREENS.PLAYING;
      if (selectedRef) {
        elements.hudSelectedReflector.textContent =
          selectedRef.label + " (" + Math.round(selectedRef.angle) + "°)" +
          (selectedRef.locked ? " [Locked]" : "");
      } else {
        elements.hudSelectedReflector.textContent = "None";
      }

      const canTilt =
        isPlaying &&
        typeof gameState.movesRemaining === "number" &&
        gameState.movesRemaining > 0;

      if (elements.btnTiltCcw) {
        const canCcw =
          canTilt &&
          Boolean(selectedRef) &&
          !selectedRef.locked &&
          selectedRef.angle - selectedRef.tiltIncrement >= selectedRef.minAngle;
        elements.btnTiltCcw.disabled = !canCcw;
        elements.btnTiltCcw.textContent = selectedRef
          ? "⟲ -" + selectedRef.tiltIncrement + "°"
          : "⟲ -5°";
      }

      if (elements.btnTiltCw) {
        const canCw =
          canTilt &&
          Boolean(selectedRef) &&
          !selectedRef.locked &&
          selectedRef.angle + selectedRef.tiltIncrement <= selectedRef.maxAngle;
        elements.btnTiltCw.disabled = !canCw;
        elements.btnTiltCw.textContent = selectedRef
          ? "+" + selectedRef.tiltIncrement + "° ⟳"
          : "+5° ⟳";
      }

      if (elements.btnCycleReflector) {
        elements.btnCycleReflector.disabled =
          !isPlaying || !gameState.reflectors || gameState.reflectors.length === 0;
      }
    }

    if (elements.btnMenuPlay) {
      const hasProgress =
        gameState.highestUnlockedLevel > 1 ||
        Boolean(gameState.completedLevels && gameState.completedLevels[1]);
      elements.btnMenuPlay.textContent = hasProgress
        ? "Continue (Lv " + gameState.highestUnlockedLevel + ")"
        : "Play";
    }

    if (elements.hudLevel) {
      const levelMeta = gameState.currentLevelTitle
        ? gameState.currentLevel + " • " + gameState.currentLevelTitle + " (" + gameState.currentLevelDifficulty + ")"
        : String(gameState.currentLevel);
      elements.hudLevel.textContent = levelMeta;
    }
    if (elements.hudMoves) {
      const isLowMoves =
        typeof gameState.movesRemaining === "number" && gameState.movesRemaining <= 2;
      elements.hudMoves.textContent = isLowMoves
        ? String(gameState.movesRemaining) + " (!)"
        : String(gameState.movesRemaining);
      elements.hudMoves.classList.toggle("is-low-moves", isLowMoves);
    }
    if (elements.hudReceivers) {
      elements.hudReceivers.textContent = gameState.allReceiversActivated
        ? "✓ " + String(gameState.receiversStatus)
        : String(gameState.receiversStatus);
      elements.hudReceivers.classList.toggle("is-complete", Boolean(gameState.allReceiversActivated));
    }
    if (elements.hudStatus) {
      const rawStatus = String(gameState.statusMessage);
      const isWarn = rawStatus.indexOf("Blocked") !== -1 || rawStatus.indexOf("Obstruction") !== -1 || rawStatus.indexOf("Out of Moves") !== -1;
      const isStab = rawStatus.indexOf("Stabilizing") !== -1;
      const isRefund = rawStatus.indexOf("Refunded") !== -1;
      elements.hudStatus.textContent = isWarn ? "⚠ " + rawStatus : rawStatus;
      elements.hudStatus.classList.toggle("is-warning", isWarn);
      elements.hudStatus.classList.toggle("is-stabilizing", isStab);
      elements.hudStatus.classList.toggle("is-refund", isRefund);
    }

    if (elements.levelGuidance) {
      elements.levelGuidance.textContent =
        gameState.guidanceText ||
        "Click/Tap reflector to select • Arrow Keys / A & D or buttons to tilt • C to cycle • R to restart";
    }

    // Brief exact-match refund notification banner
    if (elements.refundToast) {
      const hasNotice = Boolean(gameState.refundNotice) && !isMenuContext;
      elements.refundToast.classList.toggle("is-hidden", !hasNotice);
      if (hasNotice) {
        elements.refundToast.textContent = gameState.refundNotice;
      }
    }

    // Populate Victory & Defeat summaries when active
    if (gameState.screen === SCREENS.VICTORY) {
      if (elements.victorySummary) {
        elements.victorySummary.textContent =
          "Level " + gameState.currentLevel + " completed! All solar receivers energized.";
      }
      if (elements.victoryStats) {
        elements.victoryStats.innerHTML = "";
        const metrics = [
          { label: "Moves Used", value: String(gameState.movesUsed) },
          { label: "Moves Remaining", value: String(gameState.movesRemaining) },
          { label: "Receivers Activated", value: String(gameState.receiversStatus) },
          { label: "Exact-Match Refunds", value: String(gameState.refundsEarned) }
        ];
        metrics.forEach(function (item) {
          const li = document.createElement("li");
          const span = document.createElement("span");
          span.textContent = item.label;
          const strong = document.createElement("strong");
          strong.textContent = item.value;
          li.appendChild(span);
          li.appendChild(strong);
          elements.victoryStats.appendChild(li);
        });
      }
      if (elements.btnVictoryNext) {
        const nextUnlocked = NS.Game && NS.Game.isLevelUnlocked(gameState.currentLevel + 1);
        elements.btnVictoryNext.disabled = !nextUnlocked;
        elements.btnVictoryNext.textContent = "Next Level";
      }
    }

    if (gameState.screen === SCREENS.DEFEAT && elements.defeatSummary) {
      elements.defeatSummary.textContent =
        "Move budget exhausted (" +
        gameState.movesUsed +
        " moves used, " +
        gameState.receiversStatus +
        " receivers active). Restart to try again.";
    }

    if (gameState.screen === SCREENS.CAMPAIGN_COMPLETE) {
      const completedCount = gameState.completedLevels
        ? Object.keys(gameState.completedLevels).filter(function (k) {
            return gameState.completedLevels[k] === true;
          }).length
        : 5;
      if (elements.campaignSummary) {
        elements.campaignSummary.textContent =
          "Congratulations! You harmonized all " +
          gameState.levels.length +
          " crystalline optical chambers in G1263 – Geode Catoptric.";
      }
      if (elements.campaignStats) {
        elements.campaignStats.innerHTML = "";
        const cMetrics = [
          { label: "Levels Completed", value: completedCount + " / " + gameState.levels.length },
          { label: "Level 5 Moves Used", value: String(gameState.movesUsed) },
          { label: "Level 5 Moves Left", value: String(gameState.movesRemaining) },
          { label: "Level 5 Refunds", value: String(gameState.refundsEarned) }
        ];
        cMetrics.forEach(function (item) {
          const li = document.createElement("li");
          const span = document.createElement("span");
          span.textContent = item.label;
          const strong = document.createElement("strong");
          strong.textContent = item.value;
          li.appendChild(span);
          li.appendChild(strong);
          elements.campaignStats.appendChild(li);
        });
      }
    }

    // Show only the single relevant overlay panel
    let hasActiveOverlay = false;
    Object.keys(elements.panels).forEach(function (screenKey) {
      const panel = elements.panels[screenKey];
      if (!panel) {
        return;
      }

      const isActive = gameState.screen === screenKey;
      panel.classList.toggle("is-hidden", !isActive);
      panel.setAttribute("aria-hidden", String(!isActive));

      if (isActive) {
        hasActiveOverlay = true;
      }
    });

    if (elements.screensContainer) {
      elements.screensContainer.classList.toggle("is-active", hasActiveOverlay);
    }

    renderSoundToggle(gameState.soundEnabled);

    if (gameState.screen === SCREENS.LEVEL_SELECT || lastRenderedScreen === null) {
      renderLevelCards(gameState.levels);
    }

    if (lastMenuContext !== isMenuContext) {
      lastMenuContext = isMenuContext;
      if (NS.App && typeof NS.App.resizeCanvas === "function") {
        NS.App.resizeCanvas();
      }
    }

    if (shouldFocus && lastRenderedScreen !== gameState.screen) {
      focusPrimaryControl(gameState.screen);
    }

    lastRenderedScreen = gameState.screen;
  }

  function init() {
    cacheElements();
    bindEvents();
  }

  NS.UI = {
    init: init,
    render: render
  };
})(window);
