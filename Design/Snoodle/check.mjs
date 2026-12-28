import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(
  require.resolve("playwright", {
    paths: [
      new URL(".", import.meta.url).pathname,
      new URL("../../Together/", import.meta.url).pathname,
    ],
  }),
);
const tokens = JSON.parse(
  readFileSync(new URL("tokens.json", import.meta.url)),
);
const pages = [new URL("index.html", import.meta.url)];
if (process.argv[2]) pages.push(pathToFileURL(process.argv[2]));
function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const palette of Object.values(tokens.activities)) {
  assert.ok(1.05 / (0.05 + luminance(palette.strongAction)) >= 4.5);
  assert.ok(
    (0.05 + luminance(palette.surface)) /
      (0.05 + luminance(palette.strongCaption)) >=
      4.5,
  );
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const url of pages) {
      assert.ok(existsSync(url));
      const page = await browser.newPage({
        viewport: { width: 728, height: 1090 },
        reducedMotion: "reduce",
        offline: true,
      });
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("requestfailed", (r) => errors.push(r.url().slice(0, 90)));
      page.on("request", (r) => {
        if (
          url === pages[1] &&
          r.url().startsWith("file:") &&
          r.url() !== url.href
        )
          errors.push(r.url());
      });
      await page.goto(url.href);
      const click = (s) => page.locator(s).first().click();
      const choose = (i) => click('[data-choice="' + i + '"]');
      const action = (name) => click('[data-do="' + name + '"]');
      const section = (i) => page.locator(".sections button").nth(i).click();
      const current = () => page.locator("#turn-title").textContent();
      const count = () =>
        page.locator(".stage .sn-progress").getAttribute("aria-valuenow");
      const fits = async () => {
        const issues = await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(Array.from(document.images, (el) => el.decode()));
          const issues = [];
          if (document.documentElement.scrollWidth > innerWidth)
            issues.push("page overflow");
          for (const el of document.querySelectorAll(
            ".sample, .sn-card-head, .sn-choice, .sn-list-item, .sn-button,.scene-top,.mix-head,.swatches button, .sections button",
          )) {
            if (el.scrollWidth > el.clientWidth + 2)
              issues.push(
                el.className + " overflow " + el.textContent.slice(0, 20),
              );
          }
          return issues;
        });
        assert.deepEqual(
          issues,
          [],
          url.pathname + " / " + page.viewportSize().width + " / " + issues,
        );
      };
      await fits();
      assert.equal(
        await page.evaluate(
          () => [...document.fonts].filter((f) => f.status === "loaded").length,
        ),
        2,
      );
      assert.equal(await page.locator(".turn .sn-button").isDisabled(), true);
      await choose(0);
      await action("predict");
      assert.equal(await current(), "What did Mia pick?");
      assert.equal(
        await page.locator(".sn-choice[aria-pressed=true]").count(),
        0,
      );
      await choose(1);
      await action("finish");
      assert.equal(await current(), "You called it!");
      assert.equal(await count(), "1");
      await action("start");
      assert.equal(await current(), "A note from Mia");
      await action("finish");
      await action("next");
      await choose(0);
      await action("finish");
      assert.equal(await count(), "3");
      await action("reward");
      assert.equal(await current(), "Two daisies for two");
      await action("closet");
      await fits();
      await click("#close");
      await action("reset");
      assert.equal(await count(), "0");
      await click("#contrast input");
      for (const [i, name] of ["note", "game", "question"].entries()) {
        await click('[data-task="' + [1, 2, 0][i] + '"]');
        const color = await page
          .locator(".sn-card .sn-button")
          .evaluate((el) => getComputedStyle(el).backgroundColor);
        const expected = tokens.activities[name].strongAction
          .slice(1)
          .match(/../g)
          .map((s) => parseInt(s, 16));
        assert.equal(color, "rgb(" + expected.join(", ") + ")");
      }
      for (let i = 0; i < 5; i++) {
        await section(i);
        for (const width of [320, 375, 661, 728, 1100]) {
          await page.setViewportSize({ width, height: 1060 });
          await fits();
        }
        if (i >= 2) {
          const buttons = page.locator("#view button");
          assert.equal(await buttons.count(), [43, 7, 9][i - 2]);
          await buttons.last().click();
          await fits();
          await click("#close");
        }
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), url.pathname.split("/").pop(), "passed");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
