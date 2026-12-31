/**
 * Import the boiler catalogue of the legacy CMS into the current Prisma schema.
 * Dry-run is the default. Pass --write to persist changes.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';

type SqlRow = Record<string, unknown>;
const db = new PrismaClient();

function decodeSqlString(value: string): string {
  return value.replace(/\\([\\'"0bnrtZ])/g, (_match, escaped: string) => {
    const map: Record<string, string> = { '0': '\0', b: '\b', n: '\n', r: '\r', t: '\t', Z: '\x1a' };
    return map[escaped] ?? escaped;
  });
}

function parseValueList(input: string): unknown[] {
  const values: unknown[] = [];
  let i = 0;
  while (i < input.length) {
    while (/[\s,]/.test(input[i] ?? '')) i++;
    if (i >= input.length) break;
    if (input[i] === "'") {
      i++;
      let value = '';
      while (i < input.length) {
        if (input[i] === '\\' && i + 1 < input.length) {
          value += input[i] + input[i + 1];
          i += 2;
        } else if (input[i] === "'" && input[i + 1] === "'") {
          value += "'";
          i += 2;
        } else if (input[i] === "'") {
          i++;
          break;
        } else value += input[i++];
      }
      values.push(decodeSqlString(value));
    } else {
      const start = i;
      while (i < input.length && input[i] !== ',') i++;
      const token = input.slice(start, i).trim();
      values.push(/^NULL$/i.test(token) ? null : token);
    }
  }
  return values;
}

function parseInsert(statement: string): { table: string; rows: SqlRow[] } | null {
  const head = statement.match(/^INSERT\s+INTO\s+`([^`]+)`\s*\(([^]*?)\)\s*VALUES\s*/i);
  if (!head) return null;
  const columns = [...head[2].matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  let i = head[0].length;
  const rows: SqlRow[] = [];
  while (i < statement.length) {
    while (/[\s,]/.test(statement[i] ?? '')) i++;
    if (statement[i] !== '(') break;
    i++;
    const start = i;
    let depth = 1;
    let quote = false;
    while (i < statement.length && depth > 0) {
      const ch = statement[i];
      if (quote) {
        if (ch === '\\') i += 2;
        else if (ch === "'" && statement[i + 1] === "'") i += 2;
        else { if (ch === "'") quote = false; i++; }
      } else if (ch === "'") { quote = true; i++; }
      else if (ch === '(') { depth++; i++; }
      else if (ch === ')') { depth--; i++; }
      else i++;
    }
    const vals = parseValueList(statement.slice(start, i - 1));
    if (vals.length !== columns.length) throw new Error(`Column/value count mismatch in ${head[1]}`);
    rows.push(Object.fromEntries(columns.map((column, index) => [column, vals[index]])));
  }
  return { table: head[1], rows };
}

async function loadTables(sql: string): Promise<Map<string, SqlRow[]>> {
  const wanted = new Set(['cms_con_boilers', 'cms_con_boilers_cats', 'cms_con_boilers_cats_bind', 'cms_sc_variations']);
  const tables = new Map<string, SqlRow[]>();
  let start = 0;
  let quote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === "'" && sql[i + 1] === "'") i++;
      else if (ch === "'") quote = false;
    } else if (ch === "'") quote = true;
    else if (ch === ';') {
      const statement = sql.slice(start, i).trim();
      const insertAt = statement.search(/\bINSERT\s+INTO\b/i);
      if (insertAt >= 0) {
        const parsed = parseInsert(statement.slice(insertAt));
        if (parsed && wanted.has(parsed.table)) tables.set(parsed.table, [...(tables.get(parsed.table) ?? []), ...parsed.rows]);
      }
      start = i + 1;
    }
  }
  return tables;
}

function str(value: unknown): string | null {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  return String(value);
}
function num(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
function truthy(value: unknown): boolean { return ['1', 'true', 'yes'].includes(String(value ?? '').toLowerCase()); }
function dateOrNull(value: unknown): Date | undefined {
  const text = str(value);
  if (!text) return undefined;
  const date = new Date(`${text.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

// The legacy CMS stores image lists as YAML; collect original paths in list order.
function imagePaths(yaml: unknown): string[] {
  if (!yaml) return [];
  return [...String(yaml).matchAll(/^\s+original:\s*(\S+)\s*$/gm)].map((m) => m[1]);
}

// Read simple two-column HTML tables. Keep unrecognized HTML intact elsewhere (description).
function specifications(html: unknown): Array<{ name: string; value: string; unit?: string }> {
  if (!html) return [];
  const result: Array<{ name: string; value: string; unit?: string }> = [];
  const source = String(html);
  for (const table of source.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...table[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((cell) => decodeEntities(cell[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()));
    if (cells.length === 1 && cells[0]) {
      result.push({ name: 'Note', value: cells[0] });
      continue;
    }
    if (cells.length < 2 || !cells[0] || !cells[1]) continue;
    const unit = cells.length > 2 ? cells[1] : undefined;
    const value = cells.length > 2 ? cells.slice(2).join(' / ') : cells[1];
    result.push({ name: cells[0], value, ...(unit ? { unit } : {}) });
  }
  return result;
}
function decodeEntities(value: string): string {
  const named: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', sup2: '²', deg: '°' };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (_all, entity: string) => {
    if (entity[0] === '#') return String.fromCodePoint(entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10));
    return named[entity.toLowerCase()] ?? `&${entity};`;
  });
}

async function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const fileArg = args.find((arg) => !arg.startsWith('--'));
  if (!fileArg) throw new Error('Usage: tsx scripts/migration/import-legacy-cms.ts <dump.sql> [--write]');
  const file = path.resolve(fileArg);
  console.log(`[migration] Mode: ${write ? 'WRITE' : 'DRY-RUN (no database writes)'}`);
  console.log(`[migration] Reading ${file}`);
  const sql = await readFile(file, 'utf8');
  const tables = await loadTables(sql);
  const categories = tables.get('cms_con_boilers_cats') ?? [];
  const products = tables.get('cms_con_boilers') ?? [];
  const binds = tables.get('cms_con_boilers_cats_bind') ?? [];
  const variants = (tables.get('cms_sc_variations') ?? []).filter((row) => row.ctype_name === 'boilers');
  console.log(`[migration] Parsed: ${categories.length} categories, ${products.length} products, ${variants.length} variants, ${binds.length} category links`);

  // The root category has no source slug, while Prisma requires a category relation.
  // This technical category slug does not replace or regenerate product SEO slugs.
  const usableCategories = categories.filter((row) => str(row.title)).map((row) =>
    str(row.slug) ? row : { ...row, title: 'Catalogue', slug: 'catalog' },
  );
  const categoryByLegacyId = new Map<number, string>();
  const productByLegacyId = new Map<number, string>();
  const productCategories = new Map<number, number[]>();
  for (const bind of binds) {
    const productId = num(bind.item_id, -1);
    const categoryId = num(bind.category_id, -1);
    productCategories.set(productId, [...(productCategories.get(productId) ?? []), categoryId]);
  }

  const variantsWithProductFallbacks = [...variants];
  const productsWithVariation = new Set(variants.map((row) => num(row.item_id)));
  for (const product of products) {
    if (productsWithVariation.has(num(product.id)) || product.price == null) continue;
    variantsWithProductFallbacks.push({
      id: `product-${product.id}`, ctype_name: 'boilers', item_id: product.id,
      title: product.title, photo: product.photo, attached: 1, price: product.price,
      sale: product.sale, in: product.in_stock, artikul: product.artikul, ordering: 0,
      size: product.size, color: product.color, temperature: product.temperature, volume: product.volume,
    });
  }

  let writePlan: { creates: Record<string, number>; before: Record<string, number> } | undefined;
  if (write) {
    const [dbCategories, dbProducts, dbSpecs, dbImages, dbVariants, categoryTotal, productTotal, specTotal, imageTotal, variantTotal] = await Promise.all([
      db.category.findMany({ select: { id: true, slug: true } }),
      db.product.findMany({ select: { id: true, slug: true, sku: true } }),
      db.productSpecification.findMany({ select: { productId: true, name: true, value: true } }),
      db.productImage.findMany({ select: { productId: true, url: true } }),
      db.productVariant.findMany({ select: { id: true, productId: true, name: true, sku: true } }),
      db.category.count(), db.product.count(), db.productSpecification.count(), db.productImage.count(), db.productVariant.count(),
    ]);
    const categorySlugs = new Set(dbCategories.map((entry) => entry.slug));
    const productSlugs = new Set(dbProducts.map((entry) => entry.slug));
    const productSkus = new Set(dbProducts.flatMap((entry) => entry.sku ? [entry.sku] : []));
    const productKeyByLegacyId = new Map<number, string>();
    const creates = { Category: 0, Product: 0, ProductSpecification: 0, ProductImage: 0, ProductVariant: 0 };
    for (const row of usableCategories) {
      const slug = str(row.slug)!;
      if (!categorySlugs.has(slug)) { creates.Category++; categorySlugs.add(slug); }
    }
    const sourceProductBySlug = new Set<string>();
    for (const row of products) {
      const oldId = num(row.id), slug = str(row.slug), name = str(row.title), sku = str(row.artikul);
      if (!slug || !name) continue;
      if (productSlugs.has(slug)) {
        const found = dbProducts.find((item) => item.slug === slug)!;
        productKeyByLegacyId.set(oldId, found.id);
        continue;
      }
      if (sourceProductBySlug.has(slug)) continue;
      sourceProductBySlug.add(slug);
      if (sku && productSkus.has(sku)) continue;
      creates.Product++;
      productKeyByLegacyId.set(oldId, `planned-product-${oldId}`);
      productSlugs.add(slug);
      if (sku) productSkus.add(sku);
    }
    for (const row of products) {
      const productId = productKeyByLegacyId.get(num(row.id));
      if (!productId) continue;
      const knownSpec = new Set(dbSpecs.filter((item) => item.productId === productId).map((item) => `${item.name}\0${item.value}`));
      for (const spec of specifications(row.characteristics)) {
        const key = `${spec.name}\0${spec.value}`;
        if (knownSpec.has(key)) continue;
        knownSpec.add(key); creates.ProductSpecification++;
      }
      const knownImage = new Set(dbImages.filter((item) => item.productId === productId).map((item) => item.url));
      for (const url of imagePaths(row.photo)) {
        if (knownImage.has(url)) continue;
        knownImage.add(url); creates.ProductImage++;
      }
    }
    const variantSkus = new Set(dbVariants.flatMap((item) => item.sku ? [item.sku] : []));
    const variantNoSku = new Set(dbVariants.filter((item) => !item.sku).map((item) => `${item.productId}\0${item.name}`));
    const stableVariantIds = new Set(dbVariants.map((item) => item.id));
    const sourceVariantSkus = new Set<string>();
    for (const row of variantsWithProductFallbacks) {
      const productId = productKeyByLegacyId.get(num(row.item_id));
      const name = str(row.title), sku = str(row.artikul);
      if (!productId || !name) continue;
      const stableId = `legacy-cms-variation-${String(row.id)}`;
      if (stableVariantIds.has(stableId)) continue;
      const duplicateSourceSku = Boolean(sku && sourceVariantSkus.has(sku));
      if (sku) sourceVariantSkus.add(sku);
      if (sku ? variantSkus.has(sku) && !duplicateSourceSku : variantNoSku.has(`${productId}\0${name}`)) continue;
      creates.ProductVariant++;
      stableVariantIds.add(stableId);
      if (sku && !duplicateSourceSku) variantSkus.add(sku); else variantNoSku.add(`${productId}\0${name}`);
    }
    writePlan = {
      creates,
      before: { Category: categoryTotal, Product: productTotal, ProductSpecification: specTotal, ProductImage: imageTotal, ProductVariant: variantTotal },
    };
    console.log('[migration] Pre-write plan (records to create by PostgreSQL table):');
    for (const [model, count] of Object.entries(creates)) console.log(`[migration]   ${model}: ${count}`);
  }

  const existingCategories = write ? await db.category.findMany({ select: { id: true, slug: true } }) : [];
  const existingCategoryBySlug = new Map(existingCategories.map((row) => [row.slug, row.id]));
  let categoryCount = 0;
  console.log('[migration] Stage 1/4: categories');
  for (const row of usableCategories) {
    const legacyId = num(row.id);
    const slug = str(row.slug)!;
    let id = existingCategoryBySlug.get(slug);
    if (!id && write) {
      const created = await db.category.create({ data: {
        name: str(row.title)!, slug, description: str(row.description), sortOrder: num(row.ordering),
        isActive: !truthy(row.is_hidden),
      } });
      id = created.id;
      existingCategoryBySlug.set(slug, id);
      categoryCount++;
    } else if (!id) categoryCount++;
    const plannedId = id ?? `dry-category-${legacyId}`;
    categoryByLegacyId.set(legacyId, plannedId);
    if (!existingCategoryBySlug.has(slug)) existingCategoryBySlug.set(slug, plannedId);
  }
  console.log(`[migration] Categories ${write ? 'created' : 'planned'}: ${categoryCount}; source rows: ${usableCategories.length} (root imported as technical slug "catalog")`);

  console.log('[migration] Stage 2/4: products');
  const existingProducts = write ? await db.product.findMany({ select: { id: true, slug: true, sku: true } }) : [];
  const existingProductBySlug = new Map(existingProducts.map((row) => [row.slug, row.id]));
  const existingProductSkus = new Set(existingProducts.flatMap((row) => row.sku ? [row.sku] : []));
  let productCount = 0;
  let skippedProducts = 0;
  for (const row of products) {
    const oldId = num(row.id);
    const slug = str(row.slug);
    const name = str(row.title);
    if (!slug || !name) { skippedProducts++; console.warn(`[migration] Skip product ${oldId}: missing original slug or title`); continue; }
    let id = existingProductBySlug.get(slug);
    if (!id) {
      const sku = str(row.artikul);
      if (sku && existingProductSkus.has(sku)) {
        skippedProducts++;
        console.warn(`[migration] Skip product ${oldId} (${slug}): SKU ${sku} is already used by an existing product`);
        continue;
      }
      const linked = productCategories.get(oldId) ?? [];
      const preferredCategoryId = linked.find((cid) => cid !== 1 && categoryByLegacyId.has(cid)) ??
        (categoryByLegacyId.has(num(row.category_id, -1)) ? num(row.category_id) : linked.find((cid) => categoryByLegacyId.has(cid)));
      const categoryId = preferredCategoryId === undefined ? undefined : categoryByLegacyId.get(preferredCategoryId);
      if (!categoryId) { skippedProducts++; console.warn(`[migration] Skip product ${oldId} (${slug}): no importable non-root category`); continue; }
      const data = {
        name, slug, sku, description: str(row.content) ?? '',
        isPublished: truthy(row.is_pub) && !truthy(row.is_deleted) && truthy(row.is_approved) && !truthy(row.is_private),
        categoryId,
        ...(dateOrNull(row.date_pub) ? { createdAt: dateOrNull(row.date_pub) } : {}),
        ...(dateOrNull(row.date_last_modified) ? { updatedAt: dateOrNull(row.date_last_modified) } : {}),
      };
      if (write) {
        const created = await db.product.create({ data });
        id = created.id;
        existingProductBySlug.set(slug, id);
        if (sku) existingProductSkus.add(sku);
      }
      else existingProductBySlug.set(slug, `dry-product-${oldId}`);
      productCount++;
    } else skippedProducts++;
    productByLegacyId.set(oldId, id ?? `dry-product-${oldId}`);
  }
  console.log(`[migration] Products ${write ? 'created' : 'planned'}: ${productCount}; existing/skipped: ${skippedProducts}`);

  console.log('[migration] Stage 3/4: specifications and images');
  let specCount = 0;
  let imageCount = 0;
  for (const row of products) {
    const productId = productByLegacyId.get(num(row.id));
    if (!productId) continue;
    const specs = specifications(row.characteristics);
    const photos = imagePaths(row.photo);
    if (write) {
      const knownSpecs = await db.productSpecification.findMany({ where: { productId }, select: { name: true, value: true } });
      const known = new Set(knownSpecs.map((spec) => `${spec.name}\0${spec.value}`));
      for (const [sortOrder, spec] of specs.entries()) {
        if (known.has(`${spec.name}\0${spec.value}`)) continue;
        await db.productSpecification.create({ data: { productId, ...spec, sortOrder } });
        known.add(`${spec.name}\0${spec.value}`); specCount++;
      }
      const knownImages = new Set((await db.productImage.findMany({ where: { productId }, select: { url: true } })).map((image) => image.url));
      for (const [sortOrder, url] of photos.entries()) {
        if (knownImages.has(url)) continue;
        await db.productImage.create({ data: { productId, url, alt: str(row.title), sortOrder } });
        knownImages.add(url); imageCount++;
      }
    } else { specCount += specs.length; imageCount += photos.length; }
  }
  console.log(`[migration] Specifications ${write ? 'created' : 'planned'}: ${specCount}; image paths ${write ? 'saved' : 'planned'}: ${imageCount}`);

  console.log('[migration] Stage 4/4: variants');
  let variantCount = 0;
  let skippedVariants = 0;
  const sourceVariantSkus = new Set<string>();
  for (const row of variantsWithProductFallbacks) {
    const productId = productByLegacyId.get(num(row.item_id));
    const name = str(row.title);
    if (!productId || !name) { skippedVariants++; console.warn(`[migration] Skip variation ${String(row.id)}: ${!productId ? 'no imported product mapping' : 'missing name'}`); continue; }
    const sku = str(row.artikul);
    const stableId = `legacy-cms-variation-${String(row.id)}`;
    if (write && await db.productVariant.findUnique({ where: { id: stableId }, select: { id: true } })) { skippedVariants++; continue; }
    const duplicateSourceSku = Boolean(sku && sourceVariantSkus.has(sku));
    if (sku) sourceVariantSkus.add(sku);
    const storedSku = duplicateSourceSku ? null : sku;
    const price = num(row.price, 0);
    const sale = num(row.sale, 0);
    const available = num(row.in) > 0;
    const attrs = Object.fromEntries(Object.entries({
      legacyVariationId: row.id, size: str(row.size), color: str(row.color),
      temperature: str(row.temperature), volume: str(row.volume), stock: row.in == null ? null : num(row.in),
      attached: row.attached == null ? null : truthy(row.attached), photoPaths: imagePaths(row.photo),
      ...(duplicateSourceSku && sku ? { legacySku: sku } : {}),
    }).filter(([, value]) => value !== null));
    const variantData = {
      id: stableId, productId, name, sku: storedSku, attributes: attrs as Prisma.InputJsonObject,
      price: sale > 0 ? sale : price, compareAtPrice: sale > 0 ? price : null,
      isAvailable: available, sortOrder: num(row.ordering),
    };
    if (write) {
      const duplicate = storedSku
        ? await db.productVariant.findUnique({ where: { sku: storedSku }, select: { id: true } })
        : await db.productVariant.findFirst({ where: { productId, name }, select: { id: true } });
      if (duplicate) { skippedVariants++; console.warn(`[migration] Skip variation ${String(row.id)}: duplicate ${storedSku ? `SKU ${storedSku}` : `variant name ${name}`}`); continue; }
      await db.productVariant.create({ data: variantData });
      if (duplicateSourceSku && sku) console.info(`[migration] Variation ${String(row.id)} kept with legacy SKU ${sku} in attributes; duplicate SKU field left empty.`);
    }
    variantCount++;
  }
  console.log(`[migration] Variants ${write ? 'created' : 'planned'}: ${variantCount}; existing/unmatched: ${skippedVariants}`);
  if (writePlan) {
    const after = {
      Category: await db.category.count(), Product: await db.product.count(),
      ProductSpecification: await db.productSpecification.count(), ProductImage: await db.productImage.count(),
      ProductVariant: await db.productVariant.count(),
    };
    const mismatches: string[] = [];
    console.log('[migration] Post-write count verification (before + planned creates = expected final):');
    for (const model of Object.keys(writePlan.creates)) {
      const expected = writePlan.before[model] + writePlan.creates[model];
      const actual = after[model as keyof typeof after];
      console.log(`[migration]   ${model}: expected ${expected}, actual ${actual} (${actual === expected ? 'OK' : 'MISMATCH'})`);
      if (actual !== expected) mismatches.push(`${model}: expected ${expected}, got ${actual}`);
    }
    if (mismatches.length) throw new Error(`Post-write verification failed: ${mismatches.join('; ')}`);
  }
  console.log('[migration] Note: Prisma Product has one categoryId, so each product gets one primary non-root category; additional legacy category links cannot be represented by the current schema.');
  console.log(`[migration] Done. ${write ? 'Database writes completed.' : 'Dry-run complete; no database writes were made. Add --write to import.'}`);
}

main().catch((error) => { console.error('[migration] Failed:', error); process.exitCode = 1; }).finally(async () => db.$disconnect());
