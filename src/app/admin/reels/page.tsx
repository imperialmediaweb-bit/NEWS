import { revalidatePath } from "next/cache";
import pool from "@/lib/db";
import { sites } from "@/config/sites";
import { listReels, makeReel, postReel, reelSites, rejectReel, setSetting, setting } from "@/lib/reels";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

/** Short videos for Facebook: watch, then publish or drop. Protected by the admin login. */
async function act(f: FormData) {
  "use server";
  const id = Number(f.get("id")), what = String(f.get("what"));
  if (what === "post") await postReel(id);
  else if (what === "reject") await rejectReel(id);
  else if (what === "back") await pool.query(`UPDATE fb_reels SET status = 'pending', error = NULL WHERE id = $1 AND status = 'check'`, [id]);
  else if (what === "make" && sites[String(f.get("site"))]) void makeReel(String(f.get("site"))).catch((e) => console.error("[reels]", e));
  else if (what === "on" || what === "autopost") await setSetting(`reels_${what}`, f.get("value") === "1" ? "1" : "0");
  revalidatePath("/admin/reels");
}

const LABEL: Record<string, string> = { making: "Se face acum", pending: "Așteaptă aprobarea ta", posting: "Se publică", posted: "Publicat", rejected: "Respins", failed: "Nu a ieșit", check: "Verifică pe Facebook dacă a apărut" };
const btn = "rounded-lg px-4 py-2 text-sm font-semibold";

export default async function ReelsAdmin() {
  const [reels, on, auto, list] = await Promise.all([listReels(), setting("reels_on", "0"), setting("reels_autopost", "0"), reelSites()]);
  const Switch = ({ what, value, yes, no }: { what: string; value: string; yes: string; no: string }) => (
    <form action={act}><input type="hidden" name="what" value={what} /><input type="hidden" name="value" value={value === "1" ? "0" : "1"} />
      <button className={`${btn} border border-gray-300 bg-white text-gray-900 hover:bg-gray-50`}>{value === "1" ? no : yes}</button></form>
  );
  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">Reels</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600">Câte 2 pe zi pentru {list.map((s) => sites[s].name).join(" și ")}. {on === "1" ? "Se fac automat." : "Oprit: nu se fac automat."} {auto === "1" ? "Se publică singure pe Facebook." : "Nu se publică nimic fără aprobarea ta."}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Switch what="on" value={on} yes="Pornește reels automate" no="Oprește reels automate" />
          <Switch what="autopost" value={auto} yes="Publică singur, fără aprobare" no="Cere aprobarea mea" />
          {list.map((s) => <form key={s} action={act}><input type="hidden" name="what" value="make" /><input type="hidden" name="site" value={s} /><button className={`${btn} bg-gray-900 text-white`}>Fă unul acum: {sites[s].name}</button></form>)}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {reels.map((r) => (
          <div key={r.id} className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
            {r.video_url ? <video src={r.video_url} poster={r.cover_url || undefined} controls preload="none" playsInline className="aspect-[9/16] w-full bg-black" /> : null}
            <div className="flex flex-1 flex-col gap-2 p-4 text-sm">
              <p className="font-semibold text-gray-900">{LABEL[r.status] || r.status}</p>
              <p className="text-gray-600">{sites[r.site_slug]?.name}{r.seconds ? `, ${Math.round(r.seconds)} secunde` : ""}</p>
              <p>{r.title}</p>
              {r.script ? <details className="text-gray-600"><summary className="cursor-pointer">Textul</summary><p className="mt-1">{r.script.lines.map((l) => l.say).join(" ")}</p></details> : null}
              {r.error ? <p className="break-words text-red-700">{r.error.slice(0, 260)}</p> : null}
              <form action={act} className="mt-auto flex flex-wrap gap-2 pt-2">
                <input type="hidden" name="id" value={r.id} />
                {r.status === "pending" ? <><button name="what" value="post" className={`${btn} bg-green-700 text-white`}>Publică pe Facebook</button><button name="what" value="reject" className={`${btn} border border-gray-300`}>Respinge</button></> : null}
                {r.status === "check" ? <><button name="what" value="back" className={`${btn} border border-gray-300`}>Nu a apărut, pune la loc</button><button name="what" value="reject" className={`${btn} border border-gray-300`}>Închide</button></> : null}
              </form>
            </div>
          </div>
        ))}
        {!reels.length ? <p className="text-sm text-gray-600">Niciun reel încă.</p> : null}
      </div>
    </div>
  );
}
