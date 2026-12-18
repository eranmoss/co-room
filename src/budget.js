// What one room may spend on model calls. The cap is enforced here, on the server: every paid call the
// room starts first takes a hold, the hold becomes that call's own --max-budget-usd, and the holds plus
// what is already spent never add up to more than the cap. A call can pass its limit by its last turn,
// which the CLI only prices once it is done, so the cap can be overshot by cents, not by a build.
const FLOOR = 0.05;                    // less than this is not worth starting a call for
const number = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : fallback);

export class Budget {
  constructor({ db, capUsd = number(process.env.COROOM_ROOM_BUDGET_USD, 5) }) { this.db = db; this.defaultCap = capUsd; this.holds = new Set(); }

  cap() { return this.db.getMeta('spend_cap') ?? this.defaultCap; }
  spent() { return this.db.spent(); }
  left() { let held = 0; for (const h of this.holds) held += h.usd; return this.cap() - this.spent() - held; }
  state() { const usd = this.spent(), capUsd = this.cap(); return { usd: Math.round(usd * 1000) / 1000, capUsd, reached: capUsd - usd < FLOOR }; }
  raise(byUsd) { const by = number(byUsd, 0); if (!(by > 0 && by <= 100)) throw new Error('raise the limit by an amount between 0 and 100 dollars'); this.db.setMeta('spend_cap', Math.round((this.cap() + by) * 100) / 100); return this.state(); }

  // share: how much of what is left one call may take, so a build never leaves the conversation with nothing.
  hold({ maxUsd, share }) {
    const left = this.left();
    const usd = Math.min(maxUsd, Math.max(left * share, FLOOR));
    if (left < FLOOR) {
      const s = this.state();
      throw new Error(s.reached ? `the room's spend limit is reached ($${s.usd.toFixed(2)} of $${s.capUsd.toFixed(2)}); the host can raise it` : `the rest of the room's spend limit ($${s.capUsd.toFixed(2)}) is held by work that is running; try again when it finishes`);
    }
    const h = { usd, release: () => this.holds.delete(h) };
    this.holds.add(h);
    return h;
  }

  build() { return this.hold({ maxUsd: number(process.env.COROOM_EXEC_BUDGET_USD, 5), share: 0.75 }); }

  // The same driver, with a hold around every call.
  guard(driver) {
    return {
      ...driver,
      run: async (req) => {
        let h;
        try { h = this.hold({ maxUsd: number(process.env.COROOM_PASS_BUDGET_USD, 1), share: 0.5 }); } catch (e) { return { ok: false, error: e.message, capped: true, costUsd: 0, durationMs: 0 }; }
        try {
          const r = await driver.run({ ...req, budgetUsd: h.usd });
          return r.costUsd == null && !r.notStarted ? { ...r, costUsd: estimateUsd(r.durationMs, h.usd) } : r;
        } finally { h.release(); }
      },
    };
  }
}

// A call that was killed, or a CLI that reports no price, still cost something. Builds measured about
// $0.30 a minute; this counts a little more, so the cap errs on the safe side.
export function estimateUsd(ms, maxUsd = Infinity) { return Math.min(maxUsd, Math.max(0.01, ((ms ?? 0) / 60000) * 0.4)); }
