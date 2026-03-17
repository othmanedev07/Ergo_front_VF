import api from "services/api";

export type Mois =
  | "janvier"
  | "février"
  | "mars"
  | "avril"
  | "mai"
  | "juin"
  | "juillet"
  | "août"
  | "septembre"
  | "octobre"
  | "novembre"
  | "décembre";

export interface Vente {
  id: number;
  produit_id: number;
  annee: number;
  mois: Mois;
  mvm_theorique: number;
  mvm_reel: number;
  produit?: Record<string, unknown>;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface VenteCreateRequest {
  produit_id: number;
  annee: number;
  mvm_theorique: number;
  mvm_reel: number;
  mois: Mois;
}

export interface VenteUpdateRequest {
  produit_id?: number;
  annee?: number;
  mvm_theorique?: number;
  mvm_reel?: number;
  mois?: Mois;
}

type VenteResponse = { data: Vente };
type VenteListResponse = { data: Vente[] };

export const ventesService = {
  list: async (params?: { produit_id?: number; annee?: number; mois?: Mois }): Promise<Vente[]> => {
    const response = await api.get<VenteListResponse>("/api/ventes", { params });
    return response.data.data;
  },
  get: async (id: number): Promise<Vente> => {
    const response = await api.get<VenteResponse>(`/api/ventes/${id}`);
    return response.data.data;
  },
  create: async (payload: VenteCreateRequest): Promise<Vente> => {
    const response = await api.post<VenteResponse>("/api/ventes", payload);
    return response.data.data;
  },
  update: async (id: number, payload: VenteUpdateRequest): Promise<Vente> => {
    const response = await api.put<VenteResponse>(`/api/ventes/${id}`, payload);
    return response.data.data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/ventes/${id}`);
  },
};
