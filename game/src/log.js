// The Captain's Log: every discovery the survey records, in the order it happened.
// The log is state, not decoration: the HUD shows its latest lines, and the end screen
// retells the mission from it.

/** How many entries the HUD keeps visible at once. */
export const LOG_VISIBLE = 4;

/** Add one entry. `time` is mission seconds elapsed; the log stamps it as T+mm:ss. */
export function logEntry(state, text) {
  const total = Math.floor(state.time);
  const stamp = `T+${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  state.log.push({ stamp, text });
}

/** The entries the HUD draws, oldest first. */
export function visibleLog(state) {
  return state.log.slice(-LOG_VISIBLE);
}
