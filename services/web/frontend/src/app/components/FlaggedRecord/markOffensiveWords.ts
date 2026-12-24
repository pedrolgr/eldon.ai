const OFFENSIVE_WORDS = new Set([
  "arrombado",
  "buceta",
  "caralho",
  "cu",
  "desgraca",
  "foda",
  "foder",
  "idiota",
  "merda",
  "otario",
  "pau",
  "piranha",
  "porra",
  "puta",
  "vagabunda",
  "viado",
  "asshole",
  "bastard",
  "bitch",
  "bullshit",
  "cunt",
  "dick",
  "dickhead",
  "faggot",
  "fuck",
  "fucker",
  "fucking",
  "idiot",
  "moron",
  "motherfucker",
  "nigger",
  "pussy",
  "retard",
  "shit",
  "slut",
  "whore",
]);

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Splits a transcript so offensive words can be highlighted. Compares whole
 * words: a substring match would mark "escuta" and "Paulo".
 */
export function markOffensiveWords(text: string) {
  return text
    .normalize("NFC")
    .split(/(\p{L}+)/u)
    .filter(Boolean)
    .map((part) => ({ text: part, offensive: OFFENSIVE_WORDS.has(normalizeText(part)) }));
}
