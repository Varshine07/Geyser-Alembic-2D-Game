(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Physics = ns.Physics || (typeof require === 'function' ? require('./physics.js') : null);
  function getHUD() {
    return ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  }

  /**
   * Maps a MouseEvent clientX/clientY to logical 1280x720 canvas coordinates.
   * @param {HTMLCanvasElement} canvas
   * @param {MouseEvent} event
   * @returns {{x: number, y: number}}
   */
  function getCanvasCoords(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  /**
   * Binds keyboard and mouse interactions to the canvas and game controller.
   * @param {HTMLCanvasElement} canvas
   * @param {object} controller
   * @param {object} engine
   */
  function attachControls(canvas, controller, engine) {
    function onKeyDown(e) {
      const code = e.code;
      const state = controller.stateRef.state;
      if (!state) return;

      controller.audio.unlock();

      if (engine && typeof engine.isIntroPlaying === 'function' && engine.isIntroPlaying()) {
        engine.skipIntro();
        return;
      }

      if (state.gameState === Physics.GAME_STATES.STORY_INTRO) {
        if (code === 'Escape') {
          controller.handleAction('SKIP_STORY_INTRO');
        } else if (code === 'Space' || code === 'Enter' || code === 'ArrowRight') {
          e.preventDefault();
          controller.handleAction('ADVANCE_STORY_SCENE');
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (code === 'Escape') {
        controller.togglePause();
        return;
      }

      if (code === 'KeyR') {
        if (
          state.gameState === Physics.GAME_STATES.PLAYING ||
          state.gameState === Physics.GAME_STATES.PAUSED ||
          state.gameState === Physics.GAME_STATES.LEVEL_COMPLETE ||
          state.gameState === Physics.GAME_STATES.GAME_OVER
        ) {
          controller.restartLevel();
        }
        return;
      }

      if (code === 'KeyM') {
        controller.audio.toggleMute();
        return;
      }

      if (state.gameState !== Physics.GAME_STATES.PLAYING) {
        if (code === 'Enter' && state.gameState === Physics.GAME_STATES.MENU) {
          controller.startLevel(1, true);
        }
        return;
      }

      if (code === 'KeyW' || code === 'ArrowUp') {
        if (!e.repeat) {
          Physics.adjustSteamFlow(state, 5);
          engine.handleSimulationEvents(state);
        }
        engine.heldFlowDir = 1;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        if (!e.repeat) {
          Physics.adjustSteamFlow(state, -5);
          engine.handleSimulationEvents(state);
        }
        engine.heldFlowDir = -1;
      } else if (code === 'Space') {
        if (!e.repeat) {
          Physics.activateVent(state);
          engine.handleSimulationEvents(state);
        }
      } else if (code === 'KeyC') {
        if (!e.repeat) {
          Physics.activateCooling(state);
          engine.handleSimulationEvents(state);
        }
      } else if (code === 'Digit1' || code === 'Numpad1') {
        Physics.selectMachine(state, 0);
      } else if (code === 'Digit2' || code === 'Numpad2') {
        Physics.selectMachine(state, 1);
      } else if (code === 'Digit3' || code === 'Numpad3') {
        Physics.selectMachine(state, 2);
      } else if (code === 'Digit4' || code === 'Numpad4') {
        Physics.selectMachine(state, 3);
      } else if (code === 'Tab') {
        e.preventDefault();
        const nextIdx = (state.selectedMachineIndex + 1) % state.machines.length;
        Physics.selectMachine(state, nextIdx);
      }
    }

    function onKeyUp(e) {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        if (engine.heldFlowDir === 1) engine.heldFlowDir = 0;
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        if (engine.heldFlowDir === -1) engine.heldFlowDir = 0;
      }
    }

    let activeSlider = null;

    function applySliderAt(pos) {
      if (!activeSlider) return;
      const ratio = Math.max(0, Math.min(1, (pos.x - activeSlider.x) / Math.max(1, activeSlider.width)));
      controller.handleAction(activeSlider.action, ratio);
    }

    function onMouseDown(e) {
      controller.audio.unlock();
      const pos = getCanvasCoords(canvas, e);
      const state = controller.stateRef.state;
      if (!state) return;

      if (engine && typeof engine.isIntroPlaying === 'function' && engine.isIntroPlaying()) {
        engine.skipIntro();
        return;
      }

      if (state.gameState === Physics.GAME_STATES.STORY_INTRO) {
        if (code === 'Escape') {
          controller.handleAction('SKIP_STORY_INTRO');
        } else if (code === 'Space' || code === 'Enter' || code === 'ArrowRight') {
          e.preventDefault();
          controller.handleAction('ADVANCE_STORY_SCENE');
        }
        return;
      }

      // Overlay screen buttons
      if (state.gameState !== Physics.GAME_STATES.PLAYING) {
        const screenBoxes = ns.getScreenHitboxes(state, controller.stateRef.unlockedLevel, controller.stateRef);
        for (let i = 0; i < screenBoxes.length; i++) {
          const box = screenBoxes[i];
          if (Collision.pointInRect(pos.x, pos.y, box)) {
            if (box.isSlider) {
              activeSlider = box;
              applySliderAt(pos);
              return;
            }
            if (
              state.gameState === Physics.GAME_STATES.LEVEL_SELECT &&
              box.action === 'OPEN_LEVEL_INTRO' &&
              engine &&
              engine.worldMap
            ) {
              controller.audio.playClick();
              engine.worldMap.triggerRegionLaunch(box.payload, (id) =>
                controller.handleAction('OPEN_LEVEL_INTRO', id)
              );
              return;
            }
            controller.handleAction(box.action, box.payload);
            return;
          }
        }
        return;
      }

      // 1. Check HUD clickable buttons
      const hudModule = getHUD();
      const hudBoxes = hudModule ? hudModule.getGameplayHitboxes(state) : [];
      for (let i = 0; i < hudBoxes.length; i++) {
        const box = hudBoxes[i];
        if (Collision.pointInRect(pos.x, pos.y, box)) {
          controller.handleAction(box.action, box.payload);
          return;
        }
      }

      // 2. Check Route Valve Wheels (circle collision)
      for (let i = 0; i < state.routes.length; i++) {
        const r = state.routes[i];
        const hitCircle = { x: r.valveX, y: r.valveY, radius: r.valveRadius + 7 };
        if (Collision.pointInCircle(pos.x, pos.y, hitCircle)) {
          Physics.switchMachineRoute(state, r.id);
          engine.handleSimulationEvents(state);
          return;
        }
      }

      // 3. Check Alembic Machines (rectangle collision)
      for (let i = 0; i < state.machines.length; i++) {
        const m = state.machines[i];
        if (Collision.pointInRect(pos.x, pos.y, m)) {
          Physics.selectMachine(state, i);
          controller.audio.playValve();
          return;
        }
      }

      // 4. Check Geyser Vents (circle collision) -> route selected machine to that geyser if connected
      for (let i = 0; i < state.geysers.length; i++) {
        const g = state.geysers[i];
        if (Collision.pointInCircle(pos.x, pos.y, { x: g.x, y: g.y, radius: g.radius + 10 })) {
          const selected = state.machines[state.selectedMachineIndex];
          const matchingRoute = state.routes.find(
            (r) => r.geyserId === g.id && r.machineId === selected.id
          );
          if (matchingRoute) {
            Physics.switchMachineRoute(state, matchingRoute.id);
            engine.handleSimulationEvents(state);
          } else {
            const anyRoute = state.routes.find((r) => r.geyserId === g.id);
            if (anyRoute) {
              Physics.switchMachineRoute(state, anyRoute.id);
              engine.handleSimulationEvents(state);
            }
          }
          return;
        }
      }
    }

    function onMouseMove(e) {
      if (!engine) return;
      const pos = getCanvasCoords(canvas, e);
      engine.pointerX = pos.x;
      engine.pointerY = pos.y;
      if (activeSlider) {
        applySliderAt(pos);
      }
    }

    function onMouseUp() {
      activeSlider = null;
    }

    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    global.addEventListener('mouseup', onMouseUp);

    return function detach() {
      global.removeEventListener('keydown', onKeyDown);
      global.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousemove', onMouseMove);
      global.removeEventListener('mouseup', onMouseUp);
    };
  }

  const Controls = {
    getCanvasCoords,
    attachControls,
  };

  ns.Controls = Controls;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Controls;
  }
})(typeof window !== 'undefined' ? window : globalThis);
