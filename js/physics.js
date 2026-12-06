/*
 * physics.js
 * 2D Vector Mathematics & Ray Propagation Engine for G1263 – Geode Catoptric.
 * Phase 7: Vector utilities, safe zero-vector handling, ray-bounds intersection,
 * and extensible beam segment propagation (prepared for Phase 9 reflections).
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const EPSILON = 1e-8;
  const DEFAULT_BOUNDS = Object.freeze({
    minX: 0,
    minY: 0,
    maxX: 960,
    maxY: 540
  });

  /* ========================================================================
     1. Validation & Scalar Helpers
     ======================================================================== */
  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function isFiniteVector(v) {
    return Boolean(v && isFiniteNumber(v.x) && isFiniteNumber(v.y));
  }

  function clamp(value, min, max) {
    if (!isFiniteNumber(value)) {
      return min;
    }
    return Math.min(Math.max(value, min), max);
  }

  /* ========================================================================
     2. 2D Vector Mathematics
     ======================================================================== */
  function add(a, b) {
    if (!isFiniteVector(a) || !isFiniteVector(b)) {
      return { x: 0, y: 0 };
    }
    return { x: a.x + b.x, y: a.y + b.y };
  }

  function subtract(a, b) {
    if (!isFiniteVector(a) || !isFiniteVector(b)) {
      return { x: 0, y: 0 };
    }
    return { x: a.x - b.x, y: a.y - b.y };
  }

  function scale(v, scalar) {
    if (!isFiniteVector(v) || !isFiniteNumber(scalar)) {
      return { x: 0, y: 0 };
    }
    return { x: v.x * scalar, y: v.y * scalar };
  }

  function magnitude(v) {
    if (!isFiniteVector(v)) {
      return 0;
    }
    const mag = Math.hypot(v.x, v.y);
    return Number.isFinite(mag) ? mag : 0;
  }

  /**
   * Attempts to normalize a vector; returns null for zero-length or invalid vectors.
   * @param {{x: number, y: number}} v
   * @returns {{x: number, y: number}|null}
   */
  function tryNormalize(v) {
    if (!isFiniteVector(v)) {
      return null;
    }
    const mag = Math.hypot(v.x, v.y);
    if (!Number.isFinite(mag) || mag <= EPSILON) {
      return null;
    }
    return { x: v.x / mag, y: v.y / mag };
  }

  /**
   * Normalizes a vector safely. Zero-length or invalid inputs fall back to a
   * valid unit vector so NaN or Infinity never enters the rendering pipeline.
   * @param {{x: number, y: number}} v
   * @param {{x: number, y: number}} [fallback]
   * @returns {{x: number, y: number}}
   */
  function normalize(v, fallback) {
    const unit = tryNormalize(v);
    if (unit) {
      return unit;
    }
    const safeFallback = tryNormalize(fallback);
    return safeFallback || { x: 1, y: 0 };
  }

  function dot(a, b) {
    if (!isFiniteVector(a) || !isFiniteVector(b)) {
      return 0;
    }
    return a.x * b.x + a.y * b.y;
  }

  /**
   * 2D scalar cross product (a_x * b_y - a_y * b_x).
   * @param {{x: number, y: number}} a
   * @param {{x: number, y: number}} b
   * @returns {number}
   */
  function cross(a, b) {
    if (!isFiniteVector(a) || !isFiniteVector(b)) {
      return 0;
    }
    return a.x * b.y - a.y * b.x;
  }

  function normalizeAngle(angleDeg) {
    if (!isFiniteNumber(angleDeg)) {
      return 0;
    }
    const wrapped = angleDeg % 360;
    return wrapped < 0 ? wrapped + 360 : wrapped;
  }

  function distance(a, b) {
    if (!isFiniteVector(a) || !isFiniteVector(b)) {
      return 0;
    }
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    return Number.isFinite(dist) ? dist : 0;
  }

  function angleToDirection(angleDeg) {
    if (!isFiniteNumber(angleDeg)) {
      return { x: 1, y: 0 };
    }
    const rad = (angleDeg * Math.PI) / 180;
    return normalize({ x: Math.cos(rad), y: Math.sin(rad) });
  }

  function directionToAngle(v) {
    const unit = tryNormalize(v);
    if (!unit) {
      return 0;
    }
    const deg = (Math.atan2(unit.y, unit.x) * 180) / Math.PI;
    return (deg + 360) % 360;
  }

  /* ========================================================================
     3. Ray-Bounds Intersection & Beam Propagation
     ======================================================================== */
  /**
   * Computes where a ray P(t) = origin + t * direction (t >= 0) first exits
   * the axis-aligned logical Canvas bounds.
   * Handles horizontal, vertical, diagonal, parallel, and exact corner rays safely.
   * @param {{x: number, y: number}} origin
   * @param {{x: number, y: number}} direction
   * @param {{minX: number, minY: number, maxX: number, maxY: number}} [bounds]
   * @returns {object|null}
   */
  function intersectRayWithBounds(origin, direction, bounds) {
    if (!isFiniteVector(origin)) {
      return null;
    }

    const dir = tryNormalize(direction);
    if (!dir) {
      return null;
    }

    const b = bounds || DEFAULT_BOUNDS;
    const ox = clamp(origin.x, b.minX, b.maxX);
    const oy = clamp(origin.y, b.minY, b.maxY);

    let tx = Infinity;
    let wallX = null;
    if (dir.x > EPSILON) {
      tx = (b.maxX - ox) / dir.x;
      wallX = "right";
    } else if (dir.x < -EPSILON) {
      tx = (b.minX - ox) / dir.x;
      wallX = "left";
    }

    let ty = Infinity;
    let wallY = null;
    if (dir.y > EPSILON) {
      ty = (b.maxY - oy) / dir.y;
      wallY = "bottom";
    } else if (dir.y < -EPSILON) {
      ty = (b.minY - oy) / dir.y;
      wallY = "top";
    }

    // Clamp tiny negative floating errors at exact boundary origins
    if (tx < 0 && tx > -EPSILON) tx = 0;
    if (ty < 0 && ty > -EPSILON) ty = 0;

    const tHit = Math.min(tx, ty);
    if (!Number.isFinite(tHit) || tHit < 0) {
      return null;
    }

    let wall = "bounds";
    let normal = { x: 0, y: 0 };
    const hitCorner = Math.abs(tx - ty) <= 1e-6;

    if (hitCorner) {
      wall = "corner";
      normal = normalize({
        x: dir.x > 0 ? -1 : 1,
        y: dir.y > 0 ? -1 : 1
      });
    } else if (tx < ty) {
      wall = wallX;
      normal = { x: dir.x > 0 ? -1 : 1, y: 0 };
    } else {
      wall = wallY;
      normal = { x: 0, y: dir.y > 0 ? -1 : 1 };
    }

    const endX = clamp(ox + dir.x * tHit, b.minX, b.maxX);
    const endY = clamp(oy + dir.y * tHit, b.minY, b.maxY);

    return {
      hit: true,
      point: { x: endX, y: endY },
      distance: tHit,
      wall: wall,
      normal: normal
    };
  }

  /**
   * Propagates light from a SunlightSource through the logical chamber bounds.
   * Stores segments in a structured array ready for multi-bounce Phase 9 reflections.
   * @param {object} sunlightSource
   * @param {{minX: number, minY: number, maxX: number, maxY: number}} [bounds]
   * @param {object} [options]
   * @returns {Array<object>}
   */
  function propagateBeam(sunlightSource, bounds, options) {
    const segments = [];
    if (!sunlightSource || !sunlightSource.enabled) {
      return segments;
    }

    if (!isFiniteNumber(sunlightSource.x) || !isFiniteNumber(sunlightSource.y)) {
      return segments;
    }

    const dir = tryNormalize(sunlightSource.direction);
    if (!dir) {
      // Zero-length or invalid direction vector: fail safely with no NaN segments
      return segments;
    }

    const b = bounds || DEFAULT_BOUNDS;
    const opts = options || {};
    const maxBounces = typeof opts.maxBounces === "number" ? opts.maxBounces : 1;

    const origin = {
      x: clamp(sunlightSource.x, b.minX, b.maxX),
      y: clamp(sunlightSource.y, b.minY, b.maxY)
    };

    const intensity = isFiniteNumber(sunlightSource.intensity)
      ? clamp(sunlightSource.intensity, 0, 2)
      : 1.0;

    // Phase 7 casts the primary sunlight ray up to the chamber boundary
    if (maxBounces >= 1) {
      const hit = intersectRayWithBounds(origin, dir, b);
      if (hit && hit.hit) {
        const segmentData = {
          start: { x: origin.x, y: origin.y },
          end: { x: hit.point.x, y: hit.point.y },
          direction: { x: dir.x, y: dir.y },
          length: distance(origin, hit.point),
          intensity: intensity,
          bounceIndex: 0,
          hitType: hit.wall,
          hitId: null,
          hitNormal: hit.normal
        };
        segments.push(
          NS.Objects && typeof NS.Objects.createBeamSegment === "function"
            ? NS.Objects.createBeamSegment(segmentData)
            : segmentData
        );
      }
    }

    return segments;
  }

  /* ========================================================================
     4. Optional Mathematical Validation Suite (Disabled unless invoked)
     ======================================================================== */
  function approxEqual(a, b, tol) {
    return Math.abs(a - b) <= (tol || 1e-5);
  }

  function runValidationSuite() {
    const bounds = DEFAULT_BOUNDS;
    const tests = [];

    function record(name, passed, detail) {
      tests.push({ name: name, passed: Boolean(passed), detail: detail || "" });
    }

    // Vector utilities
    const vAdd = add({ x: 3, y: 4 }, { x: 1, y: -2 });
    record("Vector addition", vAdd.x === 4 && vAdd.y === 2);

    const vSub = subtract({ x: 5, y: 7 }, { x: 2, y: 3 });
    record("Vector subtraction", vSub.x === 3 && vSub.y === 4);

    const vScale = scale({ x: 2, y: -3 }, 2.5);
    record("Scalar multiplication", vScale.x === 5 && vScale.y === -7.5);

    record("Vector magnitude (3-4-5)", approxEqual(magnitude({ x: 3, y: 4 }), 5));

    const vNorm = normalize({ x: 3, y: 4 });
    record("Vector normalization", approxEqual(magnitude(vNorm), 1));

    record("Dot product orthogonal", approxEqual(dot({ x: 1, y: 0 }, { x: 0, y: 1 }), 0));
    record("2D Cross product orthogonal", approxEqual(cross({ x: 1, y: 0 }, { x: 0, y: 1 }), 1));
    record("Angle normalization (-45 -> 315)", approxEqual(normalizeAngle(-45), 315));
    record("Distance calculation", approxEqual(distance({ x: 0, y: 0 }, { x: 6, y: 8 }), 10));

    const d90 = angleToDirection(90);
    record("Angle-to-direction (90 deg)", approxEqual(d90.x, 0) && approxEqual(d90.y, 1));
    record("Direction-to-angle (0,1 -> 90)", approxEqual(directionToAngle({ x: 0, y: 1 }), 90));

    // Zero-length & NaN safety
    const zeroNorm = normalize({ x: 0, y: 0 });
    record(
      "Zero-length normalize safety",
      isFiniteVector(zeroNorm) && approxEqual(magnitude(zeroNorm), 1)
    );

    const nanNorm = normalize({ x: NaN, y: Infinity });
    record(
      "NaN/Infinity normalize safety",
      isFiniteVector(nanNorm) && approxEqual(magnitude(nanNorm), 1)
    );

    // Ray intersections: horizontal, vertical, diagonal, corner, invalid
    const hHit = intersectRayWithBounds({ x: 100, y: 200 }, { x: 1, y: 0 }, bounds);
    record(
      "Horizontal right ray -> right wall",
      hHit && hHit.wall === "right" && approxEqual(hHit.point.x, 960) && approxEqual(hHit.point.y, 200)
    );

    const vHit = intersectRayWithBounds({ x: 300, y: 100 }, { x: 0, y: -1 }, bounds);
    record(
      "Vertical up ray -> top wall",
      vHit && vHit.wall === "top" && approxEqual(vHit.point.x, 300) && approxEqual(vHit.point.y, 0)
    );

    const cHit = intersectRayWithBounds({ x: 480, y: 270 }, { x: 960 - 480, y: 540 - 270 }, bounds);
    record(
      "Diagonal ray -> bottom-right corner",
      cHit && cHit.wall === "corner" && approxEqual(cHit.point.x, 960) && approxEqual(cHit.point.y, 540)
    );

    const diagHit = intersectRayWithBounds({ x: 92, y: 72 }, angleToDirection(36), bounds);
    const withinBounds =
      diagHit &&
      diagHit.point.x >= 0 &&
      diagHit.point.x <= 960 &&
      diagHit.point.y >= 0 &&
      diagHit.point.y <= 540;
    record("Diagonal 36 deg ray within 960x540 bounds", withinBounds);

    // Boundary-origin edge cases (ray starting right on left/top edge pointing inward)
    const boundaryStartHit = intersectRayWithBounds({ x: 0, y: 270 }, { x: 1, y: 0 }, bounds);
    record(
      "Boundary-origin ray travels across chamber to right wall",
      boundaryStartHit && boundaryStartHit.wall === "right" && approxEqual(boundaryStartHit.point.x, 960)
    );

    const parallelRayHit = intersectRayWithBounds({ x: 100, y: 200 }, { x: 0, y: 1 }, bounds);
    record(
      "Parallel vertical ray hits bottom wall cleanly",
      parallelRayHit && parallelRayHit.wall === "bottom" && approxEqual(parallelRayHit.point.y, 540)
    );

    const badBeam = propagateBeam({
      x: 92,
      y: 72,
      direction: { x: 0, y: 0 },
      enabled: true
    });
    record("Zero-length direction beam emits 0 safe segments", Array.isArray(badBeam) && badBeam.length === 0);

    const passedCount = tests.filter(function (t) {
      return t.passed;
    }).length;

    return {
      passed: passedCount,
      total: tests.length,
      allPassed: passedCount === tests.length,
      results: tests
    };
  }

  NS.Physics = {
    EPSILON: EPSILON,
    DEFAULT_BOUNDS: DEFAULT_BOUNDS,
    isFiniteNumber: isFiniteNumber,
    isFiniteVector: isFiniteVector,
    clamp: clamp,
    add: add,
    subtract: subtract,
    scale: scale,
    magnitude: magnitude,
    tryNormalize: tryNormalize,
    normalize: normalize,
    dot: dot,
    cross: cross,
    normalizeAngle: normalizeAngle,
    distance: distance,
    angleToDirection: angleToDirection,
    directionToAngle: directionToAngle,
    intersectRayWithBounds: intersectRayWithBounds,
    propagateBeam: propagateBeam,
    runValidationSuite: runValidationSuite
  };
})(window);
