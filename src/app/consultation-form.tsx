"use client";

import { useRef, useState, type FormEvent } from "react";
import { FeedbackContactFields } from "./feedback-contact-fields";

type FieldErrors = Record<string, string>;

export function ConsultationForm({ feedbackTimingToken, initialMessage = "" }: { feedbackTimingToken: string; initialMessage?: string }) {
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(initialMessage);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || success) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setFieldErrors({});
    const form = event.currentTarget;
    try {
      const response = await fetch("/api/feedback", { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
      const result = await response.json().catch(() => ({})) as { error?: string; fieldErrors?: FieldErrors };
      if (!response.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setError(result.error || "Check the highlighted fields and try again.");
        return;
      }
      setSuccess(true);
      form.reset();
    } catch {
      setError("Could not send the message. Check your connection and try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (success) return <div className="feedback-success" role="status"><strong>Request sent</strong><p>A manager will contact you using the details you left.</p></div>;

  return <form action="/api/feedback" method="post" className="lead-form" onSubmit={submit} onChange={() => { if (Object.keys(fieldErrors).length) setFieldErrors({}); }}>
    <input type="hidden" name="feedbackToken" value={feedbackTimingToken}/>
    <label>Name<input name="name" required minLength={2} maxLength={120} autoComplete="name" placeholder="How should we address you?" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "feedback-name-error" : undefined}/>{fieldErrors.name && <small className="field-error" id="feedback-name-error">{fieldErrors.name}</small>}</label>
    <FeedbackContactFields error={fieldErrors.contact}/>
    <label>Comment <span>optional</span><textarea name="message" maxLength={2000} rows={3} placeholder="Area, type of building, questions"/></label>
    <label className="consent-field"><input type="checkbox" name="consent" required aria-invalid={Boolean(fieldErrors.consent)}/><span>I agree to the processing of my personal data. <a href="/privacy">Privacy policy</a></span></label>
    {fieldErrors.consent && <small className="field-error">{fieldErrors.consent}</small>}
    <label className="honeypot-field" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
    {error && <p className="feedback-result is-error" role="alert">{error}</p>}
    <button className="button" type="submit" disabled={busy}>{busy ? "Sending…" : "Get advice"} <span aria-hidden="true">↗</span></button>
    <small>A manager will contact you using the details you left.</small>
  </form>;
}
