import { useQuery } from "@tanstack/react-query";
import {
  getContent,
  type FsDuaDoc,
  type FsJourneyDoc,
  type FsJourneyDuaDoc,
  type RawContent,
} from "@/lib/contentStore";
import { categorySlugMap } from "@/hooks/useDuas";
import type { Journey, JourneyWithDuas, JourneyDua, TimeSlot } from "@/types/habit";

// Journeys come from the bundled content.json (or a newer cached copy), not
// from Firestore. See src/lib/contentStore.ts. The joins below are done in
// memory; ordering matches the old Firestore/Neon queries.

function mapFsJourneyToFrontend(docId: string, data: FsJourneyDoc): Journey {
  const numericId = typeof data.id === "number" ? data.id : Number(docId);
  return {
    id: numericId,
    name: data.name ?? "",
    slug: data.slug ?? "",
    description: data.description ?? null,
    emoji: data.emoji || "📿",
    estimatedMinutes: data.estimatedMinutes ?? 15,
    dailyXp: data.dailyXp ?? 100,
    isPremium: data.isPremium ?? false,
    isFeatured: data.isFeatured ?? false,
  };
}

function sortJourneysFirestore(journeys: Array<Journey & { sortOrder: number }>) {
  // Match Neon: ORDER BY is_featured DESC, sort_order ASC, name ASC
  return journeys.sort((a, b) => {
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });
}

// Build a JourneyDua from a journey_duas row by resolving the referenced dua + category slug.
function buildJourneyDua(
  row: FsJourneyDuaDoc,
  duaMap: Map<number, FsDuaDoc>,
  categorySlugById: Map<number, string>
): JourneyDua | null {
  const duaId = row.duaId;
  if (typeof duaId !== "number") return null;
  const dua = duaMap.get(duaId);
  if (!dua) return null;

  const categorySlug =
    dua.categoryId != null ? categorySlugById.get(dua.categoryId) ?? null : null;

  return {
    duaId,
    timeSlot: (row.timeSlot as TimeSlot) ?? "anytime",
    sortOrder: row.sortOrder ?? 0,
    title: dua.titleEn ?? "",
    xpValue: dua.xpValue ?? 0,
    repetitions: dua.repetitions ?? 1,
    category: categorySlug || "morning",
  };
}

// ---------------------------------------------------------------------------
// Selectors over the content store (pure)
// ---------------------------------------------------------------------------

function duaMapOf(content: RawContent): Map<number, FsDuaDoc> {
  const map = new Map<number, FsDuaDoc>();
  for (const d of content.duas) {
    if (typeof d.id === "number") map.set(d.id, d);
  }
  return map;
}

function withSortOrder(j: FsJourneyDoc): Journey & { sortOrder: number } {
  return { ...mapFsJourneyToFrontend(String(j.id), j), sortOrder: j.sortOrder ?? 0 };
}

function dropSort({ sortOrder: _sortOrder, ...j }: Journey & { sortOrder: number }): Journey {
  return j;
}

function journeyDuasFor(content: RawContent, journeyId: number): JourneyDua[] {
  const duaMap = duaMapOf(content);
  const slugs = categorySlugMap(content.categories);
  return content.journeyDuas
    .filter((row) => row.journeyId === journeyId)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((row) => buildJourneyDua(row, duaMap, slugs))
    .filter((d): d is JourneyDua => d !== null);
}

export function selectJourneys(content: RawContent): Journey[] {
  return sortJourneysFirestore(content.journeys.map(withSortOrder)).map(dropSort);
}

export function selectFeaturedJourneys(content: RawContent): Journey[] {
  return content.journeys
    .filter((j) => j.isFeatured === true)
    .map(withSortOrder)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(dropSort);
}

export function selectJourneyWithDuas(
  content: RawContent,
  match: (j: FsJourneyDoc) => boolean
): JourneyWithDuas | null {
  const raw = content.journeys.find(match);
  if (!raw || typeof raw.id !== "number") return null;
  return { ...mapFsJourneyToFrontend(String(raw.id), raw), duas: journeyDuasFor(content, raw.id) };
}

export function selectJourneysWithDuas(content: RawContent, journeyIds: number[]): JourneyWithDuas[] {
  const wanted = new Set(journeyIds);
  return content.journeys
    .filter((j) => typeof j.id === "number" && wanted.has(j.id))
    .map(withSortOrder)
    .sort((a, b) => (a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.name.localeCompare(b.name)))
    .map((j) => ({ ...dropSort(j), duas: journeyDuasFor(content, j.id) }));
}

// ---------------------------------------------------------------------------
// Public hooks
// ---------------------------------------------------------------------------

// Fetch all journeys (for journey selection screen)
export function useJourneys() {
  return useQuery({
    queryKey: ["journeys"],
    queryFn: async (): Promise<Journey[]> => selectJourneys(getContent()),
    staleTime: Infinity,
  });
}

// Fetch featured journeys only
export function useFeaturedJourneys() {
  return useQuery({
    queryKey: ["journeys", "featured"],
    queryFn: async (): Promise<Journey[]> => selectFeaturedJourneys(getContent()),
    staleTime: Infinity,
  });
}

// Fetch single journey by ID with its duas
export function useJourneyWithDuas(journeyId: number | null) {
  return useQuery({
    queryKey: ["journeys", journeyId, "duas"],
    queryFn: async (): Promise<JourneyWithDuas | null> =>
      journeyId ? selectJourneyWithDuas(getContent(), (j) => j.id === journeyId) : null,
    staleTime: Infinity,
    enabled: journeyId !== null,
  });
}

// Fetch single journey by slug with its duas
export function useJourneyBySlugWithDuas(slug: string | null) {
  return useQuery({
    queryKey: ["journeys", "slug", slug, "duas"],
    queryFn: async (): Promise<JourneyWithDuas | null> =>
      slug ? selectJourneyWithDuas(getContent(), (j) => j.slug === slug) : null,
    staleTime: Infinity,
    enabled: slug !== null,
  });
}

// Fetch multiple journeys by ID array with their duas (for multi-journey support)
export function useJourneysWithDuas(journeyIds: number[]) {
  // Sort and create stable query key
  const sortedIds = [...journeyIds].sort((a, b) => a - b);
  const queryKey = ["journeys", "multiple", sortedIds];

  return useQuery({
    queryKey,
    queryFn: async (): Promise<JourneyWithDuas[]> =>
      selectJourneysWithDuas(getContent(), journeyIds),
    staleTime: Infinity,
    enabled: journeyIds.length > 0,
  });
}

// Get merged duas from multiple journeys (deduplicated by duaId)
export function useMergedJourneyDuas(journeyIds: number[]) {
  const { data: journeys, ...rest } = useJourneysWithDuas(journeyIds);

  const mergedDuas = journeys
    ? (() => {
        const duaMap = new Map<number, JourneyDua>();
        // Process in order - first journey's dua takes precedence
        for (const journey of journeys) {
          for (const dua of journey.duas) {
            if (!duaMap.has(dua.duaId)) {
              duaMap.set(dua.duaId, dua);
            }
          }
        }
        // Return sorted by time slot and sort order
        return Array.from(duaMap.values()).sort((a, b) => {
          const slotOrder = { morning: 0, anytime: 1, evening: 2 };
          const slotDiff = slotOrder[a.timeSlot] - slotOrder[b.timeSlot];
          if (slotDiff !== 0) return slotDiff;
          return a.sortOrder - b.sortOrder;
        });
      })()
    : [];

  return {
    data: mergedDuas,
    journeys,
    ...rest,
  };
}
