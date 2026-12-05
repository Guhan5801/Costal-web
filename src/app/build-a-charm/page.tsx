import { BuildACharmBuilder } from "@/components/build-a-charm-builder";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "Build-a-Charm",
  description: "Design a phone charm with your choice of strap, beads, initial, and pendant.",
};

export default function BuildACharmPage() {
  return (
    <>
      <SiteHeader />
      <main className="studio-page section-wrap">
        <header className="studio-page-heading">
          <p className="eyebrow">A little made-by-you magic</p>
          <h1>Build-a-Charm</h1>
          <p>Pick your colours, add a letter, and make a tiny favourite that feels like you.</p>
        </header>
        <BuildACharmBuilder />
      </main>
      <SiteFooter />
    </>
  );
}
