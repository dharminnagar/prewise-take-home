"use client";

import { useState, type FormEvent } from "react";
import type { ExtractionMode, ExtractionResult } from "@/lib/extraction";
import type { RequestDraft } from "@/lib/workflow";
import { callApi } from "./api-client";

export function DraftAssistant({ mode, onUse }: {
  mode: ExtractionMode;
  onUse: (suggestion: RequestDraft) => void;
}) {
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function suggest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setResult(null);
    try {
      const extracted = await callApi<ExtractionResult>("/api/requests/extract", "POST", { notes });
      setResult(extracted);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not generate a suggestion.");
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="draft-assistant">
      <summary>Draft from notes</summary>
      <form className="form assistant-form" onSubmit={suggest}>
        <div>
          <label htmlFor="draft-notes">Request notes</label>
          <textarea id="draft-notes" rows={4} minLength={20} maxLength={2000} required
            value={notes} aria-describedby="draft-note-mode" disabled={pending}
            onChange={(event) => { setNotes(event.target.value); setResult(null); }}
            placeholder="e.g. Renew three Figma licenses before the current plan expires." />
          <p className="assistant-hint" id="draft-note-mode">
            {mode === "model"
              ? "Notes are sent to OpenAI to suggest a draft. Use sample data only."
              : "This demo uses local rules to suggest a title and description."}
          </p>
        </div>
        <button className="button secondary" disabled={pending} type="submit">
          {pending ? "Generating…" : "Generate suggestion"}
        </button>
        {error && <p role="alert" className="feedback error">{error}</p>}
        {result && (
          <section className="suggestion" aria-label="Draft suggestion" aria-live="polite">
            <p className="suggestion-category">{result.suggestion.category}</p>
            <h3>{result.suggestion.title}</h3>
            <p>{result.suggestion.description}</p>
            {result.suggestion.missingDetails.length > 0 && (
              <ul aria-label="Details to clarify">
                {result.suggestion.missingDetails.map((detail, index) => <li key={index}>{detail}</li>)}
              </ul>
            )}
            <button type="button" className="button secondary" onClick={() => onUse(result.suggestion)}>
              Use this suggestion
            </button>
          </section>
        )}
      </form>
    </details>
  );
}
