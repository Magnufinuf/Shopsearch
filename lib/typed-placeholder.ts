"use client";
import { RefObject, useEffect } from "react";

// Søkefeltet «skriver» eksempler av seg selv. Endrer bare placeholder, så React tegner ikke siden på nytt
// for hver bokstav. Står stille mens feltet er i bruk, og for dem som har skrudd av animasjoner.
export function useTypedPlaceholder(ref: RefObject<HTMLInputElement | null>, fallback: string, examples: string[]) {
  const key = examples.join("\n");
  useEffect(() => {
    const list = key.split("\n");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let example = 0;
    let length = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const input = ref.current;
      if (!input) return;
      if (document.activeElement === input || input.value) {
        input.placeholder = fallback;
        length = 0;
        deleting = false;
        timer = setTimeout(step, 1000);
        return;
      }
      const chars = Array.from(list[example]);
      length += deleting ? -1 : 1;
      input.placeholder = chars.slice(0, length).join("") || " ";
      let wait = deleting ? 25 : 65;
      if (!deleting && length >= chars.length) {
        deleting = true;
        wait = 1900;
      } else if (deleting && length <= 0) {
        deleting = false;
        example = (example + 1) % list.length;
        wait = 350;
      }
      timer = setTimeout(step, wait);
    };
    const input = ref.current;
    timer = setTimeout(step, 1500);
    return () => {
      clearTimeout(timer);
      if (input) input.placeholder = fallback;
    };
  }, [ref, fallback, key]);
}
