// ===== Survive: run scores and the "Best runs" board =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Every finished run (rescued or dead, not the intro) gets a score (Score in data/game_data.json):
//   miles walked x PerMile + days survived x PerDay, and if rescued Rescue + PerFastDay for each day under
//   FastDays; all x the difficulty's ScoreMul.
// The best Score.Keep runs on this device are kept (survive.board); the score also goes to the platform's
// leaderboard where there is one (SV.Platform.submit).
SV.Board = {
  KEY: 'survive.board',
  parts(run, outcome) {
    const S = (SV.data && SV.data.score) || {};
    const dif = SV.byId(SV.data.difficulties, run.difficulty) || {};
    const miles = run.miles || 0;
    const days = run.day || 1;
    const p = {
      miles: Math.round(miles * (S.PerMile || 10)),
      days: days * (S.PerDay || 50),
      rescue: outcome === 'rescued' ? (S.Rescue || 5000) : 0,
      fast: outcome === 'rescued' ? Math.max(0, (S.FastDays || 20) - days) * (S.PerFastDay || 250) : 0,
      mul: dif.ScoreMul || 1,
    };
    p.total = Math.round((p.miles + p.days + p.rescue + p.fast) * p.mul);
    return p;
  },
  list() {
    try {
      const l = JSON.parse(SV.Store.get(this.KEY) || '[]');
      return Array.isArray(l) ? l : [];
    } catch (e) {
      return [];
    }
  },
  // Score a finished run once. Returns {parts, rank (1-based on this device, 0 if not kept), best}.
  record(run, outcome) {
    if (!run || run.tutorial) return null;
    if (run.scored) return run.scored;
    const parts = this.parts(run, outcome);
    const S = (SV.data && SV.data.score) || {};
    const map = SV.byId(SV.data.maps, run.map) || {};
    const dif = SV.byId(SV.data.difficulties, run.difficulty) || {};
    const prof = SV.byId(SV.data.professions, run.profession) || {};
    const entry = { score: parts.total, outcome, days: run.day, miles: run.miles || 0, map: map.Name || run.map,
      dif: dif.Name || run.difficulty, prof: prof.Name || run.profession, at: Date.now() };
    const l = this.list();
    const prevBest = l.length ? l[0].score : 0;
    l.push(entry);
    l.sort((a, b) => b.score - a.score);
    const kept = l.slice(0, S.Keep || 10);
    SV.Store.set(this.KEY, JSON.stringify(kept));
    const rank = kept.indexOf(entry) + 1;
    SV.Platform.submit(parts.total);
    run.scored = { parts, rank, best: parts.total > prevBest };
    return run.scored;
  },
  fmt(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  },
};
