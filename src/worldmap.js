(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const clamp = Collision.clamp;

  const REGIONS = [
    {
      id: 1,
      x: 186,
      y: 532,
      plaqueDy: 24,
      accent: '#34d399',
      theme: 'emerald',
    },
    {
      id: 2,
      x: 384,
      y: 306,
      plaqueDy: 24,
      accent: '#22d3ee',
      theme: 'crystal',
    },
    {
      id: 3,
      x: 645,
      y: 516,
      plaqueDy: 26,
      accent: '#fb923c',
      theme: 'inferno',
    },
    {
      id: 4,
      x: 906,
      y: 288,
      plaqueDy: 26,
      accent: '#fbbf24',
      theme: 'works',
    },
    {
      id: 5,
      x: 1128,
      y: 522,
      plaqueDy: 26,
      accent: '#fde047',
      theme: 'eternal',
    },
  ];

  // Control points matching winding trails & bridges in kingdom-world-map.png
  const PATH_SEGMENTS = [
    { from: 1, to: 2, cx: 286, cy: 405 },
    { from: 2, to: 3, cx: 512, cy: 388 },
    { from: 3, to: 4, cx: 778, cy: 382 },
    { from: 4, to: 5, cx: 1032, cy: 388 },
  ];

  function quadPt(a, cx, cy, b, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * cx + t * t * b.x,
      y: u * u * a.y + 2 * u * t * cy + t * t * b.y,
    };
  }

  function drawScrollPlaque(ctx, cx, cy, w, h, title, unlocked, completed, hovered) {
    const x = cx - w * 0.5;
    const y = cy - h * 0.5;
    ctx.save();

    // Soft cast shadow
    HUD.roundRect(ctx, x + 3, y + 5, w, h, 8);
    ctx.fillStyle = 'rgba(4, 9, 18, 0.58)';
    ctx.fill();

    // Main aged parchment banner
    const paper = ctx.createLinearGradient(x, y, x, y + h);
    if (!unlocked) {
      paper.addColorStop(0, '#64748b');
      paper.addColorStop(1, '#334155');
    } else if (hovered) {
      paper.addColorStop(0, '#fff4cf');
      paper.addColorStop(1, '#f3ca7a');
    } else {
      paper.addColorStop(0, '#fae5be');
      paper.addColorStop(1, '#dfb879');
    }
    HUD.roundRect(ctx, x + 8, y, w - 16, h, 6);
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.strokeStyle = hovered ? '#fef08a' : completed ? '#f59e0b' : unlocked ? '#78350f' : '#1e293b';
    ctx.lineWidth = hovered ? 2.6 : 1.8;
    ctx.stroke();

    // Side scroll curl caps
    [x, x + w - 12].forEach((rx) => {
      HUD.roundRect(ctx, rx, y - 3, 12, h + 6, 4);
      ctx.fillStyle = unlocked ? '#92400e' : '#475569';
      ctx.fill();
      ctx.strokeStyle = '#29150b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });

    // Landmark Title (supports 1 or 2 clean lines)
    ctx.textAlign = 'center';
    ctx.fillStyle = unlocked ? '#1c0d04' : '#e2e8f0';
    ctx.font = 'bold 14px "Georgia", "Palatino Linotype", serif';
    ctx.fillText(title, cx, cy + 5, w - 34);

    // Top status crest on scroll (Gold Star if Completed, Glowing Pin if Unlocked, Lock/X if Locked)
    const badgeY = y - 10;
    ctx.beginPath();
    ctx.arc(cx, badgeY, 12, 0, Math.PI * 2);
    ctx.fillStyle = completed ? '#d97706' : unlocked ? '#0369a1' : '#0f172a';
    ctx.fill();
    ctx.strokeStyle = hovered ? '#fef08a' : completed ? '#fde68a' : unlocked ? '#5ce1e6' : '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = completed ? '#fffbeb' : unlocked ? '#e0f2fe' : '#94a3b8';
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillText(completed ? '★' : unlocked ? '✦' : 'X', cx, badgeY + 4);

    ctx.restore();
  }

  class WorldMap {
    constructor() {
      this.mapImg = null;
      this.terrainImg = null;
      this.gearImg = null;
      if (typeof Image !== 'undefined') {
        this.mapImg = new Image();
        this.mapImg.src = 'assets/ui/kingdom-world-map.png';
        this.terrainImg = new Image();
        this.terrainImg.src = 'assets/ui/kingdom-atlas-terrain.svg';
        this.gearImg = new Image();
        this.gearImg.src = 'assets/machines/pressure-gauge/gear-gold.svg';
      }

      this.openAnim = 0;
      this.aerinPos = { x: REGIONS[0].x - 72, y: REGIONS[0].y + 8 };
      this.aerinFacing = 1;
      this.aerinWalking = false;
      this.activeRegionId = 1;
      this.hoveredRegionId = null;
      this.pendingSelect = null;

      this.clouds = [
        { x: 180, y: 74, scale: 1.0, speed: 9 },
        { x: 760, y: 58, scale: 0.85, speed: 7 },
      ];
      this.motes = [];
      for (let i = 0; i < 24; i++) {
        this.motes.push({
          x: 70 + (i * 49) % 1140,
          y: 120 + (i * 43) % 480,
          phase: i * 0.7,
          color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#67e8f9' : '#c084fc',
        });
      }
    }

    onOpen(unlockedLevel) {
      this.openAnim = 0;
      this.pendingSelect = null;
      const targetId = clamp(unlockedLevel || 1, 1, REGIONS.length);
      this.activeRegionId = targetId;
      const target = REGIONS[targetId - 1];
      this.aerinPos.x = target.x - 72;
      this.aerinPos.y = target.y + 8;
      this.aerinWalking = false;
    }

    triggerRegionLaunch(levelId, onComplete) {
      if (this.pendingSelect) return;
      this.activeRegionId = levelId;
      this.pendingSelect = {
        levelId,
        timer: 0,
        duration: 0.38,
        onComplete,
      };
    }

    getHitboxes(unlockedLevel) {
      const boxes = [];
      for (let i = 0; i < REGIONS.length; i++) {
        const node = REGIONS[i];
        if (node.id <= unlockedLevel) {
          boxes.push({
            id: `lvl_card_${node.id}`,
            action: 'OPEN_LEVEL_INTRO',
            payload: node.id,
            x: node.x - 94,
            y: node.y - 68,
            width: 188,
            height: 126,
          });
        }
      }
      boxes.push({ id: 'lvl_back', action: 'OPEN_MENU', x: 26, y: 654, width: 190, height: 46 });
      return boxes;
    }

    update(dt, unlockedLevel, pointerX, pointerY) {
      this.openAnim = Math.min(1, this.openAnim + dt * 2.5);

      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += c.speed * dt;
        if (c.x > 1380) c.x = -120;
      }

      this.hoveredRegionId = null;
      for (let i = 0; i < REGIONS.length; i++) {
        const r = REGIONS[i];
        if (
          Collision.pointInRect(pointerX, pointerY, {
            x: r.x - 94,
            y: r.y - 68,
            width: 188,
            height: 126,
          })
        ) {
          this.hoveredRegionId = r.id;
          if (r.id <= unlockedLevel) {
            this.activeRegionId = r.id;
          }
          break;
        }
      }

      const destNode = REGIONS[clamp(this.activeRegionId, 1, REGIONS.length) - 1];
      const tx = destNode.x - 72;
      const ty = destNode.y + 8;
      const dx = tx - this.aerinPos.x;
      const dy = ty - this.aerinPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const step = Math.min(dist, 280 * dt);
        this.aerinPos.x += (dx / dist) * step;
        this.aerinPos.y += (dy / dist) * step;
        this.aerinFacing = dx >= 0 ? 1 : -1;
        this.aerinWalking = true;
      } else {
        this.aerinPos.x = tx;
        this.aerinPos.y = ty;
        this.aerinWalking = false;
      }

      if (this.pendingSelect) {
        this.pendingSelect.timer += dt;
        if (this.pendingSelect.timer >= this.pendingSelect.duration) {
          const cb = this.pendingSelect.onComplete;
          const lvlId = this.pendingSelect.levelId;
          this.pendingSelect = null;
          if (typeof cb === 'function') cb(lvlId);
        }
      }
    }

    render(ctx, engine, unlockedLevel, completedUpTo) {
      const time = engine.visualTime;
      const zoom = 1.03 - this.openAnim * 0.03;

      ctx.save();
      ctx.translate(640, 360);
      ctx.scale(zoom, zoom);
      ctx.translate(-640, -360);

      // 1. Rich Painted Kingdom World Map Panorama
      if (this.mapImg && this.mapImg.complete && this.mapImg.naturalWidth > 0) {
        ctx.drawImage(this.mapImg, 0, 0, 1280, 720);
      } else if (this.terrainImg && this.terrainImg.complete && this.terrainImg.naturalWidth > 0) {
        ctx.drawImage(this.terrainImg, 0, 0, 1280, 720);
      } else {
        ctx.fillStyle = '#0f2942';
        ctx.fillRect(0, 0, 1280, 720);
      }

      // 2. Living Atmospheric Animations on the 5 Landmarks
      ctx.save();
      // Emerald Springs waterfall foam & sparkles
      for (let i = 0; i < 5; i++) {
        const p = (time * 0.65 + i * 0.2) % 1;
        ctx.fillStyle = `rgba(224, 242, 254, ${(1 - p) * 0.78})`;
        ctx.beginPath();
        ctx.arc(178 + Math.sin(p * 4 + i) * 14, 410 + p * 100, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crystal Caverns cyan shimmer
      const crysGlow = ctx.createRadialGradient(384, 275, 4, 384, 275, 70);
      crysGlow.addColorStop(0, `rgba(34, 211, 238, ${0.22 + Math.sin(time * 3) * 0.1})`);
      crysGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = crysGlow;
      ctx.beginPath();
      ctx.arc(384, 275, 70, 0, Math.PI * 2);
      ctx.fill();

      // Inferno Basin rising volcanic embers
      for (let s = 0; s < 4; s++) {
        const sp = (time * 0.45 + s * 0.25) % 1;
        ctx.fillStyle = `rgba(253, 186, 116, ${(1 - sp) * 0.85})`;
        ctx.beginPath();
        ctx.arc(645 + Math.cos(sp * 5 + s) * 16, 405 - sp * 46, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Forgotten Alchemy Works rotating clocktower gear
      if (this.gearImg && this.gearImg.complete && this.gearImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(888, 178);
        ctx.rotate(time * 0.48);
        ctx.drawImage(this.gearImg, -12, -12, 24, 24);
        ctx.restore();
      }

      // Eternal Geyser golden fountain shimmer
      for (let f = 0; f < 5; f++) {
        const fp = (time * 0.75 + f * 0.2) % 1;
        ctx.fillStyle = `rgba(254, 240, 138, ${(1 - fp) * 0.88})`;
        ctx.beginPath();
        ctx.arc(1178 + Math.sin(fp * 5 + f) * 8, 390 - fp * 115, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Traveling Golden Ley-Line Particles Along Unlocked Trails
      PATH_SEGMENTS.forEach((seg) => {
        if (seg.to > unlockedLevel) return;
        const a = REGIONS[seg.from - 1];
        const b = REGIONS[seg.to - 1];
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(seg.cx, seg.cy, b.x, b.y);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let p = 0; p < 3; p++) {
          const t = (time * 0.42 + p * 0.33) % 1;
          const pt = quadPt(a, seg.cx, seg.cy, b, t);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // 4. Interactive Ornate Parchment Region Plaques (matching Ref 03)
      REGIONS.forEach((node) => {
        const lvl = Levels.LEVELS.find((l) => l.id === node.id);
        const unlocked = node.id <= unlockedLevel;
        const completed = node.id <= completedUpTo;
        const hovered = this.hoveredRegionId === node.id;
        const isLaunching = this.pendingSelect && this.pendingSelect.levelId === node.id;

        if (!unlocked) {
          // Subtle dusk mist over locked biome
          const mist = ctx.createRadialGradient(node.x, node.y - 20, 12, node.x, node.y - 20, 105);
          mist.addColorStop(0, 'rgba(6, 12, 24, 0.46)');
          mist.addColorStop(1, 'rgba(6, 12, 24, 0)');
          ctx.fillStyle = mist;
          ctx.beginPath();
          ctx.arc(node.x, node.y - 20, 105, 0, Math.PI * 2);
          ctx.fill();
        } else if (hovered || isLaunching) {
          const glow = ctx.createRadialGradient(node.x, node.y, 6, node.x, node.y, 88);
          glow.addColorStop(0, 'rgba(253, 230, 138, 0.45)');
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(node.x, node.y, 88, 0, Math.PI * 2);
          ctx.fill();
        }

        drawScrollPlaque(
          ctx,
          node.x,
          node.y + node.plaqueDy,
          190,
          44,
          `${lvl.id}. ${lvl.name}`,
          unlocked,
          completed,
          hovered
        );
      });

      // 5. Subtle drifting clouds & sunlit motes
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        engine.drawCloud(ctx, c.x, c.y, c.scale, 0.16);
      }
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        ctx.save();
        ctx.globalAlpha = 0.28 + Math.sin(time * 2.5 + m.phase) * 0.2;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y + Math.sin(time * 1.4 + m.phase) * 7, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Aerin Explorer Standing/Walking Beside Active Region
      if (engine.aerin) {
        const pose = this.pendingSelect ? 'VICTORY' : this.aerinWalking ? 'WALK' : 'IDLE';
        const prevFacing = engine.aerin.facing;
        engine.aerin.facing = this.aerinFacing;
        engine.aerin.render(ctx, this.aerinPos.x, this.aerinPos.y, 0.85, pose);
        engine.aerin.facing = prevFacing;
      }

      ctx.restore();

      // =========================================================================
      // 7. INTEGRATED REF 03 MAP CHROME ("4 / 5 Restored", "Back to Menu", Info)
      // =========================================================================
      // Top-left Kingdom Map Banner Ribbon
      ctx.save();
      HUD.roundRect(ctx, 20, 16, 405, 44, 12);
      ctx.fillStyle = 'rgba(7, 17, 32, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 182, 85, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 21px "Georgia", "Palatino Linotype", serif';
      ctx.fillText('Atlas of the Geyser Kingdom', 38, 45);
      ctx.restore();

      // Top-right "X / 5 Restored" Gold Star Crest (Ref 03)
      ctx.save();
      HUD.drawFantasyPanel(ctx, 1082, 16, 178, 66, 14, '#e6b655');
      // Gold Star Icon
      const scx = 1114;
      const scy = 49;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 17 : 8;
        if (i === 0) ctx.moveTo(scx + Math.cos(a) * r, scy + Math.sin(a) * r);
        else ctx.lineTo(scx + Math.cos(a) * r, scy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fffbeb';
      ctx.font = 'bold 22px "Georgia", serif';
      ctx.fillText(`${completedUpTo} / ${Levels.TOTAL_LEVELS}`, 1192, 46);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 13px "Georgia", serif';
      ctx.fillText('Restored', 1192, 66);
      ctx.restore();

      // Compact Region Inspection Pill at Bottom-Center on Hover
      const inspectId = this.hoveredRegionId || this.activeRegionId;
      const inspectLvl = Levels.LEVELS.find((l) => l.id === inspectId);
      if (inspectLvl) {
        const isUnlocked = inspectLvl.id <= unlockedLevel;
        const isDone = inspectLvl.id <= completedUpTo;
        HUD.drawFantasyPanel(ctx, 325, 650, 630, 52, 12, isUnlocked ? '#e6b655' : '#64748b');
        ctx.save();
        ctx.textAlign = 'center';
        const statusStr = isDone
          ? 'RESTORED'
          : isUnlocked
            ? 'UNLOCKED — CLICK TO ENTER'
            : `LOCKED (CLEAR BASIN ${inspectLvl.id - 1})`;
        ctx.fillStyle = isDone ? '#c084fc' : isUnlocked ? '#fde68a' : '#f87171';
        ctx.font = 'bold 14px "Georgia", serif';
        ctx.fillText(
          `Basin ${inspectLvl.id}: ${inspectLvl.name}  •  ${inspectLvl.difficulty}  •  ${statusStr}`,
          640,
          672,
          600
        );
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '12px "Trebuchet MS", sans-serif';
        ctx.fillText(inspectLvl.objectiveText, 640, 691, 600);
        ctx.restore();
      }

      // Bottom-Left Ornate "Back to Menu" Pill (Ref 03)
      if (ns.Screens && typeof ns.Screens.drawOrnateButton === 'function') {
        ns.Screens.drawOrnateButton(ctx, engine, 26, 654, 190, 46, 'Back to Menu', 'navy');
      } else {
        engine.drawButton(ctx, 26, 654, 190, 46, 'Back to Menu', false);
      }

      if (this.openAnim < 1) {
        ctx.fillStyle = `rgba(6, 12, 22, ${(1 - this.openAnim) * 0.55})`;
        ctx.fillRect(0, 0, 1280, 720);
      }
    }
  }

  ns.WorldMap = WorldMap;
  ns.WORLD_MAP_NODES = REGIONS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { WorldMap, REGIONS };
  }
})(typeof window !== 'undefined' ? window : globalThis);
