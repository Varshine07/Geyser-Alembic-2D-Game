(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  /**
   * Clamps a numeric value between min and max.
   * @param {number} value
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Checks whether a 2D point lies inside an axis-aligned rectangle.
   * @param {number} px
   * @param {number} py
   * @param {{x: number, y: number, width: number, height: number}} rect
   * @returns {boolean}
   */
  function pointInRect(px, py, rect) {
    if (!rect) return false;
    return (
      px >= rect.x &&
      px <= rect.x + rect.width &&
      py >= rect.y &&
      py <= rect.y + rect.height
    );
  }

  /**
   * Checks whether two axis-aligned rectangles overlap.
   * @param {{x: number, y: number, width: number, height: number}} a
   * @param {{x: number, y: number, width: number, height: number}} b
   * @returns {boolean}
   */
  function rectIntersectsRect(a, b) {
    if (!a || !b) return false;
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  /**
   * Checks whether a 2D point lies inside or on a circle.
   * @param {number} px
   * @param {number} py
   * @param {{x: number, y: number, radius: number}} circle
   * @returns {boolean}
   */
  function pointInCircle(px, py, circle) {
    if (!circle) return false;
    const dx = px - circle.x;
    const dy = py - circle.y;
    return dx * dx + dy * dy <= circle.radius * circle.radius;
  }

  /**
   * Checks whether two circles intersect or touch.
   * @param {{x: number, y: number, radius: number}} a
   * @param {{x: number, y: number, radius: number}} b
   * @returns {boolean}
   */
  function circleIntersectsCircle(a, b) {
    if (!a || !b) return false;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const radii = a.radius + b.radius;
    return dx * dx + dy * dy <= radii * radii;
  }

  /**
   * Checks whether a circle intersects an axis-aligned rectangle.
   * @param {{x: number, y: number, radius: number}} circle
   * @param {{x: number, y: number, width: number, height: number}} rect
   * @returns {boolean}
   */
  function circleIntersectsRect(circle, rect) {
    if (!circle || !rect) return false;
    const closestX = clamp(circle.x, rect.x, rect.x + rect.width);
    const closestY = clamp(circle.y, rect.y, rect.y + rect.height);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    return dx * dx + dy * dy <= circle.radius * circle.radius;
  }

  const Collision = {
    clamp,
    pointInRect,
    rectIntersectsRect,
    pointInCircle,
    circleIntersectsCircle,
    circleIntersectsRect,
  };

  ns.Collision = Collision;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Collision;
  }
})(typeof window !== 'undefined' ? window : globalThis);
