(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const clamp = Collision.clamp;

  const COLORS = {
    panelBg: 'rgba(10, 20, 34, 0.88)',
    panelBorder: '#e6b655',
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
    bg.addColorStop(0, 'rgba(13, 28, 48, 0.9)');
    bg.addColorStop(1, 'rgba(7, 15, 28, 0.94)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.9;
    ctx.stroke();

    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 2));
    ctx.strokeStyle = COLORS.panelBorderInner;
    ctx.lineWidth = 1;
    ctx.stroke();

    const inset = 7;
    ctx.fillStyle = '#f6c46f';
    [
      [x + inset, y + inset],
      [x + w - inset, y + inset],
      [x + inset, y + h - inset],
      [x + w - inset, y + h - inset],
    ].forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 2, 0, Math.PI * 2);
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

  function computeMachineTabLayout(state) {
    const count = state && state.machines ? state.machines.length : 1;
    const startX = 96;
    const maxW = 248;
    const gap = 5;
    const tabW = Math.min(72, Math.floor((maxW - gap * Math.max(0, count - 1)) / Math.max(1, count)));
    return { count, startX, gap, tabW };
  }

  /**
   * Computes clickable HUD button hitboxes for gameplay state (matching Ref 05-09).
   * @param {object} state
   * @returns {Array<object>}
   */
  function getGameplayHitboxes(state) {
    const boxes = [
      { id: 'btn_pause', action: 'PAUSE', x: 16, y: 650, width: 52, height: 52 },
      { id: 'btn_mute', action: 'TOGGLE_MUTE', x: 1022, y: 20, width: 68, height: 36 },
      { id: 'btn_restart', action: 'RESTART', x: 1096, y: 20, width: 72, height: 36 },
      { id: 'btn_menu', action: 'MENU', x: 1174, y: 20, width: 86, height: 36 },
      { id: 'btn_flow_down', action: 'FLOW_DOWN', x: 468, y: 659, width: 40, height: 34 },
      { id: 'btn_flow_up', action: 'FLOW_UP', x: 514, y: 659, width: 40, height: 34 },
      { id: 'btn_vent', action: 'VENT', x: 974, y: 656, width: 136, height: 40 },
      { id: 'btn_cool', action: 'COOL', x: 1118, y: 656, width: 136, height: 40 },
    ];

    if (state && state.machines) {
      const { count, startX, gap, tabW } = computeMachineTabLayout(state);
      for (let i = 0; i < count; i++) {
        boxes.push({
          id: `tab_machine_${i}`,
          action: 'SELECT_MACHINE',
          payload: i,
          x: startX + i * (tabW + gap),
          y: 659,
          width: tabW,
          height: 34,
        });
      }
    }
    return boxes;
  }

  function drawGaugeBar(ctx, x, y, w, h, ratio, fillColor, sweetMinRatio = null, sweetMaxRatio = null) {
    roundRect(ctx, x, y, w, h, 5);
    ctx.fillStyle = 'rgba(7, 14, 26, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const clamped = clamp(ratio, 0, 1);
    if (clamped > 0.01) {
      roundRect(ctx, x + 1.5, y + 1.5, Math.max(4, (w - 3) * clamped), h - 3, 4);
      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(x + 3, y + 2, Math.max(2, (w - 6) * clamped), Math.max(2, h * 0.28));
    }

    if (sweetMinRatio !== null && sweetMaxRatio !== null) {
      const sx = x + w * clamp(sweetMinRatio, 0, 1);
      const sw = w * clamp(sweetMaxRatio - sweetMinRatio, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx, y - 1, sw, h + 2);
      ctx.restore();
    }
  }

  function drawMiniIcon(ctx, kind, x, y, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.8;
    if (kind === 'flame') {
      // Thermometer / thermal drop icon
      ctx.beginPath();
      ctx.arc(x, y + 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      roundRect(ctx, x - 2.2, y - 7, 4.4, 10, 2);
      ctx.fill();
    } else if (kind === 'gauge') {
      ctx.beginPath();
      ctx.arc(x, y + 1, 6.5, Math.PI * 0.85, Math.PI * 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + 1);
      ctx.lineTo(x + 4.5, y - 3.5);
      ctx.stroke();
    } else if (kind === 'vial') {
      const g = ctx.createRadialGradient(x, y + 2, 1, x, y + 2, 7);
      g.addColorStop(0, '#fae8ff');
      g.addColorStop(0.55, color);
      g.addColorStop(1, '#581c87');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fae8ff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(x - 2.5, y - 7, 5, 4);
    } else if (kind === 'drop') {
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.quadraticCurveTo(x + 5, y + 2, x, y + 6);
      ctx.quadraticCurveTo(x - 5, y + 2, x, y - 5);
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

  /**
   * Compact ornate top status ribbon matching Screens 05-09:
   * [Aerin Medallion] [ Lv. X | Temp | PSI | Purity ]  [ Bottle X / N ]  [ Score & Quick Controls ]
   */
  function renderTopBar(ctx, state, audio, aerin) {
    const cfg = state.levelConfig;
    const m = state.machines[state.selectedMachineIndex] || state.machines[0];
    const tColor = getTempColor(m.temperature, cfg);

    // Main horizontal fantasy status bar
    drawFantasyPanel(ctx, 64, 16, 692, 44, 22);

    // Aerin circular medallion overlapping left edge
    if (aerin && typeof aerin.renderPortrait === 'function') {
      aerin.renderPortrait(ctx, 48, 38, 28, state);
    }

    // Level tag
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 19px "Georgia", "Palatino Linotype", serif';
    ctx.fillText(`Lv. ${cfg.id}`, 86, 45);

    // Temperature
    drawMiniIcon(ctx, 'flame', 162, 38, tColor);
    ctx.fillStyle = tColor;
    ctx.font = 'bold 17px Consolas, monospace';
    ctx.fillText(`${m.temperature.toFixed(0)}°C`, 176, 44);

    // Steam Pressure
    const pInSweet = m.steamPressure >= cfg.sweetPressureMin && m.steamPressure <= cfg.sweetPressureMax;
    const pColor = m.steamPressure > cfg.sweetPressureMax + 10 ? COLORS.warnYellow : '#fde047';
    drawMiniIcon(ctx, 'gauge', 268, 38, pColor);
    ctx.fillStyle = pInSweet ? '#f8fafc' : COLORS.warnYellow;
    ctx.fillText(`${m.steamPressure.toFixed(0)} PSI`, 284, 44);

    // Purity + Required Min
    const purOk = m.purity >= cfg.minPurity;
    drawMiniIcon(ctx, 'drop', 392, 38, purOk ? '#4ade80' : COLORS.warnYellow);
    ctx.fillStyle = purOk ? '#f8fafc' : COLORS.warnYellow;
    ctx.font = 'bold 16px "Georgia", serif';
    ctx.fillText(`Purity: ${m.purity.toFixed(0)}%`, 406, 44);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px Consolas, monospace';
    ctx.fillText(`(>=${cfg.minPurity}%)`, 510, 43);

    // Ambient cycle chip
    const ambCol =
      state.ambientPhase === 'EXPANSION'
        ? '#fb923c'
        : state.ambientPhase === 'CONTRACTION'
          ? '#38bdf8'
          : '#34d399';
    ctx.fillStyle = ambCol;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.fillText(`${state.ambientPhase} ${state.ambientTemperature.toFixed(0)}°C`, 606, 43, 138);

    // Floating Right Elixir Counter Capsule [ 🔮 0 / 3 ]
    drawFantasyPanel(ctx, 770, 16, 128, 44, 22, '#c084fc');
    drawMiniIcon(ctx, 'vial', 798, 38, '#c084fc');
    ctx.fillStyle = '#faf5ff';
    ctx.font = 'bold 19px "Georgia", serif';
    ctx.fillText(`${state.completedElixirs} / ${state.requiredElixirs}`, 816, 45);

    // Score Pill + Top-Right Quick Utility Buttons
    drawFantasyPanel(ctx, 908, 16, 358, 44, 14);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 15px Consolas, monospace';
    ctx.fillText(`★ ${String(state.score).padStart(5, '0')}`, 920, 43);

    const btns = [
      { x: 1022, w: 68, label: audio && audio.muted ? 'MUTE' : 'SFX' },
      { x: 1096, w: 72, label: 'RETRY' },
      { x: 1174, w: 86, label: 'MENU' },
    ];
    btns.forEach((b) => {
      roundRect(ctx, b.x, 20, b.w, 36, 9);
      ctx.fillStyle = 'rgba(18, 38, 66, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 182, 85, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px "Georgia", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w * 0.5, 42);
      ctx.textAlign = 'left';
    });
  }

  function renderEruptionAndHintBanner(ctx, state) {
    const cfg = state.levelConfig;
    const isErupting = state.eruptionPhase === 'ERUPTING';
    const isBuilding = state.eruptionPhase === 'BUILDING';

    // Keep playfield open! Sleek semi-transparent top-center status strip
    const x = 104;
    const y = 66;
    const w = 794;
    const h = 26;

    roundRect(ctx, x, y, w, h, 13);
    ctx.fillStyle = isErupting
      ? 'rgba(127, 29, 29, 0.88)'
      : isBuilding
        ? 'rgba(120, 53, 15, 0.84)'
        : 'rgba(8, 17, 30, 0.68)';
    ctx.fill();
    ctx.strokeStyle = isErupting
      ? '#f87171'
      : isBuilding
        ? '#fbbf24'
        : 'rgba(230, 182, 85, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    if (cfg.eruptionEnabled) {
      const badgeColor = isErupting
        ? '#fecaca'
        : isBuilding
          ? '#fde68a'
          : state.eruptionPhase === 'SUBSIDING'
            ? '#7dd3fc'
            : '#86efac';
      ctx.fillStyle = badgeColor;
      ctx.font = 'bold 12px Consolas, monospace';
      const timerStr = `${Math.max(0, state.eruptionTimer).toFixed(1)}s`;
      ctx.fillText(`ERUPTION: ${state.eruptionPhase} (${timerStr})`, x + 16, y + 17);

      const hint = cfg.tutorialHints[Math.floor(state.elapsedTime / 7) % cfg.tutorialHints.length] || '';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(hint, x + 260, y + 17, w - 276);
    } else {
      const hint =
        cfg.tutorialHints[Math.floor(state.elapsedTime / 6.5) % cfg.tutorialHints.length] || cfg.objectiveText;
      ctx.fillStyle = COLORS.coolCyan;
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      ctx.fillText('AERIN:', x + 14, y + 17);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px "Trebuchet MS", sans-serif';
      ctx.fillText(hint, x + 64, y + 17, w - 80);
    }
  }

  /**
   * Bottom-Left Pause Circle Button (||) + Sleek Bottom Alchemist Dock (matching Ref 05-09).
   */
  function renderBottomDock(ctx, state) {
    const cfg = state.levelConfig;
    const m = state.machines[state.selectedMachineIndex] || state.machines[0];

    // 1. Bottom-Left Ornate Pause Circle Button (Ref 05-09)
    ctx.save();
    ctx.beginPath();
    ctx.arc(42, 676, 25, 0, Math.PI * 2);
    const pGrad = ctx.createLinearGradient(42, 651, 42, 701);
    pGrad.addColorStop(0, '#12365d');
    pGrad.addColorStop(1, '#071528');
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = '#e6b655';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, 33, 666, 6, 20, 2);
    ctx.fill();
    roundRect(ctx, 45, 666, 6, 20, 2);
    ctx.fill();
    ctx.restore();

    // 2. Main Bottom Alchemist Control Dock
    drawFantasyPanel(ctx, 84, 646, 1182, 60, 14);

    // Machine Tabs (#1..#4)
    const { count, startX, gap, tabW } = computeMachineTabLayout(state);
    for (let i = 0; i < count; i++) {
      const unit = state.machines[i];
      const tx = startX + i * (tabW + gap);
      const ty = 659;
      roundRect(ctx, tx, ty, tabW, 34, 8);
      ctx.fillStyle = unit.selected ? 'rgba(14, 116, 144, 0.55)' : 'rgba(16, 29, 48, 0.9)';
      ctx.fill();
      ctx.strokeStyle = unit.overheating
        ? COLORS.critRed
        : unit.selected
          ? COLORS.coolCyan
          : 'rgba(230, 182, 85, 0.42)';
      ctx.lineWidth = unit.selected ? 2 : 1.1;
      ctx.stroke();

      ctx.fillStyle = getTempColor(unit.temperature, cfg);
      ctx.beginPath();
      ctx.arc(tx + 12, ty + 17, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.fillText(`#${i + 1}(${unit.completedElixirs})`, tx + 21, ty + 21);
    }

    // Steam Flow Bar + (-5% / +5%) Buttons
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText(`FLOW: ${m.steamFlow.toFixed(0)}% [W/S]`, 356, 665);
    drawGaugeBar(ctx, 356, 672, 102, 18, m.steamFlow / 100, COLORS.steamBlue);

    [
      { x: 468, label: '-5%' },
      { x: 514, label: '+5%' },
    ].forEach((b) => {
      roundRect(ctx, b.x, 659, 40, 34, 8);
      ctx.fillStyle = 'rgba(18, 46, 78, 0.94)';
      ctx.fill();
      ctx.strokeStyle = COLORS.steamBlue;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = COLORS.textMain;
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + 20, 680);
      ctx.textAlign = 'left';
    });

    // Condensation Progress Bar
    ctx.fillStyle = '#d8b4fe';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillText(`CONDENSATION: ${m.condensation.toFixed(0)}%`, 572, 665);
    drawGaugeBar(ctx, 572, 672, 148, 18, m.condensation / 100, '#9333ea');

    // Cryo Coolant Bar (or Overheat countdown warning!)
    if (m.overheating) {
      const rem = Math.max(0, cfg.overheatGraceSec - m.overheatTimer);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.fillText(`SHATTER IN ${rem.toFixed(1)}s — COOL!`, 736, 665);
      drawGaugeBar(ctx, 736, 672, 222, 18, rem / cfg.overheatGraceSec, COLORS.critRed);
    } else {
      ctx.fillStyle = COLORS.coolCyan;
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      ctx.fillText(`COOLANT: ${state.coolantEnergy.toFixed(0)}%`, 736, 665);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Consolas, monospace';
      ctx.fillText(
        `Sweet ${cfg.sweetTempMin}-${cfg.sweetTempMax}°C | ${cfg.sweetPressureMin}-${cfg.sweetPressureMax}PSI`,
        826,
        665,
        136
      );
      drawGaugeBar(ctx, 736, 672, 222, 18, state.coolantEnergy / state.coolantMax, COLORS.coolCyan);
    }

    // Vent & Cool Primary Dock Action Buttons
    roundRect(ctx, 974, 656, 136, 40, 10);
    ctx.fillStyle = m.ventingActive ? 'rgba(56, 189, 248, 0.5)' : 'rgba(14, 96, 132, 0.88)';
    ctx.fill();
    ctx.strokeStyle = m.ventingActive ? '#fde047' : COLORS.steamBlue;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = COLORS.textMain;
    ctx.font = 'bold 13px "Georgia", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VENT [SPACE]', 1042, 681);

    roundRect(ctx, 1118, 656, 136, 40, 10);
    ctx.fillStyle = m.coolingActive ? 'rgba(34, 211, 238, 0.5)' : 'rgba(29, 78, 216, 0.88)';
    ctx.fill();
    ctx.strokeStyle = m.coolingActive ? '#fde047' : COLORS.coolCyan;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = COLORS.textMain;
    ctx.fillText('COOL [C]', 1186, 681);
    ctx.textAlign = 'left';
  }

  function renderHUD(ctx, state, audio, aerin = null) {
    renderTopBar(ctx, state, audio, aerin);
    renderEruptionAndHintBanner(ctx, state);
    renderBottomDock(ctx, state);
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
