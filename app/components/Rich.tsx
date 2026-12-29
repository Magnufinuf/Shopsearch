import { Fragment } from "react";

// Viser oversatt tekst der **ord mellom stjerner** blir uthevet.
export default function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}
