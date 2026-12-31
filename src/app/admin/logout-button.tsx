"use client";

export function LogoutButton() {
  return <button className="button button-outline" type="button" onClick={async () => { await fetch("/api/admin/logout", { method: "POST" }); location.replace("/admin/login"); }}>Sign out</button>;
}
