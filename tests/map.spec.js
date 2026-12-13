import { test, expect } from "@playwright/test";

// Smoke tests for the map home page, run at 1440px and 375px (see
// playwright.config.js). Needs the local app + API running with places
// seeded (npm run seed:places -w server).

test.beforeEach(async ({ page }) => {
  // Skip the first-visit guided tour so it doesn't cover the map.
  await page.addInitScript(() => localStorage.setItem("how-to-use-tour-seen", "1"));
  await page.goto("/");
  // The welcome card shows on every load — dismiss it.
  await page.getByRole("button", { name: "Let's start" }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
});

test("map tiles load with the river-dimming filter", async ({ page }) => {
  await expect(page.locator(".chitwan-base-tile img.leaflet-tile-loaded").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#chitwan-base-tile-filter")).toHaveCount(1);
  const filter = await page.locator(".chitwan-base-tile").first().evaluate((el) => getComputedStyle(el).filter);
  expect(filter).toContain("chitwan-base-tile-filter");
});

test("place names show, with the city bigger than localities", async ({ page }) => {
  const labels = page.locator(".chitwan-place-label span");
  await expect(labels.first()).toBeVisible({ timeout: 20_000 });
  expect(await labels.count()).toBeGreaterThan(5);

  const sizes = await labels.evaluateAll((els) =>
    els.map((el) => ({ text: el.textContent, size: parseFloat(getComputedStyle(el).fontSize), upper: getComputedStyle(el).textTransform }))
  );
  const city = sizes.find((s) => s.text === "Bharatpur");
  const locality = sizes.find((s) => s.upper === "uppercase");
  if (city && locality) expect(city.size).toBeGreaterThan(locality.size);
  // No junk names from the OSM data.
  expect(sizes.map((s) => s.text)).not.toContain("sunderbasti,patihani");
});

test("search finds a place from the gazetteer", async ({ page }) => {
  const search = page.getByPlaceholder(/Search/);
  await search.fill("Mangal");
  await expect(page.getByRole("button", { name: /Mangalpur/ }).first()).toBeVisible();
});

test("no sideways page scroll", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("screenshot of the opening view", async ({ page }, testInfo) => {
  await expect(page.locator(".chitwan-place-label span").first()).toBeVisible({ timeout: 20_000 });
  // Wait until every visible base-map tile has finished downloading, or the
  // screenshot shows a black map.
  await page.waitForFunction(
    () => {
      const tiles = [...document.querySelectorAll(".chitwan-base-tile img")];
      return tiles.length > 0 && tiles.every((t) => t.complete && t.classList.contains("leaflet-tile-loaded"));
    },
    null,
    { timeout: 30_000 }
  );
  await page.waitForTimeout(800); // tile fade-in
  await page.screenshot({ path: `screenshots/${testInfo.project.name}-map.png` });
});

test("landmark pins are solid-coloured with a coloured name beside them", async ({ page }) => {
  // Zoom into central Bharatpur, where hospitals and restaurants show.
  await page.getByPlaceholder(/Search/).fill("Bharatpur");
  await page.getByRole("button", { name: /^Bharatpur$/ }).first().click();
  await page.waitForTimeout(2000);
  const { width, height } = page.viewportSize();
  for (let i = 0; i < 6; i++) {
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(600);
  }

  // A landmark pin: the teardrop path is filled with the category colour
  // (not white), and the label has no background box.
  const pinPath = page.locator("svg.chitwan-poi-pin path").first();
  await expect(pinPath).toBeVisible({ timeout: 20_000 });
  expect((await pinPath.getAttribute("fill")).toLowerCase()).not.toBe("#ffffff");

  const label = page.locator(".chitwan-poi-label").first();
  await expect(label).toBeVisible();
  const style = await label.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }));
  expect(style.bg).toBe("rgba(0, 0, 0, 0)");
  expect(style.color).not.toBe("rgb(255, 255, 255)");

  await page.screenshot({ path: `screenshots/${test.info().project.name}-landmark-pins.png` });
});
