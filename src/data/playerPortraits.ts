import portraitVanDijk from '../assets/images/portrait_vandijk_1797702190345.jpg';
import portraitDeBruyne from '../assets/images/portrait_debruyne_clean_1797702188936.jpg';
import portraitBellingham from '../assets/images/portrait_bellingham_1797702190239.jpg';
import portraitMbappe from '../assets/images/portrait_mbappe_1797702174617.jpg';
import portraitHaaland from '../assets/images/portrait_haaland_clean_1797702188418.jpg';
import portraitSalah from '../assets/images/portrait_salah_1797702175642.jpg';
import portraitCr7 from '../assets/images/portrait_cr7_clean_1797702191230.jpg';
import portraitRonaldinho from '../assets/images/portrait_ronaldinho_clean_1797702189088.jpg';
import portraitPele from '../assets/images/portrait_pele_clean_1797702188341.jpg';
import portraitRCarlos from '../assets/images/portrait_rcarlos_1797702175330.jpg';
import portraitYashin from '../assets/images/portrait_yashin_1797702175917.jpg';

export interface PlayerPortraitEntry {
  src: string;
  zoom?: number; // Crop thin border if needed
}

export const PLAYER_PORTRAITS: Record<string, PlayerPortraitEntry> = {
  p_cb_1: { src: portraitVanDijk, zoom: 1.06 },
  p_cm_1: { src: portraitDeBruyne, zoom: 1.06 },
  p_cm_2: { src: portraitBellingham, zoom: 1.05 },
  p_lw_1: { src: portraitMbappe, zoom: 1.05 },
  p_st_1: { src: portraitHaaland, zoom: 1.06 },
  p_rw_1: { src: portraitSalah, zoom: 1.24 },
  p_st_legend: { src: portraitCr7, zoom: 1.05 },
  p_rw_legend: { src: portraitRonaldinho, zoom: 1.06 },
  p_st_icon: { src: portraitPele, zoom: 1.05 },
  p_lb_legend: { src: portraitRCarlos, zoom: 1.05 },
  p_gk_legend: { src: portraitYashin, zoom: 1.24 },
};

export function getPlayerPortrait(playerId: string): PlayerPortraitEntry | null {
  return PLAYER_PORTRAITS[playerId] ?? null;
}
