import { expect, test } from "@playwright/test";

const GLIDER = [[2, 3], [3, 4], [4, 2], [4, 3], [4, 4]];

const button = (page, name) => page.getByRole("button", { name, exact: true });

// Finds the eggs by looking for yolk at the center of each cell.
function eggs(page) {
  return page.locator("canvas").evaluate((canvas) => {
    const { width, height } = canvas.getBoundingClientRect();
    const cols = Math.round(width / 16);
    const size = width / cols;
    const scale = canvas.width / width;
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    const found = [];
    for (let row = 0; row < Math.floor(height / size); row++) {
      for (let col = 0; col < cols; col++) {
        const x = Math.floor((col + 0.5) * size * scale);
        const y = Math.floor((row + 0.5) * size * scale);
        const i = (y * canvas.width + x) * 4;
        const [r, g, b] = data.subarray(i, i + 3);
        if (r > 200 && g > 150 && g < 215 && b < 100) found.push([row, col]);
      }
    }
    return found;
  });
}

async function centerOf(page, [row, col]) {
  const { x, y, width } = await page.locator("canvas").boundingBox();
  const size = width / Math.round(width / 16);
  return [x + (col + 0.5) * size, y + (row + 0.5) * size];
}

async function clickCell(page, cell) {
  await page.mouse.click(...await centerOf(page, cell));
}

async function expectEggs(page, cells) {
  await expect.poll(() => eggs(page)).toEqual(cells);
}

async function clear(page) {
  await button(page, "Clear").click();
  await expectEggs(page, []);
}

test.describe("editing", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect.poll(async () => (await eggs(page)).length).toBeGreaterThan(0);
  });

  test("starts paused", async ({ page }) => {
    await expect(button(page, "Start")).toBeVisible();
    const before = await eggs(page);
    await page.waitForTimeout(500);
    expect(await eggs(page)).toEqual(before);
  });

  test("clicking adds and removes an egg", async ({ page }) => {
    await clear(page);
    await clickCell(page, [3, 5]);
    await expectEggs(page, [[3, 5]]);
    await clickCell(page, [3, 5]);
    await expectEggs(page, []);
  });

  test("tapping adds an egg", async ({ page, hasTouch }) => {
    test.skip(!hasTouch, "needs a touch screen");
    await clear(page);
    await page.touchscreen.tap(...await centerOf(page, [3, 5]));
    await expectEggs(page, [[3, 5]]);
  });

  test("a fast drag leaves no gaps, and dragging from an egg erases", async ({ page }) => {
    await clear(page);
    for (const expected of [[2, 3, 4, 5, 6, 7, 8].map((col) => [4, col]), []]) {
      await page.mouse.move(...await centerOf(page, [4, 2]));
      await page.mouse.down();
      await page.mouse.move(...await centerOf(page, [4, 8]));
      await page.mouse.up();
      await expectEggs(page, expected);
    }
  });

  test("the edges of the grid can be clicked", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error));
    await clear(page);
    const { x, y, width, height } = await page.locator("canvas").boundingBox();
    await page.mouse.click(x, y);
    await page.mouse.click(x + width - 1, y + height - 1);
    await expect.poll(async () => (await eggs(page)).length).toBe(2);
    expect(errors).toEqual([]);
  });

  test("the keyboard can add an egg", async ({ page }) => {
    await clear(page);
    await page.locator("canvas").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await eggs(page)).length).toBe(1);
    await expect(page.getByRole("status")).toHaveText(/^Row \d+, column \d+, egg$/);
  });

  test("scramble fills an empty grid", async ({ page }) => {
    await clear(page);
    await button(page, "Scramble").click();
    await expect.poll(async () => (await eggs(page)).length).toBeGreaterThan(20);
  });

  test("resizing keeps the eggs that still fit", async ({ page }) => {
    const before = (await eggs(page)).length;
    const { width, height } = page.viewportSize();
    await page.setViewportSize({ width: width + 160, height: height + 160 });
    await expect.poll(async () => (await page.locator("canvas").boundingBox()).width).toBe(width + 160);
    await expect.poll(async () => (await eggs(page)).length).toBe(before);
  });

  test("the controls fit on screen, below the grid", async ({ page }) => {
    const { width, height } = page.viewportSize();
    const grid = await page.locator("canvas").boundingBox();
    for (const control of [button(page, "Start"), button(page, "Scramble"), button(page, "Clear"), page.getByLabel("Speed")]) {
      const box = await control.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y).toBeGreaterThanOrEqual(grid.y + grid.height);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
});

test.describe("running", () => {
  // At speed 5 a generation takes 100ms. Pressing Start also runs one straight away.
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.goto("/");
    await page.clock.pauseAt(60_000);
    await page.getByLabel("Speed").fill("5");
    await button(page, "Clear").click();
    for (const cell of GLIDER) await clickCell(page, cell);
    await page.clock.runFor(20);
    expect(await eggs(page)).toEqual(GLIDER);
  });

  // A glider moves one cell down and right every four generations.
  const gliderAfter = (generations) =>
    GLIDER.map(([row, col]) => [row + generations / 4, col + generations / 4]);

  test("start runs the game and pause stops it", async ({ page }) => {
    await button(page, "Start").click();
    await page.clock.runFor(350);
    expect(await eggs(page)).toEqual(gliderAfter(4));
    await button(page, "Pause").click();
    await page.clock.runFor(1000);
    expect(await eggs(page)).toEqual(gliderAfter(4));
  });

  test("pausing and restarting quickly does not speed it up", async ({ page }) => {
    for (const name of ["Start", "Pause", "Start", "Pause", "Start", "Pause", "Start"]) {
      await button(page, name).click();
    }
    await page.clock.runFor(450);
    expect(await eggs(page)).toEqual(gliderAfter(8));
  });

  test("the speed slider changes the pace", async ({ page }) => {
    await page.getByLabel("Speed").fill("1");
    await button(page, "Start").click();
    await page.clock.runFor(1600);
    expect(await eggs(page)).toEqual(gliderAfter(4));
  });
});
