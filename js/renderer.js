/*
 * renderer.js
 * Modular HTML5 2D Canvas rendering engine for G1263 – Geode Catoptric.
 * Phase 6: Layered crystalline geode cavern, offscreen background caching,
 * delta-time particle/ambient animations, pause support, and reduced-motion compliance.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  let mainCanvas = null;
  let mainCtx = null;
  let staticBgCanvas = null;
  let staticFgCanvas = null;
  let environment = null;

  let stateProvider = null;
  let rafId = null;
  let lastTimestamp = 0;
  let animTime = 0;
  let reducedMotion = false;
  let motionQuery = null;

  // Cached ambient light gradients (allocated once, reused every frame)
  let sunCreviceGradient = null;
  let sunShaftGradient = null;
  let cavernCoreGlow = null;

  /**
   * Traces a closed polygon path from an array of {x, y} points.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<{x: number, y: number}>} points
   */
  function tracePolygon(ctx, points) {
    if (!points || points.length === 0) {
      return;
    }
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
  }

  /* ========================================================================
     Layer 1: Deep Indigo & Amethyst Background Gradient
     ======================================================================== */
  function renderBackgroundGradient(ctx, width, height) {
    const baseGrad = ctx.createLinearGradient(0, 0, width, height);
    baseGrad.addColorStop(0, "#070916");
    baseGrad.addColorStop(0.45, "#110F2B");
    baseGrad.addColorStop(1, "#09132B");

    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle deep amethyst nebula bloom behind central cavern
    const depthGlow = ctx.createRadialGradient(
      width * 0.52,
      height * 0.48,
      30,
      width * 0.52,
      height * 0.48,
      width * 0.55
    );
    depthGlow.addColorStop(0, "rgba(124, 58, 237, 0.16)");
    depthGlow.addColorStop(0.55, "rgba(30, 27, 75, 0.12)");
    depthGlow.addColorStop(1, "rgba(8, 11, 24, 0)");

    ctx.fillStyle = depthGlow;
    ctx.fillRect(0, 0, width, height);
  }

  /* ========================================================================
     Layer 2: Distant Cavern Formations
     ======================================================================== */
  function renderDistantFormations(ctx, env) {
    if (!env || !env.distantSpikes) {
      return;
    }

    ctx.save();
    ctx.fillStyle = "rgba(17, 20, 48, 0.85)";
    ctx.strokeStyle = "rgba(124, 58, 237, 0.14)";
    ctx.lineWidth = 1;

    for (let i = 0; i < env.distantSpikes.length; i += 1) {
      tracePolygon(ctx, env.distantSpikes[i].points);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ========================================================================
     Layer 3: Layered Polygonal Geode Walls
     ======================================================================== */
  function renderGeodeWalls(ctx, env) {
    if (!env || !env.walls) {
      return;
    }

    const wallFill = ctx.createLinearGradient(0, 0, 0, env.height);
    wallFill.addColorStop(0, "#10142C");
    wallFill.addColorStop(0.5, "#0B0F23");
    wallFill.addColorStop(1, "#0D1229");

    ctx.save();
    ctx.fillStyle = wallFill;
    ctx.strokeStyle = "rgba(124, 58, 237, 0.28)";
    ctx.lineWidth = 1.5;

    const wallKeys = ["top", "bottom", "left", "right"];
    for (let i = 0; i < wallKeys.length; i += 1) {
      const poly = env.walls[wallKeys[i]];
      tracePolygon(ctx, poly);
      ctx.fill();
      ctx.stroke();
    }

    // Subtle inner geode mineral rim highlight along top and bottom ledges
    ctx.strokeStyle = "rgba(34, 211, 238, 0.14)";
    ctx.lineWidth = 1;
    tracePolygon(ctx, env.walls.top);
    ctx.stroke();
    tracePolygon(ctx, env.walls.bottom);
    ctx.stroke();

    ctx.restore();
  }

  /* ========================================================================
     Layer 4: Decorative Quartz & Amethyst Crystal Clusters
     ======================================================================== */
  function renderDecorativeCrystals(ctx, crystals, time, isReducedMotion) {
    if (!crystals) {
      return;
    }

    for (let i = 0; i < crystals.length; i += 1) {
      const crystal = crystals[i];
      const geom = crystal.facetGeometry;
      const pulse = isReducedMotion
        ? 0.5
        : 0.5 + 0.5 * Math.sin(time * 1.15 + crystal.pulsePhase);
      const edgeAlpha = 0.28 + crystal.glowIntensity * (0.25 + pulse * 0.25);

      ctx.save();
      ctx.translate(crystal.x, crystal.y);
      ctx.rotate(crystal.rotation);

      // Base crystal silhouette
      tracePolygon(ctx, geom.outer);
      ctx.fillStyle = crystal.shadowColor;
      ctx.fill();

      // Left lit quartz facet
      tracePolygon(ctx, geom.leftFacet);
      ctx.fillStyle = crystal.color;
      ctx.globalAlpha = 0.88;
      ctx.fill();

      // Right highlight refractive facet
      tracePolygon(ctx, geom.rightFacet);
      ctx.fillStyle = crystal.highlightColor;
      ctx.globalAlpha = 0.26 + pulse * 0.12;
      ctx.fill();

      // Subtle glowing outer crystal edge
      tracePolygon(ctx, geom.outer);
      ctx.globalAlpha = edgeAlpha;
      ctx.strokeStyle = crystal.edgeColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Crisp inner facet ridge line
      ctx.beginPath();
      ctx.moveTo(geom.ridgeLine[0].x, geom.ridgeLine[0].y);
      for (let r = 1; r < geom.ridgeLine.length; r += 1) {
        ctx.lineTo(geom.ridgeLine[r].x, geom.ridgeLine[r].y);
      }
      ctx.globalAlpha = 0.35 + pulse * 0.2;
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.restore();
    }
  }

  /* ========================================================================
     Layer 5: Ambient Lighting & Warm Golden Sunlight Atmosphere
     ======================================================================== */
  function ensureAmbientGradients(ctx, width, height) {
    if (!sunCreviceGradient) {
      sunCreviceGradient = ctx.createRadialGradient(90, 42, 8, 90, 42, 260);
      sunCreviceGradient.addColorStop(0, "rgba(251, 191, 36, 0.34)");
      sunCreviceGradient.addColorStop(0.35, "rgba(251, 191, 36, 0.12)");
      sunCreviceGradient.addColorStop(0.7, "rgba(124, 58, 237, 0.06)");
      sunCreviceGradient.addColorStop(1, "rgba(8, 11, 24, 0)");
    }

    if (!sunShaftGradient) {
      sunShaftGradient = ctx.createLinearGradient(55, 10, 390, 340);
      sunShaftGradient.addColorStop(0, "rgba(251, 191, 36, 0.16)");
      sunShaftGradient.addColorStop(0.45, "rgba(253, 230, 138, 0.05)");
      sunShaftGradient.addColorStop(1, "rgba(34, 211, 238, 0)");
    }

    if (!cavernCoreGlow) {
      cavernCoreGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        40,
        width * 0.5,
        height * 0.5,
        width * 0.48
      );
      cavernCoreGlow.addColorStop(0, "rgba(34, 211, 238, 0.055)");
      cavernCoreGlow.addColorStop(0.65, "rgba(124, 58, 237, 0.04)");
      cavernCoreGlow.addColorStop(1, "rgba(8, 11, 24, 0)");
    }
  }

  function renderAmbientLighting(ctx, width, height, time, isReducedMotion) {
    ensureAmbientGradients(ctx, width, height);

    const shimmer = isReducedMotion ? 1 : 0.9 + 0.1 * Math.sin(time * 0.9);

    ctx.save();

    // Subtle cool cyan/amethyst central cavern luminosity
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = cavernCoreGlow;
    ctx.fillRect(0, 0, width, height);

    // Warm golden atmospheric glow from upper-left sunlight opening
    ctx.globalAlpha = shimmer;
    ctx.fillStyle = sunCreviceGradient;
    ctx.fillRect(0, 0, 380, 320);

    // Soft volumetric diagonal atmospheric shaft (decorative only, not raycast)
    ctx.beginPath();
    ctx.moveTo(45, 0);
    ctx.lineTo(148, 0);
    ctx.lineTo(420, 355);
    ctx.lineTo(240, 355);
    ctx.closePath();
    ctx.fillStyle = sunShaftGradient;
    ctx.globalAlpha = 0.72 * shimmer;
    ctx.fill();

    ctx.restore();
  }

  /* ========================================================================
     Layer 6: Subtle Floating Luminous Particles
     ======================================================================== */
  function updateParticles(particles, dt, width, height) {
    if (!particles || dt <= 0) {
      return;
    }

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.phase += p.pulseSpeed * dt;
      p.x += (p.vx + Math.sin(p.phase * 0.7) * p.driftAmp) * dt;
      p.y += p.vy * dt;
      p.alpha = p.baseAlpha * (0.65 + 0.35 * Math.sin(p.phase));

      // Wrap gently inside cavern interior
      if (p.y < 32) {
        p.y = height - 36;
      }
      if (p.x < 34) {
        p.x = width - 36;
      } else if (p.x > width - 34) {
        p.x = 36;
      }
    }
  }

  function renderFloatingParticles(ctx, particles) {
    if (!particles) {
      return;
    }

    ctx.save();
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      // Soft outer halo for slightly larger dust motes
      if (p.radius > 1.8) {
        ctx.globalAlpha = p.alpha * 0.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ========================================================================
     Layer 7: Future Gameplay Object Layer Hook (Phases 7-10 & 14)
     ======================================================================== */
  function renderGameplayLayer(ctx, state, time) {
    // Intentionally empty in Phase 6.
    // Phases 7-10 and 14 will render Sunlight Source, Beams, Reflectors,
    // Solar Receivers, and Resonant Crystal Shards on this layer.
    void ctx;
    void state;
    void time;
  }

  /* ========================================================================
     Layer 8: Dark Foreground Silhouettes & Cavern Vignette
     ======================================================================== */
  function renderForegroundEffects(ctx, env) {
    if (!env || !env.foregroundSilhouettes) {
      return;
    }

    ctx.save();
    ctx.fillStyle = "#040610";
    for (let i = 0; i < env.foregroundSilhouettes.length; i += 1) {
      tracePolygon(ctx, env.foregroundSilhouettes[i]);
      ctx.fill();
    }

    // Subtle dark frame vignette to keep focus in the central chamber
    const vignette = ctx.createRadialGradient(
      env.width * 0.5,
      env.height * 0.5,
      env.width * 0.34,
      env.width * 0.5,
      env.height * 0.5,
      env.width * 0.64
    );
    vignette.addColorStop(0, "rgba(4, 6, 16, 0)");
    vignette.addColorStop(1, "rgba(4, 6, 16, 0.58)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, env.width, env.height);

    ctx.restore();
  }

  /* ========================================================================
     Offscreen Static Layer Caching
     ======================================================================== */
  function createOffscreenCanvas(width, height) {
    const offscreen = document.createElement("canvas");
    offscreen.width = width;
    offscreen.height = height;
    return offscreen;
  }

  function buildStaticCaches() {
    if (!environment) {
      return;
    }

    if (!staticBgCanvas) {
      staticBgCanvas = createOffscreenCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
    const bgCtx = staticBgCanvas.getContext("2d");
    if (bgCtx) {
      bgCtx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderBackgroundGradient(bgCtx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderDistantFormations(bgCtx, environment);
      renderGeodeWalls(bgCtx, environment);
    }

    if (!staticFgCanvas) {
      staticFgCanvas = createOffscreenCanvas(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
    const fgCtx = staticFgCanvas.getContext("2d");
    if (fgCtx) {
      fgCtx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderForegroundEffects(fgCtx, environment);
    }
  }

  /**
   * Renders one complete frame using the 8-layer rendering pipeline.
   * @param {number} dt
   * @param {object|null} gameState
   */
  function renderFrame(dt, gameState) {
    if (!mainCtx || !environment) {
      return;
    }

    const SCREENS = NS.SCREENS;
    const isPaused = gameState && SCREENS && gameState.screen === SCREENS.PAUSED;
    const effectiveDt = isPaused || reducedMotion ? 0 : dt;

    animTime += effectiveDt;
    updateParticles(environment.particles, effectiveDt, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Draw cached static background, distant formations, and geode walls
    if (staticBgCanvas) {
      mainCtx.drawImage(staticBgCanvas, 0, 0);
    } else {
      renderBackgroundGradient(mainCtx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      renderDistantFormations(mainCtx, environment);
      renderGeodeWalls(mainCtx, environment);
    }

    // Dynamic decorative crystal shimmer & ambient sunlight
    renderDecorativeCrystals(mainCtx, environment.crystals, animTime, reducedMotion);
    renderAmbientLighting(mainCtx, LOGICAL_WIDTH, LOGICAL_HEIGHT, animTime, reducedMotion);
    renderFloatingParticles(mainCtx, environment.particles);

    // Future gameplay layer hook
    renderGameplayLayer(mainCtx, gameState, animTime);

    // Cached foreground rock silhouettes & edge vignette
    if (staticFgCanvas) {
      mainCtx.drawImage(staticFgCanvas, 0, 0);
    } else {
      renderForegroundEffects(mainCtx, environment);
    }
  }

  /**
   * Main requestAnimationFrame loop with clamped delta time.
   * @param {number} timestamp
   */
  function loop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }

    // Clamp dt so switching browser tabs never causes large simulation jumps
    const rawDt = (timestamp - lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    lastTimestamp = timestamp;

    const currentState = typeof stateProvider === "function" ? stateProvider() : null;
    renderFrame(dt, currentState);

    rafId = global.requestAnimationFrame(loop);
  }

  /**
   * Watches prefers-reduced-motion accessibility settings.
   */
  function initMotionPreference() {
    if (typeof global.matchMedia !== "function") {
      return;
    }

    motionQuery = global.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion = Boolean(motionQuery.matches);

    const onChange = function (event) {
      reducedMotion = Boolean(event.matches);
    };

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", onChange);
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(onChange);
    }
  }

  /**
   * Initializes the rendering engine and prepares deterministic geode scenery.
   * @param {HTMLCanvasElement} canvas
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} [seed=1263]
   */
  function init(canvas, ctx, seed) {
    mainCanvas = canvas;
    mainCtx = ctx;

    if (!mainCanvas || !mainCtx) {
      return;
    }

    initMotionPreference();
    setEnvironmentSeed(seed || 1263);
  }

  /**
   * Builds or rebuilds the deterministic environment for a specific chamber seed
   * without restarting or duplicating the animation loop.
   * @param {number} [seed=1263]
   */
  function setEnvironmentSeed(seed) {
    if (!NS.Objects || typeof NS.Objects.createGeodeEnvironment !== "function") {
      console.error("Renderer error: GeodeCatoptric.Objects.createGeodeEnvironment unavailable.");
      return;
    }

    environment = NS.Objects.createGeodeEnvironment(LOGICAL_WIDTH, LOGICAL_HEIGHT, seed || 1263);
    buildStaticCaches();
  }

  /**
   * Starts the single requestAnimationFrame loop (safe against duplicate calls).
   * @param {function(): object} [getStateFn]
   */
  function start(getStateFn) {
    if (typeof getStateFn === "function") {
      stateProvider = getStateFn;
    }

    if (rafId !== null) {
      return;
    }

    lastTimestamp = 0;
    rafId = global.requestAnimationFrame(loop);
  }

  /**
   * Stops the animation loop cleanly if needed.
   */
  function stop() {
    if (rafId !== null) {
      global.cancelAnimationFrame(rafId);
      rafId = null;
      lastTimestamp = 0;
    }
  }

  NS.Renderer = {
    init: init,
    start: start,
    stop: stop,
    setEnvironmentSeed: setEnvironmentSeed,
    renderFrame: renderFrame,
    layers: {
      renderBackgroundGradient: renderBackgroundGradient,
      renderDistantFormations: renderDistantFormations,
      renderGeodeWalls: renderGeodeWalls,
      renderDecorativeCrystals: renderDecorativeCrystals,
      renderAmbientLighting: renderAmbientLighting,
      renderFloatingParticles: renderFloatingParticles,
      renderGameplayLayer: renderGameplayLayer,
      renderForegroundEffects: renderForegroundEffects
    }
  };
})(window);
