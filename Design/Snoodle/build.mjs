import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { illustrations } from "./artwork.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const json = (path) => JSON.parse(read(path));
const check = process.argv.includes("--check");
const output = (path, value) => {
  if (check) {
    if (read(path) !== value)
      throw new Error(path + " is out of date. Run node build.mjs.");
    return;
  }
  mkdirSync(dirname(resolve(root, path)), { recursive: true });
  writeFileSync(resolve(root, path), value);
};
const tokens = json("tokens.json");
const screens = json("Guide/screens.json");
const inspiration = json("Guide/inspiration.json");
const images = illustrations();
const entries = Object.entries;
const keys = Object.keys;
const kebab = (key) => key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const upper = (name) => name[0].toUpperCase() + name.slice(1);
const rem = (number) => number / 16 + "rem";
const swatch = (hex) => "Color(snoodle: 0x" + hex.slice(1) + ")";
const header = "Edit tokens.json and run node build.mjs to refresh this file.";
const cssVars = (dict, unit = "", prefix = "") =>
  entries(dict)
    .map(
      ([key, value]) =>
        "  --sn-" + prefix + kebab(key) + ": " + value + unit + ";",
    )
    .join("\n");
const css = [
  "/* " + header + " */",
  ...["Fredoka", "Nunito"].map(
    (family, i) =>
      '@font-face {\n  font-family: "Snoodle ' +
      family +
      '";\n  src: url("Fonts/' +
      family.toLowerCase() +
      '.woff2") format("woff2");\n  font-weight: ' +
      (i ? "200 1000" : "300 700") +
      ";\n  font-display: swap;\n}",
  ),
  ".sn {",
  cssVars(tokens.colors),
  cssVars(tokens.layout, "px"),
  cssVars(tokens.space, "px", "space-"),
  cssVars(tokens.motion, "ms", "time-"),
  ...entries(tokens.type).map(
    ([key, t]) =>
      "  --sn-font-" +
      key +
      ": " +
      t.weight +
      " " +
      rem(t.size) +
      "/" +
      t.line +
      ' "Snoodle ' +
      t.family +
      '", ui-rounded, system-ui, sans-serif;\n  --sn-tracking-' +
      key +
      ": " +
      rem(t.tracking) +
      ";",
  ),
  "}",
  ...entries(tokens.activities).map(
    ([name, colors]) =>
      (name === "question" ? ".sn, " : "") +
      '.sn [data-kind="' +
      name +
      '"], .sn[data-kind="' +
      name +
      '"] {\n' +
      cssVars(colors) +
      "\n}",
  ),
  ...keys(tokens.type).map(
    (name) =>
      ".sn .sn-" +
      name +
      " { font: var(--sn-font-" +
      name +
      "); letter-spacing: var(--sn-tracking-" +
      name +
      "); }",
  ),
];
const contrast = [
  "  --sn-secondary: var(--sn-strong-text);",
  "  --sn-disabled-text: var(--sn-strong-text);",
  "  --sn-active-text: var(--sn-focus);",
  "  --sn-pick-text: var(--sn-focus);",
  "  --sn-pick-edge: var(--sn-focus);",
  "  --sn-line: var(--sn-strong-edge);",
  "  --sn-progress: " + tokens.activities.done.strongAction + ";",
  "  --sn-progress-edge: " + tokens.activities.done.strongLip + ";",
  "  --sn-heart-text: var(--sn-strong-heart);",
  "  --sn-streak: var(--sn-strong-streak);",
].join("\n");
const intense =
  "  --sn-action: var(--sn-strong-action);\n  --sn-lip: var(--sn-strong-lip);\n  --sn-caption: var(--sn-strong-caption);";
const contrastRules = (selector) =>
  selector +
  " {\n" +
  contrast +
  "\n}\n" +
  selector +
  ", " +
  selector +
  " [data-kind] {\n" +
  intense +
  "\n}";
css.push(
  contrastRules(".sn.sn-contrast"),
  "@media (prefers-contrast: more) {\n" +
    contrastRules(".sn:not(.sn-original)") +
    "\n}",
);
output("Web/tokens.css", css.join("\n") + "\n");

const swift = [
  "// " + header,
  "import SwiftUI",
  "",
  "public enum Snoodle {",
  "    public enum Activity: String, CaseIterable, Sendable {",
  "        case " + keys(tokens.activities).join(", "),
  "        public var palette: Palette {",
  "            switch self {",
  ...entries(tokens.activities).map(
    ([kind, colors]) =>
      "            case ." +
      kind +
      ": Palette(\n" +
      entries(colors)
        .map(
          ([prop, value]) => "                " + prop + ": " + swatch(value),
        )
        .join(",\n") +
      "\n            )",
  ),
  "            }",
  "        }",
  "    }",
  "",
  "    public struct Palette: Sendable {",
  ...keys(tokens.activities.question).map(
    (prop) => "        public let " + prop + ": Color",
  ),
  "    }",
  "",
  ...["colors", "layout", "space", "motion", "type"].map((group) =>
    [
      "    public enum " + upper(group) + " {",
      ...entries(tokens[group]).map(([prop, value]) => {
        const prefix = "        public static let " + prop;
        if (group === "colors") return prefix + " = " + swatch(value);
        if (group === "type")
          return (
            prefix +
            ' = SnoodleTextStyle(family: "' +
            value.family.toLowerCase() +
            '", size: ' +
            value.size +
            ", weight: " +
            value.weight +
            ", line: " +
            value.line +
            ", tracking: " +
            value.tracking +
            ")"
          );
        if (group === "motion")
          return prefix + ": TimeInterval = " + value / 1000;
        return prefix + ": CGFloat = " + value;
      }),
      "    }",
      "",
    ]
      .join("\n")
      .replace("enum Type {", "enum Typography {"),
  ),
  "}",
  "",
];
output("Sources/SnoodleUI/Tokens.swift", swift.join("\n"));
for (const [name, svg] of entries(images))
  output("Art/" + name + ".svg", svg + "\n");
output(
  "Guide/data.js",
  "// Refresh with node build.mjs.\nconst guide = " +
    JSON.stringify(
      { tokens, screens, inspiration, art: keys(images) },
      null,
      2,
    ) +
    ";\n",
);

const localReferences = existsSync(resolve(root, "References/Inspiration"));
const files = [
  "Approved/Snoodle.html",
  ...keys(screens).map((name) => "Approved/" + name + ".png"),
  ...(localReferences
    ? keys(inspiration).map((name) => "Inspiration/" + name + ".jpeg")
    : []),
];
const manifest = files
  .sort()
  .map(
    (name) =>
      createHash("sha256")
        .update(readFileSync(resolve(root, "References", name)))
        .digest("hex") +
      "  " +
      name +
      "\n",
  )
  .join("");
const expected = read("References/SHA256SUMS")
  .split("\n")
  .filter((line) => localReferences || !line.includes("  Inspiration/"))
  .join("\n");
if (manifest !== expected)
  throw new Error(
    "Frozen reference set has changed. Check References/SHA256SUMS.",
  );
console.log(
  "Verified " +
    files.length +
    " references and " +
    (check ? "checked" : "built") +
    " web, SwiftUI and " +
    keys(images).length +
    " SVG assets.",
);

// Package a single offline page for sharing. The folder version uses relative URLs.
if (process.argv.includes("--standalone")) {
  const embed = (name, mime) =>
    "data:" +
    mime +
    ";base64," +
    readFileSync(resolve(root, name)).toString("base64");
  const imagesByPath = {};
  for (const name of files.filter((n) => !n.endsWith(".html")))
    imagesByPath["References/" + name] = embed(
      "References/" + name,
      name.endsWith(".png") ? "image/png" : "image/jpeg",
    );
  for (const name of keys(images))
    imagesByPath["Art/" + name + ".svg"] = embed(
      "Art/" + name + ".svg",
      "image/svg+xml",
    );
  const fonts = ["fredoka", "nunito"]
    .map((name) => read("Web/Fonts/" + name + "-LICENSE.txt"))
    .join("\n");
  const page = read("index.html")
    .replace(
      /<link rel="stylesheet" href="(.+?)"\s*\/?>/g,
      (_, file) =>
        "<style>" +
        read(file).replace(
          /url\("Fonts\/(.+?)"\)/g,
          (_, font) =>
            'url("' + embed("Web/Fonts/" + font, "font/woff2") + '")',
        ) +
        "</style>",
    )
    .replace(
      /<script src="(.+?)"><\/script>/g,
      (_, file) => "<script>" + read(file) + "</script>",
    )
    .replace(
      "<!-- offline -->",
      () =>
        "<script>const embedded = " +
        JSON.stringify(imagesByPath) +
        "</script>\n<!--\n" +
        fonts.replaceAll("--", "—") +
        "-->",
    );
  const dir =
    process.argv.find((arg) => arg.startsWith("--out="))?.slice(6) ||
    "../../Exports/Snoodle";
  const path = resolve(root, dir, "Snoodle-Design-System.html");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, page);
  console.log(path);
}
