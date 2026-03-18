import api from "services/api";
import type { Produit } from "services/produits";
import type { Fournisseur } from "services/fournisseurs";

export interface PurchaseOrderDetail {
  id: number;
  purchase_order_id: number;
  produit_id: number;
  quantite_commandee: number;
  lot_size: number;
  produit?: Produit;
  created_at: string | null;
  updated_at: string | null;
}

export interface PurchaseOrder {
  id: number;
  fournisseur_id: number;
  date_commande: string;
  date_livraison: string;
  date_creation: string | null;
  numero: string;
  status: string;
  date_livraison_reel: string | null;
  total_order_amount?: string | null;
  fournisseur?: Fournisseur;
  details?: PurchaseOrderDetail[];
  created_at: string | null;
  updated_at: string | null;
}

export interface PurchaseOrderDetailCreateRequest {
  produit_id: number;
  quantite_commandee: number;
  lot_size?: number | null;
}

export interface PurchaseOrderCreateRequest {
  fournisseur_id: number;
  date_commande: string;
  date_livraison: string;
  date_creation?: string | null;
  status?: string | null;
  date_livraison_reel?: string | null;
  total_order_amount?: string | null;
  details: PurchaseOrderDetailCreateRequest[];
}

export type PurchaseOrderUpdateRequest = Partial<Omit<PurchaseOrderCreateRequest, "details">> & {
  details?: PurchaseOrderDetailCreateRequest[];
};

type PurchaseOrderResponse = { data: PurchaseOrder };
type PurchaseOrderListResponse = { data: PurchaseOrder[] };
type PurchaseOrderDetailResponse = { data: PurchaseOrderDetail };
type PurchaseOrderDetailListResponse = { data: PurchaseOrderDetail[] };

export const purchaseOrdersService = {
  list: async (): Promise<PurchaseOrder[]> => {
    const response = await api.get<PurchaseOrderListResponse>("/api/purchase-orders");
    return response.data.data;
  },
  get: async (id: number): Promise<PurchaseOrder> => {
    const response = await api.get<PurchaseOrderResponse>(`/api/purchase-orders/${id}`);
    return response.data.data;
  },
  create: async (payload: PurchaseOrderCreateRequest): Promise<PurchaseOrder> => {
    const response = await api.post<PurchaseOrderResponse>("/api/purchase-orders", payload);
    return response.data.data;
  },
  update: async (id: number, payload: PurchaseOrderUpdateRequest): Promise<PurchaseOrder> => {
    const response = await api.put<PurchaseOrderResponse>(`/api/purchase-orders/${id}`, payload);
    return response.data.data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/purchase-orders/${id}`);
  },
  listDetails: async (purchaseOrderId: number): Promise<PurchaseOrderDetail[]> => {
    const response = await api.get<PurchaseOrderDetailListResponse>(
      `/api/purchase-orders/${purchaseOrderId}/details`
    );
    return response.data.data;
  },
  addDetail: async (
    purchaseOrderId: number,
    payload: PurchaseOrderDetailCreateRequest
  ): Promise<PurchaseOrderDetail> => {
    const response = await api.post<PurchaseOrderDetailResponse>(
      `/api/purchase-orders/${purchaseOrderId}/details`,
      payload
    );
    return response.data.data;
  },
  updateDetail: async (
    id: number,
    payload: Partial<PurchaseOrderDetailCreateRequest>
  ): Promise<PurchaseOrderDetail> => {
    const response = await api.put<PurchaseOrderDetailResponse>(
      `/api/purchase-order-details/${id}`,
      payload
    );
    return response.data.data;
  },
  removeDetail: async (id: number): Promise<void> => {
    await api.delete(`/api/purchase-order-details/${id}`);
  },
};
