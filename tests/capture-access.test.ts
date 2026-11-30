import { describe, expect, it } from "vitest";
import { canCreateCapture, isAllowedCaptureContext } from "../lib/server/capture-access";

describe("capture access",()=>{
  it("allows only engineer memberships to create drafts",()=>{
    expect(canCreateCapture("engineer")).toBe(true);
    expect(canCreateCapture("reviewer")).toBe(false);
    expect(canCreateCapture(null)).toBe(false);
  });
  it("requires location and BOQ selection to match the selected project",()=>{
    expect(isAllowedCaptureContext({selectedProjectId:"p1",selectedLocationProjectId:"p1",selectedBoqItemId:"b1",linkedBoqItemId:"b1"})).toBe(true);
    expect(isAllowedCaptureContext({selectedProjectId:"p1",selectedLocationProjectId:"p2",selectedBoqItemId:"b1",linkedBoqItemId:"b1"})).toBe(false);
    expect(isAllowedCaptureContext({selectedProjectId:"p1",selectedLocationProjectId:"p1",selectedBoqItemId:"b2",linkedBoqItemId:"b1"})).toBe(false);
  });
});
