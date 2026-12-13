"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buildCharmBeadColors,
  buildCharmPendants,
  buildCharmStraps,
  type BuildCharmConfiguration,
} from "@/lib/build-a-charm";
import { formatPrice } from "@/lib/catalog";

type Quote = { unitPricePaise: number; summary: string };

export function BuildACharmBuilder({ available }: { available: boolean }) {
  const router = useRouter();
  const [configuration, setConfiguration] = useState<BuildCharmConfiguration>({
    strap: "basic",
    beadColor: "pastel",
    beadCount: 3,
    initial: null,
    pendant: "heart",
  });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [message, setMessage] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  function updateConfiguration(change: Partial<BuildCharmConfiguration>) {
    setQuote(null);
    setMessage("");
    setConfiguration((current) => ({ ...current, ...change }));
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/build-a-charm/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ configuration }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json() as Quote & { error?: string };
        if (!response.ok) throw new Error(result.error ?? "quote_unavailable");
        setQuote(result);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setQuote(null);
        setMessage("We couldn’t calculate this charm just now. Please try again.");
      });
    return () => controller.abort();
  }, [configuration]);

  async function addToBag() {
    setIsAdding(true);
    setMessage("");
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productSlug: "build-a-charm", configuration }),
      });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        setMessage(result.error === "database_not_configured"
          ? "The charm studio is ready, but checkout needs the store database connected."
          : result.error === "product_unavailable"
            ? "Build-a-Charm is out of stock right now."
          : "We couldn’t add this charm just now. Please try again.");
        return;
      }
      router.push("/cart");
    } catch {
      setMessage("We couldn’t connect to your bag. Please try again.");
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <div className="builder-layout">
      <section className="builder-preview" aria-label="Your charm preview">
        <div className="builder-phone">
          <div className="builder-phone-camera" aria-hidden="true" />
          <div className="builder-phone-screen">
            <span className="builder-preview-note">your everyday<br />little joy</span>
          </div>
          <div className={`builder-preview-strap builder-strap-${configuration.strap}`}>
            <span className={`builder-preview-beads builder-beads-${configuration.beadColor}`}>
              {Array.from({ length: configuration.beadCount }, (_, index) => <i key={index} />)}
            </span>
            {configuration.initial && <b>{configuration.initial}</b>}
            <span className="builder-preview-pendant">
              {buildCharmPendants.find((pendant) => pendant.value === configuration.pendant)?.symbol}
            </span>
          </div>
        </div>
        <p>Every little detail, picked by you.</p>
        {quote && <strong className="builder-preview-price">{formatPrice(quote.unitPricePaise)}</strong>}
      </section>

      <section className="builder-controls">
        <p className="eyebrow">A charm that’s all you</p>
        <h2>Make it yours.</h2>
        <label htmlFor="builder-strap">Choose your strap</label>
        <select
          id="builder-strap"
          value={configuration.strap}
          onChange={(event) => updateConfiguration({ strap: event.target.value as BuildCharmConfiguration["strap"] })}
        >
          {buildCharmStraps.map((strap) => (
            <option key={strap.value} value={strap.value}>{strap.label} · {formatPrice(strap.pricePaise)}</option>
          ))}
        </select>

        <fieldset className="builder-fieldset">
          <legend>Pick a bead colour</legend>
          <div className="builder-color-options">
            {buildCharmBeadColors.map((bead) => (
              <button
                type="button"
                key={bead.value}
                className={`builder-color-option ${configuration.beadColor === bead.value ? "is-selected" : ""}`}
                aria-pressed={configuration.beadColor === bead.value}
                onClick={() => updateConfiguration({ beadColor: bead.value })}
              >
                <span style={{ backgroundColor: bead.color }} aria-hidden="true" />
                {bead.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label htmlFor="builder-bead-count">Number of beads · ₹12 each</label>
        <input
          id="builder-bead-count"
          type="range"
          min="0"
          max="8"
          value={configuration.beadCount}
          onChange={(event) => updateConfiguration({ beadCount: Number(event.target.value) })}
        />
        <output htmlFor="builder-bead-count">{configuration.beadCount} beads</output>

        <label htmlFor="builder-initial">Add an initial · ₹39</label>
        <input
          id="builder-initial"
          className="builder-initial"
          type="text"
          inputMode="text"
          autoComplete="off"
          maxLength={1}
          placeholder="Skip it or choose A–Z"
          value={configuration.initial ?? ""}
          onChange={(event) => updateConfiguration({
            initial: event.target.value ? event.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1) : null,
          })}
        />

        <label htmlFor="builder-pendant">Finish with a pendant · ₹59</label>
        <select
          id="builder-pendant"
          value={configuration.pendant}
          onChange={(event) => updateConfiguration({ pendant: event.target.value as BuildCharmConfiguration["pendant"] })}
        >
          {buildCharmPendants.map((pendant) => <option key={pendant.value} value={pendant.value}>{pendant.label}</option>)}
        </select>

        <p className="builder-price-line" aria-live="polite">
          {quote ? <>Your charm <strong>{formatPrice(quote.unitPricePaise)}</strong></> : "Calculating your charm..."}
        </p>
        {!available && <p className="form-message" role="status">Build-a-Charm is currently out of stock.</p>}
        {message && <p className="form-message" role="alert">{message}</p>}
        <button className="button button-primary builder-add-button" type="button" disabled={!available || !quote || isAdding} onClick={() => void addToBag()}>
          {!available ? "Out of stock" : isAdding ? "Adding your charm..." : "Add your charm to bag"} <span aria-hidden="true">↗</span>
        </button>
        <p className="builder-dispatch-note">Dispatch in 5-6 days · prepaid only</p>
      </section>
    </div>
  );
}
