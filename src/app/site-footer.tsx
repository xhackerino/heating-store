"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULT_SITE_SETTINGS, type SiteSettingsData } from "@/lib/site-settings-defaults";

const year = new Date().getFullYear();

export function SiteFooter() {
  const [settings, setSettings] = useState<SiteSettingsData>(DEFAULT_SITE_SETTINGS);
  useEffect(() => { fetch("/api/site-settings").then((response) => response.ok ? response.json() : null).then((data) => { if (data?.settings) setSettings(data.settings); }).catch(() => {}); }, []);
  const companyLinks = [{ label: "Catalogue", href: "/catalog" }, { label: "About us", href: "/about" }, { label: "Delivery", href: "/delivery" }, { label: "Warranty", href: "/warranty" }, { label: "Contacts", href: "/contacts" }];
  const buyerLinks = [{ label: "Delivery", href: "/delivery" }, { label: "Payment", href: "/payment" }, { label: "Warranty", href: "/warranty" }, { label: "Privacy policy", href: "/privacy" }];
  return <footer className="site-footer"><div className="site-footer-main">
    <div className="site-footer-brand-block"><Link className="site-brand site-brand-footer" href="/" aria-label={`${settings.companyName} — home page`}><span className="site-brand-mark" aria-hidden="true"><img src="/brand/mark.svg" alt=""/></span><span className="site-brand-word">Heating Store</span></Link><p>Boilers and heating equipment for homes and businesses.</p></div>
    <div className="site-footer-column"><h2>Company</h2>{companyLinks.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}</div>
    <div className="site-footer-column"><h2>For customers</h2>{buyerLinks.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}</div>
    <div className="site-footer-column site-footer-contact"><h2>Contacts</h2><a href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a><span>Orders</span><a href={`mailto:${settings.orderEmail}`}>{settings.orderEmail}</a><span>General questions</span><a href={`mailto:${settings.generalEmail}`}>{settings.generalEmail}</a><div className="footer-socials"><a href={`https://t.me/${settings.telegram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">Telegram</a><a href={`https://www.facebook.com/${settings.facebook.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">Facebook</a></div></div>
  </div><div className="site-footer-bottom"><span>© {year} {settings.companyName}</span><span>The information on this site is not a binding offer.</span></div></footer>;
}
