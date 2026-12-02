/*
 * KaosCountries · países para la cuenta de Kaoticode (registro y perfil).
 *
 * Komunly guarda el país (ISO 3166-1 alfa-2, «ES») para las promociones por
 * país. Aquí está la lista del selector, el nombre en español (lo da el
 * navegador con Intl) con su bandera, y cómo adivinarlo: por el prefijo del
 * teléfono (solo prefijos de un país) o por el idioma del navegador.
 */
/** Países del selector (se enseñan ordenados por nombre). */
export const COUNTRY_CODES = [
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "BO", "PY", "UY", "GT", "SV", "HN", "NI", "CR",
  "PA", "CU", "DO", "PR", "GQ", "US", "CA", "BR", "PT", "FR", "IT", "DE", "GB", "IE", "NL", "BE",
  "CH", "AT", "PL", "RO", "GR", "SE", "NO", "DK", "FI", "AD", "MA", "DZ", "TN", "EG", "TR", "RU",
  "UA", "CN", "JP", "KR", "IN", "PH", "AU", "NZ", "ZA", "NG",
];

/** Prefijos de un solo país (el +1 es de muchos y no vale para adivinar). */
const PHONE_PREFIX: Array<[string, string]> = [
  ["593", "EC"], ["591", "BO"], ["595", "PY"], ["598", "UY"], ["502", "GT"], ["503", "SV"], ["504", "HN"],
  ["505", "NI"], ["506", "CR"], ["507", "PA"], ["240", "GQ"], ["351", "PT"], ["353", "IE"], ["376", "AD"],
  ["212", "MA"], ["34", "ES"], ["52", "MX"], ["54", "AR"], ["57", "CO"], ["56", "CL"], ["51", "PE"],
  ["58", "VE"], ["53", "CU"], ["33", "FR"], ["39", "IT"], ["49", "DE"], ["44", "GB"], ["31", "NL"],
  ["32", "BE"], ["41", "CH"], ["43", "AT"], ["48", "PL"], ["40", "RO"], ["30", "GR"], ["55", "BR"],
  ["86", "CN"], ["81", "JP"], ["91", "IN"], ["7", "RU"],
];

export function countryFromPhone(phone: string): string | null {
  const d = phone.replace(/[^\d+]/g, "");
  if (!d.startsWith("+")) return null;
  const hit = PHONE_PREFIX.find(([pre]) => d.slice(1).startsWith(pre));
  return hit ? hit[1] : null;
}

/** El país del idioma del navegador («es-MX» → MX), si está en la lista. */
export function countryFromBrowser(): string | null {
  if (typeof navigator === "undefined") return null;
  for (const lang of navigator.languages ?? [navigator.language]) {
    const region = lang.split("-")[1]?.toUpperCase();
    if (region && COUNTRY_CODES.includes(region)) return region;
  }
  return null;
}

export function countryOptions(): Array<{ code: string; name: string; label: string }> {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["es"], { type: "region" });
  } catch {
    /* navegador viejo: se enseña el código */
  }
  return COUNTRY_CODES.map((code) => {
    const name = names?.of(code) ?? code;
    return { code, name, label: `${countryFlag(code)} ${name}` };
  }).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** «ES» → 🇪🇸 (dos letras indicadoras regionales). */
export function countryFlag(code: string): string {
  const c = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "";
  return String.fromCodePoint(...[...c].map((l) => 0x1f1e6 + l.charCodeAt(0) - 65));
}
