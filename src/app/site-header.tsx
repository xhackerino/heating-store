"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CartCount } from "@/app/cart-count";
import { CompareCount } from "@/app/compare-count";
import { DEFAULT_SITE_SETTINGS, type SiteSettingsData } from "@/lib/site-settings-defaults";

function SearchMark() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg>; }
function CartMark() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.3a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg>; }

export function SiteHeader() {
  const [settings, setSettings] = useState<SiteSettingsData>(DEFAULT_SITE_SETTINGS);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const phoneHref = settings.phone.replace(/[^+\d]/g, "");
  const navigation = [{ label: "Catalogue", href: "/catalog" }, { label: "About us", href: "/about" }, { label: "Delivery", href: "/delivery" }, { label: "Warranty", href: "/warranty" }, { label: "Contacts", href: "/contacts" }];
  useEffect(() => { fetch("/api/site-settings").then((response) => response.ok ? response.json() : null).then((data) => { if (data?.settings) setSettings(data.settings); }).catch(() => {}); }, []);
  useEffect(() => {
    const closePanels = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (mobileSearchOpen) searchTrigger.current?.focus();
        else if (menuOpen) menuTrigger.current?.focus();
        setMenuOpen(false); setMobileSearchOpen(false);
      }
    };
    window.addEventListener("keydown", closePanels);
    return () => window.removeEventListener("keydown", closePanels);
  }, [menuOpen, mobileSearchOpen]);

  return <header className="site-header"><div className="site-header-inner">
    <Link className="site-brand" href="/" aria-label={`${settings.companyName} — home page`}><span className="site-brand-mark" aria-hidden="true"><img src="/brand/mark.svg" alt="" /></span><span className="site-brand-word">Heating Store</span></Link>
    <nav className="site-nav site-nav-desktop" aria-label="Main navigation">{navigation.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}</nav>
    <form className="site-search site-search-desktop" action="/catalog" role="search"><label className="sr-only" htmlFor="header-search">Catalogue search</label><SearchMark/><input id="header-search" type="search" name="q" placeholder="Find equipment"/><button type="submit">Search</button></form>
    <a className="site-phone" href={`tel:${phoneHref}`}><span className="site-phone-caption">Equipment advice</span><strong>{settings.phone}</strong></a>
    <div className="site-header-actions"><CompareCount/><button ref={searchTrigger} className="header-icon-button mobile-search-toggle" type="button" aria-label={mobileSearchOpen ? "Close search" : "Open search"} aria-expanded={mobileSearchOpen} onClick={() => { setMobileSearchOpen((open) => !open); setMenuOpen(false); }}><SearchMark/></button><Link className="header-icon-button site-cart-link" href="/cart" aria-label="Cart"><CartMark/><CartCount/></Link><button ref={menuTrigger} className={`header-icon-button menu-toggle${menuOpen ? " is-open" : ""}`} type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => { setMenuOpen((open) => !open); setMobileSearchOpen(false); }}><span/><span/><span/></button></div>
  </div>
  {mobileSearchOpen && <form className="site-search site-search-mobile" action="/catalog" role="search"><label className="sr-only" htmlFor="mobile-header-search">Catalogue search</label><SearchMark/><input id="mobile-header-search" type="search" name="q" placeholder="Name, model or SKU" autoFocus/><button type="submit">Search</button></form>}
  {menuOpen && <div className="mobile-navigation" id="mobile-navigation"><nav className="site-nav-mobile" aria-label="Mobile navigation">{navigation.map((item) => <Link href={item.href} key={item.href} onClick={() => setMenuOpen(false)}>{item.label}<span aria-hidden="true">↗</span></Link>)}<div className="mobile-menu-compare"><CompareCount/></div></nav><div className="mobile-navigation-contact"><span>Contact us</span><a href={`tel:${phoneHref}`}>{settings.phone}</a><a href={`mailto:${settings.orderEmail}`}>{settings.orderEmail}</a></div></div>}
  </header>;
}
