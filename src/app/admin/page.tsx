import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import AdminShell from "@/components/admin/AdminShell";
import { db } from "@/db";
import {
  batches,
  banners,
  courses,
  enquiries,
  quizAttempts,
  selections,
  studyMaterials,
} from "@/db/schema";
import VisitorsChart from "@/components/admin/VisitorsChart";
import { requireAdmin } from "@/lib/admin/auth";
import { getVisitorStats, type Ranked, type VisitorStats } from "@/lib/admin/visitors";
import { ensureContent } from "@/lib/content/bootstrap";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireAdmin();
  await ensureContent();

  const [
    enquiryCount,
    newEnquiryCount,
    quizLeadCount,
    newQuizLeadCount,
    courseCount,
    batchCount,
    bannerCount,
    selectionCount,
    materialCount,
    latest,
    visitors,
  ] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(enquiries),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(enquiries)
      .where(eq(enquiries.handled, false)),
    db.select({ n: sql<number>`count(*)::int` }).from(quizAttempts),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(quizAttempts)
      .where(eq(quizAttempts.handled, false)),
    db.select({ n: sql<number>`count(*)::int` }).from(courses),
    db.select({ n: sql<number>`count(*)::int` }).from(batches),
    db.select({ n: sql<number>`count(*)::int` }).from(banners),
    db.select({ n: sql<number>`count(*)::int` }).from(selections),
    db.select({ n: sql<number>`count(*)::int` }).from(studyMaterials),
    db.select().from(enquiries).orderBy(desc(enquiries.createdAt)).limit(8),
    getVisitorStats().catch((error) => {
      console.error("[dashboard] visitor stats failed:", error);
      return null;
    }),
  ]);

  const stats = [
    {
      href: "/admin/enquiries",
      icon: "fas fa-inbox",
      num: enquiryCount[0].n,
      label: `Enquiries (${newEnquiryCount[0].n} unhandled)`,
    },
    {
      href: "/admin/quiz-attempts",
      icon: "fas fa-user-check",
      num: quizLeadCount[0].n,
      label: `Quiz leads (${newQuizLeadCount[0].n} unhandled)`,
    },
    { href: "/admin/courses", icon: "fas fa-graduation-cap", num: courseCount[0].n, label: "Courses" },
    { href: "/admin/batches", icon: "fas fa-calendar-days", num: batchCount[0].n, label: "Batches" },
    { href: "/admin/banners", icon: "fas fa-images", num: bannerCount[0].n, label: "Banners" },
    { href: "/admin/selections", icon: "fas fa-trophy", num: selectionCount[0].n, label: "Selections" },
    {
      href: "/admin/study-materials",
      icon: "fas fa-book-open",
      num: materialCount[0].n,
      label: "Study material",
    },
  ];

  return (
    <AdminShell
      session={session}
      title={`Welcome back, ${session.name.split(" ")[0]}`}
      subtitle="Everything the website reads from the database, in one place."
    >
      {visitors && <VisitorsPanel stats={visitors} />}

      <div className="adm-stats">
        {stats.map((stat) => (
          <Link href={stat.href} className="adm-stat" key={stat.href}>
            <div className="adm-stat-icon">
              <i className={stat.icon} aria-hidden="true" />
            </div>
            <div>
              <div className="adm-stat-num">{stat.num}</div>
              <div className="adm-stat-label">{stat.label}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="adm-panel">
        <div className="adm-panel-head">
          <div className="adm-panel-title">Latest enquiries</div>
          <Link href="/admin/enquiries" className="adm-btn adm-btn-ghost adm-btn-sm">
            View all
          </Link>
        </div>

        {latest.length === 0 ? (
          <div className="adm-empty">No enquiries yet.</div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Course</th>
                  <th>Received</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.fullName}
                      <div className="adm-muted">{row.email}</div>
                    </td>
                    <td className="adm-nowrap">{row.phone}</td>
                    <td>{row.course ?? "—"}</td>
                    <td className="adm-nowrap adm-muted">
                      {row.createdAt.toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td>
                      <span className={`adm-badge ${row.handled ? "adm-badge-off" : "adm-badge-new"}`}>
                        {row.handled ? "Handled" : "New"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

function insight(stats: VisitorStats) {
  const { today, yesterday } = stats;
  if (today.visitors === 0 && yesterday.visitors === 0) {
    return "No visits recorded yet. Numbers appear here as people open the website.";
  }
  const base = `${today.visitors} ${today.visitors === 1 ? "person has" : "people have"} visited today`;
  if (yesterday.visitors === 0) return `${base}.`;
  const change = Math.round(((today.visitors - yesterday.visitors) / yesterday.visitors) * 100);
  if (change === 0) return `${base}, the same as yesterday.`;
  return `${base}, ${Math.abs(change)}% ${change > 0 ? "more" : "fewer"} than yesterday (${yesterday.visitors}).`;
}

function VisitorsPanel({ stats }: { stats: VisitorStats }) {
  const tiles = [
    { label: "Online now", num: stats.liveNow, icon: "fas fa-circle-dot" },
    { label: "Visitors today", num: stats.today.visitors, icon: "fas fa-user" },
    { label: "Visitors · 7 days", num: stats.last7, icon: "fas fa-users" },
    { label: "Visitors · 30 days", num: stats.last30.visitors, icon: "fas fa-chart-line" },
    { label: "Page views · 30 days", num: stats.last30.views, icon: "fas fa-eye" },
  ];

  return (
    <div className="adm-panel">
      <div className="adm-panel-head">
        <div>
          <div className="adm-panel-title">Website visitors</div>
          <div className="adm-muted" style={{ marginTop: 4 }}>{insight(stats)}</div>
        </div>
      </div>
      <div style={{ padding: "4px 20px 18px" }}>
        <div className="adm-stats" style={{ marginBottom: 12 }}>
          {tiles.map((tile) => (
            <div className="adm-stat" key={tile.label}>
              <div className="adm-stat-icon">
                <i className={tile.icon} aria-hidden="true" />
              </div>
              <div>
                <div className="adm-stat-num">{tile.num.toLocaleString("en-IN")}</div>
                <div className="adm-stat-label">{tile.label}</div>
              </div>
            </div>
          ))}
        </div>
        <VisitorsChart data={stats.series} />
        <details style={{ marginTop: 14 }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Top pages, sources and devices (30 days)</summary>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginTop: 12 }}>
            <RankTable title="Top pages" rows={stats.topPages} />
            <RankTable title="Came from" rows={stats.referrers} empty="Direct visits only so far." />
            <RankTable title="Devices" rows={stats.devices} />
          </div>
        </details>
      </div>
    </div>
  );
}

function RankTable({ title, rows, empty = "No data yet." }: { title: string; rows: Ranked[]; empty?: string }) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead>
          <tr>
            <th>{title}</th>
            <th style={{ textAlign: "right" }}>Visitors</th>
            <th style={{ textAlign: "right" }}>Views</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={3} className="adm-muted">{empty}</td></tr>
          ) : (
            rows.map((row) => (
              <tr key={row.name}>
                <td style={{ wordBreak: "break-all" }}>{row.name}</td>
                <td style={{ textAlign: "right" }}>{row.visitors}</td>
                <td style={{ textAlign: "right" }} className="adm-muted">{row.views}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
