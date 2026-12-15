import type { Metadata } from "next";
import Link from "next/link";
import { H2, LegalPage } from "../components/LegalPage";
import { CONTACT_EMAIL, LEGAL_UPDATED, OWNER_NAME } from "@/lib/legal";

export const metadata: Metadata = { title: "Personvern – Scavenger" };

export default function PersonvernPage() {
  return (
    <LegalPage title="Personvernerklæring" updated={LEGAL_UPDATED}>
      <p>
        Scavenger er en søketjeneste som samler produkter fra flere nettbutikker på ett sted. Her forklarer vi hvilke
        opplysninger vi behandler, hvorfor, og hvilke rettigheter du har.
      </p>

      <H2>Hvem er ansvarlig</H2>
      <p>
        Behandlingsansvarlig er {OWNER_NAME}, som driver Scavenger fra Norge. Kontakt:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "var(--primary)" }}>{CONTACT_EMAIL}</a> eller{" "}
        <Link href="/kontakt" style={{ color: "var(--primary)" }}>kontaktskjemaet</Link>.
      </p>

      <H2>Når du søker</H2>
      <p>
        Du trenger ikke konto for å søke. Vi lagrer søketeksten og antall treff anonymt, uten navn, konto eller
        IP-adresse, så vi kan se hva folk leter etter og gjøre søket bedre. Søk som inneholder e-postadresser eller
        lange tall lagres ikke. Søketeksten kan sendes til vår AI-leverandør
        (Anthropic) for å forstå hva du leter etter. Den brukes bare til å svare på søket. For å vise priser i din valuta bruker vi hvilket
        land forespørselen kommer fra (gjettet ut fra IP-adressen av vår hostingleverandør). Landet brukes bare der og
        da og lagres ikke.
      </p>
      <p>
        Søker du med bilde, krympes bildet i nettleseren din og sendes til Anthropic, som tolker hvilket plagg som er på
        bildet. Bildet brukes bare til å svare på søket, og vi lagrer det ikke. Ikke last opp bilder av andre personer
        uten at de er med på det. Det samme gjelder teksten du skriver i AI-outfit: den sendes til Anthropic for å sette
        sammen antrekk, og vi lagrer den ikke.
      </p>
      <p>
        Når du klikker på et produkt, sendes du til butikkens egen nettside. Lenken inneholder en merking som viser at
        du kom fra Scavenger. Vi teller klikket (hvilken butikk og hvilket produkt, og tidspunktet) så butikken kan se
        statistikk, men vi lagrer ikke hvem som klikket. Kjøpet skjer hos butikken, og deres personvernerklæring gjelder der.
      </p>

      <H2>Når du lager en konto</H2>
      <p>
        Logger du inn, lagrer vi e-postadressen din og hvilke annonser du har lagret. For å logge inn sender vi en
        engangskode til e-posten din. Koden slettes når den er brukt eller har gått ut. Grunnlaget er avtalen med deg om
        å levere tjenesten (GDPR art. 6 nr. 1 b). Du må være minst 13 år for å lage konto. Skriver du kommentarer, lagrer vi
        teksten og brukernavnet ditt, og andre kan se dem. Opplysningene lagres til du sletter kontoen. Velger du et
        brukernavn, kan andre brukere se det og sende annonser til deg med det. Sender du en annonse til noen, lagrer vi
        mottakerens e-postadresse og hilsenen din, og mottakeren ser brukernavnet ditt (ikke e-postadressen din). Du kan slette kontoen din når som helst på Min side, og da slettes alt vi har lagret om deg.
      </p>
      <p>
        Lagrer du produkter med hjertet, lagrer vi hvilke produkter det er og prisen da du lagret dem. Vi sjekker prisene
        én gang om dagen og sender deg en e-post hvis et lagret produkt har blitt billigere (prisvarsel). Du kan skru av
        prisvarsel og andre e-postvarsler under Innstillinger. Vi sender ikke nyhetsbrev eller reklame på e-post.
      </p>
      <p>
        Trykker du «Varsle meg» på en drop, lagrer vi at du vil ha varsel om akkurat den dropen. Når den slippes, sender vi
        deg én e-post. Du kan trykke på knappen igjen for å angre før dropen slippes.
      </p>

      <H2>Når du kontakter oss eller rapporterer innhold</H2>
      <p>
        Bruker du <Link href="/kontakt" style={{ color: "var(--primary)" }}>kontaktskjemaet</Link> eller «Rapporter», lagrer vi
        navn og e-postadresse (hvis du oppgir det) og meldingen din, slik at vi kan lese og svare på den. Grunnlaget er vår berettigede interesse i å
        svare på henvendelser. Meldinger slettes når de ikke lenger trengs, og senest etter 12 måneder.
      </p>

      <H2>Butikker som kobler seg til</H2>
      <p>
        Scavenger-appen for Shopify ber bare om lesetilgang til butikkens produkter. WooCommerce- og Wix-butikker kobler til
        med en nøkkel de lager selv, og vi bruker den bare til å hente produkter. Butikker på andre plattformer kobler til med
        nettadressen sin (vi leser produktsidene på samme måte som søkemotorer gjør) eller en produktfeed, og bekrefter med en
        kode vi sender til en e-postadresse på butikkens domene. Butikker kan også legge inn produkter selv. Vi henter ikke kunder, ordrer eller andre
        personopplysninger fra butikken.
      </p>
      <p>
        For butikker lagrer vi butikkdomene, tilgangsnøkkel til Shopify, WooCommerce eller Wix eller lenke til produktfeed (for å hente produkter), e-postadressen som ble brukt til å bekrefte feed-butikker, visningsnavn,
        kontakt-e-post, abonnementsstatus, produkter butikken har skjult, annonser butikken laster opp og
        klikkstatistikk. Grunnlaget er avtalen med butikken.
      </p>
      <p>
        Avinstallerer butikken appen eller kobler seg fra, slutter vi å hente produktene med en gang. Senest 48 timer
        etter avinstallering sletter vi alt vi har lagret om butikken, når Shopify ber oss om det.
      </p>

      <H2>Cookies og lagring i nettleseren</H2>
      <p>
        Vi bruker bare nødvendige cookies: for å holde deg innlogget (som bruker eller butikk) og for å koble til Shopify
        trygt. Disse krever ikke samtykke. I tillegg husker nettleseren din valgene du selv har tatt (mørk eller lys modus,
        språk, valuta, e-posten du logget inn med, hva du har likt og hoppet over i Swipe, og hvilke butikker som har logget
        inn på enheten). Sier du ja til «For deg», husker nettleseren også hvilke produkter du trykker på og lagrer, så vi kan
        vise lignende produkter. Det kan du skru av under Innstillinger, og da slettes det. Alt dette lagres bare i
        nettleseren din og sendes ikke til oss. Vi bruker ingen analyseverktøy, reklame-cookies eller sporing fra andre.
      </p>

      <H2>Hvem vi deler med</H2>
      <p>Vi selger aldri opplysninger. Vi bruker disse leverandørene for å drive tjenesten:</p>
      <ul>
        <li>Vercel – hosting av nettsiden</li>
        <li>Supabase – database og lagring av annonser</li>
        <li>Resend – sending av e-post</li>
        <li>Stripe – betaling av abonnement for butikker</li>
        <li>Shopify, WooCommerce og Wix – henting av produkter fra butikkene</li>
        <li>Anthropic – AI-søk, bildesøk, AI-outfit og oversettelse av nettsiden</li>
      </ul>
      <p>
        Leverandørene behandler opplysningene på våre vegne etter databehandleravtaler. Noen av dem kan behandle data
        utenfor EU/EØS, særlig i USA. Det skjer i så fall med EUs standard personvernbestemmelser eller EU–US Data Privacy
        Framework. Hostingleverandøren lagrer IP-adresser i tekniske logger i kort tid for drift og sikkerhet.
      </p>

      <H2>Dine rettigheter</H2>
      <p>
        Du kan be om innsyn i, retting eller sletting av opplysningene vi har om deg, be om å få dem utlevert
        (dataportabilitet), be om begrenset behandling og protestere mot behandlingen. Ta kontakt på{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "var(--primary)" }}>{CONTACT_EMAIL}</a>, så svarer vi innen 30
        dager. Vi tar ingen automatiserte avgjørelser om deg. Du kan også klage til Datatilsynet (datatilsynet.no).
      </p>
    </LegalPage>
  );
}
