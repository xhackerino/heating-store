"use client";

import Link from "next/link";
import { SiteHeader } from "./site-header";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="site-public"><SiteHeader/><main className="branded-state" role="alert"><span className="eyebrow">Heating Store</span><h1>Something went wrong</h1><p>Could not load the page. Please try again or return to the catalogue.</p><div><button className="button" type="button" onClick={reset}>Try again</button><Link className="button button-secondary" href="/catalog">Go to the catalogue</Link></div></main><footer className="site-footer-bottom">© Heating Store</footer></div>;
}
