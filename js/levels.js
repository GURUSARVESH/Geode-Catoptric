/*
 * levels.js
 * Data-driven level configurations for G1263 – Geode Catoptric.
 * Phase 13: Complete five-level campaign (Levels 1-5) with verified solutions.
 *
 * Multi-Receiver Optical Rule:
 * Receivers with `absorbsBeam: false` act as translucent quartz pass-through nodes,
 * energizing on contact while allowing the beam to continue downstream to later nodes.
 * Terminal receivers (`absorbsBeam: true`) absorb the beam on impact.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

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
          y: 185,
          initialX: 520,
          initialY: 185,
          radius: 18,
          pattern: "vertical",
          amplitudeX: 0,
          amplitudeY: 75,
          speed: 1.5,
          phase: 1.2,
          active: true
        }
      ],
      solution: [
        { reflectorId: "ref-1", steps: 3, targetAngle: 135 },
        { reflectorId: "ref-2", steps: 3, targetAngle: 315 },
        { reflectorId: "ref-3", steps: -3, targetAngle: 45 }
      ]
    },
    {
      id: 3,
      title: "Multiple Receivers",
      difficulty: "Medium",
      description: "Energize a pass-through node and terminal receiver simultaneously.",
      guidance:
        "RX1 is a translucent pass-through receiver: sunlight energizes RX1 and continues downstream toward R2, R3, and RX2.",
      seed: 3586,
      moveBudget: 12,
      sunlightSource: {
        id: "sun-3",
        x: 110,
        y: 140,
        angleDeg: 0,
        intensity: 1.0,
        enabled: true
      },
      reflectors: [
        {
          id: "ref-1",
          label: "R1",
          x: 340,
          y: 140,
          width: 84,
          initialAngle: 25,
          minAngle: 15,
          maxAngle: 75,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-2",
          label: "R2",
          x: 340,
          y: 415,
          width: 84,
          initialAngle: 245,
          minAngle: 195,
          maxAngle: 260,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-3",
          label: "R3",
          x: 660,
          y: 415,
          width: 84,
          initialAngle: 150,
          minAngle: 110,
          maxAngle: 170,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        }
      ],
      receivers: [
        {
          id: "rec-1",
          label: "RX1",
          x: 340,
          y: 275,
          radius: 21,
          requiredIntensity: 0.4,
          exactTolerance: 4.5,
          absorbsBeam: false
        },
        {
          id: "rec-2",
          label: "RX2",
          x: 660,
          y: 160,
          radius: 21,
          requiredIntensity: 0.4,
          exactTolerance: 4.5,
          absorbsBeam: true
        }
      ],
      shards: [],
      solution: [
        { reflectorId: "ref-1", steps: 4, targetAngle: 45 },
        { reflectorId: "ref-2", steps: -4, targetAngle: 225 },
        { reflectorId: "ref-3", steps: -3, targetAngle: 135 }
      ]
    },
    {
      id: 4,
      title: "Crystal Maze",
      difficulty: "Hard",
      description: "Navigate a fixed prism relay and twin moving shards across four nodes.",
      guidance:
        "R2 is locked in place as a fixed relay mirror. Plan your rotations around R2 and watch the twin resonant shards patrolling the inner lanes.",
      seed: 4697,
      moveBudget: 12,
      sunlightSource: {
        id: "sun-4",
        x: 100,
        y: 95,
        angleDeg: 0,
        intensity: 1.0,
        enabled: true
      },
      reflectors: [
        {
          id: "ref-1",
          label: "R1",
          x: 300,
          y: 95,
          width: 84,
          initialAngle: 25,
          minAngle: 15,
          maxAngle: 75,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-2",
          label: "R2",
          x: 300,
          y: 290,
          width: 84,
          initialAngle: 225,
          minAngle: 225,
          maxAngle: 225,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: true
        },
        {
          id: "ref-3",
          label: "R3",
          x: 620,
          y: 290,
          width: 84,
          initialAngle: 115,
          minAngle: 95,
          maxAngle: 165,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-4",
          label: "R4",
          x: 620,
          y: 105,
          width: 84,
          initialAngle: 300,
          minAngle: 280,
          maxAngle: 350,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        }
      ],
      receivers: [
        {
          id: "rec-1",
          label: "RX1",
          x: 620,
          y: 195,
          radius: 20,
          requiredIntensity: 0.4,
          exactTolerance: 4.0,
          absorbsBeam: false
        },
        {
          id: "rec-2",
          label: "RX2",
          x: 830,
          y: 105,
          radius: 20,
          requiredIntensity: 0.4,
          exactTolerance: 4.0,
          absorbsBeam: true
        }
      ],
      shards: [
        {
          id: "shard-1",
          label: "S1",
          x: 375,
          y: 195,
          initialX: 300,
          initialY: 195,
          radius: 16,
          pattern: "horizontal",
          amplitudeX: 85,
          amplitudeY: 0,
          speed: 1.35,
          phase: 1.1,
          active: true
        },
        {
          id: "shard-2",
          label: "S2",
          x: 495,
          y: 345,
          initialX: 460,
          initialY: 290,
          radius: 16,
          pattern: "diagonal",
          amplitudeX: 50,
          amplitudeY: 65,
          speed: 1.45,
          phase: 1.8,
          active: true
        }
      ],
      solution: [
        { reflectorId: "ref-1", steps: 4, targetAngle: 45 },
        { reflectorId: "ref-3", steps: 4, targetAngle: 135 },
        { reflectorId: "ref-4", steps: 3, targetAngle: 315 }
      ]
    },
    {
      id: 5,
      title: "Geode Master",
      difficulty: "Expert",
      description: "Align four reflectors to power three receivers past orbiting shards.",
      guidance:
        "Final Challenge: Energize RX1, RX2, and RX3 together while avoiding circular and sweeping resonant shards under a strict move budget.",
      seed: 5808,
      moveBudget: 18,
      sunlightSource: {
        id: "sun-5",
        x: 95,
        y: 425,
        angleDeg: 0,
        intensity: 1.0,
        enabled: true
      },
      reflectors: [
        {
          id: "ref-1",
          label: "R1",
          x: 270,
          y: 425,
          width: 84,
          initialAngle: 160,
          minAngle: 105,
          maxAngle: 175,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-2",
          label: "R2",
          x: 270,
          y: 115,
          width: 84,
          initialAngle: 295,
          minAngle: 280,
          maxAngle: 350,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-3",
          label: "R3",
          x: 660,
          y: 115,
          width: 84,
          initialAngle: 65,
          minAngle: 20,
          maxAngle: 85,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        },
        {
          id: "ref-4",
          label: "R4",
          x: 660,
          y: 320,
          width: 84,
          initialAngle: 205,
          minAngle: 185,
          maxAngle: 255,
          tiltIncrement: 5,
          reflectivity: 0.95,
          locked: false
        }
      ],
      receivers: [
        {
          id: "rec-1",
          label: "RX1",
          x: 270,
          y: 270,
          radius: 20,
          requiredIntensity: 0.4,
          exactTolerance: 4.0,
          absorbsBeam: false
        },
        {
          id: "rec-2",
          label: "RX2",
          x: 465,
          y: 115,
          radius: 20,
          requiredIntensity: 0.4,
          exactTolerance: 4.0,
          absorbsBeam: false
        },
        {
          id: "rec-3",
          label: "RX3",
          x: 835,
          y: 320,
          radius: 20,
          requiredIntensity: 0.4,
          exactTolerance: 4.0,
          absorbsBeam: true
        }
      ],
      shards: [
        {
          id: "shard-1",
          label: "S1",
          x: 560,
          y: 215,
          initialX: 560,
          initialY: 165,
          radius: 16,
          pattern: "circular",
          amplitudeX: 38,
          amplitudeY: 56,
          speed: 1.4,
          phase: 1.4,
          active: true
        },
        {
          id: "shard-2",
          label: "S2",
          x: 720,
          y: 225,
          initialX: 660,
          initialY: 225,
          radius: 16,
          pattern: "horizontal",
          amplitudeX: 75,
          amplitudeY: 0,
          speed: 1.5,
          phase: 1.9,
          active: true
        }
      ],
      solution: [
        { reflectorId: "ref-1", steps: -5, targetAngle: 135 },
        { reflectorId: "ref-2", steps: 4, targetAngle: 315 },
        { reflectorId: "ref-3", steps: -4, targetAngle: 45 },
        { reflectorId: "ref-4", steps: 4, targetAngle: 225 }
      ]
    }
  ]);

  /**
   * Returns lightweight catalog metadata for Level Select and HUD.
   * @returns {Array<object>}
   */
  function getCatalog() {
    return LEVELS.map(function (lvl) {
      return {
        id: lvl.id,
        title: lvl.title,
        difficulty: lvl.difficulty,
        description: lvl.description,
        implemented: true
      };
    });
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
