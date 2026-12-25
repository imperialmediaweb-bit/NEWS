"use client";

import { useState } from "react";

export type PlaceCard = { id: string; name: string; price: string; child: string; hours: string; text: string; url: string; map: string; tags: string[]; img?: string; credit?: string; creditUrl?: string };
const FILTERS: [string, string][] = [["", "Everything"], ["free", "Free"], ["kids", "With kids"], ["rain", "Rainy day"], ["outdoors", "Outdoors"], ["history", "History"], ["couples", "For two"]];

export default function Places({ items }: { items: PlaceCard[] }) {
  const [f, setF] = useState("");
  return (
    <>
      <div className="cg-chips" role="group" aria-label="Filter places">{FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>
      <ul className="cg-places">
        {items.map((p) => (
          <li key={p.id} id={p.id} hidden={!!f && !p.tags.includes(f)} className={p.img ? "cg-pic" : ""}>
            {p.img && (
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.img} alt={p.name} loading="lazy" width={800} height={533} />
                {p.credit && <figcaption>Photo: <a href={p.creditUrl} target="_blank" rel="noopener">{p.credit}</a></figcaption>}
              </figure>
            )}
            <b className="cg-band">{p.price}</b>
            <h3><a href={p.url} target="_blank" rel="noopener">{p.name}</a></h3>
            <p>{p.text}</p>
            <p className="cg-small">{p.hours}.{p.child && ` ${p.child}.`} <a href={p.map} target="_blank" rel="noopener">Map</a></p>
          </li>
        ))}
      </ul>
    </>
  );
}
