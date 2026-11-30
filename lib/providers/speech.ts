import { maxAudioBytes, maxRecordingSamples, recordingSampleRate } from "../measurement/recording";

export interface SpeechTranscription { transcript: string; provider: string; model: string; }
export interface SpeechAdapter {
  readonly enabled: boolean;
  transcribe(audio: Blob): Promise<SpeechTranscription>;
}
const model = "gpt-transcribe";

export async function isSupportedRecording(audio: Blob) {
  if (audio.type !== "audio/wav" || audio.size < 46 || audio.size > maxAudioBytes) return false;
  const header = new DataView(await audio.slice(0, 44).arrayBuffer());
  const dataBytes = header.getUint32(40, true);
  return header.getUint32(0) === 0x52494646
    && header.getUint32(4, true) === audio.size - 8
    && header.getUint32(8) === 0x57415645
    && header.getUint32(12) === 0x666d7420
    && header.getUint32(16, true) === 16
    && header.getUint16(20, true) === 1              // PCM
    && header.getUint16(22, true) === 1              // mono
    && header.getUint32(24, true) === recordingSampleRate
    && header.getUint32(28, true) === recordingSampleRate * 2
    && header.getUint16(32, true) === 2
    && header.getUint16(34, true) === 16
    && header.getUint32(36) === 0x64617461
    && dataBytes === audio.size - 44
    && dataBytes % 2 === 0
    && dataBytes / 2 <= maxRecordingSamples;
}

export function createSpeechAdapter(provider = process.env.SPEECH_PROVIDER, key = process.env.SPEECH_API_KEY): SpeechAdapter {
  const enabled = provider === "openai" && Boolean(key);
  return {
    enabled,
    async transcribe(audio) {
      if (!enabled) throw new Error("Direct speech capture is disabled.");
      if (!await isSupportedRecording(audio)) throw new Error("Unsupported recording.");
      const form = new FormData();
      form.append("file", audio, "recording.wav");
      form.append("model", model);
      form.append("prompt", "Transcribe the actual English or Hinglish speech. Preserve spoken dimensions and units and do not add missing units.");
      const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST", headers: { Authorization: "Bearer " + key }, body: form, signal: AbortSignal.timeout(30_000)
      });
      if (!response.ok) throw new Error("Speech provider rejected the recording.");
      const { text } = await response.json();
      if (typeof text !== "string" || !text.trim() || text.length > 10_000) throw new Error("Speech provider returned an unusable transcript.");
      return { transcript: text, provider: "openai", model };
    }
  };
}
