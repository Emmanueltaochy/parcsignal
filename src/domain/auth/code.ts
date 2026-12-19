/**
 * Code de connexion à 6 chiffres, envoyé avec le lien magique.
 * Sur iPhone, le lien s'ouvre dans Safari et pas dans la webapp installée (cookies séparés) :
 * le code se tape directement dans la webapp.
 * Le code sert de jeton Auth.js : il est stocké haché, expire vite et ne sert qu'une fois ;
 * les essais sont limités par adresse (voir la route /api/auth).
 */
export const LOGIN_CODE_MINUTES = 10;

export function generateLoginCode(): string {
  const n = new Uint32Array(1);
  // Tirage sans biais : on rejette la fin de plage qui ne contient pas un million entier.
  const limit = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  do crypto.getRandomValues(n);
  while (n[0]! >= limit);
  return String(n[0]! % 1_000_000).padStart(6, "0");
}

/** « 123 456 », « 123-456 » → « 123456 » ; autre chose que 6 chiffres → null. */
export function cleanLoginCode(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}
