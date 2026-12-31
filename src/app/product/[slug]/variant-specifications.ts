export type VariantSpecSource = { id: string; name: string; value: string; unit: string | null; sortOrder: number };
export type VariantSource = { id: string; name: string; attributes: unknown };
export type DisplaySpecification = { id: string; name: string; value: string; unit: string | null };

const htmlEntities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–",
  plusmn: "±", sup2: "²", sup3: "³", deg: "°", ordm: "º", micro: "µ",
};

function decodeText(value: string) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (_match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _match;
    }
    return htmlEntities[entity.toLowerCase()] ?? _match;
  }).replace(/\s+/g, " ").trim();
}

function splitValues(value: string) {
  // Migration joins table cells using " / "; keep fractions such as 1 1/2 intact.
  return decodeText(value).split(/\s+\/\s+/).map((part) => part.trim()).filter(Boolean);
}

function normalize(value: string) {
  return decodeText(value).toLocaleLowerCase("en-US").replace(/[‐‑‒–—-]/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function modelCode(value: string) {
  const codes = [...normalize(value).matchAll(/(\d+(?:[.,]\d+)?\s*[a-z]?)(?=\s|$)/gi)];
  return codes.at(-1)?.[1].replace(/\s/g, "") ?? null;
}

function baseModelCode(value: string | null) {
  return value?.match(/^\d+(?:[.,]\d+)?/)?.[0] ?? null;
}

function optionsFor(variant: VariantSource, choices: string[]) {
  const variantText = normalize(variant.name);
  const variantCode = modelCode(variant.name);

  // Prefer a full model-code match so a 15N option cannot accidentally match 15.
  const exactIndex = choices.findIndex((choice) => {
    const optionCode = modelCode(choice);
    if (variantCode && optionCode && variantCode !== optionCode) return false;
    const optionText = normalize(choice);
    return optionText.length > 2 && variantText.includes(optionText);
  });
  if (exactIndex >= 0) return exactIndex;

  // Some source tables separate an N execution in a text-only row (COMFORT / COMFORT N).
  const nOptionIndex = choices.findIndex((choice) => /\bn\b/i.test(normalize(choice)));
  if (nOptionIndex >= 0 && /\d+n$/i.test(variantCode ?? "")) return nOptionIndex;
  const nonNOptionIndex = choices.findIndex((choice) => !/\bn\b/i.test(normalize(choice)));
  if (nonNOptionIndex >= 0 && !/\d+n$/i.test(variantCode ?? "") && choices.some((choice) => /\bn\b/i.test(normalize(choice)))) return nonNOptionIndex;

  if (variantCode) {
    const base = baseModelCode(variantCode);
    const byCode = choices.findIndex((choice) => baseModelCode(modelCode(choice) ?? "") === base);
    if (byCode >= 0) return byCode;
  }
  return -1;
}

function isModelRow(spec: VariantSpecSource) {
  const label = normalize(spec.name);
  return label.includes("model") || label === "specifications";
}

function sameValues(values: string[]) {
  return values.every((value) => normalize(value) === normalize(values[0] ?? ""));
}

function objectAttributes(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function selectedAttribute(spec: VariantSpecSource, variant: VariantSource) {
  const label = normalize(spec.name);
  const attrs = objectAttributes(variant.attributes);
  const aliases: Array<[RegExp, string[]]> = [
    [/power/, ["power", "size"]],
    [/temperature/, ["temperature"]],
    [/water volume/, ["waterVolume", "volume"]],
    [/colou?r/, ["color"]],
    [/efficiency/, ["efficiency", "kpd"]],
    [/fuel consumption/, ["fuelConsumption"]],
    [/mass|weight/, ["mass", "weight"]],
    [/connection/, ["connection", "connections"]],
    [/width/, ["width"]],
    [/depth/, ["depth"]],
    [/height/, ["height"]],
    [/(?:chimney|flue) diameter/, ["chimneyDiameter"]],
  ];
  const alias = aliases.find(([pattern]) => pattern.test(label))?.[1] ?? [];
  for (const key of alias) {
    const raw = attrs[key];
    if (raw === null || raw === undefined || typeof raw === "object") continue;
    const value = decodeText(String(raw));
    if (!value || value === "0" || value === "null") continue;
    // The legacy CMS used `size` as an option index on some products (e.g. "2" for 15 kW).
    if (key === "size" && /^\d+$/.test(value)) {
      const selectedCode = baseModelCode(modelCode(variant.name));
      if (!selectedCode || selectedCode !== value) continue;
    }
    return value;
  }
  return null;
}

export function specificationsForVariant(
  specifications: VariantSpecSource[],
  variants: VariantSource[],
  selected: VariantSource | undefined,
): DisplaySpecification[] {
  if (!selected) return [];
  const selectedIndex = variants.findIndex((variant) => variant.id === selected.id);
  const modelSpec = specifications.find((spec) => isModelRow(spec) && splitValues(spec.value).length > 1);
  const modelChoices = modelSpec ? splitValues(modelSpec.value) : [];
  const modelIndex = modelChoices.length ? optionsFor(selected, modelChoices) : -1;

  return specifications.flatMap((spec) => {
    const choices = splitValues(spec.value);
    if (choices.length === 0) return [];
    const modelRow = isModelRow(spec);
    const label = modelRow && normalize(spec.name) === "specifications" ? "Boiler model" : decodeText(spec.name);
    const unit = modelRow || !spec.unit ? null : decodeText(spec.unit);

    if (choices.length === 1 || sameValues(choices)) {
      return [{ id: spec.id, name: label, value: choices[0], unit }];
    }

    let value: string | undefined;
    if (modelRow) {
      const index = optionsFor(selected, choices);
      value = index >= 0 ? choices[index] : undefined;
    } else {
      value = selectedAttribute(spec, selected) ?? undefined;
      if (!value) {
        let index = -1;
        // The source specification order follows its model row, which may differ
        // from a variant's sortOrder after import. Prefer the model key whenever
        // both rows have the same number of choices.
        if (modelIndex >= 0 && choices.length === modelChoices.length) index = modelIndex;
        else if (choices.length === variants.length) index = selectedIndex;
        else if (choices.length === 2 && modelIndex >= 0 && modelChoices.length > 2) {
          const selectedCode = baseModelCode(modelCode(selected.name));
          const codeIndex = modelChoices.findIndex((choice) => baseModelCode(modelCode(choice)) === selectedCode);
          if (codeIndex >= 0) index = codeIndex === 0 ? 0 : 1;
        }
        if (index >= 0 && index < choices.length) value = choices[index];
      }
    }
    // If the source sequence cannot be tied to this model, omit the row instead of showing a slash list.
    return value ? [{ id: spec.id, name: label, value, unit }] : [];
  });
}
