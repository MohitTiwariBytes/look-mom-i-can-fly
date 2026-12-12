// Shared cloud position, so one <Clouds> can pick up exactly where another
// left off (e.g. across the redirect from the intro to /chapter1).
//
// This lives in a plain module, which stays in memory during client-side
// navigation (router.push / <Link>). A full page reload clears it, and the
// clouds then just start fresh.

let saved = null;

// drift:    how far the clouds have moved, [x, y]
// velocity: how fast they are moving right now, [x, y] per second
export function saveCloudHandoff(drift, velocity) {
  saved = {
    drift: [drift[0], drift[1]],
    velocity: [velocity[0], velocity[1]],
    time: performance.now(),
  };
}

// Where the clouds would be *now* if they had never stopped moving, or null
// if nothing has been saved. The time spent loading the new page is added
// on, so the pattern keeps going instead of jumping back.
export function readCloudHandoff() {
  if (!saved) return null;
  const elapsed = (performance.now() - saved.time) / 1000;
  return [
    saved.drift[0] + saved.velocity[0] * elapsed,
    saved.drift[1] + saved.velocity[1] * elapsed,
  ];
}
