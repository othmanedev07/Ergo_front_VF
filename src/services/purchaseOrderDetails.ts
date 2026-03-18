import api from "services/api";
import type { PurchaseOrder } from "services/purchaseOrders";
import type { Produit } from "services/produits";

export interface PurchaseOrderDetail {
  id: number;
  purchase_order_id: number;
  produit_id: number;
  quantite_commandee: number;
  lot_size: number;
  purchase_order?: PurchaseOrder;
  produit?: Produit;
  created_at: string | null;
  updated_at: string | null;
}

export interface PurchaseOrderDetailCreateRequest {
  purchase_order_id: number;
  produit_id: number;
  quantite_commandee: number;
  lot_size?: number | null;
}

export type PurchaseOrderDetailUpdateRequest = PurchaseOrderDetailCreateRequest;

export type PurchaseOrderDetailPatchRequest =
  Partial<PurchaseOrderDetailCreateRequest>;

type PurchaseOrderDetailResponse = { data: PurchaseOrderDetail };
type PurchaseOrderDetailListResponse = {
  data: PurchaseOrderDetail[];
  meta?: Record<string, unknown>;
};

const BASE = "/api/purchase-order-details";

export const purchaseOrderDetailsService = {
  list: async (params?: {
    page?: number;
    per_page?: number;
    purchase_order_id?: number;
    produit_id?: number;
  }): Promise<{ data: PurchaseOrderDetail[]; meta?: Record<string, unknown> }> => {
    const response = await api.get<PurchaseOrderDetailListResponse>(BASE, {
      params,
    });
    return { data: response.data.data, meta: response.data.meta };
  },
  get: async (id: number): Promise<PurchaseOrderDetail> => {
    const response = await api.get<PurchaseOrderDetailResponse>(`${BASE}/${id}`);
    return response.data.data;
  },
  create: async (
    payload: PurchaseOrderDetailCreateRequest
  ): Promise<PurchaseOrderDetail> => {
    const response = await api.post<PurchaseOrderDetailResponse>(BASE, payload);
    return response.data.data;
  },
  update: async (
    id: number,
    payload: PurchaseOrderDetailUpdateRequest
  ): Promise<PurchaseOrderDetail> => {
    const response = await api.put<PurchaseOrderDetailResponse>(
      `${BASE}/${id}`,
      payload
    );
    return response.data.data;
  },
  patch: async (
    id: number,
    payload: PurchaseOrderDetailPatchRequest
  ): Promise<PurchaseOrderDetail> => {
    const response = await api.patch<PurchaseOrderDetailResponse>(
      `${BASE}/${id}`,
      payload
    );
    return response.data.data;
  },
  // NOTE: backend has DELETE, but project rule is "no real delete".
};
