// Public-domain lyric lines for the built-in library, keyed by song id. Each
// line is tagged with the chord index ("at") it begins on; pd-library.ts merges
// them onto each song. A song appears here only when its lyric text has a
// recorded public-domain printing (docs/library/SOURCES.md); every other song
// ships as chords only, and library-sources.test.ts fails if that is not so.

export const PD_LYRICS: Record<string, { text: string; at: number }[]> = {
  "twinkle-twinkle": [
    {
      "text": "Twinkle, twinkle, little star,",
      "at": 0
    },
    {
      "text": "how I wonder what you are.",
      "at": 4
    },
    {
      "text": "Up above the world so high,",
      "at": 8
    },
    {
      "text": "like a diamond in the sky.",
      "at": 11
    }
  ],
  "mary-had-a-little-lamb": [
    {
      "text": "Mary had a little lamb,",
      "at": 0
    },
    {
      "text": "little lamb, little lamb,",
      "at": 2
    },
    {
      "text": "its fleece was white as snow.",
      "at": 6
    }
  ],
  "auld-lang-syne": [
    {
      "text": "Should auld acquaintance be forgot,",
      "at": 0
    },
    {
      "text": "and never brought to mind?",
      "at": 2
    },
    {
      "text": "Should auld acquaintance be forgot,",
      "at": 4
    },
    {
      "text": "and days of auld lang syne?",
      "at": 6
    }
  ],
  "silent-night": [
    {
      "text": "Silent night, holy night,",
      "at": 0
    },
    {
      "text": "all is calm, all is bright,",
      "at": 3
    },
    {
      "text": "round yon virgin mother and child,",
      "at": 6
    },
    {
      "text": "holy infant so tender and mild,",
      "at": 8
    },
    {
      "text": "sleep in heavenly peace,",
      "at": 10
    },
    {
      "text": "sleep in heavenly peace.",
      "at": 12
    }
  ],
  "jingle-bells": [
    {
      "text": "Jingle bells, jingle bells,",
      "at": 0
    },
    {
      "text": "jingle all the way!",
      "at": 2
    },
    {
      "text": "Oh what fun it is to ride",
      "at": 4
    },
    {
      "text": "in a one-horse open sleigh!",
      "at": 6
    }
  ],
  "jingle-bells-chords": [
    {
      "text": "Jingle bells, jingle bells,",
      "at": 0
    },
    {
      "text": "jingle all the way!",
      "at": 2
    },
    {
      "text": "Oh what fun it is to ride",
      "at": 4
    },
    {
      "text": "in a one-horse open sleigh!",
      "at": 6
    },
    {
      "text": "Jingle bells, jingle bells,",
      "at": 8
    },
    {
      "text": "jingle all the way!",
      "at": 10
    },
    {
      "text": "Oh what fun it is to ride",
      "at": 12
    },
    {
      "text": "in a one-horse open sleigh!",
      "at": 14
    }
  ],
  "ode-to-joy": [
    {
      "text": "Joyful, joyful, we adore thee",
      "at": 0
    },
    {
      "text": "God of glory, Lord of love",
      "at": 2
    },
    {
      "text": "Hearts unfold like flowers before thee",
      "at": 4
    },
    {
      "text": "Opening to the sun above",
      "at": 6
    },
    {
      "text": "Melt the clouds of sin and sadness",
      "at": 8
    },
    {
      "text": "Drive the dark of doubt away",
      "at": 10
    },
    {
      "text": "Giver of immortal gladness",
      "at": 12
    },
    {
      "text": "Fill us with the light of day",
      "at": 14
    }
  ],
  "swing-low": [
    {
      "text": "Swing low, sweet chariot",
      "at": 0
    },
    {
      "text": "Coming for to carry me home",
      "at": 2
    },
    {
      "text": "Swing low, sweet chariot",
      "at": 4
    },
    {
      "text": "Coming for to carry me home",
      "at": 6
    }
  ],
  "simple-gifts": [
    {
      "text": "'Tis the gift to be simple, 'tis the gift to be free",
      "at": 0
    },
    {
      "text": "'Tis the gift to come down where we ought to be",
      "at": 2
    },
    {
      "text": "And when we find ourselves in the place just right",
      "at": 4
    },
    {
      "text": "'Twill be in the valley of love and delight",
      "at": 6
    }
  ],
  "scarborough-fair": [
    {
      "text": "O, where are you going? To Scarborough Fair?",
      "at": 0
    },
    {
      "text": "Savoury, sage, rosemary and thyme,",
      "at": 2
    },
    {
      "text": "Remember me to a lass that lives there,",
      "at": 4
    },
    {
      "text": "For she was once a true love of mine.",
      "at": 6
    }
  ],
  "greensleeves": [
    {
      "text": "Alas my love, ye do me wrong,",
      "at": 0
    },
    {
      "text": "To cast me off discourteously:",
      "at": 2
    },
    {
      "text": "And I have loved you so long,",
      "at": 4
    },
    {
      "text": "Delighting in your company.",
      "at": 6
    },
    {
      "text": "Greensleeves was all my joy,",
      "at": 8
    },
    {
      "text": "Greensleeves was my delight:",
      "at": 9
    },
    {
      "text": "Greensleeves was my heart of gold,",
      "at": 10
    },
    {
      "text": "And who but Lady Greensleeves.",
      "at": 11
    }
  ],
  "joy-to-the-world": [
    {
      "text": "Joy to the world, the Lord is come",
      "at": 0
    },
    {
      "text": "Let earth receive her King",
      "at": 2
    },
    {
      "text": "Let every heart prepare Him room",
      "at": 3
    },
    {
      "text": "And heaven and nature sing",
      "at": 5
    },
    {
      "text": "And heaven and nature sing",
      "at": 6
    }
  ],
  "deck-the-halls": [
    {
      "text": "Deck the halls with boughs of holly",
      "at": 0
    },
    {
      "text": "Fa la la la la, la la la la",
      "at": 2
    },
    {
      "text": "'Tis the season to be jolly",
      "at": 4
    },
    {
      "text": "Fa la la la la, la la la la",
      "at": 6
    },
    {
      "text": "Don we now our gay apparel",
      "at": 7
    },
    {
      "text": "Fa la la, la la la, la la la",
      "at": 8
    }
  ],
  "hark-the-herald": [
    {
      "text": "Hark the herald angels sing",
      "at": 0
    },
    {
      "text": "Glory to the newborn King",
      "at": 2
    },
    {
      "text": "Peace on earth and mercy mild",
      "at": 4
    },
    {
      "text": "God and sinners reconciled",
      "at": 6
    },
    {
      "text": "Joyful all ye nations rise",
      "at": 7
    },
    {
      "text": "Join the triumph of the skies",
      "at": 9
    }
  ],
  "oh-susanna": [
    {
      "text": "I come from Alabama with my banjo on my knee",
      "at": 0
    },
    {
      "text": "I'm going to Louisiana, my true love for to see",
      "at": 2
    },
    {
      "text": "Oh Susanna, oh don't you cry for me",
      "at": 4
    },
    {
      "text": "For I come from Alabama with my banjo on my knee",
      "at": 6
    }
  ],
  "shenandoah": [
    {
      "text": "Oh Shenandoah, I long to hear you,",
      "at": 0
    },
    {
      "text": "Away, you rolling river,",
      "at": 2
    },
    {
      "text": "Oh Shenandoah, I long to hear you,",
      "at": 4
    },
    {
      "text": "Away, I'm bound away,",
      "at": 6
    },
    {
      "text": "'Cross the wide Missouri.",
      "at": 7
    }
  ],
  "home-on-the-range": [
    {
      "text": "Oh, give me a home where the buffalo roam,",
      "at": 0
    },
    {
      "text": "Where the deer and the antelope play,",
      "at": 2
    },
    {
      "text": "Where seldom is heard a discouraging word,",
      "at": 4
    },
    {
      "text": "And the skies are not cloudy all day.",
      "at": 6
    }
  ],
  "waltzing-matilda": [
    {
      "text": "Once a jolly swagman camped by a billabong,",
      "at": 0
    },
    {
      "text": "Under the shade of a coolibah tree,",
      "at": 2
    },
    {
      "text": "And he sang as he watched and waited till his billy boiled,",
      "at": 4
    },
    {
      "text": "\"You'll come a-waltzing Matilda with me.\"",
      "at": 7
    }
  ],
  "michael-row-the-boat": [
    {
      "text": "Michael row the boat ashore, Hallelujah!",
      "at": 0
    },
    {
      "text": "Michael boat a gospel boat, Hallelujah!",
      "at": 3
    }
  ],
  "row-row-row": [
    {
      "text": "Row, row, row your boat, gently down the stream,",
      "at": 0
    },
    {
      "text": "Merrily, merrily, merrily, merrily,",
      "at": 2
    },
    {
      "text": "Life is but a dream.",
      "at": 3
    }
  ],
  "london-bridge": [
    {
      "text": "London Bridge is falling down, falling down, falling down,",
      "at": 0
    },
    {
      "text": "London Bridge is falling down,",
      "at": 2
    },
    {
      "text": "My fair lady.",
      "at": 4
    }
  ],
  "bingo": [
    {
      "text": "There was a farmer had a dog,",
      "at": 0
    },
    {
      "text": "And Bingo was his name-o.",
      "at": 2
    },
    {
      "text": "B-I-N-G-O, B-I-N-G-O, B-I-N-G-O,",
      "at": 4
    },
    {
      "text": "And Bingo was his name-o.",
      "at": 6
    }
  ],
  "rock-a-bye-baby": [
    {
      "text": "Rock-a-bye baby, on the treetop,",
      "at": 0
    },
    {
      "text": "When the wind blows, the cradle will rock;",
      "at": 2
    },
    {
      "text": "When the bough breaks, the cradle will fall,",
      "at": 5
    },
    {
      "text": "And down will come baby, cradle and all.",
      "at": 7
    }
  ],
  "water-is-wide": [
    {
      "text": "The water is wide, I cannot get o'er,",
      "at": 0
    },
    {
      "text": "And neither have I wings to fly,",
      "at": 2
    },
    {
      "text": "O, go and get me some little boat,",
      "at": 4
    },
    {
      "text": "To carry o'er my true love and I.",
      "at": 6
    }
  ],
  "clementine": [
    {
      "text": "In a cavern, in a canyon, excavating for a mine,",
      "at": 0
    },
    {
      "text": "Dwelt a miner, forty-niner, and his daughter Clementine.",
      "at": 2
    },
    {
      "text": "Oh my darling, oh my darling, oh my darling Clementine,",
      "at": 4
    },
    {
      "text": "You are lost and gone forever, dreadful sorry, Clementine.",
      "at": 5
    }
  ],
  "my-bonnie": [
    {
      "text": "My Bonnie lies over the ocean,",
      "at": 0
    },
    {
      "text": "My Bonnie lies over the sea,",
      "at": 2
    },
    {
      "text": "My Bonnie lies over the ocean,",
      "at": 4
    },
    {
      "text": "Oh bring back my Bonnie to me.",
      "at": 6
    },
    {
      "text": "Bring back, bring back, oh bring back my Bonnie to me, to me.",
      "at": 8
    }
  ],
  "drunken-sailor": [
    {
      "text": "What shall we do with the drunken sailor,",
      "at": 0
    },
    {
      "text": "What shall we do with the drunken sailor,",
      "at": 1
    },
    {
      "text": "What shall we do with the drunken sailor,",
      "at": 2
    },
    {
      "text": "Early in the morning.",
      "at": 3
    }
  ],
  "danny-boy": [
    {
      "text": "Oh Danny boy, the pipes, the pipes are calling,",
      "at": 0
    },
    {
      "text": "From glen to glen, and down the mountain side,",
      "at": 2
    },
    {
      "text": "The summer's gone, and all the roses falling,",
      "at": 3
    },
    {
      "text": "It's you, it's you must go and I must bide.",
      "at": 5
    }
  ],
  "loch-lomond": [
    {
      "text": "By yon bonnie banks and by yon bonnie braes,",
      "at": 0
    },
    {
      "text": "Where the sun shines bright on Loch Lomond,",
      "at": 2
    },
    {
      "text": "Where me and my true love were ever wont to gae,",
      "at": 4
    },
    {
      "text": "On the bonnie, bonnie banks o' Loch Lomond.",
      "at": 6
    }
  ],
  "what-a-friend": [
    {
      "text": "What a friend we have in Jesus,",
      "at": 0
    },
    {
      "text": "All our sins and griefs to bear!",
      "at": 2
    },
    {
      "text": "What a privilege to carry",
      "at": 4
    },
    {
      "text": "Everything to God in prayer.",
      "at": 6
    }
  ],
  "go-tell-it": [
    {
      "text": "Go, tell it on the mountain,",
      "at": 0
    },
    {
      "text": "Over the hills and everywhere;",
      "at": 1
    },
    {
      "text": "Go, tell it on the mountain",
      "at": 2
    },
    {
      "text": "That Jesus Christ is born.",
      "at": 3
    }
  ],
  "joshua-jericho": [
    {
      "text": "Joshua fit the battle of Jericho,",
      "at": 0
    },
    {
      "text": "Jericho, Jericho,",
      "at": 1
    },
    {
      "text": "Joshua fit the battle of Jericho,",
      "at": 2
    },
    {
      "text": "And the walls came tumbling down.",
      "at": 3
    }
  ],
  "be-thou-my-vision": [
    {
      "text": "Be thou my vision, O Lord of my heart,",
      "at": 0
    },
    {
      "text": "Naught be all else to me, save that thou art;",
      "at": 2
    },
    {
      "text": "Thou my best thought, by day or by night,",
      "at": 4
    },
    {
      "text": "Waking or sleeping, thy presence my light.",
      "at": 6
    }
  ],
  "o-come-all-ye-faithful": [
    {
      "text": "O come, all ye faithful, joyful and triumphant,",
      "at": 0
    },
    {
      "text": "O come ye, O come ye to Bethlehem;",
      "at": 2
    },
    {
      "text": "Come and behold him, born the King of angels;",
      "at": 4
    },
    {
      "text": "O come, let us adore him,",
      "at": 6
    },
    {
      "text": "O come, let us adore him, Christ the Lord.",
      "at": 7
    }
  ],
  "the-first-noel": [
    {
      "text": "The first Noel the angel did say",
      "at": 0
    },
    {
      "text": "Was to certain poor shepherds in fields as they lay;",
      "at": 2
    },
    {
      "text": "In fields where they lay keeping their sheep,",
      "at": 4
    },
    {
      "text": "On a cold winter's night that was so deep.",
      "at": 5
    }
  ],
  "away-in-a-manger": [
    {
      "text": "Away in a manger, no crib for a bed,",
      "at": 0
    },
    {
      "text": "The little Lord Jesus laid down his sweet head;",
      "at": 2
    },
    {
      "text": "The stars in the bright sky looked down where he lay,",
      "at": 4
    },
    {
      "text": "The little Lord Jesus asleep on the hay.",
      "at": 6
    }
  ],
  "god-rest-ye": [
    {
      "text": "God rest ye merry, gentlemen, let nothing you dismay,",
      "at": 0
    },
    {
      "text": "Remember Christ our Saviour was born on Christmas Day,",
      "at": 2
    },
    {
      "text": "To save us all from Satan's power when we were gone astray;",
      "at": 4
    },
    {
      "text": "O tidings of comfort and joy, comfort and joy,",
      "at": 6
    },
    {
      "text": "O tidings of comfort and joy.",
      "at": 7
    }
  ],
  "good-king-wenceslas": [
    {
      "text": "Good King Wenceslas looked out on the feast of Stephen,",
      "at": 0
    },
    {
      "text": "When the snow lay round about, deep and crisp and even;",
      "at": 2
    },
    {
      "text": "Brightly shone the moon that night, though the frost was cruel,",
      "at": 4
    },
    {
      "text": "When a poor man came in sight, gathering winter fuel.",
      "at": 6
    }
  ],
  "we-three-kings": [
    {
      "text": "We three kings of Orient are,",
      "at": 0
    },
    {
      "text": "Bearing gifts we traverse afar,",
      "at": 2
    },
    {
      "text": "Field and fountain, moor and mountain,",
      "at": 4
    },
    {
      "text": "Following yonder star.",
      "at": 6
    },
    {
      "text": "O star of wonder, star of night,",
      "at": 7
    },
    {
      "text": "Guide us to thy perfect light.",
      "at": 9
    }
  ],
  "when-johnny": [
    {
      "text": "When Johnny comes marching home again, hurrah, hurrah,",
      "at": 0
    },
    {
      "text": "We'll give him a hearty welcome then, hurrah, hurrah,",
      "at": 2
    },
    {
      "text": "The men will cheer, the boys will shout,",
      "at": 4
    },
    {
      "text": "The ladies they will all turn out,",
      "at": 5
    },
    {
      "text": "And we'll all feel gay when Johnny comes marching home.",
      "at": 7
    }
  ],
  "battle-hymn": [
    {
      "text": "Mine eyes have seen the glory of the coming of the Lord,",
      "at": 0
    },
    {
      "text": "He is trampling out the vintage where the grapes of wrath are stored,",
      "at": 2
    },
    {
      "text": "He hath loosed the fateful lightning of his terrible swift sword,",
      "at": 4
    },
    {
      "text": "His truth is marching on.",
      "at": 6
    },
    {
      "text": "Glory, glory, hallelujah! Glory, glory, hallelujah!",
      "at": 7
    },
    {
      "text": "His truth is marching on.",
      "at": 10
    }
  ],
  "barbara-allen": [
    {
      "text": "In Scarlet Town, where I was bound,",
      "at": 0
    },
    {
      "text": "There was a fair maid dwelling,",
      "at": 2
    },
    {
      "text": "Whom I had chosen to be my own,",
      "at": 4
    },
    {
      "text": "And her name it was Barbara Allen.",
      "at": 6
    }
  ],
  "wayfaring-stranger": [
    {
      "text": "I'm just a poor wayfaring stranger,",
      "at": 0
    },
    {
      "text": "I'm travelling through this world below;",
      "at": 2
    },
    {
      "text": "There is no sickness, toil, nor danger,",
      "at": 4
    },
    {
      "text": "In that bright world to which I go.",
      "at": 6
    }
  ],
  "on-top-of-old-smoky": [
    {
      "text": "On the top of old Smoky",
      "at": 0
    },
    {
      "text": "All covered in snow",
      "at": 2
    },
    {
      "text": "I lost my true lover",
      "at": 4
    },
    {
      "text": "By sparking too slow.",
      "at": 6
    }
  ],
  "frere-jacques": [
    {
      "text": "Frère Jacques, Frère Jacques,",
      "at": 0
    },
    {
      "text": "Dormez-vous? Dormez-vous?",
      "at": 2
    },
    {
      "text": "Sonnez les matines, sonnez les matines,",
      "at": 4
    },
    {
      "text": "Din, din, don! Din, din, don!",
      "at": 6
    }
  ],
  "sakura-sakura": [
    {
      "text": "Sakura, sakura, yayoi no sora wa,",
      "at": 0
    },
    {
      "text": "Mi-watasu kagiri, kasumi ka kumo ka,",
      "at": 2
    },
    {
      "text": "Nioi zo izuru, iza ya, iza ya,",
      "at": 5
    },
    {
      "text": "Mi ni yukan.",
      "at": 7
    }
  ],
  "dona-nobis-pacem": [
    {
      "text": "Dona nobis pacem, pacem,",
      "at": 0
    },
    {
      "text": "Dona nobis pacem.",
      "at": 3
    },
    {
      "text": "Dona nobis pacem,",
      "at": 4
    },
    {
      "text": "Dona nobis pacem.",
      "at": 9
    }
  ],
  "angels-we-have-heard-on-high": [
    {
      "text": "Angels we have heard on high,",
      "at": 0
    },
    {
      "text": "Sweetly singing o'er the plains,",
      "at": 2
    },
    {
      "text": "And the mountains in reply,",
      "at": 4
    },
    {
      "text": "Echoing their joyous strains.",
      "at": 6
    },
    {
      "text": "Gloria in excelsis Deo,",
      "at": 8
    }
  ],
  "nobody-knows-the-trouble-ive-seen": [
    {
      "text": "Nobody knows the trouble I've seen",
      "at": 0
    },
    {
      "text": "Nobody knows my sorrow",
      "at": 2
    },
    {
      "text": "Nobody knows the trouble I've seen",
      "at": 4
    },
    {
      "text": "Glory hallelujah!",
      "at": 6
    }
  ],
  "go-down-moses": [
    {
      "text": "When Israel was in Egypt's land,",
      "at": 0
    },
    {
      "text": "Let my people go.",
      "at": 2
    },
    {
      "text": "Oppressed so hard they could not stand,",
      "at": 4
    },
    {
      "text": "Let my people go.",
      "at": 6
    }
  ],
  "polly-wolly-doodle": [
    {
      "text": "Oh, I went down South for to see my Sal,",
      "at": 0
    },
    {
      "text": "Sing Polly wolly doodle all the day.",
      "at": 2
    },
    {
      "text": "My Sal she is a spunky gal,",
      "at": 4
    },
    {
      "text": "Sing Polly wolly doodle all the day.",
      "at": 6
    }
  ]
};
