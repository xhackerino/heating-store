import { Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_SITE_SETTINGS } from "../src/lib/site-settings-defaults";

/**
 * Fictional demo catalogue. Names, prices, company details and pictures are placeholders.
 * Records that already exist are left untouched, so the seed can be run again safely.
 */
const db = new PrismaClient();

type Variant = {
  name: string;
  price: number | null; // null: price on request
  attributes?: Prisma.InputJsonObject;
};

type Product = {
  slug: string;
  name: string;
  category: string;
  image: string;
  isFeatured?: boolean;
  shortDescription: string;
  description: string;
  specifications: Array<[name: string, value: string, unit?: string]>;
  variants: Variant[];
};

const categories = [
  { slug: "outdoor-gas-boilers", name: "Outdoor gas boilers" },
  { slug: "pellet-boilers", name: "Pellet boilers" },
  { slug: "wood-boilers", name: "Wood boilers" },
  { slug: "electric-boilers", name: "Electric boilers" },
];

/** Every combination of the four options the outdoor boiler can be configured with. */
function outdoorVariants(): Variant[] {
  const variants: Variant[] = [];
  for (const [circuit, circuitPrice] of [["Single circuit", 0], ["Dual circuit", 100]] as const) {
    for (const power of [15, 24, 30, 40]) {
      for (const gasMeter of [false, true]) {
        for (const dispatchControl of [false, true]) {
          const options = [
            circuit.toLowerCase(),
            gasMeter ? "with a gas meter" : "no gas line",
            ...(dispatchControl ? ["remote monitoring"] : []),
          ];
          variants.push({
            name: `Model S ${power} (${options.join(", ")})`,
            price: 1500 + power * 20 + circuitPrice + (gasMeter ? 350 : 0) + (dispatchControl ? 250 : 0),
            attributes: {
              configurationType: "outdoor-boiler-s",
              power,
              circuit,
              internalBoilerBrand: "Demo",
              internalBoilerModel: `B${power}`,
              gasLine: gasMeter ? "With a gas meter" : "No gas line",
              dispatchControl,
            },
          });
        }
      }
    }
  }
  return variants;
}

/** One variant per power rating; the specification rows list values in the same order. */
function powerRange(name: string, powers: number[], basePrice: number, pricePerKw: number): Variant[] {
  return powers.map((power) => ({ name: `${name} ${power}`, price: basePrice + power * pricePerKw, attributes: { power } }));
}

const products: Product[] = [
  {
    slug: "outdoor-boiler-s",
    name: "Model S",
    category: "outdoor-gas-boilers",
    image: "/images/demo/outdoor.svg",
    isFeatured: true,
    shortDescription: "Outdoor boiler for heating and hot water.",
    description: "<p>Demo product with a configurator: power, circuits, gas line and remote monitoring.</p>",
    specifications: [
      ["Purpose", "Heating and hot water"],
      ["Installation", "Outside wall of the building"],
      ["Power", "15 / 24 / 30 / 40", "kW"],
    ],
    variants: outdoorVariants(),
  },
  {
    slug: "demo-pellet",
    name: "Demo Pellet",
    category: "pellet-boilers",
    image: "/images/demo/pellet.svg",
    isFeatured: true,
    shortDescription: "Automatic pellet boiler with a hopper.",
    description: "<p>Demo product. The largest model is priced on request.</p>",
    specifications: [
      ["Boiler model", "Demo Pellet 15 / Demo Pellet 25 / Demo Pellet 40 / Demo Pellet 95"],
      ["Power", "15 / 25 / 40 / 95", "kW"],
      ["Fuel", "Pellets"],
      ["Water volume", "60 / 80 / 110 / 260", "l"],
    ],
    variants: [
      ...powerRange("Demo Pellet", [15, 25, 40], 2600, 30),
      { name: "Demo Pellet 95", price: null, attributes: { power: 95 } },
    ],
  },
  {
    slug: "demo-wood",
    name: "Demo Wood",
    category: "wood-boilers",
    image: "/images/demo/wood.svg",
    isFeatured: true,
    shortDescription: "Solid-fuel boiler with manual loading.",
    description: "<p>Demo product.</p>",
    specifications: [
      ["Boiler model", "Demo Wood 12 / Demo Wood 20 / Demo Wood 30"],
      ["Power", "12 / 20 / 30", "kW"],
      ["Fuel", "Wood"],
      ["Weight", "140 / 180 / 230", "kg"],
    ],
    variants: powerRange("Demo Wood", [12, 20, 30], 800, 25),
  },
  {
    slug: "demo-electric",
    name: "Demo Electric",
    category: "electric-boilers",
    image: "/images/demo/electric.svg",
    shortDescription: "Wall-mounted electric boiler.",
    description: "<p>Demo product.</p>",
    specifications: [
      ["Boiler model", "Demo Electric 6 / Demo Electric 9 / Demo Electric 12"],
      ["Power", "6 / 9 / 12", "kW"],
      ["Voltage", "230 / 400 / 400", "V"],
    ],
    variants: powerRange("Demo Electric", [6, 9, 12], 400, 20),
  },
];

async function main() {
  await db.siteSettings.upsert({ where: { id: "main" }, create: { ...DEFAULT_SITE_SETTINGS }, update: {} });

  const categoryIds = new Map<string, string>();
  for (const [sortOrder, category] of categories.entries()) {
    const { id } = await db.category.upsert({ where: { slug: category.slug }, create: { ...category, sortOrder }, update: {} });
    categoryIds.set(category.slug, id);
  }

  let created = 0;
  for (const { category, image, specifications, variants, ...product } of products) {
    if (await db.product.findUnique({ where: { slug: product.slug }, select: { id: true } })) continue;
    await db.product.create({
      data: {
        ...product,
        isPublished: true,
        categoryId: categoryIds.get(category)!,
        images: { create: { url: image, alt: product.name } },
        specifications: { create: specifications.map(([name, value, unit], sortOrder) => ({ name, value, unit, sortOrder })) },
        variants: {
          create: variants.map(({ name, price, attributes = {} }, sortOrder) => ({
            name,
            price,
            priceMode: price === null ? ("REQUEST" as const) : ("FIXED" as const),
            attributes,
            sortOrder,
          })),
        },
      },
    });
    created++;
  }
  console.log(`Demo catalogue is ready: ${created} products added.`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => db.$disconnect());
