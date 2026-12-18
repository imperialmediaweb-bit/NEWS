"use client";

import { useEffect, useRef, useState } from "react";

const SIZES = [
  { key: "facebook", label: "Facebook cover", w: 1640, h: 624 },
  { key: "zoom", label: "Zoom / Teams background", w: 1920, h: 1080 },
  { key: "instagram", label: "Instagram post", w: 1080, h: 1080 },
  { key: "google", label: "Google Business post", w: 1200, h: 900 },
] as const;

type P = { token: string; businessId: number; name: string; line: string; siteName: string; domain: string; rating: string; acc: string; status: string | null };

/** AI Photo Pack: buy it ($19), then the four images are drawn here on the AI background and downloaded as PNG. */
export default function PhotoPack(p: P) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (p.status !== "ready") return;
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = `/api/directory/photo-pack?b=${p.businessId}`;
  }, [p.status, p.businessId]);
  async function buy() {
    setBusy(true); setErr("");
    const r = await fetch("/api/directory/photo-pack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: p.token, business_id: p.businessId }) }).then((x) => x.json()).catch(() => null);
    if (r?.url) { location.href = r.url; return; }
    setErr(r?.error || "Something went wrong."); setBusy(false);
  }
  return (
    <section id="photo-pack" className="mt-6 scroll-mt-24 rounded-xl bg-white p-5 shadow-sm">
      <p className="text-[18px] font-black">✨ AI Photo Pack</p>
      {p.status === "ready" ? (
        <>
          <p className="mt-1 text-[14px] text-gray-600">Your pictures, painted by AI for your business. Tap one to download it.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {SIZES.map((s) => <Canvas key={s.key} s={s} img={img} {...p} />)}
          </div>
        </>
      ) : p.status === "pending" ? (
        <p className="mt-1 text-[14.5px] text-gray-700">Thank you! The AI is painting your pictures. They are ready in about 2 minutes; we will email you too. <button onClick={() => location.reload()} className="font-bold underline">Refresh</button></p>
      ) : (
        <>
          <p className="mt-1 text-[14px] text-gray-600">A custom picture painted by AI for {p.name}, ready in four sizes: Facebook cover, Zoom background, Instagram post and Google Business post. Your name on it, in our colours. One payment, yours to keep.</p>
          {p.status === "failed" && <p className="mt-2 text-[14px] text-red-700">The last try did not work. You can try again; you were not charged twice.</p>}
          <button onClick={buy} disabled={busy} className="mt-3 rounded-full px-5 py-2 text-[14.5px] font-black text-white disabled:opacity-50" style={{ background: p.acc }}>Get my photo pack: $19</button>
          {err && <p className="mt-2 text-[14px] text-red-700">{err}</p>}
        </>
      )}
    </section>
  );
}

function Canvas({ s, img, name, line, siteName, domain, rating, acc }: P & { s: (typeof SIZES)[number]; img: HTMLImageElement | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c || !img) return;
    const x = c.getContext("2d")!;
    const { w, h } = s;
    // cover-fit the painted background
    const k = Math.max(w / img.width, h / img.height);
    x.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k);
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(0,0,0,.62)"); g.addColorStop(0.65, "rgba(0,0,0,.18)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const u = Math.min(w, h * 1.6) / 100; // type unit
    const pad = w * 0.06;
    // fit the name to 75% of the width, up to two lines
    let fs = u * 7.5; const max = w * 0.75;
    x.font = `900 ${fs}px Georgia, serif`;
    while (x.measureText(name).width > max * 2 && fs > u * 3) { fs -= u * 0.25; x.font = `900 ${fs}px Georgia, serif`; }
    const words = name.split(" "), lines: string[] = []; let cur = "";
    for (const wd of words) { const t = cur ? `${cur} ${wd}` : wd; if (x.measureText(t).width > max && cur) { lines.push(cur); cur = wd; } else cur = t; }
    lines.push(cur);
    const block = lines.length * fs * 1.1 + u * 9;
    let y = (s.key === "facebook" ? h * 0.55 : h / 2) - block / 2 + fs;
    x.fillStyle = acc; x.fillRect(pad, y - fs - u * 2.2, u * 8, u * 0.6);
    x.fillStyle = "#fff"; x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = u;
    for (const l of lines) { x.fillText(l, pad, y); y += fs * 1.1; }
    x.font = `600 ${u * 2.6}px Arial, sans-serif`;
    x.fillText(line, pad, y + u * 1.2);
    if (rating) { x.fillStyle = "#fbbf24"; x.fillText(rating, pad, y + u * 5.2); }
    x.shadowBlur = 0;
    // "Verified on" tag, bottom right
    x.font = `700 ${u * 1.9}px Arial, sans-serif`;
    const tag = `✓ Verified on ${siteName} · ${domain}`;
    const tw = x.measureText(tag).width + u * 3;
    x.fillStyle = "rgba(255,255,255,.92)"; x.beginPath(); x.roundRect(w - tw - pad * 0.6, h - u * 6.2, tw, u * 3.8, u * 1.9); x.fill();
    x.fillStyle = "#111"; x.fillText(tag, w - tw - pad * 0.6 + u * 1.5, h - u * 3.6);
  }, [img, s, name, line, siteName, domain, rating, acc]);
  function download() {
    const a = document.createElement("a");
    a.download = `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${s.key}.png`;
    a.href = ref.current!.toDataURL("image/png"); a.click();
  }
  return (
    <button type="button" onClick={download} className="text-left">
      <canvas ref={ref} width={s.w} height={s.h} className="w-full rounded-lg bg-gray-200 ring-1 ring-black/10" />
      <span className="mt-1 block text-[13.5px] font-bold">⬇ {s.label} <span className="font-normal text-gray-500">{s.w}×{s.h}</span></span>
    </button>
  );
}
