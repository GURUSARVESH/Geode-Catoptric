/*
 * main.js
 * Application entry point and HTML5 Canvas initialization.
 * Phase 3: Initializes the 960x540 Canvas, 2D context, 16:9 resizing,
 * and renders a temporary background to verify Canvas functionality.
 */

(function () {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

  /**
   * Resizes the Canvas display size while preserving the 16:9 aspect ratio
   * and keeping the internal logical resolution fixed at 960x540.
   * @param {HTMLCanvasElement} canvas
   */
  function resizeCanvas(canvas) {
    const horizontalPadding = window.innerWidth <= 600 ? 24 : 44;
    const maxWidth = Math.min(window.innerWidth - horizontalPadding, LOGICAL_WIDTH);
    const maxHeight = Math.max(180, window.innerHeight * 0.65);

    let displayWidth = Math.max(240, maxWidth);
    let displayHeight = displayWidth / ASPECT_RATIO;

    if (displayHeight > maxHeight) {
      displayHeight = maxHeight;
      displayWidth = displayHeight * ASPECT_RATIO;
    }

    canvas.style.width = Math.round(displayWidth) + "px";
    canvas.style.height = Math.round(displayHeight) + "px";
  }

  /**
   * Draws a temporary crystalline geode test background so we can verify
   * that the Canvas and 2D rendering context work properly.
   * @param {CanvasRenderingContext2D} ctx
   */
  function renderTemporaryBackground(ctx) {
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
    ctx.strokeStyle = "#6ec6ff";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, LOGICAL_WIDTH - 24, LOGICAL_HEIGHT - 24);

    // Verification text
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#ffd97d";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("G1263 – Geode Catoptric", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 20);

    ctx.fillStyle = "#cce8ff";
    ctx.font = "16px sans-serif";
    ctx.fillText(
      "HTML5 Canvas Initialized (960 × 540 | 16:9 Aspect Ratio)",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2 + 18
    );
  }

  /**
   * Initializes the Canvas element and updates placeholder status text.
   */
  function initCanvasFoundation() {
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

    // Ensure logical buffer matches 960x540
    canvas.width = LOGICAL_WIDTH;
    canvas.height = LOGICAL_HEIGHT;
    canvas.style.display = "block";

    resizeCanvas(canvas);
    renderTemporaryBackground(ctx);

    window.addEventListener("resize", function () {
      resizeCanvas(canvas);
    });

    if (statusElement) {
      statusElement.textContent = "Canvas Ready (Phase 3)";
    }
  }

  document.addEventListener("DOMContentLoaded", initCanvasFoundation);
})();
