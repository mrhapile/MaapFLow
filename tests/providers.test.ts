import { describe, expect, it } from "vitest";
import { createLlmExtractionAdapter, extractionProposalSchema } from "../lib/providers/llm";
import { createSpeechAdapter } from "../lib/providers/speech";

describe("provider boundaries",()=>{
  it("keeps LLM extraction disabled without approved configuration",async()=>{
    const adapter=createLlmExtractionAdapter(); expect(adapter.enabled).toBe(false);
    await expect(adapter.propose("length 2m")).rejects.toThrow("disabled");
  });
  it("validates constrained proposals and rejects extra authority fields",()=>{
    expect(extractionProposalSchema.safeParse({fields:[{name:"length",value:"2",unit:"m",evidence:"2m"}]}).success).toBe(true);
    expect(extractionProposalSchema.safeParse({fields:[{name:"length",value:"2",unit:"m",evidence:"2m",approved:true}]}).success).toBe(false);
    expect(extractionProposalSchema.safeParse({fields:[{name:"length",value:"2",unit:null,evidence:"2m"}],quantity:"4"}).success).toBe(false);
  });
  it("keeps direct speech disabled and rejects audio without network activity",async()=>{
    const adapter=createSpeechAdapter(); expect(adapter.enabled).toBe(false);
    await expect(adapter.transcribe(new Blob(["not sent"]))).rejects.toThrow("disabled");
  });
});
