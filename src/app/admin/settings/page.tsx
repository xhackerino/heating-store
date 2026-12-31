import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getSiteSettings } from "@/lib/site-settings";
import { SettingsForm } from "./settings-form";
import { LogoutButton } from "../logout-button";

export const metadata = { title: "Site settings", robots: { index: false, follow: false } };

export default async function AdminSettingsPage() {
  if (!(await isAdmin())) redirect("/admin/login");
  const settings = await getSiteSettings();
  return <main className="admin-main"><header className="admin-header"><Link className="brand" href="/">Heating Store</Link><Link href="/admin">← Control panel</Link><LogoutButton/></header><section className="admin-card"><span className="eyebrow">PUBLIC CONTACTS</span><h1>Site settings</h1><p>Changes appear in the public contact details. No secrets are stored here.</p><SettingsForm settings={settings}/></section></main>;
}
