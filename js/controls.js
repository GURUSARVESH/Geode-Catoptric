/*
 * controls.js
 * Mouse, touch, and keyboard input controller for reflector selection & tilting.
 * Phase 8: Accurate logical Canvas coordinate mapping, hit testing, discrete tilt steps,
 * repeat-key prevention, and accessible keyboard navigation.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const HIT_TOLERANCE_PX = 34;

  let isBound = false;
  let canvasEl = null;

  /**
   * Converts viewport client coordinates (mouse/touch) into 960x540 logical Canvas coordinates.
   * @param {HTMLCanvasElement} canvas
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{x: number, y: number}|null}
   */
  function clientToLogical(canvas, clientX, clientY) {
    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return null;
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  /**
   * Computes shortest distance from point P to line segment AB.
   * @param {{x: number, y: number}} p
   * @param {{x: number, y: number}} a
   * @param {{x: number, y: number}} b
   * @returns {number}
   */
  function distancePointToSegment(p, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq <= 1e-8) {
      return Math.hypot(p.x - a.x, p.y - a.y);
    }

    const apx = p.x - a.x;
    const apy = p.y - a.y;
    const t = Math.min(Math.max((apx * abx + apy * aby) / lenSq, 0), 1);
    const closestX = a.x + abx * t;
    const closestY = a.y + aby * t;
    return Math.hypot(p.x - closestX, p.y - closestY);
  }

  /**
   * Finds the closest reflector within touch/click hit tolerance of logical point (x, y).
   * @param {number} x
   * @param {number} y
   * @param {Array<object>} reflectors
   * @returns {object|null}
   */
  function findReflectorAtPoint(x, y, reflectors) {
    if (!reflectors || reflectors.length === 0) {
      return null;
    }

    const pt = { x: x, y: y };
    let closestRef = null;
    let bestDist = HIT_TOLERANCE_PX;

    for (let i = 0; i < reflectors.length; i += 1) {
      const ref = reflectors[i];
      const rad = (ref.angle * Math.PI) / 180;
      const halfW = (ref.width || 88) * 0.5;
      const dx = Math.cos(rad) * halfW;
      const dy = Math.sin(rad) * halfW;

      const segA = { x: ref.x - dx, y: ref.y - dy };
      const segB = { x: ref.x + dx, y: ref.y + dy };

      const segDist = distancePointToSegment(pt, segA, segB);
      const pivotDist = Math.hypot(x - ref.x, y - ref.y);
      const dist = Math.min(segDist, pivotDist);

      if (dist <= bestDist) {
        bestDist = dist;
        closestRef = ref;
      }
    }

    return closestRef;
  }

  /**
   * Handles mouse or touch selection on the Canvas.
   * @param {PointerEvent|MouseEvent} event
   */
  function handleCanvasPointer(event) {
    const Game = NS.Game;
    const SCREENS = NS.SCREENS;
    if (!Game || !SCREENS) {
      return;
    }

    const state = Game.getState();
    if (state.screen !== SCREENS.PLAYING) {
      return;
    }

    const logical = clientToLogical(canvasEl, event.clientX, event.clientY);
    if (!logical) {
      return;
    }

    const hit = findReflectorAtPoint(logical.x, logical.y, state.reflectors);
    Game.selectReflector(hit ? hit.id : null);
  }

  /**
   * Handles keyboard tilt, cycling, and quick-restart shortcuts during active gameplay.
   * @param {KeyboardEvent} event
   */
  function handleKeyDown(event) {
    const Game = NS.Game;
    const SCREENS = NS.SCREENS;
    if (!Game || !SCREENS) {
      return;
    }

    const state = Game.getState();
    if (state.screen !== SCREENS.PLAYING) {
      return;
    }

    // Prevent accidental continuous tilting while holding a key down
    if (event.repeat) {
      return;
    }

    const key = event.key;

    if (key === "ArrowLeft" || key === "a" || key === "A") {
      event.preventDefault();
      Game.rotateSelectedReflector(-1);
    } else if (key === "ArrowRight" || key === "d" || key === "D") {
      event.preventDefault();
      Game.rotateSelectedReflector(1);
    } else if (key === "c" || key === "C") {
      event.preventDefault();
      Game.cycleReflector();
    } else if (key === "Tab" && document.activeElement === canvasEl) {
      // Allow Tab to cycle reflectors only when the Canvas itself has focus
      event.preventDefault();
      Game.cycleReflector();
    } else if (key === "r" || key === "R") {
      event.preventDefault();
      Game.restartLevel();
    }
  }

  /**
   * Attaches pointer, button, and keyboard listeners once.
   */
  function init() {
    if (isBound) {
      return;
    }

    canvasEl = document.getElementById("game-canvas");
    const btnCcw = document.getElementById("btn-tilt-ccw");
    const btnCw = document.getElementById("btn-tilt-cw");
    const btnCycle = document.getElementById("btn-cycle-reflector");

    if (canvasEl) {
      if ("PointerEvent" in global) {
        canvasEl.addEventListener("pointerdown", handleCanvasPointer);
      } else {
        canvasEl.addEventListener("click", handleCanvasPointer);
      }
    }

    if (btnCcw) {
      btnCcw.addEventListener("click", function () {
        if (NS.Game && typeof NS.Game.rotateSelectedReflector === "function") {
          NS.Game.rotateSelectedReflector(-1);
        }
      });
    }

    if (btnCw) {
      btnCw.addEventListener("click", function () {
        if (NS.Game && typeof NS.Game.rotateSelectedReflector === "function") {
          NS.Game.rotateSelectedReflector(1);
        }
      });
    }

    if (btnCycle) {
      btnCycle.addEventListener("click", function () {
        if (NS.Game && typeof NS.Game.cycleReflector === "function") {
          NS.Game.cycleReflector();
        }
      });
    }

    document.addEventListener("keydown", handleKeyDown);
    isBound = true;
  }

  NS.Controls = {
    init: init,
    clientToLogical: clientToLogical,
    findReflectorAtPoint: findReflectorAtPoint
  };
})(window);
