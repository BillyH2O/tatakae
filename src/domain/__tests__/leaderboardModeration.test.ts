import { parseLeaderboardEntry } from '../leaderboard';
import {
  cleanReportNote,
  hideBlocked,
  parseBlockedPlayers,
  parseReportedPlayers,
  REPORT_NOTE_MAX,
  withBlocked,
  withoutBlocked,
} from '../leaderboardModeration';

describe('block list', () => {
  it('keeps well-formed rows, newest first, one per player', () => {
    expect(
      parseBlockedPlayers([
        { playerId: 'a', pseudo: 'A', blockedAt: 1 },
        { playerId: 'b', pseudo: 'B', blockedAt: 3 },
        { playerId: 'a', pseudo: 'A again', blockedAt: 5 },
        { playerId: '', pseudo: 'x', blockedAt: 2 },
        { playerId: 'c', blockedAt: 2 },
        'junk',
      ]),
    ).toEqual([
      { playerId: 'b', pseudo: 'B', blockedAt: 3 },
      { playerId: 'a', pseudo: 'A', blockedAt: 1 },
    ]);
    expect(parseBlockedPlayers(null)).toEqual([]);
  });

  it('adds, refreshes and removes a block', () => {
    const one = withBlocked([], { playerId: 'a', pseudo: 'A', blockedAt: 1 });
    const two = withBlocked(one, { playerId: 'a', pseudo: 'A2', blockedAt: 2 });
    expect(two).toEqual([{ playerId: 'a', pseudo: 'A2', blockedAt: 2 }]);
    expect(withoutBlocked(two, 'a')).toEqual([]);
  });

  it('hides blocked players and keeps the server ranks', () => {
    const entries = [
      { playerId: 'a', rank: 1 },
      { playerId: 'b', rank: 2 },
      { playerId: 'c', rank: 3 },
    ];
    expect(hideBlocked(entries, [{ playerId: 'b', pseudo: 'B', blockedAt: 1 }])).toEqual([
      { playerId: 'a', rank: 1 },
      { playerId: 'c', rank: 3 },
    ]);
    expect(hideBlocked(entries, [])).toEqual(entries);
  });
});

describe('report note', () => {
  it('trims, drops an empty note and caps the length', () => {
    expect(cleanReportNote('   ')).toBeNull();
    expect(cleanReportNote('  rude  ')).toBe('rude');
    expect([...(cleanReportNote('x'.repeat(REPORT_NOTE_MAX + 20)) ?? '')]).toHaveLength(REPORT_NOTE_MAX);
  });
});

describe('admin review list', () => {
  it('reads players and their reports, dropping malformed rows', () => {
    const players = parseReportedPlayers({
      players: [
        {
          playerId: 'p1',
          pseudo: 'Rude',
          nameHidden: true,
          photoHidden: false,
          banned: false,
          avatarDataUri: 'data:image/jpeg;base64,/9j/',
          reports: [
            { reason: 'name', note: 'insult', createdAt: 2 },
            { reason: 'spam', note: null, createdAt: 1 },
          ],
        },
        { playerId: 'p2', pseudo: 'Other', avatarDataUri: 'https://evil.example/x.jpg', reports: 'nope' },
        { pseudo: 'no id' },
      ],
    });
    expect(players).toEqual([
      {
        playerId: 'p1',
        pseudo: 'Rude',
        nameHidden: true,
        photoHidden: false,
        banned: false,
        avatarDataUri: 'data:image/jpeg;base64,/9j/',
        reports: [{ reason: 'name', note: 'insult', createdAt: 2 }],
      },
      { playerId: 'p2', pseudo: 'Other', nameHidden: false, photoHidden: false, banned: false, avatarDataUri: null, reports: [] },
    ]);
    expect(parseReportedPlayers(null)).toEqual([]);
  });
});

describe('moderated flag on board rows', () => {
  const row = {
    rank: 1,
    playerId: 'p1',
    pseudo: 'Player 0F8E',
    level: 2,
    totalXp: 100,
    avatarUrl: null,
    power: 10,
    parts: { focus: 0.1, consistency: 0.1, screen: null },
    focusSec: 60,
    activeDays: 1,
    periodDays: 7,
    screenAvgSec: null,
  };

  it('is only set when the server says so', () => {
    expect(parseLeaderboardEntry({ ...row, moderated: true })?.moderated).toBe(true);
    expect(parseLeaderboardEntry({ ...row, moderated: false })).not.toHaveProperty('moderated');
    expect(parseLeaderboardEntry(row)).not.toHaveProperty('moderated');
  });
});
