import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type DayPoint = { day: string; label: string; visitors: number; views: number };
export type Ranked = { name: string; views: number; visitors: number };

export type VisitorStats = {
  liveNow: number;
  today: { visitors: number; views: number };
  yesterday: { visitors: number; views: number };
  last7: number;
  last30: { visitors: number; views: number };
  series: DayPoint[];
  topPages: Ranked[];
  referrers: Ranked[];
  devices: Ranked[];
};

// Days are counted in Indian time, not the server's UTC clock.
const IST_DAY = sql`(created_at AT TIME ZONE 'Asia/Kolkata')::date`;
const TODAY = sql`(now() AT TIME ZONE 'Asia/Kolkata')::date`;

export async function getVisitorStats(): Promise<VisitorStats> {
  const [totals, series, topPages, referrers, devices] = await Promise.all([
    db.execute<{
      live: number; tv: number; tp: number; yv: number; yp: number; w: number; mv: number; mp: number;
    }>(sql`
      SELECT
        count(DISTINCT visitor_id) FILTER (WHERE created_at > now() - interval '5 minutes')::int AS live,
        count(DISTINCT visitor_id) FILTER (WHERE ${IST_DAY} = ${TODAY})::int AS tv,
        count(*) FILTER (WHERE ${IST_DAY} = ${TODAY})::int AS tp,
        count(DISTINCT visitor_id) FILTER (WHERE ${IST_DAY} = ${TODAY} - 1)::int AS yv,
        count(*) FILTER (WHERE ${IST_DAY} = ${TODAY} - 1)::int AS yp,
        count(DISTINCT visitor_id) FILTER (WHERE ${IST_DAY} > ${TODAY} - 7)::int AS w,
        count(DISTINCT visitor_id)::int AS mv,
        count(*)::int AS mp
      FROM page_views
      WHERE created_at > now() - interval '31 days' AND ${IST_DAY} > ${TODAY} - 30
    `),
    db.execute<{ day: string; visitors: number; views: number }>(sql`
      SELECT to_char(d, 'YYYY-MM-DD') AS day,
        coalesce(count(DISTINCT pv.visitor_id), 0)::int AS visitors,
        count(pv.id)::int AS views
      FROM generate_series(${TODAY} - 29, ${TODAY}, interval '1 day') AS d
      LEFT JOIN page_views pv
        ON (pv.created_at AT TIME ZONE 'Asia/Kolkata')::date = d::date
       AND pv.created_at > now() - interval '31 days'
      GROUP BY d ORDER BY d
    `),
    ranked(sql`path`),
    ranked(sql`referrer`, sql`AND referrer IS NOT NULL`),
    ranked(sql`device`),
  ]);

  const t = totals.rows[0];
  return {
    liveNow: t?.live ?? 0,
    today: { visitors: t?.tv ?? 0, views: t?.tp ?? 0 },
    yesterday: { visitors: t?.yv ?? 0, views: t?.yp ?? 0 },
    last7: t?.w ?? 0,
    last30: { visitors: t?.mv ?? 0, views: t?.mp ?? 0 },
    series: series.rows.map((row) => ({
      ...row,
      label: new Date(`${row.day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    })),
    topPages: topPages.rows,
    referrers: referrers.rows,
    devices: devices.rows,
  };
}

function ranked(column: ReturnType<typeof sql>, extra = sql``) {
  return db.execute<Ranked>(sql`
    SELECT coalesce(${column}, 'unknown') AS name, count(*)::int AS views,
      count(DISTINCT visitor_id)::int AS visitors
    FROM page_views
    WHERE created_at > now() - interval '30 days' ${extra}
    GROUP BY 1 ORDER BY views DESC LIMIT 8
  `);
}
