// How long each library song really is: its time signature and how many times
// one pass of its chords repeats. pd-library.ts repeats the pass and attaches
// each pass's words from pd-verses.ts.
//
// `metre` is the time signature read from a score of the song (null when no
// score with one was found); `beatsPerBar` is 3 for triple and compound-triple
// metres (3/4, 3/8, 6/8, 9/8, 6/4) and 4 otherwise. `passes` counts the verses of
// the public-domain text at `versesUrl`: for a lyric song only the verses whose
// words ship, for a chords-only song every verse of the text.
//
// Kept free of JSON imports so it runs under `node --test`.

export interface SongForm {
  /** Time signature from a score of the song, or null when none was found. */
  metre: string | null;
  /** Beats per bar used by auto-play and the metronome. */
  beatsPerBar: number;
  /** How many times one pass of the chords plays. */
  passes: number;
  /** Passes that make up one verse of the text (a long verse over a short tune). */
  passesPerVerse?: number;
  /** Name of each part in play order, when the song alternates chorus and verse. */
  sections?: string[];
  /** The printing the verse count and words come from. */
  versesUrl?: string | null;
}

export const SONG_FORMS: Record<string, SongForm> = {
  "twinkle-twinkle": {metre: "4/4", beatsPerBar: 4, passes: 5, versesUrl: "https://en.wikipedia.org/wiki/Twinkle,_Twinkle,_Little_Star"},
  "mary-had-a-little-lamb": {metre: "2/4", beatsPerBar: 4, passes: 6, versesUrl: "https://en.wikipedia.org/wiki/Mary_Had_a_Little_Lamb"},
  "ode-to-joy": {metre: "4/4", beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/The_Hymn_of_Joy"},
  "when-the-saints": {metre: "2/4", beatsPerBar: 4, passes: 9, versesUrl: "https://en.wikipedia.org/wiki/When_the_Saints_Go_Marching_In"},
  "auld-lang-syne": {metre: "4/4", beatsPerBar: 4, passes: 5, versesUrl: "https://en.wikisource.org/wiki/Page:The_poetical_works_of_Robert_Burns.djvu/315"},
  "swing-low": {metre: "4/4", beatsPerBar: 4, passes: 7, sections: ["Chorus","Verse","Chorus","Verse","Chorus","Verse","Chorus"], versesUrl: "https://en.wikipedia.org/wiki/Swing_Low,_Sweet_Chariot"},
  "simple-gifts": {metre: null, beatsPerBar: 4, passes: 2, versesUrl: "https://en.wikipedia.org/wiki/Simple_Gifts"},
  "scarborough-fair": {metre: "3/4", beatsPerBar: 3, passes: 8, versesUrl: "https://en.wikipedia.org/wiki/Scarborough_Fair_(ballad)"},
  "greensleeves": {metre: "6/8", beatsPerBar: 3, passes: 18, versesUrl: "https://en.wikisource.org/wiki/A_Handful_of_Pleasant_Delights/A_new_Courtly_Sonet,_of_the_Lady_Greensleeues"},
  "house-of-the-rising-sun": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/The_House_of_the_Rising_Sun"},
  "silent-night": {metre: "6/8", beatsPerBar: 3, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/Silent_Night"},
  "jingle-bells": {metre: "4/4", beatsPerBar: 4, passes: 2, sections: ["Chorus","Chorus"], versesUrl: "https://en.wikipedia.org/wiki/Jingle_Bells"},
  "jingle-bells-chords": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Jingle_Bells"},
  "joy-to-the-world": {metre: "2/4", beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/Joy_to_the_World"},
  "deck-the-halls": {metre: null, beatsPerBar: 4, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/Deck_the_Halls"},
  "we-wish-merry-christmas": {metre: null, beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikisource.org/wiki/We_Wish_You_a_Merry_Christmas"},
  "hark-the-herald": {metre: "4/4", beatsPerBar: 4, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/Hark!_The_Herald_Angels_Sing"},
  "oh-susanna": {metre: "2/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikisource.org/wiki/Oh!_Susanna_(1848)"},
  "shenandoah": {metre: null, beatsPerBar: 4, passes: 1, versesUrl: "https://www.gutenberg.org/ebooks/20774"},
  "home-on-the-range": {metre: null, beatsPerBar: 4, passes: 7, versesUrl: "https://en.wikipedia.org/wiki/Home_on_the_Range"},
  "waltzing-matilda": {metre: "4/4", beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/Waltzing_Matilda"},
  "michael-row-the-boat": {metre: "4/4", beatsPerBar: 4, passes: 11, versesUrl: "https://en.wikipedia.org/wiki/Michael,_Row_the_Boat_Ashore"},
  "kumbaya": {metre: null, beatsPerBar: 4, passes: 5, versesUrl: "https://en.wikipedia.org/wiki/Kumbaya"},
  "old-macdonald": {metre: null, beatsPerBar: 4, passes: 7, versesUrl: "https://archive.org/details/tommystunescompr00nett"},
  "row-row-row": {metre: "6/8", beatsPerBar: 3, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Row,_Row,_Row_Your_Boat"},
  "eine-kleine-nachtmusik": {metre: "4/4", beatsPerBar: 4, passes: 1},
  "brahms-lullaby": {metre: "3/4", beatsPerBar: 3, passes: 2, versesUrl: "https://en.wikipedia.org/wiki/Wiegenlied_(Brahms)"},
  "vivaldi-spring": {metre: null, beatsPerBar: 4, passes: 1},
  "jesu-joy": {metre: "9/8", beatsPerBar: 3, passes: 1},
  "itsy-bitsy-spider": {metre: "6/8", beatsPerBar: 3, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Itsy_Bitsy_Spider"},
  "london-bridge": {metre: "2/4", beatsPerBar: 4, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/London_Bridge_Is_Falling_Down"},
  "pop-goes-the-weasel": {metre: "6/8", beatsPerBar: 3, passes: 5, versesUrl: "https://en.wikipedia.org/wiki/Pop_Goes_the_Weasel"},
  "this-old-man": {metre: null, beatsPerBar: 4, passes: 10, versesUrl: "https://en.wikipedia.org/wiki/This_Old_Man"},
  "bingo": {metre: null, beatsPerBar: 4, passes: 6, versesUrl: "https://en.wikipedia.org/wiki/Bingo_(folk_song)"},
  "hush-little-baby": {metre: null, beatsPerBar: 4, passes: 8, versesUrl: "https://en.wikipedia.org/wiki/Hush,_Little_Baby"},
  "rock-a-bye-baby": {metre: "6/8", beatsPerBar: 3, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Rock-a-bye_Baby"},
  "water-is-wide": {metre: null, beatsPerBar: 4, passes: 8, versesUrl: "https://en.wikisource.org/wiki/The_Water_is_Wide_(Alan_Sim_3)"},
  "red-river-valley": {metre: "4/4", beatsPerBar: 4, passes: 2, versesUrl: "https://en.wikipedia.org/wiki/Red_River_Valley_(song)"},
  "clementine": {metre: "3/4", beatsPerBar: 3, passes: 7, versesUrl: "https://en.wikisource.org/wiki/College_Songs/Oh_My_Darling_Clementine"},
  "my-bonnie": {metre: "3/4", beatsPerBar: 3, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/My_Bonnie_Lies_over_the_Ocean"},
  "coming-round-the-mountain": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/She%27ll_Be_Coming_%27Round_the_Mountain"},
  "drunken-sailor": {metre: null, beatsPerBar: 4, passes: 6, versesUrl: "https://www.gutenberg.org/ebooks/20774"},
  "danny-boy": {metre: "4/4", beatsPerBar: 4, passes: 4, passesPerVerse: 2, versesUrl: "https://en.wikipedia.org/wiki/Danny_Boy"},
  "loch-lomond": {metre: null, beatsPerBar: 4, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/The_Bonnie_Banks_o%27_Loch_Lomond"},
  "what-a-friend": {metre: null, beatsPerBar: 4, passes: 6, passesPerVerse: 2, versesUrl: "https://en.wikisource.org/wiki/Page:The_Army_and_Navy_Hymnal.djvu/122"},
  "go-tell-it": {metre: null, beatsPerBar: 4, passes: 7, sections: ["Chorus","Verse","Chorus","Verse","Chorus","Verse","Chorus"], versesUrl: "https://hymnary.org/text/while_shepherds_kept_their_watching"},
  "this-little-light": {metre: null, beatsPerBar: 4, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/This_Little_Light_of_Mine"},
  "whole-world": {metre: null, beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/He%27s_Got_the_Whole_World_in_His_Hands"},
  "joshua-jericho": {metre: null, beatsPerBar: 4, passes: 1, versesUrl: "https://web.archive.org/web/20111202085351/http://www.negrospirituals.com/news-song/joshua_fit_de_battle_of_jerico.htm"},
  "be-thou-my-vision": {metre: "3/4", beatsPerBar: 3, passes: 5, versesUrl: "https://en.wikipedia.org/wiki/Be_Thou_My_Vision"},
  "o-come-all-ye-faithful": {metre: "4/4", beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/O_Come,_All_Ye_Faithful"},
  "the-first-noel": {metre: "3/4", beatsPerBar: 3, passes: 6, versesUrl: "https://en.wikisource.org/wiki/The_First_Nowell"},
  "away-in-a-manger": {metre: "3/4", beatsPerBar: 3, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/Away_in_a_Manger"},
  "god-rest-ye": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/God_Rest_Ye_Merry,_Gentlemen"},
  "good-king-wenceslas": {metre: "4/4", beatsPerBar: 4, passes: 5, versesUrl: "https://www.mutopiaproject.org/ftp/Anonymous/GoodKingWenceslas/GoodKingWenceslas.ly"},
  "we-three-kings": {metre: "3/8", beatsPerBar: 3, passes: 5, versesUrl: "https://en.wikipedia.org/wiki/We_Three_Kings"},
  "o-christmas-tree": {metre: "3/4", beatsPerBar: 3, passes: 3, versesUrl: "https://en.wikipedia.org/wiki/O_Tannenbaum"},
  "carol-of-the-bells": {metre: "3/4", beatsPerBar: 3, passes: 1},
  "when-johnny": {metre: null, beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/When_Johnny_Comes_Marching_Home"},
  "battle-hymn": {metre: null, beatsPerBar: 4, passes: 5, versesUrl: "https://en.wikisource.org/wiki/Page:Battle_Hymn_of_the_Republic.jpg"},
  "barbara-allen": {metre: null, beatsPerBar: 4, passes: 15, versesUrl: "https://en.wikipedia.org/wiki/Barbara_Allen_(song)"},
  "wayfaring-stranger": {metre: null, beatsPerBar: 4, passes: 4, versesUrl: "https://godtube.com/popular-hymns/wayfaring-stranger/"},
  "on-top-of-old-smoky": {metre: "3/4", beatsPerBar: 3, passes: 12, versesUrl: "https://archive.org/details/journalofamefolk28ameruoft"},
  "frankie-and-johnny": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Frankie_and_Johnny_(song)"},
  "blow-the-man-down": {metre: null, beatsPerBar: 4, passes: 7, versesUrl: "https://www.gutenberg.org/ebooks/20774"},
  "frere-jacques": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Fr%C3%A8re_Jacques"},
  "sakura-sakura": {metre: "4/4", beatsPerBar: 4, passes: 1, versesUrl: "https://en.wikipedia.org/wiki/Sakura_Sakura"},
  "dona-nobis-pacem": {metre: null, beatsPerBar: 4, passes: 1, versesUrl: "https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/dona_nobis_pacem.htm"},
  "down-in-the-valley": {metre: "3/4", beatsPerBar: 3, passes: 9, versesUrl: "https://archive.org/details/americansongbag00sandb"},
  "angels-we-have-heard-on-high": {metre: "4/4", beatsPerBar: 4, passes: 4, versesUrl: "https://en.wikipedia.org/wiki/Angels_We_Have_Heard_on_High"},
  "nobody-knows-the-trouble-ive-seen": {metre: null, beatsPerBar: 4, passes: 5, versesUrl: "https://en.wikipedia.org/wiki/Nobody_Knows_the_Trouble_I%27ve_Seen"},
  "go-down-moses": {metre: null, beatsPerBar: 4, passes: 6, versesUrl: "https://archive.org/details/jubile00mars"},
  "polly-wolly-doodle": {metre: null, beatsPerBar: 4, passes: 6, versesUrl: "https://en.wikisource.org/wiki/Polly_Wolly_Doodle"},
  "handel-sarabande": {metre: null, beatsPerBar: 4, passes: 1},
  "sonata-facile-k545": {metre: "4/4", beatsPerBar: 4, passes: 1},
  "surprise-symphony": {metre: "2/4", beatsPerBar: 4, passes: 1},
  "symphony-40": {metre: "2/2", beatsPerBar: 4, passes: 1},
  "traumerei": {metre: "4/4", beatsPerBar: 4, passes: 1},
  "morning-mood": {metre: "6/8", beatsPerBar: 3, passes: 1},
  "mountain-king": {metre: "4/4", beatsPerBar: 4, passes: 1},
  "standchen": {metre: null, beatsPerBar: 4, passes: 1},
  "spring-song": {metre: null, beatsPerBar: 4, passes: 1},
  "gymnopedie-1": {metre: "3/4", beatsPerBar: 3, passes: 1},
  "the-swan": {metre: "6/4", beatsPerBar: 3, passes: 1},
  "new-world-largo": {metre: "4/4", beatsPerBar: 4, passes: 1},
  "swan-lake": {metre: null, beatsPerBar: 4, passes: 1},
  "amazing-grace": {metre: "3/4", beatsPerBar: 3, passes: 6, versesUrl: "https://en.wikipedia.org/wiki/Amazing_Grace"},
};
