import Link from "next/link";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

export default function NotFound() {
  return <div className="site-public"><SiteHeader/><main className="branded-state"><span className="eyebrow">404 · Heating Store</span><h1>Page not found</h1><p>The address may have changed, or the page is no longer available.</p><form className="not-found-search" action="/catalog" role="search"><label htmlFor="not-found-q">Find equipment</label><div><input id="not-found-q" name="q" type="search" placeholder="Name, model or SKU"/><button className="button" type="submit">Search</button></div></form><div><Link className="button" href="/">Home page</Link><Link className="button button-secondary" href="/catalog">Go to the catalogue</Link></div></main><SiteFooter/></div>;
}
