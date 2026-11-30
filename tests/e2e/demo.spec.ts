import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("the key-free demo runs capture through an approved CSV", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
  await expect(page.locator(".login-art")).toBeVisible();
  await page.getByRole("button", { name: "Try demo mode" }).click();
  await expect(page.getByRole("heading", { name: "Set up a measurement" })).toBeVisible();
  for (const label of ["Demo mode", "Riverside Tower", "Level 2", "RCC Slab S-101"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }

  await page.getByRole("button", { name: "Continue to capture" }).click();
  await expect(page.getByRole("heading", { name: "New measurement" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Record", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Use example" }).click();
  await page.getByRole("button", { name: "Extract measurement" }).click();
  await expect(page.getByRole("heading", { name: "Missing unit clarification" })).toBeVisible();
  await expect(page.getByText("What unit is the thickness (15) in?")).toBeVisible();
  await expect(page.locator("mark")).toHaveText("thickness 15", { ignoreCase: true });
  await expect(page.getByRole("button", { name: "Confirm measurement" })).toBeDisabled();
  const thickness = page.locator(".dimension").filter({ has: page.getByRole("heading", { name: /^thickness/i }) });
  await thickness.getByLabel("Unit").selectOption("cm");
  await thickness.getByRole("button", { name: "Apply correction", exact: true }).click();
  const calculation = page.getByRole("region", { name: "Calculation" });
  await expect(calculation.getByText("5 m × 4 m × 0.15 m", { exact: true })).toBeVisible();
  await expect(calculation.getByText("3.000 m³", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm measurement" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("heading", { name: "Submitted for review" })).toBeVisible();
  await expect(page.getByText("3.000 m³", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View history" }).click();
  await expect(page.getByRole("heading", { name: "Audit timeline" })).toBeVisible();

  const role = page.getByRole("combobox", { name: "Role" });
  await role.selectOption("reviewer");
  await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Slab B" })).toContainText("returned");
  await page.getByLabel("Review status").selectOption("pending");
  await expect(page.getByRole("row").filter({ hasText: "Slab B" })).toHaveCount(0);
  const openRevision = (number: number) => page.getByRole("button", { name: `Open revision ${number} for Measurement 4` });
  await openRevision(1).click();
  const returnButton = page.getByRole("button", { name: "Return for correction" });
  await returnButton.click();
  const dialog = page.getByRole("dialog", { name: "Return for correction" });
  await expect(dialog.getByRole("button", { name: "Return revision" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(returnButton).toBeFocused();
  await returnButton.click();
  await dialog.getByLabel("Return reason").fill("Correct width to 5 m.");
  await dialog.getByRole("button", { name: "Return revision" }).click();
  await expect(page.getByText("Correct width to 5 m.", { exact: false })).toBeVisible();

  await role.selectOption("engineer");
  await page.getByRole("button", { name: "Back to history" }).click();
  await openRevision(1).click();
  await page.getByRole("button", { name: "Create new revision" }).click();
  const original = page.locator(".returned-snapshot");
  await expect(original).toContainText("Correct width to 5 m.");
  await expect(original.getByText("3.000 m³", { exact: true })).toBeVisible();
  const width = page.locator(".dimension").filter({ has: page.getByRole("heading", { name: /^width/i }) });
  await width.getByRole("button", { name: "Edit width" }).click();
  await width.getByLabel("Value").fill("5");
  await width.getByRole("button", { name: "Apply correction", exact: true }).click();
  await page.getByRole("button", { name: "Confirm measurement" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("3.750 m³", { exact: true })).toBeVisible();

  await role.selectOption("reviewer");
  await openRevision(2).click();
  await expect(calculation.getByText("3.750 m³", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Approve revision" }).click();
  await page.getByText("All revisions for this measurement", { exact: true }).click();
  const comparison = page.getByRole("region", { name: "Revision comparison" });
  await expect(comparison.getByText("3.000 m³", { exact: true })).toBeVisible();
  await expect(comparison.getByText("3.750 m³", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "REV-002" })).toContainText("3.75");
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download approved CSV" }).click();
  const csv = await readFile(await (await downloading).path(), "utf8");
  expect(csv).toContain('"2","3.75"');
  expect(csv).toContain('"1","1.6"');
  expect(csv).not.toContain('"1","3"');
});

test("sign-in, capture, and reviewer queue fit a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const expectPageFits = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  };
  await page.goto("/");
  await expect(page.locator(".login-art")).toBeHidden();
  await expectPageFits();
  await page.getByRole("button", { name: "Try demo mode" }).click();
  await page.getByRole("button", { name: "Continue to capture" }).click();
  await expect(page.getByLabel("Original transcript")).toBeVisible();
  await expectPageFits();
  await page.getByRole("button", { name: "Use example" }).click();
  await page.getByRole("button", { name: "Extract measurement" }).click();
  await expect(page.getByRole("heading", { name: "Missing unit clarification" })).toBeVisible();
  await expectPageFits();
  await page.getByRole("combobox", { name: "Role" }).selectOption("reviewer");
  await expect(page.getByRole("table", { name: "Measurement revisions" })).toBeVisible();
  await expectPageFits();
});
