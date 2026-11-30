import type { Metadata } from "next";
import Link from "next/link";
import ToppersFilter from "@/components/pages/ToppersFilter";
import { getSelectionGroups } from "@/lib/content/site";
import "@/styles/toppers.css";

export const metadata: Metadata = {
  title: "Our Past Selections — Toppers Gallery",
  description:
    "ATC Ajmer selections — 5 in RAS 2023 and 7 in RAS 2021.",
  alternates: { canonical: "/about/selections" },
};

export const revalidate = 60;

export default async function SelectionsPage() {
  const examGroups = await getSelectionGroups();
  return (
    <>
      <div className="tg-hero">
        <div className="tg-hero-inner">
          <nav className="tg-breadcrumb">
            <Link href="/">Home</Link>
            <span>›</span>
            <Link href="/about">About Us</Link>
            <span>›</span>
            <span>Toppers Gallery</span>
          </nav>
          <h1>🏆 Toppers Gallery</h1>
          <p>Celebrating Excellence in Civil Services — ATC</p>
        </div>
      </div>

      <div className="tg-main">
        <ToppersFilter groups={examGroups} />

        {examGroups.map((group) => (
          <section className="tg-section" id={group.id} key={group.id}>
            <div className="tg-section-head">
              {group.badge && (
                <>
                  <span className="tg-badge">{group.badge}</span>
                  <br />
                </>
              )}
              <h2 className="tg-title">{group.title}</h2>
              {group.subtitle && <p className="tg-subtitle">{group.subtitle}</p>}
            </div>

            <div className="tg-grid">
              {group.toppers.map((topper, index) => (
                <div className="tg-card" key={`${group.id}-${index}`}>
                  <div className={`tg-card-photo ${topper.frame}`}>
                    {topper.photo ? (
                      /* Sized by the gallery's own CSS (object-fit cover in a
                         fixed frame), so a plain <img> is the right fit. */
                      <img src={topper.photo} alt={topper.name} loading="lazy" />
                    ) : (
                      <div className="tg-noimg">{topper.initials}</div>
                    )}
                    <div className="tg-card-overlay">
                      <span>Selected</span>
                    </div>
                  </div>

                  <div className="tg-card-info">
                    <div className="tg-meta-row">
                      <span className="tg-meta-key">Name :</span>
                      <span className="tg-meta-name">{topper.name}</span>
                    </div>
                    {topper.rank && (
                      <div className="tg-meta-row">
                        <span className="tg-meta-key">Rank :</span>
                        <span className="tg-meta-rank">{topper.rank}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
