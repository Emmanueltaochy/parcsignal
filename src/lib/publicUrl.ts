import { env } from "./env";

/** Adresse publique des sites vitrines : parcsignal.com en production, l'application sinon. */
export const publicBase = () => (env.PUBLIC_SITE_URL ?? env.APP_URL).replace(/\/+$/, "");

/** Lien absolu vers une page publique (site d'un garage, fiche VO). */
export const publicUrl = (path: string) => new URL(path, publicBase() + "/").toString();
