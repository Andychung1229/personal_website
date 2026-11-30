"use client";

import { useEffect, useState } from "react";
import { refreshNbaBoard, savedBoard, savedDate } from "./nba-feed";

const refreshInterval = 120_000;

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "Asia/Hong_Kong"
});
const checkTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Hong_Kong"
});

function GameDate({ date }: { date: string }) {
  return <time dateTime={date}>{dateFormatter.format(new Date(date))}</time>;
}

export function NbaScoreboard() {
  const [nba, setNba] = useState(savedBoard);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let current = savedBoard;
    let pending: AbortController | undefined;
    let disposed = false;

    async function refresh() {
      if (pending || document.hidden) return;

      const request = new AbortController();
      pending = request;
      const timeout = window.setTimeout(() => request.abort(), 12_000);
      try {
        current = await refreshNbaBoard(current, request.signal);
        if (!disposed) {
          setNba(current);
          setUnavailable(false);
        }
      } catch {
        if (!disposed) setUnavailable(true);
      } finally {
        window.clearTimeout(timeout);
        pending = undefined;
      }
    }

    void refresh();
    const interval = window.setInterval(refresh, refreshInterval);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      pending?.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return (
    <section id="nba" aria-labelledby="nba-title" className="mt-12 scroll-mt-24">
      <h2 id="nba-title" className="text-2xl font-semibold text-slate-950">NBA Scores &amp; Stats</h2>
      <p className="mt-2 text-sm text-slate-600">
        Automatically checks ESPN for final scores and team stats every 2 minutes.
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {nba.checkedAt ? (
          <>Last successful check <time dateTime={nba.checkedAt}>{checkTimeFormatter.format(new Date(nba.checkedAt))}</time> (HKT)</>
        ) : (
          <>Saved snapshot from <GameDate date={savedDate} /> (HKT)</>
        )}
        {(unavailable || nba.partial) && " · Showing last available data where an update is pending"}
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {nba.teams.map(({ name, season, statsPhase, record, lastGame, pointsPerGame, reboundsPerGame, assistsPerGame, fieldGoalPct, statsUrl }) => (
          <article key={name} className="soft-panel flex flex-col rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-lg font-semibold text-slate-950">{name}</h3>
              <p className="text-sm font-medium text-slate-600">Record <strong className="tabular-nums text-slate-900">{record}</strong></p>
            </div>

            <div className="my-5 rounded-xl bg-slate-100/90 p-4">
              <p className="text-sm font-medium text-slate-600">
                Final · <GameDate date={lastGame.date} />{lastGame.phase && ` · ${lastGame.phase}`}
              </p>
              <p className="mt-1.5 text-3xl font-semibold tabular-nums text-slate-950">
                <span className="mr-2 text-base font-semibold text-slate-600">
                  {lastGame.scored > lastGame.allowed ? "Win" : "Loss"}
                </span>
                {lastGame.scored}–{lastGame.allowed}
              </p>
              <p className="mt-1 text-sm text-slate-700">vs. {lastGame.opponent}</p>
            </div>

            <p className="mb-2 text-sm font-medium text-slate-600">{season} {statsPhase.toLowerCase()}</p>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                ["Points / game", pointsPerGame.toFixed(1)],
                ["Rebounds / game", reboundsPerGame.toFixed(1)],
                ["Assists / game", assistsPerGame.toFixed(1)],
                ["Field goal %", `${fieldGoalPct.toFixed(1)}%`]
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd className="mt-0.5 text-xl font-semibold tabular-nums text-slate-950">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-teal-800">
              <a href={lastGame.url} className="underline underline-offset-4">Box score</a>
              <a href={statsUrl} className="underline underline-offset-4">Season stats</a>
            </div>
          </article>
        ))}
      </div>

      <p className="mt-4 text-sm text-slate-700">
        Last head-to-head · <GameDate date={nba.headToHead.date} /> ·{" "}
        <a href={nba.headToHead.url} className="font-medium text-teal-800 underline underline-offset-4">
          {nba.headToHead.result}
        </a>
      </p>
    </section>
  );
}
