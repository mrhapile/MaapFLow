export function canCreateCapture(role: string | null | undefined): boolean {
  return role === "engineer";
}
export function isAllowedCaptureContext(input: {
  selectedProjectId: string;
  selectedLocationProjectId: string | null | undefined;
  selectedBoqItemId: string;
  linkedBoqItemId: string | null | undefined;
}): boolean {
  return input.selectedLocationProjectId === input.selectedProjectId && input.linkedBoqItemId === input.selectedBoqItemId;
}
