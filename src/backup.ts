// PostgreSQL jsonb adds whitespace after separators. Count only outside strings.
export function backupBytes(value: unknown) {
  const json = JSON.stringify(value);
  let bytes = new TextEncoder().encode(json).length;
  let quoted = false;
  for (let i = 0; i < json.length; i++) {
    const char = json[i];
    if (quoted && char === "\\") i++;
    else if (char === '"') quoted = !quoted;
    else if (!quoted && (char === ":" || char === ",")) bytes++;
  }
  return bytes;
}
export const backupLimit = 5_000_000;
