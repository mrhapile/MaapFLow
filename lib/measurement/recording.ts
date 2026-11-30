export const maxAudioBytes = 2 * 1024 * 1024;
export const maxRecordingMs = 30_000;
export const recordingSampleRate = 16_000;
export const maxRecordingSamples = recordingSampleRate * maxRecordingMs / 1000;
export const speechConsent = "I agree to send this recording to OpenAI for transcription. MaapFlow saves the transcript when I save the draft and does not store the recording. OpenAI processes the audio under the API project's data controls.";

export function encodeSpeechWave(channels: Float32Array[]) {
  const samples = Math.min(channels[0]?.length ?? 0, maxRecordingSamples);
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  view.setUint32(0, 0x52494646); // RIFF
  view.setUint32(4, buffer.byteLength - 8, true);
  view.setUint32(8, 0x57415645); // WAVE
  view.setUint32(12, 0x666d7420); // fmt
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, recordingSampleRate, true);
  view.setUint32(28, recordingSampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461); // data
  view.setUint32(40, samples * 2, true);
  for (let index = 0; index < samples; index++) {
    const mixed = channels.reduce((sum, channel) => sum + channel[index], 0) / channels.length;
    view.setInt16(44 + index * 2, Math.round(Math.max(-1, Math.min(1, mixed)) * 32767), true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}
