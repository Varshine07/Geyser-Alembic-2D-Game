(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const clamp = Collision.clamp;

  const COLORS = {
    panelBg: 'rgba(10, 20, 34, 0.88)',
    panelBorder: '#d4a359',
    panelBorderInner: 'rgba(92, 225, 230, 0.25)',
    safeGreen: '#22c55e',
    warnYellow: '#facc15',
    critRed: '#ef4444',
    steamBlue: '#38bdf8',
    coolCyan: '#22d3ee',
    purityPurple: '#c084fc',
    textMain: '#f8fafc',
    textMuted: '#94a3b8',
    gold: '#fde68a',
  };

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawFantasyPanel(ctx, x, y, w, h, r = 12, borderCol = COLORS.panelBorder) {
    roundRect(ctx, x, y, w, h, r);
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, 'rgba(15, 29, 48, 0.92)');
    bg.addColorStop(1, 'rgba(8, 16, 28, 0.94)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner glass highlight bevel
    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 2));
    ctx.strokeStyle = COLORS.panelBorderInner;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Ornate corner gold rivets
    const inset = 7;
    ctx.fillStyle = '#f6c46f';
    [
      [x + inset, y + inset],
      [x + w - inset, y + inset],
      [x + inset, y + h - inset],
      [x + w - inset, y + h - inset],
    ].forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function getTempColor(temp, cfg) {
    if (temp >= cfg.criticalTemp) return COLORS.critRed;
    if (temp >= cfg.warningTemp) return COLORS.warnYellow;
    return COLORS.safeGreen;
  }

  function getTempLabel(temp, cfg) {
    if (temp >= cfg.overheatTemp) return 'OVERHEAT!';
    if (temp >= cfg.criticalTemp) return 'CRITICAL';
    if (temp >= cfg.warningTemp) return 'WARNING';
    if (temp >= cfg.sweetTempMin && temp <= cfg.sweetTempMax) return 'OPTIMAL';
    return 'SAFE';
  }

  /**
   * Computes clickable HUD button hitboxes for gameplay state.
   * @param {object} state
   * @returns {Array<object>}
   */
  function getGameplayHitboxes(state) {
    const boxes = [
      { id: 'btn_mute', action: 'TOGGLE_MUTE', x: 1004, y: 18, width: 58, height: 34 },
      { id: 'btn_restart', action: 'RESTART', x: 1068, y: 18, width: 64, height: 34 },
      { id: 'btn_pause', action: 'PAUSE', x: 1138, y: 18, width: 58, height: 34 },
      { id: 'btn_menu', action: 'MENU', x: 1202, y: 18, width: 60, height: 34 },
      { id: 'btn_flow_down', action: 'FLOW_DOWN', x: 1144, y: 400, width: 46, height: 28 },
      { id: 'btn_flow_up', action: 'FLOW_UP', x: 1198, y: 400, width: 46, height: 28 },
      { id: 'btn_vent', action: 'VENT', x: 970, y: 548, width: 132, height: 42 },
      { id: 'btn_cool', action: 'COOL', x: 1112, y: 548, width: 132, height: 42 },
    ];

    if (state && state.machines) {
      const count = state.machines.length;
      const startX = 970;
      const availW = 274;
      const gap = 6;
      const tabW = (availW - gap * (count - 1)) / count;
      for (let i = 0; i < count; i++) {
        boxes.push({
          id: `tab_machine_${i}`,
          action: 'SELECT_MACHINE',
          payload: i,
          x: startX + i * (tabW + gap),
          y: 124,
          width: tabW,
          height: 34,
        });
      }
    }
    return boxes;
  }

  function drawGaugeBar(ctx, x, y, w, h, ratio, fillColor, sweetMinRatio = null, sweetMaxRatio = null) {
    roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = 'rgba(7, 14, 26, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const clamped = clamp(ratio, 0, 1);
    if (clamped > 0.01) {
      roundRect(ctx, x + 1.5, y + 1.5, Math.max(5, (w - 3) * clamped), h - 3, 5);
      ctx.fillStyle = fillColor;
      ctx.fill();
      // Glass specular top strip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(x + 3, y + 2, Math.max(2, (w - 6) * clamped), Math.max(2, h * 0.28));
    }

    if (sweetMinRatio !== null && sweetMaxRatio !== null) {
      const sx = x + w * clamp(sweetMinRatio, 0, 1);
      const sw = w * clamp(sweetMaxRatio - sweetMinRatio, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx, y - 1, sw, h + 2);
      ctx.restore();
    }
  }

  function drawMiniIcon(ctx, kind, x, y, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    if (kind === 'flame') {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.quadraticCurveTo(x + 5, y, x + 3, y + 5);
      ctx.quadraticCurveTo(x, y + 7, x - 3, y + 5);
      ctx.quadraticCurveTo(x - 5, y, x, y - 6);
      ctx.fill();
    } else if (kind === 'gauge') {
      ctx.beginPath();
      ctx.arc(x, y + 1, 5.5, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + 1);
      ctx.lineTo(x + 3.5, y - 3);
      ctx.stroke();
    } else if (kind === 'vial') {
      ctx.beginPath();
      ctx.arc(x, y + 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 2, y - 5, 4, 4);
    } else if (kind === 'drop') {
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.quadraticCurveTo(x + 4.5, y + 2, x, y + 5);
      ctx.quadraticCurveTo(x - 4.5, y + 2, x, y - 5);
      ctx.fill();
    } else if (kind === 'snow') {
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderTopBar(ctx, state, audio) {
    const cfg = state.levelConfig;
    drawFantasyPanel(ctx, 16, 10, 1248, 52, 11);

    // Level tag + objective
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 16px "Georgia", "Trebuchet MS", serif';
    ctx.fillText(`BASIN ${cfg.id} — ${cfg.name.toUpperCase()}`, 32, 32, 456);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillText(cfg.objectiveText, 32, 51, 456);

    // Score crest
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.fillText('ALCHEMIST SCORE', 502, 26);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText(String(state.score).padStart(5, '0'), 502, 47);

    // Ambient Temp pill
    const ambColor =
      state.ambientPhase === 'EXPANSION'
        ? '#fb923c'
        : state.ambientPhase === 'CONTRACTION'
          ? '#38bdf8'
          : '#34d399';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.fillText(`AMBIENT (${state.ambientPhase})`, 616, 26);
    ctx.fillStyle = ambColor;
    ctx.font = 'bold 17px Consolas, monospace';
    ctx.fillText(`${state.ambientTemperature.toFixed(1)}°C`, 616, 47);

    // Completed Elixirs + per-rig crystals
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.fillText('PURE ELIXIRS', 784, 26);
    ctx.fillStyle = COLORS.purityPurple;
    ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText(`${state.completedElixirs} / ${state.requiredElixirs}`, 784, 47);

    let dotX = 870;
    state.machines.forEach((m) => {
      const done = m.completedElixirs >= cfg.minElixirsPerMachine;
      ctx.save();
      ctx.beginPath();
      ctx.arc(dotX, 41, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = done ? COLORS.purityPurple : 'rgba(148,163,184,0.22)';
      ctx.fill();
      ctx.strokeStyle = done ? '#fae8ff' : '#64748b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      dotX += 19;
    });

    // Top-right Action Buttons
    const btns = [
      { x: 1004, w: 58, label: audio && audio.muted ? 'MUTE' : 'SFX' },
      { x: 1068, w: 64, label: 'RETRY' },
      { x: 1138, w: 58, label: 'PAUSE' },
      { x: 1202, w: 60, label: 'MENU' },
    ];
    btns.forEach((b) => {
      roundRect(ctx, b.x, 18, b.w, 34, 7);
      ctx.fillStyle = 'rgba(24, 42, 68, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(231, 190, 116, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, 39);
      ctx.textAlign = 'left';
    });
  }

  function renderEruptionAndHintBanner(ctx, state) {
    const cfg = state.levelConfig;
    const x = 28;
    const y = 72;
    const w = 910;
    const h = 36;

    const isErupting = state.eruptionPhase === 'ERUPTING';
    const isBuilding = state.eruptionPhase === 'BUILDING';
    roundRect(ctx, x, y, w, h, 9);
    ctx.fillStyle = isErupting
      ? 'rgba(127, 29, 29, 0.9)'
      : isBuilding
        ? 'rgba(120, 53, 15, 0.88)'
        : 'rgba(10, 20, 34, 0.82)';
    ctx.fill();
    ctx.strokeStyle = isErupting
      ? '#f87171'
      : isBuilding
        ? '#fbbf24'
        : 'rgba(212, 163, 89, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (cfg.eruptionEnabled) {
      const badgeColor = isErupting
        ? '#fecaca'
        : isBuilding
          ? '#fde68a'
          : state.eruptionPhase === 'SUBSIDING'
            ? '#7dd3fc'
            : '#86efac';
      ctx.fillStyle = badgeColor;
      ctx.font = 'bold 13px Consolas, monospace';
      const timerStr = `${Math.max(0, state.eruptionTimer).toFixed(1)}s`;
      ctx.fillText(`ERUPTION: ${state.eruptionPhase} (${timerStr})`, x + 14, y + 23);

      const hint = cfg.tutorialHints[Math.floor(state.elapsedTime / 7) % cfg.tutorialHints.length] || '';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(hint, x + 295, y + 22, w - 310);
    } else {
      const hints = cfg.tutorialHints;
      const hint = hints[Math.floor(state.elapsedTime / 6.5) % hints.length] || cfg.description;
      ctx.fillStyle = COLORS.coolCyan;
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.fillText('AERIN NOTE:', x + 14, y + 22);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px "Trebuchet MS", sans-serif';
      ctx.fillText(hint, x + 106, y + 22, w - 122);
    }
  }

  function renderInspectorPanel(ctx, state, aerin) {
    const cfg = state.levelConfig;
    const px = 954;
    const py = 72;
    const pw = 310;
    const ph = 574;

    drawFantasyPanel(ctx, px, py, pw, ph, 13);

    // Aerin live reactive portrait medallion in top-left of Inspector
    if (aerin && typeof aerin.renderPortrait === 'function') {
      aerin.renderPortrait(ctx, px + 34, py + 29, 20, state);
    }

    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 14px "Georgia", "Trebuchet MS", serif';
    ctx.fillText('ALEMBIC CONSOLE', px + 64, py + 27);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(
      state.overheating ? 'Aerin: Watch the heat!' : 'Aerin: Keep gauges in sweet spot',
      px + 64,
      py + 42
    );

    // Machine Tabs
    const count = state.machines.length;
    const startX = 970;
    const availW = 274;
    const gap = 6;
    const tabW = (availW - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      const m = state.machines[i];
      const tx = startX + i * (tabW + gap);
      const ty = 124;
      roundRect(ctx, tx, ty, tabW, 34, 7);
      ctx.fillStyle = m.selected ? 'rgba(34, 211, 238, 0.22)' : 'rgba(20, 34, 54, 0.9)';
      ctx.fill();
      ctx.strokeStyle = m.overheating
        ? COLORS.critRed
        : m.selected
          ? COLORS.coolCyan
          : 'rgba(212, 163, 89, 0.35)';
      ctx.lineWidth = m.selected ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = getTempColor(m.temperature, cfg);
      ctx.beginPath();
      ctx.arc(tx + 12, ty + 17, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.fillText(`#${i + 1} (${m.completedElixirs})`, tx + 22, ty + 21);
    }

    const m = state.machines[state.selectedMachineIndex] || state.machines[0];
    const tColor = getTempColor(m.temperature, cfg);
    const tLabel = getTempLabel(m.temperature, cfg);

    // Selected machine header
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 16px "Georgia", "Trebuchet MS", serif';
    ctx.fillText(m.name, px + 16, 180);
    ctx.fillStyle = m.routeBlocked ? COLORS.critRed : COLORS.safeGreen;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(m.routeBlocked ? 'PIPE BLOCKED!' : 'STEAM ACTIVE', px + pw - 16, 180);
    ctx.textAlign = 'left';

    // 1. Flask Temperature
    drawMiniIcon(ctx, 'flame', px + 22, 204, tColor);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('FLASK TEMP', px + 34, 208);
    ctx.fillStyle = tColor;
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.temperature.toFixed(1)}°C [${tLabel}]`, px + pw - 16, 208);
    ctx.textAlign = 'left';
    drawGaugeBar(
      ctx,
      px + 16,
      216,
      278,
      14,
      (m.temperature - 15) / (cfg.overheatTemp + 10 - 15),
      tColor,
      (cfg.sweetTempMin - 15) / (cfg.overheatTemp + 10 - 15),
      (cfg.sweetTempMax - 15) / (cfg.overheatTemp + 10 - 15)
    );
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(`Sweet Spot: ${cfg.sweetTempMin}-${cfg.sweetTempMax}°C | Shatter: ${cfg.overheatTemp}°C`, px + 16, 244);

    // 2. Steam Pressure
    const pInSweet = m.steamPressure >= cfg.sweetPressureMin && m.steamPressure <= cfg.sweetPressureMax;
    const pColor = m.steamPressure > cfg.sweetPressureMax + 12 ? COLORS.warnYellow : COLORS.steamBlue;
    drawMiniIcon(ctx, 'gauge', px + 22, 268, pColor);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('STEAM PRESSURE', px + 34, 272);
    ctx.fillStyle = pInSweet ? COLORS.steamBlue : COLORS.warnYellow;
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.steamPressure.toFixed(0)} PSI`, px + pw - 16, 272);
    ctx.textAlign = 'left';
    drawGaugeBar(
      ctx,
      px + 16,
      280,
      278,
      14,
      m.steamPressure / 120,
      pColor,
      cfg.sweetPressureMin / 120,
      cfg.sweetPressureMax / 120
    );
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(`Optimal Band: ${cfg.sweetPressureMin}-${cfg.sweetPressureMax} PSI`, px + 16, 308);

    // 3. Elixir Purity (Purple)
    const purityOk = m.purity >= cfg.minPurity;
    drawMiniIcon(ctx, 'vial', px + 22, 329, COLORS.purityPurple);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('ELIXIR PURITY', px + 34, 333);
    ctx.fillStyle = purityOk ? COLORS.purityPurple : COLORS.warnYellow;
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.purity.toFixed(0)}% (Min ${cfg.minPurity}%)`, px + pw - 16, 333);
    ctx.textAlign = 'left';
    drawGaugeBar(ctx, px + 16, 341, 278, 14, m.purity / 100, COLORS.purityPurple, cfg.minPurity / 100, 1);

    // 4. Condensation Progress
    drawMiniIcon(ctx, 'drop', px + 22, 371, '#a78bfa');
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('CONDENSATION', px + 34, 375);
    ctx.fillStyle = '#a78bfa';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.condensation.toFixed(0)}%`, px + pw - 16, 375);
    ctx.textAlign = 'left';
    drawGaugeBar(ctx, px + 16, 383, 162, 14, m.condensation / 100, '#8b5cf6');

    // Steam Flow adjuster
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`STEAM FLOW: ${m.steamFlow.toFixed(0)}%`, px + 16, 419);
    drawGaugeBar(ctx, px + 16, 427, 162, 12, m.steamFlow / 100, COLORS.steamBlue);

    [
      { x: 1144, label: '-5%' },
      { x: 1198, label: '+5%' },
    ].forEach((b) => {
      roundRect(ctx, b.x, 400, 46, 28, 6);
      ctx.fillStyle = 'rgba(24, 52, 86, 0.94)';
      ctx.fill();
      ctx.strokeStyle = COLORS.steamBlue;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + 23, 418);
      ctx.textAlign = 'left';
    });

    // Coolant Reserve bar
    drawMiniIcon(ctx, 'snow', px + 22, 460, COLORS.coolCyan);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('CRYO COOLANT', px + 34, 464);
    ctx.fillStyle = COLORS.coolCyan;
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${state.coolantEnergy.toFixed(0)}%`, px + pw - 16, 464);
    ctx.textAlign = 'left';
    drawGaugeBar(ctx, px + 16, 472, 278, 12, state.coolantEnergy / state.coolantMax, COLORS.coolCyan);

    // Overheat countdown or Batch summary
    if (m.overheating) {
      const ratio = 1 - clamp(m.overheatTimer / cfg.overheatGraceSec, 0, 1);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText(
        `SHATTER IN ${(cfg.overheatGraceSec - m.overheatTimer).toFixed(1)}s — COOL NOW!`,
        px + 16,
        508
      );
      drawGaugeBar(ctx, px + 16, 516, 278, 12, ratio, COLORS.critRed);
    } else {
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(`Batch: ${m.completedElixirs} Pure | ${m.impureCount} Impure`, px + 16, 510);
      if (state.routes.filter((r) => r.machineId === m.id).length > 1) {
        const activeR = state.routes.find((r) => r.id === m.activeRouteId);
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(`Route: ${activeR ? activeR.label : '-'} (Click wheel to swap)`, px + 16, 529);
      }
    }

    // Vent & Cool Action Buttons
    roundRect(ctx, 970, 548, 132, 42, 9);
    ctx.fillStyle = m.ventingActive ? 'rgba(56, 189, 248, 0.42)' : 'rgba(14, 116, 144, 0.72)';
    ctx.fill();
    ctx.strokeStyle = COLORS.steamBlue;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VENT [SPACE]', 1036, 574);

    roundRect(ctx, 1112, 548, 132, 42, 9);
    ctx.fillStyle = m.coolingActive ? 'rgba(34, 211, 238, 0.44)' : 'rgba(29, 78, 216, 0.72)';
    ctx.fill();
    ctx.strokeStyle = COLORS.coolCyan;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = COLORS.textMain;
    ctx.fillText('COOL [C]', 1178, 574);
    ctx.textAlign = 'left';

    // Game Status footer inside Inspector
    roundRect(ctx, 970, 600, 274, 36, 8);
    ctx.fillStyle = 'rgba(8, 16, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px "Trebuchet MS", sans-serif';
    const msg = state.statusMessage.length > 42 ? state.statusMessage.slice(0, 41) + '...' : state.statusMessage;
    ctx.fillText(msg, 980, 622);
  }

  function renderControlsStrip(ctx) {
    drawFantasyPanel(ctx, 16, 656, 1248, 48, 11);

    const controls = [
      ['W / UP', '+Steam Flow'],
      ['S / DOWN', '-Steam Flow'],
      ['SPACE', 'Vent Pressure'],
      ['C', 'Cool Flask'],
      ['CLICK / 1-4', 'Select Rig / Route Valve'],
      ['R', 'Restart'],
      ['ESC', 'Pause'],
    ];

    let x = 28;
    controls.forEach(([key, desc]) => {
      ctx.font = 'bold 11px Consolas, monospace';
      const kw = ctx.measureText(key).width + 14;
      roundRect(ctx, x, 667, kw, 25, 6);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.58)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = COLORS.gold;
      ctx.fillText(key, x + 7, 684);

      x += kw + 7;
      ctx.fillStyle = COLORS.textMain;
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(desc, x, 684);
      x += ctx.measureText(desc).width + 20;
    });
  }

  function renderHUD(ctx, state, audio, aerin = null) {
    renderTopBar(ctx, state, audio);
    renderEruptionAndHintBanner(ctx, state);
    renderInspectorPanel(ctx, state, aerin);
    renderControlsStrip(ctx);
  }

  const HUD = {
    COLORS,
    roundRect,
    drawFantasyPanel,
    getTempColor,
    getTempLabel,
    getGameplayHitboxes,
    renderHUD,
  };

  ns.HUD = HUD;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = HUD;
  }
})(typeof window !== 'undefined' ? window : globalThis);
