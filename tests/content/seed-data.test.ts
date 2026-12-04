import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

// The seed file exports its data and writes to Firestore only when it runs
// as a command, so it is safe to load here.
const require = createRequire(import.meta.url);

interface SourceReference {
  book: string;
  number: string;
}

interface SeedDua {
  id: number;
  titleEn: string;
  source: string;
  sourceReference: SourceReference[] | null;
  reviewStatus: string;
  xpValue: number;
}

interface SeedJourney {
  id: number;
  name: string;
  dailyXp: number;
  isPremium: boolean;
}

interface SeedJourneyDua {
  journeyId: number;
  duaId: number;
}

const { duas, journeys, journeyDuas } = require('../../scripts/seed-firestore.cjs') as {
  duas: SeedDua[];
  journeys: SeedJourney[];
  journeyDuas: SeedJourneyDua[];
};

describe('seed content', () => {
  it("each journey's dailyXp equals the sum of its duas' xpValue", () => {
    for (const journey of journeys) {
      const sum = journeyDuas
        .filter((jd) => jd.journeyId === journey.id)
        .reduce((total, jd) => {
          const dua = duas.find((d) => d.id === jd.duaId);
          expect(dua, `journey ${journey.name} points at dua ${jd.duaId}`).toBeDefined();
          return total + (dua?.xpValue ?? 0);
        }, 0);
      expect(sum, journey.name).toBe(journey.dailyXp);
    }
  });

  it('every dua has a review status and a source reference field', () => {
    for (const dua of duas) {
      expect(['unreviewed', 'source-checked', 'reviewed'], dua.titleEn).toContain(dua.reviewStatus);
      expect(dua, dua.titleEn).toHaveProperty('sourceReference');
    }
  });

  it('a source reference only repeats what the source text says', () => {
    for (const dua of duas) {
      for (const ref of dua.sourceReference ?? []) {
        expect(dua.source, dua.titleEn).toContain(`${ref.book} ${ref.number}`);
      }
    }
  });

  it('no journey is premium (the product is free)', () => {
    expect(journeys.filter((j) => j.isPremium)).toEqual([]);
  });
});
