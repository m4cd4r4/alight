// The shapes of Theory's content data. The words live in content/<page>.ts,
// copied exactly from docs/theory/PAGES.md; nothing here holds a sentence.

export const PAGE_IDS = ["keyboard", "staff", "rhythm", "chords", "fingers"] as const;
export type PageId = (typeof PAGE_IDS)[number];

export interface TheorySection {
  /** `<page>.<section>`, for example "keyboard.middle-c". Never changes once shipped. */
  id: string;
  heading: string;
  /** The `>` lines of PAGES.md, one sentence each. */
  text: readonly string[];
  /** The `Try it:` line, without its label. */
  tryIt?: string;
  /** The `More:` line, without its label. Closed until the reader opens it. */
  more?: string;
  /** `<page>.<section>.pic`. */
  picture: string;
  /** The picture's text alternative. */
  alt: string;
  /** PAGES.md `See also:` (a section id). Held as data; the layout does not show it. */
  seeAlso?: string;
}

export interface TheoryPage {
  id: PageId;
  title: string;
  /** The lead line shown on the index card and under the page title. */
  line: string;
  sections: readonly TheorySection[];
}
