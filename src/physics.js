(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);

  const clamp = Collision.clamp;

  const GAME_STATES = {
    MENU: 'MENU',
    STORY_INTRO: 'STORY_INTRO',
    INSTRUCTIONS: 'INSTRUCTIONS',
    SETTINGS: 'SETTINGS',
    LEVEL_SELECT: 'LEVEL_SELECT',
    LEVEL_INTRO: 'LEVEL_INTRO',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
    CREDITS: 'CREDITS',
  };

  /**
   * Builds an initial runtime state object for the requested level.
   * @param {number} levelId
   * @param {object} [options]
   * @returns {object}
   */
  function createLevelState(levelId, options = {}) {
    const config = Levels.getLevelConfig(levelId) || Levels.getLevelConfig(1);
    const prevScore = typeof options.score === 'number' ? options.score : 0;
    const unlockedLevel = typeof options.unlockedLevel === 'number' ? options.unlockedLevel : 1;

    const geysers = config.geysers.map((g, idx) => ({
      ...g,
      currentPressure: g.basePressure,
      phaseOffset: idx * 1.37,
      eruptingBoost: 0,
    }));

    const routes = config.routes.map((r) => ({
      ...r,
      valveRadius: 19,
      blocked: false,
      blockTimer: 0,
    }));

    const machines = config.machines.map((m, idx) => ({
      id: m.id,
      index: idx,
      name: m.name,
      x: m.x,
      y: m.y,
      width: m.width,
      height: m.height,
      selected: idx === 0,
      steamFlow: m.initialFlow,
      steamPressure: 42,
      temperature: config.ambientBase + 26,
      condensation: 0,
      purity: 92,
      purityAccumulator: 0,
      condensationSampled: 0,
      overheating: false,
      overheatTimer: 0,
      completedElixirs: 0,
      impureCount: 0,
      coolingActive: false,
      coolingTimer: 0,
      ventingActive: false,
      ventingTimer: 0,
      activeRouteId: m.activeRouteId,
      routeBlocked: false,
      flashTimer: 0,
      lastBatchStatus: null,
    }));

    const first = machines[0];

    return {
      currentLevel: config.id,
      levelConfig: config,
      gameState: options.gameState || GAME_STATES.PLAYING,
      score: prevScore,
      levelScoreEarned: 0,
      unlockedLevel: Math.max(unlockedLevel, config.id),
      elapsedTime: 0,

      // Top-level telemetry synced with currently selected machine
      selectedMachineIndex: 0,
      temperature: first.temperature,
      ambientTemperature: config.ambientBase,
      ambientPhase: config.ambientAmplitude > 0 ? 'EXPANSION' : 'STABLE',
      steamPressure: first.steamPressure,
      steamFlow: first.steamFlow,
      condensation: first.condensation,
      purity: first.purity,
      overheating: false,

      // Eruption cycle state
      eruptionPhase: 'CALM',
      eruptionTimer: config.eruptionCalmSec,
      eruptionCount: 0,

      // Shared coolant reserve
      coolantEnergy: config.coolantMax,
      coolantMax: config.coolantMax,

      // Progression
      completedElixirs: 0,
      requiredElixirs: config.requiredElixirs,
      gameOverReason: '',
      statusMessage: `Operating ${first.name}`,
      hintIndex: 0,

      // Entities
      geysers,
      routes,
      machines,

      // Transient events emitted during step() for audio/particles
      events: [],
    };
  }

  /**
   * Selects an alembic machine by index and syncs top-level HUD mirrors.
   * @param {object} state
   * @param {number} index
   */
  function selectMachine(state, index) {
    if (!state || !state.machines || index < 0 || index >= state.machines.length) return false;
    state.selectedMachineIndex = index;
    state.machines.forEach((m, i) => {
      m.selected = i === index;
    });
    syncSelectedTelemetry(state);
    state.statusMessage = `Selected ${state.machines[index].name}`;
    return true;
  }

  /**
   * Mirrors the selected machine's metrics onto top-level gameState fields.
   * @param {object} state
   */
  function syncSelectedTelemetry(state) {
    const m = state.machines[state.selectedMachineIndex] || state.machines[0];
    if (!m) return;
    state.temperature = m.temperature;
    state.steamPressure = m.steamPressure;
    state.steamFlow = m.steamFlow;
    state.condensation = m.condensation;
    state.purity = m.purity;
    state.overheating = state.machines.some((unit) => unit.overheating);
  }

  /**
   * Adjusts steam flow of the currently selected machine.
   * @param {object} state
   * @param {number} delta
   */
  function adjustSteamFlow(state, delta) {
    const m = state.machines[state.selectedMachineIndex];
    if (!m) return;
    const prev = m.steamFlow;
    m.steamFlow = clamp(Math.round((m.steamFlow + delta) * 10) / 10, 0, 100);
    if (m.steamFlow !== prev) {
      syncSelectedTelemetry(state);
      state.events.push({ type: 'valve_adjust', machineId: m.id, flow: m.steamFlow });
    }
  }

  /**
   * Activates pressure venting on the currently selected machine.
   * @param {object} state
   * @returns {boolean}
   */
  function activateVent(state) {
    const m = state.machines[state.selectedMachineIndex];
    if (!m) return false;
    m.ventingActive = true;
    m.ventingTimer = 1.4;
    m.steamPressure = Math.max(8, m.steamPressure - 10);
    syncSelectedTelemetry(state);
    state.statusMessage = `${m.name}: Relief valve opened`;
    state.events.push({ type: 'vent', machineId: m.id, x: m.x + m.width * 0.5, y: m.y + 18 });
    return true;
  }

  /**
   * Activates cryogenic flask cooling on the currently selected machine.
   * @param {object} state
   * @returns {boolean}
   */
  function activateCooling(state) {
    const m = state.machines[state.selectedMachineIndex];
    if (!m) return false;
    const cost = 20;
    if (state.coolantEnergy < cost) {
      state.statusMessage = 'Coolant reserve recharging!';
      state.events.push({ type: 'coolant_empty', machineId: m.id });
      return false;
    }
    state.coolantEnergy = Math.max(0, state.coolantEnergy - cost);
    m.coolingActive = true;
    m.coolingTimer = 1.65;
    m.temperature = Math.max(state.ambientTemperature, m.temperature - 4);
    syncSelectedTelemetry(state);
    state.statusMessage = `${m.name}: Cryo-cooling mist engaged`;
    state.events.push({ type: 'cool', machineId: m.id, x: m.x + m.width * 0.5, y: m.y + m.height * 0.45 });
    return true;
  }

  /**
   * Switches a machine's active intake route to the clicked route (or toggles to next route for that machine).
   * @param {object} state
   * @param {string} routeId
   * @returns {boolean}
   */
  function switchMachineRoute(state, routeId) {
    const route = state.routes.find((r) => r.id === routeId);
    if (!route) return false;
    const machineIndex = state.machines.findIndex((m) => m.id === route.machineId);
    if (machineIndex === -1) return false;

    const machine = state.machines[machineIndex];
    selectMachine(state, machineIndex);

    if (machine.activeRouteId === routeId) {
      // Toggle to another route feeding the same machine if one exists
      const alternatives = state.routes.filter((r) => r.machineId === machine.id);
      if (alternatives.length > 1) {
        const currentPos = alternatives.findIndex((r) => r.id === routeId);
        const nextRoute = alternatives[(currentPos + 1) % alternatives.length];
        machine.activeRouteId = nextRoute.id;
        state.statusMessage = `${machine.name} switched to ${nextRoute.label}`;
        state.events.push({ type: 'route_switch', machineId: machine.id, routeId: nextRoute.id });
        return true;
      }
      return false;
    }

    machine.activeRouteId = routeId;
    state.statusMessage = `${machine.name} routed via ${route.label}`;
    state.events.push({ type: 'route_switch', machineId: machine.id, routeId });
    return true;
  }

  /**
   * Updates ambient temperature expansion/contraction cycle.
   * @param {object} state
   */
  function updateAmbientTemperature(state) {
    const cfg = state.levelConfig;
    if (!cfg.ambientAmplitude || cfg.ambientAmplitude <= 0) {
      state.ambientTemperature = cfg.ambientBase;
      state.ambientPhase = 'STABLE';
      return;
    }
    const omega = (2 * Math.PI) / cfg.ambientPeriodSec;
    const wave = Math.sin(state.elapsedTime * omega);
    const derivative = Math.cos(state.elapsedTime * omega);
    state.ambientTemperature = cfg.ambientBase + wave * cfg.ambientAmplitude;
    state.ambientPhase = derivative >= 0 ? 'EXPANSION' : 'CONTRACTION';
  }

  /**
   * Selects blockable routes to clamp during an eruption surge.
   * @param {object} state
   */
  function triggerRouteBlockages(state) {
    const cfg = state.levelConfig;
    const blockables = state.routes.filter((r) => r.blockable);
    if (blockables.length === 0 || cfg.maxBlockedRoutes <= 0) return;

    blockables.forEach((r) => {
      r.blocked = false;
    });

    const count = Math.min(cfg.maxBlockedRoutes, blockables.length);
    const offset = state.eruptionCount % blockables.length;

    for (let i = 0; i < count; i++) {
      const idx = (offset + i * 2) % blockables.length;
      blockables[idx].blocked = true;
    }

    state.events.push({ type: 'eruption_start', blockedCount: count });
  }

  /**
   * Clears temporary eruption route blockages.
   * @param {object} state
   */
  function clearRouteBlockages(state) {
    state.routes.forEach((r) => {
      r.blocked = false;
    });
    state.events.push({ type: 'eruption_end' });
  }

  /**
   * Advances the eruption cycle state machine.
   * @param {object} state
   * @param {number} dt
   */
  function updateEruptionCycle(state, dt) {
    const cfg = state.levelConfig;
    if (!cfg.eruptionEnabled) {
      state.eruptionPhase = 'CALM';
      state.eruptionTimer = 0;
      return;
    }

    state.eruptionTimer -= dt;
    if (state.eruptionTimer > 0) return;

    if (state.eruptionPhase === 'CALM') {
      state.eruptionPhase = 'BUILDING';
      state.eruptionTimer = cfg.eruptionBuildSec;
      state.statusMessage = 'WARNING: Geothermal pressure building!';
      state.events.push({ type: 'eruption_warning' });
    } else if (state.eruptionPhase === 'BUILDING') {
      state.eruptionPhase = 'ERUPTING';
      state.eruptionTimer = cfg.eruptionActiveSec;
      state.eruptionCount += 1;
      triggerRouteBlockages(state);
      state.statusMessage = 'ERUPTION SURGE! Vent pressure & reroute blocked lines!';
    } else if (state.eruptionPhase === 'ERUPTING') {
      state.eruptionPhase = 'SUBSIDING';
      state.eruptionTimer = cfg.eruptionSubsideSec;
      clearRouteBlockages(state);
      state.statusMessage = 'Eruption subsiding — pipes clearing.';
    } else {
      state.eruptionPhase = 'CALM';
      state.eruptionTimer = cfg.eruptionCalmSec;
    }
  }

  /**
   * Updates geyser source pressures based on oscillation and eruption phase.
   * @param {object} state
   */
  function updateGeysers(state) {
    const cfg = state.levelConfig;
    let eruptionFactor = 0;
    if (state.eruptionPhase === 'BUILDING') {
      const progress = 1 - clamp(state.eruptionTimer / Math.max(0.1, cfg.eruptionBuildSec), 0, 1);
      eruptionFactor = 0.35 * progress;
    } else if (state.eruptionPhase === 'ERUPTING') {
      eruptionFactor = 1.0;
    } else if (state.eruptionPhase === 'SUBSIDING') {
      eruptionFactor = clamp(state.eruptionTimer / Math.max(0.1, cfg.eruptionSubsideSec), 0, 1) * 0.5;
    }

    state.geysers.forEach((g) => {
      const wave = Math.sin(state.elapsedTime * 0.85 + g.phaseOffset) * g.volatility;
      g.eruptingBoost = cfg.eruptionPressureBoost * eruptionFactor;
      g.currentPressure = clamp(g.basePressure + wave + g.eruptingBoost, 25, 130);
    });
  }

  /**
   * Computes instantaneous condensation quality (0-100) for given operating conditions.
   * @param {number} temp
   * @param {number} pressure
   * @param {object} cfg
   * @returns {number}
   */
  function computeInstantPurity(temp, pressure, cfg) {
    let quality = 100;
    if (temp < cfg.sweetTempMin) {
      quality -= (cfg.sweetTempMin - temp) * 2.1;
    } else if (temp > cfg.sweetTempMax) {
      quality -= (temp - cfg.sweetTempMax) * 2.3;
    }

    if (pressure < cfg.sweetPressureMin) {
      quality -= (cfg.sweetPressureMin - pressure) * 1.1;
    } else if (pressure > cfg.sweetPressureMax) {
      quality -= (pressure - cfg.sweetPressureMax) * 1.35;
    }

    return clamp(quality, 15, 100);
  }

  /**
   * Checks whether all win requirements for the level are satisfied.
   * @param {object} state
   * @returns {boolean}
   */
  function isLevelWinSatisfied(state) {
    const cfg = state.levelConfig;
    if (state.completedElixirs < cfg.requiredElixirs) return false;
    return state.machines.every((m) => m.completedElixirs >= cfg.minElixirsPerMachine);
  }

  /**
   * Advances simulation by dt seconds when gameState === 'PLAYING'.
   * @param {object} state
   * @param {number} dt
   */
  function stepPhysics(state, dt) {
    if (!state || state.gameState !== GAME_STATES.PLAYING) return;

    const safeDt = clamp(dt, 0, 0.1);
    const cfg = state.levelConfig;
    state.events = [];
    state.elapsedTime += safeDt;

    // Regenerate shared coolant
    state.coolantEnergy = clamp(
      state.coolantEnergy + cfg.coolantRegenPerSec * safeDt,
      0,
      state.coolantMax
    );

    updateAmbientTemperature(state);
    updateEruptionCycle(state, safeDt);
    updateGeysers(state);

    for (let i = 0; i < state.machines.length; i++) {
      const m = state.machines[i];

      if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - safeDt);

      // Update cooling & venting timers
      if (m.coolingTimer > 0) {
        m.coolingTimer = Math.max(0, m.coolingTimer - safeDt);
        m.coolingActive = m.coolingTimer > 0;
      } else {
        m.coolingActive = false;
      }

      if (m.ventingTimer > 0) {
        m.ventingTimer = Math.max(0, m.ventingTimer - safeDt);
        m.ventingActive = m.ventingTimer > 0;
      } else {
        m.ventingActive = false;
      }

      // Resolve active route and geyser source
      const route = state.routes.find((r) => r.id === m.activeRouteId) || state.routes.find((r) => r.machineId === m.id);
      const geyser = route ? state.geysers.find((g) => g.id === route.geyserId) : null;

      m.routeBlocked = Boolean(route && route.blocked);

      const flowRatio = m.steamFlow / 100;
      const sourcePressure = geyser && !m.routeBlocked ? geyser.currentPressure : 0;
      const baseHeat = geyser ? geyser.baseHeat : 1.0;

      // 1. Pressure simulation
      const targetPressure = m.routeBlocked
        ? 4
        : sourcePressure * (0.28 + 0.88 * flowRatio);
      const pressureResponse = m.routeBlocked ? 1.8 : 2.1;
      m.steamPressure += (targetPressure - m.steamPressure) * pressureResponse * safeDt;
      if (m.ventingActive) {
        m.steamPressure -= 38 * safeDt;
      }
      m.steamPressure = clamp(m.steamPressure, 0, 130);

      // 2. Temperature simulation (Newton cooling + steam heating + active controls)
      const activeSteamInput = m.routeBlocked
        ? 0
        : flowRatio * (0.45 + 0.55 * (m.steamPressure / 70));
      const heatGainPerSec = activeSteamInput * baseHeat * 18.8;
      const ambientCoolingPerSec = (m.temperature - state.ambientTemperature) * 0.16;

      let tempDelta = (heatGainPerSec - ambientCoolingPerSec) * safeDt;
      if (m.ventingActive) {
        tempDelta -= 9.5 * safeDt;
      }
      if (m.coolingActive) {
        tempDelta -= 24.0 * safeDt;
      }
      m.temperature = clamp(m.temperature + tempDelta, Math.max(10, state.ambientTemperature - 5), 145);

      // 3. Overheating detection & failure countdown
      if (m.temperature >= cfg.overheatTemp) {
        const wasOverheating = m.overheating;
        m.overheating = true;
        m.overheatTimer += safeDt;
        if (!wasOverheating) {
          state.events.push({ type: 'overheat_warning', machineId: m.id });
        }
        if (m.overheatTimer >= cfg.overheatGraceSec) {
          state.gameState = GAME_STATES.GAME_OVER;
          state.gameOverReason = `${m.name} exceeded ${cfg.overheatTemp} C and shattered!`;
          state.statusMessage = state.gameOverReason;
          state.events.push({ type: 'flask_shatter', machineId: m.id, x: m.x + m.width * 0.5, y: m.y + m.height * 0.5 });
          syncSelectedTelemetry(state);
          return;
        }
      } else {
        m.overheating = false;
        m.overheatTimer = Math.max(0, m.overheatTimer - safeDt * 1.4);
      }

      // 4. Condensation & Purity calculation
      const canCondense =
        !m.routeBlocked &&
        m.steamFlow >= 12 &&
        m.steamPressure >= 16 &&
        m.temperature >= 42;

      if (canCondense) {
        // Peak condensation speed in sweet temperature band, slower if too cold or boiling
        const tempMid = (cfg.sweetTempMin + cfg.sweetTempMax) * 0.5;
        const tempHalfSpan = (cfg.sweetTempMax - cfg.sweetTempMin) * 0.5 + 14;
        const tempEfficiency = clamp(1 - Math.abs(m.temperature - tempMid) / (tempHalfSpan * 1.45), 0.25, 1.05);
        const pressureEfficiency = clamp(m.steamPressure / 62, 0.35, 1.18);
        const ventPenalty = m.ventingActive ? 0.35 : 1.0;

        const dCondensation = cfg.condensationRate * tempEfficiency * pressureEfficiency * ventPenalty * safeDt;
        const instantPurity = computeInstantPurity(m.temperature, m.steamPressure, cfg);

        m.purityAccumulator += instantPurity * dCondensation;
        m.condensationSampled += dCondensation;
        m.condensation = clamp(m.condensation + dCondensation, 0, 100);

        if (m.condensationSampled > 0) {
          m.purity = clamp(m.purityAccumulator / m.condensationSampled, 15, 100);
        }

        // Complete elixir check
        if (m.condensation >= 100) {
          if (m.purity >= cfg.minPurity) {
            m.completedElixirs += 1;
            state.completedElixirs += 1;
            const bonus = Math.round(150 + m.purity * 3);
            state.score += bonus;
            state.levelScoreEarned += bonus;
            m.lastBatchStatus = 'PURE';
            m.flashTimer = 1.2;
            state.statusMessage = `${m.name} isolated a PURE ELIXIR (${Math.round(m.purity)}%)!`;
            state.events.push({
              type: 'elixir_pure',
              machineId: m.id,
              purity: m.purity,
              bonus,
              x: m.x + m.width * 0.72,
              y: m.y + m.height * 0.72,
            });
          } else {
            m.impureCount += 1;
            state.score = Math.max(0, state.score - 25);
            m.lastBatchStatus = 'IMPURE';
            m.flashTimer = 1.0;
            state.statusMessage = `${m.name} condensed IMPURE DROSS (${Math.round(m.purity)}% < ${cfg.minPurity}%). Keep Temp/PSI in sweet spot!`;
            state.events.push({
              type: 'elixir_impure',
              machineId: m.id,
              purity: m.purity,
              x: m.x + m.width * 0.72,
              y: m.y + m.height * 0.72,
            });
          }

          // Reset batch
          m.condensation = 0;
          m.purity = 92;
          m.purityAccumulator = 0;
          m.condensationSampled = 0;
        }
      }
    }

    syncSelectedTelemetry(state);

    // 5. Win Condition check
    if (isLevelWinSatisfied(state)) {
      const levelClearBonus = 250 * state.currentLevel;
      state.score += levelClearBonus;
      state.levelScoreEarned += levelClearBonus;
      state.unlockedLevel = Math.min(Levels.TOTAL_LEVELS, Math.max(state.unlockedLevel, state.currentLevel + 1));

      if (state.currentLevel >= Levels.TOTAL_LEVELS) {
        state.gameState = GAME_STATES.VICTORY;
        state.statusMessage = 'All 5 Geothermal Alembic Basins Mastered!';
        state.events.push({ type: 'game_victory' });
      } else {
        state.gameState = GAME_STATES.LEVEL_COMPLETE;
        state.statusMessage = `Level ${state.currentLevel} Complete!`;
        state.events.push({ type: 'level_complete', nextLevel: state.currentLevel + 1 });
      }
    }
  }

  const Physics = {
    GAME_STATES,
    createLevelState,
    selectMachine,
    syncSelectedTelemetry,
    adjustSteamFlow,
    activateVent,
    activateCooling,
    switchMachineRoute,
    computeInstantPurity,
    isLevelWinSatisfied,
    stepPhysics,
  };

  ns.Physics = Physics;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Physics;
  }
})(typeof window !== 'undefined' ? window : globalThis);
