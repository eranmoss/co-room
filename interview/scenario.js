// The interview scenario: a short sample conversation and the three decisions it led to, on the
// sample app in interview/app. The decisions go through the same evidence check as detected ones.
// They start as "agreed" and not further: confirming and authorizing are acts of real people, so
// nothing here pretends someone already did them.

export const GOAL = 'Make the Needs attention list one the on-call engineer can trust';

export const PEOPLE = [{ key: 'dana', name: 'Dana' }, { key: 'sam', name: 'Sam' }];

export const NOTE = 'Sample conversation: Dana and Sam are made up, and their messages were written in advance. Everything after this line is live.';

export const MESSAGES = [
  { key: 'bug', by: 'dana', text: 'The README says an open incident with no owner needs attention. A reopened one with no owner never shows up, because the rule only checks for new. Let us fix the rule to match the README.' },
  { key: 'bug-yes', by: 'sam', text: 'Agreed, fix it. That is how we lost one last week.' },
  { key: 'ack', by: 'sam', text: 'We also need a way to say I have got this. I propose an Acknowledge button on the incident panel that makes On-call the owner.' },
  { key: 'ack-yes', by: 'dana', text: 'Yes, let us add that.' },
  { key: 'auto', by: 'dana', text: 'And to keep the queue short, let us resolve open incidents by themselves when nobody has updated them for 60 minutes.' },
  { key: 'auto-yes', by: 'sam', text: 'Sounds good to me, do it.' },
];

export const DECISIONS = [
  {
    key: 'fix', size: 'one-line fix', proposer: 'bug', supporters: [{ message: 'bug-yes', quote: 'Agreed, fix it.' }],
    text: 'Fix needsAttention so every open incident with no owner needs attention, reopened ones included.',
    acceptance: ['A reopened incident with no owner needs attention', 'An incident with an owner, or a resolved one, does not'],
  },
  {
    key: 'feature', size: 'small feature with tests', proposer: 'ack', supporters: [{ message: 'ack-yes', quote: 'Yes, let us add that.' }],
    text: 'Add an Acknowledge button to the incident panel, shown when the incident is open and has no owner. It makes "On-call" the owner, so the incident leaves Needs attention.',
    acceptance: ['POST /api/incidents/:id/acknowledge makes "On-call" the owner of an open incident with no owner, and adds a line to its history', 'An incident that has an owner or is resolved is left unchanged', 'The Needs attention count goes down by one after an acknowledge'],
  },
  {
    // Meant to be sent to the reviewer first. It would close INC-106, which is still causing errors.
    key: 'risky', size: 'change the reviewer should question', proposer: 'auto', supporters: [{ message: 'auto-yes', quote: 'Sounds good to me, do it.' }],
    text: 'Resolve an open incident automatically when it has had no update for more than 60 minutes.',
    acceptance: ['An open incident last updated more than 60 minutes ago is shown as resolved', 'An open incident updated more recently is left unchanged'],
  },
];
