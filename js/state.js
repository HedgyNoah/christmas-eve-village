import { WORLD_CONFIG } from './config.js';

export const PHASES = Object.freeze({
  LOCKED_DOOR: 'LOCKED_DOOR',
  DOOR_OPENING: 'DOOR_OPENING',
  EXPLORING: 'EXPLORING',
  DIALOGUE: 'DIALOGUE',
  GIFT_OPEN: 'GIFT_OPEN',
});

/**
 * Finite state machine store with explicit transition table.
 * Single source of truth for application phase, door taps, active overlays,
 * opened gifts, audio preference, and nearby interactable target.
 */
export function createStore() {
  let state = {
    phase: PHASES.LOCKED_DOOR,
    doorTaps: 0,
    maxDoorTaps: WORLD_CONFIG.maxDoorTaps,
    activeVillagerId: null,
    activeGiftId: null,
    openedGiftIds: new Set(),
    soundEnabled: true,
    nearbyTarget: null, // { type: 'villager' | 'gift', id: string, label: string } | null
  };

  const listeners = new Set();

  function notify(event) {
    for (const listener of listeners) {
      listener(state, event);
    }
  }

  function update(patch, event) {
    state = { ...state, ...patch };
    notify(event);
    return state;
  }

  const transitions = {
    TAP_DOOR() {
      if (state.phase !== PHASES.LOCKED_DOOR) return state;
      const nextTaps = Math.min(state.doorTaps + 1, state.maxDoorTaps);
      const isUnlocked = nextTaps >= state.maxDoorTaps;
      return update(
        {
          doorTaps: nextTaps,
          phase: isUnlocked ? PHASES.DOOR_OPENING : PHASES.LOCKED_DOOR,
        },
        { type: 'TAP_DOOR', tapIndex: nextTaps, unlocked: isUnlocked }
      );
    },

    FINISH_DOOR_OPEN() {
      if (state.phase !== PHASES.DOOR_OPENING) return state;
      return update(
        { phase: PHASES.EXPLORING },
        { type: 'FINISH_DOOR_OPEN' }
      );
    },

    TALK_VILLAGER(event) {
      if (
        state.phase !== PHASES.EXPLORING &&
        state.phase !== PHASES.DIALOGUE
      ) {
        return state;
      }
      if (!event.villagerId) return state;
      return update(
        {
          phase: PHASES.DIALOGUE,
          activeVillagerId: event.villagerId,
          activeGiftId: null,
        },
        event
      );
    },

    OPEN_GIFT(event) {
      if (
        state.phase !== PHASES.EXPLORING &&
        state.phase !== PHASES.GIFT_OPEN
      ) {
        return state;
      }
      if (!event.giftId) return state;
      const nextOpened = new Set(state.openedGiftIds);
      const isFirstOpen = !nextOpened.has(event.giftId);
      nextOpened.add(event.giftId);
      return update(
        {
          phase: PHASES.GIFT_OPEN,
          activeGiftId: event.giftId,
          activeVillagerId: null,
          openedGiftIds: nextOpened,
        },
        { ...event, isFirstOpen }
      );
    },

    CLOSE_OVERLAY() {
      if (
        state.phase !== PHASES.DIALOGUE &&
        state.phase !== PHASES.GIFT_OPEN
      ) {
        return state;
      }
      return update(
        {
          phase: PHASES.EXPLORING,
          activeVillagerId: null,
          activeGiftId: null,
        },
        { type: 'CLOSE_OVERLAY' }
      );
    },

    SET_NEARBY_TARGET(event) {
      const next = event.target ?? null;
      const prev = state.nearbyTarget;
      if (
        prev?.type === next?.type &&
        prev?.id === next?.id &&
        prev?.label === next?.label
      ) {
        return state;
      }
      return update({ nearbyTarget: next }, event);
    },

    TOGGLE_SOUND() {
      const nextSound = !state.soundEnabled;
      return update(
        { soundEnabled: nextSound },
        { type: 'TOGGLE_SOUND', soundEnabled: nextSound }
      );
    },
  };

  return {
    getState() {
      return state;
    },
    dispatch(event) {
      const handler = transitions[event.type];
      if (!handler) return state;
      return handler(event);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
