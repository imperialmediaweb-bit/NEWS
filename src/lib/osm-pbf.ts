import zlib from "zlib";

/**
 * A small streaming reader for OpenStreetMap .osm.pbf files (the Geofabrik state extracts): it
 * reads the file block by block as it downloads and hands over every node and way that has tags.
 * Nodes come with coordinates; ways only with their tags (no geometry is rebuilt).
 */
export type OsmEl = { type: "node" | "way"; id: number; lat?: number; lon?: number; tags: Record<string, string> };

class Reader {
  pos = 0;
  constructor(public buf: Buffer, public end = buf.length) {}
  varint(): number {
    let r = 0, mul = 1, b: number;
    do { b = this.buf[this.pos++]; r += (b & 0x7f) * mul; mul *= 128; } while (b & 0x80);
    return r;
  }
  svarint(): number { const v = this.varint(); return v % 2 === 1 ? -(v + 1) / 2 : v / 2; }
  bytes(): Buffer { const len = this.varint(); const b = this.buf.subarray(this.pos, this.pos + len); this.pos += len; return b; }
  skip(wire: number) {
    if (wire === 0) this.varint(); else if (wire === 1) this.pos += 8; else if (wire === 2) { const l = this.varint(); this.pos += l; } else if (wire === 5) this.pos += 4;
    else throw new Error(`pbf: wire type ${wire}`);
  }
  each(cb: (field: number, wire: number) => void) { while (this.pos < this.end) { const k = this.varint(); cb(Math.floor(k / 8), k & 7); } }
}
const packed = (b: Buffer, signed: boolean, delta: boolean): number[] => {
  const r = new Reader(b), out: number[] = []; let acc = 0;
  while (r.pos < b.length) { const v = signed ? r.svarint() : r.varint(); acc = delta ? acc + v : v; out.push(acc); }
  return out;
};

function primitiveBlock(data: Buffer): OsmEl[] {
  const out: OsmEl[] = [];
  const r = new Reader(data);
  const strings: string[] = [];
  const groups: Buffer[] = [];
  let gran = 100, latOff = 0, lonOff = 0;
  r.each((f, w) => {
    if (f === 1 && w === 2) { const st = new Reader(r.bytes()); st.each((g, ww) => { if (g === 1) strings.push(st.bytes().toString("utf8")); else st.skip(ww); }); }
    else if (f === 2 && w === 2) groups.push(r.bytes());
    else if (f === 17) gran = r.varint(); else if (f === 19) latOff = r.svarint(); else if (f === 20) lonOff = r.svarint();
    else r.skip(w);
  });
  const coord = (v: number, off: number) => (off + gran * v) * 1e-9;
  for (const g of groups) {
    const gr = new Reader(g);
    gr.each((f, w) => {
      if (f === 2 && w === 2) { // DenseNodes
        const d = new Reader(gr.bytes());
        let ids: number[] = [], lats: number[] = [], lons: number[] = [], kv: number[] = [];
        d.each((h, ww) => {
          if (h === 1) ids = packed(d.bytes(), true, true); else if (h === 8) lats = packed(d.bytes(), true, true); else if (h === 9) lons = packed(d.bytes(), true, true);
          else if (h === 10) kv = packed(d.bytes(), false, false); else d.skip(ww);
        });
        let k = 0;
        for (let i = 0; i < ids.length; i++) {
          if (k >= kv.length) break;
          if (kv[k] === 0) { k++; continue; }
          const tags: Record<string, string> = {};
          while (k < kv.length && kv[k] !== 0) { tags[strings[kv[k]]] = strings[kv[k + 1]]; k += 2; }
          k++;
          out.push({ type: "node", id: ids[i], lat: coord(lats[i], latOff), lon: coord(lons[i], lonOff), tags });
        }
      } else if ((f === 1 || f === 3) && w === 2) { // Node or Way
        const n = new Reader(gr.bytes());
        let id = 0, keys: number[] = [], vals: number[] = [], lat = 0, lon = 0;
        n.each((h, ww) => {
          if (h === 1) id = f === 1 ? n.svarint() : n.varint(); else if (h === 2) keys = packed(n.bytes(), false, false); else if (h === 3) vals = packed(n.bytes(), false, false);
          else if (f === 1 && h === 8) lat = n.svarint(); else if (f === 1 && h === 9) lon = n.svarint(); else n.skip(ww);
        });
        if (!keys.length) return;
        const tags: Record<string, string> = {};
        keys.forEach((kk, i) => { tags[strings[kk]] = strings[vals[i]]; });
        out.push(f === 1 ? { type: "node", id, lat: coord(lat, latOff), lon: coord(lon, lonOff), tags } : { type: "way", id, tags });
      } else gr.skip(w);
    });
  }
  return out;
}

/** Download a .osm.pbf and call onEl for every tagged node and way; onBlock after each block (progress, pauses). */
export async function readOsmPbf(url: string, onEl: (el: OsmEl) => Promise<void> | void, onBlock?: (bytes: number) => Promise<void> | void) {
  const res = await fetch(url, { headers: { "User-Agent": "ExpressNews-Directory/1.0" } });
  if (!res.ok || !res.body) throw new Error(`download ${url}: HTTP ${res.status}`);
  const reader = res.body.getReader();
  let buf = Buffer.alloc(0), total = 0;
  const need = async (n: number) => {
    while (buf.length < n) {
      const { done, value } = await reader.read();
      if (done) return false;
      total += value.length;
      buf = buf.length ? Buffer.concat([buf, Buffer.from(value)]) : Buffer.from(value);
    }
    return true;
  };
  for (;;) {
    if (!(await need(4))) break;
    const hlen = buf.readUInt32BE(0);
    if (!(await need(4 + hlen))) break;
    const hr = new Reader(buf.subarray(4, 4 + hlen));
    let type = "", size = 0;
    hr.each((f, w) => { if (f === 1) type = hr.bytes().toString(); else if (f === 3) size = hr.varint(); else hr.skip(w); });
    if (!(await need(4 + hlen + size))) break;
    const blob = new Reader(buf.subarray(4 + hlen, 4 + hlen + size));
    buf = buf.subarray(4 + hlen + size);
    if (type !== "OSMData") continue;
    let data: Buffer | null = null;
    blob.each((f, w) => { if (f === 1) data = Buffer.from(blob.bytes()); else if (f === 3) data = zlib.inflateSync(blob.bytes()); else blob.skip(w); });
    if (!data) continue;
    for (const el of primitiveBlock(data)) await onEl(el);
    if (onBlock) await onBlock(total);
    await new Promise((r) => setImmediate(r)); // let the web server breathe between blocks
  }
}
