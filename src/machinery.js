(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const clamp = Collision.clamp;

  const ASSET_PATHS = {
    alphaFurnace: 'assets/machines/alembic-alpha/furnace.svg',
    alphaReactor: 'assets/machines/alembic-alpha/reactor.svg',
    alphaCondenser: 'assets/machines/alembic-alpha/condenser.svg',
    alphaFlask: 'assets/machines/alembic-alpha/collection-flask.svg',
    betaFurnace: 'assets/machines/alembic-beta/furnace.svg',
    betaReactor: 'assets/machines/alembic-beta/reactor.svg',
    betaCondenser: 'assets/machines/alembic-beta/condenser.svg',
    betaFlask: 'assets/machines/alembic-beta/collection-flask.svg',
    gearGold: 'assets/machines/pressure-gauge/gear-gold.svg',
    gearSilver: 'assets/machines/pressure-gauge/gear-silver.svg',
    dialFace: 'assets/machines/pressure-gauge/dial-face.svg',
    valveWheel: 'assets/machines/valves/valve-wheel.svg',
    geyserWellhead: 'assets/machines/geyser-wellhead.svg',
  };

  const IMAGE_CACHE = {};
  if (typeof Image !== 'undefined') {
    Object.keys(ASSET_PATHS).forEach((key) => {
      const img = new Image();
      img.src = ASSET_PATHS[key];
      IMAGE_CACHE[key] = img;
    });
  }

  function isReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function quadPoint(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    };
  }

  function quadTangentAngle(p0, p1, p2, t) {
    const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    return Math.atan2(dy, dx);
  }

  /**
   * Draws a heavy bolted mechanical collar flange perpendicular to the pipe tangent.
   */
  function drawBoltedFlange(ctx, x, y, angle, width, isSilver, blocked) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = blocked ? '#7f1d1d' : isSilver ? '#64748b' : '#9a5b25';
    ctx.strokeStyle = '#140b06';
    ctx.lineWidth = 2.2;
    HUD.roundRect(ctx, -6, -width * 0.5, 12, width, 3);
    ctx.fill();
    ctx.stroke();

    // Inner metallic highlight strip
    ctx.fillStyle = blocked ? '#fca5a5' : isSilver ? '#e2e8f0' : '#fde68a';
    ctx.fillRect(-3, -width * 0.42, 6, 3);

    // Corner flange bolts
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -width * 0.34, 1.8, 0, Math.PI * 2);
    ctx.arc(0, width * 0.34, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws an iron/bronze pipe wall support bracket clamping a conduit.
   */
  function drawPipeSupportBracket(ctx, x, y, width, isSilver) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    HUD.roundRect(ctx, -width * 0.65, -5, width * 1.3, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isSilver ? '#cbd5e1' : '#f6c46f';
    ctx.beginPath();
    ctx.arc(-width * 0.48, 0, 2, 0, Math.PI * 2);
    ctx.arc(width * 0.48, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a thick 3D-shaded curved copper/bronze pipe segment with bolted elbow joints,
   * support brackets, transparent glass observation cylinder, and directional steam flow.
   */
  function drawSteampunkPipeSegment(ctx, p0, p1, p2, opts) {
    const { isActive, blocked, isPrimary, flow, pressure, overheating, time, steamColor, isBeta } = opts;
    const pipeW = isPrimary ? 24 : 16;
    const glassW = isPrimary ? 18 : 12;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Cast drop shadow
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + 6);
    ctx.quadraticCurveTo(p1.x, p1.y + 6, p2.x, p2.y + 6);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.lineWidth = pipeW + 6;
    ctx.stroke();

    // 2. Heavy dark cartoon ink outline
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    ctx.strokeStyle = '#160c06';
    ctx.lineWidth = pipeW + 5;
    ctx.stroke();

    // 3. Base shadowed copper/bronze pipe volume
    ctx.strokeStyle = blocked
      ? '#6b1414'
      : isActive
        ? isBeta
          ? '#475569'
          : '#7c3912'
        : '#334155';
    ctx.lineWidth = pipeW;
    ctx.stroke();

    // 4. Warm metallic mid-tone cylinder band
    ctx.strokeStyle = blocked
      ? '#991b1b'
      : isActive
        ? isBeta
          ? '#94a3b8'
          : '#c97128'
        : '#475569';
    ctx.lineWidth = pipeW * 0.68;
    ctx.stroke();

    // 5. Crisp upper cylindrical specular highlight
    ctx.strokeStyle = blocked
      ? 'rgba(252, 165, 165, 0.45)'
      : isActive
        ? isBeta
          ? 'rgba(241, 245, 249, 0.72)'
          : 'rgba(254, 240, 138, 0.72)'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = Math.max(2.2, pipeW * 0.22);
    ctx.stroke();

    // 6. Support bracket at t = 0.22
    const brPt = quadPoint(p0, p1, p2, 0.22);
    drawPipeSupportBracket(ctx, brPt.x, brPt.y, pipeW, isBeta);

    // 7. Large Transparent Glass Sight-Cylinder at t = [0.38 .. 0.68]
    const wStart = quadPoint(p0, p1, p2, 0.38);
    const wMid = quadPoint(p0, p1, p2, 0.53);
    const wEnd = quadPoint(p0, p1, p2, 0.68);
    const angStart = quadTangentAngle(p0, p1, p2, 0.38);
    const angEnd = quadTangentAngle(p0, p1, p2, 0.68);

    ctx.beginPath();
    ctx.moveTo(wStart.x, wStart.y);
    ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
    ctx.strokeStyle = '#091524';
    ctx.lineWidth = glassW + 4;
    ctx.stroke();

    ctx.strokeStyle = blocked ? 'rgba(239, 68, 68, 0.5)' : 'rgba(12, 74, 110, 0.78)';
    ctx.lineWidth = glassW;
    ctx.stroke();

    // Glowing steam & moving vapor puffs ONLY along active unblocked routes
    if (!blocked && isActive && flow > 4) {
      const pressureIntensity = clamp(pressure / 90, 0.35, 1.25);
      const speed = 0.55 + (flow / 100) * 1.45;
      const pulseCol = overheating ? '#fb923c' : steamColor;

      // Continuous glowing vapor ribbon inside sight glass
      ctx.beginPath();
      ctx.moveTo(wStart.x, wStart.y);
      ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
      ctx.strokeStyle = pulseCol;
      ctx.globalAlpha = clamp(0.28 + (flow / 100) * 0.35 * pressureIntensity, 0.2, 0.8);
      ctx.lineWidth = glassW * 0.62;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Traveling directional steam clouds inside pipe & glass cylinder
      const puffCount = 5;
      for (let i = 0; i < puffCount; i++) {
        const t = (time * speed + i / puffCount) % 1;
        const pt = quadPoint(p0, p1, p2, t);
        const inGlass = t >= 0.36 && t <= 0.70;
        ctx.fillStyle = inGlass ? '#ffffff' : pulseCol;
        ctx.globalAlpha = inGlass ? 0.94 : 0.62;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (inGlass ? 4.8 : 3.2) + (flow / 100) * 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (blocked) {
      ctx.beginPath();
      ctx.moveTo(wStart.x, wStart.y);
      ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Specular glass streak on sight tube
    ctx.beginPath();
    ctx.moveTo(wStart.x, wStart.y);
    ctx.quadraticCurveTo(wMid.x, wMid.y, wEnd.x, wEnd.y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Bolted flanges framing the glass observation tube & elbow
    drawBoltedFlange(ctx, wStart.x, wStart.y, angStart, pipeW + 9, isBeta, blocked);
    drawBoltedFlange(ctx, wEnd.x, wEnd.y, angEnd, pipeW + 9, isBeta, blocked);

    // Clear directional chevron arrow on active pipe
    if (isActive && !blocked && flow > 4) {
      const chPt = quadPoint(p0, p1, p2, 0.82);
      const chAng = quadTangentAngle(p0, p1, p2, 0.82);
      ctx.save();
      ctx.translate(chPt.x, chPt.y);
      ctx.rotate(chAng);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(4, 0);
      ctx.lineTo(-5, 5);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Renders the full curved steampunk geothermal pipe network & ornate route valve wheels.
   */
  function renderPipeNetwork(ctx, state) {
    const time = state.elapsedTime;
    const cfg = state.levelConfig;
    const isErupting = state.eruptionPhase === 'ERUPTING';

    // Render inactive bypass pipes beneath active main pipes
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
      const isPrimary = !route.label || !route.label.toLowerCase().includes('cross');
      const highPressure = machine.steamPressure > cfg.sweetPressureMax || isErupting;
      const vib = isActive && !route.blocked && highPressure ? Math.sin(time * 48 + rIdx) * 1.6 : 0;

      const pStart = { x: geyser.x + vib, y: geyser.y - 16 };
      const pValve = { x: route.valveX + vib, y: route.valveY };
      const pEnd = {
        x: machine.x + machine.width * 0.28 + vib,
        y: machine.y + machine.height - 4,
      };

      const ctrl1 = {
        x: (pStart.x + pValve.x) * 0.5 + (pValve.x - pStart.x) * 0.35,
        y: pStart.y - 42,
      };
      const ctrl2 = {
        x: (pValve.x + pEnd.x) * 0.5 - (pEnd.x - pValve.x) * 0.28,
        y: (pValve.y + pEnd.y) * 0.5 + 22,
      };

      const segOpts = {
        isActive,
        blocked: route.blocked,
        isPrimary,
        flow: machine.steamFlow,
        pressure: machine.steamPressure,
        overheating: machine.overheating,
        time,
        steamColor: isBeta ? '#38bdf8' : '#34d399',
        isBeta,
      };

      drawSteampunkPipeSegment(ctx, pStart, ctrl1, pValve, segOpts);
      drawSteampunkPipeSegment(ctx, pValve, ctrl2, pEnd, segOpts);

      // Heavy bolted intake elbow flanges at geyser manifold and machine furnace
      drawBoltedFlange(ctx, pStart.x, pStart.y - 4, -Math.PI / 2, isPrimary ? 28 : 22, isBeta, route.blocked);
      drawBoltedFlange(ctx, pEnd.x, pEnd.y + 2, -Math.PI / 2, isPrimary ? 28 : 22, isBeta, route.blocked);

      // Ornate Junction Valve Gearbox & Large Circular Wheel at (valveX, valveY)
      const multiRoute = state.routes.filter((r) => r.machineId === machine.id).length > 1;
      const wheelR = route.valveRadius + 4;
      ctx.save();
      ctx.translate(pValve.x, pValve.y);

      // Cast-bronze bolted junction manifold block behind wheel
      ctx.fillStyle = route.blocked ? '#450a0a' : '#3a1c0b';
      ctx.strokeStyle = route.blocked ? '#ef4444' : '#e7be74';
      ctx.lineWidth = 2;
      HUD.roundRect(ctx, -25, -25, 50, 50, 12);
      ctx.fill();
      ctx.stroke();

      // Status glow bezel behind wheel
      ctx.beginPath();
      ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      ctx.fillStyle = route.blocked
        ? 'rgba(220, 38, 38, 0.35)'
        : isActive
          ? isBeta
            ? 'rgba(56, 189, 248, 0.3)'
            : 'rgba(52, 211, 153, 0.3)'
          : 'rgba(15, 23, 42, 0.7)';
      ctx.fill();

      // Rotating Valve Wheel Illustration
      const spin = isActive && !route.blocked ? time * (0.4 + machine.steamFlow * 0.055) : 0;
      ctx.save();
      ctx.rotate(spin);
      const vwImg = IMAGE_CACHE.valveWheel;
      if (isReady(vwImg)) {
        ctx.drawImage(vwImg, -wheelR, -wheelR, wheelR * 2, wheelR * 2);
      } else {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, wheelR - 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Blocked Emergency Clamp Jaws
      if (route.blocked) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -16);
        ctx.lineTo(16, 16);
        ctx.moveTo(16, -16);
        ctx.lineTo(-16, 16);
        ctx.stroke();
      }
      ctx.restore();

      // Valve Status Badge
      if (route.blocked) {
        ctx.save();
        HUD.roundRect(ctx, pValve.x - 34, pValve.y - 46, 68, 18, 5);
        ctx.fillStyle = 'rgba(127, 29, 29, 0.95)';
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BLOCKED', pValve.x, pValve.y - 33);
        ctx.restore();
      } else if (multiRoute) {
        ctx.save();
        HUD.roundRect(ctx, pValve.x - 24, pValve.y + 26, 48, 16, 5);
        ctx.fillStyle = 'rgba(10, 20, 36, 0.92)';
        ctx.fill();
        ctx.strokeStyle = isActive ? '#5ce1e6' : 'rgba(212, 163, 89, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = isActive ? '#67e8f9' : '#cbd5e1';
        ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isActive ? 'OPEN' : 'SWAP', pValve.x, pValve.y + 37);
        ctx.restore();
      }
    });
  }

  /**
   * Renders sculpted stone & bolted brass geothermal steam wellheads at each vent.
   */
  function renderGeothermalVents(ctx, state) {
    const erupting = state.eruptionPhase === 'ERUPTING';
    const theme = (state.levelConfig && state.levelConfig.theme) || 'emerald';
    const wellImg = IMAGE_CACHE.geyserWellhead;

    state.geysers.forEach((g) => {
      ctx.save();
      const pulse = 1 + Math.sin(state.elapsedTime * 4 + g.phaseOffset) * 0.14;
      const aura = ctx.createRadialGradient(g.x, g.y - 6, 4, g.x, g.y - 6, g.radius * 2.3 * pulse);
      const auraCol = erupting
        ? 'rgba(251, 146, 60, 0.72)'
        : theme === 'eternal'
          ? 'rgba(250, 204, 21, 0.62)'
          : 'rgba(92, 225, 230, 0.52)';
      aura.addColorStop(0, auraCol);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(g.x, g.y - 6, g.radius * 2.3 * pulse, 0, Math.PI * 2);
      ctx.fill();

      if (isReady(wellImg)) {
        const w = g.radius * 3.1;
        const h = g.radius * 2.05;
        ctx.drawImage(wellImg, g.x - w * 0.5, g.y - h * 0.68, w, h);
      } else {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Eruption / Theme throat flare
      ctx.fillStyle = erupting ? '#fb923c' : theme === 'eternal' ? '#fde047' : '#22d3ee';
      ctx.globalAlpha = 0.65 + Math.sin(state.elapsedTime * 6 + g.phaseOffset) * 0.25;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y - 14, g.radius * 0.55, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Nameplate
      HUD.roundRect(ctx, g.x - 68, g.y + 22, 136, 20, 6);
      ctx.fillStyle = 'rgba(8, 16, 28, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${g.name} (${Math.round(g.currentPressure)} PSI)`, g.x, g.y + 35);
      ctx.restore();
    });
  }

  /**
   * Renders one unified steampunk Alembic apparatus by compositing illustrated component
   * layers (furnace, reactor, condenser, flask, gears, gauge, piston) with live physics shaders.
   */
  function renderSingleMachine(ctx, m, idx, state) {
    const cfg = state.levelConfig;
    const time = state.elapsedTime;
    const isBeta = idx % 2 === 1;

    ctx.save();
    const vibX = m.overheating
      ? (Math.random() - 0.5) * 4.5
      : m.steamPressure > cfg.sweetPressureMax
        ? Math.sin(time * 44 + idx) * 1.2
        : 0;
    const vibY = m.overheating ? (Math.random() - 0.5) * 4.5 : 0;
    ctx.translate(vibX, vibY);

    const x = m.x;
    const y = m.y;
    const w = m.width;
    const h = m.height;
    const tempColor = HUD.getTempColor(m.temperature, cfg);

    // Subtle golden / cyan selection ring & overheat pulse (no clunky rectangular UI box)
    if (m.selected || m.overheating) {
      const selGrad = ctx.createRadialGradient(x + w * 0.5, y + h * 0.55, w * 0.15, x + w * 0.5, y + h * 0.55, w * 0.72);
      selGrad.addColorStop(
        0,
        m.overheating
          ? 'rgba(239, 68, 68, 0.28)'
          : isBeta
            ? 'rgba(56, 189, 248, 0.22)'
            : 'rgba(253, 224, 71, 0.24)'
      );
      selGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = selGrad;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.55, w * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    if (m.flashTimer > 0) {
      HUD.roundRect(ctx, x - 9, y - 9, w + 18, h + 18, 16);
      ctx.fillStyle =
        m.lastBatchStatus === 'PURE'
          ? `rgba(192, 132, 252, ${m.flashTimer * 0.4})`
          : `rgba(250, 204, 21, ${m.flashTimer * 0.25})`;
      ctx.fill();
    }

    // Enter normalized 220x260 Steampunk Apparatus Coordinate Space
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / 220, h / 260);

    // Grounded drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(110, 255, 96, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // =========================================================================
    // 1. LIVE ANIMATED FIREBOX FLAMES (behind furnace grate)
    // =========================================================================
    const flamePower = m.routeBlocked ? 0.15 : clamp(0.32 + (m.temperature - 25) / 92, 0.28, 1);
    const flicker = 0.82 + Math.sin(time * 16 + idx * 2) * 0.18;
    const fGrad = ctx.createRadialGradient(110, 222, 4, 110, 212, 34);
    fGrad.addColorStop(0, m.overheating ? '#ffffff' : '#fef08a');
    fGrad.addColorStop(0.5, m.overheating ? '#ef4444' : isBeta ? '#38bdf8' : '#f97316');
    fGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.save();
    ctx.globalAlpha = flamePower * flicker;
    ctx.fillStyle = fGrad;
    ctx.fillRect(74, 182, 72, 54);
    ctx.restore();

    // =========================================================================
    // 2. LIVE SWIRLING STEAM REACTOR LIQUID & BUBBLES (behind reactor glass)
    // =========================================================================
    const rx = 76;
    const ry = 104;
    const rRad = 41;
    const steamCol = m.overheating
      ? '#f97316'
      : m.coolingActive
        ? '#22d3ee'
        : isBeta
          ? '#06b6d4'
          : '#10b981';

    ctx.save();
    ctx.beginPath();
    if (isBeta) {
      HUD.roundRect(ctx, rx - 31, ry - 42, 62, 84, 26);
    } else {
      ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
    }
    ctx.clip();

    const rCore = ctx.createRadialGradient(rx, ry, 4, rx, ry, rRad);
    rCore.addColorStop(0, steamCol);
    rCore.addColorStop(1, 'rgba(6, 20, 32, 0.72)');
    ctx.fillStyle = rCore;
    ctx.fillRect(rx - 44, ry - 48, 88, 96);

    if (!m.routeBlocked && m.steamFlow > 6) {
      ctx.strokeStyle = isBeta ? 'rgba(165, 243, 252, 0.72)' : 'rgba(167, 243, 208, 0.72)';
      ctx.lineWidth = 2.6;
      for (let sw = 0; sw < 2; sw++) {
        const phase = time * (2.2 + m.steamFlow * 0.045) + sw * Math.PI;
        ctx.beginPath();
        ctx.arc(rx, ry, 18 + sw * 10, phase, phase + Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      for (let b = 0; b < 6; b++) {
        const prog = (time * (1.1 + m.steamFlow * 0.018) + b * 0.17) % 1;
        const bx = rx + Math.sin(b * 2.3 + time * 3.8) * 22;
        const by = ry + 34 - prog * 68;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2 + (b % 2) * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // =========================================================================
    // 3. LIVE ANIMATED PURPLE LIQUID FILL INSIDE COLLECTION FLASK (behind flask glass)
    // =========================================================================
    const fx = 128;
    const fy = 160;
    const fwC = 64;
    const fhC = 82;
    const fillRatio = clamp(m.condensation / 100, 0, 1);

    if (m.purity >= cfg.minPurity && m.condensation > 8) {
      const fHalo = ctx.createRadialGradient(160, 204, 6, 160, 204, 48);
      fHalo.addColorStop(0, 'rgba(192, 132, 252, 0.52)');
      fHalo.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = fHalo;
      ctx.beginPath();
      ctx.arc(160, 204, 48, 0, Math.PI * 2);
      ctx.fill();
    }

    if (fillRatio > 0.02) {
      ctx.save();
      ctx.beginPath();
      if (isBeta) {
        ctx.moveTo(144, 158);
        ctx.lineTo(176, 158);
        ctx.lineTo(190, 196);
        ctx.lineTo(182, 240);
        ctx.lineTo(138, 240);
        ctx.lineTo(130, 196);
        ctx.closePath();
      } else {
        HUD.roundRect(ctx, 132, 172, 56, 68, 24);
      }
      ctx.clip();
      const liquidH = fhC * fillRatio;
      const liquidY = fy + fhC - liquidH;
      const lGrad = ctx.createLinearGradient(fx, liquidY, fx, fy + fhC);
      if (m.purity >= cfg.minPurity) {
        lGrad.addColorStop(0, '#e879f9');
        lGrad.addColorStop(0.5, '#a855f7');
        lGrad.addColorStop(1, '#581c87');
      } else {
        lGrad.addColorStop(0, '#fcd34d');
        lGrad.addColorStop(1, '#92400e');
      }
      ctx.fillStyle = lGrad;
      ctx.fillRect(126, liquidY, 68, liquidH + 6);
      // Animated slosh wave highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(126, liquidY + Math.sin(time * 5 + idx) * 1.4, 68, 3);
      ctx.restore();
    }

    // =========================================================================
    // 4. ILLUSTRATED COMPONENT SPRITES (Furnace, Reactor, Condenser, Flask)
    // =========================================================================
    const furImg = isBeta ? IMAGE_CACHE.betaFurnace : IMAGE_CACHE.alphaFurnace;
    const reaImg = isBeta ? IMAGE_CACHE.betaReactor : IMAGE_CACHE.alphaReactor;
    const conImg = isBeta ? IMAGE_CACHE.betaCondenser : IMAGE_CACHE.alphaCondenser;
    const flkImg = isBeta ? IMAGE_CACHE.betaFlask : IMAGE_CACHE.alphaFlask;

    if (isReady(conImg)) {
      ctx.drawImage(conImg, 54, 14, 140, 160);
    }
    if (isReady(furImg)) {
      ctx.drawImage(furImg, 0, 144, 220, 120);
    } else {
      ctx.fillStyle = isBeta ? '#475569' : '#9a5b25';
      HUD.roundRect(ctx, 10, 152, 200, 98, 12);
      ctx.fill();
    }
    if (isReady(reaImg)) {
      ctx.drawImage(reaImg, 16, isBeta ? 36 : 44, 120, isBeta ? 130 : 120);
    } else {
      ctx.strokeStyle = tempColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(76, 104, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isReady(flkImg)) {
      ctx.drawImage(flkImg, 115, 148, 90, 105);
    }

    // =========================================================================
    // 5. ANIMATED MECHANICAL PARTS (Piston, Gears, Dial Gauge, Exhaust Cap, Runes)
    // =========================================================================
    // Pumping vertical steam piston on left side
    const pistonStroke = m.routeBlocked ? 0 : Math.sin(time * (4 + m.steamFlow * 0.085)) * 9;
    ctx.fillStyle = isBeta ? '#64748b' : '#92400e';
    ctx.strokeStyle = '#1b0e06';
    ctx.lineWidth = 2;
    HUD.roundRect(ctx, 4, 116, 14, 28, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(11, 116);
    ctx.lineTo(11, 90 + pistonStroke);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#1b0e06';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(11, 90 + pistonStroke, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Twin interlocking rotating toothed cogwheels on lower left chassis
    const gearSpeed = m.routeBlocked ? 0 : time * (0.45 + m.steamFlow * 0.06);
    const gearImg = isBeta ? IMAGE_CACHE.gearSilver : IMAGE_CACHE.gearGold;
    [
      [34, 206, 18, 1],
      [58, 224, 13, -1.38],
    ].forEach(([gx, gy, gr, dir]) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(gearSpeed * dir);
      if (isReady(gearImg)) {
        ctx.drawImage(gearImg, -gr, -gr, gr * 2, gr * 2);
      } else {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, gr - 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Ornate Dial Pressure Gauge with moving needle on upper right boiler deck
    const pgx = 186;
    const pgy = 172;
    const dialImg = IMAGE_CACHE.dialFace;
    if (isReady(dialImg)) {
      ctx.drawImage(dialImg, pgx - 19, pgy - 19, 38, 38);
    } else {
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.arc(pgx, pgy, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    const needleAngle = -Math.PI * 0.8 + clamp(m.steamPressure / 120, 0, 1) * Math.PI * 1.6;
    ctx.strokeStyle = m.steamPressure > cfg.sweetPressureMax ? '#dc2626' : '#0284c7';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pgx, pgy);
    ctx.lineTo(pgx + Math.cos(needleAngle) * 11, pgy + Math.sin(needleAngle) * 11);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(pgx, pgy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Top Relief Exhaust Chimney + Hinged Vent Flap
    HUD.roundRect(ctx, 32, 10, 18, 42, 4);
    ctx.fillStyle = m.ventingActive ? '#38bdf8' : isBeta ? '#64748b' : '#7c3912';
    ctx.fill();
    ctx.strokeStyle = '#1b0e06';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(32, 10);
    if (m.ventingActive) ctx.rotate(-0.7);
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#1b0e06';
    ctx.lineWidth = 1.8;
    ctx.fillRect(-3, -5, 24, 6);
    ctx.strokeRect(-3, -5, 24, 6);
    ctx.restore();

    // Cooling cryo-magic energy rings & Overheat crimson distortion ripple
    if (m.coolingActive) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(160, 186, 36 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (m.overheating) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(rx, ry, 48 + Math.sin(time * 22) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore(); // exit 220x260 normalized machine space

    // =========================================================================
    // ORNATE NAMEPLATE & COMPACT TELEMETRY PLAQUE ABOVE RIG
    // =========================================================================
    HUD.roundRect(ctx, x + 6, y - 42, w - 12, 36, 8);
    ctx.fillStyle = 'rgba(8, 17, 30, 0.86)';
    ctx.fill();
    ctx.strokeStyle = m.overheating
      ? '#ef4444'
      : m.selected
        ? '#fde047'
        : 'rgba(212, 163, 89, 0.65)';
    ctx.lineWidth = m.selected ? 1.8 : 1.2;
    ctx.stroke();
    ctx.fillStyle = m.selected ? '#fde68a' : '#e2e8f0';
    ctx.font = 'bold 12px "Georgia", "Trebuchet MS", serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[${idx + 1}] ${m.name}`, x + w * 0.5, y - 27, w - 20);

    ctx.fillStyle = tempColor;
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillText(
      `${Math.round(m.temperature)}°C | ${Math.round(m.steamPressure)}PSI | P:${Math.round(m.purity)}% (${m.completedElixirs})`,
      x + w * 0.5,
      y - 12,
      w - 18
    );

    ctx.restore();
  }

  function renderAlembicApparatus(ctx, state) {
    state.machines.forEach((m, idx) => {
      renderSingleMachine(ctx, m, idx, state);
    });
  }

  /**
   * Renders the grand steampunk copper-and-glass horizontal geothermal manifold platform
   * supporting the alembic units cleanly above the geothermal vents (matching Ref 05-09).
   */
  function renderSteampunkManifoldDeck(ctx, state) {
    if (!state || !state.machines || state.machines.length === 0) return;
    const minX = Math.max(44, Math.min(...state.machines.map((m) => m.x)) - 56);
    const maxX = Math.min(1236, Math.max(...state.machines.map((m) => m.x + m.width)) + 56);
    const deckY = Math.max(...state.machines.map((m) => m.y + m.height)) - 2;
    const w = maxX - minX;
    const time = state.elapsedTime || 0;
    const anyActive = state.machines.some((m) => !m.routeBlocked && m.steamFlow > 6);

    ctx.save();
    // Cast deck drop shadow onto valley/floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    HUD.roundRect(ctx, minX + 6, deckY + 12, w, 34, 14);
    ctx.fill();

    // Heavy Bronze Structural Base Beam
    const bronze = ctx.createLinearGradient(0, deckY, 0, deckY + 36);
    bronze.addColorStop(0, '#d97706');
    bronze.addColorStop(0.28, '#92400e');
    bronze.addColorStop(0.75, '#451a03');
    bronze.addColorStop(1, '#1c0d04');
    HUD.roundRect(ctx, minX, deckY, w, 34, 12);
    ctx.fillStyle = bronze;
    ctx.fill();
    ctx.strokeStyle = '#140b05';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Specular rim along top deck edge
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(minX + 14, deckY + 3);
    ctx.lineTo(maxX - 14, deckY + 3);
    ctx.stroke();

    // Transparent Glass Observation Conduit embedded through the horizontal manifold
    HUD.roundRect(ctx, minX + 34, deckY + 9, w - 68, 16, 7);
    ctx.fillStyle = 'rgba(7, 25, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (anyActive) {
      const flowCol = state.eruptionPhase === 'ERUPTING' ? '#fb923c' : '#22d3ee';
      const glow = ctx.createLinearGradient(minX + 36, 0, maxX - 36, 0);
      glow.addColorStop(0, 'rgba(34, 211, 238, 0.25)');
      glow.addColorStop(0.5, flowCol);
      glow.addColorStop(1, 'rgba(168, 85, 247, 0.35)');
      HUD.roundRect(ctx, minX + 36, deckY + 12, w - 72, 10, 4);
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.68;
      ctx.fill();
      ctx.globalAlpha = 1;

      const orbCount = Math.max(4, Math.floor(w / 78));
      for (let i = 0; i < orbCount; i++) {
        const p = (time * 0.42 + i / orbCount) % 1;
        const ox = minX + 44 + p * (w - 88);
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(ox, deckY + 17, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Specular glass highlight streak across sight-tube
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(minX + 42, deckY + 13);
    ctx.lineTo(maxX - 42, deckY + 13);
    ctx.stroke();

    // Riveted brass junction collars & glowing star/jewel end-caps
    state.machines.forEach((m) => {
      const cx = m.x + m.width * 0.5;
      HUD.roundRect(ctx, cx - 22, deckY - 2, 44, 38, 6);
      ctx.fillStyle = '#78350f';
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = m.overheating ? '#ef4444' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx, deckY + 17, 8, 0, Math.PI * 2);
      ctx.fill();
    });

    [minX + 16, maxX - 16].forEach((ex) => {
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#140b05';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, deckY + 17, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(ex, deckY + 17, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  const Machinery = {
    renderPipeNetwork,
    renderGeothermalVents,
    renderAlembicApparatus,
    renderSteampunkManifoldDeck,
  };

  ns.Machinery = Machinery;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Machinery;
  }
})(typeof window !== 'undefined' ? window : globalThis);
