import { createSpring, createTransition, easeInOut } from '../../vendor/tui/index.js';

/** A book that is pulled up goes a little too far and settles. */
export const createRise = (value) => createSpring(value, { stiffness: 420, damping: 24 });

/** A book that stands up or sinks while someone types. */
export const createStand = (value) => createTransition(value, { duration: 160 });

/** A shelf that is pulled out, or put back. */
export const createPull = () => createTransition(0, { duration: 240, easing: easeInOut });

/** Send a spring or a transition to `target`, or put it there at once when nothing may move. */
export function moveTo(mover, target, canMove) {
  if (canMove) mover.to(target);
  else mover.set(target);
}

/**
 * Numbers that move on their own, each with a key. All start at `rest`, and one that is back there is
 * forgotten, so that nothing is left to draw or to count.
 */
export function createMovers(create, rest) {
  const movers = new Map();
  const get = (key) => {
    if (!movers.has(key)) movers.set(key, create(rest));
    return movers.get(key);
  };
  return {
    keys: () => [...movers.keys()],
    aim(key, target, canMove) {
      if (target !== rest || movers.has(key)) moveTo(get(key), target, canMove);
    },
    hold: (key, value) => get(key).set(value),
    /** Where it is in this frame. While it moves this asks for the next frame. */
    at(key, frame) {
      const mover = movers.get(key);
      if (!mover) return rest;
      const value = mover.update(frame);
      if (!mover.moving && value === rest) movers.delete(key);
      return value;
    },
  };
}

/** `amount` of the way from one number to another. */
export const between = (from, to, amount) => from + (to - from) * amount;
