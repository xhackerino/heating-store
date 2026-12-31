"use client";

import { useState, type FormEvent } from "react";
import type { SiteSettingsData } from "@/lib/site-settings";

const fields: { name: keyof SiteSettingsData; label: string; type?: string }[] = [
  { name: "companyName", label: "Name" }, { name: "legalName", label: "Legal name" },
  { name: "legalAddress", label: "Registered address" }, { name: "registrationNumber", label: "Registration number" }, { name: "taxNumber", label: "Tax number" },
  { name: "phone", label: "Phone" }, { name: "orderEmail", label: "Email for orders", type: "email" },
  { name: "generalEmail", label: "General email", type: "email" }, { name: "telegram", label: "Telegram (for example, @example)" }, { name: "facebook", label: "Facebook (page name)" },
];

export function SettingsForm({ settings }: { settings: SiteSettingsData }) {
  const [state, setState] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setState("");
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save the settings");
      setState("Settings saved.");
    } catch (error) { setState(error instanceof Error ? error.message : "Could not save the settings."); }
    finally { setBusy(false); }
  }
  return <form className="admin-product-form" onSubmit={submit}>
    {fields.map((field) => <label key={field.name}>{field.label}{field.name === "legalAddress" ? <textarea name={field.name} defaultValue={settings[field.name]} required rows={3} maxLength={300}/> : <input name={field.name} type={field.type ?? "text"} defaultValue={settings[field.name]} required maxLength={200}/>}</label>)}
    {state && <p role="status" className={state.startsWith("Settings") ? "notice" : "form-error"}>{state}</p>}
    <button className="button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
  </form>;
}
