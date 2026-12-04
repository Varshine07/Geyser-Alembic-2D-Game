'use strict';

const assert = require('assert');
const Collision = require('../src/collision.js');
const Levels = require('../src/levels.js');
const Physics = require('../src/physics.js');
const ParticleSystem = require('../src/particles.js');

let passed = 0;
const queue = [];
function test(name, fn) {
  queue.push(async () => {
    try {
      await fn();
      passed += 1;
      console.log(`PASS: ${name}`);
    } catch (err) {
      console.error(`FAIL: ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  });
}

// 1. Collision detection tests
test('Collision: rectangle and circle helpers', () => {
  assert.strictEqual(Collision.pointInRect(10, 10, { x: 0, y: 0, width: 20, height: 20 }), true);
  assert.strictEqual(Collision.pointInRect(25, 10, { x: 0, y: 0, width: 20, height: 20 }), false);
  assert.strictEqual(
    Collision.rectIntersectsRect({ x: 0, y: 0, width: 20, height: 20 }, { x: 15, y: 15, width: 20, height: 20 }),
    true
  );
  assert.strictEqual(
    Collision.rectIntersectsRect({ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 20, width: 10, height: 10 }),
    false
  );
  assert.strictEqual(Collision.pointInCircle(3, 4, { x: 0, y: 0, radius: 5 }), true);
  assert.strictEqual(Collision.pointInCircle(6, 0, { x: 0, y: 0, radius: 5 }), false);
  assert.strictEqual(
    Collision.circleIntersectsCircle({ x: 0, y: 0, radius: 10 }, { x: 15, y: 0, radius: 6 }),
    true
  );
  assert.strictEqual(
    Collision.circleIntersectsRect({ x: 15, y: 15, radius: 6 }, { x: 0, y: 0, width: 12, height: 12 }),
    true
  );
});

// 2. Five levels configuration checks
test('Levels: all 5 levels have expected machine counts and configs', () => {
  assert.strictEqual(Levels.TOTAL_LEVELS, 5);
  const expectedMachines = [1, 2, 2, 3, 4];
  for (let i = 1; i <= 5; i++) {
    const cfg = Levels.getLevelConfig(i);
    assert.ok(cfg, `Level ${i} config missing`);
    assert.strictEqual(cfg.machines.length, expectedMachines[i - 1], `Level ${i} machine count`);
    assert.ok(cfg.routes.length >= cfg.machines.length, `Level ${i} routes`);
  }
});

// 3. Steam flow, pressure, and temperature response
test('Physics: steam flow affects pressure and temperature', () => {
  const lowState = Physics.createLevelState(1);
  Physics.adjustSteamFlow(lowState, -40); // flow -> 12%
  for (let i = 0; i < 80; i++) Physics.stepPhysics(lowState, 0.05);

  const highState = Physics.createLevelState(1);
  Physics.adjustSteamFlow(highState, 48); // flow -> 100%
  for (let i = 0; i < 80; i++) Physics.stepPhysics(highState, 0.05);

  assert.ok(highState.steamPressure > lowState.steamPressure + 20, 'High flow should raise pressure');
  assert.ok(highState.temperature > lowState.temperature + 15, 'High flow should raise temperature');
});

// 4. Venting and cooling mechanics
test('Physics: venting drops pressure and cooling drops temperature', () => {
  const state = Physics.createLevelState(1);
  state.machines[0].steamPressure = 95;
  state.machines[0].temperature = 112;
  const prevP = state.machines[0].steamPressure;
  const prevT = state.machines[0].temperature;

  Physics.activateVent(state);
  Physics.stepPhysics(state, 0.1);
  assert.ok(state.machines[0].steamPressure < prevP - 8, 'Venting should drop pressure');

  const cooled = Physics.activateCooling(state);
  assert.strictEqual(cooled, true);
  for (let i = 0; i < 10; i++) Physics.stepPhysics(state, 0.1);
  assert.ok(state.machines[0].temperature < prevT - 10, 'Cooling should drop temperature');
});

// 5. Overheating detection -> recovery vs shatter Game Over
test('Physics: overheating triggers shatter after grace period and allows recovery before shatter', () => {
  const recoverState = Physics.createLevelState(1);
  recoverState.machines[0].temperature = recoverState.levelConfig.overheatTemp + 2;
  Physics.stepPhysics(recoverState, 0.5);
  assert.strictEqual(recoverState.overheating, true);
  assert.strictEqual(recoverState.gameState, Physics.GAME_STATES.PLAYING);
  Physics.activateCooling(recoverState);
  for (let i = 0; i < 12; i++) Physics.stepPhysics(recoverState, 0.1);
  assert.strictEqual(recoverState.overheating, false);
  assert.strictEqual(recoverState.gameState, Physics.GAME_STATES.PLAYING);

  const failState = Physics.createLevelState(1);
  failState.machines[0].steamFlow = 100;
  failState.machines[0].temperature = failState.levelConfig.overheatTemp + 8;
  for (let i = 0; i < 60; i++) {
    Physics.stepPhysics(failState, 0.1);
    if (failState.gameState === Physics.GAME_STATES.GAME_OVER) break;
  }
  assert.strictEqual(failState.gameState, Physics.GAME_STATES.GAME_OVER);
});

// 6. Eruption cycles & route blockages + rerouting
test('Physics: Level 3 eruption blocks primary route and rerouting restores flow', () => {
  const state = Physics.createLevelState(3);
  // Advance past calm + build into erupting
  const advanceSec = state.levelConfig.eruptionCalmSec + state.levelConfig.eruptionBuildSec + 0.3;
  const steps = Math.ceil(advanceSec / 0.05);
  for (let i = 0; i < steps; i++) {
    // Keep temp safe while waiting for eruption
    state.machines.forEach((m, idx) => {
      Physics.selectMachine(state, idx);
      if (m.temperature > 95) Physics.activateCooling(state);
    });
    Physics.stepPhysics(state, 0.05);
  }
  assert.strictEqual(state.eruptionPhase, 'ERUPTING');
  const blockedRoutes = state.routes.filter((r) => r.blocked);
  assert.ok(blockedRoutes.length >= 1, 'At least one route should be blocked during eruption');

  const affected = blockedRoutes[0];
  const altRoute = state.routes.find((r) => r.machineId === affected.machineId && !r.blocked);
  assert.ok(altRoute, 'Machine should have an unblocked alternate route');
  Physics.switchMachineRoute(state, altRoute.id);
  Physics.stepPhysics(state, 0.05);
  const machine = state.machines.find((m) => m.id === affected.machineId);
  assert.strictEqual(machine.routeBlocked, false, 'Switching to alternate route unblocks machine');
});

// 7. Full simulated operator playthrough of ALL 5 LEVELS
function runAutomatedOperator(levelId) {
  const state = Physics.createLevelState(levelId, { gameState: Physics.GAME_STATES.PLAYING });
  const cfg = state.levelConfig;
  const dt = 0.05;
  const maxSteps = 240 / dt; // 4 minutes max sim time

  for (let step = 0; step < maxSteps; step++) {
    if (state.gameState !== Physics.GAME_STATES.PLAYING) break;

    for (let i = 0; i < state.machines.length; i++) {
      const m = state.machines[i];
      Physics.selectMachine(state, i);

      // Reroute if active pipe is blocked
      if (m.routeBlocked) {
        const alt = state.routes.find((r) => r.machineId === m.id && !r.blocked);
        if (alt) Physics.switchMachineRoute(state, alt.id);
      }

      // Vent on pressure spikes
      if (m.steamPressure > cfg.sweetPressureMax + 2 && !m.ventingActive) {
        Physics.activateVent(state);
      }

      // Cool if approaching critical temp
      if (m.temperature > cfg.sweetTempMax + 6 && !m.coolingActive && state.coolantEnergy >= 20) {
        Physics.activateCooling(state);
      }

      // Regulate steam flow toward sweet spot
      const targetTemp = (cfg.sweetTempMin + cfg.sweetTempMax) * 0.5;
      if (m.temperature > targetTemp + 3 || m.steamPressure > cfg.sweetPressureMax - 4) {
        Physics.adjustSteamFlow(state, -2);
      } else if (m.temperature < targetTemp - 3 && m.steamPressure < cfg.sweetPressureMax - 8) {
        Physics.adjustSteamFlow(state, 2);
      }
    }

    Physics.stepPhysics(state, dt);
  }
  return state;
}

for (let lvl = 1; lvl <= 5; lvl++) {
  test(`Playthrough Simulation: Level ${lvl} (${Levels.getLevelConfig(lvl).name}) is winnable`, () => {
    const result = runAutomatedOperator(lvl);
    const expectedState = lvl === 5 ? Physics.GAME_STATES.VICTORY : Physics.GAME_STATES.LEVEL_COMPLETE;
    assert.strictEqual(
      result.gameState,
      expectedState,
      `Level ${lvl} ended in ${result.gameState} (${result.gameOverReason}), completed ${result.completedElixirs}/${result.requiredElixirs}`
    );
    assert.ok(result.completedElixirs >= result.requiredElixirs);
    result.machines.forEach((m) => {
      assert.ok(
        m.completedElixirs >= result.levelConfig.minElixirsPerMachine,
        `${m.name} completed ${m.completedElixirs}`
      );
    });
  });
}

// 8. Particle system collision test
test('Particles: droplet collides with collection flask and absorbs cleanly', () => {
  const ps = new ParticleSystem();
  const state = Physics.createLevelState(1, { gameState: Physics.GAME_STATES.PAUSED });
  const m = state.machines[0];
  ps.spawn({
    x: m.x + m.width * 0.72,
    y: m.y + m.height * 0.72,
    radius: 4,
    life: 1.0,
    kind: 'droplet',
  });
  ps.update(0.016, state);
  const remainingDroplets = ps.particles.filter((p) => p.kind === 'droplet');
  assert.strictEqual(remainingDroplets.length, 0, 'Droplet inside flask should collide and be absorbed');
});

// 9. Purity degradation & impure batch test
test('Physics: extreme temperature reduces purity and rejects impure batch', () => {
  const state = Physics.createLevelState(1);
  const cfg = state.levelConfig;
  const lowQ = Physics.computeInstantPurity(44, 55, cfg);
  const sweetQ = Physics.computeInstantPurity(70, 55, cfg);
  const hotQ = Physics.computeInstantPurity(110, 95, cfg);
  assert.ok(sweetQ > 95, 'Sweet spot should yield > 95 instant purity');
  assert.ok(lowQ < cfg.minPurity, 'Too cold should degrade purity');
  assert.ok(hotQ < cfg.minPurity, 'Too hot + high pressure should degrade purity');

  // Force impure completion
  const m = state.machines[0];
  m.condensation = 99.5;
  m.condensationSampled = 99.5;
  m.purityAccumulator = 55 * 99.5;
  m.purity = 55;
  m.temperature = 105;
  m.steamPressure = 90;
  for (let i = 0; i < 6; i++) {
    Physics.stepPhysics(state, 0.1);
  }
  assert.strictEqual(m.impureCount, 1, 'Low-purity completion should record impure dross');
  assert.strictEqual(state.completedElixirs, 0, 'Impure batch must not count as pure elixir');
});

// 10. Instant restart & level unlock progression test
test('GameController: pause, instant restart, and level unlock progression work without reload', () => {
  const { GameController } = require('../src/game.js');
  // Load engine so ns.GameEngine exists
  require('../src/hud.js');
  require('../src/engine.js');
  const mockCanvas = {
    width: 1280,
    height: 720,
    getContext: () => ({}),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  global.addEventListener = global.addEventListener || (() => {});
  global.removeEventListener = global.removeEventListener || (() => {});

  const ctrl = new GameController(mockCanvas);
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.MENU);

  ctrl.handleAction('START_CAMPAIGN');
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.PLAYING);
  assert.strictEqual(ctrl.stateRef.state.currentLevel, 1);

  ctrl.togglePause();
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.PAUSED);
  ctrl.togglePause();
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.PLAYING);

  ctrl.stateRef.state.machines[0].condensation = 88;
  ctrl.stateRef.state.elapsedTime = 42;
  ctrl.restartLevel();
  assert.strictEqual(ctrl.stateRef.state.machines[0].condensation, 0, 'Restart resets condensation');
  assert.strictEqual(ctrl.stateRef.state.elapsedTime, 0, 'Restart resets elapsedTime');
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.PLAYING);

  ctrl.nextLevel();
  assert.strictEqual(ctrl.stateRef.state.currentLevel, 2, 'Advances to Level 2');
  assert.ok(ctrl.stateRef.unlockedLevel >= 2, 'Unlocks Level 2');
});

// 11. Full Render & Controls Integration Test across all 8 screens & 5 levels
test('Engine & Controls: renders all screens and 5 levels with zero NaN and handles mouse/keyboard', () => {
  require('../src/character.js');
  require('../src/machinery.js');
  require('../src/worldmap.js');
  const { GameEngine } = require('../src/engine.js');
  const { GameController } = require('../src/game.js');
  const HUD = require('../src/hud.js');

  function makeStrictCtx() {
    const calls = [];
    const checkArgs = (name, args) => {
      for (const a of args) {
        if (typeof a === 'number' && Number.isNaN(a)) {
          throw new Error(`NaN argument in ctx.${name}`);
        }
      }
      calls.push(name);
    };
    const grad = { addColorStop: () => {} };
    return {
      calls,
      save: () => {},
      restore: () => {},
      translate: (...a) => checkArgs('translate', a),
      rotate: (...a) => checkArgs('rotate', a),
      scale: (...a) => checkArgs('scale', a),
      clip: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: (...a) => checkArgs('moveTo', a),
      lineTo: (...a) => checkArgs('lineTo', a),
      arc: (...a) => checkArgs('arc', a),
      arcTo: (...a) => checkArgs('arcTo', a),
      ellipse: (...a) => checkArgs('ellipse', a),
      quadraticCurveTo: (...a) => checkArgs('quadraticCurveTo', a),
      bezierCurveTo: (...a) => checkArgs('bezierCurveTo', a),
      fillRect: (...a) => checkArgs('fillRect', a),
      strokeRect: (...a) => checkArgs('strokeRect', a),
      fill: () => {},
      stroke: () => {},
      fillText: (t, x, y) => checkArgs('fillText', [x, y]),
      measureText: (t) => ({ width: String(t || '').length * 7 }),
      setLineDash: () => {},
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
    };
  }

  const strictCtx = makeStrictCtx();
  const listeners = {};
  const mockCanvas = {
    width: 1280,
    height: 720,
    getContext: () => strictCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    addEventListener: (ev, cb) => {
      listeners[ev] = cb;
    },
    removeEventListener: () => {},
  };

  const winListeners = {};
  global.addEventListener = (ev, cb) => {
    winListeners[ev] = cb;
  };
  global.removeEventListener = () => {};

  const ctrl = new GameController(mockCanvas);

  // Render every screen state
  const screens = [
    Physics.GAME_STATES.MENU,
    Physics.GAME_STATES.STORY_INTRO,
    Physics.GAME_STATES.INSTRUCTIONS,
    Physics.GAME_STATES.SETTINGS,
    Physics.GAME_STATES.LEVEL_SELECT,
    Physics.GAME_STATES.LEVEL_INTRO,
    Physics.GAME_STATES.PLAYING,
    Physics.GAME_STATES.PAUSED,
    Physics.GAME_STATES.LEVEL_COMPLETE,
    Physics.GAME_STATES.GAME_OVER,
    Physics.GAME_STATES.VICTORY,
    Physics.GAME_STATES.CREDITS,
  ];

  screens.forEach((screen) => {
    ctrl.stateRef.state.gameState = screen;
    ctrl.engine.render();
  });

  // Render all 5 levels in PLAYING state
  for (let lvl = 1; lvl <= 5; lvl++) {
    ctrl.startLevel(lvl, false);
    ctrl.engine.update(0.016);
    ctrl.engine.render();
  }

  // Simulate mouse click on Level 5 machine #2 and keyboard controls
  const m2 = ctrl.stateRef.state.machines[1];
  listeners.mousedown({
    clientX: m2.x + m2.width / 2,
    clientY: m2.y + m2.height / 2,
  });
  assert.strictEqual(ctrl.stateRef.state.selectedMachineIndex, 1, 'Clicking Machine #2 selects it');

  const flowBefore = ctrl.stateRef.state.steamFlow;
  winListeners.keydown({ code: 'KeyW', preventDefault: () => {}, repeat: false });
  assert.strictEqual(ctrl.stateRef.state.steamFlow, flowBefore + 5, 'W key increases steam flow');
  winListeners.keydown({ code: 'KeyS', preventDefault: () => {}, repeat: false });
  assert.strictEqual(ctrl.stateRef.state.steamFlow, flowBefore, 'S key decreases steam flow');
  winListeners.keydown({ code: 'Space', preventDefault: () => {}, repeat: false });
  assert.strictEqual(ctrl.stateRef.state.machines[1].ventingActive, true, 'Space activates venting');
  winListeners.keydown({ code: 'KeyC', preventDefault: () => {}, repeat: false });
  assert.strictEqual(ctrl.stateRef.state.machines[1].coolingActive, true, 'C activates cooling');
  winListeners.keydown({ code: 'Escape', preventDefault: () => {}, repeat: false });
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.PAUSED, 'Esc pauses game');
  winListeners.keydown({ code: 'KeyR', preventDefault: () => {}, repeat: false });
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.PLAYING, 'R restarts level immediately');

  // Verify clicking HUD Vent and Menu buttons works cleanly
  listeners.mousedown({ clientX: 1042, clientY: 676 });
  assert.strictEqual(ctrl.stateRef.state.machines[0].ventingActive, true, 'Clicking HUD VENT activates venting');
  listeners.mousedown({ clientX: 1217, clientY: 38 });
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.MENU, 'Clicking HUD MENU opens Main Menu');

  // Verify WorldMap locks Regions > unlockedLevel and RESET_PROGRESS resets cleanly
  const { WorldMap } = require('../src/worldmap.js');
  const wm = new WorldMap();
  const lockedBoxes = wm.getHitboxes(2).filter((b) => b.action === 'OPEN_LEVEL_INTRO');
  assert.strictEqual(lockedBoxes.length, 2, 'Only unlocked regions 1..2 are clickable when unlockedLevel=2');
  ctrl.handleAction('RESET_PROGRESS');
  assert.strictEqual(ctrl.stateRef.unlockedLevel, 1, 'RESET_PROGRESS resets unlockedLevel to 1');
  assert.strictEqual(ctrl.stateRef.completedUpTo, 0, 'RESET_PROGRESS resets completedUpTo to 0');

  assert.ok(strictCtx.calls.length > 500, 'Canvas rendering exercised thoroughly');
});

// 12. Level Soundtrack & SFX AudioManager Verification
test('AudioManager: all 5 level MP3s & 8 SFX MP3s exist, level-only music routing, pause/resume & error handling work', async () => {
  const fs = require('fs');
  const path = require('path');
  const AudioManager = require('../src/audio.js');
  const root = path.resolve(__dirname, '..');

  // Verify ONLY the 5 gameplay level tracks are defined (no menu/opening/credits/victory/game-over music)
  assert.deepStrictEqual(
    Object.keys(AudioManager.MUSIC_TRACKS).sort(),
    ['level_1', 'level_2', 'level_3', 'level_4', 'level_5']
  );

  // Verify all 5 full-length (2-3 min) level MP3 files exist (> 2 MB each) with valid MP3/ID3 headers
  Object.keys(AudioManager.MUSIC_TRACKS).forEach((key) => {
    const fp = path.join(root, AudioManager.MUSIC_TRACKS[key]);
    assert.ok(fs.existsSync(fp), `Missing level music file: ${fp}`);
    const stat = fs.statSync(fp);
    assert.ok(stat.size > 2000000, `Level music file too small (< 2 MB): ${fp} (${stat.size})`);
    const hdr = fs.readFileSync(fp).slice(0, 4);
    const isId3 = hdr[0] === 0x49 && hdr[1] === 0x44 && hdr[2] === 0x33;
    const isSync = hdr[0] === 0xff && (hdr[1] & 0xe0) === 0xe0;
    assert.ok(isId3 || isSync, `Invalid MP3 header in ${fp}: ${hdr.toString('hex')}`);
  });

  // Verify all 8 SFX MP3 files exist, are non-empty, and have valid MP3/ID3 headers
  Object.keys(AudioManager.EFFECT_TRACKS).forEach((key) => {
    const fp = path.join(root, AudioManager.EFFECT_TRACKS[key]);
    assert.ok(fs.existsSync(fp), `Missing SFX file: ${fp}`);
    const stat = fs.statSync(fp);
    assert.ok(stat.size > 2000, `Audio file too small/placeholder: ${fp} (${stat.size})`);
    const hdr = fs.readFileSync(fp).slice(0, 4);
    const isId3 = hdr[0] === 0x49 && hdr[1] === 0x44 && hdr[2] === 0x33;
    const isSync = hdr[0] === 0xff && (hdr[1] & 0xe0) === 0xe0;
    assert.ok(isId3 || isSync, `Invalid MP3 header in ${fp}: ${hdr.toString('hex')}`);
  });

  const errors = [];
  const am = new AudioManager({ onError: (e) => errors.push(e) });

  // Non-level screens remain silent
  ['MENU', 'LEVEL_SELECT', 'LEVEL_INTRO', 'INSTRUCTIONS', 'LEVEL_COMPLETE', 'GAME_OVER', 'VICTORY', 'CREDITS'].forEach((scr) => {
    am.syncMusicForScreen(scr, 1);
    assert.strictEqual(am.currentTrackKey, null, `Expected no music on ${scr}`);
  });

  // Gameplay levels 1..5 select level_1..level_5
  for (let lv = 1; lv <= 5; lv++) {
    am.syncMusicForScreen('PLAYING', lv);
    assert.strictEqual(am.currentTrackKey, `level_${lv}`, `Expected level_${lv} during gameplay level ${lv}`);
    assert.strictEqual(am.paused, false);
  }

  // Pause & Settings from Pause keep paused track, Resume unpauses, exiting to MENU stops it
  am.syncMusicForScreen('PLAYING', 2);
  am.syncMusicForScreen('PAUSED', 2);
  assert.strictEqual(am.paused, true);
  assert.strictEqual(am.currentTrackKey, 'level_2');
  am.syncMusicForScreen('SETTINGS', 2);
  assert.strictEqual(am.paused, true);
  assert.strictEqual(am.currentTrackKey, 'level_2');
  am.syncMusicForScreen('PLAYING', 2);
  assert.strictEqual(am.paused, false);
  assert.strictEqual(am.currentTrackKey, 'level_2');
  am.syncMusicForScreen('MENU', 2);
  assert.strictEqual(am.currentTrackKey, null);

  // Volume, toggles, resetDefaults, and missing file error logging
  am.setMusicVolume(0.45);
  assert.strictEqual(am.musicVolume, 0.45);
  am.toggleMusic();
  assert.strictEqual(am.musicEnabled, false);
  am.setSfxVolume(0.6);
  assert.strictEqual(am.sfxVolume, 0.6);
  am.toggleMute();
  assert.strictEqual(am.muted, true);
  am.resetDefaults();
  assert.strictEqual(am.musicVolume, 0.65);
  assert.strictEqual(am.musicEnabled, true);
  assert.strictEqual(am.sfxVolume, 0.78);
  assert.strictEqual(am.muted, false);

  const missing = await am.loadAudioBuffer('sfx:missing', 'assets/sounds/effects/nonexistent-sfx.mp3');
  assert.strictEqual(missing, null, 'Missing SFX fails gracefully returning null');
  assert.ok(errors.length >= 1 && am.loadErrors.length >= 1, 'Missing SFX logs explicit error');
});

// 13. Story Flashback ("The Lost Kingdom's Memory") 5-Scene Flow & Persistence Test
test("StoryIntro: 5-scene flashback plays on first launch, skip/replay work, progression preserved", () => {
  require('../src/story-intro.js');
  const { GameController, STORAGE_KEY } = require('../src/game.js');
  const Screens = require('../src/screens.js');

  const store = {};
  global.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
  };

  // Pre-seed existing unlocked progression WITHOUT storyIntroSeen
  store[STORAGE_KEY] = JSON.stringify({ unlockedLevel: 3, completedUpTo: 2 });

  const noop = () => {};
  const grad = { addColorStop: noop };
  const checkArgs = (name, args) => {
    for (const a of args) {
      if (typeof a === 'number' && Number.isNaN(a)) {
        throw new Error(`NaN argument in StoryIntro ctx.${name}`);
      }
    }
  };
  const mockCtx = {
    save: noop,
    restore: noop,
    translate: (...a) => checkArgs('translate', a),
    rotate: (...a) => checkArgs('rotate', a),
    scale: (...a) => checkArgs('scale', a),
    beginPath: noop,
    closePath: noop,
    moveTo: (...a) => checkArgs('moveTo', a),
    lineTo: (...a) => checkArgs('lineTo', a),
    arc: (...a) => checkArgs('arc', a),
    arcTo: (...a) => checkArgs('arcTo', a),
    clip: noop,
    setLineDash: noop,
    ellipse: (...a) => checkArgs('ellipse', a),
    quadraticCurveTo: (...a) => checkArgs('quadraticCurveTo', a),
    fillRect: (...a) => checkArgs('fillRect', a),
    strokeRect: (...a) => checkArgs('strokeRect', a),
    fill: noop,
    stroke: noop,
    fillText: (t, x, y) => checkArgs('fillText', [x, y]),
    measureText: (t) => ({ width: String(t || '').length * 7 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
  const mockCanvas = {
    width: 1280,
    height: 720,
    getContext: () => mockCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    addEventListener: noop,
    removeEventListener: noop,
  };
  global.addEventListener = global.addEventListener || noop;
  global.removeEventListener = global.removeEventListener || noop;

  const ctrl = new GameController(mockCanvas);
  assert.strictEqual(ctrl.stateRef.storyIntroSeen, false);
  assert.strictEqual(ctrl.stateRef.unlockedLevel, 3, 'Existing progression loaded');

  // Opening skip on first launch transitions into Story Flashback (Scene 1 of 5)
  ctrl.engine.skipIntro();
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.STORY_INTRO);
  assert.strictEqual(ctrl.engine.storyIntro.sceneIndex, 0);

  // Render & step all 5 scenes cleanly with no background music
  const StoryIntroModule = require('../src/story-intro.js');
  assert.strictEqual(StoryIntroModule.SCENES.length, 5);
  assert.ok(StoryIntroModule.SCENES[0].narration.includes('The Eternal Geyser'));
  assert.ok(StoryIntroModule.SCENES[4].narration.includes('and the journey begins'));
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(ctrl.engine.storyIntro.sceneIndex, i);
    ctrl.engine.update(1.5);
    ctrl.engine.render();
    ctrl.engine.update(3.0);
    ctrl.engine.render();
    ctrl.engine.update(3.8);
    ctrl.engine.render();
    assert.strictEqual(ctrl.audio.currentTrackKey, null, 'No background music during Story Intro');
    if (i < 4) {
      ctrl.handleAction('ADVANCE_STORY_SCENE');
    }
  }

  // Final scene completion returns to MENU and marks storyIntroSeen=true without resetting progress
  ctrl.handleAction('ADVANCE_STORY_SCENE');
  assert.strictEqual(ctrl.stateRef.state.gameState, Physics.GAME_STATES.MENU);
  assert.strictEqual(ctrl.stateRef.storyIntroSeen, true);
  assert.strictEqual(ctrl.stateRef.unlockedLevel, 3, 'Progression preserved after story intro');
  assert.strictEqual(ctrl.stateRef.completedUpTo, 2);

  // Subsequent launch sees storyIntroSeen=true and goes directly to Main Menu (not Opening or Flashback)
  const ctrl2 = new GameController(mockCanvas);
  assert.strictEqual(ctrl2.stateRef.storyIntroSeen, true);
  assert.strictEqual(ctrl2.stateRef.state.gameState, Physics.GAME_STATES.MENU);
  assert.strictEqual(ctrl2.engine.isIntroPlaying(), false, 'Second launch goes straight to Main Menu');

  // Manual Replay restarts Scene 1 and Skip returns cleanly to MENU
  ctrl2.handleAction('REPLAY_STORY_INTRO');
  assert.strictEqual(ctrl2.stateRef.state.gameState, Physics.GAME_STATES.STORY_INTRO);
  assert.strictEqual(ctrl2.engine.storyIntro.sceneIndex, 0);
  const hitboxes = Screens.getHitboxes(ctrl2.stateRef.state, ctrl2.stateRef);
  assert.ok(hitboxes.some((b) => b.action === 'SKIP_STORY_INTRO'), 'Skip Intro hitbox exposed');
  ctrl2.handleAction('SKIP_STORY_INTRO');
  assert.strictEqual(ctrl2.stateRef.state.gameState, Physics.GAME_STATES.MENU);
  assert.strictEqual(ctrl2.stateRef.unlockedLevel, 3, 'Replay/Skip never alters unlockedLevel');
});

(async () => {
  for (const run of queue) {
    await run();
  }
  if (process.exitCode) {
    console.error('\nSome tests failed!');
  } else {
    console.log(`\nAll ${passed} tests passed!`);
  }
})();
