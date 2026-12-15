import Database from 'better-sqlite3';

// A room session as a corpus transcript (8.1: real transcripts are added as they arrive). The session
// database is opened read-only. What is left out: the facilitator's own messages (it is the thing under
// test, and the replay produces new ones), system notices, and anything excluded from AI context.
// Invited agents' messages stay, as agent messages.
export function exportSession(dbPath, { set = 'tuning' } = {}) {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  try {
    const session = db.prepare('SELECT goal FROM session WHERE id = 1').get();
    if (!session) throw new Error(`no session in ${dbPath}`);
    const people = new Map(db.prepare('SELECT id, name, kind FROM participants').all().map((p) => [p.id, p]));
    const rows = db.prepare("SELECT * FROM messages WHERE system = 0 AND excluded = 0 AND participant_id != 'facilitator' ORDER BY seq").all();
    const t0 = rows.length ? Date.parse(rows[0].created_at) : 0;
    const messages = rows.map((r, i) => {
      const ref = r.ref_json ? JSON.parse(r.ref_json) : null;
      return { id: i + 1, t: Math.round((Date.parse(r.created_at) - t0) / 100) / 10, sender: people.get(r.participant_id)?.name ?? r.participant_id, kind: r.kind, text: ref && ref.corrected ? ref.corrected : r.text };
    });
    const labels = {
      set, source: 'real', goal: session.goal || 'FILL IN: the goal of the session',
      labelled_by: 'FILL IN: who read the transcript and wrote these labels',
      decisions: [], not_decided: [],
      how_to_label: 'decisions: [{ key, text, type: RECORD|BUILD, messages: [ids about it], agreed_at: id that made it a decision, reversed_at: id or null }]. not_decided: [{ key, text, kind: musing|silence|agent-only|objection|withdrawn|conditional|parked|sarcasm|question|other, messages: [ids] }]. Delete this line when done.',
    };
    return { messages, labels };
  } finally {
    db.close();
  }
}
