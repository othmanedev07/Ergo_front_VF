import api from "services/api";
import axios from "axios";
import type { Mois } from "services/ventes";

export interface Stock {
  id: number;
  produit_id: number;
  annee?: number | null;
  mois: Mois;
  lot: string | null;
  quantite: number;
  unite: string;
  produit?: Record<string, unknown>;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface StockCreateRequest {
  produit_id: number;
  annee?: number | null;
  mois: Mois;
  lot?: string | null;
  unite: string;
  quantite_initiale?: number | null;
}

export interface StockUpdateRequest {
  produit_id?: number;
  annee?: number | null;
  mois?: Mois;
  lot?: string | null;
  unite?: string;
  quantite_initiale?: number | null;
}

type StockResponse = { data: Stock };
type StockListResponse = { data: Stock[] };

export const stocksService = {
  list: async (params?: {
    produit_id?: number;
    annee?: number;
    mois?: Mois;
    lot?: string;
  }): Promise<Stock[]> => {
    try {
      const response = await api.get<StockListResponse>("/api/stocks", { params });
      return response.data.data;
    } catch (err) {
      // If backend DB doesn't have `annee` column but it is sent as a filter, retry without it.
      const details =
        axios.isAxiosError(err) && err.response?.data
          ? JSON.stringify(err.response.data)
          : "";
      const message = `${(err as Error | undefined)?.message || ""} ${details}`;
      if (params?.annee !== undefined && /Unknown column 'annee'|Unknown column.*annee/i.test(message)) {
        const safeParams: Record<string, unknown> = { ...params };
        delete safeParams.annee;
        const response = await api.get<StockListResponse>("/api/stocks", {
          params: safeParams as { produit_id?: number; mois?: Mois; lot?: string },
        });
        return response.data.data;
      }
      throw err;
    }
  },
  get: async (id: number): Promise<Stock> => {
    const response = await api.get<StockResponse>(`/api/stocks/${id}`);
    return response.data.data;
  },
  create: async (payload: StockCreateRequest): Promise<Stock> => {
    try {
      const response = await api.post<StockResponse>("/api/stocks", payload);
      return response.data.data;
    } catch (err) {
      const details =
        axios.isAxiosError(err) && err.response?.data
          ? JSON.stringify(err.response.data)
          : "";
      const message = `${(err as Error | undefined)?.message || ""} ${details}`;
      if (payload.annee !== undefined && /Unknown column 'annee'|Unknown column.*annee/i.test(message)) {
        const retryPayload: Record<string, unknown> = { ...payload };
        delete retryPayload.annee;
        const response = await api.post<StockResponse>("/api/stocks", retryPayload);
        return response.data.data;
      }
      throw err;
    }
  },
  update: async (id: number, payload: StockUpdateRequest): Promise<Stock> => {
    try {
      const response = await api.put<StockResponse>(`/api/stocks/${id}`, payload);
      return response.data.data;
    } catch (err) {
      const details =
        axios.isAxiosError(err) && err.response?.data
          ? JSON.stringify(err.response.data)
          : "";
      const message = `${(err as Error | undefined)?.message || ""} ${details}`;
      if (payload.annee !== undefined && /Unknown column 'annee'|Unknown column.*annee/i.test(message)) {
        const retryPayload: Record<string, unknown> = { ...payload };
        delete retryPayload.annee;
        const response = await api.put<StockResponse>(`/api/stocks/${id}`, retryPayload);
        return response.data.data;
      }
      throw err;
    }
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/stocks/${id}`);
  },
};
