import "server-only";
import webpush, { type PushSubscription } from "web-push";
import { pool } from "@/db";
import { indiaDate } from "@/lib/quiz/validation";

/**
 * "New quiz is live" push alerts.
 *
 * Production is migrated by deploying (see lib/content/bootstrap.ts), so the
 * table and columns are created here on first use with idempotent SQL that
 * mirrors drizzle/0007_push_alerts.sql. The VAPID key pair is generated once
 * and kept in site_settings, so no environment variables have to be set on
 * the host; VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY override it when present.
 */

const VAPID_SETTING = "push_vapid_keys";
/** Alerts only go out between 7:00 and 21:59 India time. */
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

let ready: Promise<void> | null = null;

export function ensurePush(): Promise<void> {
  ready ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS push_subscriptions (
        id serial PRIMARY KEY,
        endpoint text NOT NULL UNIQUE,
        p256dh varchar(200) NOT NULL,
        auth varchar(100) NOT NULL,
        created_at timestamptz DEFAULT now() NOT NULL
      );
      ALTER TABLE daily_quizzes ADD COLUMN IF NOT EXISTS notified_at timestamptz;
      ALTER TABLE daily_quizzes ADD COLUMN IF NOT EXISTS notified_count integer;`,
    )
    .then(() => undefined)
    .catch((error) => {
      ready = null; // retry on the next request rather than caching the failure
      throw error;
    });
  return ready;
}

type Keys = { publicKey: string; privateKey: string };
let keys: Promise<Keys> | null = null;

function loadKeys(): Promise<Keys> {
  const fromEnv = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  if (fromEnv.publicKey && fromEnv.privateKey) return Promise.resolve(fromEnv as Keys);

  keys ??= (async () => {
    // Insert-if-missing then read back, so two cold servers agree on one pair.
    const fresh = webpush.generateVAPIDKeys();
    await pool.query(
      "INSERT INTO site_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING",
      [VAPID_SETTING, JSON.stringify(fresh)],
    );
    const { rows } = await pool.query<{ value: string }>("SELECT value FROM site_settings WHERE key = $1", [
      VAPID_SETTING,
    ]);
    return JSON.parse(rows[0].value) as Keys;
  })().catch((error) => {
    keys = null;
    throw error;
  });
  return keys;
}

export async function getPublicKey() {
  return (await loadKeys()).publicKey;
}

/** Apple rejects a JWT whose subject is not a mailto: or a public https URL. */
function subject() {
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return /^https:\/\/(?!localhost)/.test(site) ? site : "https://atcajmer.com";
}

/**
 * The server POSTs to whatever endpoint a browser hands it, so only the real
 * push services are accepted (Chrome/Edge/Android, Firefox, Windows, Apple).
 */
const PUSH_HOSTS = ["fcm.googleapis.com", ".push.services.mozilla.com", ".notify.windows.com", ".push.apple.com"];
const B64URL = /^[A-Za-z0-9_-]+=*$/;

export function parseSubscription(input: unknown): PushSubscription | null {
  if (!input || typeof input !== "object") return null;
  const { endpoint, keys: k } = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > 1000) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  const host = url.hostname;
  if (url.protocol !== "https:" || !PUSH_HOSTS.some((h) => (h.startsWith(".") ? host.endsWith(h) : host === h)))
    return null;
  const p256dh = k?.p256dh;
  const auth = k?.auth;
  if (typeof p256dh !== "string" || p256dh.length > 200 || !B64URL.test(p256dh)) return null;
  if (typeof auth !== "string" || auth.length > 100 || !B64URL.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export async function saveSubscription(sub: PushSubscription) {
  await ensurePush();
  await pool.query(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth) VALUES ($1, $2, $3)
     ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
    [sub.endpoint, sub.keys.p256dh, sub.keys.auth],
  );
}

export async function removeSubscription(endpoint: string) {
  await ensurePush();
  await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [endpoint]);
}

export async function countSubscribers() {
  await ensurePush();
  const { rows } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM push_subscriptions");
  return rows[0].n;
}

type Payload = { title: string; body: string; url: string; tag: string };

/** Sends to every subscriber, 20 at a time; drops devices the push service says are gone. */
async function sendToAll(payload: Payload) {
  const { publicKey, privateKey } = await loadKeys();
  const { rows } = await pool.query<{ endpoint: string; p256dh: string; auth: string }>(
    "SELECT endpoint, p256dh, auth FROM push_subscriptions",
  );
  const body = JSON.stringify(payload);
  const gone: string[] = [];
  let delivered = 0;

  for (let i = 0; i < rows.length; i += 20) {
    await Promise.all(
      rows.slice(i, i + 20).map(async (row) => {
        try {
          await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, body, {
            vapidDetails: { subject: subject(), publicKey, privateKey },
            TTL: 60 * 60 * 12, // a phone that is off still gets it within 12 hours
            urgency: "normal",
            topic: payload.tag, // a newer alert replaces an undelivered older one
            timeout: 10_000,
          });
          delivered++;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) gone.push(row.endpoint);
          else console.warn("[push] send failed:", status ?? error);
        }
      }),
    );
  }

  if (gone.length) await pool.query("DELETE FROM push_subscriptions WHERE endpoint = ANY($1)", [gone]);
  return delivered;
}

function indiaHour(now = new Date()) {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now),
  );
}

let sentFor = ""; // India date whose quiz this process already knows is announced
let lastCheck = 0;

/**
 * Announces today's quiz once it is published, its date has come and it is
 * daytime in India. Called after an admin save and after page views, so a
 * quiz scheduled ahead goes out on the morning of its date with no cron job.
 * Claiming notified_at in one UPDATE means only one caller ever sends.
 */
export async function notifyTodaysQuiz({ force = false } = {}) {
  const today = indiaDate();
  if (sentFor === today) return;
  const hour = indiaHour();
  if (hour < FIRST_HOUR || hour > LAST_HOUR) return;
  if (!force && Date.now() - lastCheck < 2 * 60_000) return;
  lastCheck = Date.now();

  try {
    await ensurePush();
    const { rows } = await pool.query<{ id: number; title: string; notified_at: Date | null }>(
      `UPDATE daily_quizzes SET notified_at = now()
       WHERE quiz_date = $1 AND published AND notified_at IS NULL
       RETURNING id, title, notified_at`,
      [today],
    );
    if (!rows.length) {
      const done = await pool.query("SELECT 1 FROM daily_quizzes WHERE quiz_date = $1 AND notified_at IS NOT NULL", [
        today,
      ]);
      if (done.rowCount) sentFor = today;
      return;
    }
    sentFor = today;
    const quiz = rows[0];
    const delivered = await sendToAll({
      title: "Today's quiz is live",
      body: `${quiz.title}. Five questions, a few minutes. Keep your streak going!`,
      url: "/daily-quiz",
      tag: "daily-quiz",
    });
    await pool.query("UPDATE daily_quizzes SET notified_count = $2 WHERE id = $1", [quiz.id, delivered]);
  } catch (error) {
    console.error("[push] could not announce today's quiz:", error);
  }
}
