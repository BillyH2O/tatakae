/** @jest-environment node */
import { parseSnapshotBody, toEntry } from '../leaderboard';
import {
  listOpenReports,
  maskedPseudo,
  moderatePlayer,
  normalizeName,
  parseModerationAction,
  parseReportInput,
  pseudoProblem,
  recordReport,
  REPORT_HIDE_THRESHOLD,
  REPORTS_PER_DAY,
  reporterKey,
} from '../moderation';
import type { Queryable } from '../sync';

const PLAYER = '0f8e4a52-1b2c-4d3e-8f90-123456789abc';

function fakeDb(answer: (text: string, params: unknown[]) => Record<string, unknown>[] = () => []) {
  const calls: { text: string; params: unknown[] }[] = [];
  const db: Queryable = {
    query: async <R>(text: string, params: unknown[] = []) => {
      calls.push({ text, params });
      return { rows: answer(text, params) as R[] };
    },
  };
  return { db, calls };
}

describe('pseudo filter', () => {
  it.each(['FuckYou', 'f.u.c.k', 'xXfuuuckXx', 'Sh1thead', 'B1tch', 'connard du 93', 'Salopé', 'n1gga', 'Hitler88'])(
    'refuses %s',
    (name) => expect(pseudoProblem(name)).toBe('offensive'),
  );

  it.each(['ass', 'Big Dick', 'pd', 'le fdp', 'NTM'])('refuses the whole word %s', (name) =>
    expect(pseudoProblem(name)).toBe('offensive'),
  );

  it.each(['Admin', 'Tatakae Staff', 'official', 'moderator'])('refuses the impersonation %s', (name) =>
    expect(pseudoProblem(name)).toBe('reserved'),
  );

  it.each(['Ren', 'Matsushita', 'Scunthorpe', 'Assassin', 'Classic Kai', 'Cocktail', 'Gato Negro Team', 'Élodie', 'Dickens fan', 'Ren2001'])(
    'keeps ordinary names: %s',
    (name) => expect(pseudoProblem(name)).toBeNull(),
  );

  it('normalizes accents, case and leetspeak', () => {
    expect(normalizeName('  ÉLO-d1e_42 ')).toBe('elo die a2');
  });

  it('the snapshot parser refuses a filtered pseudo', () => {
    const body = {
      pseudo: 'FuckYou',
      totalXp: 0,
      stats: [{ period: 'all', key: 'all', focusSec: 0, activeDays: 0, spanDays: 1, screenAvgSec: null, screenDays: 0 }],
    };
    expect(parseSnapshotBody(body)).toEqual({ ok: false, error: 'pseudo_rejected' });
    expect(parseSnapshotBody({ ...body, pseudo: 'Ren' }).ok).toBe(true);
  });
});

describe('masking on the board', () => {
  const row = {
    user_id: 'u1',
    player_id: PLAYER,
    pseudo: 'Rude name',
    level: 3,
    total_xp: 200,
    avatar_version: 'v1',
    focus_sec: 3600,
    active_days: 1,
    period_days: 7,
    screen_avg_sec: null,
    screen_days: 0,
    power: 100,
    rank: 1,
    total: 1,
  };

  it('shows the name and photo of a player in good standing', () => {
    expect(toEntry(row)).toMatchObject({ pseudo: 'Rude name', avatarUrl: `/leaderboard/avatars/${PLAYER}?v=v1`, moderated: false });
  });

  it('replaces a hidden name and photo with neutral ones', () => {
    expect(toEntry({ ...row, name_hidden: true, photo_hidden: true })).toMatchObject({
      pseudo: maskedPseudo(PLAYER),
      avatarUrl: null,
      moderated: true,
    });
    expect(maskedPseudo(PLAYER)).toBe('Player 0F8E');
    expect(pseudoProblem(maskedPseudo(PLAYER))).toBeNull();
  });
});

describe('reports', () => {
  it('parses a report and trims the note', () => {
    expect(parseReportInput({ playerId: PLAYER.toUpperCase(), reason: 'photo', note: '  rude  ' })).toEqual({
      ok: true,
      value: { playerId: PLAYER, reason: 'photo', note: 'rude' },
    });
    expect(parseReportInput({ playerId: PLAYER, reason: 'spam' }).ok).toBe(false);
    expect(parseReportInput({ playerId: 'nope', reason: 'name' }).ok).toBe(false);
    expect(parseReportInput({ playerId: PLAYER, reason: 'other', note: 'x'.repeat(281) }).ok).toBe(false);
  });

  it('identifies an anonymous reporter by a hash, never the address', () => {
    const key = reporterKey(null, '203.0.113.9');
    expect(key).toMatch(/^ip:[0-9a-f]{40}$/);
    expect(key).not.toContain('203.0.113.9');
    expect(reporterKey('u2', '203.0.113.9')).toBe('user:u2');
  });

  const playerRow = { user_id: 'owner', pseudo: 'Rude name', name_hidden: false, photo_hidden: false };

  it('records the report and hides name and photo at the threshold', async () => {
    const { db, calls } = fakeDb((text) => {
      if (text.includes('FROM leaderboard_players')) return [playerRow];
      if (text.includes('reporter = $1')) return [{ count: 0 }];
      if (text.includes('resolved_at IS NULL')) return [{ count: REPORT_HIDE_THRESHOLD }];
      return [];
    });
    const outcome = await recordReport(db, 'user:u2', 'u2', { playerId: PLAYER, reason: 'name', note: null });
    expect(outcome).toEqual({ status: 'recorded', pseudo: 'Rude name', openReports: REPORT_HIDE_THRESHOLD, autoHidden: true });
    expect(calls.some((c) => c.text.startsWith('UPDATE leaderboard_players SET name_hidden = true, photo_hidden = true'))).toBe(true);
  });

  it('does not hide below the threshold', async () => {
    const { db, calls } = fakeDb((text) => {
      if (text.includes('FROM leaderboard_players')) return [playerRow];
      if (text.includes('reporter = $1')) return [{ count: 0 }];
      if (text.includes('resolved_at IS NULL')) return [{ count: 1 }];
      return [];
    });
    expect(await recordReport(db, 'user:u2', 'u2', { playerId: PLAYER, reason: 'name', note: null })).toMatchObject({
      autoHidden: false,
    });
    expect(calls.some((c) => c.text.startsWith('UPDATE leaderboard_players'))).toBe(false);
  });

  it('refuses a self report, an unknown player and a flood', async () => {
    const own = fakeDb((text) => (text.includes('FROM leaderboard_players') ? [playerRow] : [{ count: 0 }]));
    expect(await recordReport(own.db, 'user:owner', 'owner', { playerId: PLAYER, reason: 'name', note: null })).toEqual({
      status: 'self',
    });
    expect(await recordReport(fakeDb().db, 'user:u2', 'u2', { playerId: PLAYER, reason: 'name', note: null })).toEqual({
      status: 'not_found',
    });
    const flood = fakeDb((text) => (text.includes('FROM leaderboard_players') ? [playerRow] : [{ count: REPORTS_PER_DAY }]));
    expect(await recordReport(flood.db, 'user:u2', 'u2', { playerId: PLAYER, reason: 'name', note: null })).toEqual({
      status: 'too_many',
    });
  });
});

describe('admin review', () => {
  it('groups open reports per player and shows the stored photo', async () => {
    const base = { player_id: PLAYER, pseudo: 'Rude name', name_hidden: true, photo_hidden: true, banned_at: null };
    const { db } = fakeDb(() => [
      { ...base, avatar_jpeg: Buffer.from([0xff, 0xd8, 0xff]), reason: 'name', note: 'insult', created_ms: '2000' },
      { ...base, avatar_jpeg: Buffer.from([0xff, 0xd8, 0xff]), reason: 'photo', note: null, created_ms: 1000 },
    ]);
    const players = await listOpenReports(db);
    expect(players).toHaveLength(1);
    expect(players[0]).toMatchObject({ playerId: PLAYER, nameHidden: true, banned: false, avatarDataUri: 'data:image/jpeg;base64,/9j/' });
    expect(players[0]?.reports).toEqual([
      { reason: 'name', note: 'insult', createdAt: 2000 },
      { reason: 'photo', note: null, createdAt: 1000 },
    ]);
  });

  it('applies a decision from a fixed list and closes the open reports', async () => {
    expect(parseModerationAction({ action: 'ban' })).toEqual({ ok: true, value: 'ban' });
    expect(parseModerationAction({ action: 'drop table' }).ok).toBe(false);

    const { db, calls } = fakeDb((text) => (text.startsWith('UPDATE leaderboard_players') ? [{ player_id: PLAYER }] : []));
    expect(await moderatePlayer(db, PLAYER, 'hide_photo')).toBe(true);
    expect(calls[0]?.text).toContain('avatar_jpeg = NULL');
    expect(calls[1]?.params).toEqual([PLAYER, 'hide_photo']);

    expect(await moderatePlayer(fakeDb().db, PLAYER, 'ban')).toBe(false);
  });
});
