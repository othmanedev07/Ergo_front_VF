import api from "services/api";
import axios from "axios";
import type { Mois } from "services/ventes";
import type { Produit } from "services/produits";

export type HistoriqueStockType = "entry" | "exit";

export interface HistoriqueStock {
  id: number;
  produit_id: number;
  annee: number | null;
  mois: Mois | null;
  type: HistoriqueStockType;
  quantite: number;
  stock_avant: number;
  stock_apres: number;
  produit?: Produit;
  created_at?: string | null;
  updated_at?: string | null;
}

type HistoriqueStockListResponse = { data: HistoriqueStock[] };

export const historiqueStockService = {
  list: async (params?: {
    produit_id?: number;
    annee?: number;
    mois?: Mois;
    type?: HistoriqueStockType;
  }): Promise<HistoriqueStock[]> => {
    const endpoints = [
      "/api/historique-stock",
      "/api/historique_stock",
      "/api/historique-stocks",
    ] as const;

    let lastErr: unknown = null;
    for (const url of endpoints) {
      try {
        const response = await api.get<HistoriqueStockListResponse>(url, {
          params,
        });
        return response.data.data;
      } catch (err) {
        lastErr = err;

        // If route doesn't exist, try next variant.
        if (axios.isAxiosError(err) && err.response?.status === 404) continue;

        // If backend DB doesn't have `annee` column but it is sent as a filter, retry without it.
        const details =
          axios.isAxiosError(err) && err.response?.data
            ? JSON.stringify(err.response.data)
            : "";
        const message = `${(err as Error | undefined)?.message || ""} ${details}`;
        if (
          params?.annee !== undefined &&
          /Unknown column 'annee'|Unknown column.*annee/i.test(message)
        ) {
          const safeParams: Record<string, unknown> = { ...params };
          delete safeParams.annee;
          const response = await api.get<HistoriqueStockListResponse>(url, {
            params: safeParams as {
              produit_id?: number;
              mois?: Mois;
              type?: HistoriqueStockType;
            },
          });
          return response.data.data;
        }

        // If route missing with a different shape, don't break the whole page.
        if (/could not be found/i.test(message)) return [];

        throw err;
      }
    }

    // No endpoint exists: treat as optional feature.
    if (axios.isAxiosError(lastErr) && lastErr.response?.status === 404) return [];
    throw lastErr;
  },
};

