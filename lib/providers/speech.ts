export interface SpeechTranscription { transcript: string; provider: string; language: string; }
export interface SpeechAdapter {
  readonly enabled: boolean;
  transcribe(audio: Blob): Promise<SpeechTranscription>;
}
export function createSpeechAdapter(): SpeechAdapter {
  // B01–B02 are open. Audio is neither uploaded nor stored by this application.
  return { enabled: false, async transcribe() { throw new Error("Direct speech capture is disabled until provider, consent, retention, upload, format, and language decisions are approved."); } };
}
