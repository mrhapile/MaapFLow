"use client";

import { useEffect, useRef, useState } from "react";
import { ContextStrip, Icon, Processing, Receipt, ScreenHeading, SlabOverview, WorkflowNav } from "@/app/ui/presentation";
import { displayVolume } from "@/app/ui/measurement";
import DraftReview, { type CaptureContext, type Draft, type Mutation } from "./draft-review";
import Microphone from "./microphone";
import { api, ApiError, jsonRequest } from "./api";
import { ExportPanel, RevisionPanel } from "./revision-panel";
import { readLocal, writeLocal, type LocalCapture, type LocalCorrection } from "./offline-drafts";

type Item = { id: string; code: string; name: string };
type Location = { id: string; name: string; boqItems: Item[] };
type Project = { id: string; name: string; role: string; locations: Location[] };
type EngineerView = "setup" | "capture" | "draft" | "receipt" | "history";
type ReviewerView = "queue" | "history" | "export";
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
  const [view, setView] = useState<EngineerView>("setup");
  const [reviewerView, setReviewerView] = useState<ReviewerView>("queue");
  const [receipt, setReceipt] = useState<number>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const project = projects.find((item) => item.id === projectId);
  const location = project?.locations.find((item) => item.id === locationId);
  const boqItem = location?.boqItems.find((item) => item.id === boqItemId);
  const draftProject = projects.find((item) => item.id === draft?.context.projectId);
  const draftLocation = draftProject?.locations.find((item) => item.id === draft?.context.locationId);
  const draftBoq = draftLocation?.boqItems.find((item) => item.id === draft?.context.boqItemId);
  const reviewer = project?.role === "reviewer" && view === "setup";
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
        setView("capture");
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
    setView("draft");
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
      if (!navigator.onLine) { setMessage("Offline. Use Retry sync after reconnecting."); return; }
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
      setView("draft");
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
      setReceipt(result.revision);
      setView("receipt");
    });
  }

  const projectPicker = <label>Project<select value={projectId} disabled={busy} onChange={(event) => {
    setProjectId(event.target.value);
    setLocationId("");
    setBoqItemId("");
    setIdempotencyKey("");
    setSpeechPreview(null);
  }}>
    <option value="">Select project</option>
    {projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
  </select></label>;
  const draftPicker = saved.length > 0 && <label>Open a saved draft<select value={draft?.id ?? ""} disabled={busy} onChange={(event) => {
    const id = event.target.value;
    if (id) void run(() => openDraft(id));
    else { setDraft(null); setView("setup"); }
  }}>
    <option value="">Choose draft</option>
    {saved.map((item) => <option key={item.id} value={item.id}>
      {(item.locations?.name ?? "Capture") + " · " + new Date(item.created_at).toLocaleString() + " · " + item.source}
    </option>)}
  </select></label>;
  const showDraftContext = view === "draft" || view === "receipt" || view === "history";
  const contextProject = showDraftContext ? draftProject : project;
  const contextLocation = showDraftContext ? draftLocation : location;
  const contextItem = showDraftContext ? draftBoq : boqItem;

  return <>
    {!online && <p className="notice warning" role="status"><Icon name="warning" />Offline. Draft edits can be saved on this device.</p>}
    {view === "capture" && storageStatus && <div className="notice warning" role="status">
      <Icon name="warning" /><div><strong>Unsynced draft</strong><div>{storageStatus}</div></div>
    </div>}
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
    {reviewer && project ? <div className="reviewer-layout">
      <WorkflowNav label="Reviewer workspace">
        <button aria-current={reviewerView === "queue" ? "page" : undefined} onClick={() => setReviewerView("queue")}><Icon name="queue" />Queue</button>
        <button aria-current={reviewerView === "history" ? "page" : undefined} onClick={() => setReviewerView("history")}><Icon name="history" />History</button>
        <button aria-current={reviewerView === "export" ? "page" : undefined} onClick={() => setReviewerView("export")}><Icon name="download" />Export</button>
      </WorkflowNav>
      <div className="view-stack">
        <div className="reviewer-project">{projectPicker}{draftPicker}</div>
        <ContextStrip project={project.name} />
        {reviewerView === "export"
          ? <ExportPanel key={project.id} projectId={project.id} />
          : <RevisionPanel key={project.id + reviewerView} projectId={project.id} history={reviewerView === "history"} />}
      </div>
    </div> : view === "setup" ? <div className="engineer-setup view-stack">
      <ScreenHeading title={engineer ? "Set up a measurement" : "Choose a review project"} />
      <section className="panel context-panel" aria-label="Work context">
        {projectPicker}
        {engineer && <>
          <label>Location<select value={locationId} disabled={!project || busy} onChange={(event) => { setLocationId(event.target.value); setBoqItemId(""); setIdempotencyKey(""); setSpeechPreview(null); }}>
            <option value="">Select location</option>{project?.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>BOQ item<select value={boqItemId} disabled={!location || busy} onChange={(event) => { setBoqItemId(event.target.value); setIdempotencyKey(""); setSpeechPreview(null); }}>
            <option value="">Select BOQ item</option>{location?.boqItems.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}</select></label>
          {boqItem && <SlabOverview />}
          <button disabled={!canCapture || busy} onClick={() => setView("capture")}><Icon name="mic" />Continue to capture<Icon name="arrow" /></button>
        </>}
        {!loaded && !message && <p className="fine-print" role="status">Loading assigned projects…</p>}
        {loaded && !projects.length && <p className="fine-print">No project is assigned to this account.</p>}
        {draftPicker}
      </section>
    </div> : <div className={view === "capture" ? "view-stack capture-view" : "view-stack"}>
      <div className="view-tools">
        <button className="button-secondary" disabled={busy} onClick={() => setView("setup")}><Icon name="back" />Work setup</button>
        {draftPicker}
      </div>
      {contextProject && <ContextStrip project={contextProject.name} location={contextLocation?.name} item={contextItem && contextItem.name + " · " + contextItem.code} />}
      {view === "capture" && <>
        <ScreenHeading title="New measurement" />
        <section className="panel capture-panel" aria-label="Measurement capture">
          <div className="input-tabs" role="group" aria-label="Input source">
            {(["typed", "wispr", "speech"] as const).map((input) => {
              return <button key={input} aria-pressed={source === input} disabled={busy || (input === "speech" && !speechEnabled)} className={source === input ? "tab active" : "tab"}
                onClick={() => { setSource(input); setIdempotencyKey(""); }}><Icon name={input === "typed" ? "keyboard" : input === "wispr" ? "mic" : "record"} />{input === "typed" ? "Type" : input === "wispr" ? "Wispr dictation" : "Record"}</button>;
            })}
          </div>
          {!speechEnabled && <p className="fine-print">Direct recording is unavailable. You can type or use Wispr dictation.</p>}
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
                    })}>Extract measurement</button>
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
              <p className="hint">{source === "wispr"
                ? "Dictate into the transcript with Wispr Flow, then check the text before saving."
                : "Label each dimension and include its unit, for example thickness 150 millimetres."}</p>
              <button onClick={saveDraft} disabled={busy || !canCapture || !transcript.trim() || captureConflict}>{busy ? "Working…" : idempotencyKey && online ? "Retry sync" : online ? "Extract measurement" : "Save draft"}</button>
              {captureConflict && <button className="button-secondary" onClick={() => {
                setIdempotencyKey(""); setCaptureConflict(false); setMessage("Review your existing drafts before saving this as a new draft.");
              }}>Prepare as a new draft</button>}
            </>}
          {busy && <Processing label="Processing capture…" />}
        </section>
      </>}
      {draft && view === "draft" && <>
        {draft.canEdit && <RevisionPanel key={draft.id} projectId={draft.context.projectId} captureId={draft.id} refresh={reviewRefresh} returnedOnly />}
        <DraftReview draft={draft} busy={busy} online={online} pending={Boolean(pendingCorrection)} speechEnabled={speechEnabled && online}
          reload={() => void run(() => openDraft(draft.id))} submit={submitDraft}
          transcribe={async (audio, key) => (await sendAudio(draft.context, audio, key, "correction", false)).transcript}
          change={editDraft} />
        {!draft.canEdit && <button className="button-secondary" onClick={() => setView("history")}><Icon name="history" />View history</button>}
      </>}
      {draft && view === "receipt" && receipt !== undefined && draft.assessment.quantity && <>
        <Receipt revision={receipt} display={displayVolume(draft.assessment.quantity.display)}
          onHistory={() => setView("history")} onCapture={() => { setDraft(null); setView(canCapture ? "capture" : "setup"); }} />
        <button className="button-secondary receipt-reload" disabled={busy || !online} onClick={() => void run(() => openDraft(draft.id))}>Reload draft</button>
      </>}
      {draft && view === "history" && <>
        <RevisionPanel key={draft.id} projectId={draft.context.projectId} captureId={draft.id} refresh={reviewRefresh}
          onRevise={() => void run(() => openDraft(draft.id))} />
        <button className="button-secondary receipt-reload" disabled={busy || !online} onClick={() => void run(() => openDraft(draft.id))}>Reload draft</button>
      </>}
    </div>}
  </>;
}
