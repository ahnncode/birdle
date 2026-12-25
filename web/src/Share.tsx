import { useState } from "react";

/** Copies the spoiler-free result. Where the clipboard is unavailable the text stays on screen to copy by hand. */
export function Share({ text, copy = (t: string) => navigator.clipboard.writeText(t) }: { text: string; copy?: (text: string) => Promise<void> }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const onClick = async () => {
    try {
      await copy(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="share">
      <pre className="grid" aria-label="Your result, without spoilers">
        {text}
      </pre>
      <button type="button" onClick={onClick}>
        Copy result
      </button>
      <span role="status">{state === "copied" ? "Copied. Paste it anywhere." : state === "failed" ? "Could not copy. Select the text above instead." : ""}</span>
    </div>
  );
}
