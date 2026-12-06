/*
 * main.js
 * Application entry point and HTML5 Canvas initialization.
 * Phase 3-5: Initializes the 960x540 Canvas, 2D context, 16:9 resizing,
 * renders the temporary verification screen, and boots Game/UI navigation.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

  let canvasRef = null;
  let ctxRef = null;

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

    const horizontalPadding = global.innerWidth <= 600 ? 24 : 44;
    const maxWidth = Math.min(global.innerWidth - horizontalPadding, LOGICAL_WIDTH);
    const maxHeight = Math.max(180, global.innerHeight * 0.65);

    let displayWidth = Math.max(240, maxWidth);
    let displayHeight = displayWidth / ASPECT_RATIO;

    if (displayHeight > maxHeight) {
      displayHeight = maxHeight;
      displayWidth = displayHeight * ASPECT_RATIO;
    }

    targetCanvas.style.width = Math.round(displayWidth) + "px";
    targetCanvas.style.height = Math.round(displayHeight) + "px";
  }

  /**
   * Draws a temporary crystalline geode test background so we can verify
   * that the Canvas and 2D rendering context work properly.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{heading?: string, subheading?: string}} [options]
   */
  function renderTemporaryBackground(ctx, options) {
    const heading = (options && options.heading) || "G1263 – Geode Catoptric";
    const subheading =
      (options && options.subheading) ||
      "HTML5 Canvas Initialized (960 × 540 | 16:9 Aspect Ratio)";

    // Deep indigo-to-violet gradient backdrop
    const bgGradient = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    bgGradient.addColorStop(0, "#120c24");
    bgGradient.addColorStop(0.5, "#1d143d");
    bgGradient.addColorStop(1, "#0d1b38");

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle reference grid to verify 960x540 logical coordinate scaling
    ctx.strokeStyle = "rgba(120, 220, 255, 0.08)";
    ctx.lineWidth = 1;
    const gridSize = 40;

    for (let x = gridSize; x < LOGICAL_WIDTH; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
      ctx.stroke();
    }

    for (let y = gridSize; y < LOGICAL_HEIGHT; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
      ctx.stroke();
    }

    // Inner frame border
    ctx.strokeStyle = "#22D3EE";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, LOGICAL_WIDTH - 24, LOGICAL_HEIGHT - 24);

    // Verification text
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(heading, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 20);

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "16px sans-serif";
    ctx.fillText(subheading, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 18);
  }

  /**
   * Re-renders the temporary verification Canvas screen with optional level text.
   * @param {{heading?: string, subheading?: string}} [options]
   */
  function renderTemporaryScreen(options) {
    if (!ctxRef) {
      return;
    }
    renderTemporaryBackground(ctxRef, options);
  }

  /**
   * Initializes the Canvas element and boots the Phase 5 Game/UI navigation system.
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
    ctxRef = ctx;

    // Ensure logical buffer matches 960x540
    canvas.width = LOGICAL_WIDTH;
    canvas.height = LOGICAL_HEIGHT;
    canvas.style.display = "block";

    resizeCanvas(canvas);
    renderTemporaryBackground(ctx);

    global.addEventListener("resize", function () {
      resizeCanvas(canvas);
    });

    if (NS.Game && typeof NS.Game.init === "function") {
      NS.Game.init();
    }
  }

  NS.App = {
    LOGICAL_WIDTH: LOGICAL_WIDTH,
    LOGICAL_HEIGHT: LOGICAL_HEIGHT,
    resizeCanvas: resizeCanvas,
    renderTemporaryScreen: renderTemporaryScreen
  };

  document.addEventListener("DOMContentLoaded", initApp);
})(window);
