"use client";

import { useEffect, useRef, useState } from "react";
import DraftReview, { type CaptureContext, type Draft, type Mutation } from "./draft-review";
import Microphone from "./microphone";
import { api, ApiError, jsonRequest } from "./api";
import { ExportPanel, RevisionPanel } from "./revision-panel";
import { readLocal, writeLocal, type LocalCapture, type LocalCorrection } from "./offline-drafts";

type Item = { id: string; code: string; name: string };
type Location = { id: string; name: string; boqItems: Item[] };
type Project = { id: string; name: string; role: string; locations: Location[] };
type SavedDraft = { id: string; source: string; created_at: string; locations: { name: string } | null };

async function sendAudio(context: CaptureContext, audio: Blob, idempotencyKey: string, purpose: string, allowAi: boolean) {
  const form = new FormData();
  for (const [name, value] of Object.entries(context)) form.set(name, value);
  form.set("audio", audio);
  form.set("idempotencyKey", idempotencyKey);
  form.set("purpose", purpose);
  form.set("consent", "true");
  form.set("allowAi", String(allowAi));
  return api<{ preview: string; transcript: string }>("captures/audio", { method: "POST", body: form });
}

export default function CaptureWorkspace({ speechEnabled, llmEnabled, account, engineer }: { speechEnabled: boolean; llmEnabled: boolean; account: string; engineer: boolean }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [saved, setSaved] = useState<SavedDraft[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [boqItemId, setBoqItemId] = useState("");
  const [transcript, setTranscript] = useState("");
  const [source, setSource] = useState<"typed" | "wispr" | "speech">("typed");
  const [allowAi, setAllowAi] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [speechPreview, setSpeechPreview] = useState<{ preview: string; transcript: string } | null>(null);
  const [online, setOnline] = useState(true);
  const [storageReady, setStorageReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState("");
  const [pendingCorrection, setPendingCorrection] = useState<LocalCorrection>();
  const [conflict, setConflict] = useState(false);
  const [captureConflict, setCaptureConflict] = useState(false);
  const [reviewRefresh, setReviewRefresh] = useState(0);
  const submission = useRef<{ signature: string; key: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const project = projects.find((item) => item.id === projectId);
  const location = project?.locations.find((item) => item.id === locationId);
  const context = { projectId, locationId, boqItemId };
  const canCapture = project?.role === "engineer" && Boolean(locationId && boqItemId);

  useEffect(() => {
    if (!online) return;
    api<{ projects: Project[] }>("context")
      .then((data) => { setProjects(data.projects); setLoaded(true); })
      .catch((error: Error) => setMessage(error.message));
    api<{ drafts: SavedDraft[] }>("captures")
      .then((data) => setSaved(data.drafts))
      .catch((error: Error) => setMessage(error.message));
  }, [online]);

  useEffect(() => {
    function connectivity() { setOnline(navigator.onLine); }
    connectivity();
    window.addEventListener("online", connectivity);
    window.addEventListener("offline", connectivity);
    return () => {
      window.removeEventListener("online", connectivity);
      window.removeEventListener("offline", connectivity);
    };
  }, []);

  useEffect(() => {
    if (!engineer) return;
    let active = true;
    Promise.all([readLocal(account, "capture"), readLocal(account, "correction")]).then(([local, correction]) => {
      if (!active) return;
      if (local) {
        setProjectId(local.projectId);
        setLocationId(local.locationId);
        setBoqItemId(local.boqItemId);
        setTranscript(local.transcript);
        setSource(local.source);
        setAllowAi(local.allowAi);
        setIdempotencyKey(local.idempotencyKey);
        setStorageStatus("Recovered an unsynced draft from this device.");
      }
      setPendingCorrection(correction);
      setStorageReady(true);
    }).catch(() => { if (active) setStorageStatus("Local drafts are unavailable on this device."); });
    return () => { active = false; };
  }, [account, engineer]);

  useEffect(() => {
    if (!storageReady || source === "speech") return;
    const local = transcript ? { projectId, locationId, boqItemId, source, transcript, allowAi, idempotencyKey } : null;
    let active = true;
    writeLocal(account, "capture", local).then(() => {
      if (active) setStorageStatus(local ? "Draft saved on this device. Sync to save it to MaapFlow." : "");
    }).catch(() => { if (active) setStorageStatus("Could not save this draft on this device."); });
    return () => { active = false; };
  }, [account, allowAi, boqItemId, idempotencyKey, locationId, projectId, source, storageReady, transcript]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "The request failed."); }
    finally { setBusy(false); }
  }

  async function openDraft(id: string) {
    setDraft(await api<Draft>("captures/" + id));
  }

  async function afterSave(id: string) {
    setIdempotencyKey("");
    setTranscript("");
    setSpeechPreview(null);
    setCaptureConflict(false);
    if (storageReady) await writeLocal(account, "capture", null).catch(() => setStorageStatus("Could not clear the local copy."));
    try { await openDraft(id); setSaved((await api<{ drafts: SavedDraft[] }>("captures")).drafts); }
    catch { setMessage("Draft saved. Reload the page to refresh your draft list."); }
  }

  async function saveDraft() {
    if (source === "speech") return;
    await run(async () => {
      const key = idempotencyKey || crypto.randomUUID();
      setIdempotencyKey(key);
      const local: LocalCapture = { ...context, source, transcript, allowAi, idempotencyKey: key };
      if (storageReady) {
        try { await writeLocal(account, "capture", local); }
        catch { setStorageStatus("Could not save this draft on this device."); }
      }
      if (!navigator.onLine) { setMessage("Offline. Use Sync draft after reconnecting."); return; }
      try {
        const data = await api<{ id: string }>("captures/text", jsonRequest("POST", local));
        await afterSave(data.id);
        setCaptureConflict(false);
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) setCaptureConflict(true);
        throw error;
      }
    });
  }

  async function syncCorrection(local: LocalCorrection) {
    if (!navigator.onLine) { setMessage("Offline. Sync the correction after reconnecting."); return; }
    try {
      setDraft(await api<Draft>("captures/" + local.draftId, jsonRequest("PATCH", local.mutation)));
      await writeLocal(account, "correction", null);
      setPendingCorrection(undefined);
      setConflict(false);
      setMessage("Correction synced.");
    } catch (error) {
      if (error instanceof ApiError && [403, 409].includes(error.status)) {
        setConflict(true);
        await openDraft(local.draftId).catch(() => {});
        setMessage("This draft changed on the server. Compare the current draft with your saved correction.");
        return;
      }
      if (error instanceof ApiError && error.status === 422) {
        await writeLocal(account, "correction", null);
        setPendingCorrection(undefined);
      }
      throw error;
    }
  }

  function editDraft(mutation: Mutation) {
    if (!draft) return;
    const open = draft;
    void run(async () => {
      if (mutation.action === "confirm") {
        setDraft(await api<Draft>("captures/" + open.id, jsonRequest("PATCH", mutation)));
        return;
      }
      const local = { draftId: open.id, projectId: open.context.projectId, mutation };
      try { await writeLocal(account, "correction", local); }
      catch {
        if (!navigator.onLine) throw new Error("Could not save this correction on this device.");
        setDraft(await api<Draft>("captures/" + open.id, jsonRequest("PATCH", mutation)));
        return;
      }
      setPendingCorrection(local);
      await syncCorrection(local);
    });
  }

  function submitDraft() {
    if (!draft || !navigator.onLine) return;
    const open = draft;
    void run(async () => {
      const signature = open.id + ":" + open.version;
      if (submission.current?.signature !== signature) submission.current = { signature, key: crypto.randomUUID() };
      const result = await api<{ revision: number }>("measurements/" + open.id + "/submit",
        jsonRequest("POST", { version: open.version, key: submission.current.key }));
      submission.current = null;
      setReviewRefresh((value) => value + 1);
      setDraft({ ...open, canEdit: false });
      setMessage("Revision " + result.revision + " submitted for review.");
    });
  }

  return <>
    {!online && <p className="notice" role="status">Offline. Draft edits can be saved on this device.</p>}
    <div className="capture-grid">
      <section className="panel context-panel">
        <h2>Work context</h2>
        <label>Project<select value={projectId} disabled={busy} onChange={(event) => { setProjectId(event.target.value); setLocationId(""); setBoqItemId(""); setIdempotencyKey(""); setSpeechPreview(null); }}>
          <option value="">Select project</option>{projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Location<select value={locationId} disabled={!project || busy} onChange={(event) => { setLocationId(event.target.value); setBoqItemId(""); setIdempotencyKey(""); setSpeechPreview(null); }}>
          <option value="">Select location</option>{project?.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>BOQ item<select value={boqItemId} disabled={!location || busy} onChange={(event) => { setBoqItemId(event.target.value); setIdempotencyKey(""); setSpeechPreview(null); }}>
          <option value="">Select BOQ item</option>{location?.boqItems.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
        {loaded && !projects.length && <p className="fine-print">No project is assigned to this account.</p>}
        {saved.length > 0 && <label>Open a saved draft<select value={draft?.id ?? ""} disabled={busy} onChange={(event) => {
          const id = event.target.value;
          if (id) void run(() => openDraft(id));
          else setDraft(null);
        }}><option value="">Choose draft</option>{saved.map((item) => <option key={item.id} value={item.id}>
          {(item.locations?.name ?? "Capture") + " · " + new Date(item.created_at).toLocaleString() + " · " + item.source}
        </option>)}</select></label>}
      </section>
      <section className="panel capture-panel">
        <h2>Measurement notes</h2>
        {project?.role === "reviewer" && <p className="notice" role="status">You’re a reviewer on this project. Only assigned engineers can capture measurements.</p>}
        <div className="input-tabs" role="group" aria-label="Input source">
          {(["typed", "wispr", ...(speechEnabled ? ["speech"] : [])] as const).map((item) => {
            const input = item as typeof source;
            return <button key={item} aria-pressed={source === input} disabled={busy} className={source === input ? "tab active" : "tab"}
              onClick={() => { setSource(input); setIdempotencyKey(""); }}>{input === "typed" ? "Type" : input === "wispr" ? "Wispr dictation" : "Microphone"}</button>;
          })}
        </div>
        {llmEnabled && <label className="check-label"><input type="checkbox" checked={allowAi} disabled={busy}
          onChange={(event) => { setAllowAi(event.target.checked); setIdempotencyKey(""); }} />
          Send this transcript to OpenAI if the parser leaves fields unresolved.
        </label>}
        {source === "speech"
          ? speechPreview
            ? <div className="field-editor">
                <label>Review transcript<textarea value={speechPreview.transcript} disabled={busy} maxLength={10_000}
                  onChange={(event) => setSpeechPreview({ ...speechPreview, transcript: event.target.value })} /></label>
                <div className="button-row">
                  <button disabled={busy || !online || !canCapture || !speechPreview.transcript.trim()} onClick={() => void run(async () => {
                    const data = await api<{ id: string }>("captures/audio", {
                      method: "POST", headers: { "content-type": "application/json" },
                      body: JSON.stringify({ ...speechPreview, allowAi })
                    });
                    await afterSave(data.id);
                  })}>Save draft</button>
                  <button className="button-secondary" disabled={busy} onClick={() => setSpeechPreview(null)}>Record again</button>
                </div>
              </div>
            : <Microphone key={[projectId, locationId, boqItemId].join(":")} disabled={!canCapture || busy || !online}
                uploadLabel="Transcribe recording" onUpload={async (audio, key) => {
                  setBusy(true);
                  try { setSpeechPreview(await sendAudio(context, audio, key, "preview", false)); }
                  finally { setBusy(false); }
                }} />
          : <>
            <label htmlFor="transcript">Original transcript</label>
            <textarea id="transcript" value={transcript} disabled={busy} onChange={(event) => { setTranscript(event.target.value); setIdempotencyKey(""); }}
              maxLength={10000} placeholder="Length 14.5 metres, width 3 metres, thickness 150 millimetres" />
            {source === "wispr" && <p className="hint">Dictate into the transcript with Wispr Flow, then check the text before saving.</p>}
            <button onClick={saveDraft} disabled={busy || !canCapture || !transcript.trim() || captureConflict}>{busy ? "Working…" : idempotencyKey && online ? "Sync draft" : "Save draft"}</button>
            {storageStatus && <p role="status">{storageStatus}</p>}
            {captureConflict && <button className="button-secondary" onClick={() => {
              setIdempotencyKey(""); setCaptureConflict(false); setMessage("Review your existing drafts before saving this as a new draft.");
            }}>Prepare as a new draft</button>}
          </>}
      </section>
    </div>
    {message && <p className="status" role="status">{message}</p>}
    {pendingCorrection && <section className="panel draft-review">
      <h2>Unsynced correction</h2>
      <p>{pendingCorrection.mutation.correction.name} · {pendingCorrection.mutation.correction.source === "manual"
        ? pendingCorrection.mutation.correction.value + " " + pendingCorrection.mutation.correction.unit
        : pendingCorrection.mutation.correction.transcript}</p>
      <div className="button-row">
        {!conflict && <button disabled={busy || !online} onClick={() => void run(() => syncCorrection(pendingCorrection))}>Sync correction</button>}
        {conflict && draft?.id === pendingCorrection.draftId && draft.canEdit &&
          <button disabled={busy || !online} onClick={() => editDraft({ ...pendingCorrection.mutation, version: draft.version })}>Apply to current draft</button>}
        <button className="button-secondary" disabled={busy} onClick={() => void run(async () => {
          await writeLocal(account, "correction", null); setConflict(false); setPendingCorrection(undefined);
        })}>Discard local correction</button>
      </div>
    </section>}
    {draft && <div className="workflow-panels">
      <DraftReview draft={draft} busy={busy} online={online} pending={Boolean(pendingCorrection)} speechEnabled={speechEnabled && online}
        reload={() => void run(() => openDraft(draft.id))} submit={submitDraft}
        transcribe={async (audio, key) => (await sendAudio(draft.context, audio, key, "correction", false)).transcript}
        change={editDraft} />
      <RevisionPanel key={draft.id} projectId={draft.context.projectId} captureId={draft.id} refresh={reviewRefresh} />
    </div>}
    {project?.role === "reviewer" && <div className="workflow-panels" key={project.id}>
      <RevisionPanel projectId={project.id} />
      <ExportPanel projectId={project.id} />
    </div>}
  </>;
}
