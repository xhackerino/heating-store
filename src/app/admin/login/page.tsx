import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import AdminDashboard from "../panel";

export const metadata = { title: "Admin sign-in", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin");
  return <AdminDashboard mode="login" categories={[]} variants={[]} orders={{ items: [], hasMore: false }} orderCount={0} feedback={{ items: [], hasMore: false }} feedbackCount={0} products={[]} />;
}
