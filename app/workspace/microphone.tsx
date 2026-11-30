"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/app/ui/presentation";
import { encodeSpeechWave, maxAudioBytes, maxRecordingMs, recordingSampleRate, speechConsent } from "@/lib/measurement/recording";

export default function Microphone({ onUpload, disabled, uploadLabel }: {
  onUpload: (audio: Blob, key: string) => Promise<void>;
  disabled?: boolean;
  uploadLabel: string;
}) {
  const [consent, setConsent] = useState(false);
  const [clip, setClip] = useState<{ audio: Blob; key: string } | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const started = performance.now();
    const interval = window.setInterval(() => setElapsed(Math.min(maxRecordingMs, performance.now() - started)), 200);
    return () => window.clearInterval(interval);
  }, [recording]);

  async function start() {
    setBusy(true);
    setMessage("");
    setClip(null);
    setElapsed(0);
    try {
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4"].find((type) => window.MediaRecorder?.isTypeSupported(type));
      if (!mimeType || !navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't record here. Use Wispr or typed text.");
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        input.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = input;
      const next = new MediaRecorder(input, { mimeType });
      const chunks: Blob[] = [];
      let bytes = 0;
      next.ondataavailable = (event) => {
        bytes += event.data.size;
        if (bytes <= maxAudioBytes) chunks.push(event.data);
        else if (next.state === "recording") next.stop();
      };
      next.onstop = async () => {
        window.clearTimeout(timer.current);
        input.getTracks().forEach((track) => track.stop());
        if (!mounted.current) return;
        setRecording(false);
        if (bytes > maxAudioBytes || !bytes) {
          setMessage("The recording was empty or larger than 2 MiB. Try a shorter recording.");
          return;
        }
        setBusy(true);
        try {
          const clip = new Blob(chunks, { type: next.mimeType });
          const decoder = new OfflineAudioContext(1, 1, recordingSampleRate);
          const decoded = await decoder.decodeAudioData(await clip.arrayBuffer());
          const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
          if (!mounted.current) return;
          setClip({ audio: encodeSpeechWave(channels), key: crypto.randomUUID() });
          setMessage("Recording ready to send.");
        } catch {
          if (mounted.current) setMessage("The browser could not prepare this recording. Use Wispr or typed text.");
        } finally {
          if (mounted.current) setBusy(false);
        }
      };
      next.onerror = () => {
        window.clearTimeout(timer.current);
        input.getTracks().forEach((track) => track.stop());
        setRecording(false);
        setMessage("Recording failed. Try again or use Wispr or typed text.");
      };
      next.start(500);
      recorder.current = next;
      setRecording(true);
      timer.current = window.setTimeout(() => {
        if (next.state === "recording") next.stop();
      }, maxRecordingMs);
    } catch (error) {
      stream.current?.getTracks().forEach((track) => track.stop());
      setMessage(error instanceof Error ? error.message : "Microphone unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function upload() {
    if (!clip) return;
    setBusy(true);
    try {
      await onUpload(clip.audio, clip.key);
      setClip(null);
      setConsent(false);
      setMessage("Transcription complete.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="recording">
    <div className="recording-display">
      <p><Icon name="mic" /><strong>{recording ? "Recording" : clip ? "Recording ready" : "Direct audio capture"}</strong></p>
      <progress aria-label="Recording time" value={elapsed} max={maxRecordingMs} />
      <p className="recording-time" aria-hidden="true">00:{String(Math.floor(elapsed / 1000)).padStart(2, "0")} / 00:30</p>
    </div>
    <label className="check-label"><input type="checkbox" checked={consent} disabled={busy || recording} onChange={(event) => {
      setConsent(event.target.checked);
      if (!event.target.checked) { setClip(null); setMessage(""); }
    }} />{speechConsent}</label>
    <div className="button-row">
      {recording
        ? <button type="button" onClick={() => { if (recorder.current?.state === "recording") recorder.current.stop(); }} className="button-warning">Stop recording</button>
        : <button type="button" className="button-secondary" onClick={start} disabled={!consent || busy || disabled}>{clip ? "Record again" : "Start recording"}</button>}
      {clip && <button type="button" onClick={upload} disabled={!consent || busy || disabled}>{busy ? "Sending…" : uploadLabel}</button>}
    </div>
    {recording && <p role="status">Recording · up to 30 seconds</p>}
    {message && <p role="status">{message}</p>}
  </div>;
}
