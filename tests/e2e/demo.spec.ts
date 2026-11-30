import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("the key-free demo runs capture through an approved CSV", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Try demo mode" }).click();
  await expect(page.getByRole("heading", { name: "Capture a measurement" })).toBeVisible();
  for (const label of ["Demo mode", "Riverside Tower", "Level 2", "RCC Slab S-101", "pending", "returned", "approved"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Microphone transcription · Key not set", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Use example" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("What unit is the thickness (15) in?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm measurement" })).toBeDisabled();
  const thickness = page.locator(".dimension").filter({ has: page.getByRole("heading", { name: /^thickness/i }) });
  await thickness.getByRole("button", { name: "Edit thickness" }).click();
  await thickness.getByLabel("Unit").selectOption("cm");
  await thickness.getByRole("button", { name: "Apply correction", exact: true }).click();
  await expect(page.getByText("5 m × 4 m × 15 cm = 3.000 m³", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm measurement" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();

  const measurement = page.getByRole("article", { name: "Measurement 4" });
  await expect(measurement.getByText("pending")).toBeVisible();
  const role = page.getByRole("combobox", { name: "Role" });
  await role.selectOption("reviewer");
  await measurement.getByText("Revision 1").click();
  await measurement.getByRole("button", { name: "Return for correction" }).click();
  await expect(measurement.getByRole("button", { name: "Return revision" })).toBeDisabled();
  await measurement.getByLabel("Return reason").fill("Correct width to 5 m.");
  await measurement.getByRole("button", { name: "Return revision" }).click();

  await role.selectOption("engineer");
  await measurement.getByText("Revision 1").click();
  await expect(measurement.getByText("Return reason · Correct width to 5 m.")).toBeVisible();
  await measurement.getByRole("button", { name: "Create new revision" }).click();
  const width = page.locator(".dimension").filter({ has: page.getByRole("heading", { name: /^width/i }) });
  await width.getByRole("button", { name: "Edit width" }).click();
  await width.getByLabel("Value").fill("5");
  await width.getByRole("button", { name: "Apply correction", exact: true }).click();
  await page.getByRole("button", { name: "Confirm measurement" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();

  await role.selectOption("reviewer");
  await measurement.getByText("Revision 2").click();
  await expect(measurement.getByText("5 m × 5 m × 15 cm = 3.750 m³", { exact: true })).toBeVisible();
  await measurement.getByRole("button", { name: "Approve revision" }).click();
  await measurement.getByText("Revision 1").click();
  await expect(measurement.getByText("5 m × 4 m × 15 cm = 3.000 m³", { exact: true })).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download approved CSV" }).click();
  const csv = await readFile(await (await downloading).path(), "utf8");
  expect(csv).toContain('"2","3.75"');
  expect(csv).toContain('"1","1.6"');
  expect(csv).not.toContain('"1","3"');
});
