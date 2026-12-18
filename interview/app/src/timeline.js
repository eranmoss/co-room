// The error-rate timeline: percent of requests failing, one point every five minutes.
// It is demo history built from the seed, so it is the same on every start: a quiet
// baseline plus one bump for each incident spike. No randomness.

import { SEED, WINDOW_MIN } from './seed.js';

const STEP_MIN = 5;
const RISE_MIN = 10;
const FALL_MIN = 15;

// How much one spike adds at a moment. It ramps up, holds, then fades after it ends.
function bump([startMinAgo, durationMin, peak], minAgo) {
  const sinceStart = startMinAgo - minAgo;
  if (sinceStart < 0) return 0;
  if (sinceStart <= durationMin) return peak * Math.min(1, (sinceStart + STEP_MIN) / RISE_MIN);
  const sinceEnd = sinceStart - durationMin;
  return sinceEnd < FALL_MIN ? peak * (1 - sinceEnd / FALL_MIN) : 0;
}

export function errorRate(incidents = SEED) {
  const points = [];
  for (let minAgo = WINDOW_MIN; minAgo >= 0; minAgo -= STEP_MIN) {
    const baseline = 0.35 + 0.12 * Math.sin(minAgo / 17) + 0.08 * Math.sin(minAgo / 5);
    const spikes = incidents.flatMap((incident) => incident.spikes ?? []);
    const rate = baseline + spikes.reduce((total, spike) => total + bump(spike, minAgo), 0);
    points.push({ minAgo, rate: Math.round(rate * 100) / 100 });
  }
  return points;
}
