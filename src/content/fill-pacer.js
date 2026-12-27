// Gives every field the same visible "filling" beat before its value is written.
// Without it, rule-based fields fill instantly while AI and planner fields wait, which looks uneven.
export const FILL_BEAT_MS = 700;

export function fillBeat(ms = FILL_BEAT_MS) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
