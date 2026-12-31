"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FeedbackContactFields } from "@/app/feedback-contact-fields";

export function ConsultationDialog({ productName, productSlug, variantId, variantName, requestMode = false, feedbackTimingToken }: { productName: string; productSlug: string; variantId: string | null; variantName?: string | null; requestMode?: boolean; feedbackTimingToken: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    const open = () => { setStatus("idle"); if (!dialog.current?.open) dialog.current?.showModal(); };
    window.addEventListener("open-product-consult", open);
    return () => window.removeEventListener("open-product-consult", open);
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending" || status === "success") return;
    setStatus("sending"); setFieldErrors({});
    const form = event.currentTarget;
    try {
      const response = await fetch("/api/feedback", { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
      const result = await response.json().catch(() => ({})) as { error?: string; fieldErrors?: Record<string, string> };
      if (!response.ok) { setFieldErrors(result.fieldErrors ?? {}); throw new Error(result.error || "Check the highlighted fields."); }
      setStatus("success"); form.reset();
    } catch { setStatus("error"); }
  }
  return <>
    <button className={requestMode ? "button request-price-button" : "product-consult-link"} type="button" onClick={() => { setStatus("idle"); dialog.current?.showModal(); }}>{requestMode ? "Get a quote" : "Need advice?"}</button>
    <dialog className="product-consult-dialog" ref={dialog} aria-labelledby="product-consult-title" onClose={() => setStatus("idle")}>
      <div className="product-consult-dialog-head"><div><span className="eyebrow">HELP WITH CHOOSING</span><h2 id="product-consult-title">Product consultation</h2></div><button type="button" className="dialog-close" aria-label="Close the form" onClick={() => dialog.current?.close()}>×</button></div>
      {status === "success" ? <div className="consult-dialog-result" role="status"><strong>{requestMode ? "Thank you!" : "Request sent"}</strong><p>{requestMode ? "We will contact you, clarify the configuration and send you the current price." : "A manager will contact you using the details you left."}</p><button className="button" type="button" onClick={() => dialog.current?.close()}>Done</button></div> : <form className="product-consult-form" onSubmit={submit} onChange={() => { if (Object.keys(fieldErrors).length) setFieldErrors({}); }}>
        <p className="consult-product-context">{productName}{variantName ? ` · ${variantName}` : variantId ? " · chosen version included" : ""}{requestMode ? " · price on request" : ""}</p>
        <label>Name<input name="name" required minLength={2} maxLength={120} autoComplete="name" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "consult-name-error" : undefined}/>{fieldErrors.name && <small className="field-error" id="consult-name-error">{fieldErrors.name}</small>}</label>
        <FeedbackContactFields error={fieldErrors.contact}/>
        <label>Comment <span>optional</span><textarea name="message" maxLength={1500} rows={3}/></label>
        <label className="consult-consent"><input name="consent" type="checkbox" required aria-invalid={Boolean(fieldErrors.consent)}/><span>I agree to the processing of my personal data. <a href="/privacy" target="_blank" rel="noopener noreferrer">Policy</a></span></label>
        {fieldErrors.consent && <small className="field-error">{fieldErrors.consent}</small>}
        <label className="consult-honeypot" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
        <input type="hidden" name="feedbackToken" value={feedbackTimingToken}/>
        <input type="hidden" name="productSlug" value={productSlug}/><input type="hidden" name="variantId" value={variantId ?? ""}/>
        {status === "error" && <p className="consult-form-error" role="alert">Could not send the request. Check the highlighted fields and try again.</p>}
        <button className="button" type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Get advice"}</button>
      </form>}
    </dialog>
  </>;
}
