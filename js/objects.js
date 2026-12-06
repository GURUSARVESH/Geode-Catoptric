/*
 * objects.js
 * Reusable object structures and deterministic geometry generators.
 * Phase 6-7: DecorativeCrystal, LuminousParticle, CavernEnvironment, and SunlightSource.
 * Reflectors, SolarReceivers, and CrystalShards will be added in Phases 8-10 & 14.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  /**
   * Creates a fast deterministic pseudo-random generator (Mulberry32).
   * Ensures static cavern rocks and crystal clusters never jump between frames.
   * @param {number} seed
   * @returns {function(): number} Returns a float in [0, 1).
   */
  function createSeededRng(seed) {
    let state = seed >>> 0;
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Builds faceted polygon geometry for a single decorative quartz/amethyst crystal
   * in local coordinates centered around its base (0, 0) pointing upward (-y).
   * @param {number} width
   * @param {number} height
   * @param {number} tipSkew
   * @returns {object}
   */
  function buildCrystalFacetGeometry(width, height, tipSkew) {
    const halfW = width * 0.5;
    const shoulderY = -height * 0.68;
    const tipX = width * tipSkew;
    const tipY = -height;

    const outer = [
      { x: -halfW * 0.72, y: 0 },
      { x: -halfW, y: shoulderY },
      { x: tipX, y: tipY },
      { x: halfW, y: shoulderY * 0.94 },
      { x: halfW * 0.76, y: 0 }
    ];

    // Left lit facet plane
    const leftFacet = [
      { x: -halfW * 0.72, y: 0 },
      { x: -halfW, y: shoulderY },
      { x: tipX, y: tipY },
      { x: tipX * 0.35, y: shoulderY * 0.88 },
      { x: 0, y: 0 }
    ];

    // Right shaded/refractive facet plane
    const rightFacet = [
      { x: 0, y: 0 },
      { x: tipX * 0.35, y: shoulderY * 0.88 },
      { x: tipX, y: tipY },
      { x: halfW, y: shoulderY * 0.94 },
      { x: halfW * 0.76, y: 0 }
    ];

    // Crisp crown highlight edge
    const ridgeLine = [
      { x: 0, y: -height * 0.08 },
      { x: tipX * 0.35, y: shoulderY * 0.88 },
      { x: tipX, y: tipY }
    ];

    return {
      outer: outer,
      leftFacet: leftFacet,
      rightFacet: rightFacet,
      ridgeLine: ridgeLine
    };
  }

  /**
   * Creates a decorative crystal descriptor for cavern boundary clusters.
   * @param {object} config
   * @returns {object}
   */
  function createDecorativeCrystal(config) {
    const width = config.width || 24;
    const height = config.height || 64;
    const tipSkew = typeof config.tipSkew === "number" ? config.tipSkew : 0;

    return {
      x: config.x,
      y: config.y,
      width: width,
      height: height,
      rotation: config.rotation || 0,
      color: config.color || "#7C3AED",
      highlightColor: config.highlightColor || "#22D3EE",
      shadowColor: config.shadowColor || "#1E1242",
      edgeColor: config.edgeColor || "rgba(34, 211, 238, 0.75)",
      glowIntensity: typeof config.glowIntensity === "number" ? config.glowIntensity : 0.5,
      pulsePhase: config.pulsePhase || 0,
      facetGeometry: buildCrystalFacetGeometry(width, height, tipSkew)
    };
  }

  /**
   * Creates a lightweight floating luminous particle for ambient cavern atmosphere.
   * @param {object} config
   * @returns {object}
   */
  function createLuminousParticle(config) {
    return {
      x: config.x,
      y: config.y,
      radius: config.radius || 2,
      vx: config.vx || 0,
      vy: config.vy || -8,
      baseAlpha: typeof config.baseAlpha === "number" ? config.baseAlpha : 0.45,
      alpha: typeof config.baseAlpha === "number" ? config.baseAlpha : 0.45,
      phase: config.phase || 0,
      pulseSpeed: config.pulseSpeed || 1.5,
      driftAmp: config.driftAmp || 6,
      color: config.color || "#22D3EE"
    };
  }

  /**
   * Generates a deterministic crystalline cavern layout for a given resolution & seed.
   * Keeps the central playfield clear so future optical puzzles remain unobstructed.
   * @param {number} width
   * @param {number} height
   * @param {number} [seed=1263]
   * @returns {object}
   */
  function createGeodeEnvironment(width, height, seed) {
    const rng = createSeededRng(seed || 1263);

    // 1. Distant stalagmite / stalactite silhouettes
    const distantSpikes = [];
    for (let i = 0; i < 14; i += 1) {
      const fromTop = i % 2 === 0;
      const baseX = (i / 13) * width + (rng() - 0.5) * 45;
      const span = 55 + rng() * 65;
      const spikeDepth = 65 + rng() * 75;
      distantSpikes.push({
        points: fromTop
          ? [
              { x: baseX - span, y: 0 },
              { x: baseX - span * 0.3, y: spikeDepth * 0.55 },
              { x: baseX + (rng() - 0.5) * 16, y: spikeDepth },
              { x: baseX + span * 0.35, y: spikeDepth * 0.62 },
              { x: baseX + span, y: 0 }
            ]
          : [
              { x: baseX - span, y: height },
              { x: baseX - span * 0.32, y: height - spikeDepth * 0.58 },
              { x: baseX + (rng() - 0.5) * 16, y: height - spikeDepth },
              { x: baseX + span * 0.32, y: height - spikeDepth * 0.6 },
              { x: baseX + span, y: height }
            ]
      });
    }

    // 2. Irregular polygonal geode rock wall contours around outer perimeter
    const topWall = [{ x: 0, y: 0 }];
    const bottomWall = [{ x: 0, y: height }];
    const wallSegments = 12;
    for (let i = 0; i <= wallSegments; i += 1) {
      const x = (i / wallSegments) * width;
      const edgeBias = i === 0 || i === wallSegments ? 26 : 0;
      topWall.push({ x: x, y: 24 + rng() * 34 + edgeBias });
      bottomWall.push({ x: x, y: height - (24 + rng() * 36 + edgeBias) });
    }
    topWall.push({ x: width, y: 0 });
    bottomWall.push({ x: width, y: height });

    const leftWall = [
      { x: 0, y: 0 },
      { x: 54 + rng() * 24, y: 0 },
      { x: 38 + rng() * 26, y: height * 0.28 },
      { x: 52 + rng() * 22, y: height * 0.54 },
      { x: 36 + rng() * 26, y: height * 0.78 },
      { x: 58 + rng() * 20, y: height },
      { x: 0, y: height }
    ];

    const rightWall = [
      { x: width, y: 0 },
      { x: width - (54 + rng() * 24), y: 0 },
      { x: width - (38 + rng() * 26), y: height * 0.25 },
      { x: width - (54 + rng() * 22), y: height * 0.52 },
      { x: width - (36 + rng() * 24), y: height * 0.76 },
      { x: width - (58 + rng() * 20), y: height },
      { x: width, y: height }
    ];

    // 3. Decorative crystal clusters anchored strictly along perimeter walls
    const crystalPalettes = [
      {
        color: "#6D28D9",
        highlightColor: "#A78BFA",
        shadowColor: "#2E1065",
        edgeColor: "rgba(196, 181, 253, 0.75)"
      },
      {
        color: "#0E7490",
        highlightColor: "#22D3EE",
        shadowColor: "#083344",
        edgeColor: "rgba(103, 232, 249, 0.8)"
      },
      {
        color: "#5B21B6",
        highlightColor: "#38BDF8",
        shadowColor: "#1E1B4B",
        edgeColor: "rgba(125, 211, 252, 0.72)"
      }
    ];

    const clusterAnchors = [
      // Top-left sunlit entrance quartz clusters
      { x: 52, y: 36, baseRot: Math.PI * 0.76, count: 3, scale: 1.05 },
      { x: 165, y: 28, baseRot: Math.PI * 0.94, count: 2, scale: 0.75 },
      // Top-right ceiling clusters
      { x: 760, y: 30, baseRot: -Math.PI * 0.92, count: 3, scale: 0.85 },
      { x: 905, y: 46, baseRot: -Math.PI * 0.76, count: 3, scale: 1.05 },
      // Left and right cavern wall clusters
      { x: 34, y: 235, baseRot: Math.PI * 0.48, count: 2, scale: 0.82 },
      { x: 32, y: 390, baseRot: Math.PI * 0.42, count: 3, scale: 0.9 },
      { x: 926, y: 215, baseRot: -Math.PI * 0.48, count: 2, scale: 0.84 },
      { x: 926, y: 375, baseRot: -Math.PI * 0.44, count: 3, scale: 0.92 },
      // Bottom cavern floor clusters
      { x: 80, y: 512, baseRot: 0.24, count: 3, scale: 1.0 },
      { x: 295, y: 520, baseRot: -0.08, count: 2, scale: 0.72 },
      { x: 645, y: 520, baseRot: 0.1, count: 2, scale: 0.76 },
      { x: 875, y: 512, baseRot: -0.26, count: 3, scale: 1.02 }
    ];

    const crystals = [];
    clusterAnchors.forEach(function (anchor, clusterIdx) {
      for (let i = 0; i < anchor.count; i += 1) {
        const palette = crystalPalettes[(clusterIdx + i) % crystalPalettes.length];
        const spread = (i - (anchor.count - 1) * 0.5) * 0.24;
        const sizeFactor = anchor.scale * (0.72 + rng() * 0.52);

        crystals.push(
          createDecorativeCrystal({
            x: anchor.x + (rng() - 0.5) * 20,
            y: anchor.y + (rng() - 0.5) * 10,
            width: Math.round(18 * sizeFactor + 6),
            height: Math.round(48 * sizeFactor + 18),
            rotation: anchor.baseRot + spread + (rng() - 0.5) * 0.12,
            tipSkew: (rng() - 0.5) * 0.22,
            color: palette.color,
            highlightColor: palette.highlightColor,
            shadowColor: palette.shadowColor,
            edgeColor: palette.edgeColor,
            glowIntensity: 0.35 + rng() * 0.5,
            pulsePhase: rng() * Math.PI * 2
          })
        );
      }
    });

    // 4. Foreground corner rock silhouettes (framing only, clear of center)
    const foregroundSilhouettes = [
      [
        { x: 0, y: 0 },
        { x: 92, y: 0 },
        { x: 46, y: 34 },
        { x: 22, y: 78 },
        { x: 0, y: 98 }
      ],
      [
        { x: width, y: 0 },
        { x: width - 98, y: 0 },
        { x: width - 48, y: 38 },
        { x: width - 20, y: 86 },
        { x: width, y: 108 }
      ],
      [
        { x: 0, y: height },
        { x: 0, y: height - 92 },
        { x: 28, y: height - 62 },
        { x: 64, y: height - 30 },
        { x: 118, y: height }
      ],
      [
        { x: width, y: height },
        { x: width - 122, y: height },
        { x: width - 66, y: height - 34 },
        { x: width - 24, y: height - 68 },
        { x: width, y: height - 96 }
      ]
    ];

    // 5. Fixed-pool floating luminous dust particles
    const particleColors = ["#22D3EE", "#A78BFA", "#FBBF24", "#E2E8F0"];
    const particles = [];
    const particleCount = 34;

    for (let i = 0; i < particleCount; i += 1) {
      const isWarmCreviceMote = i < 8;
      particles.push(
        createLuminousParticle({
          x: isWarmCreviceMote ? 40 + rng() * 260 : 40 + rng() * (width - 80),
          y: isWarmCreviceMote ? 30 + rng() * 210 : 40 + rng() * (height - 80),
          radius: 1.1 + rng() * 2.1,
          vx: (rng() - 0.5) * 6,
          vy: -(4 + rng() * 9),
          baseAlpha: 0.22 + rng() * 0.45,
          phase: rng() * Math.PI * 2,
          pulseSpeed: 0.9 + rng() * 1.4,
          driftAmp: 4 + rng() * 7,
          color: isWarmCreviceMote
            ? "#FBBF24"
            : particleColors[i % particleColors.length]
        })
      );
    }

    return {
      width: width,
      height: height,
      seed: seed || 1263,
      distantSpikes: distantSpikes,
      walls: {
        top: topWall,
        bottom: bottomWall,
        left: leftWall,
        right: rightWall
      },
      crystals: crystals,
      foregroundSilhouettes: foregroundSilhouettes,
      particles: particles
    };
  }

  /**
   * Creates a configurable SunlightSource emitter object.
   * Default placement aligns with the upper-left cavern opening.
   * @param {object} [config]
   * @returns {object}
   */
  function createSunlightSource(config) {
    const cfg = config || {};
    const id = typeof cfg.id === "string" && cfg.id ? cfg.id : "sun-1";
    const x = typeof cfg.x === "number" && Number.isFinite(cfg.x) ? cfg.x : 92;
    const y = typeof cfg.y === "number" && Number.isFinite(cfg.y) ? cfg.y : 72;

    let dirX = 1;
    let dirY = 0;

    if (cfg.direction && typeof cfg.direction.x === "number" && typeof cfg.direction.y === "number") {
      const mag = Math.hypot(cfg.direction.x, cfg.direction.y);
      if (Number.isFinite(mag) && mag > 1e-8) {
        dirX = cfg.direction.x / mag;
        dirY = cfg.direction.y / mag;
      }
    } else {
      const angleDeg = typeof cfg.angleDeg === "number" && Number.isFinite(cfg.angleDeg) ? cfg.angleDeg : 36;
      const rad = (angleDeg * Math.PI) / 180;
      dirX = Math.cos(rad);
      dirY = Math.sin(rad);
    }

    const angleDeg = ((Math.atan2(dirY, dirX) * 180) / Math.PI + 360) % 360;

    return {
      id: id,
      x: x,
      y: y,
      direction: { x: dirX, y: dirY },
      angleDeg: angleDeg,
      color: cfg.color || "#FBBF24",
      coreColor: cfg.coreColor || "#FFFDF5",
      intensity: typeof cfg.intensity === "number" && Number.isFinite(cfg.intensity) ? cfg.intensity : 1.0,
      radius: typeof cfg.radius === "number" && Number.isFinite(cfg.radius) ? cfg.radius : 13,
      enabled: cfg.enabled !== false,
      initialState: {
        x: x,
        y: y,
        direction: { x: dirX, y: dirY },
        angleDeg: angleDeg,
        enabled: cfg.enabled !== false
      }
    };
  }

  /**
   * Creates a reusable optical beam segment descriptor.
   * @param {object} config
   * @returns {object}
   */
  function createBeamSegment(config) {
    return {
      start: { x: config.start.x, y: config.start.y },
      end: { x: config.end.x, y: config.end.y },
      direction: { x: config.direction.x, y: config.direction.y },
      length: typeof config.length === "number" ? config.length : 0,
      intensity: typeof config.intensity === "number" ? config.intensity : 1,
      bounceIndex: typeof config.bounceIndex === "number" ? config.bounceIndex : 0,
      hitType: config.hitType || "bounds",
      hitId: config.hitId || null,
      hitNormal: config.hitNormal || { x: 0, y: 0 }
    };
  }

  /**
   * Creates a configurable Quartz-Facet Reflector object.
   * Simplified Optical Model: Rendered with a parabolic-inspired quartz cradle,
   * while ray intersection & reflection use a flat effective reflective chord
   * through (x, y) of length `width`, tangent (cos θ, sin θ), and front normal
   * (-sin θ, cos θ).
   * @param {object} config
   * @returns {object}
   */
  function createReflector(config) {
    const cfg = config || {};
    const id = typeof cfg.id === "string" && cfg.id ? cfg.id : "ref-1";
    const label = typeof cfg.label === "string" && cfg.label ? cfg.label : id.toUpperCase();
    const x = typeof cfg.x === "number" && Number.isFinite(cfg.x) ? cfg.x : 480;
    const y = typeof cfg.y === "number" && Number.isFinite(cfg.y) ? cfg.y : 270;
    const width = typeof cfg.width === "number" && cfg.width > 10 ? cfg.width : 88;
    const minAngle = typeof cfg.minAngle === "number" && Number.isFinite(cfg.minAngle) ? cfg.minAngle : -180;
    const maxAngle = typeof cfg.maxAngle === "number" && Number.isFinite(cfg.maxAngle) ? cfg.maxAngle : 180;
    const rawInitial = typeof cfg.initialAngle === "number" && Number.isFinite(cfg.initialAngle)
      ? cfg.initialAngle
      : (typeof cfg.angle === "number" && Number.isFinite(cfg.angle) ? cfg.angle : 0);
    const clampedInitial = Math.min(Math.max(rawInitial, minAngle), maxAngle);
    const tiltIncrement = typeof cfg.tiltIncrement === "number" && cfg.tiltIncrement > 0 ? cfg.tiltIncrement : 5;
    const reflectivity = typeof cfg.reflectivity === "number" && Number.isFinite(cfg.reflectivity)
      ? Math.min(Math.max(cfg.reflectivity, 0), 1)
      : 0.96;

    return {
      id: id,
      label: label,
      x: x,
      y: y,
      width: width,
      angle: clampedInitial,
      initialAngle: clampedInitial,
      minAngle: minAngle,
      maxAngle: maxAngle,
      tiltIncrement: tiltIncrement,
      selected: Boolean(cfg.selected),
      locked: Boolean(cfg.locked),
      reflectivity: reflectivity,
      visual: {
        mirrorColor: (cfg.visual && cfg.visual.mirrorColor) || "#E2E8F0",
        accentColor: (cfg.visual && cfg.visual.accentColor) || "#22D3EE",
        crystalColor: (cfg.visual && cfg.visual.crystalColor) || "#7C3AED",
        glowColor: (cfg.visual && cfg.visual.glowColor) || "rgba(34, 211, 238, 0.45)"
      }
    };
  }

  /**
   * Creates a configurable SolarReceiver target object.
   * @param {object} config
   * @returns {object}
   */
  function createSolarReceiver(config) {
    const cfg = config || {};
    const id = typeof cfg.id === "string" && cfg.id ? cfg.id : "rec-1";
    const label = typeof cfg.label === "string" && cfg.label ? cfg.label : "RX1";
    const x = typeof cfg.x === "number" && Number.isFinite(cfg.x) ? cfg.x : 760;
    const y = typeof cfg.y === "number" && Number.isFinite(cfg.y) ? cfg.y : 400;
    const radius = typeof cfg.radius === "number" && cfg.radius > 4 ? cfg.radius : 22;
    const requiredIntensity =
      typeof cfg.requiredIntensity === "number" && Number.isFinite(cfg.requiredIntensity)
        ? cfg.requiredIntensity
        : 0.4;
    const exactTolerance =
      typeof cfg.exactTolerance === "number" && cfg.exactTolerance > 0
        ? cfg.exactTolerance
        : 4.5;
    const requiredAngle =
      typeof cfg.requiredAngle === "number" && Number.isFinite(cfg.requiredAngle)
        ? cfg.requiredAngle
        : null;
    const directionTolerance =
      typeof cfg.directionTolerance === "number" && cfg.directionTolerance > 0
        ? cfg.directionTolerance
        : 8;

    return {
      id: id,
      label: label,
      x: x,
      y: y,
      radius: radius,
      requiredIntensity: requiredIntensity,
      active: false,
      exactMatch: false,
      closestDistance: Infinity,
      exactTolerance: exactTolerance,
      requiredAngle: requiredAngle,
      directionTolerance: directionTolerance,
      absorbsBeam: cfg.absorbsBeam !== false,
      visual: {
        idleColor: (cfg.visual && cfg.visual.idleColor) || "#22D3EE",
        activeColor: (cfg.visual && cfg.visual.activeColor) || "#10B981",
        exactColor: (cfg.visual && cfg.visual.exactColor) || "#FBBF24"
      }
    };
  }

  /**
   * Computes deterministic position for a resonant crystal shard at its current phase.
   * Keeps the shard safely inside playable chamber bounds.
   * @param {object} shard
   */
  function syncShardPosition(shard) {
    const pad = (shard.radius || 16) + 32;
    const minX = pad;
    const maxX = 960 - pad;
    const minY = pad;
    const maxY = 540 - pad;

    let nx = shard.initialX;
    let ny = shard.initialY;
    const p = shard.phase;

    if (shard.pattern === "horizontal") {
      nx = shard.initialX + Math.sin(p) * shard.amplitudeX;
    } else if (shard.pattern === "vertical") {
      ny = shard.initialY + Math.sin(p) * shard.amplitudeY;
    } else if (shard.pattern === "diagonal") {
      nx = shard.initialX + Math.sin(p) * shard.amplitudeX;
      ny = shard.initialY + Math.sin(p) * shard.amplitudeY;
    } else if (shard.pattern === "circular") {
      nx = shard.initialX + Math.cos(p) * shard.amplitudeX;
      ny = shard.initialY + Math.sin(p) * shard.amplitudeY;
    }

    shard.x = Math.min(Math.max(nx, minX), maxX);
    shard.y = Math.min(Math.max(ny, minY), maxY);
  }

  /**
   * Creates a moving Resonant Crystal Shard obstacle.
   * @param {object} config
   * @returns {object}
   */
  function createResonantShard(config) {
    const cfg = config || {};
    const initialX = typeof cfg.initialX === "number" ? cfg.initialX : (typeof cfg.x === "number" ? cfg.x : 480);
    const initialY = typeof cfg.initialY === "number" ? cfg.initialY : (typeof cfg.y === "number" ? cfg.y : 270);
    const initialPhase = typeof cfg.phase === "number" && Number.isFinite(cfg.phase) ? cfg.phase : 0;

    const shard = {
      id: typeof cfg.id === "string" && cfg.id ? cfg.id : "shard-1",
      label: typeof cfg.label === "string" && cfg.label ? cfg.label : "S1",
      initialX: initialX,
      initialY: initialY,
      x: initialX,
      y: initialY,
      radius: typeof cfg.radius === "number" && cfg.radius > 4 ? cfg.radius : 16,
      pattern: cfg.pattern || "vertical",
      amplitudeX: typeof cfg.amplitudeX === "number" ? cfg.amplitudeX : 0,
      amplitudeY: typeof cfg.amplitudeY === "number" ? cfg.amplitudeY : 60,
      speed: typeof cfg.speed === "number" ? cfg.speed : 1.4,
      initialPhase: initialPhase,
      phase: initialPhase,
      active: cfg.active !== false,
      blocking: false,
      visual: {
        bodyColor: (cfg.visual && cfg.visual.bodyColor) || "#BE123C",
        highlightColor: (cfg.visual && cfg.visual.highlightColor) || "#F43F5E",
        coreColor: (cfg.visual && cfg.visual.coreColor) || "#FDA4AF",
        edgeColor: (cfg.visual && cfg.visual.edgeColor) || "#FB7185"
      }
    };

    syncShardPosition(shard);
    return shard;
  }

  /**
   * Advances a resonant shard deterministically using delta time.
   * @param {object} shard
   * @param {number} dt
   */
  function updateResonantShard(shard, dt) {
    if (!shard || !shard.active || typeof dt !== "number" || dt <= 0) {
      return;
    }
    shard.phase += shard.speed * dt;
    syncShardPosition(shard);
  }

  NS.Objects = {
    createSeededRng: createSeededRng,
    createDecorativeCrystal: createDecorativeCrystal,
    createLuminousParticle: createLuminousParticle,
    createGeodeEnvironment: createGeodeEnvironment,
    createSunlightSource: createSunlightSource,
    createBeamSegment: createBeamSegment,
    createReflector: createReflector,
    createSolarReceiver: createSolarReceiver,
    createResonantShard: createResonantShard,
    updateResonantShard: updateResonantShard
  };
})(window);
