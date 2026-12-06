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
    DEFEAT: "DEFEAT",
    CAMPAIGN_COMPLETE: "CAMPAIGN_COMPLETE"
  });

  const SOUND_STORAGE_KEY = "geodeCatoptric.soundEnabled";
  const PROGRESSION_STORAGE_KEY = "geodeCatoptric.progression";
  const STABILITY_DURATION = 0.45;
  const PENDING_RESOLUTION_TIMEOUT = 4.5;

  function getCatalog() {
    if (NS.Levels && typeof NS.Levels.getCatalog === "function") {
      return NS.Levels.getCatalog();
    }
    return [{ id: 1, title: "First Reflection", difficulty: "Easy", description: "", implemented: true }];
  }

  const state = {
    screen: SCREENS.MAIN_MENU,
    currentLevel: 1,
    highestUnlockedLevel: 1,
    completedLevels: {},
    soundEnabled: true,
    moveBudget: 0,
    movesRemaining: "--",
    movesUsed: 0,
    refundsEarned: 0,
    rewardedReceiverIds: {},
    refundNotice: "",
    guidanceText: "",
    receiversStatus: "0 / 0",
    allReceiversActivated: false,
    statusMessage: "Main Menu",
    sunlightSource: null,
    reflectors: [],
    receivers: [],
    shards: [],
    selectedReflectorId: null,
    beamSegments: [],
    beamDirty: false,
    stabilityTimer: 0,
    pendingObstructionTimer: 0,
    usedGraceWindow: false,
    wasShardBlocked: false,
    lastActiveReceiverCount: 0,
    debugMode: false
  };

  let refundNoticeTimer = null;

  // Reusable render snapshot object to avoid per-frame allocations in RAF loop
  const renderSnapshot = {
    screen: SCREENS.MAIN_MENU,
    sunlightSource: null,
    reflectors: [],
    receivers: [],
    shards: [],
    beamSegments: [],
    stabilityProgress: 0,
    pendingObstructionTimer: 0,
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
   * Loads saved level progression safely from localStorage.
   */
  function loadProgression() {
    try {
      const raw = global.localStorage.getItem(PROGRESSION_STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return;
      }

      const catalogLen = getCatalog().length;
      if (
        typeof parsed.highestUnlockedLevel === "number" &&
        Number.isInteger(parsed.highestUnlockedLevel) &&
        parsed.highestUnlockedLevel >= 1 &&
        parsed.highestUnlockedLevel <= catalogLen
      ) {
        state.highestUnlockedLevel = parsed.highestUnlockedLevel;
      }

      if (parsed.completedLevels && typeof parsed.completedLevels === "object") {
        const cleanCompleted = {};
        Object.keys(parsed.completedLevels).forEach(function (key) {
          const numId = Number(key);
          if (
            Number.isInteger(numId) &&
            numId >= 1 &&
            numId <= catalogLen &&
            parsed.completedLevels[key] === true
          ) {
            cleanCompleted[numId] = true;
          }
        });
        state.completedLevels = cleanCompleted;
      }
    } catch (err) {
      // Fall back cleanly if localStorage is unavailable or corrupted
      state.highestUnlockedLevel = 1;
      state.completedLevels = {};
    }
  }

  /**
   * Saves level progression safely to localStorage.
   */
  function saveProgression() {
    try {
      global.localStorage.setItem(
        PROGRESSION_STORAGE_KEY,
        JSON.stringify({
          highestUnlockedLevel: state.highestUnlockedLevel,
          completedLevels: state.completedLevels
        })
      );
    } catch (err) {
      // Ignore storage errors gracefully
    }
  }

  /**
   * Checks whether a given level number is unlocked and implemented.
   * @param {number} levelId
   * @returns {boolean}
   */
  function isLevelUnlocked(levelId) {
    const catalog = getCatalog();
    const implemented =
      NS.Levels && typeof NS.Levels.isLevelImplemented === "function"
        ? NS.Levels.isLevelImplemented(levelId)
        : levelId === 1;
    return implemented && levelId >= 1 && levelId <= catalog.length && levelId <= state.highestUnlockedLevel;
  }

  /**
   * Marks the given level completed and unlocks the next implemented level.
   * @param {number} levelId
   */
  function recordLevelCompletion(levelId) {
    const catalog = getCatalog();
    if (levelId >= 1 && levelId <= catalog.length) {
      state.completedLevels[levelId] = true;
      const nextId = levelId + 1;
      if (
        nextId <= catalog.length &&
        nextId > state.highestUnlockedLevel &&
        NS.Levels &&
        typeof NS.Levels.isLevelImplemented === "function" &&
        NS.Levels.isLevelImplemented(nextId)
      ) {
        state.highestUnlockedLevel = nextId;
      }
      saveProgression();
    }
  }

  /**
   * Reusable helper to unlock up to a given level.
   * @param {number} levelId
   */
  function unlockLevel(levelId) {
    const catalog = getCatalog();
    if (levelId > state.highestUnlockedLevel && levelId <= catalog.length) {
      state.highestUnlockedLevel = levelId;
      saveProgression();
      syncView();
    }
  }

  /**
   * Finds metadata for a given level number.
   * @param {number} levelId
   * @returns {object}
   */
  function getLevelMeta(levelId) {
    const catalog = getCatalog();
    return catalog.find(function (lvl) {
      return lvl.id === levelId;
    }) || catalog[0];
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
   * @param {number} [customSeed]
   */
  function syncChamberEnvironment(customSeed) {
    if (NS.Renderer && typeof NS.Renderer.setEnvironmentSeed === "function") {
      NS.Renderer.setEnvironmentSeed(
        typeof customSeed === "number" ? customSeed : 1263 + state.currentLevel * 101
      );
    }
  }

  /**
   * Recomputes light beam segments and evaluates solar receiver activation
   * only when beamDirty is flagged. Emits audio cues only on discrete transitions.
   * @param {boolean} [silent=false]
   */
  function recalculateBeam(silent) {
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
        NS.Physics.DEFAULT_BOUNDS,
        {
          reflectors: state.reflectors,
          receivers: state.receivers,
          shards: state.shards,
          maxBounces: 12,
          minIntensity: 0.05
        }
      );
    } else {
      state.beamSegments = [];
    }

    const shardBlocked = state.beamSegments.some(function (seg) {
      return seg.hitType === "shard";
    });
    if (!silent && !state.wasShardBlocked && shardBlocked && NS.Audio) {
      NS.Audio.playShardBlock();
    }
    state.wasShardBlocked = shardBlocked;

    if (NS.Physics && typeof NS.Physics.evaluateReceivers === "function") {
      const summary = NS.Physics.evaluateReceivers(state.receivers, state.beamSegments);
      if (!silent && summary.activatedCount > state.lastActiveReceiverCount && NS.Audio) {
        NS.Audio.playReceiverActivate();
      }
      state.lastActiveReceiverCount = summary.activatedCount;
      state.receiversStatus = summary.activatedCount + " / " + summary.totalCount;
      state.allReceiversActivated = summary.allReceiversActivated;
    }

    state.beamDirty = false;
  }

  /**
   * Clears any active exact-match refund notification banner cleanly.
   */
  function clearRefundNotice() {
    if (refundNoticeTimer !== null) {
      global.clearTimeout(refundNoticeTimer);
      refundNoticeTimer = null;
    }
    state.refundNotice = "";
  }

  /**
   * Displays a brief visual notification when a qualifying exact-match refund is awarded.
   * @param {string} receiverLabel
   */
  function triggerRefundNotice(receiverLabel) {
    clearRefundNotice();
    state.refundNotice = "Exact Match (" + receiverLabel + ")! +1 Move Refunded";
    refundNoticeTimer = global.setTimeout(function () {
      state.refundNotice = "";
      refundNoticeTimer = null;
      syncView(false);
    }, 2400);
  }

  /**
   * Evaluates whether any receiver earned a new qualifying exact-match move refund.
   * Requires a genuinely new exact match (not already exact before the rotation),
   * awards at most one refund per receiver per attempt, and caps at moveBudget.
   * @param {object} [prevExactMap]
   */
  function evaluateExactMatchRefunds(prevExactMap) {
    for (let i = 0; i < state.receivers.length; i += 1) {
      const rec = state.receivers[i];
      if (!rec.active || !rec.exactMatch) {
        continue;
      }

      if (prevExactMap && prevExactMap[rec.id]) {
        continue;
      }

      if (state.rewardedReceiverIds[rec.id]) {
        continue;
      }

      state.rewardedReceiverIds[rec.id] = true;
      state.refundsEarned += 1;

      if (typeof state.movesRemaining === "number" && state.movesRemaining < state.moveBudget) {
        state.movesRemaining = Math.min(state.moveBudget, state.movesRemaining + 1);
      }

      state.statusMessage = "Exact Match! +1 Move Refunded";
      triggerRefundNotice(rec.label || rec.id);
      if (NS.Audio) {
        NS.Audio.playRefund();
      }
    }
  }

  function triggerVictoryOutcome() {
    recordLevelCompletion(state.currentLevel);
    state.stabilityTimer = 0;
    state.pendingObstructionTimer = 0;
    const totalLevels =
      NS.Levels && typeof NS.Levels.getTotalCount === "function"
        ? NS.Levels.getTotalCount()
        : getCatalog().length;
    if (state.currentLevel >= totalLevels) {
      state.statusMessage = "Campaign Complete!";
      state.screen = SCREENS.CAMPAIGN_COMPLETE;
    } else {
      state.statusMessage = "Chamber Energized!";
      state.screen = SCREENS.VICTORY;
    }
    if (NS.Audio) {
      NS.Audio.playVictory();
    }
    syncView(true);
  }

  function triggerDefeatOutcome() {
    state.stabilityTimer = 0;
    state.pendingObstructionTimer = 0;
    state.statusMessage = "Out of Moves";
    state.screen = SCREENS.DEFEAT;
    if (NS.Audio) {
      NS.Audio.playDefeat();
    }
    syncView(true);
  }

  /**
   * Initializes the active chamber configuration (source, reflectors, receivers, move budget).
   * @param {number} levelId
   */
  function initLevelOptics(levelId) {
    const config =
      NS.Levels && typeof NS.Levels.getChamberConfig === "function"
        ? NS.Levels.getChamberConfig(levelId)
        : null;

    clearRefundNotice();
    state.rewardedReceiverIds = {};
    state.refundsEarned = 0;
    state.movesUsed = 0;
    state.moveBudget = config && typeof config.moveBudget === "number" ? config.moveBudget : 8;
    state.movesRemaining = state.moveBudget;
    state.guidanceText = (config && config.guidance) || "";
    syncChamberEnvironment(config && config.seed);

    if (config && config.sunlightSource && NS.Objects && typeof NS.Objects.createSunlightSource === "function") {
      state.sunlightSource = NS.Objects.createSunlightSource(config.sunlightSource);
    } else if (NS.Objects && typeof NS.Objects.createSunlightSource === "function") {
      state.sunlightSource = NS.Objects.createSunlightSource({
        id: "sun-1",
        x: 100,
        y: 120,
        angleDeg: 0,
        intensity: 1.0,
        enabled: true
      });
    } else {
      state.sunlightSource = null;
    }

    if (config && Array.isArray(config.reflectors) && NS.Objects && typeof NS.Objects.createReflector === "function") {
      const firstUnlockedIdx = config.reflectors.findIndex(function (r) {
        return !r.locked;
      });
      const defaultIdx = firstUnlockedIdx >= 0 ? firstUnlockedIdx : 0;
      state.reflectors = config.reflectors.map(function (refCfg, idx) {
        return NS.Objects.createReflector(Object.assign({}, refCfg, { selected: idx === defaultIdx }));
      });
      state.selectedReflectorId = state.reflectors.length > 0 ? state.reflectors[defaultIdx].id : null;
    } else {
      state.reflectors = [];
      state.selectedReflectorId = null;
    }

    if (config && Array.isArray(config.receivers) && NS.Objects && typeof NS.Objects.createSolarReceiver === "function") {
      state.receivers = config.receivers.map(function (recCfg) {
        return NS.Objects.createSolarReceiver(recCfg);
      });
    } else {
      state.receivers = [];
    }

    state.shards = config && Array.isArray(config.shards) && NS.Objects && typeof NS.Objects.createResonantShard === "function"
      ? config.shards.map(function (s) { return NS.Objects.createResonantShard(s); })
      : [];

    state.stabilityTimer = 0;
    state.pendingObstructionTimer = 0;
    state.usedGraceWindow = false;
    state.wasShardBlocked = false;
    state.lastActiveReceiverCount = 0;
    state.allReceiversActivated = false;
    state.beamDirty = true;
    recalculateBeam(true);
  }

  /**
   * Selects a reflector by ID (or clears selection if null) without consuming a move.
   * @param {string|null} reflectorId
   */
  function selectReflector(reflectorId) {
    if (state.screen !== SCREENS.PLAYING) {
      return;
    }

    let foundId = null;
    for (let i = 0; i < state.reflectors.length; i += 1) {
      const ref = state.reflectors[i];
      const match = ref.id === reflectorId;
      ref.selected = match;
      if (match) {
        foundId = ref.id;
      }
    }

    if (state.selectedReflectorId !== foundId && foundId !== null && NS.Audio) {
      NS.Audio.playSelect();
    }
    state.selectedReflectorId = foundId;
    syncView(false);
  }

  /**
   * Cycles selection across interactive (unlocked) reflectors without consuming a move.
   */
  function cycleReflector() {
    if (state.screen !== SCREENS.PLAYING || state.reflectors.length === 0) {
      return;
    }

    const selectable = state.reflectors.filter(function (ref) {
      return !ref.locked;
    });
    const pool = selectable.length > 0 ? selectable : state.reflectors;

    let currentIdx = -1;
    for (let i = 0; i < pool.length; i += 1) {
      if (pool[i].id === state.selectedReflectorId) {
        currentIdx = i;
        break;
      }
    }

    const nextIdx = (currentIdx + 1) % pool.length;
    selectReflector(pool[nextIdx].id);
  }

  /**
   * Deterministic move processing pipeline for reflector rotation:
   * 1. Validate state, move budget, lock & angle limits
   * 2. Apply new angle
   * 3. Deduct one move
   * 4. Recalculate beam path & receiver activation
   * 5. Evaluate exact-match refunds (max once per receiver per attempt)
   * 6. Update HUD
   * 7. Evaluate Victory -> else evaluate Defeat if movesRemaining === 0
   * @param {number} stepDir
   * @returns {boolean} True if rotation was accepted.
   */
  function rotateSelectedReflector(stepDir) {
    if (
      state.screen !== SCREENS.PLAYING ||
      !state.selectedReflectorId ||
      typeof state.movesRemaining !== "number" ||
      state.movesRemaining <= 0
    ) {
      return false;
    }

    const ref = state.reflectors.find(function (item) {
      return item.id === state.selectedReflectorId;
    });
    if (!ref || ref.locked) {
      return false;
    }

    const dir = stepDir >= 0 ? 1 : -1;
    const nextAngle = ref.angle + dir * ref.tiltIncrement;
    if (nextAngle < ref.minAngle || nextAngle > ref.maxAngle) {
      return false;
    }

    // Snapshot prior exact-match status so refunds only fire for genuinely new matches
    const prevExactMap = {};
    for (let i = 0; i < state.receivers.length; i += 1) {
      prevExactMap[state.receivers[i].id] = Boolean(state.receivers[i].exactMatch);
    }

    // 2. Apply new angle
    ref.angle = nextAngle;
    if (NS.Audio) {
      NS.Audio.playTilt();
    }

    // 3. Deduct one move
    state.movesRemaining = Math.max(0, state.movesRemaining - 1);
    state.movesUsed += 1;
    state.statusMessage = "Chamber Active";

    // 4-5. Recalculate complete beam path & evaluate receiver activation
    state.beamDirty = true;
    recalculateBeam(false);

    // 6. Evaluate exact-match refunds (updates status/toast if earned)
    evaluateExactMatchRefunds(prevExactMap);

    // 8. Evaluate victory (immediate if no moving shards; 0.45s stability lock if shards exist)
    if (state.allReceiversActivated) {
      state.pendingObstructionTimer = 0;
      if (state.shards.length === 0) {
        triggerVictoryOutcome();
        return true;
      }
      state.stabilityTimer = 0.001;
      state.statusMessage = "Stabilizing Resonance...";
      syncView(false);
      return true;
    }

    state.stabilityTimer = 0;

    // 9. Evaluate defeat only if victory has not occurred.
    // Fair Obstruction Rule: if final move leaves a moving shard blocking the beam,
    // allow a bounded 4.5s window for the shard to clear before declaring defeat.
    if (state.movesRemaining <= 0) {
      if (state.shards.length > 0 && state.wasShardBlocked && !state.usedGraceWindow) {
        state.usedGraceWindow = true;
        state.pendingObstructionTimer = PENDING_RESOLUTION_TIMEOUT;
        state.statusMessage = "Shard Obstruction — Resolving...";
        syncView(false);
        return true;
      }
      triggerDefeatOutcome();
      return true;
    }

    // 7. Update HUD during ongoing play
    syncView(false);
    return true;
  }

  /**
   * Advances moving resonant shards and evaluates fair stability/obstruction timing.
   * Runs only during active PLAYING state (freezes on Pause, Menu, Victory, Defeat).
   * @param {number} dt
   */
  function update(dt) {
    if (state.screen !== SCREENS.PLAYING || state.shards.length === 0 || dt <= 0) {
      return;
    }

    const prevReceiversStatus = state.receiversStatus;
    const prevBlocked = state.wasShardBlocked;
    const prevStatus = state.statusMessage;

    for (let i = 0; i < state.shards.length; i += 1) {
      if (NS.Objects && typeof NS.Objects.updateResonantShard === "function") {
        NS.Objects.updateResonantShard(state.shards[i], dt);
      }
    }

    state.beamDirty = true;
    recalculateBeam(false);

    if (state.allReceiversActivated) {
      state.stabilityTimer += dt;
      const pct = Math.min(100, Math.round((state.stabilityTimer / STABILITY_DURATION) * 100));
      state.statusMessage = "Stabilizing Resonance (" + pct + "%)";
      if (state.stabilityTimer >= STABILITY_DURATION) {
        triggerVictoryOutcome();
        return;
      }
    } else {
      state.stabilityTimer = 0;
      if (state.movesRemaining <= 0) {
        if (state.pendingObstructionTimer > 0) {
          state.pendingObstructionTimer -= dt;
          if (state.pendingObstructionTimer <= 0) {
            triggerDefeatOutcome();
            return;
          }
        } else if (state.wasShardBlocked && !state.usedGraceWindow) {
          state.usedGraceWindow = true;
          state.pendingObstructionTimer = PENDING_RESOLUTION_TIMEOUT;
          state.statusMessage = "Shard Obstruction — Resolving...";
        } else {
          triggerDefeatOutcome();
          return;
        }
      } else {
        state.statusMessage = state.wasShardBlocked ? "Beam Blocked by Shard" : "Chamber Active";
      }
    }

    if (
      prevReceiversStatus !== state.receiversStatus ||
      prevBlocked !== state.wasShardBlocked ||
      prevStatus !== state.statusMessage
    ) {
      syncView(false);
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
    clearRefundNotice();
    state.statusMessage = "Main Menu";
    state.moveBudget = 0;
    state.movesRemaining = "--";
    state.movesUsed = 0;
    state.refundsEarned = 0;
    state.rewardedReceiverIds = {};
    state.sunlightSource = null;
    state.reflectors = [];
    state.receivers = [];
    state.shards = [];
    state.stabilityTimer = 0;
    state.pendingObstructionTimer = 0;
    state.usedGraceWindow = false;
    state.wasShardBlocked = false;
    state.lastActiveReceiverCount = 0;
    state.allReceiversActivated = false;
    state.selectedReflectorId = null;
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
   * Starts the player's frontier unlocked level (used by Main Menu Play/Continue).
   */
  function continueGame() {
    const frontier = isLevelUnlocked(state.highestUnlockedLevel)
      ? state.highestUnlockedLevel
      : 1;
    startLevel(frontier);
  }
  /**
   * Starts gameplay for the chosen unlocked level.
   * @param {number} [levelId=1]
   */
  function startLevel(levelId) {
    const targetLevel = typeof levelId === "number" ? levelId : state.currentLevel;
    if (!isLevelUnlocked(targetLevel)) {
      return;
    }

    state.currentLevel = targetLevel;
    state.statusMessage = "Chamber Active";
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
    state.statusMessage = "Chamber Active";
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
    state.statusMessage = "Level " + meta.id + " Reset";
    initLevelOptics(state.currentLevel);
    setScreen(SCREENS.PLAYING, true);
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    if (NS.Audio && typeof NS.Audio.setEnabled === "function") {
      NS.Audio.setEnabled(state.soundEnabled);
    }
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
    renderSnapshot.reflectors = state.reflectors;
    renderSnapshot.receivers = state.receivers;
    renderSnapshot.shards = state.shards;
    renderSnapshot.beamSegments = state.beamSegments;
    renderSnapshot.stabilityProgress =
      state.stabilityTimer > 0 ? Math.min(1, state.stabilityTimer / STABILITY_DURATION) : 0;
    renderSnapshot.pendingObstructionTimer = state.pendingObstructionTimer;
    renderSnapshot.debugMode = state.debugMode;
    return renderSnapshot;
  }

  function getState() {
    const catalog = getCatalog();
    const meta = getLevelMeta(state.currentLevel);
    return {
      screen: state.screen,
      currentLevel: state.currentLevel,
      currentLevelTitle: meta ? meta.title : "",
      currentLevelDifficulty: meta ? meta.difficulty : "",
      highestUnlockedLevel: state.highestUnlockedLevel,
      completedLevels: Object.assign({}, state.completedLevels),
      soundEnabled: state.soundEnabled,
      moveBudget: state.moveBudget,
      movesRemaining: state.movesRemaining,
      movesUsed: state.movesUsed,
      refundsEarned: state.refundsEarned,
      refundNotice: state.refundNotice,
      guidanceText: state.guidanceText,
      receiversStatus: state.receiversStatus,
      allReceiversActivated: state.allReceiversActivated,
      statusMessage: state.statusMessage,
      reflectors: state.reflectors.map(function (ref) {
        return Object.assign({}, ref);
      }),
      receivers: state.receivers.map(function (rec) {
        return Object.assign({}, rec);
      }),
      shards: state.shards.map(function (s) {
        return Object.assign({}, s);
      }),
      selectedReflectorId: state.selectedReflectorId,
      debugMode: state.debugMode,
      levels: catalog.map(function (lvl) {
        return {
          id: lvl.id,
          title: lvl.title,
          difficulty: lvl.difficulty,
          description: lvl.description || "",
          implemented: Boolean(lvl.implemented),
          unlocked: isLevelUnlocked(lvl.id),
          completed: Boolean(state.completedLevels[lvl.id])
        };
      })
    };
  }

  function init() {
    loadSoundPreference();
    if (NS.Audio && typeof NS.Audio.setEnabled === "function") {
      NS.Audio.setEnabled(state.soundEnabled);
    }
    loadProgression();
    if (NS.UI && typeof NS.UI.init === "function") {
      NS.UI.init();
    }
    if (NS.Controls && typeof NS.Controls.init === "function") {
      NS.Controls.init();
    }
    // Start on Main Menu automatically
    state.screen = SCREENS.MAIN_MENU;
    state.statusMessage = "Main Menu";
    syncView(false);

    // Start the single Canvas animation loop with zero-allocation render snapshot + shard tick
    if (NS.Renderer && typeof NS.Renderer.start === "function") {
      NS.Renderer.start(getRenderState, update);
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
    continueGame: continueGame,
    startLevel: startLevel,
    pauseGame: pauseGame,
    resumeGame: resumeGame,
    togglePause: togglePause,
    restartLevel: restartLevel,
    toggleSound: toggleSound,
    handleVictoryNext: handleVictoryNext,
    selectReflector: selectReflector,
    cycleReflector: cycleReflector,
    rotateSelectedReflector: rotateSelectedReflector,
    update: update,
    isLevelUnlocked: isLevelUnlocked,
    unlockLevel: unlockLevel
  };
})(window);
