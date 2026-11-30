import saved from "@/data/nba-snapshot.json";

const api = "https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/teams";
const teams = [
  { id: "24", name: "San Antonio Spurs", short: "Spurs", opponentId: "9" },
  { id: "9", name: "Golden State Warriors", short: "Warriors", opponentId: "24" }
] as const;

type Team = (typeof teams)[number];
type Stage = 1 | 2 | 3 | 5;
type StatsStage = 2 | 3;

type Game = {
  date: string;
  opponent: string;
  scored: number;
  allowed: number;
  url: string;
  phase?: string;
};

type TeamStats = (typeof saved.teams)[number] & {
  season: string;
  statsPhase: string;
  lastGame: Game;
};

type Matchup = typeof saved.headToHead;

export type NbaBoard = {
  teams: TeamStats[];
  headToHead: Matchup;
  checkedAt?: string;
  partial?: boolean;
};

export const savedBoard: NbaBoard = {
  teams: saved.teams.map((team) => ({ ...team, season: saved.season, statsPhase: "Regular season" })),
  headToHead: saved.headToHead
};
export const savedDate = saved.asOf;

type Season = { year: number; type: number; displayName: string };
type Competitor = { team: { id: string; displayName: string }; score?: { value?: number } };
type Schedule = {
  requestedSeason?: Season;
  events: Array<{
    id: string;
    date: string;
    competitions: Array<{
      status: { type: { completed: boolean } };
      competitors: Competitor[];
      type?: { slug?: string };
      notes?: Array<{ headline?: string }>;
    }>;
  }>;
};
type Statistics = {
  requestedSeason?: Season;
  results?: { stats?: { categories?: Array<{ stats: Array<{ name: string; value: number }> }> } };
};

type Final = Game & { opponentId: string; stage: Stage; cupFinal: boolean };

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-cache" });
  if (!response.ok) throw new Error(`ESPN returned HTTP ${response.status}`);
  return response.json();
}

async function loadSchedule(team: Team, year: number, stage: Stage, signal: AbortSignal): Promise<Final[]> {
  const data = await fetchJson<Schedule>(`${api}/${team.id}/schedule?season=${year}&seasontype=${stage}`, signal);
  if (!Array.isArray(data.events)) throw new Error("ESPN schedule is missing");
  if (data.events.length && (data.requestedSeason?.year !== year || data.requestedSeason?.type !== stage)) {
    throw new Error("ESPN schedule season does not match");
  }

  return data.events.flatMap((event) => {
    const game = event.competitions?.[0];
    if (!game?.status?.type.completed) return [];

    const ours = game.competitors.find(({ team: competitor }) => competitor.id === team.id);
    const opponent = game.competitors.find(({ team: competitor }) => competitor.id !== team.id);
    const scored = ours?.score?.value;
    const allowed = opponent?.score?.value;
    if (!opponent?.team.displayName || !/^\d+$/.test(event.id) || !Number.isFinite(Date.parse(event.date)) ||
        typeof scored !== "number" || !Number.isInteger(scored) || scored < 0 ||
        typeof allowed !== "number" || !Number.isInteger(allowed) || allowed < 0 ||
        scored === allowed) {
      return [];
    }

    const cupFinal = stage === 2 && (
      game.type?.slug === "commissioners-cup" ||
      game.notes?.some(({ headline }) => /NBA Cup Championship/i.test(headline ?? "")) === true
    );
    const phase = cupFinal ? "NBA Cup final" : ({ 1: "Preseason", 2: undefined, 3: "Playoffs", 5: "Play-in" } as const)[stage];

    return [{
      date: event.date,
      opponent: opponent.team.displayName,
      opponentId: opponent.team.id,
      scored,
      allowed,
      url: `https://www.espn.com/nba/boxscore/_/gameId/${event.id}`,
      stage,
      cupFinal,
      phase
    }];
  });
}

async function getGames(team: Team, year: number, stages: Stage[], signal: AbortSignal) {
  const schedules = await Promise.all(stages.map((stage) => loadSchedule(team, year, stage, signal)));
  return schedules.flat().sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

function makeMatchup(team: Team, games: Final[]): Matchup | undefined {
  const game = games.find(({ opponentId, stage }) => opponentId === team.opponentId && stage !== 1);
  if (!game) return;
  const { scored, allowed, date, url } = game;
  const [spurs, warriors] = team.id === "24" ? [scored, allowed] : [allowed, scored];
  return { date, url, result: `Spurs ${spurs}–${warriors} Warriors` };
}

async function loadTeam(team: Team, year: number, stages: Stage[], signal: AbortSignal) {
  const games = await getGames(team, year, stages, signal);
  let statsYear = year;
  let statsStage: StatsStage = games[0]?.stage === 3 ? 3 : 2;
  let statsGames = games.filter(({ stage, cupFinal }) => stage === statsStage && !cupFinal);
  let lastGame = games[0];
  let headToHead = makeMatchup(team, games);

  if (statsGames.length === 0) {
    const previous = await getGames(team, year - 1, [2, 3, 5], signal);
    statsYear = year - 1;
    statsStage = previous[0]?.stage === 3 ? 3 : 2;
    statsGames = previous.filter(({ stage, cupFinal }) => stage === statsStage && !cupFinal);
    lastGame = lastGame ?? previous[0];
    headToHead = headToHead ?? makeMatchup(team, previous);
  }

  if (!lastGame || statsGames.length === 0) throw new Error("ESPN has no final games");

  const data = await fetchJson<Statistics>(
    `${api}/${team.id}/statistics?season=${statsYear}&seasontype=${statsStage}`, signal
  );
  const categories = data.results?.stats?.categories ?? [];
  const values = new Map(categories.flatMap(({ stats }) => stats.map(({ name, value }) => [name, value] as const)));

  if (data.requestedSeason?.year !== statsYear || data.requestedSeason?.type !== statsStage ||
      values.get("gamesPlayed") !== statsGames.length) {
    throw new Error("ESPN season averages have not caught up to the final scores");
  }

  const points = values.get("avgPoints");
  const rebounds = values.get("avgRebounds");
  const assists = values.get("avgAssists");
  const fieldGoals = values.get("fieldGoalPct");
  if ([points, rebounds, assists, fieldGoals].some((value) => !Number.isFinite(value)) ||
      points === undefined || rebounds === undefined || assists === undefined || fieldGoals === undefined) {
    throw new Error("ESPN is missing team averages");
  }

  const wins = statsGames.filter(({ scored, allowed }) => scored > allowed).length;
  const update: TeamStats = {
    name: team.name,
    season: data.requestedSeason.displayName.replace("-", "–"),
    statsPhase: statsStage === 3 ? "Playoffs" : "Regular season",
    record: `${wins}–${statsGames.length - wins}`,
    lastGame,
    pointsPerGame: points,
    reboundsPerGame: rebounds,
    assistsPerGame: assists,
    fieldGoalPct: fieldGoals,
    statsUrl: `https://www.espn.com/nba/team/stats/_/name/${team.id === "24" ? "sa" : "gs"}/season/${statsYear}/seasontype/${statsStage}`
  };

  return { update, headToHead };
}

function timestamp(date: string) {
  // Static fallback dates without a clock are written in Hong Kong time.
  return Date.parse(date.length === 10 ? `${date}T00:00:00+08:00` : date);
}

export async function refreshNbaBoard(previous: NbaBoard, signal: AbortSignal, now = new Date()): Promise<NbaBoard> {
  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear() + (month >= 9 ? 1 : 0);
  const stages: Stage[] = month >= 9 && month <= 10 ? [1, 2] : month >= 4 && month <= 8 ? [2, 3, 5] : [2];
  const results = await Promise.allSettled(teams.map((team) => loadTeam(team, year, stages, signal)));

  let checked = 0;
  let headToHead = previous.headToHead;
  const updated = results.map((result, index) => {
    const old = previous.teams[index];
    if (result.status === "rejected" || timestamp(result.value.update.lastGame.date) < timestamp(old.lastGame.date)) {
      return old;
    }
    const matchup = result.value.headToHead;
    if (matchup && timestamp(matchup.date) >= timestamp(headToHead.date)) headToHead = matchup;
    checked++;
    return result.value.update;
  });
  if (checked === 0) throw new Error("ESPN has no new verified data");

  if (!previous.checkedAt && timestamp(headToHead.date) < Date.UTC(year - 1, 8, 1)) {
    // At the start of a season, the latest meeting may be in last year's schedule.
    try {
      const priorSeason = await getGames(teams[0], year - 1, [2, 3, 5], signal);
      const matchup = makeMatchup(teams[0], priorSeason);
      if (matchup && timestamp(matchup.date) > timestamp(headToHead.date)) headToHead = matchup;
    } catch {
      // An unavailable historical result should not block the two current team updates.
    }
  }

  return {
    teams: updated,
    headToHead,
    checkedAt: new Date().toISOString(),
    partial: checked !== teams.length
  };
}
