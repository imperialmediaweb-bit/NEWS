"use client";
import { useEffect, useRef, useState } from "react";

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

/**
 * A textarea with a microphone button: the browser turns speech into text
 * (Chrome, Safari, Edge), nothing is recorded or sent to us as audio. Where the
 * browser can't, only the textarea shows.
 */
export default function VoiceTextarea({ name, className, rows = 5, maxLength = 800, minLength }: { name: string; className?: string; rows?: number; maxLength?: number; minLength?: number }) {
  const [text, setText] = useState("");
  const [on, setOn] = useState(false);
  // checked after load, so the server and the browser render the same first
  const [supported, setSupported] = useState(false);
  useEffect(() => { const w = window as unknown as Record<string, unknown>; setSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition)); }, []);
  const rec = useRef<Rec | null>(null);
  const base = useRef("");

  function toggle() {
    if (on) { rec.current?.stop(); return; }
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R) return;
    const r = new R();
    r.lang = "en-US"; r.continuous = true; r.interimResults = true;
    base.current = text ? text.replace(/\s*$/, " ") : "";
    r.onresult = (e) => {
      let fin = "", tmp = "";
      for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else tmp += t; }
      setText((base.current + fin + tmp).slice(0, maxLength));
    };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true);
  }

  return (
    <span className="block">
      <textarea data-novoice name={name} required minLength={minLength} maxLength={maxLength} rows={rows} value={text} onChange={(e) => setText(e.target.value)} className={className} />
      {supported && (
        <button type="button" onClick={toggle} className={`mt-2 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-bold ${on ? "bg-red-600 text-white" : "bg-gray-100 text-gray-900 ring-1 ring-gray-300"}`}>
          <span aria-hidden>{on ? "⏹" : "🎤"}</span>{on ? "Listening… tap to stop" : "Speak instead of typing"}
        </button>
      )}
    </span>
  );
}
