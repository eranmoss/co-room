// In-memory incident store. Disposable: restart or reset and the seed is back.

import { SEED } from './seed.js';

const copy = (value) => structuredClone(value);

export function createStore(seed = SEED) {
  let incidents = copy(seed);
  const find = (id) => incidents.find((incident) => incident.id === id) ?? null;

  const touch = (incident, text) => {
    incident.updatedMinAgo = 0;
    incident.events.push({ minAgo: 0, text });
  };

  return {
    list() {
      return copy(incidents);
    },

    // new or reopened -> resolved. Returns the incident, or null if the id is unknown.
    resolve(id) {
      const incident = find(id);
      if (!incident) return null;
      if (incident.status !== 'resolved') {
        incident.status = 'resolved';
        touch(incident, 'Resolved from the dashboard.');
      }
      return copy(incident);
    },

    // resolved -> reopened. The owner is kept. Incidents that are not resolved stay as they are.
    reopen(id) {
      const incident = find(id);
      if (!incident) return null;
      if (incident.status === 'resolved') {
        incident.status = 'reopened';
        touch(incident, incident.owner ? `Reopened. ${incident.owner} still owns it.` : 'Reopened. Nobody owns it.');
      }
      return copy(incident);
    },

    reset() {
      incidents = copy(seed);
      return copy(incidents);
    },
  };
}
