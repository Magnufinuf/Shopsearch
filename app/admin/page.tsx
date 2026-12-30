"use client";

import { SUBSCRIPTION_KR } from "@/lib/plan";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { fetchSession } from "@/lib/session-client";
import StatsPanel from "./StatsPanel";
import SalesPanel from "./SalesPanel";
import DropsPanel from "./DropsPanel";
import { storePath } from "@/lib/store-slug";

type Product = {
  id: string;
  title: string;
  image: string;
  storeDomain: string;
  shopifyProductId: string;
};

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ backgroundColor: "var(--card-bg, rgba(255,255,255,0.03))", borderRadius: 12, padding: "16px 18px" }}>
      <p style={{ margin: "0 0 4px", fontSize: 13, opacity: 0.6 }}>{label}</p>
      <p style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>{value}</p>
    </div>
  );
}

function Panel({ title, titleColor, children }: { title: string; titleColor?: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 16, padding: "20px 24px" }}>
      <h2 style={{ fontFamily: "var(--font-heading), sans-serif", fontSize: 18, fontWeight: 600, marginTop: 0, marginBottom: 14, color: titleColor }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function AdminContent() {
  const [domain, setDomain] = useState("");
  const [sessionChecked, setSessionChecked] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [freePeriod, setFreePeriod] = useState<{ free: boolean; freeUntil: string | null; forever?: boolean } | null>(null);
  const [approved, setApproved] = useState(true);
  const searchParams = useSearchParams();
  const [boost, setBoost] = useState<{ supported: boolean; active: boolean; until: string | null; canceling: boolean; free?: boolean; forSale?: boolean } | null>(null);
  const [boostBusy, setBoostBusy] = useState(false);
  const [boostError, setBoostError] = useState("");

  useEffect(() => {
    fetchSession().then((s) => {
      if (s.shop) setDomain(s.shop);
      setSessionChecked(true);
    });
  }, []);

  useEffect(() => {
    if (domain) {
      loadProducts();
      checkSubscription();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (sessionId && domain) {
      fetch("/api/confirm-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      }).then(() => checkSubscription());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);

  // Scavenger Boost: status, og bekreftelse når man kommer tilbake fra Stripe.
  useEffect(() => {
    if (!domain) return;
    const boostSession = searchParams.get("boost_session");
    const load = () => fetch("/api/boost").then((r) => r.json()).then(setBoost).catch(() => setBoost(null));
    if (boostSession) {
      boostAction("confirm", { sessionId: boostSession }).then(load);
    } else {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain]);

  async function boostAction(action: "start" | "confirm" | "cancel", extra: Record<string, string> = {}) {
    setBoostBusy(true);
    setBoostError("");
    try {
      const res = await fetch("/api/boost", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
      const data = await res.json();
      if (!res.ok) {
        setBoostError(data.error || "Noe gikk galt.");
        return;
      }
      if (action === "start" && data.url) {
        window.location.href = data.url;
        return;
      }
      if (action === "cancel") setBoost((b) => (b ? { ...b, canceling: true } : b));
    } catch {
      setBoostError("Noe gikk galt. Prøv igjen.");
    } finally {
      setBoostBusy(false);
    }
  }

  async function checkSubscription() {
    const data = await fetchSession();
    setSubscribed(!!data.subscribed);
    setFreePeriod({ free: !!data.free, freeUntil: data.freeUntil ?? null, forever: !!data.freeForever });
    setApproved(data.approved !== false);
  }

  async function loadProducts() {
    setLoading(true);
    setMessage("");
    const res = await fetch("/api/products");
    const data = await res.json();
    const mine = (data.products || []).filter((p: Product) => p.storeDomain === domain);
    setProducts(mine);
    setLoading(false);
    if (mine.length === 0) setMessage("Fant ingen produkter for denne butikken.");
  }

  async function hideProduct(shopifyProductId: string) {
    await fetch("/api/admin/hide-product", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: shopifyProductId }),
    });
    setProducts((prev) => prev.filter((p) => p.shopifyProductId !== shopifyProductId));
  }

  async function disconnectStore() {
    const confirmed = confirm("Er du sikker på at du vil koble fra hele butikken? Alle produktene dine vil forsvinne fra Scavenger.");
    if (!confirmed) return;
    const res = await fetch("/api/admin/disconnect-store", { method: "POST" });
    if (!res.ok) {
      alert("Noe gikk galt, prøv igjen.");
      return;
    }
    alert("Butikken er nå koblet fra Scavenger.");
    window.location.href = "/";
  }

  async function startCheckout() {
    setCheckoutLoading(true);
    const res = await fetch("/api/create-checkout", { method: "POST" });
    const data = await res.json();
    setCheckoutLoading(false);
    if (data.url) window.location.href = data.url;
    else alert("Noe gikk galt: " + (data.error || "ukjent feil"));
  }

  if (!sessionChecked) {
    return <p style={{ padding: 24, opacity: 0.6 }}>Laster...</p>;
  }

  if (!domain) {
    return (
      <main style={{ padding: "48px 24px", maxWidth: 960, margin: "0 auto" }}>
        <h1 style={{ fontFamily: "var(--font-heading), sans-serif", fontSize: 28, fontWeight: 600, marginBottom: 16 }}>
          Butikkadministrasjon
        </h1>
        <p style={{ opacity: 0.75 }}>Du må <Link href="/logg-inn-bedrift" style={{ color: "var(--primary)" }}>logge inn som bedrift</Link> for å se dette.</p>
      </main>
    );
  }

  const isFree = freePeriod?.free === true;
  const freeLabel = freePeriod?.forever
    ? "Gratis for alltid"
    : freePeriod?.freeUntil
    ? `Gratis til ${new Date(freePeriod.freeUntil).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" })}`
    : "Gratis i lanseringsperioden";

  return (
    <main style={{ padding: "48px 24px", maxWidth: 960, margin: "0 auto" }}>
      {/* Statuslinje */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: "var(--font-heading), sans-serif", fontSize: 28, fontWeight: 600, margin: "0 0 4px" }}>
            Butikkadministrasjon
          </h1>
          <p style={{ margin: 0, fontSize: 13, opacity: 0.6 }}>
            {domain} ·{" "}
            <Link href="/admin/innstillinger" style={{ color: "var(--primary)", opacity: 1 }}>
              Butikkinnstillinger
            </Link>
            {" · "}
            <Link href={storePath(domain)} style={{ color: "var(--primary)", opacity: 1 }}>
              Se butikksiden din
            </Link>
          </p>
        </div>
        {isFree && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, backgroundColor: "rgba(74,222,128,0.15)", color: "#4ade80", fontSize: 13, padding: "6px 14px", borderRadius: "var(--pill)" }}>
            🎉 {freeLabel}
          </span>
        )}
        {!isFree && subscribed === true && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, backgroundColor: "rgba(74,222,128,0.15)", color: "#4ade80", fontSize: 13, padding: "6px 14px", borderRadius: "var(--pill)" }}>
            ✓ Abonnement aktivt ({SUBSCRIPTION_KR} kr/mnd)
          </span>
        )}
        {!isFree && subscribed === false && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.06)", opacity: 0.75, fontSize: 13, padding: "6px 14px", borderRadius: "var(--pill)" }}>
            4% provisjon (ikke abonnert)
          </span>
        )}
      </div>

      {!approved && (
        <div style={{ border: "1px solid var(--primary)", borderRadius: 14, padding: "14px 18px", marginBottom: 20, fontSize: 14, lineHeight: 1.5 }}>
          <strong>Venter på godkjenning.</strong> Vi sjekker alle nye butikker før de vises på Scavenger, vanligvis innen ett døgn. Dere får en e-post når produktene er ute.
        </div>
      )}

      {/* Nøkkeltall */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 24 }}>
        <StatCard label="Produkter" value={String(products.length)} />
        <StatCard label="Plan" value={isFree ? "Gratis" : subscribed ? `${SUBSCRIPTION_KR} kr/mnd` : "4% provisjon"} />
      </div>

      <StatsPanel productTitles={Object.fromEntries(products.map((p) => [p.shopifyProductId, p.title]))} />
      {!domain.endsWith(".myshopify.com") && <SalesPanel isFree={isFree} subscribed={subscribed} />}

      {/* To kolonner */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20, alignItems: "start" }}>
        <Panel title="Dine produkter">
          {loading && <p style={{ opacity: 0.6 }}>Laster produkter...</p>}
          {!loading && message && <p style={{ opacity: 0.6 }}>{message}</p>}
          {!loading && products.length > 0 && (
            <div>
              {(products.length > 3 ? products.slice(0, 3) : products).map((p) => (
                <div key={p.shopifyProductId} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderTop: "1px solid var(--border)" }}>
                  {p.image && (
                    <img src={p.image} alt={p.title} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} />
                  )}
                  <span style={{ flex: 1, fontSize: 14 }}>{p.title}</span>
                  <button onClick={() => hideProduct(p.shopifyProductId)} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--foreground)", fontSize: 13, cursor: "pointer" }}>
                    Skjul
                  </button>
                </div>
              ))}
              {products.length > 3 && (
                <Link
                  href="/admin/produkter"
                  style={{ marginTop: 12, display: "block", textAlign: "center", width: "100%", padding: "10px 0", borderRadius: 8, border: "1px solid var(--border)", color: "var(--foreground)", fontSize: 13, boxSizing: "border-box" }}
                >
                  {`Vis alle (${products.length})`}
                </Link>
              )}
            </div>
          )}
        </Panel>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Panel title="Annonser">
            <p style={{ opacity: 0.75, marginBottom: 14, fontSize: 14 }}>Last opp en video eller et bilde av produktene dine.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/adverts/last-opp" style={{ display: "inline-block", padding: "10px 20px", borderRadius: 10, backgroundColor: "var(--primary)", color: "white", fontWeight: 600, fontSize: 14 }}>
                Last opp annonse
              </Link>
              <Link href="/admin/annonser" style={{ display: "inline-flex", alignItems: "center", padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border)", color: "var(--foreground)", fontWeight: 600, fontSize: 14 }}>
                Mine annonser
              </Link>
            </div>
          </Panel>

          <DropsPanel />

          {boost?.supported && (boost.active || boost.forSale) && (
            <Panel title="Scavenger Boost">
              {boost.active ? (
                <>
                  <p style={{ opacity: 0.75, marginBottom: 14, fontSize: 14, lineHeight: 1.5 }}>
                    {boost.free
                      ? "Boost er inkludert gratis i avtalen deres. Produktene deres vises først i søk, kategorier og på forsiden."
                      : boost.canceling
                      ? `Boost er avbestilt og slutter ${new Date(boost.until!).toLocaleDateString("nb-NO")}.`
                      : `Boost er aktiv. Produktene deres vises først i søk, kategorier og på forsiden. Fornyes ${new Date(boost.until!).toLocaleDateString("nb-NO")}.`}
                  </p>
                  {!boost.canceling && !boost.free && (
                    <button
                      onClick={() => confirm("Avbestille Boost? Den varer ut perioden dere har betalt for.") && boostAction("cancel")}
                      disabled={boostBusy}
                      style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border)", backgroundColor: "transparent", color: "var(--foreground)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
                    >
                      Avbestill Boost
                    </button>
                  )}
                </>
              ) : (
                <>
                  <p style={{ opacity: 0.75, marginBottom: 14, fontSize: 14, lineHeight: 1.5 }}>
                    Få produktene deres øverst i søk, kategorier og på forsiden for 149 kr/mnd. De merkes «Fremhevet». Ingen bindingstid.
                  </p>
                  <button
                    onClick={() => boostAction("start")}
                    disabled={boostBusy}
                    style={{ padding: "10px 20px", borderRadius: 10, backgroundColor: "var(--primary)", color: "white", border: "none", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
                  >
                    {boostBusy ? "Laster..." : "Start Boost – 149 kr/mnd"}
                  </button>
                </>
              )}
              {boostError && <p style={{ color: "#e05252", fontSize: 13, marginTop: 10 }}>{boostError}</p>}
            </Panel>
          )}

          {isFree && (
            <Panel title="Abonnement">
              <p style={{ opacity: 0.75, fontSize: 14, lineHeight: 1.5 }}>
                {freePeriod?.forever
                  ? "Dere er en av de 5 første butikkene på Scavenger, så dere er gratis for alltid. Ingen provisjon og ikke noe abonnement, aldri."
                  : freePeriod?.freeUntil
                  ? `${freeLabel}. Ingen provisjon og ikke noe abonnement i denne perioden.`
                  : "Scavenger er gratis for alle butikker foreløpig."}
              </p>
            </Panel>
          )}

          {!isFree && subscribed === false && (
            <Panel title="Abonnement">
              <p style={{ opacity: 0.75, marginBottom: 14, fontSize: 14, lineHeight: 1.5 }}>
                {SUBSCRIPTION_KR} kr/mnd (for butikker under 300 salg via Scavenger per måned). Uten abonnement tar vi 4% provisjon per salg i stedet.
              </p>
              <button onClick={startCheckout} disabled={checkoutLoading} style={{ padding: "10px 20px", borderRadius: 10, backgroundColor: "var(--primary)", color: "white", border: "none", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
                {checkoutLoading ? "Laster..." : "Start abonnement"}
              </button>
            </Panel>
          )}

          <Panel title="Faresone" titleColor="#e05252">
            <p style={{ opacity: 0.75, marginBottom: 14, fontSize: 14 }}>Kobler fra butikken permanent.</p>
            <button onClick={disconnectStore} style={{ padding: "10px 20px", borderRadius: 10, border: "1px solid #e05252", backgroundColor: "transparent", color: "#e05252", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
              Koble fra butikken
            </button>
          </Panel>
        </div>
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Laster...</p>}>
      <AdminContent />
    </Suspense>
  );
}
