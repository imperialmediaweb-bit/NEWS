import pool from "@/lib/db";

/** Messages from the papers' contact forms (corrections, questions, business requests). Newest first. */
export const dynamic = "force-dynamic";
type Msg = { id: number; site: string; domain: string; department: string; name: string; email: string; subject: string; message: string; created_at: string };

export default async function ContactAdmin() {
  const { rows } = await pool.query<Msg>(`SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200`).catch(() => ({ rows: [] as Msg[] }));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Contact messages</h1>
      <p className="text-sm text-gray-500">From the contact forms of every paper. Reply by clicking the email address.</p>
      {rows.length === 0 && <p>No messages yet.</p>}
      {rows.map((m) => (
        <div key={m.id} className="rounded-lg border bg-white p-4">
          <p className="text-xs text-gray-500">{new Date(m.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} · {m.site} · <b>{m.department}</b></p>
          <p className="mt-1 font-semibold">{m.subject}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
          <p className="mt-2 text-sm">{m.name} · <a className="text-blue-700 underline" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>{m.email}</a></p>
        </div>
      ))}
    </div>
  );
}
