export function slugify(value, maxLength = 60) {
  const slug = String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");

  return slug || "poll";
}

export function withSuffix(slug, suffix, maxLength = 60) {
  const suffixPart = suffix.slice(0, 8);
  const room = Math.max(1, maxLength - suffixPart.length - 1);
  return `${slug.slice(0, room)}-${suffixPart}`;
}
