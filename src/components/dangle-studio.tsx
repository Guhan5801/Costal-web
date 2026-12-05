"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import type { Product } from "@/lib/catalog";

const caseColors = [
  { value: "shell", label: "Shell pink", color: "#e9a1ae" },
  { value: "cream", label: "Cream", color: "#fff3dc" },
  { value: "ocean", label: "Deep blue", color: "#183853" },
] as const;

export function DangleStudio({ products }: { products: Product[] }) {
  const [caseColor, setCaseColor] = useState<(typeof caseColors)[number]["value"]>("shell");
  const [selectedSlug, setSelectedSlug] = useState(products[0]?.slug ?? "");
  const x = useMotionValue(0);
  const rotation = useTransform(x, [-110, 110], [-26, 26]);
  const selectedProduct = products.find((product) => product.slug === selectedSlug);

  function swing() {
    void animate(x, 58, { type: "spring", stiffness: 180, damping: 10 })
      .then(() => animate(x, 0, { type: "spring", stiffness: 150, damping: 8 }));
  }

  return (
    <div className="dangle-layout">
      <section className="dangle-preview-wrap" aria-label="Interactive phone charm preview">
        <div className={`dangle-phone dangle-phone-${caseColor}`}>
          <div className="dangle-camera" aria-hidden="true"><i /><i /><i /></div>
          <div className="dangle-phone-screen"><span>Coastal<br />little joys</span></div>
          <div className="dangle-attachment" aria-hidden="true" />
          {selectedProduct && (
            <motion.div
              className="dangle-charm"
              drag="x"
              dragConstraints={{ left: -100, right: 100 }}
              dragElastic={0.75}
              dragTransition={{ bounceStiffness: 220, bounceDamping: 14 }}
              style={{ x, rotate: rotation }}
              onDragEnd={() => { void animate(x, 0, { type: "spring", stiffness: 160, damping: 12 }); }}
              aria-label={`Draggable ${selectedProduct.name} phone charm`}
            >
              <span className="dangle-string" />
              <Image src={selectedProduct.image} alt="" width={100} height={100} />
            </motion.div>
          )}
        </div>
        <p>Drag the charm gently to make it swing.</p>
        <button className="button button-outline dangle-swing-button" type="button" onClick={swing}>Swing it for me <span aria-hidden="true">↗</span></button>
      </section>

      <section className="dangle-controls">
        <p className="eyebrow">A tiny style test</p>
        <h2>Make it dangle.</h2>
        <fieldset className="builder-fieldset">
          <legend>Phone colour</legend>
          <div className="dangle-color-options">
            {caseColors.map((color) => (
              <button
                type="button"
                key={color.value}
                aria-label={color.label}
                aria-pressed={caseColor === color.value}
                className={`dangle-color-swatch ${caseColor === color.value ? "is-selected" : ""}`}
                style={{ backgroundColor: color.color }}
                onClick={() => setCaseColor(color.value)}
              />
            ))}
          </div>
        </fieldset>
        <label htmlFor="dangle-charm-choice">Choose a charm to attach</label>
        <select id="dangle-charm-choice" value={selectedSlug} onChange={(event) => setSelectedSlug(event.target.value)}>
          {products.map((product) => <option value={product.slug} key={product.slug}>{product.name}</option>)}
        </select>
        {selectedProduct && (
          <Link className="button button-primary dangle-shop-link" href={`/products/${selectedProduct.slug}`}>
            See {selectedProduct.name} <span aria-hidden="true">↗</span>
          </Link>
        )}
        <p className="dangle-note">A playful preview—your real charm will have its own lovely little swing.</p>
      </section>
    </div>
  );
}
