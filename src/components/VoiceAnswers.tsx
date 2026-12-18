"use client";

import { useRef, useState } from "react";

/** Record the answers out loud; the transcript is sorted into the form's fields for the owner to check. */
export default function VoiceAnswers({ questions, acc, onAnswers }: { questions: Array<{ k: string; q: string }>; acc: string; onAnswers: (a: Record<string, string>) => void }) {
  const [state, setState] = useState<"idle" | "rec" | "busy" | "done">("idle");
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  async function start() {
    setErr("");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setErr("Please allow the microphone, or type your answers below."); return; }
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(stream);
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      setState("busy");
      const fd = new FormData();
      fd.append("audio", new Blob(chunks, { type: mr.mimeType || "audio/webm" }), "answer.webm");
      fd.append("questions", JSON.stringify(questions));
      const r = await fetch("/api/voice-answers", { method: "POST", body: fd }).then((x) => x.json()).catch(() => null);
      if (r?.answers) { onAnswers(r.answers); setState("done"); } else { setErr(r?.error || "Something went wrong. Try again."); setState("idle"); }
    };
    rec.current = mr; mr.start(1000); setSecs(0); setState("rec");
    timer.current = setInterval(() => setSecs((s) => { if (s + 1 >= 300 && mr.state === "recording") mr.stop(); return s + 1; }), 1000);
  }
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="rounded-xl border-2 border-dashed p-4" style={{ borderColor: acc }}>
      <p className="text-[16px] font-black">🎤 Rather talk than type?</p>
      <p className="mt-1 text-[13.5px] text-gray-600">Press record and answer the questions below out loud, in any order, for 2 to 4 minutes. We turn it into text and fill in the answers for you to check. Only your words are used.</p>
      {state === "rec" ? (
        <button type="button" onClick={() => rec.current?.stop()} className="mt-3 rounded-full bg-red-600 px-5 py-2 text-[14.5px] font-black text-white"><span className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-white" />Stop · {mmss}</button>
      ) : state === "busy" ? (
        <p className="mt-3 text-[14.5px] font-bold text-gray-700">Writing down your answers… about 20 seconds.</p>
      ) : (
        <button type="button" onClick={start} className="mt-3 rounded-full px-5 py-2 text-[14.5px] font-black text-white" style={{ background: acc }}>{state === "done" ? "Record again" : "Start recording"}</button>
      )}
      {state === "done" && <p className="mt-2 text-[13.5px] font-bold text-emerald-700">✓ Done. Read your answers below and change anything you like.</p>}
      {err && <p className="mt-2 text-[13.5px] text-red-700">{err}</p>}
    </div>
  );
}
