// The attention rule. This is the only place that decides
// whether an incident shows up in "Needs attention".
// The count at the top of the dashboard and the queue both come from this function.
//
// An incident needs attention when it is open and nobody owns it.

export function needsAttention(incident) {
  const isNew = incident.status === 'new';
  const hasNoOwner = !incident.owner;
  return isNew && hasNoOwner;
}
