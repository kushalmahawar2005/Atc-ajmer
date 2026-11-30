import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { banners, batches, courses, selections, studyMaterials } from "@/db/schema";
import { homeCourses, newBatches, sliderImages } from "@/lib/home-content";
import { examGroups, type ExamGroup } from "@/lib/selections-data";
import { ensureContent } from "./bootstrap";

/**
 * Public-site reads for everything the admin panel edits. Each loader falls
 * back to the content the site shipped with when the database is unreachable,
 * so an outage degrades to the old static site instead of an error page.
 */
async function load<T>(label: string, query: () => Promise<T>, fallback: T): Promise<T> {
  try {
    await ensureContent();
    return await query();
  } catch (error) {
    console.error(`[content] ${label} fell back to built-in content:`, error);
    return fallback;
  }
}

export type Slide = { src: string; alt: string; href: string | null };

export function getHeroSlides(): Promise<Slide[]> {
  return load(
    "banners",
    async () => {
      const rows = await db
        .select()
        .from(banners)
        .where(eq(banners.active, true))
        .orderBy(asc(banners.sortOrder), asc(banners.id));
      return rows.map((row) => ({
        src: row.imageUrl,
        alt: row.title ?? "ATC Ajmer",
        href: row.linkUrl,
      }));
    },
    sliderImages.map((slide) => ({ ...slide, href: null })),
  );
}

export function getNewBatches(): Promise<string[]> {
  return load(
    "batches",
    async () => {
      const rows = await db
        .select()
        .from(batches)
        .where(eq(batches.active, true))
        .orderBy(asc(batches.sortOrder), asc(batches.id));
      return rows.map((row) =>
        [row.name, row.startsOn].filter(Boolean).join(" - ") + (row.mode ? ` (${row.mode})` : ""),
      );
    },
    newBatches,
  );
}

export type HomeCourse = { href: string; image: string; title: string; description: string };

export function getHomeCourses(): Promise<HomeCourse[]> {
  return load(
    "courses",
    async () => {
      const rows = await db
        .select()
        .from(courses)
        .where(eq(courses.published, true))
        .orderBy(asc(courses.sortOrder), asc(courses.id));
      return rows.map((row) => ({
        href: `/courses/${row.slug}`,
        image: row.imageUrl || "/images/ias-foundation-atc-v1.png",
        title: row.title,
        description: row.summary ?? "",
      }));
    },
    homeCourses,
  );
}

/** Toppers grouped by exam + year, newest year first. */
export function getSelectionGroups(): Promise<ExamGroup[]> {
  return load(
    "selections",
    async () => {
      const rows = await db
        .select()
        .from(selections)
        .orderBy(desc(selections.year), asc(selections.exam), asc(selections.sortOrder), asc(selections.id));

      const groups = new Map<string, ExamGroup>();
      for (const row of rows) {
        const key = `${row.exam} ${row.year}`;
        let group = groups.get(key);
        if (!group) {
          group = {
            id: key.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            badge: null,
            title: key,
            subtitle: null,
            toppers: [],
          };
          groups.set(key, group);
        }
        group.toppers.push({
          frame: "",
          photo: row.photoUrl,
          initials: row.photoUrl ? null : initials(row.studentName),
          name: row.studentName,
          rank: row.rankLabel ?? (row.rank ? `Rank ${row.rank}` : null),
        });
      }

      return [...groups.values()].map((group) => ({
        ...group,
        subtitle: `${group.toppers.length} Selection${group.toppers.length === 1 ? "" : "s"}`,
      }));
    },
    examGroups,
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export type Material = { id: number; title: string; category: string; fileUrl: string; language: string };

/** Admin-uploaded study material, grouped by category in insertion order. */
export function getStudyMaterials(): Promise<{ category: string; items: Material[] }[]> {
  return load(
    "study materials",
    async () => {
      const rows = await db
        .select()
        .from(studyMaterials)
        .where(and(eq(studyMaterials.published, true)))
        .orderBy(asc(studyMaterials.category), desc(studyMaterials.createdAt));

      const groups = new Map<string, Material[]>();
      for (const row of rows) {
        if (!row.fileUrl) continue;
        const list = groups.get(row.category) ?? [];
        list.push({
          id: row.id,
          title: row.title,
          category: row.category,
          fileUrl: row.fileUrl,
          language: row.language,
        });
        groups.set(row.category, list);
      }
      return [...groups.entries()].map(([category, items]) => ({ category, items }));
    },
    [],
  );
}
