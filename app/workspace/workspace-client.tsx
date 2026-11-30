"use client";
import { useEffect, useState } from "react";

type Item = { id:string; code:string; name:string };
type Location = { id:string; name:string; boqItems:Item[] };
type Project = { id:string; name:string; role:string; locations:Location[] };
export default function CaptureWorkspace() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [boqItemId, setBoqItemId] = useState("");
  const [transcript, setTranscript] = useState("");
  const [source, setSource] = useState<"typed"|"wispr">("typed");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const project = projects.find((item) => item.id === projectId);
  const location = project?.locations.find((item) => item.id === locationId);
  const boqItems = location?.boqItems ?? [];
  useEffect(() => { fetch("/api/v1/context").then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.error); setProjects(data.projects); }).catch((e:Error) => setMessage(e.message)); }, []);
  const canCapture = project?.role === "engineer";
  async function saveDraft() {
    setBusy(true); setMessage("");
    const requestKey = idempotencyKey || crypto.randomUUID();
    if (!idempotencyKey) setIdempotencyKey(requestKey);
    try {
      const response = await fetch("/api/v1/captures/text", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ projectId, locationId, boqItemId, source, transcript, idempotencyKey:requestKey }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Draft could not be saved.");
      setMessage("Draft saved. The transcript and candidate fields are stored for review.");
      setIdempotencyKey("");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Draft could not be saved."); }
    finally { setBusy(false); }
  }
  return <div className="capture-grid"><section className="panel context-panel"><div className="panel-heading"><span className="step">01</span><h2>Work context</h2></div>
    <label>Project<select value={projectId} onChange={(e) => {setProjectId(e.target.value);setLocationId("");setBoqItemId("");setIdempotencyKey("");}}><option value="">Select project</option>{projects.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Location<select value={locationId} onChange={(e)=>{setLocationId(e.target.value);setBoqItemId("");setIdempotencyKey("");}} disabled={!project}><option value="">Select location</option>{(project?.locations??[]).map((l)=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
    <label>BOQ item<select value={boqItemId} onChange={(e)=>{setBoqItemId(e.target.value);setIdempotencyKey("");}} disabled={!location}><option value="">Select BOQ item</option>{boqItems.map((b)=><option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}</select></label>
    {!projects.length && <p className="fine-print">No assigned project is available for this account.</p>}
  </section><section className="panel capture-panel">{project && !canCapture && <div className="notice" role="status">This project is assigned to you as a reviewer. Select an engineer-assigned project to create a capture.</div>}<div className="panel-heading"><span className="step">02</span><h2>Measurement notes</h2></div>
    <div className="input-tabs" role="group" aria-label="Input source"><button className={source === "typed" ? "tab active" : "tab"} onClick={()=>{setSource("typed");setIdempotencyKey("");}}>Type</button><button className={source === "wispr" ? "tab active" : "tab"} onClick={()=>{setSource("wispr");setIdempotencyKey("");}}>Wispr / dictation</button></div>
    <label htmlFor="transcript">Original transcript</label><textarea id="transcript" value={transcript} onChange={(e)=>{setTranscript(e.target.value);setIdempotencyKey("");}} maxLength={10000} placeholder="Example: slab length 14.5 metres, width 3 metres, thickness 150 millimetres…" />
    <p className="hint">Use Wispr Flow or your device’s dictation to enter text here, then review and edit it before saving. MaapFlow keeps this exact text as the source.</p>
    <button onClick={saveDraft} disabled={busy || !canCapture || !projectId || !locationId || !boqItemId || !transcript.trim()}>{busy ? "Saving…" : "Save draft"}</button>
    {message && <p className="status" role="status">{message}</p>}
  </section></div>;
}
