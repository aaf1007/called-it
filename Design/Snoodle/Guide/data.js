// Refresh with node build.mjs.
const guide = {
  "tokens": {
    "colors": {
      "paper": "#ffffff",
      "ink": "#293243",
      "secondary": "#70798a",
      "line": "#e8ebef",
      "wordmark": "#eb5a34",
      "sky": "#189ef6",
      "deep": "#1382d1",
      "streak": "#bc560d",
      "heart": "#ff526d",
      "heartText": "#ce315a",
      "wall": "#ffefcf",
      "strongStreak": "#914006",
      "strongHeart": "#ac1d45",
      "track": "#e9edf1",
      "progress": "#57cc79",
      "progressEdge": "#20b278",
      "disabledEdge": "#dbe0e6",
      "disabledText": "#8191a0",
      "pick": "#e1f4ff",
      "pickEdge": "#54bdfa",
      "pickText": "#097ec0",
      "activeTab": "#e3f5ff",
      "activeEdge": "#b6e8ff",
      "activeText": "#117cbb",
      "strongText": "#475467",
      "strongEdge": "#536781",
      "focus": "#154a86"
    },
    "activities": {
      "question": {
        "surface": "#e2f4ff",
        "edge": "#c4e7ff",
        "action": "#149ff3",
        "lip": "#0d7bca",
        "caption": "#187db9",
        "strongAction": "#08679d",
        "strongLip": "#064571",
        "strongCaption": "#095684"
      },
      "note": {
        "surface": "#fff1d6",
        "edge": "#ffdfac",
        "action": "#ff9042",
        "lip": "#e56a26",
        "caption": "#ad531c",
        "strongAction": "#a3440e",
        "strongLip": "#7a2f0b",
        "strongCaption": "#863608"
      },
      "game": {
        "surface": "#eee9ff",
        "edge": "#dfd6ff",
        "action": "#8f70f6",
        "lip": "#6a49ce",
        "caption": "#7852c7",
        "strongAction": "#6642be",
        "strongLip": "#48269a",
        "strongCaption": "#53359b"
      },
      "done": {
        "surface": "#e0f8e9",
        "edge": "#c5edd8",
        "action": "#28ba79",
        "lip": "#17975a",
        "caption": "#1b8954",
        "strongAction": "#10734b",
        "strongLip": "#085235",
        "strongCaption": "#0a5d3b"
      }
    },
    "type": {
      "wordmark": {
        "family": "Fredoka",
        "size": 35,
        "weight": 656,
        "line": 1,
        "tracking": -1.15
      },
      "title": {
        "family": "Fredoka",
        "size": 28,
        "weight": 630,
        "line": 1.1,
        "tracking": -0.6
      },
      "prompt": {
        "family": "Nunito",
        "size": 22.5,
        "weight": 920,
        "line": 1.1,
        "tracking": -0.68
      },
      "row": {
        "family": "Nunito",
        "size": 18,
        "weight": 920,
        "line": 1.23,
        "tracking": -0.35
      },
      "body": {
        "family": "Nunito",
        "size": 17,
        "weight": 800,
        "line": 1.23,
        "tracking": -0.25
      },
      "detail": {
        "family": "Nunito",
        "size": 14.5,
        "weight": 750,
        "line": 1.23,
        "tracking": -0.16
      },
      "caption": {
        "family": "Nunito",
        "size": 14,
        "weight": 900,
        "line": 1.23,
        "tracking": 0
      },
      "action": {
        "family": "Nunito",
        "size": 16,
        "weight": 955,
        "line": 1.23,
        "tracking": 0.78
      },
      "tab": {
        "family": "Nunito",
        "size": 12,
        "weight": 825,
        "line": 1.23,
        "tracking": -0.1
      }
    },
    "layout": {
      "pageWidth": 390,
      "pageHeight": 844,
      "sceneHeight": 320,
      "sheetTop": 292,
      "gutter": 20,
      "barHeight": 92,
      "target": 44,
      "stroke": 2,
      "sheetRadius": 30,
      "cardRadius": 23,
      "rowRadius": 21,
      "tileRadius": 16,
      "buttonRadius": 15,
      "buttonHeight": 50,
      "shortButton": 46,
      "buttonLip": 5,
      "press": 4,
      "cardLip": 3,
      "cardMin": 171,
      "cardInset": 16,
      "promptMin": 75,
      "heroIcon": 69,
      "rowMin": 77,
      "tile": 50,
      "rowIcon": 37,
      "navIcon": 32,
      "trackHeight": 11,
      "trackGap": 4,
      "choiceMin": 135,
      "choiceRadius": 22
    },
    "space": {
      "tiny": 4,
      "small": 8,
      "compact": 12,
      "regular": 16,
      "page": 20,
      "section": 24,
      "large": 32
    },
    "motion": {
      "press": 100,
      "rowPress": 120,
      "toast": 180,
      "pulse": 360,
      "rise": 370,
      "burst": 440,
      "float": 1500,
      "bob": 2400,
      "blink": 4200,
      "cloud": 18000
    }
  },
  "screens": {
    "Home": "Start with the pair. Lead with one personalized activity and keep the other two within reach.",
    "Journey": "Show the same three moments as a path. Give the next stop a ring, finished stops a check and the chest a lock.",
    "Pick": "Ask for one decision at a time. Pick first, predict second. Keep each person’s answer private until both finish.",
    "Reveal": "Celebrate the pair. Name who chose what, then show the shared reward. A different answer is a conversation starter.",
    "Notes": "Use objects that hint at what’s inside. Keep the words of a private note inside its folder.",
    "Closet": "Show who is trying something on. Preview at full size and distinguish owned, wearing and available items in words.",
    "Streak": "Make the week easy to scan. Recognize showing up together and give the pair a way back to their journey."
  },
  "inspiration": {
    "IMG_1841": [
      "Closet",
      "A large character preview above a compact collection. Let each outfit keep its own color."
    ],
    "IMG_1842": [
      "Weekly rhythm",
      "Keep seven days readable at a glance. Pair each completed day with a visible check."
    ],
    "IMG_1843": [
      "Progress",
      "Put the important number first. Give each summary a single next step."
    ],
    "IMG_1844": [
      "Color and shape",
      "Use distinctive silhouettes to separate types of activity, even at a small size."
    ],
    "IMG_1845": [
      "Notes",
      "Let illustrated contents peek out of folders. Keep the label and count on the front."
    ],
    "IMG_1846": [
      "Home",
      "Give the characters a place to live. Keep tasks on a clear surface below the scene."
    ],
    "IMG_1847": [
      "Milestones",
      "Let the characters carry the feeling of a reveal. Keep the message short and specific."
    ],
    "IMG_1848": [
      "Expressions",
      "Build a range of poses around one recognizable silhouette. Repeat the same press behavior across actions."
    ],
    "IMG_1849": [
      "Journey",
      "Use a winding route, a distinct current stop and a clear reward. Simplify to a progress bar during a turn."
    ]
  },
  "art": [
    "home",
    "play",
    "question",
    "map",
    "closet",
    "flame",
    "heart",
    "mail",
    "gift",
    "chest",
    "open",
    "notes",
    "star",
    "beach",
    "cabin",
    "city",
    "park",
    "tea",
    "movie",
    "pet",
    "flower",
    "mapPin",
    "dog-everyday",
    "dog-daisy",
    "dog-berry-bow",
    "dog-explorer",
    "dog-blue-sky",
    "dog-royal",
    "cat-everyday",
    "cat-daisy",
    "cat-berry-bow",
    "cat-explorer",
    "cat-blue-sky",
    "cat-royal",
    "pair-open",
    "pair-happy",
    "pair-wink",
    "pair-nap",
    "apartment",
    "journey",
    "sunrise",
    "your-turn",
    "their-turn"
  ]
};
