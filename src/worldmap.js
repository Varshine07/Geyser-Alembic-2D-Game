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
      x: 206,
      y: 446,
      accent: '#34d399',
      theme: 'emerald',
      biome: 'Emerald Valley',
      landmark: 'Waterfalls & Ancient Bridge',
    },
    {
      id: 2,
      x: 424,
      y: 282,
      accent: '#22d3ee',
      theme: 'crystal',
      biome: 'Crystal Caverns',
      landmark: 'Turquoise Cavern & Lake',
    },
    {
      id: 3,
      x: 642,
      y: 444,
      accent: '#fb923c',
      theme: 'inferno',
      biome: 'Caldera Ridge',
      landmark: 'Volcanic Lava Rivers',
    },
    {
      id: 4,
      x: 868,
      y: 266,
      accent: '#fbbf24',
      theme: 'works',
      biome: 'Copper Vaults',
      landmark: 'Abandoned Gear Towers',
    },
    {
      id: 5,
      x: 1085,
      y: 392,
      accent: '#fde047',
      theme: 'eternal',
      biome: 'Royal Citadel',
      landmark: 'The Eternal Geyser',
    },
  ];

  // Control points matching the geographical roads in kingdom-atlas-terrain.svg
  const PATH_SEGMENTS = [
    { from: 1, to: 2, cx: 295, cy: 342 },
    { from: 2, to: 3, cx: 545, cy: 356 },
    { from: 3, to: 4, cx: 768, cy: 350 },
    { from: 4, to: 5, cx: 988, cy: 326 },
  ];

  function quadPt(a, cx, cy, b, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * cx + t * t * b.x,
      y: u * u * a.y + 2 * u * t * cy + t * t * b.y,
    };
  }

  class WorldMap {
    constructor() {
      this.terrainImg = null;
      this.gearImg = null;
      this.silverGearImg = null;
      if (typeof Image !== 'undefined') {
        this.terrainImg = new Image();
        this.terrainImg.src = 'assets/ui/kingdom-atlas-terrain.svg';
        this.gearImg = new Image();
        this.gearImg.src = 'assets/machines/pressure-gauge/gear-gold.svg';
        this.silverGearImg = new Image();
        this.silverGearImg.src = 'assets/machines/pressure-gauge/gear-silver.svg';
      }

      this.openAnim = 0; // 0 -> 1 smooth zoom/fade reveal
      this.aerinPos = { x: REGIONS[0].x - 52, y: REGIONS[0].y + 14 };
      this.aerinFacing = 1;
      this.aerinWalking = false;
      this.activeRegionId = 1;
      this.hoveredRegionId = null;

      this.pendingSelect = null; // { levelId, timer, duration }
      this.discoveryPulse = 0;

      // Ambient floating map motes & clouds
      this.clouds = [
        { x: 140, y: 120, scale: 1.05, speed: 11 },
        { x: 680, y: 92, scale: 0.85, speed: 8 },
        { x: 1080, y: 148, scale: 0.95, speed: 10 },
      ];
      this.motes = [];
      for (let i = 0; i < 28; i++) {
        this.motes.push({
          x: 90 + (i * 41) % 1100,
          y: 150 + (i * 59) % 420,
          phase: i * 0.7,
          color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#5ce1e6' : '#c084fc',
        });
      }
    }

    onOpen(unlockedLevel) {
      this.openAnim = 0;
      this.pendingSelect = null;
      const targetId = clamp(unlockedLevel || 1, 1, REGIONS.length);
      this.activeRegionId = targetId;
      const target = REGIONS[targetId - 1];
      this.aerinPos.x = target.x - 52;
      this.aerinPos.y = target.y + 14;
      this.aerinWalking = false;
      this.discoveryPulse = 1.6;
    }

    triggerRegionLaunch(levelId, onComplete) {
      if (this.pendingSelect) return;
      this.activeRegionId = levelId;
      this.pendingSelect = {
        levelId,
        timer: 0,
        duration: 0.42,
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
            action: 'START_LEVEL',
            payload: node.id,
            x: node.x - 84,
            y: node.y - 72,
            width: 168,
            height: 148,
          });
        }
      }
      boxes.push({ id: 'lvl_back', action: 'OPEN_MENU', x: 540, y: 650, width: 200, height: 42 });
      return boxes;
    }

    update(dt, unlockedLevel, pointerX, pointerY) {
      this.openAnim = Math.min(1, this.openAnim + dt * 2.4);
      if (this.discoveryPulse > 0) {
        this.discoveryPulse = Math.max(0, this.discoveryPulse - dt);
      }

      // Drift clouds slowly
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += c.speed * dt;
        if (c.x > 1380) c.x = -120;
      }

      // Update hovered region (even locked regions show preview details!)
      this.hoveredRegionId = null;
      for (let i = 0; i < REGIONS.length; i++) {
        const r = REGIONS[i];
        if (
          Collision.pointInRect(pointerX, pointerY, {
            x: r.x - 84,
            y: r.y - 72,
            width: 168,
            height: 148,
          })
        ) {
          this.hoveredRegionId = r.id;
          if (r.id <= unlockedLevel) {
            this.activeRegionId = r.id;
          }
          break;
        }
      }

      // Move Aerin smoothly toward activeRegionId along geographical destination
      const destNode = REGIONS[clamp(this.activeRegionId, 1, REGIONS.length) - 1];
      const tx = destNode.x - 52;
      const ty = destNode.y + 14;
      const dx = tx - this.aerinPos.x;
      const dy = ty - this.aerinPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const speed = 260;
        const step = Math.min(dist, speed * dt);
        this.aerinPos.x += (dx / dist) * step;
        this.aerinPos.y += (dy / dist) * step;
        this.aerinFacing = dx >= 0 ? 1 : -1;
        this.aerinWalking = true;
      } else {
        this.aerinPos.x = tx;
        this.aerinPos.y = ty;
        this.aerinWalking = false;
      }

      // Handle region selection transition animation -> launch level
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

      // 1. Illustrated Kingdom Continent Terrain
      if (this.terrainImg && this.terrainImg.complete && this.terrainImg.naturalWidth > 0) {
        ctx.drawImage(this.terrainImg, 0, 0, 1280, 720);
      } else {
        ctx.fillStyle = '#0f2942';
        ctx.fillRect(0, 0, 1280, 720);
      }

      // 2. Living Geographical & Environmental Animations
      // Region 1: Flowing river sparkles & twin waterfall mist
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const t = (time * 0.55 + i * 0.2) % 1;
        const rx = 212 - Math.sin(t * Math.PI) * 20 + t * 64;
        const ry = 352 + t * 172;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
        ctx.beginPath();
        ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.beginPath();
      ctx.ellipse(212, 350, 26 + Math.sin(time * 5) * 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Region 2: Pulsing crystal radiance & lake shimmer
      const crysAlpha = 0.28 + Math.sin(time * 3.2) * 0.14;
      const crysHalo = ctx.createRadialGradient(424, 286, 6, 424, 286, 76);
      crysHalo.addColorStop(0, `rgba(34, 211, 238, ${crysAlpha})`);
      crysHalo.addColorStop(0.55, `rgba(168, 85, 247, ${crysAlpha * 0.5})`);
      crysHalo.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = crysHalo;
      ctx.beginPath();
      ctx.arc(424, 286, 76, 0, Math.PI * 2);
      ctx.fill();

      // Region 3: Rising volcanic smoke & glowing caldera embers
      for (let s = 0; s < 4; s++) {
        const prog = (time * 0.42 + s * 0.25) % 1;
        ctx.fillStyle = `rgba(148, 163, 184, ${(1 - prog) * 0.36})`;
        ctx.beginPath();
        ctx.arc(641 + Math.sin(prog * 5 + s) * 11, 350 - prog * 56, 8 + prog * 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(253, 186, 116, ${(1 - prog) * 0.9})`;
        ctx.beginPath();
        ctx.arc(641 + Math.cos(prog * 6 + s) * 16, 354 - prog * 44, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Region 4: Rotating steampunk observatory gears & chimney steam puffs
      if (this.gearImg && this.gearImg.complete && this.gearImg.naturalWidth > 0) {
        const secondaryGear =
          this.silverGearImg && this.silverGearImg.complete && this.silverGearImg.naturalWidth > 0
            ? this.silverGearImg
            : this.gearImg;
        [
          [secondaryGear, 824, 230, 12, 0.55],
          [this.gearImg, 904, 224, 16, -0.42],
        ].forEach(([img, gx, gy, gr, spd]) => {
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(time * spd);
          ctx.drawImage(img, -gr, -gr, gr * 2, gr * 2);
          ctx.restore();
        });
      }
      for (let c = 0; c < 3; c++) {
        const cp = (time * 0.5 + c * 0.33) % 1;
        ctx.fillStyle = `rgba(226, 232, 240, ${(1 - cp) * 0.34})`;
        ctx.beginPath();
        ctx.arc(942 + cp * 16, 170 - cp * 36, 5 + cp * 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Region 5: Golden Eternal Geyser radiance, sky-fall splashes & arcane fountain
      const etHalo = ctx.createRadialGradient(1085, 392, 6, 1085, 392, 88 + Math.sin(time * 3) * 8);
      etHalo.addColorStop(0, 'rgba(250, 204, 21, 0.48)');
      etHalo.addColorStop(0.55, 'rgba(168, 85, 247, 0.22)');
      etHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = etHalo;
      ctx.beginPath();
      ctx.arc(1085, 392, 96, 0, Math.PI * 2);
      ctx.fill();
      for (let f = 0; f < 4; f++) {
        const fp = (time * 0.85 + f * 0.25) % 1;
        ctx.fillStyle = `rgba(254, 240, 138, ${(1 - fp) * 0.82})`;
        ctx.beginPath();
        ctx.arc(1085 + Math.sin(fp * 5 + f) * 7, 388 - fp * 48, 3.5 + (1 - fp) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.beginPath();
      ctx.ellipse(1012, 468, 16 + Math.sin(time * 4.5) * 3, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(1154, 470, 16 + Math.cos(time * 4.5) * 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Atmospheric Diagonal Sunlight Shafts over the Kingdom
      const sunGrad = ctx.createLinearGradient(120, 0, 880, 560);
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.09)');
      sunGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.04)');
      sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.moveTo(140, 0);
      ctx.lineTo(420, 0);
      ctx.lineTo(980, 720);
      ctx.lineTo(540, 720);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3. Natural Geographical Glowing Energy Paths Connecting Regions
      PATH_SEGMENTS.forEach((seg) => {
        const a = REGIONS[seg.from - 1];
        const b = REGIONS[seg.to - 1];
        const pathUnlocked = seg.to <= unlockedLevel;
        ctx.save();
        if (pathUnlocked) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(seg.cx, seg.cy, b.x, b.y);
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
          ctx.lineWidth = 7;
          ctx.stroke();

          // Traveling magical light wisps along the road
          for (let p = 0; p < 3; p++) {
            const t = (time * 0.45 + p * 0.33) % 1;
            const pt = quadPt(a, seg.cx, seg.cy, b, t);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      });

      // 4. Interactive Region Landmark Markers & Progression States
      REGIONS.forEach((node) => {
        const lvl = Levels.LEVELS.find((l) => l.id === node.id);
        const unlocked = node.id <= unlockedLevel;
        const completed = node.id <= completedUpTo;
        const hovered = this.hoveredRegionId === node.id;
        const isLaunching = this.pendingSelect && this.pendingSelect.levelId === node.id;

        ctx.save();
        if (!unlocked) {
          // Misty veil over locked region
          const mist = ctx.createRadialGradient(node.x, node.y, 12, node.x, node.y, 88);
          mist.addColorStop(0, 'rgba(10, 18, 32, 0.52)');
          mist.addColorStop(1, 'rgba(10, 18, 32, 0)');
          ctx.fillStyle = mist;
          ctx.beginPath();
          ctx.arc(node.x, node.y, 88, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Soft magical beacon & hover glow
          const rad = hovered || isLaunching ? 68 : 48;
          const glow = ctx.createRadialGradient(node.x, node.y, 4, node.x, node.y, rad);
          glow.addColorStop(0, hovered ? 'rgba(253, 230, 138, 0.52)' : 'rgba(92, 225, 230, 0.25)');
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(node.x, node.y, rad, 0, Math.PI * 2);
          ctx.fill();

          // Active geyser plume on completed or hovered unlocked regions
          if (completed || hovered) {
            for (let g = 0; g < 3; g++) {
              const gp = (time * 0.9 + g * 0.33 + node.id * 0.2) % 1;
              ctx.fillStyle = completed ? `rgba(192, 132, 252, ${(1 - gp) * 0.72})` : `rgba(125, 211, 252, ${(1 - gp) * 0.65})`;
              ctx.beginPath();
              ctx.arc(node.x + Math.sin(gp * 4 + g) * 4, node.y - 12 - gp * 34, 4 + gp * 5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Compact Carved Milestone Pin at Region Heart (not a giant circle covering terrain!)
        ctx.beginPath();
        ctx.arc(node.x, node.y, hovered ? 21 : 17, 0, Math.PI * 2);
        ctx.fillStyle = !unlocked ? 'rgba(15, 23, 42, 0.88)' : completed ? '#4c1d95' : '#0e7490';
        ctx.fill();
        ctx.lineWidth = hovered ? 3.2 : 2.2;
        ctx.strokeStyle = !unlocked ? '#64748b' : hovered ? '#fde047' : node.accent;
        ctx.stroke();

        ctx.fillStyle = !unlocked ? '#94a3b8' : '#fef08a';
        ctx.font = 'bold 14px "Georgia", "Trebuchet MS", serif';
        ctx.textAlign = 'center';
        ctx.fillText(unlocked ? String(node.id) : 'X', node.x, node.y + 5);

        // Completion Star Crest above Completed Regions
        if (completed) {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(node.x + 15, node.y - 14, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Elegant Floating Ribbon Label directly below Landmark
        HUD.roundRect(ctx, node.x - 76, node.y + 24, 152, 24, 7);
        ctx.fillStyle = unlocked ? 'rgba(8, 18, 32, 0.88)' : 'rgba(15, 23, 42, 0.76)';
        ctx.fill();
        ctx.strokeStyle = hovered ? '#fde047' : unlocked ? 'rgba(212, 163, 89, 0.65)' : 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = unlocked ? '#fde68a' : '#94a3b8';
        ctx.font = 'bold 11px "Georgia", "Trebuchet MS", serif';
        ctx.fillText(lvl.name, node.x, node.y + 40, 142);

        // Selection ring burst when clicked
        if (isLaunching) {
          const p = this.pendingSelect.timer / this.pendingSelect.duration;
          ctx.strokeStyle = `rgba(253, 224, 71, ${1 - p})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(node.x, node.y, 20 + p * 48, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();
      });

      // 5. Drifting Clouds & Floating Magical Particles
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        engine.drawCloud(ctx, c.x, c.y, c.scale, 0.22);
      }
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(time * 2.5 + m.phase) * 0.25;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y + Math.sin(time * 1.4 + m.phase) * 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Animated Aerin Explorer Walking/Standing Along Geographical Paths
      if (engine.aerin) {
        const pose = this.pendingSelect ? 'VICTORY' : this.aerinWalking ? 'WALK' : 'IDLE';
        const prevFacing = engine.aerin.facing;
        engine.aerin.facing = this.aerinFacing;
        engine.aerin.render(ctx, this.aerinPos.x, this.aerinPos.y, 0.72, pose);
        engine.aerin.facing = prevFacing;
      }

      ctx.restore(); // exit subtle map zoom transform

      // =========================================================================
      // 7. INTEGRATED FANTASY MAP UI (Title, Progress, Legend, Hover Detail, Back)
      // =========================================================================
      // Subtle Ornate Gilded Cartography Inner Frame & Corner Flourishes
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.36)';
      ctx.lineWidth = 1.6;
      HUD.roundRect(ctx, 16, 16, 1248, 688, 12);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.58)';
      ctx.lineWidth = 2;
      [
        [24, 24, 1, 1],
        [1256, 24, -1, 1],
        [24, 696, 1, -1],
        [1256, 696, -1, -1],
      ].forEach(([cx, cy, sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * 22);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + sx * 22, cy);
        ctx.stroke();
      });
      ctx.restore();

      // Top Title Banner
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(6, 12, 22, 0.72)';
      ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
      ctx.fillText('ATLAS OF THE GEYSER KINGDOM', 642, 54);
      ctx.fillStyle = '#fde68a';
      ctx.fillText('ATLAS OF THE GEYSER KINGDOM', 640, 52);

      // Exploration Progress Indicator
      ctx.fillStyle = '#bae6fd';
      ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
      ctx.fillText(
        `Exploration Progress: ${unlockedLevel} / ${Levels.TOTAL_LEVELS} Basins Discovered  |  ${completedUpTo} Restored`,
        640,
        78
      );
      ctx.restore();

      // Sleek Region Details Ribbon on Hover (or Active Region)
      const inspectId = this.hoveredRegionId || this.activeRegionId;
      const inspectLvl = Levels.LEVELS.find((l) => l.id === inspectId);
      const inspectNode = REGIONS.find((r) => r.id === inspectId);
      if (inspectLvl && inspectNode) {
        const isUnlocked = inspectLvl.id <= unlockedLevel;
        const isDone = inspectLvl.id <= completedUpTo;
        HUD.drawFantasyPanel(ctx, 845, 536, 405, 134, 14);
        ctx.fillStyle = isUnlocked ? '#fde68a' : '#94a3b8';
        ctx.font = 'bold 16px "Georgia", "Trebuchet MS", serif';
        ctx.fillText(`BASIN ${inspectLvl.id}: ${inspectLvl.name.toUpperCase()}`, 864, 566, 366);

        ctx.fillStyle = isDone ? '#c084fc' : isUnlocked ? '#5ce1e6' : '#f87171';
        ctx.font = 'bold 12px Consolas, monospace';
        const statusStr = isDone
          ? 'RESTORED'
          : isUnlocked
            ? 'DISCOVERED — CLICK TO ENTER'
            : `LOCKED (CLEAR BASIN ${inspectLvl.id - 1})`;
        ctx.fillText(
          `${inspectLvl.difficulty.toUpperCase()} | ${inspectLvl.machines.length} ${inspectLvl.machines.length === 1 ? 'RIG' : 'RIGS'} | ${statusStr}`,
          864,
          588,
          366
        );

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '13px "Trebuchet MS", sans-serif';
        engine.drawWrappedText(ctx, inspectLvl.objectiveText, 864, 614, 366, 18, 2);
      }

      // Compact Map Legend (Bottom-Left beside Compass)
      HUD.drawFantasyPanel(ctx, 138, 608, 310, 62, 10);
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      [
        ['#fde047', 'Restored', 158],
        ['#22d3ee', 'Unlocked', 252],
        ['#64748b', 'Locked', 350],
      ].forEach(([col, lbl, lx]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(lx, 639, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(lbl, lx + 12, 643);
      });

      // Back to Menu Button
      engine.drawButton(ctx, 540, 650, 200, 42, 'BACK TO MENU', false);

      // Smooth fade-in veil on open
      if (this.openAnim < 1) {
        ctx.fillStyle = `rgba(6, 12, 22, ${(1 - this.openAnim) * 0.6})`;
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
