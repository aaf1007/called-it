const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const svg = (body, v = "0 0 64 64", cn = "") =>
  `<svg class="${cn}" viewBox="${v}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const E = (x, y, rx, c, ry = rx) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const R = (x, y, w, h, r, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const P = (d, c) => `<path d="${d}" fill="${c}"/>`;
const L = (d, c, w = 2) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const G = (x, y, body, s = 1, a = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${body}</g>`;
const cls = (id, b) => '<g class="' + id + '">' + b + "</g>";
const sym = (x, y, b) => G(x, y, b) + G(x, y, b, "-1 1");
const W = "#fff",
  cream = "#fffbeb",
  ink = "#28354b",
  dark = "#26333c",
  blush = "#ff9287",
  coral = "#ff546c",
  gold = "#ffcc38";
const shine = (x, y, z = 1, c = W) =>
  G(x, y, P("M0-11Q1-1 9 0Q1 1 0 11Q-1 1-9 0Q-1-1 0-11Z", c), z);
const heart = (x, y, z = 1, c = coral, a = 0) =>
  G(
    x,
    y,
    P(
      "M0-7C-7-17-22-10-18 2C-16 8-6 15-2 18Q0 19 2 18C10 12 21 5 18-4C16-13 5-15 0-7Z",
      c,
    ),
    z,
    a,
  );
const gem = (x, y, z = 1, a = 0) =>
  G(
    x,
    y,
    heart(0, 2, 1, "#d9285a") +
      heart(0, 0) +
      P("M-17 2Q-9 16 9 9Q5 13 0 17Q-9 11-17 2", "#ed355d") +
      L("M-13-3Q-11-8-7-7", "#ffbdbe", 3.7),
    z,
    a,
  );
const daisy = (x, y, z = 1, c = W, b = "#ffbb38") =>
  G(
    x,
    y,
    many(6, (i) => G(0, 0, E(0, -6, 3.8, c, 5), 1, i * 60)) + E(0, 0, 4.6, b),
    z,
  );
const star = (x, y, z = 1, c = "#ffc52e", a = 0) =>
  G(
    x,
    y,
    P(
      "M-3-15Q0-21 3-15L7-7L16-6Q21-5 17-1L11 5L13 14Q14 19 9 17L0 12L-9 17Q-14 19-13 14L-11 5L-17-1Q-21-5-16-6L-7-7Z",
      c,
    ),
    z,
    a,
  );
const flame =
  P(
    "M30 2C36-1 49 22 47 26Q52 25 54 20C67 38 57 61 32 61S-2 36 15 18Q15 26 20 25Q19 13 30 2",
    "#ff862e",
  ) +
  P(
    "M15 18Q12 33 24 33C32 36 30 20 34 17C46 29 56 29 54 20C63 38 54 59 33 59C13 59 2 39 15 18",
    "#ffab16",
  ) +
  P(
    "M33 29C36 37 47 40 45 50Q43 61 32 61Q18 61 18 48Q17 43 22 39L24 44Q30 42 33 29",
    "#ffe761",
  ) +
  L("M25 15l4-6", "#ffbb5c", 4);
const gamepad = G(
  32,
  31,
  P(
    "M-27-4Q-25-15-15-15H15Q25-15 27-4L31 15C32 25 20 28 14 18L10 12H-10L-14 18C-20 28-32 25-31 15Z",
    "#5640c6",
  ) +
    P(
      "M-26-8Q-24-18-14-18H14Q24-18 26-8L30 11C32 19 22 25 15 15L10 9H-10L-15 15C-22 25-32 19-30 11Z",
      "#9275fa",
    ) +
    L("M-20-12q2-2 6-2H4", "#b9a8ff", 3) +
    L("M-20-3h12M-14-9V3", W, 4.6) +
    E(11, 0, 3.8, "#ffde58") +
    E(19, -6, 3.7, "#ff98a3"),
  0.95,
  -7,
);
const mail = G(
  32,
  33,
  R(-27, -19, 54, 42, 7, "#ee7e37") +
    R(-27, -21, 54, 40, 7, "#ffc352") +
    P("M-26 16L-3-2H3L26 16Q25 19 19 19H-19Q-24 19-26 16Z", "#ffda7d") +
    P("M-27-13Q-27-21-20-21H20Q27-21 27-13L4 4Q0 7-4 4Z", "#fff2ca") +
    gem(0, 1, 0.57),
  1,
  -9,
);
const gift = (l = "#8057ed", r = "#a188ff", t = "#ffde5e") =>
  sym(
    32,
    17,
    P("M-2 5Q-23-2-16-11Q-9-20 0-3Z", t) +
      P("M-3 1Q-15 0-12-7Q-9-10-3 1", "#f39743"),
  ) +
  R(9, 25, 46, 34, 5, l) +
  R(9, 28, 46, 26, 4, r) +
  R(9, 25, 46, 11, 0, l) +
  R(5, 17, 54, 14, 4, r) +
  R(8, 19, 20, 3, 2, "#ffffff60") +
  R(26, 17, 12, 42, 1, t) +
  R(26, 31, 12, 5, 0, "#ffab4d") +
  gem(32, 22, 0.44);
const chest = (open = false) =>
  G(
    0,
    open ? 3 : 0,
    R(6, 22, 52, 35, 7, "#ce6334") +
      R(6, 21, 52, 31, 5, "#ffab20") +
      R(12, 21, 40, 30, 3, "#e88027") +
      R(12, 45, 40, 6, 0, "#d2682d") +
      L("M9 40h46", "#c85c27", 2) +
      R(6, 21, 52, 13, 5, "#873a32") +
      G(
        0,
        open ? -11 : 0,
        R(5, 9, 54, 23, 9, "#ffc931") +
          R(14, 9, 36, 23, 5, "#ff932d") +
          R(14, 20, 36, 6, 0, "#f08222") +
          R(5, 24, 54, 7, 0, "#ffdf57") +
          L("M9 17q1-5 5-5h29", "#ffe47a", 3),
      ) +
      R(4, 32, 56, 6, 1, "#ffcd29") +
      R(21, 26, 22, 20, 5, "#aa4727") +
      R(21, 24, 22, 20, 5, "#ffed72") +
      heart(32, 33, 0.46, "#e34450") +
      (open ? star(31, 8, 0.74) + shine(47, 4, 0.59) : ""),
  );
const hut =
  P("M9 28H55V53Q55 58 50 58H14Q9 58 9 53Z", "#f5aa42") +
  P("M12 23L32 9L52 23V54H12Z", "#ffdb7c") +
  R(43, 8, 9, 16, 3, "#de5038") +
  L("M6 29L32 7L58 29", "#d94e38", 10) +
  L("M6 26L32 5L58 26", "#ff774d", 9) +
  R(24, 37, 16, 21, 7, "#a15435") +
  R(24, 45, 16, 13, 0, "#a15435") +
  E(36, 48, 1.6, "#ffe376") +
  heart(32, 26, 0.47, W);
const mapIcon =
  P("M4 14L23 7L43 14L60 7V49L43 57L23 50L4 57Z", "#53bd72") +
  P("M4 14L23 7V50L4 57Z", "#8adf73") +
  P("M43 14L60 7V49L43 57Z", "#9ce477") +
  P("M4 43L23 33L43 42L60 31V43L43 51L23 44L4 53Z", "#70d8ff") +
  P("M35 18C33 0 61-1 61 16Q61 24 48 37Q38 28 35 18Z", "#ff5f56") +
  E(48, 16, 5, W);
const shirt =
  P(
    "M20 7L4 19Q0 22 3 26L10 35L17 31V53Q17 57 21 57H43Q47 57 47 53V31L54 35L61 26Q64 22 60 19L44 7Q32 17 20 7",
    "#4684d8",
  ) +
  P(
    "M20 7L4 18L11 30L17 26V49Q17 52 21 52H43Q47 52 47 49V26L53 30L60 18L44 7Q32 17 20 7",
    "#68b9ff",
  ) +
  P("M20 7Q32 14 44 7Q41 19 32 19Q23 19 20 7", "#3975be") +
  star(32, 33, 0.56, "#ffe55a");
const question = G(
  0,
  0,
  R(24, 23, 38, 30, 13, "#e76191") +
    P("M44 47L58 60L55 39", "#e76191") +
    R(24, 20, 38, 30, 13, "#ff8baf") +
    heart(46, 37, 0.49, W) +
    R(2, 7, 43, 35, 15, "#238ed5") +
    P("M10 32L7 51L27 37", "#238ed5") +
    R(2, 4, 43, 34, 15, "#51c2ff") +
    L("M17 17Q18 12 24 12C32 12 33 19 27 21Q23 22 23 25", W, 4.4) +
    E(23, 31, 2.5, W),
);
const note = G(
  0,
  0,
  P(
    "M11 13Q14 6 20 6H54Q59 6 59 10V51Q59 58 54 58H15Q8 58 8 51V14Z",
    "#d48333",
  ) +
    R(7, 5, 45, 49, 6, "#ffbc42") +
    R(12, 5, 37, 45, 4, "#fff0bc") +
    L("M6 16H14M6 28H14M6 40H14", "#cf7836", 5) +
    heart(32, 25, 0.68, "#ff7078") +
    L("M22 41H40", "#efb85d", 3),
);
const drawings = {
  home: hut,
  play: gamepad,
  question,
  map: mapIcon,
  closet: shirt,
  flame,
  heart: gem(32, 30, 1.5),
  mail,
  gift: gift(),
  chest: chest(),
  open: chest(true),
  notes: note,
  star: star(32, 32, 1.56),
};
const art = (id, c = "") => svg(drawings[id] || "", "0 0 64 64", c);
const outfits = [
  ["Everyday", 0, "#e8f5ff"],
  ["Daisy", 0, "#fff4be"],
  ["Berry bow", 15, "#ffe1ea"],
  ["Explorer", 25, "#dcf5e6"],
  ["Blue sky", 30, "#e0eeff"],
  ["Royal", 45, "#f1e6ff"],
];
function hat(i) {
  switch (i) {
    case 1:
      return G(28, -37, daisy(0, 0, 1.43, W, "#ffae24"), 1, 12);
    case 2:
      return G(
        23,
        -38,
        sym(
          0,
          0,
          P("M0-3Q13-15 16-10Q20-2 16 9Q15 14 0 4Z", "#ff5376") +
            P("M0 0L9-3V4Z", "#db3659"),
        ) + E(0, 0, 6, "#ff8d9f"),
        1,
        16,
      );
    case 3:
      return G(
        -4,
        -32,
        R(-31, -14, 62, 20, 9, "#4ea763") +
          E(0, -10, 26, "#69c174", 15) +
          R(-48, 0, 96, 10, 5, "#438b48") +
          R(-31, -5, 62, 7, 2, "#b67037") +
          daisy(18, -5, 0.7),
      );
    case 4:
      return G(
        -1,
        -44,
        E(0, 2, 30, "#439ee9", 13) +
          R(-35, 5, 67, 9, 4, "#2678ce") +
          R(-5, -17, 9, 9, 4, "#2678ce") +
          star(10, 0, 0.42, W),
        1,
        -9,
      );
    case 5:
      return G(
        0,
        -40,
        P("M-22-15L-10-6L0-23L10-6L22-15L18 3H-19Z", "#ffc227") +
          R(-20, 0, 40, 7, 3, "#ffda33") +
          gem(0, -3, 0.37) +
          sym(0, 0, E(-21, -16, 3, "#ffd145")) +
          E(0, -22, 3, "#ffdb42"),
        1,
        -4,
      );
    default:
      return "";
  }
}
const coat = ["#fffaf0", "#ffad49"];
function face(i, mood = "open", look = 0) {
  const fur = coat[i],
    brown = "#804933";
  const ears = i
    ? sym(
        0,
        0,
        P("M9-29L34-49Q38-52 40-46L46-11Z", fur) +
          P("M19-28L35-40L39-19Z", "#ff8770"),
      )
    : "";
  const head = P(
    "M-47 2C-47-23-30-39-2-39C29-39 47-24 47 3Q53 34 4 35Q-50 37-47 2Z",
    fur,
  );
  const marks = i
    ? L("M-12-34l3 9M0-35v12M12-34l-3 9", "#f58632", 5.8) +
      sym(0, 0, L("M44 0l-6 2M44 9L40 9", "#ee7c26", 4)) +
      E(0, -37, 11, cream, 3)
    : G(-6, -36, E(1, -1, 10, fur, 5), 1, 29) +
      E(6, -36, 10, fur, 5) +
      sym(
        0,
        0,
        G(
          43,
          -7,
          P("M-7-19Q-7-31 9-21Q23-9 15 12Q12 20 2 21Q-9 21-7 6Z", brown) +
            P("M12-7Q17 5 8 14Q2 18-2 17Q8 25 15 13Q21 1 12-7", "#693a30"),
          1,
          -7,
        ),
      );
  const eyes = many(2, (j) => {
    const closed =
      ["happy", "nap"].includes(mood) || (mood === "wink" && i === j);
    const x = 16 * (2 * j - 1);
    return G(
      x,
      -1,
      closed
        ? L(mood === "nap" ? "M-6 0Q0 8 6 0" : "M-6 2Q0-7 6 2", dark, 4.25)
        : cls("blink", E(0, 0, 6.35, "#322733", 8) + E(1.6, -3, 2.18, W)),
    );
  });
  const smile =
    mood === "nap"
      ? E(0, 14, 3.2, brown)
      : mood === "happy" || mood === "wink"
        ? P("M-8 9H8C8 23-8 23-8 9Z", "#48293a") +
          P("M-6 15Q0 11 6 15Q0 23-6 15Z", "#ff828b")
        : L("M-6 11Q-3 15 0 10Q3 15 6 11", "#493039", 2.7);
  return (
    ears +
    head +
    marks +
    sym(0, 0, E(-27, 10, 7, "#ff9385", 4.4)) +
    eyes +
    smile +
    E(0, 6, i ? 4.2 : 6.1, i ? "#ad5136" : "#352631", i ? 3.2 : 4.4) +
    hat(look)
  );
}
function animal(i, mood, look = 0) {
  const c = coat[i],
    s = i ? 1 : -1;
  return G(
    0,
    0,
    (i
      ? L("M21-5Q54-1 47-27", "#f28d31", 15) + L("M47-26l1 4", "#ffb344", 15)
      : L("M-20-4Q-44 0-46-18", "#fffbef", 14)) +
      E(0, -18, 32, c, 29) +
      E(0, -14, 22, i ? "#ffe0a6" : "#f9ebb9", 20) +
      sym(0, 0, E(17, 0, 13, i ? "#ffb445" : "#fff5d5", 10)) +
      G(s * 11, -12, E(0, 0, 12, c, 15), 1, -s * 12) +
      G(0, -56, cls("bob", face(i, mood, look)), 1, -s * 6),
  );
}
function duo(looks = [0, 0], mood = "open") {
  return (
    G(-40, 0, animal(0, mood, looks[0])) +
    G(40, 0, animal(1, mood === "open" ? "happy" : mood, looks[1])) +
    G(0, -13, cls("beat", gem(0, 0, 1.27))) +
    E(-21, -11, 10, coat[0], 9) +
    E(21, -11, 10, coat[1], 9)
  );
}
const faceSVG = (i, mood, look = 0) =>
  svg(face(i, mood, look), "-63 -66 126 108");
const duoSVG = (looks, mood) =>
  svg(E(0, 3, 90, "#19384713", 8) + duo(looks, mood), "-107 -124 214 140");
const cloud = (x, y, s) =>
  G(
    x,
    y,
    P(
      "M-60 0Q-60-10-38-9Q-30-30-11-23C-4-54 40-45 41-17Q69-20 74 0Z",
      "#fffef3",
    ),
    s,
  );
function room(looks = [0, 0], mood = "open") {
  const blue = "#8ad9ff",
    wall = "#ffefcf",
    beam = "#fff8ec",
    frame = "#eeaf64";
  const arch = "M75 223V160A120 67 0 0 1 315 160V223Z";
  const sky =
    '<defs><clipPath id="bay"><path d="' +
    arch +
    '"/></clipPath></defs><g clip-path="url(#bay)">' +
    R(67, 80, 260, 149, 1, blue) +
    E(248, 124, 23, "#fff38e") +
    cls(
      "cloud",
      cloud(112, 134, 0.52) + cloud(259, 148, 0.69) + cloud(198, 115, 0.28),
    ) +
    P(
      "M71 179Q119 123 187 168Q226 187 262 161Q302 134 339 158V229H66Z",
      "#66c3bc",
    ) +
    R(50, 174, 280, 60, 0, "#53bdde") +
    P("M285 153Q296 172 349 169V201H248Q263 196 285 153Z", "#40a696") +
    L("M92 184h18m49 6h34m44-5h25", beam, 3) +
    P("M79 100l32-17h33L76 162zM76 177l88-95h10L76 190z", "#ffffff25") +
    L("M193 83V198M74 158H315", beam, 8) +
    "</g>";
  const hills =
    L(arch, "#eabb7d", 19) +
    L(arch, beam, 13) +
    sky +
    R(57, 209, 273, 12, 6, "#ffcb84");
  const shelf = G(
    355,
    159,
    G(
      0,
      0,
      R(-25, -30, 50, 59, 7, "#e5ad72") +
        R(-25, -33, 50, 59, 7, "#fffaf0") +
        R(-20, -28, 40, 49, 3, "#ffd6b8") +
        heart(0, -5, 0.74, "#ff7663"),
      1,
      7,
    ) +
      R(-29, 74, 69, 42, 8, "#d5814b") +
      R(-33, 69, 77, 10, 5, "#ecac60") +
      R(-7, 56, 39, 13, 4, "#8992ff") +
      R(-9, 47, 36, 10, 3, "#fffaf4") +
      G(
        -1,
        40,
        E(0, -3, 14, "#7fc466", 18) +
          R(-13, 0, 26, 28, 7, "#ffa079") +
          R(-16, -2, 32, 8, 3, "#ffbe8f"),
      ),
  );
  const foliage = G(
    29,
    241,
    L("M0 7Q0-58-10-83M0-10Q4-42 15-66", "#4da268", 4) +
      G(-10, -61, P("M0 0Q-23-11-19-45Q14-37 0 0", "#73c564"), 1, -9) +
      G(
        2,
        -33,
        P("M0 0Q-21-19 18-44Q27-15 0 0", "#4bad68") +
          P("M2 0Q-36 0-38-32Q-16-33 2 0", "#88cf5d"),
      ) +
      R(-23, -11, 45, 54, 12, "#cf8963") +
      R(-28, -18, 55, 15, 7, "#f0a664"),
  );
  const couch =
    E(196, 298, 155, "#d0a06a", 11) +
    R(63, 187, 264, 102, 34, "#ff9672") +
    R(59, 183, 270, 90, 30, "#ffb590") +
    R(67, 193, 256, 91, 21, "#ff9d6d") +
    G(
      93,
      227,
      R(-26, -31, 53, 67, 12, "#5ac4ac") + L("M-8-30V32M7-30V32", "#9cdebd", 6),
      1,
      -20,
    ) +
    G(
      292,
      230,
      R(-28, -29, 56, 62, 13, "#ffda68") + daisy(3, -3, 1.35, "#fff4d2"),
      1,
      20,
    ) +
    R(47, 247, 296, 61, 17, "#e27e54") +
    R(50, 246, 290, 41, 17, "#ffb380") +
    sym(
      194,
      0,
      R(-155, 232, 46, 73, 15, "#fa8c68") +
        R(-155, 229, 46, 26, 13, "#ffc198") +
        R(-155, 237, 46, 22, 11, "#ffa478"),
    ) +
    E(195, 273, 112, "#d8744f", 11);
  return svg(
    R(0, 0, 390, 340, 0, wall) +
      R(0, 262, 390, 80, 0, "#f3c082") +
      R(0, 253, 390, 10, 0, "#face98") +
      hills +
      shelf +
      foliage +
      couch +
      G(195, 266, duo(looks, mood), 1.15) +
      G(
        193,
        142,
        cls(
          "hearts",
          gem(0, 0, 0.76, 8) +
            heart(-20, 9, 0.32, "#ff7b84", -16) +
            shine(18, -5, 0.45) +
            shine(-13, -14, 0.38),
        ),
      ) +
      shine(72, 169, 0.65) +
      shine(305, 215, 0.52) +
      shine(104, 128, 0.44),
    "0 0 390 320",
    "roomArt",
  );
}
function tree(x, y, s = 1, type = 0) {
  const co = [
    ["#239778", "#53c762", "#95dd5d"],
    ["#14876f", "#30b686", "#63d57c"],
    ["#f77f3f", "#ffa838", "#ffdf56"],
  ][type];
  return G(
    x,
    y,
    E(1, 0, 25, "#2789553b", 7) +
      R(-5, -37, 10, 38, 5, "#a36737") +
      (type === 1
        ? P(
            "M0-84Q-8-84-17-64L-11-62L-24-44Q-27-39-15-39L-29-23Q-30-15-2-15Q26-15 28-22L14-40Q26-40 22-46L10-63Q20-63 14-71Q6-84 0-84Z",
            co[0],
          ) +
          P("M-26-26L-12-41L9-44L23-25Q16-21 6-24Q-4-17-15-24Z", co[1]) +
          P("M-20-48L-8-63L3-72L18-50Q8-46 3-50Q-6-38-20-48Z", co[1]) +
          P("M-17-65Q-1-103 16-65Q9-59 3-64Q-6-57-17-65Z", co[2])
        : E(0, -38, 26, co[0], 28) +
          E(0, -46, 26, co[1], 27) +
          E(-4, -55, 21, co[2], 18) +
          E(-18, -46, 8, co[2]) +
          E(-10, -63, 6, "#ffffff55", 3) +
          E(8, -46, 2.9, co[2])) +
      (type === 2 ? "" : L("M0-7V-20L-6-25M0-14L5-18", "#67442440", 2)),
    s,
  );
}
let srand = 87;
const rr = (limit) =>
  ((srand = (srand * 16807) % 2147483647) * limit) / 2147483647;
const mound = (x, y, s) =>
  G(
    x,
    y,
    E(-22, 0, 17, "#2eb480", 12) +
      E(0, -5, 24, "#2eb480", 18) +
      E(26, 0, 15, "#2eb480", 12) +
      P(
        "M-39-3Q-29-17-20-10Q-9-35 13-24Q21-20 22-12Q37-17 41 0Q22-5 20 3Q9-4-5 0Q-7-6-17 0Q-31-7-39-3",
        "#70d679",
      ) +
      E(2, -19, 8, "#b4ec7d", 3),
    s,
  );
const rock = (x, y, s) =>
  G(
    x,
    y,
    E(0, 4, 18, "#409ebe80", 5) +
      P("M-14 5L-9-8L3-15L15-5L14 5Z", "#7797ab") +
      P("M-14 4L-9-10L4-15L9-10L-2-6L-5 3Z", "#abd4d5") +
      L("M-13 6h26", W, 2),
    s,
  );
function landscape() {
  srand = 9;
  let g =
    R(0, 0, 390, 755, 0, "#58cbf6") +
    R(0, 0, 390, 198, 0, "#a3e7ff") +
    E(74, 143, 32, "#fff5af") +
    cloud(21, 139, 0.66) +
    cloud(294, 117, 0.56) +
    cloud(353, 150, 0.87) +
    P(
      "M0 204V189Q30 156 58 179Q85 147 126 184Q159 176 178 202M310 202Q353 163 396 185V202Z",
      "#6bc8c5",
    ) +
    R(0, 201, 390, 2, 0, "#c3f5ff");
  g += many(95, (i) =>
    G(
      rr(390),
      217 + rr(539),
      i % 9
        ? R(-9, 0, 18, 3, 2, i % 2 ? "#8ee1f4" : "#4abbee")
        : L("M-12 0Q-5 7 0 0Q6 7 12 0", "#bbf1ff", 3),
      0.45 + rr(0.75),
    ),
  );
  function isle(d, beach = false) {
    return (
      G(0, 27, P(d, "#88f1ea") + L(d, "#c4ffff", 4)) +
      G(0, 17, P(d, "#c47e4b")) +
      G(0, 10, P(d, "#e19a62")) +
      G(0, 5, P(d, "#ffffad")) +
      P(d, beach ? "#ffe5a5" : "#92dc6c")
    );
  }
  const up =
    "M158 195Q146 167 188 151Q216 122 279 138Q340 119 395 146V283Q355 306 322 285Q282 300 239 275Q222 300 196 308Q200 362 153 367Q89 394 29 362Q-26 346 0 298Q-6 265 42 265Q69 218 146 244Q184 221 158 195Z";
  const low =
    "M208 427Q253 389 323 412Q372 403 397 425L405 563Q361 581 304 565Q267 575 217 560Q219 584 190 608Q181 656 241 670Q295 620 405 654L402 786H-6V615Q-33 524 44 548Q73 498 158 543L169 508Q138 456 208 427Z";
  g += isle(up) + isle(low);
  g += many(35, (i) => {
    const row = [
      [1, 131, 275, 60],
      [208, 174, 164, 87],
      [225, 118, 445, 96],
      [7, 122, 585, 160],
    ][i % 4];
    const [x, w, y, h] = row;
    return G(
      x + rr(w),
      y + rr(h),
      i % 3
        ? L("M-5-4L-2 0M4-5L1 0", "#6dc659", 3)
        : daisy(0, 0, 0.46, i % 2 ? "#ffed63" : W),
      0.64 + rr(0.54),
    );
  });
  g += G(
    172,
    379,
    R(-25, -25, 50, 102, 6, "#965632") +
      many(7, (i) =>
        R(-29, -25 + 14 * i, 58, 12, 3, i % 2 ? "#ffc26f" : "#ffda84"),
      ) +
      sym(
        0,
        0,
        L("M-29-24V68", "#975a39", 3) +
          R(-32, -36, 8, 18, 3, "#bc7344") +
          R(-32, 56, 8, 19, 3, "#bc7344"),
      ),
    1,
    -31,
  );
  const trail =
    "M-5 770C-21 694 69 702 109 620C130 560 266 585 244 481Q238 456 206 435M151 347C81 297 179 286 211 251Q247 231 248 186";
  g +=
    L(trail, "#ffdf91", 42) +
    L(trail, "#ffeeb4", 33) +
    `<path d="${trail}" fill="none" stroke="#efbe62" stroke-width="5.2" stroke-dasharray="1 15"/>`;
  g +=
    rock(53, 442, 1.1) +
    rock(30, 451, 0.52) +
    rock(320, 345, 0.76) +
    rock(344, 334, 0.44) +
    rock(335, 628, 0.7) +
    rock(82, 228, 0.41);
  g +=
    tree(341, 207, 0.76) +
    tree(379, 230, 1.14, 1) +
    tree(316, 236, 0.62, 2) +
    mound(355, 248, 0.77) +
    tree(35, 320, 0.93) +
    tree(10, 290, 0.78, 1) +
    mound(27, 324, 0.64) +
    tree(144, 274, 0.52, 1) +
    tree(62, 277, 0.53, 2) +
    tree(365, 482, 0.96) +
    tree(332, 495, 0.64, 1) +
    mound(359, 508, 0.76) +
    tree(26, 616, 1.19, 1) +
    tree(55, 590, 0.6, 1) +
    mound(18, 639, 0.8) +
    tree(366, 692, 0.95, 2) +
    tree(391, 701, 0.91) +
    mound(371, 717, 0.67) +
    mound(183, 255, 0.37);
  g +=
    G(58, 354, daisy(0, 0, 0.5) + daisy(12, -4, 0.4, "#ff935b")) +
    daisy(68, 550, 0.69) +
    daisy(321, 529, 0.55) +
    daisy(317, 701, 0.66) +
    daisy(293, 253, 0.5) +
    daisy(93, 291, 0.49, "#ff866f") +
    E(284, 698, 97, "#92dc6c", 55) +
    daisy(216, 694, 0.65) +
    daisy(303, 715, 0.45) +
    G(
      0,
      748,
      P(
        "M-5-14Q68-48 100-20Q168-55 209-18Q285-34 300-15Q370-37 394-17V20H-4Z",
        "#69cc74",
      ),
    ) +
    mound(24, 721, 1.12) +
    mound(161, 753, 0.85) +
    mound(222, 763, 1.21);
  return svg(g, "0 0 390 756", "coastline");
}
const journeyScene = landscape();
const pin = G(
  0,
  -4,
  P("M9 27Q9 7 32 7Q55 7 55 27Q55 41 32 60Q9 41 9 27", "#fa616d") +
    E(32, 27, 13, W),
);
const cabin =
  P("M14 16H48V52H14Z", "#ffb83e") +
  R(23, 31, 17, 23, 3, "#be693e") +
  L("M8 27L31 7L56 27", "#ed5052", 10) +
  L("M9 55H53", "#904f35", 6) +
  star(32, 25, 0.32);
const iconsMore = {
  beach:
    R(2, 41, 60, 15, 8, "#67d8f6") +
    E(33, 51, 29, "#ffdd7c", 8) +
    L("M22 51Q35 35 33 18", "#af6134", 6) +
    G(
      34,
      19,
      many(6, (i) =>
        G(
          0,
          0,
          P("M0 0Q-6-21 23-13Q14-8 0 0", i % 2 ? "#35bb7c" : "#75d869"),
          1,
          i * 60,
        ),
      ),
    ) +
    E(37, 21, 5, "#a55a30"),
  cabin: tree(51, 54, 0.48, 1) + G(3, 13, cabin, 0.77) + tree(12, 58, 0.41, 1),
  city:
    R(3, 15, 25, 40, 4, "#ff9752") +
    R(22, 4, 22, 51, 4, "#7982ec") +
    R(41, 27, 19, 28, 2, "#88cfff") +
    many(6, (i) =>
      R(25 + (i % 2) * 10, 9 + Math.floor(i / 2) * 12, 6, 7, 2, "#fff0a2"),
    ) +
    L("M6 56h53", "#709fb2", 6),
  park: tree(20, 53, 0.57, 1) + tree(40, 57, 0.62) + daisy(26, 55, 0.8),
  tea:
    R(6, 23, 45, 35, 15, "#ef7e47") +
    L("M45 30C66 23 66 48 45 46", "#ee7d38", 6) +
    R(6, 23, 45, 24, 5, "#ffad60") +
    E(28, 24, 22, "#ffe1a9", 6) +
    E(28, 25, 17, "#a36334", 4) +
    L("M22 15Q16 11 22 6M33 16Q27 12 33 6", "#b59884", 3) +
    heart(27, 40, 0.44, W),
  movie:
    R(6, 18, 52, 39, 6, "#455195") +
    G(22, 43, P("M4-12L20-3L4 6Z", W)) +
    G(
      5,
      14,
      R(0, 0, 54, 13, 3, "#282d69") +
        many(3, (i) => P("M" + (i * 15 + 11) + " 0l-6 13h7l6-13Z", W)),
      1,
      -8,
    ),
  pet: G(32, 37, face(0, "wink"), 0.49),
  flower: G(31, 32, daisy(0, 0, 2.8, "#f99cbf")),
  mapPin: pin,
};
Object.assign(drawings, iconsMore);
function cheer() {
  const bg =
    '<defs><linearGradient id="light" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#72d7ff"/><stop offset="1" stop-color="#d8f6ff"/></linearGradient></defs>';
  let g = bg + R(0, 0, 390, 390, 0, "url(#light)");
  g += G(
    195,
    260,
    many(14, (i) =>
      G(0, 0, P("M0 0L-32-340H35Z", "#ffffff1d"), 1, (i * 360) / 14),
    ),
  );
  g +=
    cloud(12, 141, 0.79) +
    cloud(350, 106, 0.55) +
    cloud(348, 266, 1.1) +
    cloud(55, 271, 1.2);
  g +=
    P(
      "M0 221Q70 218 85 290Q160 272 187 307Q239 260 320 290Q318 218 394 226V392H0Z",
      "#a1e5ff",
    ) +
    P(
      "M0 263Q56 250 75 318Q154 293 192 331Q219 294 305 319Q337 249 392 265V392H0Z",
      "#d9f5ff",
    ) +
    P(
      "M0 294Q61 295 76 336Q111 327 130 343Q172 330 204 352Q236 325 292 341Q336 288 393 303V398H0Z",
      W,
    );
  g +=
    shine(140, 89, 0.88) +
    shine(304, 161, 1.32) +
    shine(80, 185, 1.12) +
    shine(102, 168, 0.63) +
    shine(280, 94, 0.6) +
    shine(338, 199, 0.6);
  return svg(g, "0 0 390 390", "sunrise");
}
const festiveBg = cheer();
function tutorArt(who, partner = false, looks = [0, 0]) {
  return svg(
    E(0, -5, 61, "#e0f5ff", 51) +
      E(0, 44, 53, "#bce6fb", 6) +
      G(-8, 39, animal(who, partner ? "wink" : "open", looks[who]), 0.85, -6) +
      G(17, -60, drawings.question, 0.67, 9) +
      shine(-62, -25, 0.6, "#ffbd33") +
      shine(-74, -16, 0.35, "#ffbc25"),
    "-97 -80 194 139",
    "tutor",
  );
}

// Export separate SVG documents so clip paths cannot collide across scenes.
export function illustrations() {
  const result = Object.fromEntries(
    Object.keys(drawings).map((name) => [name, art(name)]),
  );
  for (const [i, animalName] of ["dog", "cat"].entries()) {
    for (const [j, [name]] of outfits.entries()) {
      const suffix = name.toLowerCase().replaceAll(" ", "-");
      result[animalName + "-" + suffix] = faceSVG(i, "open", j);
    }
  }
  for (const mood of ["open", "happy", "wink", "nap"])
    result["pair-" + mood] = duoSVG([0, 0], mood);
  return {
    ...result,
    apartment: room(),
    journey: journeyScene,
    sunrise: festiveBg,
    "your-turn": tutorArt(0),
    "their-turn": tutorArt(1, true),
  };
}

// The app and the design library render from the same vector source.
export {
  many, svg, E, R, P, L, G, cls, sym, W, cream, ink, dark, blush, coral, gold,
  shine, heart, gem, daisy, star, flame, gamepad, mail, gift, chest, hut, mapIcon,
  shirt, question, note, drawings, art, outfits, hat, coat, face, animal, duo,
  faceSVG, duoSVG, cloud, room, tree, landscape, journeyScene, pin, cabin,
  iconsMore, festiveBg, tutorArt,
};
