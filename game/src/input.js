// What the keys mean: the ship turns and thrusts, the scanner runs while the key is down, and the
// jump is a single press. Held keys are read every tick; presses are latched so a tap between two
// frames is never lost.
export const ACTION_SCAN = 1;
export const ACTION_JUMP = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;

const LEFT = new Set(['ArrowLeft', 'a', 'A']);
const RIGHT = new Set(['ArrowRight', 'd', 'D']);
const THRUST = new Set(['ArrowUp', 'w', 'W']);
const RETRO = new Set(['ArrowDown', 's', 'S']);

export function createInput(target) {
  const held = new Set();
  let latched = 0;

  function onKeyDown(event) {
    if (LEFT.has(event.key) || RIGHT.has(event.key) || THRUST.has(event.key) || RETRO.has(event.key)) {
      held.add(event.key);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.key === ' ' || event.key === 'e' || event.key === 'E') latched |= ACTION_SCAN;
    else if (event.key === 'j' || event.key === 'J') latched |= ACTION_JUMP;
    else if (event.key === 'Enter') latched |= ACTION_CONFIRM;
    else if (event.key === 'p' || event.key === 'P') latched |= ACTION_PAUSE;
    else return;
    event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.key);
  }

  function onBlur() {
    held.clear();
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function any(set) {
    for (const key of held) if (set.has(key)) return true;
    return false;
  }

  return {
    turn() {
      const value = (any(RIGHT) ? 1 : 0) - (any(LEFT) ? 1 : 0);
      return value;
    },
    thrusting() {
      return any(THRUST);
    },
    retro() {
      return any(RETRO);
    },
    scanning() {
      return any(new Set([' ', 'e', 'E'])) || (latched & ACTION_SCAN) !== 0;
    },
    takeActions() {
      const actions = latched;
      latched = 0;
      return actions;
    },
  };
}
