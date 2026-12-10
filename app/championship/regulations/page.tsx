"use client";

import { useEffect, useState } from "react";
import ChampionshipHeader from "@/components/ChampionshipHeader";
import AppIcon from "@/components/AppIcon";

type Regulation = { id: string; name: string; url: string };

function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

export default function RegulationsPage() {
  const [items, setItems] = useState<Regulation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/regulations", { cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load regulations.");
        if (active) setItems(Array.isArray(result.regulations) ? result.regulations : []);
      })
      .catch(err => { if (active) setError(err?.message || "Could not load regulations."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <ChampionshipHeader
        title="Championship Regulations"
        description="Rules, requirements and guidance for competing in the series."
      />

      {loading ? (
        <div className="champGrid" aria-busy="true">
          {[0, 1, 2].map((key) => <div className="card champSkeleton champSkeletonShort" key={key} />)}
        </div>
      ) : error ? (
        <p className="notice">{error}</p>
      ) : items.length === 0 ? (
        <div className="card champEmpty">
          <span className="champEmptyIcon"><AppIcon name="clipboard" size={26} /></span>
          <div><h2>No regulations yet</h2><p className="muted">Documents will appear here once they're published.</p></div>
        </div>
      ) : (
        <div className="champGrid">
          {items.map(item => (
            <a className="card champDoc" key={item.id} href={item.url} target="_blank" rel="noopener noreferrer">
              <span className="champDocIcon"><AppIcon name="clipboard" size={24} /></span>
              <span className="champDocCopy">
                <strong>{item.name}</strong>
                {hostOf(item.url) && <span className="muted">{hostOf(item.url)}</span>}
              </span>
              <span className="champDocOpen">Open <AppIcon name="chevron-right" size={15} /></span>
            </a>
          ))}
        </div>
      )}
    </>
  );
}
