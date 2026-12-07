import "server-only";
import type { BoostInput } from "@/domain/ads/boost";

/**
 * Adaptateur publicité locale. Version réelle (API Marketing : campagne, ensemble de publicités
 * avec rayon autour du garage, publicité à partir de la publication existante) à brancher quand
 * le compte publicitaire de chaque garage et l'autorisation `ads_management` seront obtenus.
 * D'ici là, seule la version simulée existe : aucune dépense n'est engagée.
 */
export interface AdsAdapter {
  readonly live: boolean;
  boostPost(input: { garageId: string; postId: string; boost: BoostInput }): Promise<{ externalId: string }>;
}

export class FakeAds implements AdsAdapter {
  readonly live = false;
  async boostPost({ postId }: { postId: string }) {
    return { externalId: `demo_boost_${postId}_${Date.now().toString(36)}` };
  }
}

/** null tant que la version réelle n'existe pas : l'écran affiche alors « bientôt disponible ». */
export function adsAdapter(metaLive: boolean): AdsAdapter | null {
  return metaLive ? null : new FakeAds();
}
