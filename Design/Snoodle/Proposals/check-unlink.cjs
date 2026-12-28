const { chromium, webkit } = require(
  require.resolve("playwright", {
    paths: [
      __dirname,
      require("node:path").resolve(__dirname, "../../../Together"),
    ],
  }),
);
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
async function exercise(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 728, height: 1000 },
      offline: true,
      reducedMotion: "reduce",
    });
    const issues = [];
    page.on("pageerror", (err) => issues.push(err.message));
    page.on("request", (req) => {
      if (!/^(file|data):/.test(req.url())) issues.push(req.url());
    });
    page.setDefaultTimeout(2500);
    const url = pathToFileURL(
      require("node:path").join(__dirname, "Spare-key.html"),
    ).href;
    await page.goto(url + "#unlink");
    await page.evaluate(() => document.fonts.ready);
    const seats = ["#host", "#guest"];
    const mine = ["Your welcome note", "Your sketch"];
    const sample = ["Movie picnic", "Beach day"];
    const items = (seat) =>
      page.locator(seats[seat] + " .itemText b").allTextContents();
    const act = async (seat, id) =>
      page.locator(seats[seat] + " [data-do=" + id + "]").click();
    const reset = () => page.locator("#unlinkPreview").click();
    const fit = async () => {
      const errors = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".sheet,.footer,.memoryCard,.memoryList,.memoryOpen,.itemText,.top,.sn-button",
          ),
        ]
          .filter(
            (el) =>
              el.offsetWidth &&
              (el.scrollWidth > el.clientWidth + 3 ||
                el.scrollHeight > el.clientHeight + 3 ||
                (el.classList.contains("footer") &&
                  el.getBoundingClientRect().bottom >
                    el.closest(".sheet").getBoundingClientRect().bottom + 1)),
          )
          .map((el) => el.className + " " + el.textContent.slice(0, 40)),
      );
      if (errors.length) issues.push(...errors);
    };
    // Two partners can each opt in or out of each of the two shared memories.
    for (let mask = 0; mask < 16; mask++) {
      await reset();
      const kept = [];
      for (let idx = 0; idx < 2; idx++) {
        for (const seat of [0, 1]) {
          const before = idx === 0 || seat === 0;
          const after = !!(mask & (1 << (idx * 2 + seat)));
          if (before !== after) await act(seat, "keep" + idx);
          assert.equal(
            await page
              .locator(seats[seat] + " [data-do=keep" + idx + "]")
              .getAttribute("aria-pressed"),
            String(after),
          );
        }
        if (((mask >> (idx * 2)) & 3) === 3) kept.push(sample[idx]);
      }
      for (const seat of [0, 1]) {
        await act(seat, "reviewLeave");
        assert.deepEqual(await items(seat), [mine[seat], ...kept]);
      }
      await fit();
      await act(mask % 2, "unlinkNow");
      for (const seat of [0, 1]) {
        assert.deepEqual(await items(seat), [mine[seat], ...kept]);
        await act(seat, "read0");
        if (seat === 0)
          assert.match(await page.locator("#host").innerText(), /sunny side/);
        else
          assert.equal(await page.locator("#guest .memoryOpen svg").count(), 1);
        await act(seat, "backArchive");
      }
      assert.equal(
        await page.locator("[data-do^=keep],[data-do=unlinkNow]").count(),
        0,
      );
      await fit();
    }
    await reset();
    await act(1, "keep1");
    await act(0, "reviewLeave");
    assert.deepEqual(await items(0), [mine[0], ...sample]);
    await act(1, "keep0");
    assert.deepEqual(await items(0), [mine[0], sample[1]]);
    await act(0, "stay");
    assert.equal(
      await page.locator("#guest [data-do=keep0]").getAttribute("aria-pressed"),
      "false",
    );
    await act(0, "reviewLeave");
    await act(0, "unlinkNow");
    await act(1, "read1");
    await fit();
    assert.match(
      await page.locator("#guest .memorySheet").innerText(),
      /Beach day/,
    );
    assert.doesNotMatch(
      await page.locator("#guest .memorySheet").innerText(),
      /Movie picnic|sunny side/,
    );
    for (const width of [728, 360, 320]) {
      await page.setViewportSize({ width, height: 1110 });
      await reset();
      await fit();
      const show = async (seat) => {
        if (width < 600)
          await page.locator('[data-phone="' + seat + '"]').click();
      };
      await act(0, "widgetView");
      await act(0, "widgetHug");
      await show(1);
      await act(1, "widgetView");
      await fit();
      assert.match(
        await page.locator("#guest").textContent(),
        /Mia sent you a hug/,
      );
      await act(1, "closeWidget");
      await act(1, "reviewLeave");
      await fit();
      await act(1, "unlinkNow");
      await fit();
      await act(1, "widgetView");
      assert.equal(await page.locator(".idleTile").count(), 2);
      assert.equal(await page.locator("[data-do=widgetHug]").count(), 0);
      assert.doesNotMatch(await page.locator("#guest").textContent(), /Mia/);
      await show(0);
      await act(0, "closeWidget");
      await act(0, "read1");
      await fit();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.locator("#installPreview").click();
    await act(1, "download");
    await act(1, "reopen");
    await act(1, "apple");
    await act(1, "accept");
    await act(0, "allow");
    assert.match(
      await page.locator("#guest").innerText(),
      /Mia hid a surprise/,
    );
    assert.deepEqual(issues, []);
    console.log(
      engine.name(),
      "all 16 combinations, revocation, simultaneous review, individual archives, disabled widgets, pairing and 3 layouts passed",
    );
  } finally {
    await browser.close();
  }
}
Promise.all([exercise(webkit), exercise(chromium)]).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
