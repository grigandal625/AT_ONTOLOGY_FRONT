export function formatCell(value: unknown, maxLength = 80): string {
  if (value === null || value === undefined || value === "") return "—";
  let text: string;
  if (typeof value === "object") {
    text = JSON.stringify(value);
  } else {
    text = String(value);
  }
  if (text.length > maxLength) {
    return `${text.slice(0, maxLength)}…`;
  }
  return text;
}

type NamedItem = { id: string; name?: string | null; label?: string | null };

export function namedOptions<T extends NamedItem>(
  items: T[],
  excludeId?: string,
): { value: string; label: string }[] {
  return items
    .filter((item) => item.id !== excludeId)
    .map((item) => ({ value: item.id, label: item.label || item.name || item.id }));
}

export function nameMap<T extends NamedItem>(items: T[]): Record<string, string> {
  return Object.fromEntries(items.map((item) => [item.id, item.label || item.name || item.id]));
}
