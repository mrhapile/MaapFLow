import type { DraftAssessment } from "@/lib/measurement/intelligence";

export default function DemoFormula({ assessment }: { assessment: DraftAssessment }) {
  if (!assessment.quantity) return null;
  const [whole, fraction = ""] = assessment.quantity.display.split(".");
  const factors = assessment.fields.map(({ value, unit }) => `${value} ${unit}`).join(" × ");
  return <p className="demo-formula" aria-label="Volume formula">{factors} = <strong>{whole}.{fraction.padEnd(3, "0")} m³</strong></p>;
}
