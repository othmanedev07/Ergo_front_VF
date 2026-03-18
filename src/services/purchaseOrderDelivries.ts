import api from "services/api";
import type { PurchaseOrder } from "services/purchaseOrders";
import type { Produit } from "services/produits";

export interface PurchaseOrderDelivry {
  id: number;
  purchase_order_id: number;
  produit_id: number;
  date_reception: string;
  expiry_date?: string | null;
  reception_quantite: number;
  unite?: string | null;
  montant?: string | null;
  total?: string | null;
  numero_livraison?: string | null;
  lot?: string | null;
  purchase_order?: PurchaseOrder;
  produit?: Produit;
  created_at: string | null;
  updated_at: string | null;
}

export interface PurchaseOrderDelivryCreateRequest {
  purchase_order_id: number;
  produit_id: number;
  date_reception: string;
  expiry_date?: string | null;
  reception_quantite: number;
  unite?: string | null;
  montant?: string | null;
  total?: string | null;
  numero_livraison?: string | null;
  lot?: string | null;
}

export type PurchaseOrderDelivryUpdateRequest = PurchaseOrderDelivryCreateRequest;

export type PurchaseOrderDelivryPatchRequest =
  Partial<PurchaseOrderDelivryCreateRequest>;

type PurchaseOrderDelivryResponse = { data: PurchaseOrderDelivry };
type PurchaseOrderDelivryListResponse = {
  data: PurchaseOrderDelivry[];
  meta?: Record<string, unknown>;
};

const BASE = "/api/purchase-order-delivries";

export const purchaseOrderDelivriesService = {
  list: async (params?: {
    page?: number;
    per_page?: number;
    purchase_order_id?: number;
    produit_id?: number;
    date_from?: string;
    date_to?: string;
  }): Promise<{ data: PurchaseOrderDelivry[]; meta?: Record<string, unknown> }> => {
    const response = await api.get<PurchaseOrderDelivryListResponse>(BASE, {
      params,
    });
    return { data: response.data.data, meta: response.data.meta };
  },
  get: async (id: number): Promise<PurchaseOrderDelivry> => {
    const response = await api.get<PurchaseOrderDelivryResponse>(`${BASE}/${id}`);
    return response.data.data;
  },
  create: async (
    payload: PurchaseOrderDelivryCreateRequest
  ): Promise<PurchaseOrderDelivry> => {
    const response = await api.post<PurchaseOrderDelivryResponse>(BASE, payload);
    return response.data.data;
  },
  update: async (
    id: number,
    payload: PurchaseOrderDelivryUpdateRequest
  ): Promise<PurchaseOrderDelivry> => {
    const response = await api.put<PurchaseOrderDelivryResponse>(
      `${BASE}/${id}`,
      payload
    );
    return response.data.data;
  },
  patch: async (
    id: number,
    payload: PurchaseOrderDelivryPatchRequest
  ): Promise<PurchaseOrderDelivry> => {
    const response = await api.patch<PurchaseOrderDelivryResponse>(
      `${BASE}/${id}`,
      payload
    );
    return response.data.data;
  },
  // NOTE: backend has DELETE, but project rule is "no real delete".
};
