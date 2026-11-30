import "server-only";
import type { PoolClient } from "pg";
import { pool } from "@/db";
import { homeCourses, newBatches, sliderImages } from "@/lib/home-content";
import { examGroups } from "@/lib/selections-data";

/**
 * Production is migrated by deploying, not by running drizzle-kit against it,
 * so the tables and columns the admin↔site wiring needs are created here, once
 * per server process, with idempotent SQL (mirrors drizzle/0006_*.sql).
 *
 * The first run also copies the content the site used to hard-code (hero
 * slides, batches, courses, toppers) into the tables, so the admin panel opens
 * on exactly what visitors see. A `site_settings` flag makes that one-off:
 * deleting every banner later does not bring the old ones back.
 */
const SEED_FLAG = "content_seeded_v1";

let ready: Promise<void> | null = null;

export function ensureContent(): Promise<void> {
  ready ??= run().catch((error) => {
    ready = null; // retry on the next request rather than caching the failure
    throw error;
  });
  return ready;
}

async function run() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Two requests on a cold server must not both seed.
    await client.query("SELECT pg_advisory_xact_lock(726354)");

    await client.query(`
      CREATE TABLE IF NOT EXISTS media (
        id serial PRIMARY KEY,
        filename varchar(200) NOT NULL,
        content_type varchar(100) NOT NULL,
        size integer NOT NULL,
        data bytea NOT NULL,
        created_at timestamptz DEFAULT now() NOT NULL
      );
      CREATE TABLE IF NOT EXISTS page_views (
        id serial PRIMARY KEY,
        path varchar(300) NOT NULL,
        visitor_id varchar(64) NOT NULL,
        referrer varchar(200),
        device varchar(20),
        created_at timestamptz DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS page_views_created_at_idx ON page_views (created_at);
      ALTER TABLE selections ADD COLUMN IF NOT EXISTS rank_label varchar(60);
      ALTER TABLE selections ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 0 NOT NULL;
    `);

    const flag = await client.query("SELECT 1 FROM site_settings WHERE key = $1", [SEED_FLAG]);
    if (flag.rowCount === 0) {
      await seed(client);
      await client.query("INSERT INTO site_settings (key, value) VALUES ($1, 'true')", [SEED_FLAG]);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

type Client = PoolClient;

async function seed(client: Client) {
  // Rows already in these tables never reached the site, so the hard-coded
  // content is the truth. Hide them instead of deleting anything.
  await client.query("UPDATE banners SET active = false");
  for (const [index, slide] of sliderImages.entries()) {
    await client.query(
      "INSERT INTO banners (title, image_url, sort_order, active) VALUES ($1, $2, $3, true)",
      [slide.alt, slide.src, (index + 1) * 10],
    );
  }

  await client.query("UPDATE batches SET active = false");
  for (const [index, line] of newBatches.entries()) {
    const [name, startsOn] = line.split(" - ");
    await client.query(
      "INSERT INTO batches (name, starts_on, sort_order, active) VALUES ($1, $2, $3, true)",
      [name.trim(), (startsOn ?? "").trim(), (index + 1) * 10],
    );
  }

  for (const [index, course] of homeCourses.entries()) {
    const slug = course.href.replace(/^\/courses\//, "");
    await client.query(
      `INSERT INTO courses (slug, title, summary, image_url, sort_order, published)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (slug) DO UPDATE SET title = $2, summary = $3, image_url = $4,
         sort_order = $5, published = true, updated_at = now()`,
      [slug, course.title, course.description, course.image, (index + 1) * 10],
    );
  }

  for (const group of examGroups) {
    const [exam, year] = group.title.split(" ");
    for (const [index, topper] of group.toppers.entries()) {
      await client.query(
        `INSERT INTO selections (student_name, exam, year, photo_url, rank_label, sort_order)
         SELECT $1::varchar, $2::varchar, $3::int, $4::varchar, $5::varchar, $6::int
         WHERE NOT EXISTS (
           SELECT 1 FROM selections
           WHERE student_name = $1::varchar AND exam = $2::varchar AND year = $3::int
         )`,
        [topper.name, exam, Number(year), topper.photo, topper.rank, (index + 1) * 10],
      );
    }
  }
}

/** For the dashboard: true once the content tables exist. */
export async function contentReady(): Promise<boolean> {
  try {
    await ensureContent();
    return true;
  } catch (error) {
    console.error("[content] bootstrap failed:", error);
    return false;
  }
}
