(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);
  const Physics = ns.Physics || (typeof require === 'function' ? require('./physics.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const clamp = Collision.clamp;

  function safeStrokeText(ctx, text, x, y, maxW) {
    if (typeof ctx.strokeText === 'function') {
      if (maxW !== undefined) ctx.strokeText(text, x, y, maxW);
      else ctx.strokeText(text, x, y);
    }
  }

  function drawTitleLogo(ctx, cx, topY, scale = 1) {
    ctx.save();
    ctx.translate(cx, topY);
    ctx.scale(scale, scale);

    // Warm celestial radial bloom behind title
    const bloom = ctx.createRadialGradient(0, 48, 10, 0, 48, 250);
    bloom.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
    bloom.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
    bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, 48, 250, 0, Math.PI * 2);
    ctx.fill();

    // Decorative filigree diamond crest above logo
    ctx.strokeStyle = '#e6b655';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-125, -18);
    ctx.quadraticCurveTo(-55, -34, 0, -24);
    ctx.quadraticCurveTo(55, -34, 125, -18);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(7, -24);
    ctx.lineTo(0, -14);
    ctx.lineTo(-7, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const drawWord = (word, yPos, fontSize) => {
      ctx.font = `bold ${fontSize}px "Georgia", "Palatino Linotype", serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(24, 12, 4, 0.9)';
      safeStrokeText(ctx, word, 0, yPos);

      const g = ctx.createLinearGradient(0, yPos - fontSize * 0.85, 0, yPos + 6);
      g.addColorStop(0, '#fffbeb');
      g.addColorStop(0.45, '#fde047');
      g.addColorStop(0.85, '#eab308');
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g;
      ctx.fillText(word, 0, yPos);
    };

    drawWord('Geyser', 36, 74);
    drawWord('Alembic', 102, 74);

    // Ornate golden spear divider below logo
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-165, 122);
    ctx.lineTo(165, 122);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(0, 114);
    ctx.lineTo(8, 122);
    ctx.lineTo(0, 130);
    ctx.lineTo(-8, 122);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawOrnateButton(ctx, engine, x, y, w, h, label, variant = 'navy', disabled = false) {
    const hovered =
      !disabled && Collision.pointInRect(engine.pointerX, engine.pointerY, { x, y, width: w, height: h });

    ctx.save();
    if (hovered) ctx.translate(0, -1.5);

    // Outer drop shadow
    HUD.roundRect(ctx, x, y + 3, w, h, h * 0.45);
    ctx.fillStyle = 'rgba(4, 9, 18, 0.6)';
    ctx.fill();

    // Pill body
    HUD.roundRect(ctx, x, y, w, h, h * 0.45);
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    if (disabled) {
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(1, '#0f172a');
    } else if (variant === 'gold') {
      grad.addColorStop(0, hovered ? '#f59e0b' : '#d97706');
      grad.addColorStop(1, '#78350f');
    } else if (variant === 'primary') {
      grad.addColorStop(0, hovered ? '#0284c7' : '#0b4a78');
      grad.addColorStop(1, '#071f3b');
    } else {
      grad.addColorStop(0, hovered ? '#164572' : '#0b2b4d');
      grad.addColorStop(1, '#061529');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = disabled ? '#64748b' : hovered ? '#fef08a' : '#e6b655';
    ctx.lineWidth = hovered ? 2.8 : 2.1;
    ctx.stroke();

    // Inner filigree trim
    HUD.roundRect(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(4, h * 0.45 - 4));
    ctx.strokeStyle = hovered ? 'rgba(254, 240, 138, 0.42)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Diamond brass studs on left and right pill ends
    ctx.fillStyle = disabled ? '#64748b' : '#fde68a';
    [x + 12, x + w - 12].forEach((sx) => {
      const sy = y + h * 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx + 4, sy);
      ctx.lineTo(sx, sy + 4);
      ctx.lineTo(sx - 4, sy);
      ctx.closePath();
      ctx.fill();
    });

    ctx.fillStyle = disabled ? '#94a3b8' : '#f8fafc';
    ctx.font = `bold ${h >= 52 ? 19 : 16}px "Georgia", "Trebuchet MS", serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 6, w - 36);
    ctx.restore();
  }

  function drawOrnateFrame(ctx, x, y, w, h, r = 16, borderCol = '#e6b655', fillAlpha = 0.92) {
    ctx.save();
    HUD.roundRect(ctx, x, y + 6, w, h, r);
    ctx.fillStyle = 'rgba(2, 6, 14, 0.55)';
    ctx.fill();

    HUD.roundRect(ctx, x, y, w, h, r);
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, `rgba(12, 30, 52, ${fillAlpha})`);
    bg.addColorStop(1, `rgba(6, 15, 28, ${Math.min(0.97, fillAlpha + 0.04)})`);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    HUD.roundRect(ctx, x + 6, y + 6, w - 12, h - 12, Math.max(4, r - 5));
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Ornate corner flourishes
    ctx.fillStyle = borderCol;
    [
      [x + 12, y + 12, 1, 1],
      [x + w - 12, y + 12, -1, 1],
      [x + 12, y + h - 12, 1, -1],
      [x + w - 12, y + h - 12, -1, -1],
    ].forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * 18);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * 18, cy);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawParchmentScroll(ctx, x, y, w, h) {
    ctx.save();
    // Drop shadow
    HUD.roundRect(ctx, x + 6, y + 8, w, h, 14);
    ctx.fillStyle = 'rgba(6, 10, 18, 0.55)';
    ctx.fill();

    // Main parchment paper
    const paper = ctx.createLinearGradient(x, y, x, y + h);
    paper.addColorStop(0, '#fae6be');
    paper.addColorStop(0.5, '#f2d39c');
    paper.addColorStop(1, '#dfc087');
    HUD.roundRect(ctx, x + 12, y, w - 24, h, 8);
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner ink margin border
    HUD.roundRect(ctx, x + 26, y + 14, w - 52, h - 28, 6);
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Left & right curled scroll rollers
    [x, x + w - 20].forEach((rx) => {
      const roll = ctx.createLinearGradient(rx, y, rx + 20, y);
      roll.addColorStop(0, '#92400e');
      roll.addColorStop(0.45, '#f5d093');
      roll.addColorStop(1, '#78350f');
      HUD.roundRect(ctx, rx, y - 6, 20, h + 12, 8);
      ctx.fillStyle = roll;
      ctx.fill();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });

    // Top azure jewel clasp
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + 4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlowingElixirBottle(ctx, cx, cy, scale, time) {
    ctx.save();
    ctx.translate(cx, cy + Math.sin(time * 2.8) * 5);
    ctx.scale(scale, scale);

    // Radiant light rays behind flask
    const ray = ctx.createRadialGradient(0, 12, 8, 0, 12, 115);
    ray.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
    ray.addColorStop(0.45, 'rgba(192, 132, 252, 0.38)');
    ray.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.arc(0, 12, 115, 0, Math.PI * 2);
    ctx.fill();

    // Round crystal flask body
    ctx.fillStyle = 'rgba(88, 28, 135, 0.85)';
    ctx.strokeStyle = '#fae8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 18, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Swirling glowing purple potion inside
    const liq = ctx.createRadialGradient(-8, 10, 4, 0, 20, 38);
    liq.addColorStop(0, '#f5d0fe');
    liq.addColorStop(0.45, '#a855f7');
    liq.addColorStop(1, '#4c1d95');
    ctx.fillStyle = liq;
    ctx.beginPath();
    ctx.arc(0, 20, 35, 0, Math.PI * 2);
    ctx.fill();

    // Bottle neck & cork stopper
    HUD.roundRect(ctx, -13, -36, 26, 22, 4);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.fill();
    ctx.strokeStyle = '#fae8ff';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    HUD.roundRect(ctx, -10, -48, 20, 14, 3);
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Specular highlight crescent
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 18, 30, Math.PI * 1.12, Math.PI * 1.48);
    ctx.stroke();

    // Orbiting sparkles
    for (let i = 0; i < 6; i++) {
      const a = time * 1.4 + i * ((Math.PI * 2) / 6);
      const sx = Math.cos(a) * 58;
      const sy = 12 + Math.sin(a) * 44;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 + Math.sin(time * 5 + i) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, r, filled = true) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? '#fbbf24' : 'rgba(148, 163, 184, 0.25)';
    ctx.fill();
    ctx.strokeStyle = filled ? '#fef08a' : '#64748b';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function getHitboxes(state, stateRef) {
    const gs = state.gameState;
    const boxes = [];
    const unlockedLevel = stateRef ? stateRef.unlockedLevel : 1;

    if (gs === Physics.GAME_STATES.MENU) {
      boxes.push({ id: 'menu_play', action: 'OPEN_LEVEL_INTRO', payload: 1, x: 695, y: 282, width: 340, height: 56 });
      boxes.push({ id: 'menu_levels', action: 'OPEN_LEVEL_SELECT', x: 695, y: 352, width: 340, height: 56 });
      boxes.push({ id: 'menu_instructions', action: 'OPEN_INSTRUCTIONS', x: 695, y: 422, width: 340, height: 56 });
      boxes.push({ id: 'menu_settings', action: 'OPEN_SETTINGS', x: 695, y: 492, width: 340, height: 56 });
      boxes.push({ id: 'menu_story_intro', action: 'REPLAY_STORY_INTRO', x: 24, y: 658, width: 158, height: 38 });
      boxes.push({ id: 'menu_credits', action: 'OPEN_CREDITS', x: 1126, y: 658, width: 130, height: 38 });
    } else if (gs === Physics.GAME_STATES.STORY_INTRO) {
      boxes.push({ id: 'story_skip', action: 'SKIP_STORY_INTRO', x: 1106, y: 22, width: 150, height: 42 });
      boxes.push({ id: 'story_next', action: 'ADVANCE_STORY_SCENE', x: 1116, y: 644, width: 140, height: 42 });
    } else if (gs === Physics.GAME_STATES.LEVEL_INTRO) {
      const lvlId = (stateRef && stateRef.introLevelId) || 1;
      boxes.push({ id: 'intro_start', action: 'START_LEVEL', payload: lvlId, x: 825, y: 572, width: 270, height: 58 });
      boxes.push({ id: 'intro_back', action: 'OPEN_LEVEL_SELECT', x: 710, y: 580, width: 100, height: 42 });
    } else if (gs === Physics.GAME_STATES.PAUSED) {
      boxes.push({ id: 'pause_resume', action: 'RESUME', x: 645, y: 266, width: 340, height: 56 });
      boxes.push({ id: 'pause_settings', action: 'OPEN_SETTINGS', x: 645, y: 342, width: 340, height: 56 });
      boxes.push({ id: 'pause_menu', action: 'OPEN_MENU', x: 645, y: 418, width: 340, height: 56 });
    } else if (gs === Physics.GAME_STATES.SETTINGS) {
      // 3 Category Tabs: Audio (SFX), Controls, Display
      for (let i = 0; i < 3; i++) {
        boxes.push({
          id: `set_tab_${i}`,
          action: 'SET_SETTINGS_TAB',
          payload: i,
          x: 525 + i * 192,
          y: 196,
          width: 176,
          height: 54,
        });
      }
      // Close X
      boxes.push({ id: 'set_close', action: 'CLOSE_SETTINGS', x: 1076, y: 124, width: 38, height: 38 });

      const tab = (stateRef && stateRef.settingsTab) || 0;
      if (tab === 0) {
        boxes.push({ id: 'slider_music', action: 'SET_MUSIC_VOLUME', isSlider: true, x: 685, y: 310, width: 295, height: 32 });
        boxes.push({ id: 'toggle_music_icon', action: 'TOGGLE_MUSIC', x: 998, y: 308, width: 42, height: 36 });
        boxes.push({ id: 'slider_sfx', action: 'SET_SFX_VOLUME', isSlider: true, x: 685, y: 374, width: 295, height: 32 });
        boxes.push({ id: 'toggle_sfx_icon', action: 'TOGGLE_MUTE', x: 998, y: 372, width: 42, height: 36 });
        boxes.push({ id: 'slider_anim', action: 'SET_ANIM_INTENSITY', isSlider: true, x: 685, y: 438, width: 295, height: 32 });
        boxes.push({ id: 'toggle_shake_icon', action: 'TOGGLE_SHAKE', x: 998, y: 436, width: 42, height: 36 });
      } else if (tab === 2) {
        boxes.push({ id: 'set_replay_story', action: 'REPLAY_STORY_INTRO', x: 565, y: 280, width: 465, height: 48 });
        boxes.push({ id: 'set_shake', action: 'TOGGLE_SHAKE', x: 565, y: 344, width: 465, height: 48 });
        boxes.push({
          id: 'set_reset',
          action: 'RESET_PROGRESS',
          payload: unlockedLevel,
          x: 565,
          y: 408,
          width: 465,
          height: 48,
        });
      }

      boxes.push({ id: 'set_default', action: 'DEFAULT_SETTINGS', x: 565, y: 536, width: 205, height: 52 });
      boxes.push({ id: 'set_apply', action: 'APPLY_SETTINGS', x: 830, y: 536, width: 205, height: 52 });
    } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
      boxes.push({ id: 'inst_got_it', action: 'OPEN_MENU', x: 715, y: 572, width: 190, height: 50 });
    } else if (gs === Physics.GAME_STATES.LEVEL_COMPLETE) {
      boxes.push({ id: 'complete_next', action: 'NEXT_LEVEL', x: 525, y: 575, width: 230, height: 54 });
      boxes.push({ id: 'complete_menu', action: 'OPEN_MENU', x: 785, y: 575, width: 230, height: 54 });
    } else if (gs === Physics.GAME_STATES.GAME_OVER) {
      boxes.push({ id: 'over_retry', action: 'RESTART', x: 560, y: 515, width: 225, height: 54 });
      boxes.push({ id: 'over_menu', action: 'OPEN_MENU', x: 825, y: 515, width: 225, height: 54 });
    } else if (gs === Physics.GAME_STATES.VICTORY) {
      boxes.push({ id: 'victory_credits', action: 'OPEN_CREDITS', x: 740, y: 590, width: 175, height: 50 });
      boxes.push({ id: 'victory_again', action: 'OPEN_LEVEL_INTRO', payload: 1, x: 930, y: 590, width: 155, height: 50 });
      boxes.push({ id: 'victory_menu', action: 'OPEN_MENU', x: 1100, y: 590, width: 145, height: 50 });
    } else if (gs === Physics.GAME_STATES.CREDITS) {
      boxes.push({ id: 'credits_back', action: 'OPEN_MENU', x: 545, y: 640, width: 190, height: 48 });
    }

    return boxes;
  }

  function renderCinematicOpening(ctx, engine) {
    const t = engine.introTimer;
    const progress = clamp(t / Math.max(0.1, engine.introDuration), 0, 1);
    const zoom = 1.0 + progress * 0.06;

    ctx.save();
    ctx.translate(640, 360);
    ctx.scale(zoom, zoom);
    ctx.translate(-640, -360);
    engine.drawThemeBackdrop(ctx, 'citadel', 0, 0.06);

    // Radiant ascending Eternal Geyser golden light plume over citadel spire
    const plume = ctx.createLinearGradient(960, 0, 960, 420);
    plume.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
    plume.addColorStop(0.5, 'rgba(253, 224, 71, 0.16)');
    plume.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.moveTo(905, 0);
    ctx.lineTo(1015, 0);
    ctx.lineTo(975, 420);
    ctx.lineTo(945, 420);
    ctx.closePath();
    ctx.fill();

    // Floating golden kingdom sparks
    for (let i = 0; i < 18; i++) {
      const sp = (engine.visualTime * 0.35 + i * 0.13) % 1;
      const sx = 80 + ((i * 69) % 1120);
      const sy = 680 - sp * 620;
      ctx.fillStyle = i % 3 === 0 ? `rgba(125, 211, 252, ${1 - sp})` : `rgba(253, 224, 71, ${1 - sp})`;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(sp * 6 + i) * 14, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scenic Aerin standing on the left cliff gazing across at the citadel
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 185, 535, 1.5, 'IDLE');
      engine.aerin.facing = prevFacing;
    }
    ctx.restore();

    // Centered Hero Stacked Title Logo & Subtitle
    const fadeIn = clamp(t / 1.1, 0, 1);
    ctx.save();
    ctx.globalAlpha = fadeIn;
    drawTitleLogo(ctx, 640, 275, 1.12);

    ctx.textAlign = 'center';
    ctx.font = 'bold 24px "Georgia", "Palatino Linotype", serif';
    ctx.strokeStyle = 'rgba(10, 18, 32, 0.88)';
    ctx.lineWidth = 4;
    safeStrokeText(ctx, 'A Lost Kingdom Awaits...', 640, 444);
    ctx.fillStyle = '#fffbeb';
    ctx.fillText('A Lost Kingdom Awaits...', 640, 444);

    // Subtle animated narrative beat along bottom edge
    let beat = '';
    if (t < 3.0) {
      beat = 'Beneath golden spires, five ancient geothermal basins wait to be restored.';
    } else if (t < 6.2) {
      beat = 'Master steam, pressure, and cooling to distill pure magical elixirs.';
    } else {
      beat = 'Young alchemist Aerin steps forward to awaken the Eternal Geyser.';
    }
    HUD.roundRect(ctx, 250, 636, 780, 42, 12);
    ctx.fillStyle = 'rgba(7, 17, 32, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 182, 85, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'italic 17px "Georgia", serif';
    ctx.fillText(beat, 640, 663, 740);
    ctx.restore();

    // Top-right Ornate Skip Pill
    drawOrnateButton(ctx, engine, 1118, 22, 134, 42, 'Skip  >>', 'navy');
  }

  function renderMainMenu(ctx, engine) {
    // Soft sun-dappled right gradient scrim for crisp button contrast
    const scrim = ctx.createLinearGradient(540, 0, 1280, 0);
    scrim.addColorStop(0, 'rgba(6, 15, 30, 0)');
    scrim.addColorStop(0.45, 'rgba(6, 15, 30, 0.36)');
    scrim.addColorStop(1, 'rgba(6, 15, 30, 0.55)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, 1280, 720);

    // Large hero Aerin on the left meadow cliff
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 290, 695, 3.15, 'IDLE');
      engine.aerin.facing = prevFacing;
    }

    // Stacked Golden Fantasy Title above right button stack
    drawTitleLogo(ctx, 865, 132, 1.02);

    // Vertical Stacked Navy/Gold Pill Buttons (Ref 02)
    drawOrnateButton(ctx, engine, 695, 282, 340, 56, 'Play', 'primary');
    drawOrnateButton(ctx, engine, 695, 352, 340, 56, 'Level Select', 'navy');
    drawOrnateButton(ctx, engine, 695, 422, 340, 56, 'How to Play', 'navy');
    drawOrnateButton(ctx, engine, 695, 492, 340, 56, 'Settings', 'navy');

    // Replay Story Intro & Discreet Credits link bottom corners
    drawOrnateButton(ctx, engine, 24, 658, 158, 38, 'Story Intro', 'gold');
    drawOrnateButton(ctx, engine, 1126, 658, 130, 38, 'Credits', 'navy');
  }

  function renderLevelIntro(ctx, engine, stateRef) {
    const lvlId = (stateRef && stateRef.introLevelId) || 1;
    const lvl = Levels.getLevelConfig(lvlId) || Levels.getLevelConfig(1);

    // Full-screen painted level backdrop with moody vignette on the right card side
    engine.drawThemeBackdrop(ctx, lvl.theme, 0, 0.14);
    const scrim = ctx.createLinearGradient(480, 0, 1280, 0);
    scrim.addColorStop(0, 'rgba(6, 12, 24, 0)');
    scrim.addColorStop(0.55, 'rgba(6, 12, 24, 0.58)');
    scrim.addColorStop(1, 'rgba(6, 12, 24, 0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, 1280, 720);

    // Right Ornate Narrative Card (Ref 04)
    drawOrnateFrame(ctx, 710, 126, 500, 420, 18, '#e6b655', 0.9);

    // Top Protruding Header Plaque
    drawOrnateFrame(ctx, 760, 92, 400, 58, 12, '#fde68a', 0.98);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 28px "Georgia", "Trebuchet MS", serif';
    ctx.fillText(`${lvl.id}. ${lvl.name}`, 960, 131, 370);

    // Story Narrative
    ctx.fillStyle = '#f8fafc';
    ctx.font = '20px "Georgia", "Trebuchet MS", serif';
    engine.drawWrappedText(ctx, lvl.introStory || lvl.description, 960, 215, 430, 30, 4);

    // Objective highlight bar
    HUD.roundRect(ctx, 745, 362, 430, 56, 10);
    ctx.fillStyle = 'rgba(14, 116, 144, 0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 225, 230, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    engine.drawWrappedText(ctx, lvl.objectiveText, 960, 386, 405, 19, 2);

    // Difficulty Plaque with Gold Stars
    HUD.roundRect(ctx, 790, 444, 340, 46, 10);
    ctx.fillStyle = 'rgba(8, 16, 30, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px "Georgia", serif';
    ctx.fillText('Difficulty:', 816, 474);
    const starsCount = clamp(lvl.stars || lvl.id, 1, 5);
    const totalShown = starsCount <= 3 ? 3 : starsCount;
    for (let s = 0; s < totalShown; s++) {
      drawStar(ctx, 945 + s * 32, 467, 11, s < starsCount);
    }

    drawOrnateButton(ctx, engine, 825, 572, 270, 58, 'Start Level', 'gold');
    drawOrnateButton(ctx, engine, 710, 580, 100, 42, 'Back', 'navy');
  }

  function renderPause(ctx, engine) {
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 270, 665, 2.75, 'IDLE');
      // Peaceful resting eyes expression matching Ref 10
      ctx.save();
      ctx.strokeStyle = '#3f2213';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(273, 406, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.arc(298, 406, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();
      engine.aerin.facing = prevFacing;
    }

    drawOrnateFrame(ctx, 545, 145, 540, 390, 20, '#e6b655', 0.92);

    // Decorative top diamond & brass gear accent
    ctx.save();
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(815, 128);
    ctx.lineTo(830, 146);
    ctx.lineTo(815, 164);
    ctx.lineTo(800, 146);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = 'bold 42px "Georgia", "Trebuchet MS", serif';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText('Game Paused', 817, 224);
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Game Paused', 815, 222);
    ctx.restore();

    drawOrnateButton(ctx, engine, 645, 266, 340, 56, 'Resume', 'primary');
    drawOrnateButton(ctx, engine, 645, 342, 340, 56, 'Settings', 'navy');
    drawOrnateButton(ctx, engine, 645, 418, 340, 56, 'Main Menu', 'navy');
  }

  function renderSliderRow(ctx, label, y, ratio, mutedOrOff, audio) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.fillText(label, 545, y + 21);

    const sx = 685;
    const sw = 295;
    const sy = y + 12;

    // Dark recessed track
    HUD.roundRect(ctx, sx, sy, sw, 8, 4);
    ctx.fillStyle = 'rgba(5, 11, 20, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Glowing cyan active bar
    const clamped = clamp(mutedOrOff ? 0 : ratio, 0, 1);
    if (clamped > 0.01) {
      HUD.roundRect(ctx, sx, sy, sw * clamped, 8, 4);
      const g = ctx.createLinearGradient(sx, sy, sx + sw * clamped, sy);
      g.addColorStop(0, '#0284c7');
      g.addColorStop(1, '#38bdf8');
      ctx.fillStyle = g;
      ctx.fill();
    }

    // Glowing crystal thumb orb
    const kx = sx + sw * clamped;
    ctx.fillStyle = '#67e8f9';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(kx, sy + 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Speaker/Toggle badge on right
    HUD.roundRect(ctx, 998, y - 2, 42, 34, 8);
    ctx.fillStyle = mutedOrOff ? 'rgba(127, 29, 29, 0.7)' : 'rgba(14, 116, 144, 0.45)';
    ctx.fill();
    ctx.strokeStyle = mutedOrOff ? '#f87171' : '#e6b655';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = mutedOrOff ? '#fca5a5' : '#fde68a';
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(mutedOrOff ? 'OFF' : `${Math.round(clamped * 100)}%`, 1019, y + 19);
    ctx.restore();
    void audio;
  }

  function renderSettings(ctx, engine, stateRef, unlockedLevel) {
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 235, 680, 2.9, 'IDLE');
      engine.aerin.facing = prevFacing;
    }

    drawOrnateFrame(ctx, 475, 112, 660, 504, 20, '#e6b655', 0.94);

    // Header + Close X button
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 36px "Georgia", "Trebuchet MS", serif';
    ctx.fillText('Settings', 805, 166);
    ctx.restore();

    HUD.roundRect(ctx, 1076, 124, 38, 38, 19);
    ctx.fillStyle = 'rgba(15, 34, 58, 0.95)';
    ctx.fill();
    ctx.strokeStyle = '#e6b655';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('X', 1095, 149);

    // 3 Interactive Category Tabs (Audio, Controls, Display)
    const activeTab = Math.min(2, (stateRef && stateRef.settingsTab) || 0);
    const tabs = ['Audio', 'Controls', 'Display'];
    for (let i = 0; i < 3; i++) {
      const tx = 525 + i * 192;
      const isAct = activeTab === i;
      HUD.roundRect(ctx, tx, 196, 176, 54, 10);
      ctx.fillStyle = isAct ? 'rgba(14, 116, 144, 0.5)' : 'rgba(8, 19, 34, 0.88)';
      ctx.fill();
      ctx.strokeStyle = isAct ? '#5ce1e6' : 'rgba(230, 182, 85, 0.45)';
      ctx.lineWidth = isAct ? 2.2 : 1.3;
      ctx.stroke();
      ctx.fillStyle = isAct ? '#fde68a' : '#cbd5e1';
      ctx.font = 'bold 15px "Georgia", serif';
      ctx.textAlign = 'center';
      ctx.fillText(tabs[i], tx + 88, 229);
    }

    // Inner settings pane
    HUD.roundRect(ctx, 515, 272, 580, 236, 14);
    ctx.fillStyle = 'rgba(6, 15, 28, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 182, 85, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (activeTab === 0) {
      const musicVol = engine.audio && typeof engine.audio.musicVolume === 'number' ? engine.audio.musicVolume : 0.65;
      const musicOff = engine.audio ? !engine.audio.musicEnabled : false;
      const sfxVol = engine.audio ? engine.audio.sfxVolume : 0.78;
      const animInt = stateRef ? stateRef.animIntensity : 0.85;
      renderSliderRow(ctx, 'Music', 310, musicVol, musicOff, engine.audio);
      renderSliderRow(ctx, 'SFX Volume', 374, sfxVol, engine.audio && engine.audio.muted, engine.audio);
      renderSliderRow(ctx, 'Animation', 438, animInt, false, engine.audio);
      if (engine.audio && typeof engine.audio.getDiagnostics === 'function') {
        const d = engine.audio.getDiagnostics();
        const trackStatus = !d.musicEnabled
          ? 'Music: OFF'
          : d.currentTrackTitle
          ? `${d.paused ? 'Paused' : 'Track'}: ${d.currentTrackTitle}`
          : 'Music: Level Only';
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = d.ctxState === 'running' && d.loadErrors.length === 0 ? '#86efac' : '#fde68a';
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.fillText(
          `Audio: ${d.ctxState.toUpperCase()} | ${trackStatus} | Cached: ${d.cachedCount} | Errors: ${d.loadErrors.length}`,
          805,
          498
        );
        ctx.restore();
      }
    } else if (activeTab === 1) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 18px "Georgia", serif';
      ctx.fillText('Alchemy & Machinery Controls', 548, 312);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '15px Consolas, monospace';
      [
        'W / Up Arrow     : Increase Steam Flow (+5%)',
        'S / Down Arrow   : Decrease Steam Flow (-5%)',
        'Spacebar         : Open Pressure Relief Vent',
        'C Key            : Activate Cryo-Coolant Mist',
        'Click / 1-4 /Tab : Select Rig or Swap Route Valve',
        'R / Esc / M      : Restart / Pause / Mute Audio',
      ].forEach((line, idx) => {
        ctx.fillText(line, 548, 348 + idx * 26);
      });
    } else {
      drawOrnateButton(
        ctx,
        engine,
        565,
        280,
        465,
        48,
        "Replay Story Intro: The Lost Kingdom's Memory",
        'gold'
      );
      drawOrnateButton(
        ctx,
        engine,
        565,
        344,
        465,
        48,
        `Eruption Screen Shake: ${engine.shakeEnabled ? 'ON' : 'OFF'}`,
        engine.shakeEnabled ? 'primary' : 'navy'
      );
      drawOrnateButton(
        ctx,
        engine,
        565,
        408,
        465,
        48,
        `Reset Saved Progress (${unlockedLevel}/5 Discovered)`,
        'navy'
      );
    }

    drawOrnateButton(ctx, engine, 565, 536, 205, 52, 'Default', 'navy');
    drawOrnateButton(ctx, engine, 830, 536, 205, 52, 'Apply', 'primary');
  }

  function renderInstructions(ctx, engine) {
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 235, 680, 2.9, 'WORK');
      engine.aerin.facing = prevFacing;
    }

    drawParchmentScroll(ctx, 465, 78, 690, 564);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#29150b';
    ctx.font = 'bold 42px "Georgia", "Palatino Linotype", serif';
    ctx.fillText('How to Play', 810, 148);

    // Decorative divider under scroll header
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(540, 166);
    ctx.lineTo(1080, 166);
    ctx.stroke();

    // Row 1: Mouse & Steam Control
    HUD.roundRect(ctx, 568, 202, 46, 66, 20);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.strokeStyle = '#29150b';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(568, 230);
    ctx.lineTo(614, 230);
    ctx.moveTo(591, 202);
    ctx.lineTo(591, 230);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1c0d04';
    ctx.font = 'bold 23px "Georgia", serif';
    ctx.fillText('Control the Alembic', 646, 226);
    ctx.fillStyle = '#451a03';
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.fillText('Click rigs (1-4), swap valves, & use W / S for flow', 646, 254, 460);

    // Row 2: Brass Pressure Gauge & Cooling
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(591, 352, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(591, 352);
    ctx.lineTo(608, 336);
    ctx.stroke();

    ctx.fillStyle = '#1c0d04';
    ctx.font = 'bold 23px "Georgia", serif';
    ctx.fillText('Manage Steam & Cooling', 646, 344);
    ctx.fillStyle = '#451a03';
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.fillText('Monitor PSI & Temp — SPACE to Vent, C to Cool', 646, 372, 460);

    // Row 3: Glowing Violet Elixir
    const glow = ctx.createRadialGradient(591, 472, 4, 591, 472, 34);
    glow.addColorStop(0, '#c084fc');
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(591, 472, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9333ea';
    ctx.strokeStyle = '#fae8ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(591, 478, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    HUD.roundRect(ctx, 583, 444, 16, 14, 3);
    ctx.fillStyle = '#b45309';
    ctx.fill();

    ctx.fillStyle = '#1c0d04';
    ctx.font = 'bold 23px "Georgia", serif';
    ctx.fillText('Collect Pure Elixir', 646, 466);
    ctx.fillStyle = '#451a03';
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.fillText('Keep Temp in Green Zone to reach high Purity!', 646, 494, 460);
    ctx.restore();

    drawOrnateButton(ctx, engine, 715, 572, 190, 50, 'Got it', 'primary');
  }

  function renderLevelComplete(ctx, engine, state) {
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 260, 665, 2.8, 'VICTORY');
      engine.aerin.facing = prevFacing;
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px "Georgia", "Trebuchet MS", serif';
    ctx.strokeStyle = 'rgba(15, 10, 4, 0.9)';
    ctx.lineWidth = 7;
    safeStrokeText(ctx, 'Level Completed!', 765, 152);
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Level Completed!', 765, 152);
    ctx.restore();

    drawGlowingElixirBottle(ctx, 625, 360, 1.55, engine.visualTime);

    const avgPurity =
      state.machines && state.machines.length
        ? state.machines.reduce((acc, m) => acc + (m.purity || 92), 0) / state.machines.length
        : 92;

    drawOrnateFrame(ctx, 790, 232, 340, 250, 16, '#e6b655', 0.85);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 26px "Georgia", serif';
    ctx.fillText(`Purity:  ${Math.round(avgPurity)}%`, 824, 294);
    ctx.fillText(`Score:   ${state.score.toLocaleString()}`, 824, 346);
    ctx.fillText(`Elixirs: ${state.completedElixirs} / ${state.requiredElixirs}`, 824, 398);
    ctx.fillStyle = '#5ce1e6';
    ctx.font = 'bold 20px "Georgia", serif';
    ctx.fillText(`Next Basin: ${Math.min(Levels.TOTAL_LEVELS, state.currentLevel + 1)}`, 824, 446);
    ctx.restore();

    drawOrnateButton(ctx, engine, 525, 575, 230, 54, 'Next Level', 'primary');
    drawOrnateButton(ctx, engine, 785, 575, 230, 54, 'Main Menu', 'navy');
  }

  function renderGameOver(ctx, engine, state) {
    // Crimson volcanic atmospheric haze
    const ash = ctx.createRadialGradient(640, 360, 100, 640, 360, 720);
    ash.addColorStop(0, 'rgba(127, 29, 29, 0.25)');
    ash.addColorStop(1, 'rgba(10, 4, 8, 0.72)');
    ctx.fillStyle = ash;
    ctx.fillRect(0, 0, 1280, 720);

    // Aerin crouched/weary on the left
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 275, 650, 2.45, 'OVERHEAT');
      engine.aerin.facing = prevFacing;
    }

    drawOrnateFrame(ctx, 500, 130, 630, 360, 20, '#ef4444', 0.88);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 62px "Georgia", "Trebuchet MS", serif';
    ctx.strokeStyle = 'rgba(28, 4, 4, 0.92)';
    ctx.lineWidth = 7;
    safeStrokeText(ctx, 'Game Over', 815, 224);
    ctx.fillStyle = '#f87171';
    ctx.fillText('Game Over', 815, 224);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px "Georgia", serif';
    ctx.fillText('The elixir was lost...', 815, 292);

    ctx.fillStyle = '#fecaca';
    ctx.font = '16px "Trebuchet MS", sans-serif';
    engine.drawWrappedText(ctx, state.gameOverReason || 'A flask overheated and shattered.', 815, 338, 520, 24, 2);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 22px "Georgia", serif';
    ctx.fillText('Try Again?', 815, 424);
    ctx.restore();

    drawOrnateButton(ctx, engine, 560, 515, 225, 54, 'Retry', 'primary');
    drawOrnateButton(ctx, engine, 825, 515, 225, 54, 'Main Menu', 'navy');
  }

  function renderVictory(ctx, engine, state) {
    engine.drawThemeBackdrop(ctx, 'citadel', 0, 0.05);

    // Radiant Eternal Geyser restoration light column
    const beam = ctx.createRadialGradient(840, 280, 20, 840, 280, 480);
    beam.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    beam.addColorStop(0.5, 'rgba(192, 132, 252, 0.14)');
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, 1280, 720);

    // Heroic Aerin raising celebratory elixir toward the restored kingdom
    if (engine.aerin) {
      const prevFacing = engine.aerin.facing;
      engine.aerin.facing = 1;
      engine.aerin.render(ctx, 215, 650, 2.65, 'VICTORY');
      engine.aerin.facing = prevFacing;
    }
    drawGlowingElixirBottle(ctx, 320, 320, 0.72, engine.visualTime);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 58px "Georgia", "Palatino Linotype", serif';
    ctx.strokeStyle = 'rgba(20, 10, 4, 0.9)';
    ctx.lineWidth = 7;
    safeStrokeText(ctx, 'The Geysers', 895, 264);
    safeStrokeText(ctx, 'Live Again!', 895, 330);

    const g = ctx.createLinearGradient(0, 210, 0, 345);
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.55, '#fde047');
    g.addColorStop(1, '#d97706');
    ctx.fillStyle = g;
    ctx.fillText('The Geysers', 895, 264);
    ctx.fillText('Live Again!', 895, 330);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(8, 16, 30, 0.85)';
    ctx.lineWidth = 4;
    ctx.font = 'bold 24px "Georgia", serif';
    safeStrokeText(ctx, 'And so, the kingdom thrives once more...', 895, 390);
    ctx.fillText('And so, the kingdom thrives once more...', 895, 390);

    HUD.roundRect(ctx, 745, 434, 300, 46, 12);
    ctx.fillStyle = 'rgba(8, 19, 36, 0.78)';
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 20px Consolas, monospace';
    ctx.fillText(`FINAL SCORE: ${state.score.toLocaleString()}`, 895, 464);
    ctx.restore();

    drawOrnateButton(ctx, engine, 740, 590, 175, 50, 'Credits', 'gold');
    drawOrnateButton(ctx, engine, 930, 590, 155, 50, 'Play Again', 'primary');
    drawOrnateButton(ctx, engine, 1100, 590, 145, 50, 'Main Menu', 'navy');
  }

  function renderCredits(ctx, engine) {
    engine.drawThemeBackdrop(ctx, 'citadel', 0, 0.22);
    drawParchmentScroll(ctx, 315, 68, 650, 556);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#29150b';
    ctx.font = 'bold 52px "Georgia", "Palatino Linotype", serif';
    ctx.fillText('Credits', 640, 142);

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(410, 164);
    ctx.lineTo(870, 164);
    ctx.stroke();

    const blocks = [
      ['Game Design & Development', '[Editable: Developer / Team Name]'],
      ['Art & Animation', '[Editable: 2D Fantasy Artist / Animator]'],
      ['Music & Sound', '[Editable: Composer / Audio Designer]'],
    ];
    blocks.forEach(([heading, entry], i) => {
      const y = 232 + i * 102;
      ctx.fillStyle = '#1c0d04';
      ctx.font = 'bold 24px "Georgia", serif';
      ctx.fillText(heading, 640, y);
      ctx.fillStyle = '#573014';
      ctx.font = '19px "Trebuchet MS", sans-serif';
      ctx.fillText(entry, 640, y + 32);
    });

    ctx.fillStyle = '#1c0d04';
    ctx.font = 'bold 28px "Georgia", serif';
    ctx.fillText('Thank you for playing!', 640, 568);
    ctx.restore();

    drawOrnateButton(ctx, engine, 545, 640, 190, 48, 'Back to Menu', 'primary');
  }

  const Screens = {
    drawTitleLogo,
    drawOrnateButton,
    drawOrnateFrame,
    drawParchmentScroll,
    getHitboxes,
    renderCinematicOpening,
    renderMainMenu,
    renderLevelIntro,
    renderPause,
    renderSettings,
    renderInstructions,
    renderLevelComplete,
    renderGameOver,
    renderVictory,
    renderCredits,
  };

  ns.Screens = Screens;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Screens;
  }
})(typeof window !== 'undefined' ? window : globalThis);
