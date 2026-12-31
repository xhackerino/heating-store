/** Reduces spelling variants ("boilers", "wooden", "25kW") to one form before comparing. */
function canonicalToken(token: string) {
  if (/^pellets?$/.test(token)) return "pellet";
  if (/^boilers?$/.test(token)) return "boiler";
  if (/^wood(?:en)?$/.test(token)) return "wood";
  return token;
}

export function catalogSearchTokens(value: string) {
  // Split compact spellings such as "pellet25" and "25kw".
  const expanded = value.toLocaleLowerCase("en-US").replace(/([a-z]{3,})(\d)/g, "$1 $2").replace(/(\d)(kw)/g, "$1 $2");
  return expanded.match(/[\p{L}\p{N}]+/gu)?.map(canonicalToken) ?? [];
}

function editDistance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const previous = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = previous;
    }
  }
  return row[b.length];
}

export function matchesCatalogQuery(fullText: string, nameText: string, query: string, allowFuzzy: boolean) {
  const queryTokens = catalogSearchTokens(query);
  if (!queryTokens.length) return true;
  const fullTokens = new Set(catalogSearchTokens(fullText));
  if (queryTokens.every((token) => fullTokens.has(token))) return true;
  if (!allowFuzzy) return false;

  const nameTokens = [...new Set(catalogSearchTokens(nameText).filter((token) => token.length >= 3))];
  return queryTokens.every((token) => {
    if (fullTokens.has(token)) return true;
    if (token.length < 4 || /^\d+$/.test(token)) return false;
    const threshold = token.length >= 9 ? 2 : 1;
    return nameTokens.some((candidate) => Math.abs(candidate.length - token.length) <= threshold && editDistance(token, candidate) <= threshold);
  });
}
