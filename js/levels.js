/*
 * levels.js
 * Level configurations for G1263 – Geode Catoptric.
 * Phase 11: Stores the temporary solvable development chamber integrated with Level 1.
 * Final five-level campaign configurations will be implemented in Phases 12-13.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  /**
   * Temporary solvable development chamber (Level 1 prototype).
   * Solution sequence from initial state (Move Budget: 7):
   *   1. R1 (selected initially at 65 deg, limits [35, 90]):
   *      Tilt CCW (-5 deg) x 4 -> 45 deg (4 moves). Beam bounces straight down to R2.
   *   2. Cycle to R2 (initial 210 deg, limits [180, 270]):
   *      Tilt CW (+5 deg) x 3 -> 225 deg (3 moves). Beam bounces straight right to RX1.
   *   Total: 7 moves used (reaches 0 on final move); RX1 exact match awards +1 refund -> 1 remaining & Victory.
   */
  const TEMP_DEV_CHAMBER = Object.freeze({
    id: 1,
    title: "First Reflection",
    difficulty: "Easy",
    seed: 1364,
    moveBudget: 7,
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
    ]
  });

  /**
   * Returns a fresh clone of the requested chamber configuration.
   * Currently returns the temporary Level 1 development chamber.
   * @param {number} levelId
   * @returns {object|null}
   */
  function getChamberConfig(levelId) {
    if (levelId !== 1) {
      return null;
    }

    return {
      id: TEMP_DEV_CHAMBER.id,
      title: TEMP_DEV_CHAMBER.title,
      difficulty: TEMP_DEV_CHAMBER.difficulty,
      seed: TEMP_DEV_CHAMBER.seed,
      moveBudget: TEMP_DEV_CHAMBER.moveBudget,
      sunlightSource: Object.assign({}, TEMP_DEV_CHAMBER.sunlightSource),
      reflectors: TEMP_DEV_CHAMBER.reflectors.map(function (ref) {
        return Object.assign({}, ref);
      }),
      receivers: TEMP_DEV_CHAMBER.receivers.map(function (rec) {
        return Object.assign({}, rec);
      })
    };
  }

  NS.Levels = {
    getChamberConfig: getChamberConfig
  };
})(window);
