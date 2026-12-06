/*
 * renderer.js
 * Modular HTML5 2D Canvas rendering engine for G1263 – Geode Catoptric.
 * Phase 6-7: Layered crystalline geode cavern, offscreen caching,
 * SunlightSource emitter, multi-layer beam rendering, and boundary impact glow.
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
  let tickHandler = null;
  let rafId = null;
  let lastTimestamp = 0;
  let animTime = 0;
  let reducedMotion = false;
  let motionQuery = null;

  // Cached ambient & gameplay light gradients (allocated once, reused every frame)
  let sunCreviceGradient = null;
  let sunShaftGradient = null;
  let cavernCoreGlow = null;
  let emitterAuraGradient = null;
  let impactGlowGradient = null;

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

    if (!emitterAuraGradient) {
      emitterAuraGradient = ctx.createRadialGradient(0, 0, 2, 0, 0, 38);
      emitterAuraGradient.addColorStop(0, "rgba(255, 253, 245, 0.92)");
      emitterAuraGradient.addColorStop(0.28, "rgba(251, 191, 36, 0.65)");
      emitterAuraGradient.addColorStop(0.62, "rgba(251, 191, 36, 0.16)");
      emitterAuraGradient.addColorStop(1, "rgba(251, 191, 36, 0)");
    }

    if (!impactGlowGradient) {
      impactGlowGradient = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
      impactGlowGradient.addColorStop(0, "rgba(255, 253, 245, 0.95)");
      impactGlowGradient.addColorStop(0.32, "rgba(251, 191, 36, 0.6)");
      impactGlowGradient.addColorStop(1, "rgba(251, 191, 36, 0)");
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
     Layer 7: Gameplay Object Layer (Sunlight Source, Beams, Impact Glow)
     ======================================================================== */
  function isGameplayRenderableScreen(screen) {
    const SCREENS = NS.SCREENS;
    if (!SCREENS) {
      return false;
    }
    return (
      screen === SCREENS.PLAYING ||
      screen === SCREENS.PAUSED ||
      screen === SCREENS.VICTORY ||
      screen === SCREENS.DEFEAT ||
      screen === SCREENS.CAMPAIGN_COMPLETE
    );
  }

  function renderBeamImpact(ctx, point, pulse, hitType) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      return;
    }

    ctx.save();
    ctx.translate(point.x, point.y);

    const isReflection = hitType === "reflector";
    const isShardHit = hitType === "shard";
    const scale = isReflection ? 0.88 : 1;

    if (isShardHit) {
      // Crimson-rose obstruction scatter burst
      ctx.globalAlpha = 0.48 * pulse;
      ctx.fillStyle = "#F43F5E";
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.85 * pulse;
      ctx.strokeStyle = "#FDA4AF";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (impactGlowGradient) {
      ctx.globalAlpha = (isReflection ? 0.95 : 0.85) * pulse;
      ctx.fillStyle = impactGlowGradient;
      ctx.beginPath();
      ctx.arc(0, 0, 20 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isReflection) {
      ctx.globalAlpha = 0.72 * pulse;
      ctx.strokeStyle = "#22D3EE";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp warm-white contact core
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = isShardHit ? "#FFE4E6" : "#FFFDF5";
    ctx.beginPath();
    ctx.arc(0, 0, isReflection ? 3.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderLightBeams(ctx, segments, time, freezeMotion) {
    if (!segments || segments.length === 0) {
      return;
    }

    const pulse = freezeMotion ? 1 : 0.93 + 0.07 * Math.sin(time * 2.4);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      if (!seg || !seg.start || !seg.end) {
        continue;
      }

      const intensity = typeof seg.intensity === "number" ? seg.intensity : 1;
      const alphaScale = intensity * pulse;

      // Layer 1: Wide outer golden atmospheric bloom
      ctx.strokeStyle = "#FBBF24";
      ctx.globalAlpha = 0.14 * alphaScale;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();

      // Layer 2: Mid golden glow
      ctx.globalAlpha = 0.34 * alphaScale;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();

      // Layer 3: Inner warm sunlight sheath
      ctx.strokeStyle = "#FDE68A";
      ctx.globalAlpha = 0.72 * alphaScale;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();

      // Layer 4: High-luminance warm-white core
      ctx.strokeStyle = "#FFFDF5";
      ctx.globalAlpha = 0.96 * intensity;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();

      renderBeamImpact(ctx, seg.end, pulse, seg.hitType);
    }

    ctx.restore();
  }

  function renderSunlightSource(ctx, source, time, freezeMotion) {
    if (!source || !source.enabled) {
      return;
    }

    ensureAmbientGradients(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const pulse = freezeMotion ? 1 : 0.92 + 0.08 * Math.sin(time * 2.0);
    const angleRad = Math.atan2(source.direction.y, source.direction.x);
    const r = source.radius || 13;

    ctx.save();
    ctx.translate(source.x, source.y);

    // Outer radiant solar aura
    if (emitterAuraGradient) {
      ctx.globalAlpha = 0.9 * pulse;
      ctx.fillStyle = emitterAuraGradient;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotate emitter housing to aim cleanly along source direction
    ctx.rotate(angleRad);

    // Crystalline dark-indigo emitter cradle
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#161B36";
    ctx.strokeStyle = "#22D3EE";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.72);
    ctx.lineTo(r * 0.5, -r * 0.92);
    ctx.lineTo(r * 1.15, -r * 0.48);
    ctx.lineTo(r * 1.15, r * 0.48);
    ctx.lineTo(r * 0.5, r * 0.92);
    ctx.lineTo(-r, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner gold collimator rim
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    // Focused emitter aperture tip
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.arc(r * 0.85, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Bright solar core
    ctx.fillStyle = source.coreColor || "#FFFDF5";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderDebugOverlay(ctx, state) {
    if (!state || !state.debugMode) {
      return;
    }

    const source = state.sunlightSource;
    const segments = state.beamSegments || [];

    ctx.save();
    ctx.font = "11px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";

    if (source) {
      const tipX = source.x + source.direction.x * 42;
      const tipY = source.y + source.direction.y * 42;
      ctx.strokeStyle = "#22D3EE";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(source.x, source.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.fillStyle = "#22D3EE";
      ctx.fillText(
        "SRC(" + Math.round(source.x) + "," + Math.round(source.y) + ") " +
          source.angleDeg.toFixed(1) + "°",
        source.x + 18,
        source.y - 12
      );
    }

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const label =
        "HIT[" + seg.hitType + "] (" + seg.end.x.toFixed(1) + ", " + seg.end.y.toFixed(1) + ")";
      const tx = Math.min(seg.end.x - 165, LOGICAL_WIDTH - 190);
      const ty = Math.max(seg.end.y - 10, 24);
      ctx.fillStyle = "#FDE68A";
      ctx.fillText(label, Math.max(12, tx), ty);
    }

    ctx.restore();
  }

  function renderReflectors(ctx, reflectors, time, freezeMotion) {
    if (!reflectors || reflectors.length === 0) {
      return;
    }

    const pulse = freezeMotion ? 1 : 0.85 + 0.15 * Math.sin(time * 2.8);

    for (let i = 0; i < reflectors.length; i += 1) {
      const ref = reflectors[i];
      const halfW = ref.width * 0.5;
      const rad = (ref.angle * Math.PI) / 180;

      ctx.save();
      ctx.translate(ref.x, ref.y);

      // Selection ring & soft aura (drawn before mirror rotation)
      if (ref.selected) {
        ctx.save();
        ctx.globalAlpha = 0.22 * pulse;
        ctx.fillStyle = "#22D3EE";
        ctx.beginPath();
        ctx.arc(0, 0, halfW + 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.88;
        ctx.strokeStyle = "#FBBF24";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, halfW + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.rotate(rad);

      // Parabolic-inspired curved amethyst quartz cradle on the non-reflective back (-y)
      ctx.fillStyle = ref.locked ? "#1E2238" : "#2B185A";
      ctx.strokeStyle = ref.selected ? "#22D3EE" : "rgba(124, 58, 237, 0.78)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.quadraticCurveTo(0, -18, halfW, 0);
      ctx.lineTo(halfW - 6, -4);
      ctx.quadraticCurveTo(0, -11, -halfW + 6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Effective optical reflective chord at y = 0 (front faces +y)
      ctx.strokeStyle = ref.selected ? "#22D3EE" : ref.visual.accentColor;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.lineTo(halfW, 0);
      ctx.stroke();

      // Crisp silver/ice-white mirror surface
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ref.locked ? "#94A3B8" : ref.visual.mirrorColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.lineTo(halfW, 0);
      ctx.stroke();

      // Front normal directional indicator (points along local +y = (-sin θ, cos θ))
      ctx.strokeStyle = ref.selected ? "#FBBF24" : "#22D3EE";
      ctx.fillStyle = ref.selected ? "#FBBF24" : "#22D3EE";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(-4, 11);
      ctx.lineTo(4, 11);
      ctx.closePath();
      ctx.fill();

      // Center rotation pivot ring & core pin
      ctx.fillStyle = "#080B18";
      ctx.strokeStyle = ref.selected ? "#FBBF24" : "#E2E8F0";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ref.locked ? "#F43F5E" : (ref.selected ? "#FBBF24" : "#22D3EE");
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Unrotated label & angle readout badge (cached text width to avoid per-frame measureText)
      ctx.font = "600 11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const badgeText = ref.label + " " + Math.round(ref.angle) + "°" + (ref.locked ? " [L]" : "");
      if (ref._badgeText !== badgeText) {
        ref._badgeText = badgeText;
        ref._badgeWidth = ctx.measureText(badgeText).width + 10;
      }
      const textWidth = ref._badgeWidth;
      ctx.fillStyle = "rgba(8, 11, 24, 0.78)";
      ctx.fillRect(-textWidth * 0.5, 22, textWidth, 16);
      ctx.fillStyle = ref.selected ? "#FBBF24" : "#E2E8F0";
      ctx.fillText(badgeText, 0, 24);

      ctx.restore();
    }
  }

  function renderReceivers(ctx, receivers, time, freezeMotion) {
    if (!receivers || receivers.length === 0) {
      return;
    }

    const pulse = freezeMotion ? 1 : 0.85 + 0.15 * Math.sin(time * 3.2);

    for (let i = 0; i < receivers.length; i += 1) {
      const rec = receivers[i];
      const r = rec.radius || 22;
      const isActive = Boolean(rec.active);
      const isExact = Boolean(rec.exactMatch);

      ctx.save();
      ctx.translate(rec.x, rec.y);

      if (isActive) {
        // Active emerald-green & golden energy aura
        ctx.globalAlpha = (isExact ? 0.34 : 0.24) * pulse;
        ctx.fillStyle = isExact ? rec.visual.exactColor : rec.visual.activeColor;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
        ctx.fill();

        // Outer pulse confirmation ring
        ctx.globalAlpha = 0.72 * pulse;
        ctx.strokeStyle = isExact ? "#FBBF24" : "#34D399";
        ctx.lineWidth = isExact ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r + 5 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Dark crystalline receiver housing (dashed rim distinguishes pass-through nodes)
      ctx.globalAlpha = 1;
      ctx.fillStyle = isActive ? "#0B2922" : "#0B1124";
      ctx.strokeStyle = isActive
        ? (isExact ? "#FBBF24" : rec.visual.activeColor)
        : rec.visual.idleColor;
      ctx.lineWidth = isActive ? 2.4 : 1.6;
      if (rec.absorbsBeam === false) {
        ctx.setLineDash([5, 3]);
      }
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner target reticle ring
      ctx.strokeStyle = isActive ? "#FDE68A" : "rgba(34, 211, 238, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      // Diamond crystalline solar core
      const coreSize = r * 0.38;
      ctx.fillStyle = isActive
        ? (isExact ? "#FFFDF5" : "#FBBF24")
        : "#1E293B";
      ctx.strokeStyle = isActive ? "#FBBF24" : "rgba(34, 211, 238, 0.6)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -coreSize);
      ctx.lineTo(coreSize, 0);
      ctx.lineTo(0, coreSize);
      ctx.lineTo(-coreSize, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Exact-match micro badge above receiver
      if (isExact) {
        ctx.font = "700 10px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "#FBBF24";
        ctx.fillText("★ EXACT", 0, -r - 8);
      }

      // Receiver label below
      ctx.font = "600 11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = isActive ? "#A7F3D0" : "#94A3B8";
      const passSuffix = rec.absorbsBeam === false ? " [PASS]" : "";
      ctx.fillText((rec.label || "RX") + passSuffix, 0, r + 8);

      ctx.restore();
    }
  }

  function renderResonantShards(ctx, shards, time, freezeMotion) {
    if (!shards || shards.length === 0) {
      return;
    }

    const pulse = freezeMotion ? 1 : 0.82 + 0.18 * Math.sin(time * 3.8);

    for (let i = 0; i < shards.length; i += 1) {
      const shard = shards[i];
      if (!shard || shard.active === false) {
        continue;
      }

      const r = shard.radius || 16;
      const isBlocking = Boolean(shard.blocking);

      ctx.save();
      ctx.translate(shard.x, shard.y);

      // Subtle crimson/magenta hazard aura ring
      ctx.globalAlpha = (isBlocking ? 0.42 : 0.2) * pulse;
      ctx.fillStyle = isBlocking ? "#F43F5E" : "#BE123C";
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = isBlocking ? 0.92 : 0.55;
      ctx.strokeStyle = isBlocking ? "#FDA4AF" : "#F43F5E";
      ctx.lineWidth = isBlocking ? 1.8 : 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Hexagonal faceted crimson/magenta crystal silhouette
      const angleOffset = freezeMotion ? 0 : Math.sin(time * 1.4 + i) * 0.12;
      ctx.rotate(angleOffset);

      ctx.globalAlpha = 0.96;
      ctx.fillStyle = shard.visual ? shard.visual.bodyColor : "#BE123C";
      ctx.strokeStyle = shard.visual ? shard.visual.edgeColor : "#FB7185";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.82, -r * 0.35);
      ctx.lineTo(r * 0.65, r * 0.72);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.65, r * 0.72);
      ctx.lineTo(-r * 0.82, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner magenta & pale-rose specular facet
      ctx.fillStyle = shard.visual ? shard.visual.highlightColor : "#F43F5E";
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.82, -r * 0.35);
      ctx.lineTo(0, r * 0.15);
      ctx.lineTo(-r * 0.3, -r * 0.3);
      ctx.closePath();
      ctx.fill();

      // Glowing core diamond
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = shard.visual ? shard.visual.coreColor : "#FDA4AF";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.35);
      ctx.lineTo(r * 0.28, 0);
      ctx.lineTo(0, r * 0.35);
      ctx.lineTo(-r * 0.28, 0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Hazard label
      ctx.save();
      ctx.font = "600 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = isBlocking ? "#FFE4E6" : "#FDA4AF";
      ctx.fillText(isBlocking ? shard.label + " BLOCK" : shard.label, shard.x, shard.y + r + 7);
      ctx.restore();
    }
  }

  function renderTimingIndicator(ctx, state) {
    if (!state || state.screen !== NS.SCREENS.PLAYING) {
      return;
    }

    if (state.stabilityProgress > 0 && state.stabilityProgress < 1) {
      const barW = 190;
      const barH = 8;
      const bx = (LOGICAL_WIDTH - barW) * 0.5;
      const by = LOGICAL_HEIGHT - 24;

      ctx.save();
      ctx.fillStyle = "rgba(8, 11, 24, 0.84)";
      ctx.strokeStyle = "#34D399";
      ctx.lineWidth = 1;
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = "#34D399";
      ctx.fillRect(bx + 1, by + 1, (barW - 2) * state.stabilityProgress, barH - 2);
      ctx.strokeRect(bx, by, barW, barH);
      ctx.font = "600 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#A7F3D0";
      ctx.fillText("Stabilizing Solar Resonance...", LOGICAL_WIDTH * 0.5, by - 4);
      ctx.restore();
    } else if (state.pendingObstructionTimer > 0) {
      ctx.save();
      ctx.font = "600 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#FDE68A";
      ctx.fillText(
        "Shard Obstruction — Resolving Path (" + state.pendingObstructionTimer.toFixed(1) + "s)",
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT - 16
      );
      ctx.restore();
    }
  }

  function renderGameplayLayer(ctx, state, time) {
    if (!state || !isGameplayRenderableScreen(state.screen)) {
      return;
    }

    const SCREENS = NS.SCREENS;
    const isPaused = SCREENS && state.screen === SCREENS.PAUSED;
    const freezeMotion = Boolean(isPaused || reducedMotion);

    renderLightBeams(ctx, state.beamSegments, time, freezeMotion);
    renderSunlightSource(ctx, state.sunlightSource, time, freezeMotion);
    renderReceivers(ctx, state.receivers, time, freezeMotion);
    renderReflectors(ctx, state.reflectors, time, freezeMotion);
    renderResonantShards(ctx, state.shards, time, freezeMotion);
    renderTimingIndicator(ctx, state);
    renderDebugOverlay(ctx, state);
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

    if (typeof tickHandler === "function") {
      tickHandler(dt);
    }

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
   * @param {function(number): void} [onTickFn]
   */
  function start(getStateFn, onTickFn) {
    if (typeof getStateFn === "function") {
      stateProvider = getStateFn;
    }
    if (typeof onTickFn === "function") {
      tickHandler = onTickFn;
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
