import React, { useEffect, useState } from "react";

// Ghosts League - Single-file React component
// TailwindCSS utility classes assumed available in host app.
// Features:
// - Shows Round-Robin schedule (from user's 6 teams)
// - Editable date/time and scores for each match
// - Auto-updating standings (Wins, Losses, Points For/Against, Point Diff)
// - Persist state to localStorage
// - Export CSV & printable view
// - Dark black & white Ghosts theme

const TEAMS = [
  "CHOIPAX",
  "NIPPON PAINTS",
  "NORTHSIDE",
  "FRIENDS4FOREVER",
  "ALEC FARM",
  "VAMOS",
];

// The rounds provided earlier (randomized round-robin). Each match has id, teamA, teamB.
const DEFAULT_ROUNDS = [
  {
    id: 1,
    name: "Round 1",
    matches: [
      { id: "r1m1", teamA: "CHOIPAX", teamB: "ALEC FARM" },
      { id: "r1m2", teamA: "NIPPON PAINTS", teamB: "VAMOS" },
      { id: "r1m3", teamA: "NORTHSIDE", teamB: "FRIENDS4FOREVER" },
    ],
  },
  {
    id: 2,
    name: "Round 2",
    matches: [
      { id: "r2m1", teamA: "CHOIPAX", teamB: "NIPPON PAINTS" },
      { id: "r2m2", teamA: "ALEC FARM", teamB: "FRIENDS4FOREVER" },
      { id: "r2m3", teamA: "VAMOS", teamB: "NORTHSIDE" },
    ],
  },
  {
    id: 3,
    name: "Round 3",
    matches: [
      { id: "r3m1", teamA: "CHOIPAX", teamB: "FRIENDS4FOREVER" },
      { id: "r3m2", teamA: "NIPPON PAINTS", teamB: "NORTHSIDE" },
      { id: "r3m3", teamA: "VAMOS", teamB: "ALEC FARM" },
    ],
  },
  {
    id: 4,
    name: "Round 4",
    matches: [
      { id: "r4m1", teamA: "CHOIPAX", teamB: "VAMOS" },
      { id: "r4m2", teamA: "ALEC FARM", teamB: "NIPPON PAINTS" },
      { id: "r4m3", teamA: "NORTHSIDE", teamB: "FRIENDS4FOREVER" },
    ],
  },
  {
    id: 5,
    name: "Round 5",
    matches: [
      { id: "r5m1", teamA: "CHOIPAX", teamB: "NORTHSIDE" },
      { id: "r5m2", teamA: "NIPPON PAINTS", teamB: "FRIENDS4FOREVER" },
      { id: "r5m3", teamA: "VAMOS", teamB: "ALEC FARM" },
    ],
  },
];

const STORAGE_KEY = "ghosts_league_v1";

function loadInitial() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // build default matches with date/time placeholders (next 5 days)
      const base = new Date();
      const rounds = DEFAULT_ROUNDS.map((r, idx) => {
        const day = new Date(base);
        day.setDate(base.getDate() + idx); // successive days
        const matches = r.matches.map((m, midx) => ({
          ...m,
          date: day.toISOString().slice(0, 10), // yyyy-mm-dd
          time: `18:${String(30 * midx).padStart(2, "0")}`,
          scoreA: null,
          scoreB: null,
          venue: "Main Court",
        }));
        return { ...r, matches };
      });
      return { rounds, teams: TEAMS };
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error(e);
    localStorage.removeItem(STORAGE_KEY);
    return loadInitial();
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function computeStandings(rounds, teams) {
  const table = teams.map((t) => ({ team: t, played: 0, wins: 0, losses: 0, ties: 0, pf: 0, pa: 0, pd: 0, points: 0 }));
  const map = Object.fromEntries(table.map((r) => [r.team, r]));

  rounds.forEach((r) => {
    r.matches.forEach((m) => {
      const a = map[m.teamA];
      const b = map[m.teamB];
      if (!a || !b) return;
      if (m.scoreA === null || m.scoreB === null) return;
      a.played += 1;
      b.played += 1;
      a.pf += Number(m.scoreA);
      a.pa += Number(m.scoreB);
      b.pf += Number(m.scoreB);
      b.pa += Number(m.scoreA);
      a.pd = a.pf - a.pa;
      b.pd = b.pf - b.pa;
      if (m.scoreA > m.scoreB) {
        a.wins += 1;
        b.losses += 1;
        a.points += 2; // 2 points for win
        b.points += 0;
      } else if (m.scoreA < m.scoreB) {
        b.wins += 1;
        a.losses += 1;
        b.points += 2;
      } else {
        a.ties += 1;
        b.ties += 1;
        a.points += 1;
        b.points += 1;
      }
    });
  });

  // sort by points, then pd, then pf
  return table.sort((x, y) => (y.points - x.points) || (y.pd - x.pd) || (y.pf - x.pf) || x.team.localeCompare(y.team));
}

export default function GhostsLeagueApp() {
  const [state, setState] = useState(() => loadInitial());
  const [activeRound, setActiveRound] = useState(0);
  const [filterUnplayed, setFilterUnplayed] = useState(false);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const standings = computeStandings(state.rounds, state.teams);

  function updateMatch(roundIdx, matchIdx, updates) {
    const copy = JSON.parse(JSON.stringify(state));
    copy.rounds[roundIdx].matches[matchIdx] = { ...copy.rounds[roundIdx].matches[matchIdx], ...updates };
    setState(copy);
  }

  function setScore(roundIdx, matchIdx, scoreA, scoreB) {
    updateMatch(roundIdx, matchIdx, { scoreA: scoreA === "" ? null : Number(scoreA), scoreB: scoreB === "" ? null : Number(scoreB) });
  }

  function resetAll() {
    if (!confirm("Reset all scores & schedule to default? This cannot be undone.")) return;
    const raw = { rounds: DEFAULT_ROUNDS.map((r) => ({ ...r, matches: r.matches.map((m) => ({ ...m, date: null, time: null, scoreA: null, scoreB: null, venue: "Main Court" })) })), teams: TEAMS };
    setState(raw);
  }

  function exportCSV() {
    const rows = [
      ["Round", "MatchID", "Date", "Time", "Venue", "Team A", "Score A", "Team B", "Score B"],
    ];
    state.rounds.forEach((r) => {
      r.matches.forEach((m) => {
        rows.push([r.name, m.id, m.date || "", m.time || "", m.venue || "", m.teamA, m.scoreA === null ? "" : m.scoreA, m.teamB, m.scoreB === null ? "" : m.scoreB]);
      });
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ghosts_league_schedule.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function printable() {
    window.print();
  }

  return (
    <div className="min-h-screen bg-black text-white p-6 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Ghosts League — Admin</h1>
            <p className="text-sm text-gray-300 mt-1">Dark • Black & White theme — manage schedule, enter scores, and view standings.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={exportCSV} className="px-3 py-2 bg-white text-black rounded shadow">Export CSV</button>
            <button onClick={printable} className="px-3 py-2 border border-white rounded">Print</button>
            <button onClick={resetAll} className="px-3 py-2 bg-red-700 rounded">Reset</button>
          </div>
        </header>

        <main className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left: Rounds / Matches */}
          <section className="md:col-span-2 bg-[#0b0b0b] p-4 rounded-lg shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-semibold">Schedule</h2>
              <div className="flex items-center gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="accent-white" checked={filterUnplayed} onChange={(e) => setFilterUnplayed(e.target.checked)} />
                  Show only unplayed
                </label>
                <select value={activeRound} onChange={(e) => setActiveRound(Number(e.target.value))} className="bg-transparent border border-gray-700 px-2 py-1 rounded">
                  {state.rounds.map((r, i) => (
                    <option value={i} key={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {state.rounds.map((r, rIdx) => (
              <div key={r.id} className={`${rIdx === activeRound ? "block" : "hidden"}`}>
                <h3 className="text-lg font-medium mb-2">{r.name}</h3>
                <div className="space-y-3">
                  {r.matches.map((m, mIdx) => {
                    const unplayed = m.scoreA === null || m.scoreB === null;
                    if (filterUnplayed && !unplayed) return null;
                    return (
                      <div key={m.id} className="flex items-center justify-between bg-[#121212] p-3 rounded">
                        <div className="w-2/5">
                          <div className="font-semibold text-sm">{m.teamA} <span className="text-gray-400">vs</span> {m.teamB}</div>
                          <div className="text-xs text-gray-400 mt-1">{m.venue} • {m.date || "-"} {m.time || ""}</div>
                        </div>
                        <div className="flex gap-3 items-center">
                          <input type="date" value={m.date || ""} onChange={(e) => updateMatch(rIdx, mIdx, { date: e.target.value })} className="bg-transparent border border-gray-700 px-2 py-1 rounded text-white text-sm" />
                          <input type="time" value={m.time || ""} onChange={(e) => updateMatch(rIdx, mIdx, { time: e.target.value })} className="bg-transparent border border-gray-700 px-2 py-1 rounded text-white text-sm" />
                          <input type="text" value={m.venue || ""} onChange={(e) => updateMatch(rIdx, mIdx, { venue: e.target.value })} placeholder="Venue" className="bg-transparent border border-gray-700 px-2 py-1 rounded text-white text-sm w-28" />
                          <div className="flex items-center gap-2">
                            <input type="number" min="0" value={m.scoreA ?? ""} onChange={(e) => setScore(rIdx, mIdx, e.target.value, m.scoreB ?? "")} className="w-14 bg-transparent border border-gray-700 px-2 py-1 rounded text-white text-center" />
                            <span className="text-sm">-</span>
                            <input type="number" min="0" value={m.scoreB ?? ""} onChange={(e) => setScore(rIdx, mIdx, m.scoreA ?? "", e.target.value)} className="w-14 bg-transparent border border-gray-700 px-2 py-1 rounded text-white text-center" />
                          </div>
                          <div className="text-xs text-gray-400">Match ID: {m.id}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>

          {/* Right: Standings */}
          <aside className="bg-[#0b0b0b] p-4 rounded-lg shadow-lg">
            <h2 className="text-xl font-semibold mb-3">Standings</h2>
            <table className="w-full text-sm table-auto">
              <thead>
                <tr className="text-left text-gray-400 text-xs">
                  <th className="w-1/2">Team</th>
                  <th>Pts</th>
                  <th>W</th>
                  <th>L</th>
                  <th>PF</th>
                  <th>PA</th>
                  <th>PD</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s, idx) => (
                  <tr key={s.team} className={`border-t border-gray-800 ${idx % 2 === 0 ? "bg-[#070707]" : ""}`}>
                    <td className="py-2 font-medium">{s.team}</td>
                    <td>{s.points}</td>
                    <td>{s.wins}</td>
                    <td>{s.losses}</td>
                    <td>{s.pf}</td>
                    <td>{s.pa}</td>
                    <td>{s.pd}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 text-xs text-gray-400">
              <p>Scoring: Win = 2 pts, Tie = 1 pt, Loss = 0 pts.</p>
              <p className="mt-2">Tip: enter scores for matches to auto-update standings.</p>
            </div>
          </aside>
        </main>

        <footer className="mt-6 text-center text-xs text-gray-500">Ghosts League App • Local changes saved in your browser (localStorage).</footer>
      </div>
    </div>
  );
}
