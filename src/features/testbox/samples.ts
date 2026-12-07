/**
 * 📺 TESTBOX: the tests the box shows before the Helper lists them (🎥 TESTVIEW's three, copied with their last game result,
 * 7 Dec 2026). The Helper's list (`GET /testview/tests`, written for 🌉 HELPER2 in handovers/open/testbox.md) replaces these.
 */
import type { TestEntry } from "./types";

export const SAMPLE_TESTS: TestEntry[] = [
 {
  "name": "slide_stairs",
  "script": {
   "title": "Slide down five stairs",
   "lane": "slideslam2",
   "ticks": 40,
   "scene": [
    {
     "from": [
      0,
      0,
      0
     ],
     "to": [
      0,
      5,
      6
     ],
     "block": "minecraft:stone"
    },
    {
     "from": [
      1,
      0,
      0
     ],
     "to": [
      1,
      4,
      6
     ],
     "block": "minecraft:stone"
    },
    {
     "from": [
      2,
      0,
      0
     ],
     "to": [
      2,
      3,
      6
     ],
     "block": "minecraft:stone"
    },
    {
     "from": [
      3,
      0,
      0
     ],
     "to": [
      3,
      2,
      6
     ],
     "block": "minecraft:stone"
    },
    {
     "from": [
      4,
      0,
      0
     ],
     "to": [
      4,
      1,
      6
     ],
     "block": "minecraft:stone"
    },
    {
     "from": [
      5,
      0,
      0
     ],
     "to": [
      9,
      0,
      6
     ],
     "block": "minecraft:stone"
    }
   ],
   "standin": {
    "at": [
     0.5,
     6.05,
     3.5
    ],
    "yaw": -90
   },
   "steps": [
    {
     "from": 2,
     "to": 40,
     "do": "slide",
     "speed": 0.286,
     "until_x": 6.9
    }
   ],
   "checks": [
    {
     "at": "end",
     "what": "never_blocked",
     "why": "going down a step never stops the slide"
    },
    {
     "at": "end",
     "what": "max_air_ticks",
     "value": 1,
     "why": "never off the ground more than a tick"
    },
    {
     "at": "end",
     "what": "x_at_least",
     "value": 6.9,
     "why": "reached the bottom"
    }
   ],
   "camera": {
    "at": [
     3.5,
     5,
     -5
    ],
    "look": [
     3.5,
     2,
     3.5
    ]
   }
  },
  "last": {
   "result": "pass",
   "ran": "gametest",
   "at": "2026-12-07T20:06:11.414087200Z",
   "notes": [
    "tick 40: going down a step never stops the slide - 0 block(s) in the way (ok)",
    "tick 40: never off the ground more than a tick - most air 1 tick(s) (ok)",
    "tick 40: reached the bottom - x 7.11 (ok)"
   ]
  },
  "tries": [
   {
    "try": "Panel > Try tab on this entry, press Watch (or type /lrtest slide_stairs). Stand on open flat ground with room in front of you",
    "expect": "Five stone steps appear 6 blocks in front of you; a mannequin called Stand-in slides down them without stopping; the bar above the hotbar counts the ticks and ends PASS"
   },
   {
    "try": "While it slides press F7, then /lrtest step a few times",
    "expect": "The stand-in stops on the same tick as the world; each step moves it one tick; Esc thaws and it carries on"
   }
  ]
 },
 {
  "name": "web_swing_cow",
  "script": {
   "title": "Web line: grab a cow, swing it round, let go",
   "lane": "webgrab",
   "ticks": 80,
   "scene": [
    {
     "from": [
      0,
      0,
      0
     ],
     "to": [
      8,
      0,
      8
     ],
     "block": "minecraft:stone"
    },
    {
     "from": [
      1,
      1,
      1
     ],
     "to": [
      1,
      6,
      1
     ],
     "block": "minecraft:stone"
    }
   ],
   "standin": {
    "at": [
     1.5,
     7,
     1.5
    ],
    "yaw": -240,
    "hold": "lanternring:web_shooter"
   },
   "mobs": [
    {
     "name": "cow",
     "id": "minecraft:cow",
     "at": [
      1.5,
      7,
      4.5
     ]
    }
   ],
   "steps": [
    {
     "at": 1,
     "do": "grab",
     "mob": "cow"
    },
    {
     "from": 22,
     "to": 27,
     "do": "turn",
     "yaw": 25,
     "pitch": -8,
     "pitch_min": -40
    },
    {
     "at": 28,
     "do": "let_go"
    }
   ],
   "checks": [
    {
     "at": 21,
     "what": "held",
     "mob": "cow",
     "why": "the cow is held on the line"
    },
    {
     "at": 21,
     "what": "reeled_within",
     "mob": "cow",
     "value": 7,
     "why": "the cow is reeled in"
    },
    {
     "at": 28,
     "what": "thrown",
     "mob": "cow",
     "why": "letting go at the end of the swing throws it"
    },
    {
     "at": 28,
     "what": "throw_speed_at_least",
     "value": 2.75,
     "why": "a full swing throws at full speed"
    }
   ],
   "camera": {
    "at": [
     -5,
     9,
     -4
    ],
    "look": [
     2,
     6,
     3
    ]
   }
  },
  "last": {
   "result": "pass",
   "ran": "gametest",
   "at": "2026-12-07T20:06:11.856945400Z",
   "notes": [
    "tick 21: the cow is held on the line - held (ok)",
    "tick 21: the cow is reeled in - 2.97 blocks from the eye (ok)",
    "tick 28: letting go at the end of the swing throws it - thrown (ok)",
    "tick 28: a full swing throws at full speed - speed 2.9 b/t (ok)"
   ]
  },
  "tries": [
   {
    "try": "Press Watch on this entry (or /lrtest web_swing_cow)",
    "expect": "A cow is pulled in on the web line, swung round and thrown far; PASS shows when it is thrown at full speed"
   }
  ]
 },
 {
  "name": "egg_mob_walk",
  "script": {
   "title": "A mob from its spawn egg walks where it is sent (Rage Cat)",
   "lane": "modmobs2",
   "ticks": 120,
   "scene": [
    {
     "from": [
      0,
      0,
      0
     ],
     "to": [
      7,
      0,
      7
     ],
     "block": "minecraft:grass_block"
    }
   ],
   "standin": {
    "at": [
     0.5,
     1,
     7.5
    ],
    "yaw": 180,
    "mode": "creative"
   },
   "mobs": [
    {
     "name": "cat",
     "id": "lanternring:rage_cat",
     "at": [
      1.5,
      1,
      1.5
     ],
     "egg": true
    }
   ],
   "steps": [
    {
     "from": 5,
     "to": 110,
     "do": "mob_walk",
     "mob": "cat",
     "target": [
      6.5,
      1,
      6.5
     ],
     "speed": 1
    }
   ],
   "checks": [
    {
     "at": 4,
     "what": "mob_alive",
     "mob": "cat",
     "why": "the egg made the mob"
    },
    {
     "at": "end",
     "what": "mob_alive",
     "mob": "cat",
     "why": "it lives on"
    },
    {
     "at": "end",
     "what": "mob_moved_at_least",
     "mob": "cat",
     "value": 3,
     "why": "it walks where it is sent"
    }
   ],
   "camera": {
    "at": [
     -4,
     5,
     -4
    ],
    "look": [
     4,
     1,
     4
    ]
   }
  },
  "last": {
   "result": "pass",
   "ran": "gametest",
   "at": "2026-12-07T20:06:11.698071600Z",
   "notes": [
    "tick 4: the egg made the mob - alive (ok)",
    "tick 5: cat at 1.5 1.0 1.5, walking",
    "tick 25: cat at 1.59 1.0 4.58, walking",
    "tick 45: cat at 5.48 1.0 6.41, standing",
    "tick 65: cat at 5.49 1.0 6.43, standing",
    "tick 85: cat at 5.49 1.0 6.43, standing",
    "tick 105: cat at 5.49 1.0 6.43, standing",
    "tick 120: it lives on - alive (ok)",
    "tick 120: it walks where it is sent - moved 6.34 blocks (ok)"
   ]
  },
  "tries": [
   {
    "try": "Press Watch on this entry (or /lrtest egg_mob_walk)",
    "expect": "A Rage Cat comes from its spawn egg on a grass square and walks to the far corner; PASS after 6 seconds"
   }
  ]
 }
];
