import type { CSSProperties } from "react";

/**
 * Headline whose words rise into place one after another when it scrolls into view.
 * Screen readers get the plain sentence; the split words are decorative.
 */
export function RevealWords({ text }: { text: string }) {
  return (
    <span data-reveal="words">
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((word, index) => (
          <span key={`${word}-${index}`}>
            {index > 0 ? " " : null}
            <span className="word">
              <span style={{ "--i": index } as CSSProperties}>{word}</span>
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
