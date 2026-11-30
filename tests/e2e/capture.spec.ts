import { test, expect, type Page } from "@playwright/test";

const projectId = "11111111-1111-4111-8111-111111111111";
const locationId = "22222222-2222-4222-8222-222222222222";
const boqItemId = "33333333-3333-4333-8333-333333333333";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
}

test("engineer saves Wispr draft, clarifies, corrects, confirms and reloads", async ({ page }) => {
  await signIn(page, "engineer@maapflow.local", "MaapFlow-Engineer-7k2!");
  await page.getByRole("combobox", { name: "Project", exact: true }).selectOption(projectId);
  await page.getByRole("combobox", { name: "Location", exact: true }).selectOption(locationId);
  await page.getByRole("combobox", { name: "BOQ item", exact: true }).selectOption(boqItemId);
  await page.getByRole("button", { name: "Continue to capture" }).click();
  await page.getByRole("button", { name: "Wispr dictation" }).click();
  await page.getByLabel("Original transcript").fill("  Length 14.5 m, width 3 m, thickness 150  ");
  await page.getByRole("button", { name: "Extract measurement" }).click();
  await expect(page.getByText("What unit is the thickness (150) in?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm measurement" })).toBeDisabled();

  const thickness = page.locator(".dimension").filter({ has: page.getByRole("heading", { name: /^thickness/i }) });
  await thickness.getByRole("combobox", { name: "Unit", exact: true }).selectOption("mm");
  await thickness.getByRole("button", { name: "Apply correction", exact: true }).click();
  await expect(page.locator(".volume-display").getByText("6.525 m³", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm measurement" }).click();
  await expect(page.getByText("Measurement confirmed", { exact: true })).toBeVisible();

  const drafts = page.getByRole("combobox", { name: "Open a saved draft", exact: true });
  await expect(drafts).not.toHaveValue("");
  const id = await drafts.inputValue();
  expect(id).toBeTruthy();
  await page.reload();
  await drafts.selectOption(id);
  await expect(page.getByText("Measurement confirmed", { exact: true })).toBeVisible();
  const width = page.locator(".dimension").filter({ has: page.getByRole("heading", { name: /^width/i }) });
  await width.getByRole("button", { name: "Dictate correction" }).click();
  await width.getByLabel("Correction transcript").fill("width 4 metres");
  await width.getByRole("button", { name: "Apply spoken correction" }).click();
  await expect(page.locator(".volume-display").getByText("8.700 m³", { exact: true })).toBeVisible();
  await expect(page.getByText("Measurement confirmed", { exact: true })).toHaveCount(0);
});

test("reviewer can sign in but cannot capture; signed-out requests are rejected", async ({ page }) => {
  expect((await page.request.get("/api/v1/context")).status()).toBe(401);
  await signIn(page, "reviewer@maapflow.local", "MaapFlow-Reviewer-4v8!");
  await page.getByRole("combobox", { name: "Project", exact: true }).selectOption(projectId);
  await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to capture" })).toHaveCount(0);
  const result = await page.request.post("/api/v1/captures/text", { data: {
    projectId, locationId, boqItemId, source: "typed", transcript: "length 14.5 m", idempotencyKey: crypto.randomUUID()
  } });
  expect(result.status()).toBe(403);
});

test("engineer recovers a local draft and syncs it after reconnecting", async ({ page, context }) => {
  await signIn(page, "engineer@maapflow.local", "MaapFlow-Engineer-7k2!");
  await page.getByRole("combobox", { name: "Project", exact: true }).selectOption(projectId);
  await page.getByRole("combobox", { name: "Location", exact: true }).selectOption(locationId);
  await page.getByRole("combobox", { name: "BOQ item", exact: true }).selectOption(boqItemId);
  await page.getByRole("button", { name: "Continue to capture" }).click();
  await context.setOffline(true);
  const transcript = "Length 4 m, width 5 m, thickness 150 mm";
  await page.getByLabel("Original transcript").fill(transcript);
  await page.getByText("Draft saved on this device.", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Use Retry sync after reconnecting.", { exact: false })).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByLabel("Original transcript")).toHaveValue(transcript);
  await page.getByRole("button", { name: "Retry sync" }).click();
  await expect(page.locator(".volume-display").getByText("3.000 m³", { exact: true })).toBeVisible();
});

test("independent reviewer returns, approves a new revision, and exports only approved rows", async ({ page, browser }) => {
  const reviewerContext = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
  try {
    const reviewer = await reviewerContext.newPage();
    await signIn(page, "engineer@maapflow.local", "MaapFlow-Engineer-7k2!");
    await signIn(reviewer, "reviewer@maapflow.local", "MaapFlow-Reviewer-4v8!");
    await page.getByRole("combobox", { name: "Project", exact: true }).selectOption(projectId);
    await page.getByRole("combobox", { name: "Location", exact: true }).selectOption(locationId);
    await page.getByRole("combobox", { name: "BOQ item", exact: true }).selectOption(boqItemId);
    await page.getByRole("button", { name: "Continue to capture" }).click();
    const marker = crypto.randomUUID();
    const transcript = "Length 4 m, width 5 m, thickness 150 mm. Test " + marker;
    await page.getByLabel("Original transcript").fill(transcript);
    await page.getByRole("button", { name: "Extract measurement" }).click();
    await expect(page.getByRole("heading", { name: "Measurement review and calculation" })).toBeVisible();
    const drafts = page.getByRole("combobox", { name: "Open a saved draft" });
    await expect(drafts).not.toHaveValue("");
    const capture = await drafts.inputValue();
    await page.getByRole("button", { name: "Confirm measurement" }).click();
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByRole("heading", { name: "Submitted for review" })).toBeVisible();
    await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();

    const history = "/api/v1/reviews?projectId=" + projectId + "&captureId=" + capture;
    const revision1 = (await (await reviewer.request.get(history)).json()).revisions[0].id;
    expect((await page.request.post("/api/v1/reviews/" + revision1 + "/approve")).status()).toBe(403);
    expect((await reviewer.request.post("/api/v1/reviews/" + revision1 + "/return", { data: { reason: "" } })).status()).toBe(422);
    expect((await reviewer.request.post("/api/v1/reviews/" + revision1 + "/return", { data: { reason: "Verify the width." } })).ok()).toBeTruthy();
    await page.getByRole("button", { name: "Reload draft" }).click();
    await page.getByRole("button", { name: "Confirm measurement" }).click();
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByRole("heading", { name: "Submitted for review" })).toBeVisible();
    await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();

    const revision2 = (await (await reviewer.request.get(history)).json()).revisions[0].id;
    const decisions = await Promise.all([
      reviewer.request.post("/api/v1/reviews/" + revision2 + "/approve"),
      reviewer.request.post("/api/v1/reviews/" + revision2 + "/approve")
    ]);
    expect(decisions.map((result) => result.status()).sort()).toEqual([200, 409]);
    const approved = await (await reviewer.request.get("/api/v1/exports?projectId=" + projectId)).json();
    const ids = approved.lines.map((line: { id: string }) => line.id);
    expect(ids).toContain(revision2);
    expect(ids).not.toContain(revision1);
    const key = crypto.randomUUID();
    const payload = { data: { id: projectId, ids, key } };
    const saved = await (await reviewer.request.post("/api/v1/exports", payload)).json();
    expect(await (await reviewer.request.post("/api/v1/exports", payload)).json()).toEqual(saved);
    const csv = await (await reviewer.request.get("/api/v1/exports/" + saved.id)).text();
    expect(csv).toContain(revision2);
    expect(csv).not.toContain(revision1);
    expect((await page.request.get("/api/v1/exports/" + saved.id)).status()).toBe(404);
  } finally { await reviewerContext.close(); }
});
