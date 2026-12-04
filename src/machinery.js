(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const clamp = Collision.clamp;

  /**
   * Evaluates a point along a quadratic Bezier curve p0 -> p1 -> p2 at parameter t in [0,1].
   */
  function quadPoint(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    };
  }

  /**
   * Evaluates the unit tangent vector along a quadratic Bezier curve at t.
   */
  function quadTangentAngle(p0, p1, p2, t) {
    const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    return Math.atan2(dy, dx);
  }

  /**
   * Draws a small riveted brass/silver flange collar perpendicular to a pipe angle.
   */
  function drawFlangeCollar(ctx, x, y, angle, width, isSilver, blocked) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = blocked ? '#7f1d1d' : isSilver ? '#94a3b8' : '#b45309';
    ctx.strokeStyle = blocked ? '#fca5a5' : isSilver ? '#e2e8f0' : '#fde68a';
    ctx.lineWidth = 1.6;
    HUD.roundRect(ctx, -4, -width * 0.5, 8, width, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -width * 0.28, 1.3, 0, Math.PI * 2);
    ctx.arc(0, width * 0.28, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a single curved copper pipe segment with metallic highlight, support brackets,
   * glass inspection window, and animated flowing steam wisps.
   */
  function drawPipeSegment(ctx, p0, p1, p2, opts) {
    const { isActive, blocked, flow, pressure, overheating, time, steamColor, isBeta } = opts;
    const outerW = isActive ? 16 : 11;
    const innerW = isActive ? 10 : 6;

    // 1. Drop shadow
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + 4);
    ctx.quadraticCurveTo(p1.x, p1.y + 4, p2.x, p2.y + 4);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = outerW + 2;
    ctx.stroke();

    // 2. Dark cartoon ink outline
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    ctx.strokeStyle = '#1a0f08';
    ctx.lineWidth = outerW + 3;
    ctx.stroke();

    // 3. Copper or silver-bronze casing
    ctx.strokeStyle = blocked
      ? '#7f1d1d'
      : isActive
        ? isBeta
          ? '#64748b'
          : '#b45309'
        : '#334155';
    ctx.lineWidth = outerW;
    ctx.stroke();

    // 4. Specular metallic pipe ridge
    ctx.strokeStyle = blocked
      ? '#f87171'
      : isActive
        ? isBeta
          ? 'rgba(226, 232, 240, 0.6)'
          : 'rgba(253, 230, 138, 0.65)'
        : 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = isActive ? 3.2 : 1.8;
    ctx.stroke();

    // 5. Glass Inspection Sight-Tube Window at t = [0.34 .. 0.66]
    const wStart = quadPoint(p0, p1, p2, 0.34);
    const wMid = quadPoint(p0, p1, p2, 0.5);
    const wEnd = quadPoint(p0, p1, p2, 0.66);
    const angStart = quadTangentAngle(p0, p1, p2, 0.34);
    const angEnd = quadTangentAngle(p0, p1, p2, 0.66);

    ctx.beginPath();
    ctx.moveTo(wStart.x, wStart.y);
    ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
    ctx.strokeStyle = 'rgba(10, 22, 38, 0.92)';
    ctx.lineWidth = innerW + 2;
    ctx.stroke();

    ctx.strokeStyle = blocked ? 'rgba(239, 68, 68, 0.55)' : 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = innerW;
    ctx.stroke();

    // Animated steam pulses rushing through the sight-tube & pipe
    if (!blocked && isActive && flow > 4) {
      const speed = 0.65 + (flow / 100) * 1.45 + (pressure / 120) * 0.4;
      const pulseCol = overheating ? '#fb923c' : steamColor;
      const dotCount = 4;
      for (let i = 0; i < dotCount; i++) {
        const t = (time * speed + i / dotCount) % 1;
        const pt = quadPoint(p0, p1, p2, t);
        const inGlass = t >= 0.33 && t <= 0.67;
        ctx.fillStyle = inGlass ? '#ffffff' : pulseCol;
        ctx.globalAlpha = inGlass ? 0.92 : 0.7;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, inGlass ? 3.8 + (flow / 100) * 1.6 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glowing energy core inside glass sight section
      ctx.beginPath();
      ctx.moveTo(wStart.x, wStart.y);
      ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
      ctx.strokeStyle = pulseCol;
      ctx.globalAlpha = 0.25 + (flow / 100) * 0.35;
      ctx.lineWidth = innerW - 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (blocked) {
      // Blocked hazard bars inside glass window
      ctx.beginPath();
      ctx.moveTo(wStart.x, wStart.y);
      ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Bolted flanges framing the glass inspection section
    drawFlangeCollar(ctx, wStart.x, wStart.y, angStart, outerW + 6, isBeta, blocked);
    drawFlangeCollar(ctx, wEnd.x, wEnd.y, angEnd, outerW + 6, isBeta, blocked);

    // Directional flow chevron near t=0.22
    if (isActive && !blocked && flow > 4) {
      const chPt = quadPoint(p0, p1, p2, 0.22);
      const chAng = quadTangentAngle(p0, p1, p2, 0.22);
      ctx.save();
      ctx.translate(chPt.x, chPt.y);
      ctx.rotate(chAng);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(3, 0);
      ctx.lineTo(-4, 4);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Renders the full curved, bolted, animated geothermal pipe network and pressure valve junctions.
   */
  function renderPipeNetwork(ctx, state) {
    const time = state.elapsedTime;
    const cfg = state.levelConfig;
    const isErupting = state.eruptionPhase === 'ERUPTING';

    // Draw inactive routes first so active routes layer cleanly on top
    const orderedRoutes = [...state.routes].sort((a, b) => {
      const ma = state.machines.find((m) => m.id === a.machineId);
      const mb = state.machines.find((m) => m.id === b.machineId);
      const aAct = ma && ma.activeRouteId === a.id ? 1 : 0;
      const bAct = mb && mb.activeRouteId === b.id ? 1 : 0;
      return aAct - bAct;
    });

    orderedRoutes.forEach((route, rIdx) => {
      const geyser = state.geysers.find((g) => g.id === route.geyserId);
      const machine = state.machines.find((m) => m.id === route.machineId);
      if (!geyser || !machine) return;

      const mIdx = state.machines.indexOf(machine);
      const isBeta = mIdx % 2 === 1;
      const isActive = machine.activeRouteId === route.id;
      const highPressure = machine.steamPressure > cfg.sweetPressureMax || isErupting;
      const vib = isActive && !route.blocked && highPressure ? Math.sin(time * 46 + rIdx) * 1.4 : 0;

      const pStart = { x: geyser.x + vib, y: geyser.y - 16 };
      const pValve = { x: route.valveX + vib, y: route.valveY };
      const pEnd = {
        x: machine.x + machine.width * 0.28 + vib,
        y: machine.y + machine.height - 6,
      };

      // Curved control points creating graceful S-bends
      const ctrl1 = {
        x: (pStart.x + pValve.x) * 0.5 + (pValve.x - pStart.x) * 0.25,
        y: pStart.y - 36,
      };
      const ctrl2 = {
        x: (pValve.x + pEnd.x) * 0.5 - (pEnd.x - pValve.x) * 0.2,
        y: (pValve.y + pEnd.y) * 0.5 + 18,
      };

      const segOpts = {
        isActive,
        blocked: route.blocked,
        flow: machine.steamFlow,
        pressure: machine.steamPressure,
        overheating: machine.overheating,
        time,
        steamColor: isBeta ? '#38bdf8' : '#34d399',
        isBeta,
      };

      drawPipeSegment(ctx, pStart, ctrl1, pValve, segOpts);
      drawPipeSegment(ctx, pValve, ctrl2, pEnd, segOpts);

      // End flange collars at geyser manifold and machine intake
      drawFlangeCollar(ctx, pStart.x, pStart.y - 4, -Math.PI / 2, 22, isBeta, route.blocked);
      drawFlangeCollar(ctx, pEnd.x, pEnd.y + 2, -Math.PI / 2, 22, isBeta, route.blocked);

      // Ornate Junction Valve Assembly at (valveX, valveY)
      const multiRoute = state.routes.filter((r) => r.machineId === machine.id).length > 1;
      ctx.save();
      ctx.translate(pValve.x, pValve.y);

      // Bolted octagonal bronze mounting plate
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 1.8;
      HUD.roundRect(ctx, -20, -20, 40, 40, 9);
      ctx.fill();
      ctx.stroke();

      // Corner mounting bolts
      ctx.fillStyle = '#fde68a';
      [
        [-14, -14],
        [14, -14],
        [-14, 14],
        [14, 14],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Outer valve housing ring
      ctx.beginPath();
      ctx.arc(0, 0, route.valveRadius, 0, Math.PI * 2);
      ctx.fillStyle = route.blocked
        ? '#991b1b'
        : isActive
          ? isBeta
            ? '#0e7490'
            : '#065f46'
          : '#1e293b';
      ctx.fill();
      ctx.lineWidth = isActive ? 3.2 : 2.2;
      ctx.strokeStyle = route.blocked
        ? '#f87171'
        : isActive
          ? isBeta
            ? '#67e8f9'
            : '#6ee7b7'
          : '#d4a359';
      ctx.stroke();

      // 6-spoked rotating handwheel
      const spin = isActive && !route.blocked ? time * (0.4 + machine.steamFlow * 0.05) : 0;
      ctx.save();
      ctx.rotate(spin);
      ctx.strokeStyle = route.blocked ? '#fecaca' : '#fde68a';
      ctx.lineWidth = 2.6;
      for (let s = 0; s < 6; s++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(route.valveRadius - 4, 0);
        ctx.stroke();
      }
      ctx.fillStyle = route.blocked ? '#ef4444' : '#fde68a';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Blocked Emergency Clamp Jaws + Flashing Hazard Light
      if (route.blocked) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-14, -14);
        ctx.lineTo(14, 14);
        ctx.moveTo(14, -14);
        ctx.lineTo(-14, 14);
        ctx.stroke();
      }

      ctx.restore();

      // Valve Status Badge
      if (route.blocked) {
        ctx.save();
        HUD.roundRect(ctx, pValve.x - 34, pValve.y - 42, 68, 18, 5);
        ctx.fillStyle = 'rgba(127, 29, 29, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BLOCKED', pValve.x, pValve.y - 29);
        ctx.restore();
      } else if (multiRoute) {
        ctx.save();
        HUD.roundRect(ctx, pValve.x - 24, pValve.y + 23, 48, 16, 5);
        ctx.fillStyle = 'rgba(10, 20, 36, 0.9)';
        ctx.fill();
        ctx.strokeStyle = isActive ? '#5ce1e6' : 'rgba(212, 163, 89, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = isActive ? '#67e8f9' : '#cbd5e1';
        ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isActive ? 'OPEN' : 'SWAP', pValve.x, pValve.y + 34);
        ctx.restore();
      }
    });
  }

  /**
   * Renders sculpted stone & brass geothermal steam catchers at each geyser vent.
   */
  function renderGeothermalVents(ctx, state) {
    const erupting = state.eruptionPhase === 'ERUPTING';
    const theme = (state.levelConfig && state.levelConfig.theme) || 'emerald';
    state.geysers.forEach((g) => {
      ctx.save();
      const pulse = 1 + Math.sin(state.elapsedTime * 4 + g.phaseOffset) * 0.14;
      const aura = ctx.createRadialGradient(g.x, g.y - 6, 4, g.x, g.y - 6, g.radius * 2.2 * pulse);
      const auraCol = erupting
        ? 'rgba(251, 146, 60, 0.68)'
        : theme === 'eternal'
          ? 'rgba(250, 204, 21, 0.58)'
          : 'rgba(92, 225, 230, 0.48)';
      aura.addColorStop(0, auraCol);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(g.x, g.y - 6, g.radius * 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Layered volcanic/mineral crater
      const rockGrad = ctx.createLinearGradient(g.x - g.radius, g.y - 18, g.x + g.radius, g.y + 18);
      if (theme === 'inferno') {
        rockGrad.addColorStop(0, '#572219');
        rockGrad.addColorStop(1, '#2a0e0a');
      } else {
        rockGrad.addColorStop(0, '#3f4f63');
        rockGrad.addColorStop(1, '#111c2d');
      }
      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = theme === 'eternal' ? '#facc15' : '#94a3b8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(g.x - g.radius * 1.48, g.y + 18);
      ctx.lineTo(g.x - g.radius * 1.05, g.y + 1);
      ctx.lineTo(g.x - g.radius * 0.68, g.y - 17);
      ctx.lineTo(g.x + g.radius * 0.68, g.y - 17);
      ctx.lineTo(g.x + g.radius * 1.05, g.y + 1);
      ctx.lineTo(g.x + g.radius * 1.48, g.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brass geothermal intake collar bolted around crater rim
      HUD.roundRect(ctx, g.x - g.radius * 0.72, g.y - 18, g.radius * 1.44, 8, 3);
      ctx.fillStyle = '#b45309';
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Glowing throat
      ctx.fillStyle = erupting ? '#fb923c' : theme === 'eternal' ? '#fde047' : '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(g.x, g.y - 14, g.radius * 0.56, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nameplate
      HUD.roundRect(ctx, g.x - 68, g.y + 22, 136, 20, 6);
      ctx.fillStyle = 'rgba(8, 16, 28, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${g.name} (${Math.round(g.currentPressure)} PSI)`, g.x, g.y + 35);
      ctx.restore();
    });
  }

  /**
   * Renders one unified steampunk fantasy Alembic machine (Alpha vs Beta architecture).
   */
  function renderSingleMachine(ctx, m, idx, state) {
    const cfg = state.levelConfig;
    const time = state.elapsedTime;
    const isBeta = idx % 2 === 1; // Distinct architecture for Beta / IV vs Alpha / Gamma / I / III

    ctx.save();
    const vibX = m.overheating
      ? (Math.random() - 0.5) * 4.5
      : m.steamPressure > cfg.sweetPressureMax
        ? Math.sin(time * 42 + idx) * 1.2
        : 0;
    const vibY = m.overheating ? (Math.random() - 0.5) * 4.5 : 0;
    ctx.translate(vibX, vibY);

    const x = m.x;
    const y = m.y;
    const w = m.width;
    const h = m.height;
    const tempColor = HUD.getTempColor(m.temperature, cfg);

    // Selection & Overheat Halo
    if (m.selected) {
      HUD.roundRect(ctx, x - 10, y - 10, w + 20, h + 20, 18);
      ctx.fillStyle = isBeta ? 'rgba(56, 189, 248, 0.08)' : 'rgba(52, 211, 153, 0.08)';
      ctx.fill();
      ctx.strokeStyle = m.overheating ? '#ef4444' : isBeta ? '#38bdf8' : '#34d399';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else if (m.overheating) {
      HUD.roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 16);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    if (m.flashTimer > 0) {
      HUD.roundRect(ctx, x - 9, y - 9, w + 18, h + 18, 16);
      ctx.fillStyle =
        m.lastBatchStatus === 'PURE'
          ? `rgba(192, 132, 252, ${m.flashTimer * 0.4})`
          : `rgba(250, 204, 21, ${m.flashTimer * 0.25})`;
      ctx.fill();
    }

    // Soft cast shadow
    HUD.roundRect(ctx, x + 8, y + h * 0.62, w - 12, h * 0.42, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();

    // =========================================================================
    // A. MAIN FURNACE (Distinct Copper-Gold Alpha vs Silver-Bronze Beta)
    // =========================================================================
    const fx0 = x + 6;
    const fy0 = y + h * 0.61;
    const fw = w - 12;
    const fh = h * 0.36;

    // Curved mechanical pedestal feet
    ctx.fillStyle = isBeta ? '#334155' : '#451a03';
    ctx.strokeStyle = isBeta ? '#cbd5e1' : '#fde68a';
    ctx.lineWidth = 1.8;
    HUD.roundRect(ctx, x + 14, y + h * 0.92, 20, 12, 5);
    ctx.fill();
    ctx.stroke();
    HUD.roundRect(ctx, x + w - 34, y + h * 0.92, 20, 12, 5);
    ctx.fill();
    ctx.stroke();

    // Furnace body
    HUD.roundRect(ctx, fx0, fy0, fw, fh, 12);
    const bodyGrad = ctx.createLinearGradient(fx0, fy0, fx0 + fw, fy0 + fh);
    if (isBeta) {
      bodyGrad.addColorStop(0, '#94a3b8');
      bodyGrad.addColorStop(0.4, '#475569');
      bodyGrad.addColorStop(0.8, '#78350f');
      bodyGrad.addColorStop(1, '#1e293b');
    } else {
      bodyGrad.addColorStop(0, '#f3c677');
      bodyGrad.addColorStop(0.35, '#b45309');
      bodyGrad.addColorStop(0.75, '#78350f');
      bodyGrad.addColorStop(1, '#451a03');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = isBeta ? '#e2e8f0' : '#fde68a';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Armor trim bands & rivets
    ctx.strokeStyle = isBeta ? '#cbd5e1' : '#fde68a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(fx0 + 4, fy0 + 9);
    ctx.lineTo(fx0 + fw - 4, fy0 + 9);
    ctx.stroke();
    ctx.fillStyle = isBeta ? '#e2e8f0' : '#fef08a';
    for (let rx = fx0 + 12; rx < fx0 + fw - 10; rx += 22) {
      ctx.beginPath();
      ctx.arc(rx, fy0 + 5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central Glowing Furnace Firebox Window with iron grate bars & flickering flames
    const winW = fw * 0.28;
    const winH = fh * 0.48;
    const winX = fx0 + fw * 0.34;
    const winY = fy0 + fh * 0.38;
    HUD.roundRect(ctx, winX, winY, winW, winH, 7);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = isBeta ? '#94a3b8' : '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const flameIntensity = m.routeBlocked ? 0.15 : clamp(0.3 + (m.temperature - 25) / 95, 0.25, 1);
    const flicker = 0.8 + Math.sin(time * 16 + idx * 2) * 0.2;
    const flameGrad = ctx.createRadialGradient(
      winX + winW * 0.5,
      winY + winH * 0.75,
      2,
      winX + winW * 0.5,
      winY + winH * 0.5,
      winW * 0.65
    );
    flameGrad.addColorStop(0, m.overheating ? '#ffffff' : '#fef08a');
    flameGrad.addColorStop(0.5, m.overheating ? '#ef4444' : isBeta ? '#38bdf8' : '#f97316');
    flameGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.save();
    ctx.globalAlpha = flameIntensity * flicker;
    ctx.fillStyle = flameGrad;
    HUD.roundRect(ctx, winX + 2, winY + 2, winW - 4, winH - 4, 5);
    ctx.fill();
    ctx.restore();

    // Iron furnace grate bars
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    for (let b = 1; b <= 3; b++) {
      const bx = winX + (winW * b) / 4;
      ctx.beginPath();
      ctx.moveTo(bx, winY + 2);
      ctx.lineTo(bx, winY + winH - 2);
      ctx.stroke();
    }

    // =========================================================================
    // B. STEAM REACTOR (Emerald Spherical on Alpha | Sapphire Dome on Beta)
    // =========================================================================
    const rx = x + w * 0.34;
    const ry = y + h * 0.42;
    const rRad = w * 0.22;
    const steamCol = m.overheating
      ? '#f97316'
      : m.coolingActive
        ? '#22d3ee'
        : isBeta
          ? '#06b6d4'
          : '#10b981';
    const steamGlow = m.overheating
      ? 'rgba(239, 68, 68, 0.45)'
      : m.coolingActive
        ? 'rgba(34, 211, 238, 0.5)'
        : isBeta
          ? 'rgba(56, 189, 248, 0.36)'
          : 'rgba(16, 185, 129, 0.38)';

    // Copper / Silver reactor mounting collar connecting furnace -> reactor
    ctx.fillStyle = isBeta ? '#64748b' : '#92400e';
    ctx.strokeStyle = isBeta ? '#e2e8f0' : '#fde68a';
    ctx.lineWidth = 1.8;
    HUD.roundRect(ctx, rx - 16, ry + rRad - 6, 32, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Outer magical reactor halo
    const rHalo = ctx.createRadialGradient(rx, ry, 4, rx, ry, rRad + 15);
    rHalo.addColorStop(0, steamGlow);
    rHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rHalo;
    ctx.beginPath();
    ctx.arc(rx, ry, rRad + 15, 0, Math.PI * 2);
    ctx.fill();

    // Reactor glass silhouette
    ctx.save();
    ctx.beginPath();
    if (isBeta) {
      // Tall cylindrical/domed sapphire reactor for Alembic Beta
      HUD.roundRect(ctx, rx - rRad * 0.88, ry - rRad * 1.12, rRad * 1.76, rRad * 2.1, rRad * 0.85);
    } else {
      // Classic spherical emerald reactor for Alembic Alpha
      ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
    }
    ctx.fillStyle = 'rgba(7, 17, 30, 0.92)';
    ctx.fill();
    ctx.strokeStyle = m.coolingActive ? '#22d3ee' : tempColor;
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // Clip inside reactor for swirling steam vortex & rising bubbles
    ctx.clip();
    const coreGrad = ctx.createRadialGradient(rx, ry, 3, rx, ry, rRad);
    coreGrad.addColorStop(0, steamCol);
    coreGrad.addColorStop(1, 'rgba(7, 17, 30, 0.25)');
    ctx.fillStyle = coreGrad;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(rx - rRad - 4, ry - rRad - 4, (rRad + 4) * 2, (rRad + 4) * 2);
    ctx.globalAlpha = 1;

    // Swirling internal steam ribbons
    if (!m.routeBlocked && m.steamFlow > 6) {
      ctx.strokeStyle = isBeta ? 'rgba(165, 243, 252, 0.65)' : 'rgba(167, 243, 208, 0.65)';
      ctx.lineWidth = 2.2;
      for (let sw = 0; sw < 2; sw++) {
        ctx.beginPath();
        const phase = time * (2 + m.steamFlow * 0.04) + sw * Math.PI;
        ctx.arc(rx, ry, rRad * (0.45 + sw * 0.22), phase, phase + Math.PI * 1.1);
        ctx.stroke();
      }
      // Rising bubbles inside reactor
      ctx.fillStyle = '#f0fdf4';
      for (let b = 0; b < 5; b++) {
        const prog = (time * (1.0 + m.steamFlow * 0.018) + b * 0.2) % 1;
        const bx = rx + Math.sin(b * 2.1 + time * 3.5) * (rRad * 0.5);
        const by = ry + rRad * 0.65 - prog * (rRad * 1.3);
        ctx.beginPath();
        ctx.arc(bx, by, 2 + (b % 2) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Specular glass highlight crescent
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(rx, ry, rRad - 5, Math.PI * 1.1, Math.PI * 1.48);
    ctx.stroke();

    // Metallic Support Brackets hugging the reactor
    ctx.strokeStyle = isBeta ? '#cbd5e1' : '#fde68a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(rx - rRad - 3, ry + 4);
    ctx.lineTo(rx - rRad + 5, ry + 4);
    ctx.moveTo(rx + rRad - 5, ry + 4);
    ctx.lineTo(rx + rRad + 3, ry + 4);
    ctx.stroke();

    // =========================================================================
    // C. CONDENSATION SYSTEM (Spiral Coil on Alpha | Twin-Loop Tower on Beta)
    // =========================================================================
    const cTopY = y + 18;
    const cStartY = ry - rRad;
    const cEndX = x + w * 0.74;
    const cEndY = y + h * 0.54;

    // Overhead vapor bridge pipe + brass flanges
    ctx.beginPath();
    ctx.moveTo(rx, cStartY);
    ctx.lineTo(rx, cTopY);
    ctx.lineTo(cEndX, cTopY);
    ctx.lineTo(cEndX, cTopY + 14);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = m.coolingActive ? '#22d3ee' : '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Brass connector joints on vapor bridge
    drawFlangeCollar(ctx, rx, cTopY + 8, Math.PI / 2, 16, isBeta, false);
    drawFlangeCollar(ctx, cEndX, cTopY + 8, Math.PI / 2, 16, isBeta, false);

    // Copper strut bracing condenser to boiler
    ctx.strokeStyle = isBeta ? '#94a3b8' : '#b45309';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rx + rRad, ry - 4);
    ctx.lineTo(cEndX - 10, ry - 4);
    ctx.stroke();

    // Glass Condensation Coil geometry
    ctx.save();
    ctx.lineCap = 'round';
    if (isBeta) {
      // Twin-loop stepped glass cryo-tower condenser
      ctx.beginPath();
      ctx.moveTo(cEndX, cTopY + 14);
      ctx.lineTo(cEndX - 13, cTopY + 28);
      ctx.lineTo(cEndX + 13, cTopY + 44);
      ctx.lineTo(cEndX - 13, cTopY + 60);
      ctx.lineTo(cEndX + 13, cTopY + 76);
      ctx.lineTo(cEndX, cEndY);
    } else {
      // Smooth spiral helical glass coil
      ctx.beginPath();
      ctx.moveTo(cEndX, cTopY + 14);
      for (let t = 0; t < 4; t++) {
        const sy = cTopY + 16 + t * 18;
        ctx.bezierCurveTo(cEndX + 18, sy + 4, cEndX - 18, sy + 12, cEndX, sy + 18);
      }
      ctx.lineTo(cEndX, cEndY);
    }
    ctx.strokeStyle = m.coolingActive ? 'rgba(34, 211, 238, 0.55)' : 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = m.coolingActive ? '#67e8f9' : '#bae6fd';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Cooling cryo-magic rings pulsing around condenser & flask when active
    if (m.coolingActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cEndX, y + h * 0.45, 22 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // =========================================================================
    // D. PRESSURE REGULATORS (Piston, Gears, Dial Gauge, Relief Exhaust, Beacon)
    // =========================================================================
    // Moving mechanical steam piston on left side of chassis
    const pistonStroke = m.routeBlocked ? 0 : Math.sin(time * (4 + m.steamFlow * 0.08)) * 7;
    ctx.fillStyle = isBeta ? '#64748b' : '#92400e';
    ctx.strokeStyle = isBeta ? '#e2e8f0' : '#fde68a';
    ctx.lineWidth = 1.5;
    HUD.roundRect(ctx, x + 4, y + h * 0.48, 12, 24, 3);
    ctx.fill();
    ctx.stroke();
    // Piston rod moving up & down
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + h * 0.48);
    ctx.lineTo(x + 10, y + h * 0.36 + pistonStroke);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x + 10, y + h * 0.36 + pistonStroke, 4, 0, Math.PI * 2);
    ctx.fill();

    // Twin interlocking brass/silver gears on furnace left
    const gearSpeed = m.routeBlocked ? 0 : time * (0.45 + m.steamFlow * 0.055);
    [
      [fx0 + fw * 0.14, fy0 + fh * 0.48, 11, 1],
      [fx0 + fw * 0.25, fy0 + fh * 0.65, 8, -1.35],
    ].forEach(([gx, gy, gr, dir]) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(gearSpeed * dir);
      ctx.strokeStyle = isBeta ? '#e2e8f0' : '#fde68a';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, gr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, gr * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Detailed Circular Dial Pressure Gauge
    const pgx = fx0 + fw * 0.49;
    const pgy = fy0 + fh * 0.24;
    ctx.beginPath();
    ctx.arc(pgx, pgy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#09111e';
    ctx.fill();
    ctx.strokeStyle = isBeta ? '#e2e8f0' : '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Danger arc on dial
    ctx.beginPath();
    ctx.arc(pgx, pgy, 9, -0.3, Math.PI * 0.4);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.stroke();
    const needleAngle = -Math.PI * 0.8 + clamp(m.steamPressure / 120, 0, 1) * Math.PI * 1.6;
    ctx.strokeStyle = m.steamPressure > cfg.sweetPressureMax ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pgx, pgy);
    ctx.lineTo(pgx + Math.cos(needleAngle) * 8.5, pgy + Math.sin(needleAngle) * 8.5);
    ctx.stroke();

    // Relief Exhaust Stack + Hinged Vent Cap
    const vx = x + w * 0.16;
    HUD.roundRect(ctx, vx, y + 6, 16, 36, 4);
    ctx.fillStyle = m.ventingActive ? '#38bdf8' : isBeta ? '#64748b' : '#78350f';
    ctx.fill();
    ctx.strokeStyle = isBeta ? '#e2e8f0' : '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.save();
    ctx.translate(vx, y + 6);
    if (m.ventingActive) ctx.rotate(-0.65); // Cap pops open during venting!
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-3, -4, 22, 6);
    ctx.restore();

    // Pressure / Overheat Warning Beacon Lamp
    const warnActive = m.overheating || m.steamPressure > cfg.sweetPressureMax + 6;
    ctx.fillStyle = m.overheating
      ? Math.sin(time * 18) > 0
        ? '#ef4444'
        : '#fca5a5'
      : warnActive
        ? '#facc15'
        : '#22c55e';
    ctx.beginPath();
    ctx.arc(fx0 + fw * 0.14, fy0 + 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // =========================================================================
    // E. ELIXIR COLLECTION CHAMBER (Gold-cradled Chalice vs Silver Crystal Decanter)
    // =========================================================================
    const fx = x + w * 0.59;
    const fy = y + h * 0.54;
    const fwC = w * 0.31;
    const fhC = h * 0.34;

    // Radiant purity aura when purity >= minPurity
    if (m.purity >= cfg.minPurity && m.condensation > 8) {
      const fGlow = ctx.createRadialGradient(
        fx + fwC * 0.5,
        fy + fhC * 0.5,
        4,
        fx + fwC * 0.5,
        fy + fhC * 0.5,
        fwC * 1.05
      );
      fGlow.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
      fGlow.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = fGlow;
      ctx.beginPath();
      ctx.arc(fx + fwC * 0.5, fy + fhC * 0.5, fwC * 1.05, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornate Flask Holder Cradle
    ctx.strokeStyle = isBeta ? '#cbd5e1' : '#fde68a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(fx - 4, fy + fhC * 0.65);
    ctx.lineTo(fx + fwC + 4, fy + fhC * 0.65);
    ctx.stroke();

    // Glass Flask Body (Chalice on Alpha, Faceted Decanter on Beta)
    ctx.save();
    if (isBeta) {
      ctx.beginPath();
      ctx.moveTo(fx + fwC * 0.3, fy);
      ctx.lineTo(fx + fwC * 0.7, fy);
      ctx.lineTo(fx + fwC, fy + fhC * 0.45);
      ctx.lineTo(fx + fwC * 0.85, fy + fhC);
      ctx.lineTo(fx + fwC * 0.15, fy + fhC);
      ctx.lineTo(fx, fy + fhC * 0.45);
      ctx.closePath();
    } else {
      HUD.roundRect(ctx, fx, fy, fwC, fhC, 14);
    }
    ctx.fillStyle = 'rgba(10, 18, 34, 0.94)';
    ctx.fill();

    // Clip to glass flask for sloshing liquid level
    ctx.save();
    ctx.clip();
    const fillRatio = clamp(m.condensation / 100, 0, 1);
    if (fillRatio > 0.02) {
      const liquidH = fhC * fillRatio;
      const liquidY = fy + fhC - liquidH;
      const liqGrad = ctx.createLinearGradient(fx, liquidY, fx, fy + fhC);
      if (m.purity >= cfg.minPurity) {
        liqGrad.addColorStop(0, '#d8b4fe');
        liqGrad.addColorStop(1, '#7e22ce');
      } else {
        liqGrad.addColorStop(0, '#fcd34d');
        liqGrad.addColorStop(1, '#b45309');
      }
      ctx.fillStyle = liqGrad;
      ctx.fillRect(fx, liquidY, fwC, liquidH + 2);
      // Meniscus surface shimmer wave
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(fx, liquidY, fwC, 3);
    }
    ctx.restore();

    // Flask outline & glass specular reflection
    ctx.strokeStyle = m.purity >= cfg.minPurity && fillRatio > 0.2 ? '#f5d0fe' : isBeta ? '#bae6fd' : '#fde68a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx + 6, fy + 8);
    ctx.lineTo(fx + 6, fy + fhC - 10);
    ctx.stroke();
    ctx.restore();

    // =========================================================================
    // NAMEPLATE & LIVE TELEMETRY READOUT CHIP
    // =========================================================================
    HUD.roundRect(ctx, x + 6, y - 28, w - 12, 20, 6);
    ctx.fillStyle = 'rgba(10, 20, 34, 0.9)';
    ctx.fill();
    ctx.strokeStyle = m.selected ? (isBeta ? '#38bdf8' : '#34d399') : 'rgba(212, 163, 89, 0.6)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = m.selected ? (isBeta ? '#67e8f9' : '#6ee7b7') : '#fde68a';
    ctx.font = 'bold 12px "Georgia", "Trebuchet MS", serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[${idx + 1}] ${m.name}`, x + w * 0.5, y - 14);

    HUD.roundRect(ctx, x + 4, y + h + 6, w - 8, 34, 7);
    ctx.fillStyle = 'rgba(8, 16, 28, 0.92)';
    ctx.fill();
    ctx.strokeStyle = tempColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = tempColor;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.fillText(`${Math.round(m.temperature)}°C | ${Math.round(m.steamPressure)} PSI`, x + w * 0.5, y + h + 21);
    ctx.fillStyle = '#e9d5ff';
    ctx.font = '11px Consolas, monospace';
    ctx.fillText(
      `Cond:${Math.round(m.condensation)}% Pur:${Math.round(m.purity)}% (${m.completedElixirs})`,
      x + w * 0.5,
      y + h + 35
    );

    ctx.restore();
  }

  function renderAlembicApparatus(ctx, state) {
    state.machines.forEach((m, idx) => {
      renderSingleMachine(ctx, m, idx, state);
    });
  }

  const Machinery = {
    renderPipeNetwork,
    renderGeothermalVents,
    renderAlembicApparatus,
  };

  ns.Machinery = Machinery;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Machinery;
  }
})(typeof window !== 'undefined' ? window : globalThis);
