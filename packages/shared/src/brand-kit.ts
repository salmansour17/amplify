// The brand kit (P1-04): the voice guide, the brand's own guardrails, its visual identity and its
// competitors. One per brand. Shared so the web app edits exactly what the API stores and the
// agents read.

export interface Competitor {
  name: string;
  website: string | null;
  notes: string | null;
}

export interface BrandKit {
  /** How the brand sounds, in a few sentences. */
  voice: string | null;
  /** Habits of the voice: things it does, and things it never does. */
  voiceDo: string[];
  voiceDont: string[];
  /** Words and phrases no draft may contain. The guardrail engine checks every draft. */
  bannedPhrases: string[];
  /** The brand's own rules for every draft, such as "never compare prices with competitors". */
  rules: string[];
  /** The most hashtags a post may carry; empty for no limit beyond the platform's. */
  hashtagLimit: number | null;
  /** Brand colours as #RRGGBB. */
  colors: string[];
  fonts: string[];
  /** How images should look: light, setting, people, what to avoid. */
  imageStyle: string | null;
  competitors: Competitor[];
}

/** How much a kit may hold, so it stays a short, readable prefix for every agent. */
export const BRAND_KIT_LIMITS = {
  voice: 2000,
  listItems: 20,
  itemLength: 200,
  bannedPhrases: 100,
  hashtagLimit: 30,
  colors: 8,
  fonts: 4,
  imageStyle: 1000,
  competitors: 10,
  competitorNotes: 500,
} as const;

export const EMPTY_BRAND_KIT: BrandKit = {
  voice: null,
  voiceDo: [],
  voiceDont: [],
  bannedPhrases: [],
  rules: [],
  hashtagLimit: null,
  colors: [],
  fonts: [],
  imageStyle: null,
  competitors: [],
};

/** A colour as the kit stores it: #RRGGBB. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;
