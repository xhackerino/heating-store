"use client";

import { useState } from "react";

type ContactMethod = "phone" | "email" | "telegram";

const contactLabels: Record<ContactMethod, string> = {
  phone: "Phone",
  email: "Email",
  telegram: "Telegram",
};

export function FeedbackContactFields({ error }: { error?: string }) {
  const [method, setMethod] = useState<ContactMethod>("phone");
  const label = method === "telegram" ? "Telegram username" : contactLabels[method];
  const placeholder = method === "phone" ? "+1 (___) ___-____" : method === "email" ? "name@example.com" : "@username";

  return <>
    <label>Preferred contact method<select name="contactMethod" value={method} onChange={(event) => setMethod(event.target.value as ContactMethod)}>
      <option value="phone">Phone</option>
      <option value="email">Email</option>
      <option value="telegram">Telegram</option>
    </select></label>
    <label>{label}<input name="contact" type={method === "email" ? "email" : "text"} required minLength={method === "telegram" ? 5 : method === "phone" ? 10 : undefined} maxLength={200} autoComplete={method === "email" ? "email" : method === "phone" ? "tel" : "off"} placeholder={placeholder} aria-invalid={Boolean(error)} aria-describedby={error ? "feedback-contact-error" : undefined}/>{error && <small className="field-error" id="feedback-contact-error">{error}</small>}</label>
    <details className="feedback-optional-details"><summary>Add details about the building <span>(optional)</span></summary><div className="feedback-optional-fields">
      <label>Building area, m²<input name="area" type="number" min="1" max="100000" step="1" inputMode="numeric" placeholder="For example, 180"/></label>
      <label>Fuel<select name="fuelType" defaultValue=""><option value="">Not sure</option><option value="pellet">Pellets</option><option value="firewood">Wood</option><option value="gas">Gas</option><option value="other">Other</option></select></label>
    </div></details>
  </>;
}
