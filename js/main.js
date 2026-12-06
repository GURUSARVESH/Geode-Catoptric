/*
 * main.js
 * Application entry point and HTML5 Canvas initialization.
 * Phase 3-6: Initializes the 960x540 Canvas, 2D context, 16:9 resizing,
 * attaches the layered Renderer, and boots Game/UI navigation.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

  let canvasRef = null;

  /**
   * Resizes the Canvas display size while preserving the 16:9 aspect ratio
   * and keeping the internal logical resolution fixed at 960x540.
   * @param {HTMLCanvasElement} [canvas]
   */
  function resizeCanvas(canvas) {
    const targetCanvas = canvas || canvasRef;
    if (!targetCanvas) {
      return;
    }

    const viewportWidth = document.documentElement.clientWidth || global.innerWidth;
    const viewportHeight = document.documentElement.clientHeight || global.innerHeight;
    const horizontalPadding = viewportWidth <= 600 ? 28 : 48;
    const maxWidth = Math.min(viewportWidth - horizontalPadding, LOGICAL_WIDTH);
    const reservedChrome = viewportWidth <= 900 ? 250 : 215;
    const maxHeight = Math.max(160, Math.min(viewportHeight - reservedChrome, viewportHeight * 0.66));

    let displayWidth = Math.max(220, maxWidth);
    let displayHeight = displayWidth / ASPECT_RATIO;

    if (displayHeight > maxHeight) {
      displayHeight = maxHeight;
      displayWidth = displayHeight * ASPECT_RATIO;
    }

    targetCanvas.style.width = Math.round(displayWidth) + "px";
    targetCanvas.style.height = "auto";
  }

  /**
   * Initializes the Canvas element, attaches the Renderer, and boots Game/UI state.
   */
  function initApp() {
    const canvas = document.getElementById("game-canvas");
    const statusElement = document.getElementById("hud-status");

    if (!canvas) {
      console.error("Initialization error: #game-canvas element not found.");
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error("Initialization error: 2D rendering context unavailable.");
      if (statusElement) {
        statusElement.textContent = "Canvas Error";
      }
      return;
    }

    canvasRef = canvas;

    // Ensure logical buffer matches 960x540
    canvas.width = LOGICAL_WIDTH;
    canvas.height = LOGICAL_HEIGHT;
    canvas.style.display = "block";

    resizeCanvas(canvas);

    global.addEventListener("resize", function () {
      resizeCanvas(canvas);
    });

    if (NS.Renderer && typeof NS.Renderer.init === "function") {
      NS.Renderer.init(canvas, ctx, 1263 + 101);
    }

    if (NS.Game && typeof NS.Game.init === "function") {
      NS.Game.init();
    }
  }

  NS.App = {
    LOGICAL_WIDTH: LOGICAL_WIDTH,
    LOGICAL_HEIGHT: LOGICAL_HEIGHT,
    resizeCanvas: resizeCanvas
  };

  document.addEventListener("DOMContentLoaded", initApp);
})(window);
