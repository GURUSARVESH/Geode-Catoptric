/*
 * levels.js
 * Data-driven level configurations for G1263 – Geode Catoptric.
 * Phase 12: Extensible level schema with finalized Level 1 & Level 2 configurations.
 * Levels 3-5 will be added in Phase 13.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  /**
   * Complete level definitions.
   * Each entry contains metadata, move budget, sunlight source, reflectors,
   * solar receivers, resonant shard configurations, seed, guidance, and
   * verified solution steps (kept internal, never displayed in normal UI).
   */
  const LEVELS = Object.freeze([
    {
      id: 1,
      title: "First Reflection",
      difficulty: "Easy",
      description: "Tilt two quartz reflectors to guide sunlight into the solar receiver.",
      guidance:
        "Select R1 or R2 (Click or press C), tilt with Arrow Keys / A & D or buttons, and focus the beam cleanly onto RX1 for a +1 move refund.",
      seed: 1364,
      moveBudget: 8,
      sunlightSource: {
        id: "sun-1",
        x: 100,
        y: 120,
        angleDeg: 0,
        intensity: 1.0,
        enabled: true
      },
      reflectors: [
        {
          id: "ref-1",
          label: "R1",
          x: 420,
          y: 120,
          width: 88,
          initialAngle: 65,
          minAngle: 35,
          maxAngle: 90,
          tiltIncrement: 5,
          reflectivity: 0.96,
          locked: false
        },
        {
          id: "ref-2",
          label: "R2",
          x: 420,
          y: 420,
          width: 88,
          initialAngle: 210,
          minAngle: 180,
          maxAngle: 270,
          tiltIncrement: 5,
          reflectivity: 0.96,
          locked: false
        }
      ],
      receivers: [
        {
          id: "rec-1",
          label: "RX1",
          x: 760,
          y: 420,
          radius: 22,
          requiredIntensity: 0.4,
          exactTolerance: 4.5,
          absorbsBeam: true
        }
      ],
      shards: [],
      solution: [
        { reflectorId: "ref-1", steps: -4, targetAngle: 45 },
        { reflectorId: "ref-2", steps: 3, targetAngle: 225 }
      ]
    },
    {
      id: 2,
      title: "Resonant Crystals",
      difficulty: "Medium",
      description: "Route sunlight across three mirrors past a patrolling resonant shard.",
      guidance:
        "Warning: A moving resonant crystal shard patrols the upper corridor and blocks light on contact. Align all three reflectors within the move budget.",
      seed: 2475,
      moveBudget: 10,
      sunlightSource: {
        id: "sun-2",
        x: 110,
        y: 390,
        angleDeg: 0,
        intensity: 1.0,
        enabled: true
      },
      reflectors: [
        {
          id: "ref-1",
          label: "R1",
          x: 320,
          y: 390,
          width: 86,
          initialAngle: 120,
          minAngle: 95,
          maxAngle: 165,
          tiltIncrement: 5,
          reflectivity: 0.96,
          locked: false
        },
        {
          id: "ref-2",
          label: "R2",
          x: 320,
          y: 125,
          width: 86,
          initialAngle: 300,
          minAngle: 270,
          maxAngle: 345,
          tiltIncrement: 5,
          reflectivity: 0.96,
          locked: false
        },
        {
          id: "ref-3",
          label: "R3",
          x: 720,
          y: 125,
          width: 86,
          initialAngle: 60,
          minAngle: 25,
          maxAngle: 85,
          tiltIncrement: 5,
          reflectivity: 0.96,
          locked: false
        }
      ],
      receivers: [
        {
          id: "rec-1",
          label: "RX1",
          x: 720,
          y: 390,
          radius: 22,
          requiredIntensity: 0.4,
          exactTolerance: 4.5,
          absorbsBeam: true
        }
      ],
      shards: [
        {
          id: "shard-1",
          label: "S1",
          x: 520,
          y: 180,
          initialX: 520,
          initialY: 180,
          radius: 18,
          pattern: "vertical",
          amplitudeX: 0,
          amplitudeY: 75,
          speed: 1.5,
          phase: 0,
          active: true
        }
      ],
      solution: [
        { reflectorId: "ref-1", steps: 3, targetAngle: 135 },
        { reflectorId: "ref-2", steps: 3, targetAngle: 315 },
        { reflectorId: "ref-3", steps: -3, targetAngle: 45 }
      ]
    }
  ]);

  const PLACEHOLDER_META = Object.freeze([
    {
      id: 3,
      title: "Multiple Receivers",
      difficulty: "Medium",
      description: "Energize multiple solar receivers simultaneously along a chained path.",
      implemented: false
    },
    {
      id: 4,
      title: "Crystal Maze",
      difficulty: "Hard",
      description: "Navigate an intricate array of locked and adjustable reflectors.",
      implemented: false
    },
    {
      id: 5,
      title: "Geode Master",
      difficulty: "Expert",
      description: "Master multi-receiver optics and moving crystal hazards under a strict budget.",
      implemented: false
    }
  ]);

  /**
   * Returns lightweight catalog metadata for Level Select and HUD.
   * @returns {Array<object>}
   */
  function getCatalog() {
    const items = LEVELS.map(function (lvl) {
      return {
        id: lvl.id,
        title: lvl.title,
        difficulty: lvl.difficulty,
        description: lvl.description,
        implemented: true
      };
    });

    PLACEHOLDER_META.forEach(function (meta) {
      items.push(Object.assign({}, meta));
    });

    return items;
  }

  /**
   * Checks whether a level configuration is implemented and playable.
   * @param {number} levelId
   * @returns {boolean}
   */
  function isLevelImplemented(levelId) {
    return LEVELS.some(function (lvl) {
      return lvl.id === levelId;
    });
  }

  /**
   * Returns a deep-cloned runtime configuration for the requested level ID
   * so runtime state never mutates original level definitions.
   * @param {number} levelId
   * @returns {object|null}
   */
  function getChamberConfig(levelId) {
    const def = LEVELS.find(function (lvl) {
      return lvl.id === levelId;
    });
    if (!def) {
      return null;
    }

    return {
      id: def.id,
      title: def.title,
      difficulty: def.difficulty,
      description: def.description,
      guidance: def.guidance,
      seed: def.seed,
      moveBudget: def.moveBudget,
      sunlightSource: Object.assign({}, def.sunlightSource),
      reflectors: def.reflectors.map(function (ref) {
        return Object.assign({}, ref);
      }),
      receivers: def.receivers.map(function (rec) {
        return Object.assign({}, rec);
      }),
      shards: (def.shards || []).map(function (shard) {
        return Object.assign({}, shard);
      })
    };
  }

  /**
   * Returns the total count of implemented playable levels.
   * @returns {number}
   */
  function getTotalCount() {
    return LEVELS.length;
  }

  /**
   * Returns verified solution metadata solely for internal automated test suites.
   * Never surfaced in normal gameplay UI.
   * @param {number} levelId
   * @returns {Array<object>|null}
   */
  function getSolutionForTest(levelId) {
    const def = LEVELS.find(function (lvl) {
      return lvl.id === levelId;
    });
    return def && Array.isArray(def.solution)
      ? def.solution.map(function (step) {
          return Object.assign({}, step);
        })
      : null;
  }

  NS.Levels = {
    getCatalog: getCatalog,
    isLevelImplemented: isLevelImplemented,
    getChamberConfig: getChamberConfig,
    getTotalCount: getTotalCount,
    getSolutionForTest: getSolutionForTest
  };
})(window);
