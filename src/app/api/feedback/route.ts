import { after, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { publicProductPath } from "@/lib/product-routing";
import { getSiteSettings } from "@/lib/site-settings";
import { sendAdminNotification } from "@/lib/email-notifications";
import { getVariantSku } from "@/lib/variant-sku";
import { buildPublicUrl } from "@/lib/public-url";
import { formatFeedbackEmail } from "@/lib/notification-templates";
import { assessFeedbackSpam, logFeedbackSpamDrop } from "@/lib/feedback-spam";
import { normalizeContact } from "@/lib/contact-normalization";

function feedbackRedirect(result: "sent" | "error") {
  return NextResponse.redirect(buildPublicUrl(`/?feedback=${result}#consultation`), 303);
}

function sourcePath(referer: string | null) {
  if (!referer) return null;
  try {
    const url = new URL(referer);
    return `${url.pathname}${url.search}`.slice(0, 400);
  } catch { return null; }
}

export async function POST(request: Request) {
  const data = await request.formData();
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const contact = String(data.get("contact") || "").trim();
  const emailInput = String(data.get("email") || "").trim();
  const contactMethodInput = String(data.get("contactMethod") || "").trim();
  const contactMethod = contactMethodInput || (contact.includes("@") ? "email" : "phone");
  const areaInput = String(data.get("area") || "").trim();
  const fuelTypeInput = String(data.get("fuelType") || "").trim();
  const honeypotFilled = String(data.get("website") || "").trim().length > 0;
  if (honeypotFilled) {
    const spamAssessment = assessFeedbackSpam({
      request,
      message: String(data.get("message") || ""),
      contact: emailInput || contact,
      route: data.get("productSlug") ? "product-consultation" : "site-consultation",
      honeypotFilled: true,
      timingToken: String(data.get("feedbackToken") || ""),
    });
    logFeedbackSpamDrop(spamAssessment);
    return wantsJson ? NextResponse.json({ ok: true }) : feedbackRedirect("sent");
  }
  const parsed = z.object({ name: z.string().trim().min(2).max(120), contact: z.string().trim().min(1).max(200), message: z.string().max(2000).optional(), email: z.union([z.string().email().max(200), z.literal("")]).optional(), contactMethod: z.enum(["phone", "email", "telegram"]), area: z.union([z.literal(""), z.string().regex(/^\d{1,6}$/).refine((value) => Number(value) <= 100000)]).optional(), fuelType: z.enum(["", "pellet", "firewood", "gas", "other"]).optional(), productSlug: z.string().regex(/^[a-z0-9-]{1,180}$/i).optional(), variantId: z.string().max(64).optional() }).safeParse({ name: data.get("name"), contact, message: data.get("message"), email: emailInput, contactMethod, area: areaInput, fuelType: fuelTypeInput, productSlug: data.get("productSlug") || undefined, variantId: data.get("variantId") || undefined });
  const consentGiven = data.get("consent") === "on";
  const fieldErrors: Record<string, string> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "form");
      if (field !== "form" && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
  }
  if (!consentGiven) fieldErrors.consent = "Please agree to the processing of your personal data.";
  const normalizedContact = parsed.success ? normalizeContact(parsed.data.contactMethod, parsed.data.contact) : null;
  if (parsed.success && !normalizedContact) {
    fieldErrors.contact = parsed.data.contactMethod === "email" ? "Enter a valid email." : parsed.data.contactMethod === "telegram" ? "Enter a Telegram name as @username or t.me/username." : "Enter a valid phone number.";
  }
  if (!parsed.success || Object.keys(fieldErrors).length) return wantsJson
    ? NextResponse.json({ ok: false, error: "Check the highlighted fields.", fieldErrors }, { status: 400 })
    : feedbackRedirect("error");
  const rawMessage = parsed.data.message?.trim() || "Please contact me";
  const spamAssessment = assessFeedbackSpam({
    request,
    message: rawMessage,
    contact: normalizedContact || parsed.data.email || emailInput || contact,
    route: parsed.data.productSlug ? "product-consultation" : "site-consultation",
    honeypotFilled: false,
    timingToken: String(data.get("feedbackToken") || ""),
  });
  if (spamAssessment.drop) {
    logFeedbackSpamDrop(spamAssessment);
    return wantsJson ? NextResponse.json({ ok: true }) : feedbackRedirect("sent");
  }
  let context = "";
  if (parsed.data.productSlug) {
    const product = await db.product.findFirst({
      where: { slug: parsed.data.productSlug, isPublished: true },
      select: { id: true, name: true },
    });
    if (!product) return wantsJson ? NextResponse.json({ ok: false, error: "This product is no longer available." }, { status: 400 }) : feedbackRedirect("error");
    const variant = parsed.data.variantId ? await db.productVariant.findFirst({ where: { id: parsed.data.variantId, productId: product.id, isAvailable: true }, select: { id: true, name: true, sku: true, priceMode: true, attributes: true } }) : null;
    if (parsed.data.variantId && !variant) return wantsJson ? NextResponse.json({ ok: false, error: "This variant is no longer available." }, { status: 400 }) : feedbackRedirect("error");
    const canonicalPath = publicProductPath(parsed.data.productSlug);
    const attributes = variant?.attributes && typeof variant.attributes === "object" && !Array.isArray(variant.attributes) ? variant.attributes as Record<string, unknown> : null;
    const variantDetails = attributes ? Object.entries(attributes).filter(([, value]) => ["string", "number", "boolean"].includes(typeof value)).map(([key, value]) => `${key}: ${String(value)}`).join("; ") : "";
    const variantSku = variant ? getVariantSku(variant.sku, variant.attributes) : null;
    context = [`Product: ${product.name}`, `Page: ${buildPublicUrl(canonicalPath)}`, variant ? `Model / variant: ${variant.name}` : null, variantSku ? `SKU: ${variantSku}` : null, variantDetails ? `Variant options: ${variantDetails}` : null, variant?.priceMode === "REQUEST" ? "Price: on request" : null].filter(Boolean).join("\n");
  }
  const email = parsed.data.contactMethod === "email" ? normalizedContact : parsed.data.email ? parsed.data.email.toLocaleLowerCase("en-US") : null;
  const phone = parsed.data.contactMethod === "phone" ? normalizedContact : null;
  const contactMethodLabels = { phone: "Phone", email: "Email", telegram: "Telegram" } as const;
  const userDetails = [
    `Preferred contact method: ${contactMethodLabels[parsed.data.contactMethod]}${parsed.data.contactMethod === "telegram" ? ` (${normalizedContact})` : ""}`,
    parsed.data.area ? `Building area: ${parsed.data.area} m²` : null,
    parsed.data.fuelType ? `Fuel: ${{ pellet: "pellets", firewood: "wood", gas: "gas", other: "other", "": "" }[parsed.data.fuelType]}` : null,
  ].filter(Boolean).join("\n");
  const message = [context, userDetails, rawMessage].filter(Boolean).join("\n\n");
  const saved = await db.feedbackMessage.create({ data: { name: parsed.data.name, message, email, phone } });
  const source = parsed.data.productSlug ? buildPublicUrl(publicProductPath(parsed.data.productSlug)).toString() : sourcePath(request.headers.get("referer"));
  // The message is stored; a slow or broken mail server must not delay the visitor.
  after(async () => {
    const settings = await getSiteSettings();
    const recipient = process.env.FEEDBACK_NOTIFY_TO || settings.generalEmail || "shop@example.com";
    const mailContent = formatFeedbackEmail({ name: saved.name, phone: saved.phone, email: saved.email, message: [userDetails, rawMessage].filter(Boolean).join("\n\n"), source, type: "Consultation", productContext: context || null, date: saved.createdAt });
    await sendAdminNotification({ to: recipient, subject: "New message from the site: consultation", text: mailContent.text, html: mailContent.html, replyTo: saved.email });
  });
  if (wantsJson) return NextResponse.json({ ok: true });
  return feedbackRedirect("sent");
}
