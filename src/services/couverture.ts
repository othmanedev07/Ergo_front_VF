import api from "services/api";
import type { Mois } from "services/ventes";

export type CouvertureRow = Record<string, unknown>;

type CouvertureListResponse =
  | { data: CouvertureRow[] }
  | { resultat: CouvertureRow[] }
  | CouvertureRow[];

export const couvertureService = {
  list: async (params?: {
    mois?: Mois;
    produit_id?: number;
  }): Promise<CouvertureRow[]> => {
    const endpoints = ["/api/dashboard/couvertures", "/api/couvertures"] as const;
    let lastErr: unknown = null;

    for (const url of endpoints) {
      try {
        const response = await api.get<CouvertureListResponse>(url, { params });

        if (Array.isArray(response.data)) {
          return response.data;
        }

        if (response.data && typeof response.data === "object") {
          if (
            "data" in response.data &&
            Array.isArray((response.data as { data?: unknown }).data)
          ) {
            return (response.data as { data: CouvertureRow[] }).data;
          }
          if (
            "resultat" in response.data &&
            Array.isArray((response.data as { resultat?: unknown }).resultat)
          ) {
            return (response.data as { resultat: CouvertureRow[] }).resultat;
          }
        }

        return [];
      } catch (err) {
        lastErr = err;
      }
    }

    throw lastErr;
  },
};
