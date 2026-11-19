// Tatakae cloud API (Neon Function). Public URL: every /sync, /me and /admin route needs a Neon Auth
// JWT, and /sync and /me only ever touch the caller's own rows (user id from the token, never from
// the request). `POST /leaderboard/reports` is public (anyone may report a player).
// `DELETE /me/account` erases the caller's account and all of their cloud data. /quests/live, /campaigns/live and /leaderboard are public: the same for every player.
import { randomUUID } from 'node:crypto';

import { attachDatabasePool } from '@neon/functions';
import { type Context, Hono, type MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { Pool } from 'pg';

import { deleteAccount, userExists, userLockSql } from './account';
import { privacyHtml, supportHtml, termsHtml } from './legal';
import {
  deleteCampaign,
  insertCampaign,
  listAllCampaigns,
  listLiveCampaigns,
  parseCampaignInput,
  updateCampaign,
} from './campaigns';
import {
  deleteQuest,
  insertQuest,
  isAdmin,
  listAllQuests,
  listLiveQuests,
  parseEventQuestInput,
  parseQuestId,
  updateQuest,
  verifiedEmailOf,
} from './eventQuests';
import {
  deletePlayer,
  getAvatar,
  lastUpdateMs,
  listBoard,
  MIN_PUSH_INTERVAL_MS,
  myRank,
  parseBoardQuery,
  parsePlayerId,
  parseSnapshotBody,
  upsertSnapshot,
} from './leaderboard';
import {
  isBanned,
  listOpenReports,
  moderatePlayer,
  parseModerationAction,
  parseReportInput,
  recordReport,
  reporterKey,
  reportMailMessage,
} from './moderation';
import { createRateLimiter, parseSupportInput, sendSupportMail, SUPPORT_RATE } from './support';
import { parseDeviceId, parsePullQuery, parsePushBody, pullChanges, pushChanges } from './sync';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);

const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL!));
// Managed Better Auth sets both `iss` and `aud` to the auth URL's origin and signs with Ed25519.
const issuer = new URL(process.env.NEON_AUTH_BASE_URL!).origin;
const jwtOptions = { issuer, audience: issuer, algorithms: ['EdDSA'] };

type Env = { Variables: { userId: string; verifiedEmail: string | null } };
const app = new Hono<Env>();

// Bearer tokens only (no cookies), so any origin may call; needed for the Expo web preview.
app.use(
  '*',
  cors({ origin: '*', allowHeaders: ['Authorization', 'Content-Type'], allowMethods: ['GET', 'POST', 'PUT', 'DELETE'] }),
);

app.get('/health', (c) => c.json({ ok: true }));

// Public legal pages linked from the app and the store listings (server/api/src/legal.ts).
const legalEnv = {
  LEGAL_PUBLISHER_NAME: process.env.LEGAL_PUBLISHER_NAME,
  LEGAL_PUBLISHER_ADDRESS: process.env.LEGAL_PUBLISHER_ADDRESS,
  LEGAL_CONTACT_EMAIL: process.env.LEGAL_CONTACT_EMAIL,
};
app.get('/legal/privacy', (c) => c.html(privacyHtml(legalEnv)));
app.get('/legal/terms', (c) => c.html(termsHtml(legalEnv)));
app.get('/legal/support', (c) => c.html(supportHtml(legalEnv)));

// Neon Auth redirects OAuth sign-ins only to an http(s) trusted domain. This page hands the one-time
// verifier over to the app's custom scheme. Only the two known parameters are forwarded.
app.get('/auth/callback', (c) => {
  const url = new URL(c.req.url);
  const forward = new URLSearchParams();
  for (const key of ['neon_auth_session_verifier', 'error']) {
    const value = url.searchParams.get(key);
    if (value) forward.set(key, value);
  }
  const target = `tatakae://auth/callback?${forward.toString()}`;
  const safe = JSON.stringify(target).replaceAll('<', '\\u003c');
  return c.html(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tatakae</title><body style="font-family:sans-serif;text-align:center;padding:48px">
<p>Signed in. <a id="open" href="#">Return to the app</a>.</p>
<script>const t=${safe};document.getElementById('open').href=t;location.href=t;</script></body>`);
});

/** The caller's verified identity, or null without a valid bearer token. */
async function bearerIdentity(c: Context<Env>): Promise<{ userId: string; verifiedEmail: string | null } | null> {
  const auth = c.req.header('authorization');
  if (!auth?.toLowerCase().startsWith('bearer ')) return null;
  try {
    const { payload } = await jwtVerify(auth.slice(7), jwks, jwtOptions);
    return payload.sub ? { userId: payload.sub, verifiedEmail: verifiedEmailOf(payload) } : null;
  } catch {
    return null;
  }
}

const signedIn: MiddlewareHandler<Env> = async (c, next) => {
  const identity = await bearerIdentity(c);
  if (!identity) return c.json({ error: 'unauthorized' }, 401);
  c.set('userId', identity.userId);
  c.set('verifiedEmail', identity.verifiedEmail);
  await next();
};

const clientIp = (c: Context<Env>) =>
  c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || 'unknown';

const callerIsAdmin = (c: Context<Env>) =>
  isAdmin(
    { id: c.get('userId'), verifiedEmail: c.get('verifiedEmail') },
    { ADMIN_USER_IDS: process.env.ADMIN_USER_IDS, ADMIN_EMAILS: process.env.ADMIN_EMAILS },
  );

/** Only admins (`ADMIN_EMAILS` / `ADMIN_USER_IDS`) may program quests. */
const adminOnly: MiddlewareHandler<Env> = async (c, next) => {
  if (!callerIsAdmin(c)) return c.json({ error: 'forbidden' }, 403);
  await next();
};

app.use('/sync/*', signedIn);
app.use('/me/*', signedIn);
app.use('/admin/*', signedIn);

app.post('/sync/push', async (c) => {
  const parsed = parsePushBody(await c.req.json().catch(() => null));
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const userId = c.get('userId');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(userLockSql, [userId]);
    if (!(await userExists(client, userId))) {
      await client.query('ROLLBACK');
      return c.json({ error: 'unauthorized' }, 401);
    }
    const result = await pushChanges(client, userId, parsed.value);
    await client.query('COMMIT');
    return c.json(result);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
});

app.get('/sync/pull', async (c) => {
  const device = parseDeviceId(c.req.query('deviceId'));
  if (!device.ok) return c.json({ error: device.error }, 400);
  const query = parsePullQuery(c.req.query('since'), c.req.query('limit'));
  if (!query.ok) return c.json({ error: query.error }, 400);
  const result = await pullChanges(pool, c.get('userId'), device.value, query.value.since, query.value.limit);
  return c.json(result);
});

// --- Support messages (public, no account; mailed to SUPPORT_EMAIL) -----------------------------

const supportAllowed = createRateLimiter(SUPPORT_RATE.max, SUPPORT_RATE.windowMs);

app.post('/support', async (c) => {
  if (!supportAllowed(clientIp(c), Date.now())) return c.json({ error: 'too soon' }, 429);
  const input = parseSupportInput(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const result = await sendSupportMail(input.value, {
    SUPPORT_EMAIL: process.env.SUPPORT_EMAIL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    SUPPORT_FROM_EMAIL: process.env.SUPPORT_FROM_EMAIL,
  });
  if (result === 'not_configured') return c.json({ error: 'support not configured' }, 503);
  if (result === 'failed') return c.json({ error: 'mail failed' }, 502);
  return c.json({ ok: true });
});

// --- Limited-time quests ------------------------------------------------------------------------

app.get('/quests/live', async (c) => {
  const quests = await listLiveQuests(pool, Date.now());
  c.header('Cache-Control', 'public, max-age=60');
  return c.json({ quests });
});

app.get('/admin/me', (c) => c.json({ admin: callerIsAdmin(c) }));

app.get('/admin/quests', adminOnly, async (c) => c.json({ quests: await listAllQuests(pool) }));

app.post('/admin/quests', adminOnly, async (c) => {
  const input = parseEventQuestInput(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const quest = await insertQuest(pool, randomUUID(), input.value, c.get('userId'));
  return c.json({ quest }, 201);
});

app.put('/admin/quests/:id', adminOnly, async (c) => {
  const id = parseQuestId(c.req.param('id'));
  if (!id.ok) return c.json({ error: id.error }, 400);
  const input = parseEventQuestInput(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const quest = await updateQuest(pool, id.value, input.value);
  return quest ? c.json({ quest }) : c.json({ error: 'not found' }, 404);
});

app.delete('/admin/quests/:id', adminOnly, async (c) => {
  const id = parseQuestId(c.req.param('id'));
  if (!id.ok) return c.json({ error: id.error }, 400);
  return (await deleteQuest(pool, id.value)) ? c.json({ ok: true }) : c.json({ error: 'not found' }, 404);
});

// --- Campaigns (dated challenges such as "Winter Arc") -----------------------------------------

app.get('/campaigns/live', async (c) => {
  const campaigns = await listLiveCampaigns(pool, Date.now());
  c.header('Cache-Control', 'public, max-age=60');
  return c.json({ campaigns });
});

app.get('/admin/campaigns', adminOnly, async (c) => c.json({ campaigns: await listAllCampaigns(pool) }));

app.post('/admin/campaigns', adminOnly, async (c) => {
  const input = parseCampaignInput(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const campaign = await insertCampaign(pool, randomUUID(), input.value, c.get('userId'));
  return c.json({ campaign }, 201);
});

app.put('/admin/campaigns/:id', adminOnly, async (c) => {
  const id = parseQuestId(c.req.param('id'));
  if (!id.ok) return c.json({ error: id.error }, 400);
  const input = parseCampaignInput(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const campaign = await updateCampaign(pool, id.value, input.value);
  return campaign ? c.json({ campaign }) : c.json({ error: 'not found' }, 404);
});

app.delete('/admin/campaigns/:id', adminOnly, async (c) => {
  const id = parseQuestId(c.req.param('id'));
  if (!id.ok) return c.json({ error: id.error }, 400);
  return (await deleteCampaign(pool, id.value)) ? c.json({ ok: true }) : c.json({ error: 'not found' }, 404);
});

// --- World leaderboard (opt-in; only measured activity) ---------------------------------------

app.get('/leaderboard', async (c) => {
  const query = parseBoardQuery(c.req.query('period'), c.req.query('key'), c.req.query('metric'));
  if (!query.ok) return c.json({ error: query.error }, 400);
  const { total, entries } = await listBoard(pool, query.value);
  c.header('Cache-Control', 'public, max-age=60');
  return c.json({ board: { ...query.value, total, entries } });
});

app.get('/leaderboard/avatars/:playerId', async (c) => {
  const id = parsePlayerId(c.req.param('playerId'));
  if (!id.ok) return c.json({ error: id.error }, 400);
  const avatar = await getAvatar(pool, id.value);
  if (!avatar) return c.json({ error: 'not found' }, 404);
  // The URL carries the version, so a new photo always gets a new address.
  return c.body(new Uint8Array(avatar.jpeg), 200, {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'public, max-age=604800, immutable',
  });
});

app.get('/me/leaderboard', async (c) => {
  const query = parseBoardQuery(c.req.query('period'), c.req.query('key'), c.req.query('metric'));
  if (!query.ok) return c.json({ error: query.error }, 400);
  return c.json(await myRank(pool, c.get('userId'), query.value));
});

app.put('/me/leaderboard', async (c) => {
  const input = parseSnapshotBody(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const userId = c.get('userId');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(userLockSql, [userId]);
    if (!(await userExists(client, userId))) {
      await client.query('ROLLBACK');
      return c.json({ error: 'unauthorized' }, 401);
    }
    if (await isBanned(client, userId)) {
      await client.query('ROLLBACK');
      return c.json({ error: 'banned' }, 403);
    }
    const last = await lastUpdateMs(client, userId);
    if (last !== null && Date.now() - last < MIN_PUSH_INTERVAL_MS) {
      await client.query('ROLLBACK');
      return c.json({ error: 'too soon' }, 429);
    }
    const result = await upsertSnapshot(client, userId, input.value);
    await client.query('COMMIT');
    return c.json(result);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
});

app.delete('/me/leaderboard', async (c) => {
  await deletePlayer(pool, c.get('userId'));
  return c.json({ ok: true });
});

// --- Leaderboard moderation (reports from anyone; review by admins) ---------------------------

const reportAllowed = createRateLimiter(30, 60 * 60_000);
const mailEnv = () => ({
  SUPPORT_EMAIL: process.env.SUPPORT_EMAIL,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  SUPPORT_FROM_EMAIL: process.env.SUPPORT_FROM_EMAIL,
});

// Public on purpose: the board is public, so reporting must not need an account. A signed-in
// caller is identified by their account, anyone else by a hash of their address.
app.post('/leaderboard/reports', async (c) => {
  const ip = clientIp(c);
  if (!reportAllowed(ip, Date.now())) return c.json({ error: 'too soon' }, 429);
  const input = parseReportInput(await c.req.json().catch(() => null));
  if (!input.ok) return c.json({ error: input.error }, 400);
  const userId = (await bearerIdentity(c))?.userId ?? null;
  const client = await pool.connect();
  let outcome;
  try {
    await client.query('BEGIN');
    outcome = await recordReport(client, reporterKey(userId, ip), userId, input.value);
    await client.query(outcome.status === 'recorded' ? 'COMMIT' : 'ROLLBACK');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  if (outcome.status === 'not_found') return c.json({ error: 'not found' }, 404);
  if (outcome.status === 'self') return c.json({ error: 'self' }, 400);
  if (outcome.status === 'too_many') return c.json({ error: 'too soon' }, 429);
  // The report is stored even when the mail fails: the admin screen lists it anyway.
  await sendSupportMail({ message: reportMailMessage(input.value, outcome), replyTo: null, meta: 'leaderboard report' }, mailEnv()).catch(
    (err: unknown) => console.error('[report] mail failed', err),
  );
  return c.json({ ok: true }, 201);
});

app.get('/admin/leaderboard/reports', adminOnly, async (c) => c.json({ players: await listOpenReports(pool) }));

app.post('/admin/leaderboard/players/:playerId/moderate', adminOnly, async (c) => {
  const id = parsePlayerId(c.req.param('playerId'));
  if (!id.ok) return c.json({ error: id.error }, 400);
  const action = parseModerationAction(await c.req.json().catch(() => null));
  if (!action.ok) return c.json({ error: action.error }, 400);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await moderatePlayer(client, id.value, action.value);
    await client.query(found ? 'COMMIT' : 'ROLLBACK');
    return found ? c.json({ ok: true }) : c.json({ error: 'not found' }, 404);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
});

// --- Account deletion (the caller's own account only; user id from the token) ------------------

app.delete('/me/account', async (c) => {
  const userId = c.get('userId');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(userLockSql, [userId]);
    const deleted = await deleteAccount(client, userId);
    await client.query('COMMIT');
    return c.json({ ok: true, deleted });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
});

app.onError((err, c) => {
  console.error('[api]', err);
  return c.json({ error: 'internal error' }, 500);
});

export default app;
