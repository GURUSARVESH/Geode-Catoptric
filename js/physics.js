/*
 * physics.js
 * 2D Vector Mathematics & Quartz-Facet Reflection Physics for G1263 – Geode Catoptric.
 * Phase 7 & 9: Vector utilities, ray-segment intersection, R = D - 2(D·N)N reflection,
 * multi-bounce propagation, and mathematical validation suite.
 *
 * Reflective-Side Rule:
 * Each reflector has tangent T = (cos θ, sin θ) and front normal N = (-sin θ, cos θ).
 * Rays approaching from the front normal side (D · N < -EPSILON) reflect cleanly.
 * Rays striking the rear crystal housing (D · N >= -EPSILON) are absorbed ("reflector-back").
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  const EPSILON = 1e-8;
  const RAY_T_EPSILON = 1e-4;
  const RAY_ORIGIN_OFFSET = 1e-2;
  const DEFAULT_MAX_BOUNCES = 12;
  const DEFAULT_MIN_INTENSITY = 0.05;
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
     3. Reflector Geometry, Ray-Segment Intersection & Reflection Math
     ======================================================================== */
  /**
   * Computes a reflector's effective optical chord endpoints A, B and front normal N.
   * @param {object} reflector
   * @returns {{a: {x: number, y: number}, b: {x: number, y: number}, tangent: {x: number, y: number}, normal: {x: number, y: number}}|null}
   */
  function getReflectorGeometry(reflector) {
    if (!reflector || !isFiniteNumber(reflector.x) || !isFiniteNumber(reflector.y)) {
      return null;
    }
    const width = isFiniteNumber(reflector.width) && reflector.width > 0 ? reflector.width : 88;
    const angleDeg = isFiniteNumber(reflector.angle) ? reflector.angle : 0;
    const rad = (angleDeg * Math.PI) / 180;
    const tx = Math.cos(rad);
    const ty = Math.sin(rad);
    const halfW = width * 0.5;

    return {
      a: { x: reflector.x - tx * halfW, y: reflector.y - ty * halfW },
      b: { x: reflector.x + tx * halfW, y: reflector.y + ty * halfW },
      tangent: { x: tx, y: ty },
      normal: { x: -ty, y: tx }
    };
  }

  /**
   * Computes mathematical reflection R = D - 2(D · N)N.
   * @param {{x: number, y: number}} incomingDir
   * @param {{x: number, y: number}} surfaceNormal
   * @returns {{x: number, y: number}|null}
   */
  function reflectVector(incomingDir, surfaceNormal) {
    const d = tryNormalize(incomingDir);
    const n = tryNormalize(surfaceNormal);
    if (!d || !n) {
      return null;
    }
    const dDotN = dot(d, n);
    const rx = d.x - 2 * dDotN * n.x;
    const ry = d.y - 2 * dDotN * n.y;
    return tryNormalize({ x: rx, y: ry });
  }

  /**
   * Intersects ray P(t) = origin + t * direction (t > RAY_T_EPSILON) with segment AB.
   * Handles parallel rays cleanly and ignores intersections behind the origin.
   * @param {{x: number, y: number}} origin
   * @param {{x: number, y: number}} direction
   * @param {{x: number, y: number}} segA
   * @param {{x: number, y: number}} segB
   * @returns {{hit: boolean, point: {x: number, y: number}, distance: number, u: number}|null}
   */
  function intersectRayWithSegment(origin, direction, segA, segB) {
    if (!isFiniteVector(origin) || !isFiniteVector(segA) || !isFiniteVector(segB)) {
      return null;
    }
    const dir = tryNormalize(direction);
    if (!dir) {
      return null;
    }

    const segVec = subtract(segB, segA);
    const denom = cross(dir, segVec);

    // Parallel or collinear ray/segment
    if (Math.abs(denom) <= EPSILON) {
      return null;
    }

    const q = subtract(segA, origin);
    const t = cross(q, segVec) / denom;
    const u = cross(q, dir) / denom;

    if (!Number.isFinite(t) || !Number.isFinite(u)) {
      return null;
    }
    if (t <= RAY_T_EPSILON || u < -1e-6 || u > 1 + 1e-6) {
      return null;
    }

    const clampedU = clamp(u, 0, 1);
    return {
      hit: true,
      point: {
        x: origin.x + dir.x * t,
        y: origin.y + dir.y * t
      },
      distance: t,
      u: clampedU
    };
  }

  /**
   * Shortest Euclidean distance from point P to line segment AB.
   * @param {{x: number, y: number}} p
   * @param {{x: number, y: number}} a
   * @param {{x: number, y: number}} b
   * @returns {number}
   */
  function distancePointToSegment(p, a, b) {
    if (!isFiniteVector(p) || !isFiniteVector(a) || !isFiniteVector(b)) {
      return Infinity;
    }
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq <= EPSILON) {
      return distance(p, a);
    }
    const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq, 0, 1);
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
  }

  /**
   * Shortest angular difference in degrees [0, 180] between two angles.
   * @param {number} aDeg
   * @param {number} bDeg
   * @returns {number}
   */
  function angularDifference(aDeg, bDeg) {
    const diff = Math.abs(normalizeAngle(aDeg) - normalizeAngle(bDeg));
    return diff > 180 ? 360 - diff : diff;
  }

  /**
   * Intersects ray P(t) = origin + t * direction with circle (center, radius).
   * Returns entry distance along the ray and core projection point inside the circle.
   * @param {{x: number, y: number}} origin
   * @param {{x: number, y: number}} direction
   * @param {{x: number, y: number}} center
   * @param {number} radius
   * @returns {object|null}
   */
  function intersectRayWithCircle(origin, direction, center, radius) {
    if (!isFiniteVector(origin) || !isFiniteVector(center) || !isFiniteNumber(radius) || radius <= 0) {
      return null;
    }
    const dir = tryNormalize(direction);
    if (!dir) {
      return null;
    }

    const m = subtract(origin, center);
    const b = dot(m, dir);
    const c = dot(m, m) - radius * radius;

    // Origin outside circle and ray pointing away
    if (c > 0 && b > 0) {
      return null;
    }

    const disc = b * b - c;
    if (disc < 0) {
      return null;
    }

    const sqrtDisc = Math.sqrt(disc);
    const tEntry = -b - sqrtDisc;
    const tExit = -b + sqrtDisc;
    if (tExit <= RAY_T_EPSILON) {
      return null;
    }

    // Closest point to circle center along forward ray (lies inside circle)
    const tClosest = Math.max(-b, RAY_T_EPSILON);
    const tHit = tEntry > RAY_T_EPSILON ? tEntry : tClosest;
    const perpDist = Math.abs(cross(subtract(center, origin), dir));

    return {
      hit: true,
      distance: tHit,
      coreDistance: tClosest,
      point: {
        x: origin.x + dir.x * tClosest,
        y: origin.y + dir.y * tClosest
      },
      entryPoint: {
        x: origin.x + dir.x * tHit,
        y: origin.y + dir.y * tHit
      },
      perpDistance: perpDist
    };
  }

  /**
   * Finds the nearest valid intersection along a ray against bounds, reflectors,
   * absorbing receivers, and active resonant crystal shards.
   * @param {{x: number, y: number}} origin
   * @param {{x: number, y: number}} direction
   * @param {{minX: number, minY: number, maxX: number, maxY: number}} bounds
   * @param {Array<object>} reflectors
   * @param {Array<object>} [receivers]
   * @param {Array<object>} [shards]
   * @returns {object|null}
   */
  function findNearestIntersection(origin, direction, bounds, reflectors, receivers, shards) {
    const boundsHit = intersectRayWithBounds(origin, direction, bounds);
    if (!boundsHit) {
      return null;
    }

    let bestHit = {
      hitType: boundsHit.wall,
      hitId: null,
      point: boundsHit.point,
      distance: boundsHit.distance,
      normal: boundsHit.normal,
      reflector: null,
      receiver: null,
      shard: null
    };

    if (reflectors && reflectors.length > 0) {
      for (let i = 0; i < reflectors.length; i += 1) {
        const ref = reflectors[i];
        const geom = getReflectorGeometry(ref);
        if (!geom) {
          continue;
        }

        const segHit = intersectRayWithSegment(origin, direction, geom.a, geom.b);
        if (segHit && segHit.distance < bestHit.distance) {
          const isFrontFace = dot(direction, geom.normal) < -EPSILON;
          bestHit = {
            hitType: isFrontFace ? "reflector" : "reflector-back",
            hitId: ref.id,
            point: segHit.point,
            distance: segHit.distance,
            normal: geom.normal,
            reflector: ref,
            receiver: null,
            shard: null
          };
        }
      }
    }

    if (receivers && receivers.length > 0) {
      for (let i = 0; i < receivers.length; i += 1) {
        const rec = receivers[i];
        if (!rec || rec.absorbsBeam === false) {
          continue;
        }

        const circleHit = intersectRayWithCircle(origin, direction, { x: rec.x, y: rec.y }, rec.radius);
        if (circleHit && circleHit.distance < bestHit.distance) {
          bestHit = {
            hitType: "receiver",
            hitId: rec.id,
            point: circleHit.point,
            distance: circleHit.distance,
            normal: normalize(subtract(origin, { x: rec.x, y: rec.y })),
            reflector: null,
            receiver: rec,
            shard: null
          };
        }
      }
    }

    if (shards && shards.length > 0) {
      for (let i = 0; i < shards.length; i += 1) {
        const shard = shards[i];
        if (!shard || shard.active === false) {
          continue;
        }

        const shardHit = intersectRayWithCircle(origin, direction, { x: shard.x, y: shard.y }, shard.radius);
        if (shardHit && shardHit.distance < bestHit.distance) {
          bestHit = {
            hitType: "shard",
            hitId: shard.id,
            point: shardHit.entryPoint,
            distance: shardHit.distance,
            normal: normalize(subtract(shardHit.entryPoint, { x: shard.x, y: shard.y })),
            reflector: null,
            receiver: null,
            shard: shard
          };
        }
      }
    }

    return bestHit;
  }

  /**
   * Evaluates all solar receivers geometrically against the propagated beam segments.
   * Updates active, exactMatch, and closestDistance without relying on frame counters.
   * @param {Array<object>} receivers
   * @param {Array<object>} beamSegments
   * @returns {{activatedCount: number, totalCount: number, exactCount: number, allReceiversActivated: boolean}}
   */
  function evaluateReceivers(receivers, beamSegments) {
    if (!Array.isArray(receivers) || receivers.length === 0) {
      return {
        activatedCount: 0,
        totalCount: 0,
        exactCount: 0,
        allReceiversActivated: false
      };
    }

    let activatedCount = 0;
    let exactCount = 0;
    const segments = Array.isArray(beamSegments) ? beamSegments : [];

    for (let i = 0; i < receivers.length; i += 1) {
      const rec = receivers[i];
      rec.active = false;
      rec.exactMatch = false;
      rec.closestDistance = Infinity;

      const center = { x: rec.x, y: rec.y };
      const reqIntensity = isFiniteNumber(rec.requiredIntensity) ? rec.requiredIntensity : 0.4;
      const exactTol = isFiniteNumber(rec.exactTolerance) ? rec.exactTolerance : 4.5;

      for (let s = 0; s < segments.length; s += 1) {
        const seg = segments[s];
        if (!seg || seg.intensity < reqIntensity) {
          continue;
        }

        const dist = distancePointToSegment(center, seg.start, seg.end);
        if (dist <= rec.radius) {
          rec.active = true;
          if (dist < rec.closestDistance) {
            rec.closestDistance = dist;
          }

          let angleOk = true;
          if (isFiniteNumber(rec.requiredAngle)) {
            const incomingAngle = directionToAngle(seg.direction);
            const angleTol = isFiniteNumber(rec.directionTolerance) ? rec.directionTolerance : 8;
            angleOk = angularDifference(incomingAngle, rec.requiredAngle) <= angleTol;
          }

          if (dist <= exactTol && angleOk) {
            rec.exactMatch = true;
          }
        }
      }

      if (rec.active) {
        activatedCount += 1;
      }
      if (rec.exactMatch) {
        exactCount += 1;
      }
    }

    return {
      activatedCount: activatedCount,
      totalCount: receivers.length,
      exactCount: exactCount,
      allReceiversActivated: activatedCount === receivers.length
    };
  }

  /* ========================================================================
     4. Ray-Bounds Intersection & Multi-Bounce Beam Propagation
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
   * Propagates light from a SunlightSource across reflectors up to chamber bounds.
   * Enforces maxBounces, minIntensity, epsilon self-hit offsets, and finite coordinates.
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

    let currentDir = tryNormalize(sunlightSource.direction);
    if (!currentDir) {
      // Zero-length or invalid direction vector: fail safely with no NaN segments
      return segments;
    }

    const b = bounds || DEFAULT_BOUNDS;
    const opts = options || {};
    const reflectors = Array.isArray(opts.reflectors) ? opts.reflectors : [];
    const receivers = Array.isArray(opts.receivers) ? opts.receivers : [];
    const shards = Array.isArray(opts.shards) ? opts.shards : [];

    for (let s = 0; s < shards.length; s += 1) {
      if (shards[s]) {
        shards[s].blocking = false;
      }
    }

    const maxBounces =
      typeof opts.maxBounces === "number" && opts.maxBounces >= 1
        ? Math.floor(opts.maxBounces)
        : DEFAULT_MAX_BOUNCES;
    const minIntensity =
      typeof opts.minIntensity === "number" && opts.minIntensity > 0
        ? opts.minIntensity
        : DEFAULT_MIN_INTENSITY;

    let currentOrigin = {
      x: clamp(sunlightSource.x, b.minX, b.maxX),
      y: clamp(sunlightSource.y, b.minY, b.maxY)
    };

    let currentIntensity = isFiniteNumber(sunlightSource.intensity)
      ? clamp(sunlightSource.intensity, 0, 2)
      : 1.0;

    for (let bounce = 0; bounce < maxBounces; bounce += 1) {
      if (currentIntensity < minIntensity) {
        break;
      }

      const hit = findNearestIntersection(currentOrigin, currentDir, b, reflectors, receivers, shards);
      if (!hit || !isFiniteVector(hit.point)) {
        break;
      }

      if (hit.hitType === "shard" && hit.shard) {
        hit.shard.blocking = true;
      }

      const endPoint = {
        x: clamp(hit.point.x, b.minX, b.maxX),
        y: clamp(hit.point.y, b.minY, b.maxY)
      };

      const segmentData = {
        start: { x: currentOrigin.x, y: currentOrigin.y },
        end: endPoint,
        direction: { x: currentDir.x, y: currentDir.y },
        length: distance(currentOrigin, endPoint),
        intensity: currentIntensity,
        bounceIndex: bounce,
        hitType: hit.hitType,
        hitId: hit.hitId,
        hitNormal: hit.normal
      };

      segments.push(
        NS.Objects && typeof NS.Objects.createBeamSegment === "function"
          ? NS.Objects.createBeamSegment(segmentData)
          : segmentData
      );

      if (hit.hitType !== "reflector" || !hit.reflector) {
        break;
      }

      const reflectedDir = reflectVector(currentDir, hit.normal);
      if (!reflectedDir) {
        break;
      }

      const reflectivity = isFiniteNumber(hit.reflector.reflectivity)
        ? clamp(hit.reflector.reflectivity, 0, 1)
        : 0.96;

      currentIntensity *= reflectivity;
      currentOrigin = {
        x: clamp(endPoint.x + reflectedDir.x * RAY_ORIGIN_OFFSET, b.minX, b.maxX),
        y: clamp(endPoint.y + reflectedDir.y * RAY_ORIGIN_OFFSET, b.minY, b.maxY)
      };
      currentDir = reflectedDir;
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

    // Phase 9 reflection & multi-bounce validation
    const hReflect = reflectVector({ x: 0.6, y: 0.8 }, { x: 0, y: -1 });
    record(
      "Horizontal mirror reflection (R = D - 2(D.N)N)",
      hReflect && approxEqual(hReflect.x, 0.6) && approxEqual(hReflect.y, -0.8)
    );

    const vReflect = reflectVector({ x: 1, y: 0 }, { x: -1, y: 0 });
    record(
      "Vertical mirror head-on reflection",
      vReflect && approxEqual(vReflect.x, -1) && approxEqual(vReflect.y, 0)
    );

    const r45 = reflectVector({ x: 1, y: 0 }, normalize({ x: -1, y: 1 }));
    record(
      "45-degree mirror turns +X beam to +Y",
      r45 && approxEqual(r45.x, 0) && approxEqual(r45.y, 1)
    );

    const parallelSeg = intersectRayWithSegment(
      { x: 0, y: 100 },
      { x: 1, y: 0 },
      { x: 200, y: 200 },
      { x: 400, y: 200 }
    );
    record("Parallel ray-segment returns null", parallelSeg === null);

    // Multi-bounce test across 2 angled reflectors
    const srcMulti = { x: 100, y: 120, direction: { x: 1, y: 0 }, intensity: 1, enabled: true };
    const twoMirrors = [
      { id: "m1", x: 420, y: 120, width: 88, angle: 45, reflectivity: 0.95 },
      { id: "m2", x: 420, y: 400, width: 88, angle: 225, reflectivity: 0.95 }
    ];
    const multiSegs = propagateBeam(srcMulti, bounds, { reflectors: twoMirrors, maxBounces: 8 });
    record(
      "Multi-bounce 45->225 hits right wall at y=400",
      multiSegs.length === 3 &&
        multiSegs[0].hitId === "m1" &&
        multiSegs[1].hitId === "m2" &&
        approxEqual(multiSegs[2].end.x, 960, 1e-2) &&
        approxEqual(multiSegs[2].end.y, 400, 1e-2)
    );

    // Nearest intersection test (two reflectors in path -> closer one wins)
    const twoInline = [
      { id: "far", x: 600, y: 120, width: 80, angle: 45, reflectivity: 1 },
      { id: "near", x: 300, y: 120, width: 80, angle: 45, reflectivity: 1 }
    ];
    const nearestSegs = propagateBeam(srcMulti, bounds, { reflectors: twoInline, maxBounces: 4 });
    record("Nearest reflector intersection wins", nearestSegs.length >= 1 && nearestSegs[0].hitId === "near");

    // Infinite-loop protection: two facing vertical mirrors bounce and cap at maxBounces
    const facingMirrors = [
      { id: "leftM", x: 200, y: 200, width: 100, angle: -90, reflectivity: 1 },
      { id: "rightM", x: 600, y: 200, width: 100, angle: 90, reflectivity: 1 }
    ];
    const loopSrc = { x: 400, y: 200, direction: { x: 1, y: 0 }, intensity: 1, enabled: true };
    const cappedSegs = propagateBeam(loopSrc, bounds, { reflectors: facingMirrors, maxBounces: 5 });
    record("Infinite-loop protection caps segments at maxBounces=5", cappedSegs.length === 5);

    // Phase 10 receiver intersection & exact-match validation
    const rxDirect = {
      id: "rx-direct",
      x: 760,
      y: 400,
      radius: 22,
      requiredIntensity: 0.4,
      exactTolerance: 4,
      absorbsBeam: true
    };
    const rxNear = {
      id: "rx-near",
      x: 760,
      y: 414,
      radius: 22,
      requiredIntensity: 0.4,
      exactTolerance: 4,
      absorbsBeam: true
    };
    const rxMiss = {
      id: "rx-miss",
      x: 760,
      y: 460,
      radius: 22,
      requiredIntensity: 0.4,
      exactTolerance: 4,
      absorbsBeam: true
    };
    const rxLowInt = {
      id: "rx-low",
      x: 760,
      y: 400,
      radius: 22,
      requiredIntensity: 0.99,
      exactTolerance: 4,
      absorbsBeam: true
    };

    const solvedSegs = propagateBeam(srcMulti, bounds, {
      reflectors: twoMirrors,
      receivers: [rxDirect],
      maxBounces: 8
    });
    const evalDirect = evaluateReceivers([rxDirect], solvedSegs);
    record(
      "Direct hit activates receiver with exactMatch",
      evalDirect.allReceiversActivated && rxDirect.active && rxDirect.exactMatch
    );

    const evalNear = evaluateReceivers([rxNear], multiSegs);
    record(
      "Off-center hit activates receiver without exactMatch",
      evalNear.activatedCount === 1 && rxNear.active && !rxNear.exactMatch
    );

    const evalMiss = evaluateReceivers([rxMiss], multiSegs);
    record("Miss leaves receiver inactive", evalMiss.activatedCount === 0 && !rxMiss.active);

    const evalLow = evaluateReceivers([rxLowInt], multiSegs);
    record("Insufficient intensity does not activate receiver", evalLow.activatedCount === 0 && !rxLowInt.active);

    // Phase 14 resonant shard obstruction test
    const blockingShard = { id: "s1", x: 560, y: 400, radius: 18, active: true, blocking: false };
    const blockedSegs = propagateBeam(srcMulti, bounds, {
      reflectors: twoMirrors,
      receivers: [rxDirect],
      shards: [blockingShard],
      maxBounces: 8
    });
    const evalBlocked = evaluateReceivers([rxDirect], blockedSegs);
    record(
      "Resonant shard blocks beam before downstream receiver",
      blockingShard.blocking && !evalBlocked.allReceiversActivated && blockedSegs[blockedSegs.length - 1].hitType === "shard"
    );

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
    getReflectorGeometry: getReflectorGeometry,
    reflectVector: reflectVector,
    intersectRayWithSegment: intersectRayWithSegment,
    intersectRayWithCircle: intersectRayWithCircle,
    distancePointToSegment: distancePointToSegment,
    angularDifference: angularDifference,
    findNearestIntersection: findNearestIntersection,
    evaluateReceivers: evaluateReceivers,
    propagateBeam: propagateBeam,
    runValidationSuite: runValidationSuite
  };
})(window);
