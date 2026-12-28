"use strict";
const $ = (selector) => document.querySelector(selector);
const page = $("#view");
const switcher = $("#contrast input");
const media = matchMedia("(prefers-contrast: more)");
switcher.checked = media.matches;
const imageUrl = (path) =>
  typeof embedded === "undefined" ? path : embedded[path];
const icon = (name, cls = "") =>
  '<img alt="" class="' +
  cls +
  '" src="' +
  imageUrl("Art/" + name + ".svg") +
  '">';
const colorMode = () =>
  switcher.checked ? "sn sn-contrast" : "sn sn-original";
const title = (key) =>
  key.charAt(0).toUpperCase() + key.slice(1).replaceAll("-", " ");
const actions = [
  {
    kind: "question",
    icon: "question",
    title: "Where should we sneak off to?",
    label: "Daily question",
    meta: "Mia answered",
    button: "Answer",
    complete: "See your answers",
  },
  {
    kind: "note",
    icon: "mail",
    title: "A note from Mia",
    label: "A note from Mia",
    meta: "A little surprise",
    button: "Read note",
    complete: "Saved in Notes",
  },
  {
    kind: "game",
    icon: "play",
    title: "Who’s more likely?",
    label: "Who’s more likely?",
    meta: "Mia made a pick",
    button: "Play now",
    complete: "See your picks",
  },
];
const places = [
  ["beach", "The beach"],
  ["cabin", "A cozy cabin"],
  ["city", "The city"],
  ["park", "A forest"],
];
const people = [
  ["dog-everyday", "Sam"],
  ["cat-everyday", "Mia"],
];
const progress = (n, count, label) =>
  '<div role="progressbar" aria-label="' +
  label +
  '" aria-valuenow="' +
  n +
  '" aria-valuemin="0" aria-valuemax="' +
  count +
  '" class="sn-progress">' +
  Array.from(
    { length: count },
    (_, i) => "<span" + (i < n ? " data-filled" : "") + "></span>",
  ).join("") +
  "</div>";
const primary = (action, text, disabled = false) =>
  '<button class="sn-button" data-do="' +
  action +
  '"' +
  (disabled ? " disabled" : "") +
  ">" +
  text +
  "</button>";
const newState = () => ({
  active: 0,
  finished: new Set(),
  selection: null,
  pick: null,
  step: "choose",
  opened: false,
  gamePick: null,
});
let state = newState();
const tabs = [...document.querySelectorAll(".sections button")];
function navigate(tab) {
  tabs.forEach((button) => button.removeAttribute("aria-current"));
  tabs[tab].setAttribute("aria-current", "page");
  $("#contrast").style.visibility = tab < 2 ? "visible" : "hidden";
  page.innerHTML = [
    components,
    foundations,
    artwork,
    () => gallery(false),
    () => gallery(true),
  ][tab]();
}
function card({ kind, title, meta, icon: name, button }, action) {
  return (
    '<div class="sn-card" data-kind="' +
    kind +
    '"><div class="sn-card-head"><div><p class="sn-caption">' +
    meta +
    '</p><h3 class="sn-prompt">' +
    title +
    "</h3></div>" +
    icon(name) +
    "</div>" +
    primary(action, button) +
    "</div>"
  );
}
function home() {
  const count = state.finished.size;
  const lead =
    state.finished.has(state.active) && count < 3
      ? actions.findIndex((_, i) => !state.finished.has(i))
      : state.active;
  const feature =
    count === 3
      ? card(
          {
            kind: "done",
            title: state.opened ? "Daisy for two!" : "You two did it!",
            meta: state.opened ? "New in Closet" : "All 3 complete",
            icon: state.opened ? "cat-daisy" : "star",
            button: state.opened ? "See your journey" : "Open your chest",
          },
          state.opened ? "journey" : "reward",
        )
      : card(actions[lead], "start");
  const remaining = actions
    .map((item, i) => {
      const done = state.finished.has(i);
      if (i === lead) return "";
      return (
        '<button class="sn-list-item" data-kind="' +
        item.kind +
        '" data-task="' +
        i +
        '"' +
        (done ? " data-complete" : "") +
        '><span class="sn-tile">' +
        icon(item.icon) +
        '</span><span><span class="sn-row">' +
        item.label +
        '</span><span class="sn-detail">' +
        (done ? item.complete : item.meta) +
        "</span></span></button>"
      );
    })
    .join("");
  return (
    '<section class="sample" aria-label="Home screen example"><div class="scene">' +
    icon("apartment") +
    '<div class="scene-top"><span class="sn-wordmark">snoodle</span><span class="sn-counter" data-streak aria-label="Days together">' +
    icon("flame") +
    (count ? 7 : 6) +
    '</span><span class="sn-counter" aria-label="Shared hearts">' +
    icon("heart") +
    (20 + count * 5) +
    "</span></div></div>" +
    '<div class="stage"><div class="mix-head"><h2 class="sn-title">Today’s mix</h2><span class="sn-detail">' +
    count +
    "/3</span>" +
    icon(state.opened ? "open" : "chest") +
    "</div>" +
    progress(count, 3, "Moments together") +
    feature +
    remaining +
    '</div><nav aria-label="Screen references" class="sn-navigation guide-nav">' +
    [
      ["home", "Home"],
      ["map", "Journey"],
      ["play", "Play"],
      ["notes", "Notes"],
      ["closet", "Closet"],
    ]
      .map(
        ([name, label], i) =>
          "<button " +
          (i === 0 ? 'aria-current="page" ' : "") +
          (i === 2 ? 'data-task="2"' : 'data-screen="' + label + '"') +
          ">" +
          icon(name) +
          label +
          "</button>",
      )
      .join("") +
    "</nav></section>"
  );
}
function turn() {
  const { active, step, pick, selection } = state;
  const note = active === 1,
    game = active === 2,
    guess = step === "predict";
  const choices = game ? people : places;
  const heading = (label, text) =>
    '<p class="sn-caption">' +
    label +
    '</p><h2 class="sn-title" id="turn-title" tabindex="-1">' +
    text +
    "</h2>";
  if (step === "reward")
    return (
      icon("pair-happy", "sn-celebrate") +
      heading("Daily chest", "Two daisies for two") +
      '<div class="sn-choices">' +
      ["dog-daisy", "cat-daisy"]
        .map(
          (look, i) =>
            '<div class="answer">' +
            icon(look) +
            '<span class="sn-row">' +
            people[i][1] +
            "</span></div>",
        )
        .join("") +
      '</div><p class="sn-detail">You can both wear the Daisy in Closet.</p>' +
      primary("closet", "See Closet")
    );
  if (step === "reveal") {
    const match = game ? state.gamePick === 1 : state.guess === 1;
    const result = note
      ? "Mia got your heart!"
      : game
        ? match
          ? "You both picked Mia!"
          : "A fry for each of you!"
        : match
          ? "You called it!"
          : "A little surprise!";
    const comment = note
      ? "Saved together in Notes."
      : game
        ? match
          ? "Hide the fries."
          : "Looks like you both need an alibi."
        : match
          ? "You guessed Mia’s pick."
          : "Mia picked the cabin. What gave it away?";
    const outcomes = [game ? state.gamePick : pick, 1]
      .map(
        (r, i) =>
          '<div class="answer">' +
          icon(choices[r][0]) +
          '<span class="sn-detail">' +
          people[i][1] +
          ' picked</span><span class="sn-row">' +
          choices[r][1] +
          "</span></div>",
      )
      .join("");
    return (
      icon("pair-happy", "sn-celebrate") +
      heading(note ? "Love note" : "Together", result) +
      '<p class="sn-detail">' +
      comment +
      "</p>" +
      (note
        ? icon("mail", "stamp")
        : '<div class="sn-choices">' + outcomes + "</div>") +
      '<span class="reward">' +
      icon("heart") +
      "5 shared hearts</span>" +
      primary(
        state.finished.size === 3
          ? state.opened
            ? "closet"
            : "reward"
          : "next",
        state.finished.size === 3
          ? state.opened
            ? "See Closet"
            : "Open your chest"
          : "Next moment",
      )
    );
  }
  if (note)
    return (
      icon("mail", "stamp") +
      heading("Love note", "A note from Mia") +
      '<div class="duet"><span class="sn-caption">For Sam</span><p class="sn-prompt">Can we take the long way home tonight? I miss our walks by the water.</p></div><p class="sn-detail">A heart tells Mia you read it.</p>' +
      primary("finish", "Send a heart")
    );
  const prompt = game
    ? "Who’s more likely to steal the last fry?"
    : guess
      ? "What did Mia pick?"
      : actions[0].title;
  return (
    '<div class="steps">' +
    progress(
      guess ? 2 : 1,
      game ? 1 : 2,
      game ? "Quick game" : "Pick and predict",
    ) +
    '<span class="sn-detail">' +
    (game ? "1/1" : guess ? "2/2" : "1/2") +
    "</span></div>" +
    icon(guess ? "their-turn" : "your-turn", "tutor") +
    heading(
      game ? "Quick game" : guess ? "Make your guess" : "Make your pick",
      prompt,
    ) +
    '<div class="sn-choices" role="group" aria-labelledby="turn-title">' +
    choices
      .map(
        ([name, label], i) =>
          '<button class="sn-choice" aria-pressed="' +
          (selection === i) +
          '" data-choice="' +
          i +
          '">' +
          icon(name) +
          label +
          "</button>",
      )
      .join("") +
    "</div>" +
    primary(
      guess || game ? "finish" : "predict",
      guess || game ? "Reveal" : "Next",
      selection === null,
    )
  );
}
function components() {
  const result = ["reveal", "reward"].includes(state.step);
  return (
    '<div class="headings"><h2>Daily mix</h2><button class="text-button" data-do="reset">Reset example</button></div>' +
    '<div class="demo ' +
    colorMode() +
    '">' +
    home() +
    '<section class="sample turn" aria-label="Activity example" data-kind="' +
    (result ? "done" : actions[state.active].kind) +
    '">' +
    turn() +
    "</section></div>" +
    '<p class="hint">Try a turn or choose another activity on Home. Mia’s responses are examples. Nothing is sent or saved.</p>'
  );
}
function update(focusTurn = false) {
  page.innerHTML = components();
  if (focusTurn) {
    $("#turn-title").focus({ preventScroll: true });
    if (matchMedia("(max-width:660px)").matches)
      $(".turn").scrollIntoView({ block: "start" });
  }
}
function selectTask(i) {
  state.active = i;
  state.step = state.finished.has(i) ? "reveal" : "choose";
  state.selection = null;
  update(true);
}
function interact(action) {
  switch (action) {
    case "reset":
      state = newState();
      update();
      $('[data-do="reset"]').focus();
      return;
    case "start":
      if (state.finished.has(state.active))
        return selectTask(actions.findIndex((_, i) => !state.finished.has(i)));
      update(true);
      return;
    case "predict":
      state.pick = state.selection;
      state.selection = null;
      state.step = "predict";
      break;
    case "finish":
      if (state.active === 0) state.guess = state.selection;
      if (state.active === 2) state.gamePick = state.selection;
      state.finished.add(state.active);
      state.step = "reveal";
      break;
    case "next":
      return selectTask(actions.findIndex((_, i) => !state.finished.has(i)));
    case "reward":
      state.opened = true;
      state.step = "reward";
      break;
    case "closet":
      return viewScreen("Closet");
    case "journey":
      return viewScreen("Journey");
  }
  update(true);
}
function swatches(values) {
  return (
    '<div class="swatches">' +
    Object.entries(values)
      .map(
        ([key, color]) =>
          '<button data-color="' +
          color +
          '" aria-label="Copy ' +
          key +
          " " +
          color +
          '"><span class="color" style="background:' +
          color +
          '"></span><b>' +
          title(key) +
          "</b><code>" +
          color.toUpperCase() +
          "</code></button>",
      )
      .join("") +
    "</div>"
  );
}
function foundations() {
  const { colors, activities, type, layout, motion } = guide.tokens;
  const samples = [
    "snoodle",
    "Today’s mix",
    "Where should we sneak off to?",
    "A note from Mia",
    "You both showed up today.",
    "A little surprise",
    "Mia answered",
    "ANSWER",
    "Journey",
  ];
  const strong = switcher.checked;
  return (
    '<h2>Color by activity</h2><p class="explain">Match the illustration, label and color across Home, Journey and the turn. Tap a color to copy its hex value.</p>' +
    Object.entries(activities)
      .map(([name, c], i) => {
        const action = strong ? c.strongAction : c.action;
        const rgb = action
          .slice(1)
          .match(/../g)
          .map((x) => parseInt(x, 16) / 255)
          .map((c) =>
            c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
          );
        const ratio =
          1.05 / (0.05 + 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);
        return (
          '<div class="palette">' +
          icon(actions[i]?.icon || "star") +
          title(name) +
          "<small>White on action · " +
          ratio.toFixed(2) +
          ":1</small></div>" +
          swatches({
            surface: c.surface,
            edge: c.edge,
            action,
            lip: strong ? c.strongLip : c.lip,
            caption: strong ? c.strongCaption : c.caption,
          })
        );
      })
      .join("") +
    '<p class="hint">Aim for 4.5:1 for small text. High contrast darkens all four buttons and their captions.</p><section class="group"><h3>Shared colors</h3>' +
    swatches({
      ink: colors.ink,
      detail: strong ? colors.strongText : colors.secondary,
      line: strong ? colors.strongEdge : colors.line,
      brand: colors.wordmark,
      heart: colors.heart,
    }) +
    "</section>" +
    '<section class="group"><h3>Type at default size</h3><div class="type-list ' +
    colorMode() +
    '">' +
    Object.entries(type)
      .map(
        ([name, t], i) =>
          '<div class="between"><span class="sn-' +
          name +
          '">' +
          samples[i] +
          "</span><code>" +
          name +
          " · " +
          t.family +
          " " +
          t.weight +
          " · " +
          t.size +
          " / " +
          Math.round(t.line * t.size) +
          "</code></div>",
      )
      .join("") +
    "</div></section>" +
    '<section class="group"><h3>Shape and motion</h3><div class="metrics">' +
    [
      [
        "Page",
        layout.pageWidth +
          " × " +
          layout.pageHeight +
          " · " +
          layout.gutter +
          " inset · " +
          layout.sheetRadius +
          " sheet radius",
      ],
      [
        "Featured card",
        layout.cardInset +
          " inset · " +
          layout.cardRadius +
          " radius · " +
          layout.cardLip +
          " lower edge",
      ],
      [
        "Press",
        layout.buttonHeight +
          " high · " +
          layout.buttonLip +
          " lower edge · move " +
          layout.press +
          " over " +
          motion.press +
          " ms",
      ],
      [
        "Reveal",
        "Rise over " +
          motion.rise +
          " ms. With reduced motion, show the final pose immediately.",
      ],
    ]
      .map(
        ([label, desc]) => "<div><b>" + label + "</b><p>" + desc + "</p></div>",
      )
      .join("") +
    "</div></section>"
  );
}
function artwork() {
  const collection = (heading, keys, cls = "") =>
    '<section class="group"><h3>' +
    heading +
    '</h3><div class="illustrations ' +
    cls +
    '">' +
    keys
      .map(
        (key) =>
          '<button data-art="' +
          key +
          '">' +
          icon(key) +
          title(
            key.replace(/^(pair|cat|dog)-/, "").replace("mapPin", "map-pin"),
          ) +
          "</button>",
      )
      .join("") +
    "</div></section>";
  const group = (prefix) =>
    guide.art.filter((key) => key.startsWith(prefix + "-"));
  return (
    '<h2>One heart, two characters</h2><p class="explain">Use the pair for shared moments. Give one character the stage during a private turn. Select any drawing for its file name and a larger view.</p>' +
    collection("Expressions", group("pair"), "pairs") +
    collection("Scenes", ["apartment", "journey", "sunrise"], "scenes") +
    collection("Dog", group("dog")) +
    collection("Cat", group("cat")) +
    collection(
      "Activities and objects",
      guide.art
        .filter(
          (name) =>
            !name.includes("-") &&
            !["apartment", "journey", "sunrise"].includes(name),
        )
        .concat(["your-turn", "their-turn"]),
    )
  );
}
// The public guide illustrates each design lesson with Snoodle artwork.
// A private standalone guide can also include the original reference photos.
const examples = {
  IMG_1841: "References/Approved/Closet.png",
  IMG_1842: "References/Approved/Streak.png",
  IMG_1843: "References/Approved/Journey.png",
  IMG_1844: "References/Approved/Pick.png",
  IMG_1845: "References/Approved/Notes.png",
  IMG_1846: "References/Approved/Home.png",
  IMG_1847: "References/Approved/Reveal.png",
  IMG_1848: "Art/pair-wink.svg",
  IMG_1849: "Art/journey.svg",
};
function reference(name, inspo) {
  const [label, caption] = inspo
    ? guide.inspiration[name]
    : [name, guide.screens[name]];
  let src = "References/Approved/" + name + ".png";
  if (inspo) {
    const original = "References/Inspiration/" + name + ".jpeg";
    src = typeof embedded !== "undefined" && embedded[original]
      ? original
      : examples[name];
  }
  return { label, caption, src };
}
function gallery(inspo) {
  return (
    (inspo
      ? '<h2>Inspiration</h2><p class="explain">Nine design ideas for Snoodle. Select an example to see how it works.</p>'
      : '<h2>Approved screens</h2><p class="explain">The original seven views at 3×. Select any screen to inspect it. The prototype in References/Approved lets you try both sides.</p>') +
    '<div class="gallery ' +
    (inspo ? "inspo" : "") +
    '">' +
    Object.keys(inspo ? guide.inspiration : guide.screens)
      .map((name) => {
        const { label, caption, src } = reference(name, inspo);
        return (
          '<button data-screen="' +
          name +
          '"><img alt="" src="' +
          imageUrl(src) +
          '"><strong>' +
          label +
          "</strong><small>" +
          caption +
          "</small></button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function openDetail(src, label, caption, art = false) {
  $("#detail").innerHTML =
    '<img alt="' +
    label +
    '" class="' +
    (art ? "svg" : "") +
    '" src="' +
    imageUrl(src) +
    '"><h2>' +
    label +
    '</h2><p class="explain">' +
    caption +
    "</p>";
  $("#viewer").showModal();
  $("#viewer").scrollTop = 0;
}
function viewScreen(name) {
  const { label, caption, src } = reference(name, name.startsWith("IMG_"));
  openDetail(src, label, caption + " · " + src.split("/").pop());
}
let timeout;
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    $("#notice").textContent = "Copied " + value;
  } catch {
    $("#notice").textContent = value;
  }
  clearTimeout(timeout);
  timeout = setTimeout(() => {
    $("#notice").textContent = "";
  }, 1900);
}
tabs.forEach((tab, i) => (tab.onclick = () => navigate(i)));
switcher.onchange = () =>
  navigate(tabs.findIndex((b) => b.hasAttribute("aria-current")));
$("#close").onclick = () => $("#viewer").close();
$("#viewer").onclick = (e) => {
  if (e.target === $("#viewer")) $("#viewer").close();
};
page.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const d = button.dataset;
  if (d.screen) viewScreen(d.screen);
  if (d.art)
    openDetail(
      "Art/" + d.art + ".svg",
      title(d.art),
      "Art/" + d.art + ".svg",
      true,
    );
  if (d.color) copy(d.color);
  if (d.task !== undefined) selectTask(Number(d.task));
  if (d.do) interact(d.do);
  if (d.choice !== undefined) {
    state.selection = Number(d.choice);
    document
      .querySelectorAll(".sn-choice")
      .forEach((el) => el.setAttribute("aria-pressed", String(el === button)));
    $(".turn .sn-button").disabled = false;
  }
});
navigate(0);
