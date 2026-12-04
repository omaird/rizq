import { useQuery } from '@tanstack/react-query';
import {
  getContent,
  type FsCategoryDoc,
  type FsCollectionDoc,
  type FsDuaDoc,
  type RawContent,
} from '@/lib/contentStore';
import type { Category, Collection } from '@/types/db-rows';
import type { Dua, DuaCategory, DuaContext, DuaDifficulty } from '@/types/dua';

// Content comes from the bundled content.json (or a newer cached copy), not
// from Firestore. See src/lib/contentStore.ts. These queries never go stale on
// their own; useContentSync invalidates them when a newer version arrives.

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

// Map a raw dua + resolved category slug into a frontend Dua.
export function mapFsDuaToFrontend(
  docId: string,
  data: FsDuaDoc,
  categorySlugById: Map<number, string>
): Dua {
  const numericId = typeof data.id === 'number' ? data.id : Number(docId);
  const categorySlug =
    data.categoryId != null ? categorySlugById.get(data.categoryId) ?? null : null;

  const context: DuaContext = {
    source: data.source ?? null,
    bestTime: data.bestTime ?? null,
    benefits: data.rizqBenefit ?? null,
    story: data.context ?? null,
    propheticContext: data.propheticContext ?? null,
    difficulty: (data.difficulty as DuaDifficulty) || null,
    estimatedDuration: data.estDurationSec ?? null,
  };

  return {
    id: String(numericId),
    title: data.titleEn ?? '',
    arabic: data.arabicText ?? '',
    transliteration: data.transliteration ?? '',
    translation: data.translationEn ?? '',
    category: (categorySlug || 'morning') as DuaCategory,
    xpValue: data.xpValue ?? 0,
    repetitions: data.repetitions ?? 1,
    context,
    words: Array.isArray(data.words) ? data.words : undefined,
    wordsReviewStatus: data.wordsReviewStatus,
    sourceReference: data.sourceReference ?? null,
    reviewStatus: data.reviewStatus,
  };
}

// Build a `categoryId -> slug` map.
export function categorySlugMap(categories: FsCategoryDoc[]): Map<number, string> {
  const map = new Map<number, string>();
  for (const c of categories) {
    if (typeof c.id === 'number' && typeof c.slug === 'string') {
      map.set(c.id, c.slug);
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// Selectors over the content store (pure)
// ---------------------------------------------------------------------------

export function selectDuas(content: RawContent): Dua[] {
  const slugs = categorySlugMap(content.categories);
  return [...content.duas]
    .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
    .map((d) => mapFsDuaToFrontend(String(d.id), d, slugs));
}

export function selectCategories(content: RawContent): Category[] {
  const categories: Category[] = content.categories.map((c: FsCategoryDoc) => ({
    id: c.id ?? 0,
    name: c.name ?? '',
    slug: c.slug ?? '',
    description: c.description ?? null,
  }));
  categories.sort((a, b) => a.name.localeCompare(b.name));
  return categories;
}

export function selectCollections(content: RawContent): Collection[] {
  const collections: Collection[] = content.collections.map((c: FsCollectionDoc) => ({
    id: c.id ?? 0,
    name: c.name ?? '',
    slug: c.slug ?? '',
    description: c.description ?? null,
    is_premium: c.isPremium ?? false,
  }));
  collections.sort((a, b) => a.name.localeCompare(b.name));
  return collections;
}

// ---------------------------------------------------------------------------
// Public hooks
// ---------------------------------------------------------------------------

export function useDuas() {
  return useQuery({
    queryKey: ['duas'],
    queryFn: async () => selectDuas(getContent()),
    staleTime: Infinity,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => selectCategories(getContent()),
    staleTime: Infinity,
  });
}

export function useCollections() {
  return useQuery({
    queryKey: ['collections'],
    queryFn: async () => selectCollections(getContent()),
    staleTime: Infinity,
  });
}
