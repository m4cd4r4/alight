// Genre buckets for the library picker, so the ~95-song shelf reads as grouped
// sections instead of one flat list (UX audit). Keyed by entry id; an id with no
// entry falls into "More" so a new song is never silently dropped. A unit test
// (genres.test.ts) asserts every shipped song is categorised, so "More" stays
// empty until someone adds a song without classifying it.

export const GENRE_ORDER = [
  "Children's",
  "Classical",
  "Folk & traditional",
  "Carols",
  "Hymns & spirituals",
  "More",
] as const;

export type Genre = (typeof GENRE_ORDER)[number];

const GENRE_BY_ID: Record<string, Genre> = {
  // Hymns & spirituals
  "amazing-grace": "Hymns & spirituals",
  "swing-low": "Hymns & spirituals",
  "when-the-saints": "Hymns & spirituals",
  "michael-row-the-boat": "Hymns & spirituals",
  kumbaya: "Hymns & spirituals",
  "what-a-friend": "Hymns & spirituals",
  "go-tell-it": "Hymns & spirituals",
  "this-little-light": "Hymns & spirituals",
  "whole-world": "Hymns & spirituals",
  "joshua-jericho": "Hymns & spirituals",
  "be-thou-my-vision": "Hymns & spirituals",
  "battle-hymn": "Hymns & spirituals",
  "wayfaring-stranger": "Hymns & spirituals",
  "dona-nobis-pacem": "Hymns & spirituals",
  "nobody-knows-the-trouble-ive-seen": "Hymns & spirituals",
  "go-down-moses": "Hymns & spirituals",

  // Classical
  "ode-to-joy": "Classical",
  "pachelbels-canon": "Classical",
  "bach-prelude-c": "Classical",
  "bach-minuet-g": "Classical",
  "eine-kleine-nachtmusik": "Classical",
  "fur-elise": "Classical",
  "moonlight-sonata": "Classical",
  "brahms-lullaby": "Classical",
  "vivaldi-spring": "Classical",
  "jesu-joy": "Classical",
  "handel-sarabande": "Classical",
  "air-on-the-g-string": "Classical",
  "pathetique-2nd-mvt": "Classical",
  "sonata-facile-k545": "Classical",
  "surprise-symphony": "Classical",
  "symphony-40": "Classical",
  traumerei: "Classical",
  "morning-mood": "Classical",
  "mountain-king": "Classical",
  standchen: "Classical",
  "spring-song": "Classical",
  "gymnopedie-1": "Classical",
  "the-swan": "Classical",
  "new-world-largo": "Classical",
  "swan-lake": "Classical",
  "polovtsian-dance": "Classical",
  "largo-al-factotum": "Classical",
  "clementi-sonatina-g": "Classical",
  "rachmaninoff-concerto-2": "Classical",
  "galop-infernal": "Classical",
  "symphony-5": "Classical",
  "faure-pavane": "Classical",
  "string-quartet-k575": "Classical",
  "dance-of-the-hours": "Classical",

  // Folk & traditional
  "auld-lang-syne": "Folk & traditional",
  "simple-gifts": "Folk & traditional",
  "scarborough-fair": "Folk & traditional",
  greensleeves: "Folk & traditional",
  "house-of-the-rising-sun": "Folk & traditional",
  "oh-susanna": "Folk & traditional",
  shenandoah: "Folk & traditional",
  "home-on-the-range": "Folk & traditional",
  "waltzing-matilda": "Folk & traditional",
  "water-is-wide": "Folk & traditional",
  "red-river-valley": "Folk & traditional",
  clementine: "Folk & traditional",
  "my-bonnie": "Folk & traditional",
  "coming-round-the-mountain": "Folk & traditional",
  "drunken-sailor": "Folk & traditional",
  "danny-boy": "Folk & traditional",
  "loch-lomond": "Folk & traditional",
  "when-johnny": "Folk & traditional",
  "barbara-allen": "Folk & traditional",
  "on-top-of-old-smoky": "Folk & traditional",
  "frankie-and-johnny": "Folk & traditional",
  "blow-the-man-down": "Folk & traditional",
  "sakura-sakura": "Folk & traditional",
  "down-in-the-valley": "Folk & traditional",
  "polly-wolly-doodle": "Folk & traditional",

  // Carols
  "silent-night": "Carols",
  "jingle-bells": "Carols",
  "jingle-bells-chords": "Carols",
  "joy-to-the-world": "Carols",
  "deck-the-halls": "Carols",
  "we-wish-merry-christmas": "Carols",
  "hark-the-herald": "Carols",
  "o-come-all-ye-faithful": "Carols",
  "the-first-noel": "Carols",
  "away-in-a-manger": "Carols",
  "god-rest-ye": "Carols",
  "good-king-wenceslas": "Carols",
  "we-three-kings": "Carols",
  "o-christmas-tree": "Carols",
  "carol-of-the-bells": "Carols",
  "angels-we-have-heard-on-high": "Carols",

  // Children's
  "twinkle-twinkle": "Children's",
  "mary-had-a-little-lamb": "Children's",
  "old-macdonald": "Children's",
  "row-row-row": "Children's",
  "itsy-bitsy-spider": "Children's",
  "london-bridge": "Children's",
  "pop-goes-the-weasel": "Children's",
  "this-old-man": "Children's",
  bingo: "Children's",
  "hush-little-baby": "Children's",
  "rock-a-bye-baby": "Children's",
  "frere-jacques": "Children's",
};

export function genreOf(id: string): Genre {
  return GENRE_BY_ID[id] ?? "More";
}

// A cross-cutting "popular in games & film" shelf for the V2 Home. Research #4:
// game/screen music is the new beginner repertoire and "the song you already
// know" is the strongest retention lever. These are all public-domain classical
// pieces genuinely ubiquitous in games, film and TV (Mountain King, Fur Elise,
// Morning Mood...), so the row ships today with zero new chord data and zero
// licensing exposure; a modern game-soundtrack pass (Minecraft/Zelda, chords
// only) is deferred to a dedicated content slice. Ordered by kid recognisability.
// Every id must resolve in the library (asserted in a test).
export const GAMES_FILM_SONG_IDS: string[] = [
  "mountain-king",
  "fur-elise",
  "morning-mood",
  "moonlight-sonata",
  "gymnopedie-1",
  "vivaldi-spring",
  "the-swan",
  "eine-kleine-nachtmusik",
];

// A curated "just for kids" shelf: nursery rhymes a young child already knows,
// then a few gentle, universally-loved tunes. Ordered by appeal, not genre.
// Every id must resolve in the library (asserted in a test).
export const KIDS_SONG_IDS: string[] = [
  "twinkle-twinkle",
  "old-macdonald",
  "mary-had-a-little-lamb",
  "row-row-row",
  "itsy-bitsy-spider",
  "london-bridge",
  "bingo",
  "this-old-man",
  "pop-goes-the-weasel",
  "frere-jacques",
  "hush-little-baby",
  "rock-a-bye-baby",
  "amazing-grace",
  "ode-to-joy",
  "jingle-bells",
  "brahms-lullaby",
];

/** Name of the "Tunes you already know" section, on Home and in the Load picker. */
export const TUNES_YOU_KNOW_LABEL = "Tunes you already know";

export interface TuneYouKnow {
  /** Library id of the classical piece taught. It also stays in its own genre. */
  id: string;
  /** Title of the modern song that reused the melody (a text nod only). */
  title: string;
  /** Artist of the modern song. */
  artist: string;
  /** Evidence for the pairing. Not displayed. */
  source: string;
}

// Public-domain classical pieces whose melody a modern song reused, in display
// order. The app teaches the classical score only; the modern song is named in a
// line of text and nothing else of it ships. Every id must resolve in the
// library (asserted in a test).
export const TUNES_YOU_KNOW: TuneYouKnow[] = [
  { id: "pachelbels-canon", title: "Memories", artist: "Maroon 5", source: "https://en.wikipedia.org/wiki/Memories_(Maroon_5_song)" },
  { id: "largo-al-factotum", title: "Grace Kelly", artist: "Mika", source: "https://en.wikipedia.org/wiki/Grace_Kelly_(Mika_song)" },
  { id: "fur-elise", title: "I Can", artist: "Nas", source: "https://en.wikipedia.org/wiki/I_Can_(Nas_song)" },
  { id: "clementi-sonatina-g", title: "A Groovy Kind of Love", artist: "Phil Collins", source: "https://en.wikipedia.org/wiki/A_Groovy_Kind_of_Love" },
  { id: "rachmaninoff-concerto-2", title: "All by Myself", artist: "Eric Carmen", source: "https://en.wikipedia.org/wiki/All_by_Myself" },
  { id: "pathetique-2nd-mvt", title: "This Night", artist: "Billy Joel", source: "https://en.wikipedia.org/wiki/This_Night_(Billy_Joel_song)" },
  { id: "galop-infernal", title: "Can Can", artist: "Bad Manners", source: "https://en.wikipedia.org/wiki/Can_Can_(Bad_Manners_song)" },
  { id: "symphony-5", title: "A Fifth of Beethoven", artist: "Walter Murphy", source: "https://en.wikipedia.org/wiki/A_Fifth_of_Beethoven" },
  { id: "faure-pavane", title: "Little Me", artist: "Little Mix", source: "https://en.wikipedia.org/wiki/Little_Me_(song)" },
  { id: "string-quartet-k575", title: "Mozart's House", artist: "Clean Bandit", source: "https://en.wikipedia.org/wiki/Mozart%27s_House" },
  { id: "bach-prelude-c", title: "Blue", artist: "Zayn", source: "https://en.wikipedia.org/wiki/Blue_(Zayn_song)" },
  { id: "air-on-the-g-string", title: "Everything's Gonna Be Alright", artist: "Sweetbox", source: "https://en.wikipedia.org/wiki/Everything%27s_Gonna_Be_Alright_(Sweetbox_song)" },
  { id: "dance-of-the-hours", title: "Hello Muddah, Hello Fadduh!", artist: "Allan Sherman", source: "https://en.wikipedia.org/wiki/Hello_Muddah,_Hello_Fadduh" },
  { id: "bach-minuet-g", title: "A Lover's Concerto", artist: "The Toys", source: "https://en.wikipedia.org/wiki/Minuets_in_G_major_and_G_minor" },
  { id: "polovtsian-dance", title: "Stranger in Paradise", artist: "Tony Bennett", source: "https://en.wikipedia.org/wiki/Stranger_in_Paradise" },
];

/** The one nod line a "Tunes you already know" card shows. */
export function knownFromLine(tune: Pick<TuneYouKnow, "title" | "artist">): string {
  return `You may know it from: ${tune.title} by ${tune.artist}`;
}
