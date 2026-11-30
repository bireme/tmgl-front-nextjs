const languageAliases: Record<string, string> = {
  eng: "en", por: "pt", spa: "es", fra: "fr", fre: "fr",
  ara: "ar", zho: "zh", chi: "zh", rus: "ru",
  deu: "de", ger: "de", ita: "it",
};

export function normalizeLanguage(value: string): string {
  const code = value.trim().toLowerCase().replace(/_/g, "-");
  return languageAliases[code] || code;
}

export function documentLanguages(value: string | string[] | undefined): string[] {
  return [...new Set((Array.isArray(value) ? value : [value || ""])
    .map(normalizeLanguage).filter(Boolean))];
}

export function languageLabel(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}
