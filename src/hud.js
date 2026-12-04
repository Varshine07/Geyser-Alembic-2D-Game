(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const clamp = Collision.clamp;

  const COLORS = {
    panelBg: 'rgba(13, 24, 38, 0.90)',
    panelBorder: '#b38343',
    panelSubtle: 'rgba(255, 255, 255, 0.08)',
    safeGreen: '#22c55e',
    warnYellow: '#facc15',
    critRed: '#ef4444',
    steamBlue: '#38bdf8',
    coolCyan: '#22d3ee',
    purityPurple: '#c084fc',
    textMain: '#f1f5f9',
    textMuted: '#94a3b8',
    gold: '#f6c46f',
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
      { id: 'btn_flow_down', action: 'FLOW_DOWN', x: 1144, y: 392, width: 46, height: 28 },
      { id: 'btn_flow_up', action: 'FLOW_UP', x: 1198, y: 392, width: 46, height: 28 },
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
          y: 114,
          width: tabW,
          height: 36,
        });
      }
    }
    return boxes;
  }

  function drawGaugeBar(ctx, x, y, w, h, ratio, fillColor, sweetMinRatio = null, sweetMaxRatio = null) {
    roundRect(ctx, x, y, w, h, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const clamped = clamp(ratio, 0, 1);
    if (clamped > 0.01) {
      roundRect(ctx, x + 1, y + 1, Math.max(4, (w - 2) * clamped), h - 2, 4);
      ctx.fillStyle = fillColor;
      ctx.fill();
    }

    // Sweet-spot bracket overlay
    if (sweetMinRatio !== null && sweetMaxRatio !== null) {
      const sx = x + w * clamp(sweetMinRatio, 0, 1);
      const sw = w * clamp(sweetMaxRatio - sweetMinRatio, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx, y - 1, sw, h + 2);
      ctx.restore();
    }
  }

  function renderTopBar(ctx, state, audio) {
    const cfg = state.levelConfig;
    roundRect(ctx, 16, 12, 1248, 48, 10);
    ctx.fillStyle = COLORS.panelBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Level tag
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`LVL ${cfg.id}: ${cfg.name.toUpperCase()}`, 30, 34, 460);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillText(cfg.objectiveText, 30, 51, 460);

    // Score pill
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText('SCORE', 505, 27);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText(String(state.score).padStart(5, '0'), 505, 48);

    // Ambient Temp pill
    const ambColor =
      state.ambientPhase === 'EXPANSION'
        ? '#fb923c'
        : state.ambientPhase === 'CONTRACTION'
          ? '#38bdf8'
          : '#34d399';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText(`AMBIENT (${state.ambientPhase})`, 602, 27);
    ctx.fillStyle = ambColor;
    ctx.font = 'bold 17px Consolas, monospace';
    ctx.fillText(`${state.ambientTemperature.toFixed(1)}°C`, 602, 48);

    // Completed Elixirs pill
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText('PURE ELIXIRS', 782, 27);
    ctx.fillStyle = COLORS.purityPurple;
    ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText(`${state.completedElixirs} / ${state.requiredElixirs}`, 782, 48);

    // Per-machine min-elixir indicator dots
    let dotX = 870;
    state.machines.forEach((m) => {
      const done = m.completedElixirs >= cfg.minElixirsPerMachine;
      ctx.beginPath();
      ctx.arc(dotX, 42, 6, 0, Math.PI * 2);
      ctx.fillStyle = done ? COLORS.purityPurple : 'rgba(148,163,184,0.3)';
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.stroke();
      dotX += 18;
    });

    // Top-right Action Buttons
    const btns = [
      { x: 1004, w: 58, label: audio && audio.muted ? 'MUTE' : 'SFX' },
      { x: 1068, w: 64, label: 'RETRY' },
      { x: 1138, w: 58, label: 'PAUSE' },
      { x: 1202, w: 60, label: 'MENU' },
    ];
    btns.forEach((b) => {
      roundRect(ctx, b.x, 18, b.w, 34, 6);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(231, 190, 116, 0.55)';
      ctx.lineWidth = 1.2;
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

    roundRect(ctx, x, y, w, h, 8);
    const isErupting = state.eruptionPhase === 'ERUPTING';
    const isBuilding = state.eruptionPhase === 'BUILDING';
    ctx.fillStyle = isErupting
      ? 'rgba(153, 27, 27, 0.88)'
      : isBuilding
        ? 'rgba(146, 64, 14, 0.85)'
        : 'rgba(13, 24, 38, 0.78)';
    ctx.fill();
    ctx.strokeStyle = isErupting
      ? '#f87171'
      : isBuilding
        ? '#fbbf24'
        : 'rgba(92, 225, 230, 0.32)';
    ctx.lineWidth = 1.3;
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
      ctx.fillText('BASIN GUIDE:', x + 14, y + 22);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px "Trebuchet MS", sans-serif';
      ctx.fillText(hint, x + 108, y + 22, w - 122);
    }
  }

  function renderInspectorPanel(ctx, state) {
    const cfg = state.levelConfig;
    const px = 954;
    const py = 72;
    const pw = 310;
    const ph = 574;

    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fillStyle = COLORS.panelBg;
    ctx.fill();
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillText('ALEMBIC TELEMETRY', px + 16, py + 26);

    // Machine Tabs
    const count = state.machines.length;
    const startX = 970;
    const availW = 274;
    const gap = 6;
    const tabW = (availW - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      const m = state.machines[i];
      const tx = startX + i * (tabW + gap);
      const ty = 114;
      roundRect(ctx, tx, ty, tabW, 36, 7);
      ctx.fillStyle = m.selected ? 'rgba(92, 225, 230, 0.2)' : 'rgba(30, 41, 59, 0.85)';
      ctx.fill();
      ctx.strokeStyle = m.overheating
        ? COLORS.critRed
        : m.selected
          ? COLORS.coolCyan
          : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = m.selected ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = getTempColor(m.temperature, cfg);
      ctx.beginPath();
      ctx.arc(tx + 12, ty + 18, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.fillText(`#${i + 1} (${m.completedElixirs})`, tx + 22, ty + 22);
    }

    const m = state.machines[state.selectedMachineIndex] || state.machines[0];
    const tColor = getTempColor(m.temperature, cfg);
    const tLabel = getTempLabel(m.temperature, cfg);

    // Selected machine header
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillText(m.name, px + 16, 174);
    ctx.fillStyle = m.routeBlocked ? COLORS.critRed : COLORS.safeGreen;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(m.routeBlocked ? 'PIPE BLOCKED!' : 'FLOW ACTIVE', px + pw - 16, 174);
    ctx.textAlign = 'left';

    // 1. Flask Temperature
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('FLASK TEMP', px + 16, 202);
    ctx.fillStyle = tColor;
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.temperature.toFixed(1)}°C [${tLabel}]`, px + pw - 16, 202);
    ctx.textAlign = 'left';
    drawGaugeBar(
      ctx,
      px + 16,
      210,
      278,
      14,
      (m.temperature - 15) / (cfg.overheatTemp + 10 - 15),
      tColor,
      (cfg.sweetTempMin - 15) / (cfg.overheatTemp + 10 - 15),
      (cfg.sweetTempMax - 15) / (cfg.overheatTemp + 10 - 15)
    );
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(`Sweet Spot: ${cfg.sweetTempMin}-${cfg.sweetTempMax}°C | Shatter: ${cfg.overheatTemp}°C`, px + 16, 238);

    // 2. Steam Pressure
    const pInSweet = m.steamPressure >= cfg.sweetPressureMin && m.steamPressure <= cfg.sweetPressureMax;
    const pColor = m.steamPressure > cfg.sweetPressureMax + 12 ? COLORS.warnYellow : COLORS.steamBlue;
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('STEAM PRESSURE', px + 16, 266);
    ctx.fillStyle = pInSweet ? COLORS.steamBlue : COLORS.warnYellow;
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.steamPressure.toFixed(0)} PSI`, px + pw - 16, 266);
    ctx.textAlign = 'left';
    drawGaugeBar(
      ctx,
      px + 16,
      274,
      278,
      14,
      m.steamPressure / 120,
      pColor,
      cfg.sweetPressureMin / 120,
      cfg.sweetPressureMax / 120
    );
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(`Optimal Band: ${cfg.sweetPressureMin}-${cfg.sweetPressureMax} PSI`, px + 16, 302);

    // 3. Elixir Purity (Purple)
    const purityOk = m.purity >= cfg.minPurity;
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('ELIXIR PURITY', px + 16, 326);
    ctx.fillStyle = purityOk ? COLORS.purityPurple : COLORS.warnYellow;
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.purity.toFixed(0)}% (Min ${cfg.minPurity}%)`, px + pw - 16, 326);
    ctx.textAlign = 'left';
    drawGaugeBar(ctx, px + 16, 334, 278, 14, m.purity / 100, COLORS.purityPurple, cfg.minPurity / 100, 1);

    // 4. Condensation Progress (Blue-Violet)
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('CONDENSATION', px + 16, 368);
    ctx.fillStyle = '#a78bfa';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${m.condensation.toFixed(0)}%`, px + pw - 16, 368);
    ctx.textAlign = 'left';
    drawGaugeBar(ctx, px + 16, 375, 162, 14, m.condensation / 100, '#8b5cf6');

    // Steam Flow adjuster (- / +)
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`FLOW: ${m.steamFlow.toFixed(0)}%`, px + 16, 412);
    drawGaugeBar(ctx, px + 16, 420, 162, 12, m.steamFlow / 100, COLORS.steamBlue);

    // - and + buttons
    [
      { x: 1144, label: '-5%' },
      { x: 1198, label: '+5%' },
    ].forEach((b) => {
      roundRect(ctx, b.x, 392, 46, 28, 6);
      ctx.fillStyle = 'rgba(30, 58, 95, 0.9)';
      ctx.fill();
      ctx.strokeStyle = COLORS.steamBlue;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + 23, 410);
      ctx.textAlign = 'left';
    });

    // Coolant Reserve bar
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('CRYO COOLANT RESERVE', px + 16, 460);
    ctx.fillStyle = COLORS.coolCyan;
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${state.coolantEnergy.toFixed(0)}%`, px + pw - 16, 460);
    ctx.textAlign = 'left';
    drawGaugeBar(ctx, px + 16, 468, 278, 12, state.coolantEnergy / state.coolantMax, COLORS.coolCyan);

    // Overheat countdown bar if active
    if (m.overheating) {
      const ratio = 1 - clamp(m.overheatTimer / cfg.overheatGraceSec, 0, 1);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText(
        `SHATTER IN ${(cfg.overheatGraceSec - m.overheatTimer).toFixed(1)}s — COOL NOW!`,
        px + 16,
        504
      );
      drawGaugeBar(ctx, px + 16, 512, 278, 12, ratio, COLORS.critRed);
    } else {
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(`Batch Complete: ${m.completedElixirs} Pure | ${m.impureCount} Impure`, px + 16, 506);
      if (state.routes.filter((r) => r.machineId === m.id).length > 1) {
        const activeR = state.routes.find((r) => r.id === m.activeRouteId);
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(`Active Route: ${activeR ? activeR.label : '-'} (Click wheel to swap)`, px + 16, 526);
      }
    }

    // Vent & Cool Action Buttons
    roundRect(ctx, 970, 548, 132, 42, 8);
    ctx.fillStyle = m.ventingActive ? 'rgba(56, 189, 248, 0.35)' : 'rgba(14, 116, 144, 0.65)';
    ctx.fill();
    ctx.strokeStyle = COLORS.steamBlue;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VENT [SPACE]', 1036, 574);

    roundRect(ctx, 1112, 548, 132, 42, 8);
    ctx.fillStyle = m.coolingActive ? 'rgba(34, 211, 238, 0.38)' : 'rgba(29, 78, 216, 0.65)';
    ctx.fill();
    ctx.strokeStyle = COLORS.coolCyan;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = COLORS.textMain;
    ctx.fillText('COOL [C]', 1178, 574);
    ctx.textAlign = 'left';

    // Game Status footer inside Inspector
    roundRect(ctx, 970, 600, 274, 36, 7);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px "Trebuchet MS", sans-serif';
    const msg = state.statusMessage.length > 42 ? state.statusMessage.slice(0, 41) + '...' : state.statusMessage;
    ctx.fillText(msg, 980, 622);
  }

  function renderControlsStrip(ctx) {
    roundRect(ctx, 16, 656, 1248, 48, 10);
    ctx.fillStyle = COLORS.panelBg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(179, 131, 67, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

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
      roundRect(ctx, x, 667, kw, 25, 5);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 225, 230, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = COLORS.coolCyan;
      ctx.fillText(key, x + 7, 684);

      x += kw + 7;
      ctx.fillStyle = COLORS.textMain;
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(desc, x, 684);
      x += ctx.measureText(desc).width + 20;
    });
  }

  function renderHUD(ctx, state, audio) {
    renderTopBar(ctx, state, audio);
    renderEruptionAndHintBanner(ctx, state);
    renderInspectorPanel(ctx, state);
    renderControlsStrip(ctx);
  }

  const HUD = {
    COLORS,
    roundRect,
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
