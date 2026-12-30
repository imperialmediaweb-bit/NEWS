import { revalidatePath } from "next/cache";
import { sites } from "@/config/sites";
import { decide, queue } from "@/lib/squad";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";
/** Coupons sent by readers (Snip Squad) and online stores. Nothing shows on the papers before "Put it live". Protected by the admin login. */
async function act(f: FormData) {
  "use server";
  await decide(Number(f.get("id")), String(f.get("action")), String(f.get("reason") || "").slice(0, 200));
  revalidatePath("/admin/coupons");
}
const TABS = [["review", "To check"], ["live", "Live"], ["rejected", "Turned down"], ["unconfirmed", "Email not confirmed"]];

export default async function AdminCoupons({ searchParams }: { searchParams: { status?: string } }) {
  const status = TABS.some(([k]) => k === searchParams.status) ? searchParams.status! : "review", rows = await queue(status);
  const photos = new Map<number, string>();
  for (const r of rows.filter((x) => x.has_proof).slice(0, 20)) { const { rows: p } = await pool.query(`SELECT proof FROM squad_coupons WHERE id = $1`, [r.id]); if (p[0]?.proof) photos.set(r.id, `data:image/webp;base64,${Buffer.from(p[0].proof).toString("base64")}`); }
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Coupons to check</h1>
      <p className="mt-1 text-sm text-gray-600">Open the store&rsquo;s page, find the same offer, then put it live. “Fake” also closes the reader&rsquo;s account and takes down everything they brought.</p>
      <div className="mt-4 flex flex-wrap gap-2">{TABS.map(([k, t]) => <a key={k} href={`/admin/coupons?status=${k}`} className={`rounded px-3 py-1.5 text-sm font-semibold ${k === status ? "bg-gray-900 text-white" : "bg-gray-200"}`}>{t}</a>)}</div>
      {!rows.length && <p className="mt-6">Nothing here.</p>}
      <ul className="mt-6 space-y-4">{rows.map((r) => (
        <li key={r.id} className="rounded-lg border bg-white p-4 text-sm">
          <p className="text-base font-bold">{r.store}: {r.title}</p>
          {r.details && <p>{r.details}</p>}
          <p className="mt-1">Code: <b>{r.code || "none"}</b>. Ends {new Date(r.ends_at).toISOString().slice(0, 10)}. Shows in {r.scope === "us" ? "all of America" : r.scope === "city" ? `${r.city}, ${sites[r.site_slug]?.state}` : sites[r.site_slug]?.state}.</p>
          <p>{r.kind === "store" ? `From the store: ${r.name}, ${r.email}${r.paid_at ? " (PAID)" : " (free)"}` : `From a reader: ${r.nick}, ${r.email}`}</p>
          {r.url && <p>Page: <a className="break-all underline" href={r.url} target="_blank" rel="noreferrer nofollow">{r.url}</a></p>}
          {r.checks && <p className="mt-1 text-gray-700">Our check: {r.checks.page}. {r.checks.code}.{r.checks.signs.length > 0 && <b className="text-red-700"> Warning: {r.checks.signs.join(" ")}</b>}</p>}
          {r.worked + r.failed > 0 && <p>Readers: worked {r.worked}, did not {r.failed}.</p>}
          {r.reason && <p className="text-red-700">{r.reason}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photos.has(r.id) && <img src={photos.get(r.id)} alt="Proof" className="mt-2 max-h-80 rounded border" />}
          {status !== "unconfirmed" && <form action={act} className="mt-3 flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={r.id} />
            {status !== "live" && <button name="action" value="live" className="rounded bg-green-700 px-4 py-2 font-bold text-white">Put it live</button>}
            {status !== "rejected" && <><input name="reason" placeholder="Reason (the sender sees it)" className="rounded border px-3 py-2" /><button name="action" value="reject" className="rounded bg-gray-700 px-4 py-2 font-bold text-white">Turn it down</button>
              <button name="action" value="fake" className="rounded bg-red-700 px-4 py-2 font-bold text-white">Fake</button></>}
          </form>}
        </li>))}</ul>
    </div>
  );
}
