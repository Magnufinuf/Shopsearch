import { SUBSCRIPTION_KR } from "@/lib/plan";
import { FOUNDING_SLOTS } from "@/lib/pricing";
import type { Metadata } from "next";
import Link from "next/link";
import { H2, LegalPage } from "../components/LegalPage";
import { CONTACT_EMAIL, LEGAL_UPDATED, OWNER_NAME } from "@/lib/legal";

export const metadata: Metadata = { title: "Vilkår – Scavenger" };

const link = { color: "var(--primary)" };

export default function VilkarPage() {
  return (
    <LegalPage title="Vilkår for bruk" updated={LEGAL_UPDATED}>
      <H2>Om Scavenger</H2>
      <p>
        Scavenger (scavengers.shop) drives av {OWNER_NAME} i Norge. Kontakt: <a href={`mailto:${CONTACT_EMAIL}`} style={link}>{CONTACT_EMAIL}</a> eller{" "}
        <Link href="/kontakt" style={link}>kontaktskjemaet</Link>. Vi svarer på norsk og engelsk.
      </p>
      <p>
        Scavenger er en søketjeneste som viser produkter fra nettbutikker som selv har koblet seg til. Vi selger ingenting selv.
        Når du kjøper noe, inngår du avtalen med butikken, og det er butikken som har ansvar for produktet, prisen, levering,
        angrerett, retur og reklamasjon.
      </p>

      <H2>Priser, rabatter og drops</H2>
      <p>
        Priser, førpriser (rabatter), lagerstatus og drops hentes automatisk fra butikkene, vanligvis hvert 10. minutt. De
        kan derfor være utdaterte. Prisen og vilkårene hos butikken gjelder alltid. Priser i andre valutaer er omregnet
        automatisk og kun veiledende. Rabatter vises slik butikken selv oppgir dem, og butikken er ansvarlig for at førprisen er riktig.
        Drops finner vi i butikkens produktdata eller legges inn av butikken, og tidspunktet kan endres av butikken.
      </p>

      <H2>Slik sorterer vi</H2>
      <p>
        Søkeresultatene sorteres etter hvor godt produktet passer søket ditt: produkttype, merke, farge, størrelse, pris og
        ordene i tittel og beskrivelse. Du kan selv velge sortering etter pris eller nyhet. Disse merkene påvirker plasseringen:
      </p>
      <ul>
        <li>
          <strong>Fremhevet</strong> – butikken betaler for Scavenger Boost, eller vi har valgt å fremheve den. Fremhevede
          produkter vises først og er alltid merket «Fremhevet».
        </li>
        <li>
          <strong>Anbefalt</strong> – butikker vi selv har valgt ut. Butikken betaler ikke for merket.
        </li>
      </ul>
      <p>Ingen butikk kan betale for å få bedre plassering uten at produktene merkes slik.</p>

      <H2>Konto</H2>
      <p>
        Du trenger ikke konto for å søke. For å lagre, kommentere, sende annonser eller få varsler logger du inn med e-post.
        Du må være minst 13 år for å lage konto. Du kan slette kontoen når som helst under Innstillinger.
      </p>

      <H2>Regler for innhold</H2>
      <p>
        Kommentarer, brukernavn, meldinger og annonser må ikke være ulovlige, hetsende, truende, diskriminerende,
        seksuelle, villedende eller krenke andres rettigheter (for eksempel opphavsrett, varemerker eller personvern), og
        de må ikke være spam. Butikkene er ansvarlige for at produktene, bildene og annonsene deres er lovlige og riktige,
        og at markedsføringen følger markedsføringsloven.
      </p>

      <H2>Meld fra om innhold</H2>
      <p>
        Alle kan melde fra om innhold de mener er ulovlig eller bryter vilkårene, med «Rapporter» (⚑) på annonser og
        kommentarer, eller via <Link href="/kontakt" style={link}>kontaktskjemaet</Link>. Vi ser på alle meldinger så fort vi
        kan. Bryter innholdet loven eller vilkårene, fjerner vi det, og ved gjentatte eller alvorlige brudd kan vi stenge
        kontoen eller koble fra butikken. Fjerner vi noe du har lagt ut, får du beskjed med begrunnelse, og du kan klage
        på avgjørelsen ved å svare oss. Vi bruker ikke automatisk moderering. Kontaktpunkt for myndigheter og brukere etter
        EUs forordning om digitale tjenester (DSA): <a href={`mailto:${CONTACT_EMAIL}`} style={link}>{CONTACT_EMAIL}</a>.
      </p>

      <H2>AI-funksjoner</H2>
      <p>
        Noen funksjoner bruker kunstig intelligens (AI-søk, bildesøk, AI-outfit og oversettelse). Svarene lages automatisk og
        kan være feil. Sjekk alltid produktet hos butikken før du kjøper.
      </p>

      <H2>For butikker</H2>
      <p>
        <strong>Gratis i starten:</strong> Det er gratis å være med til og med 15. april 2027, og ellers i 3 måneder etter
        lansering hvis det er senere. Vi gir beskjed før gratisperioden slutter.
      </p>
      <p>
        <strong>Gratis for alltid:</strong> De {FOUNDING_SLOTS} første godkjente butikkene som koblet seg til fra og med 28. november
        2026, betaler verken provisjon eller abonnement så lenge de er koblet til. Ledige plasser vises der du kobler til butikken.
      </p>
      <p>
        <strong>Etter gratisperioden</strong> velger butikken én av disse:
      </p>
      <ul>
        <li>4 % provisjon av salg som kommer via Scavenger, eller</li>
        <li>
          {SUBSCRIPTION_KR} kr per måned i fast abonnement. Dette gjelder butikker med under 300 salg via Scavenger per måned. Over det
          gjelder provisjon.
        </li>
      </ul>
      <p>Salg regnes som «via Scavenger» når kunden kom fra en Scavenger-lenke.</p>
      <p>
        Butikken gir oss rett til å vise produktnavn, bilder, priser og annonser på Scavenger så lenge den er koblet til.
        Butikken er ansvarlig for at innholdet er lovlig og ikke krenker andres rettigheter, og holder
        innloggingsopplysningene sine hemmelige. Vi kan skjule eller fjerne innhold som bryter vilkårene.
      </p>
      <p>
        Butikken kan når som helst koble seg fra under Administrasjon. Abonnement kan sies opp når som helst og løper ut
        inneværende periode.
      </p>

      <H2>Ansvar</H2>
      <p>
        Vi gjør vårt beste for at Scavenger virker og at informasjonen er riktig, men kan ikke garantere at tjenesten alltid
        er tilgjengelig eller feilfri. Vi er ikke ansvarlige for kjøp hos butikkene. Dette begrenser ikke rettighetene du har
        etter ufravikelig lov.
      </p>

      <H2>Endringer og lovvalg</H2>
      <p>
        Vi kan endre vilkårene. Ved vesentlige endringer gir vi beskjed på siden, og butikker får beskjed minst 30 dager i
        forveien. Norsk rett gjelder. Som forbruker kan du også klage til Forbrukerrådet.
      </p>

      <p style={{ marginTop: 24, opacity: 0.75 }}>
        Se også <Link href="/personvern" style={link}>personvernerklæringen</Link>.
      </p>
    </LegalPage>
  );
}
