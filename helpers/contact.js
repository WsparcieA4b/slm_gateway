// Male modele potrafia zmyslic dane, wiec zwracamy tylko to, co faktycznie jest w mailu.

/** Phone as given by the model, or null if its digits do not occur in the source text. */
export function verifiedPhone(phone, source) {
    const digits = (phone ?? "").replace(/\D/g, "");
    if (digits.length < 7) return null;
    const joined = source.replace(/(?<=\d)[ \t\u00a0().\/-]+(?=\d)/g, "");
    return joined.includes(digits) ? phone.trim() : null;
}

/** Name as given by the model, or null if it is not in the source (Polish inflection allowed: Jana -> Jan). */
export function verifiedName(name, source) {
    const words = (s) => s.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
    const parts = words(name ?? "");
    if (!parts.length || /^(null|brak|none|nieznan\p{L}*)$/iu.test(name.trim())) return null;
    const inSource = words(source);
    return parts.every((p) => inSource.some((w) => w.startsWith(p.slice(0, 3)))) ? name.trim() : null;
}
