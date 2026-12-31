import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { getFeedbackPage, getOrdersPage } from "@/lib/admin-lists";
import AdminDashboard from "./panel";
import { getVariantSku } from "@/lib/variant-sku";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");
  const [categories, variants, orders, orderCount, feedback, feedbackCount, products] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.productVariant.findMany({ include: { product: true }, orderBy: [{ product: { name: "asc" } }, { sortOrder: "asc" }] }),
    getOrdersPage(),
    db.order.count(),
    getFeedbackPage(),
    db.feedbackMessage.count(),
    db.product.findMany({ include: { category: true, images: true, specifications: true, variants: true }, orderBy: { name: "asc" } }),
  ]);

  return <>
    <header className="admin-header"><Link className="brand" href="/">Heating Store</Link><span>Control panel</span><Link href="/admin/settings">Site settings</Link><button className="button button-outline" id="logout">Sign out</button></header>
    <AdminDashboard
      mode="dashboard"
      categories={categories.map((category) => ({ id: category.id, name: category.name, slug: category.slug }))}
      variants={variants.map((variant) => ({ id: variant.id, productName: variant.product.name, productId: variant.productId, name: variant.name, sku: getVariantSku(variant.sku, variant.attributes), price: variant.price === null ? null : Number(variant.price), priceMode: variant.priceMode }))}
      orders={orders}
      orderCount={orderCount}
      feedback={feedback}
      feedbackCount={feedbackCount}
      products={products.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        sku: product.sku || "",
        description: product.description,
        shortDescription: product.shortDescription || "",
        isPublished: product.isPublished,
        categoryId: product.categoryId,
        images: product.images.map((image) => ({ id: image.id, url: image.url })),
        specifications: product.specifications.map((specification) => ({ name: specification.name, value: specification.value, unit: specification.unit || "" })),
        variants: product.variants.map((variant) => ({ name: variant.name, sku: getVariantSku(variant.sku, variant.attributes) || "", price: variant.price === null ? null : Number(variant.price), priceMode: variant.priceMode })),
      }))}
    />
  </>;
}
