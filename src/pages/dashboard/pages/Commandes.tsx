import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
  Modal,
  Row,
  Spinner,
  Table,
} from "react-bootstrap";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeading } from "widgets";
import Select from "react-select";
import {
  purchaseOrdersService,
  type PurchaseOrder,
  type PurchaseOrderCreateRequest,
} from "services/purchaseOrders";
import { fournisseursService, type Fournisseur } from "services/fournisseurs";
import {
  purchaseOrderDelivriesService,
  type PurchaseOrderDelivry,
} from "services/purchaseOrderDelivries";
import { produitsService, type Produit } from "services/produits";
import {
  historiqueStockService,
  type HistoriqueStock,
} from "services/historiqueStock";
import { getValidationErrorMessageFr } from "utils/validation";

type DetailForm = {
  produit_id: string;
  quantite_commandee: string;
  lot_size: string;
};

type FormState = {
  fournisseur_id: string;
  date_commande: string;
  date_livraison: string;
  status: string;
  details: DetailForm[];
};

const defaultForm: FormState = {
  fournisseur_id: "",
  date_commande: todayDate(),
  date_livraison: "",
  status: "pending",
  details: [{ produit_id: "", quantite_commandee: "", lot_size: "" }],
};

type ReceptionFormState = {
  produit_id: string;
  date_reception: string;
  expiry_date: string;
  reception_quantite: string;
  unite: string;
  montant: string;
  numero_livraison: string;
  lot: string;
};

const defaultReceptionForm: ReceptionFormState = {
  produit_id: "",
  date_reception: todayDate(),
  expiry_date: "",
  reception_quantite: "",
  unite: "",
  montant: "",
  numero_livraison: "",
  lot: "",
};

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "pending", label: "En attente", color: "secondary" },
  { value: "processing", label: "En cours", color: "primary" },
  { value: "onreceving", label: "En réception", color: "warning" },
  { value: "delivered", label: "Livrée", color: "success" },
  { value: "cancelled", label: "Annulée", color: "danger" },
];

const STATUS_LABELS = STATUS_OPTIONS.reduce<Record<string, string>>(
  (acc, item) => {
    acc[item.value] = item.label;
    return acc;
  },
  {}
);

const STATUS_COLORS = STATUS_OPTIONS.reduce<Record<string, string>>(
  (acc, item) => {
    acc[item.value] = item.color;
    return acc;
  },
  {}
);

const toDateOnly = (value: string | null | undefined) => {
  if (!value) return "";
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
};

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

const notifyPurchaseOrdersChange = () => {
  localStorage.setItem("purchase-orders:lastChange", String(Date.now()));
  window.dispatchEvent(new Event("purchase-orders:updated"));
};

const parseProduitIdFromInput = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^\d+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/(\d+)(?!.*\d)/);
  return match ? match[1] : "";
};

const Commandes = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<PurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [isRefLoading, setIsRefLoading] = useState(false);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [isProduitsLoading, setIsProduitsLoading] = useState(false);
  const [stockByProduitId, setStockByProduitId] = useState<
    Record<number, number>
  >({});

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseOrder | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isReceptionOpen, setIsReceptionOpen] = useState(false);
  const [receptionOrder, setReceptionOrder] = useState<PurchaseOrder | null>(
    null
  );
  const [receptions, setReceptions] = useState<PurchaseOrderDelivry[]>([]);
  const [isReceptionLoading, setIsReceptionLoading] = useState(false);
  const [receptionError, setReceptionError] = useState<string | null>(null);
  const [receptionForm, setReceptionForm] =
    useState<ReceptionFormState>(defaultReceptionForm);
  const [isReceptionSaving, setIsReceptionSaving] = useState(false);
  const [receptionSaveError, setReceptionSaveError] = useState<string | null>(
    null
  );
  const [receptionFieldErrors, setReceptionFieldErrors] = useState<{
    expiry_date?: string;
  }>({});

  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [detailsOrder, setDetailsOrder] = useState<PurchaseOrder | null>(null);
  const [detailsItems, setDetailsItems] = useState<PurchaseOrder["details"]>([]);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const requestedProduitNom = searchParams.get("produit_nom")?.trim() || "";

  const produitOptions = useMemo(
    () =>
      produits.map((p) => {
        const stock = stockByProduitId[p.id];
        const stockLabel =
          typeof stock === "number" ? ` — Stock: ${stock}` : "";
        return {
          value: String(p.id),
          label: `${p.nom_produit} (#${p.id})${stockLabel}`,
        };
      }),
    [produits, stockByProduitId]
  );

  const fournisseurOptions = useMemo(
    () =>
      fournisseurs.map((f) => ({
        value: String(f.id),
        label: f.nom_fournisseur,
      })),
    [fournisseurs]
  );

  const selectMenuPortalTarget =
    typeof document !== "undefined" ? document.body : undefined;
  const selectStyles = {
    menuPortal: (base: Record<string, unknown>) => ({
      ...base,
      zIndex: 9999,
    }),
    menu: (base: Record<string, unknown>) => ({
      ...base,
      zIndex: 9999,
    }),
    menuList: (base: Record<string, unknown>) => ({
      ...base,
      maxHeight: 260,
      overflowY: "auto",
      scrollbarWidth: "thin",
    }),
  };

  const getStatusLabel = (status?: string | null) => {
    if (!status) return "—";
    return STATUS_LABELS[status] ?? status;
  };

  const getStatusVariant = (status?: string | null) => {
    if (!status) return "secondary";
    return STATUS_COLORS[status] ?? "secondary";
  };

  const getProduitLabel = (produitId?: number | string | null) => {
    if (!produitId) return "—";
    const id = Number(produitId);
    const found = produits.find((p) => p.id === id);
    return found ? `${found.nom_produit} (#${found.id})` : `#${id}`;
  };

  const getApiErrorMessage = (err: unknown, fallback: string) => {
    if (axios.isAxiosError(err)) {
      const validationMessage = getValidationErrorMessageFr(err);
      if (validationMessage) return validationMessage;

      const data = err.response?.data;
      const apiMessage =
        typeof data === "object" &&
        data !== null &&
        "message" in data &&
        typeof (data as { message?: unknown }).message === "string"
          ? (data as { message: string }).message
          : null;

      if (err.response?.status === 422) {
        const errors =
          typeof data === "object" &&
          data !== null &&
          "errors" in data &&
          typeof (data as { errors?: unknown }).errors === "object" &&
          (data as { errors?: unknown }).errors !== null
            ? (data as { errors: Record<string, unknown> }).errors
            : null;

        const first =
          errors &&
          Object.values(errors)
            .flatMap((v) => (Array.isArray(v) ? v : []))
            .find((v) => typeof v === "string");

        return first ? `Erreur de validation : ${first}` : "Erreur de validation";
      }

      if (apiMessage) return apiMessage;
      if (err.code === "ECONNABORTED") return "Délai de connexion dépassé";
      if (!err.response) return "Impossible de contacter le serveur";
      return `Erreur serveur (HTTP ${err.response.status})`;
    }

    if (err instanceof Error) return err.message || fallback;
    return fallback;
  };

  const refresh = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const list = await purchaseOrdersService.list();
      const byId = new Map<number, PurchaseOrder>();
      for (const po of list) {
        const existing = byId.get(po.id);
        if (!existing) {
          byId.set(po.id, po);
        } else {
          const mergedDetails = [
            ...(existing.details ?? []),
            ...(po.details ?? []),
          ];
          const uniqueDetails =
            mergedDetails.length > 0
              ? Array.from(
                  new Map(mergedDetails.map((d) => [d.id, d])).values()
                )
              : undefined;
          byId.set(po.id, {
            ...existing,
            ...po,
            details: uniqueDetails,
          });
        }
      }
      setItems(Array.from(byId.values()));
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        const apiMessage =
          typeof data === "object" &&
          data !== null &&
          "message" in data &&
          typeof (data as { message?: unknown }).message === "string"
            ? (data as { message: string }).message
            : null;
        setError(apiMessage || err.message || "Erreur de chargement");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Erreur de chargement");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const refreshRefs = async () => {
    setIsRefLoading(true);
    setIsProduitsLoading(true);
    try {
      const [fs, ps] = await Promise.all([
        fournisseursService.list(),
        produitsService.list(),
      ]);
      setFournisseurs(fs);
      setProduits(ps);

      try {
        const historyList = await historiqueStockService.list();
        const latest = new Map<
          number,
          { ts: number; id: number; stock_apres: number }
        >();

        historyList.forEach((h: HistoriqueStock) => {
          const rawTs = h.created_at ? Date.parse(h.created_at) : 0;
          const ts = Number.isFinite(rawTs) ? rawTs : 0;
          const existing = latest.get(h.produit_id);
          if (
            !existing ||
            ts > existing.ts ||
            (ts === existing.ts && h.id > existing.id)
          ) {
            latest.set(h.produit_id, {
              ts,
              id: h.id,
              stock_apres: h.stock_apres,
            });
          }
        });

        const stockMap: Record<number, number> = {};
        latest.forEach((value, key) => {
          stockMap[key] = value.stock_apres;
        });
        setStockByProduitId(stockMap);
      } catch (err) {
        setStockByProduitId({});
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.message || "Erreur de chargement");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Erreur de chargement");
      }
    } finally {
      setIsRefLoading(false);
      setIsProduitsLoading(false);
    }
  };

  useEffect(() => {
    refreshRefs();
  }, []);

  useEffect(() => {
    if (!requestedProduitNom || produits.length === 0) return;
    const match = produits.find(
      (p) => p.nom_produit.toLowerCase() === requestedProduitNom.toLowerCase()
    );
    if (!match) return;
    setEditing(null);
    setForm({
      ...defaultForm,
      date_commande: todayDate(),
      details: [
        {
          produit_id: String(match.id),
          quantite_commandee: "",
          lot_size: "",
        },
      ],
    });
    setSaveError(null);
    setIsModalOpen(true);
    navigate("/pages/commandes", { replace: true });
  }, [requestedProduitNom, produits, navigate]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((po) => {
      const matchesQuery = !q || po.numero.toLowerCase().includes(q);
      const matchesStatus = !statusFilter || po.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [items, query, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const openCreate = () => {
    localStorage.setItem("app:coverage_recommended_current", JSON.stringify([]));
    window.dispatchEvent(new Event("coverage:recommended"));
    setEditing(null);
    setForm({ ...defaultForm, date_commande: todayDate() });
    setSaveError(null);
    setIsModalOpen(true);
  };

  const openEdit = (po: PurchaseOrder) => {
    if (po.status !== "pending") {
      setError("Seules les commandes en attente peuvent être modifiées.");
      return;
    }
    setEditing(po);
    const details =
      po.details && po.details.length > 0
        ? po.details.map((d) => ({
            produit_id: String(d.produit_id ?? ""),
            quantite_commandee: String(d.quantite_commandee ?? ""),
            lot_size: String(d.lot_size ?? ""),
          }))
        : [{ produit_id: "", quantite_commandee: "", lot_size: "" }];
    setForm({
      fournisseur_id: String(po.fournisseur_id ?? ""),
      date_commande: toDateOnly(po.date_commande),
      date_livraison: toDateOnly(po.date_livraison),
      status: po.status ?? "",
      details,
    });
    setSaveError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
  };

  const addDetailRow = () => {
    setForm((s) => ({
      ...s,
      details: [...s.details, { produit_id: "", quantite_commandee: "", lot_size: "" }],
    }));
  };

  const removeDetailRow = (idx: number) => {
    setForm((s) => ({
      ...s,
      details: s.details.length <= 1 ? s.details : s.details.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      if (editing && editing.status !== "pending") {
        setSaveError("Seules les commandes en attente peuvent être modifiées.");
        return;
      }
      const fournisseurId = Number(form.fournisseur_id);
      if (!Number.isFinite(fournisseurId) || fournisseurId <= 0) {
        setSaveError("Le fournisseur est obligatoire");
        return;
      }
      if (!form.date_commande) {
        setSaveError("La date de commande est obligatoire");
        return;
      }
      if (!form.date_livraison) {
        setSaveError("La date de livraison est obligatoire");
        return;
      }

      const details: PurchaseOrderCreateRequest["details"] = [];
      for (let i = 0; i < form.details.length; i++) {
        const row = form.details[i];
        const hasAny =
          row.produit_id.trim() ||
          row.quantite_commandee.trim() ||
          row.lot_size.trim();
        if (!hasAny) continue;

        const produitId = Number(parseProduitIdFromInput(row.produit_id));
        const quantiteCommandee = Number(row.quantite_commandee);
        const lotSizeRaw = row.lot_size.trim();
        const lotSize = lotSizeRaw ? Number(lotSizeRaw) : null;

        if (!Number.isFinite(produitId) || produitId <= 0) {
          setSaveError(`Ligne ${i + 1} : produit invalide`);
          return;
        }
        if (!Number.isFinite(quantiteCommandee) || quantiteCommandee <= 0) {
          setSaveError(`Ligne ${i + 1} : quantité commandée invalide`);
          return;
        }
        if (lotSizeRaw && (!Number.isFinite(lotSize) || lotSize <= 0)) {
          setSaveError(`Ligne ${i + 1} : taille de lot invalide`);
          return;
        }

        details.push({
          produit_id: produitId,
          quantite_commandee: quantiteCommandee,
          lot_size: lotSize,
        });
      }

      if (details.length === 0) {
        setSaveError("Au moins une ligne détail valide est obligatoire");
        return;
      }

      const payload: PurchaseOrderCreateRequest = {
        fournisseur_id: fournisseurId,
        date_commande: form.date_commande,
        date_livraison: form.date_livraison,
        status: editing ? (form.status ? form.status : null) : "pending",
        details,
      };

      if (editing) {
        await purchaseOrdersService.update(editing.id, payload);
      } else {
        await purchaseOrdersService.create(payload);
      }

      setIsModalOpen(false);
      await refresh();
      notifyPurchaseOrdersChange();
    } catch (err) {
      setSaveError(getApiErrorMessage(err, "Erreur lors de l'enregistrement"));
    } finally {
      setIsSaving(false);
    }
  };

  const updateOrderStatus = async (
    po: PurchaseOrder,
    nextStatus: string
  ) => {
    const full = await purchaseOrdersService.get(po.id);
    const details =
      full.details && full.details.length > 0
        ? full.details
        : await purchaseOrdersService.listDetails(po.id);

    if (!details || details.length === 0) {
      throw new Error("Détails manquants");
    }

      await purchaseOrdersService.update(po.id, {
        fournisseur_id: full.fournisseur_id,
        date_commande: toDateOnly(full.date_commande),
        date_livraison: toDateOnly(full.date_livraison),
        date_creation: toDateOnly(full.date_creation) || null,
        status: nextStatus,
        total_order_amount: full.total_order_amount ?? null,
        details: details.map((d) => ({
          produit_id: d.produit_id,
          quantite_commandee: d.quantite_commandee,
        lot_size: d.lot_size,
      })),
    });
  };

  const handleStatusUpdate = async (po: PurchaseOrder, nextStatus: string) => {
    try {
      await updateOrderStatus(po, nextStatus);
      await refresh();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Erreur de mise à jour du statut");
      }
    }
  };

  const handleCancel = async (po: PurchaseOrder) => {
    if (po.status !== "pending" && po.status !== "processing") {
      setError("Seules les commandes en attente ou en cours peuvent être annulées.");
      return;
    }
    const ok = window.confirm(`Annuler la commande "${po.numero}" ?`);
    if (!ok) return;
    try {
      await updateOrderStatus(po, "cancelled");
      await refresh();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        const apiMessage =
          typeof data === "object" &&
          data !== null &&
          "message" in data &&
          typeof (data as { message?: unknown }).message === "string"
            ? (data as { message: string }).message
            : null;
        setError(apiMessage || err.message || "Erreur annulation");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Erreur annulation");
      }
    }
  };

  const openDetails = async (po: PurchaseOrder) => {
    setIsDetailsOpen(true);
    setIsDetailsLoading(true);
    setDetailsError(null);
    setDetailsOrder(null);
    setDetailsItems([]);
    try {
      const full = await purchaseOrdersService.get(po.id);
      const details =
        full.details && full.details.length > 0
          ? full.details
          : await purchaseOrdersService.listDetails(po.id);
      setDetailsOrder(full);
      setDetailsItems(details ?? []);
    } catch (err) {
      setDetailsError(getApiErrorMessage(err, "Erreur de chargement"));
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setIsDetailsOpen(false);
  };

  const receivedByProduit = useMemo(() => {
    const map = new Map<number, number>();
    receptions.forEach((r) => {
      const current = map.get(r.produit_id) ?? 0;
      map.set(r.produit_id, current + (r.reception_quantite || 0));
    });
    return map;
  }, [receptions]);

  const allRemainingZero = useMemo(() => {
    if (!receptionOrder?.details || receptionOrder.details.length === 0) return false;
    return receptionOrder.details.every((d) => {
      const received = receivedByProduit.get(d.produit_id) ?? 0;
      return d.quantite_commandee - received <= 0;
    });
  }, [receptionOrder, receivedByProduit]);

  const getRemainingForProduit = (produitId: number) => {
    const ordered =
      receptionOrder?.details?.find((d) => d.produit_id === produitId)
        ?.quantite_commandee ?? 0;
    const received = receivedByProduit.get(produitId) ?? 0;
    return Math.max(0, ordered - received);
  };

  const openReception = async (po: PurchaseOrder) => {
    setReceptionOrder(null);
    setReceptions([]);
    setReceptionError(null);
    setReceptionSaveError(null);
    setReceptionFieldErrors({});
    setReceptionForm({ ...defaultReceptionForm, date_reception: todayDate() });
    setIsReceptionOpen(true);
    setIsReceptionLoading(true);

    try {
      const full = await purchaseOrdersService.get(po.id);
      const details =
        full.details && full.details.length > 0
          ? full.details
          : await purchaseOrdersService.listDetails(po.id);
      const enriched: PurchaseOrder = {
        ...full,
        details: details ?? [],
      };
      setReceptionOrder(enriched);

      const list = await purchaseOrderDelivriesService.list({
        purchase_order_id: po.id,
        per_page: 500,
      });
      setReceptions(list.data);

      if (full.status === "processing" && list.data.length > 0) {
        await handleStatusUpdate(full, "onreceving");
        setReceptionOrder((current) =>
          current ? { ...current, status: "onreceving" } : current
        );
      }
    } catch (err) {
      setReceptionError(getApiErrorMessage(err, "Erreur de chargement"));
    } finally {
      setIsReceptionLoading(false);
    }
  };

  const closeReception = () => {
    if (isReceptionSaving) return;
    setIsReceptionOpen(false);
    setReceptionFieldErrors({});
  };

  const handleReceptionSave = async () => {
    if (!receptionOrder) return;
    setIsReceptionSaving(true);
    setReceptionSaveError(null);
    setReceptionFieldErrors({});
    try {
      const fieldErrors: { expiry_date?: string } = {};
      const produitId = Number(receptionForm.produit_id);
      const receptionQuantite = Number(receptionForm.reception_quantite);

      if (!Number.isFinite(produitId) || produitId <= 0) {
        setReceptionSaveError("Le produit est obligatoire");
        return;
      }
      if (!receptionForm.date_reception) {
        setReceptionSaveError("La date de réception est obligatoire");
        return;
      }
      if (!receptionForm.expiry_date) {
        fieldErrors.expiry_date = "La date d'expiration est obligatoire";
      }
      if (Object.keys(fieldErrors).length > 0) {
        setReceptionFieldErrors(fieldErrors);
        setReceptionSaveError("Veuillez corriger les champs en erreur.");
        return;
      }
      if (!Number.isFinite(receptionQuantite) || receptionQuantite <= 0) {
        setReceptionSaveError("La quantité réceptionnée est obligatoire");
        return;
      }
      if (!receptionForm.lot.trim()) {
        setReceptionSaveError("Le lot est obligatoire");
        return;
      }

      const remaining = getRemainingForProduit(produitId);
      if (remaining <= 0) {
        setReceptionSaveError("Quantité déjà entièrement réceptionnée");
        return;
      }
      if (receptionQuantite > remaining) {
        setReceptionSaveError(
          `La quantité réceptionnée dépasse le restant (${remaining}).`
        );
        return;
      }

      await purchaseOrderDelivriesService.create({
        purchase_order_id: receptionOrder.id,
        produit_id: produitId,
        date_reception: receptionForm.date_reception,
        expiry_date: receptionForm.expiry_date,
        reception_quantite: receptionQuantite,
        unite: receptionForm.unite.trim() || null,
        montant: receptionForm.montant.trim() || null,
        numero_livraison: receptionForm.numero_livraison.trim() || null,
        lot: receptionForm.lot.trim(),
      });

      const list = await purchaseOrderDelivriesService.list({
        purchase_order_id: receptionOrder.id,
        per_page: 500,
      });
      setReceptions(list.data);
      setReceptionForm({ ...defaultReceptionForm, date_reception: todayDate() });

      const receivedTotals = new Map<number, number>();
      list.data.forEach((r) => {
        receivedTotals.set(
          r.produit_id,
          (receivedTotals.get(r.produit_id) ?? 0) + (r.reception_quantite || 0)
        );
      });
      const allRemainingZero =
        (receptionOrder.details ?? []).length > 0 &&
        (receptionOrder.details ?? []).every((d) => {
          const received = receivedTotals.get(d.produit_id) ?? 0;
          return d.quantite_commandee - received <= 0;
        });

      if (allRemainingZero) {
        await handleStatusUpdate(receptionOrder, "delivered");
      } else if (receptionOrder.status === "processing") {
        await handleStatusUpdate(receptionOrder, "onreceving");
      }
    } catch (err) {
      setReceptionSaveError(getApiErrorMessage(err, "Erreur lors de l'enregistrement"));
    } finally {
      setIsReceptionSaving(false);
    }
  };

  const handleReturnToPending = async (po: PurchaseOrder) => {
    if (po.status !== "processing") return;
    try {
      const list = await purchaseOrderDelivriesService.list({
        purchase_order_id: po.id,
        per_page: 1,
      });
      if (list.data.length > 0) {
        setError(
          "Impossible de revenir en attente : des réceptions existent déjà."
        );
        return;
      }
      await handleStatusUpdate(po, "pending");
    } catch (err) {
      setError(getApiErrorMessage(err, "Erreur de mise à jour du statut"));
    }
  };

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Commandes" />

        <Card className="mb-4">
          <Card.Body>
            <Row className="g-2 align-items-center">
              <Col md={5}>
                <Form.Control
                  placeholder="Rechercher par numéro..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </Col>
              <Col md={3}>
                <Form.Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tous les statuts</option>
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md="auto" className="ms-md-auto">
                <div className="d-flex gap-2">
                  <Button
                    variant="outline-secondary"
                    onClick={() => navigate("/pages/detail-commandes")}
                  >
                    Voir détails
                  </Button>
                  <Button onClick={openCreate}>Ajouter</Button>
                </div>
              </Col>
            </Row>
          </Card.Body>
        </Card>

        {error && (
          <Alert variant="danger" className="mb-3">
            {error}
          </Alert>
        )}

        <Card>
          <Card.Body>
            {isLoading ? (
              <div className="d-flex align-items-center gap-2">
                <Spinner animation="border" size="sm" />
                <span>Chargement...</span>
              </div>
            ) : (
              <>
                <Table responsive hover className="mb-3">
                  <thead>
                    <tr>
                      <th style={{ width: 80 }}>ID</th>
                      <th>Numéro</th>
                      <th>Statut</th>
                      <th>Fournisseur</th>
                      <th>Date commande</th>
                      <th>Date livraison</th>
                      <th style={{ width: 180 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-muted">
                          Aucune commande
                        </td>
                      </tr>
                    ) : (
                      paged.map((po) => (
                        <tr key={po.id}>
                          <td>{po.id}</td>
                          <td>{po.numero}</td>
                          <td>
                            <Badge bg={getStatusVariant(po.status)}>
                              {getStatusLabel(po.status)}
                            </Badge>
                          </td>
                          <td className="text-muted">
                            {po.fournisseur?.nom_fournisseur || po.fournisseur_id}
                          </td>
                          <td className="text-muted">
                            {toDateOnly(po.date_commande)}
                          </td>
                          <td className="text-muted">
                            {toDateOnly(po.date_livraison)}
                          </td>
                          <td>
                            <div className="d-flex gap-2">
                              {po.status === "pending" && (
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() =>
                                    handleStatusUpdate(po, "processing")
                                  }
                                >
                                  Survalider
                                </Button>
                              )}
                              {(po.status === "processing" ||
                                po.status === "onreceving") && (
                                <Button
                                  size="sm"
                                  variant="outline-warning"
                                  onClick={() => openReception(po)}
                                >
                                  Réception
                                </Button>
                              )}
                              {po.status === "pending" && (
                                <Button
                                  size="sm"
                                  variant="outline-primary"
                                  onClick={() => openEdit(po)}
                                  title="Modifier"
                                  aria-label="Modifier"
                                >
                                  <i className="fe fe-edit-2" />
                                </Button>
                              )}
                              {po.status === "processing" && (
                                <Button
                                  size="sm"
                                  variant="outline-secondary"
                                  onClick={() => handleReturnToPending(po)}
                                  title="Revenir en attente"
                                  aria-label="Revenir en attente"
                                >
                                  <i className="fe fe-rotate-ccw" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => openDetails(po)}
                                title="Voir détails"
                                aria-label="Voir détails"
                              >
                                <i className="fe fe-eye" />
                              </Button>
                              {(po.status === "pending" ||
                                po.status === "processing") && (
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  onClick={() => handleCancel(po)}
                                  title="Annuler"
                                  aria-label="Annuler"
                                >
                                  <i className="fe fe-x" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>

                <div className="d-flex justify-content-between align-items-center">
                  <div className="text-muted">
                    {filtered.length} commande(s) — Page {currentPage} / {totalPages}
                  </div>
                  <div className="d-flex gap-2">
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Précédent
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Suivant
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card.Body>
        </Card>
      </Col>

      <Modal show={isModalOpen} onHide={closeModal} centered size="lg">
        <Modal.Header closeButton={!isSaving}>
          <Modal.Title>
            {editing ? "Modifier commande" : "Ajouter commande"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}

          <Row className="g-3">
            <Col md={4}>
              <Form.Group controlId="fournisseur_id">
                <Form.Label>Fournisseur</Form.Label>
                <Select
                  classNamePrefix="react-select"
                  isSearchable
                  isClearable
                  isDisabled={isSaving || isRefLoading}
                  placeholder="Rechercher un fournisseur..."
                  options={fournisseurOptions}
                  menuPortalTarget={selectMenuPortalTarget}
                  menuPosition="fixed"
                  menuPlacement="auto"
                  menuShouldScrollIntoView={false}
                  maxMenuHeight={260}
                  styles={selectStyles}
                  value={
                    form.fournisseur_id
                      ? fournisseurOptions.find(
                          (opt) => opt.value === form.fournisseur_id
                        ) ?? null
                      : null
                  }
                  onChange={(option) =>
                    setForm((s) => ({
                      ...s,
                      fournisseur_id: option?.value ?? "",
                    }))
                  }
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group controlId="date_commande">
                <Form.Label>Date commande</Form.Label>
                <Form.Control
                  type="date"
                  value={form.date_commande}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, date_commande: e.target.value }))
                  }
                  disabled={isSaving}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group controlId="date_livraison">
                <Form.Label>Date livraison</Form.Label>
                <Form.Control
                  type="date"
                  value={form.date_livraison}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, date_livraison: e.target.value }))
                  }
                  disabled={isSaving}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group controlId="status">
                <Form.Label>Statut</Form.Label>
                <Form.Select
                  value={form.status}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, status: e.target.value }))
                  }
                  disabled={isSaving || !editing}
                >
                  {!editing ? (
                    <option value="pending">En attente</option>
                  ) : (
                    <>
                      <option value="">-- Choisir statut --</option>
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </>
                  )}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <hr className="my-4" />

          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="fw-semibold">Détails</div>
            <Button
              size="sm"
              variant="outline-primary"
              onClick={addDetailRow}
              disabled={isSaving}
            >
              Ajouter ligne
            </Button>
          </div>

          <Table responsive size="sm" className="mb-0">
              <thead>
                <tr>
                  <th style={{ width: 220 }}>Produit</th>
                  <th style={{ width: 180 }}>Quantité commandée</th>
                  <th style={{ width: 140 }}>Taille de lot</th>
                  <th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {form.details.map((d, idx) => (
                  <tr key={idx}>
                    <td>
                      <Select
                        classNamePrefix="react-select"
                        isSearchable
                        isClearable
                        isDisabled={isSaving || isProduitsLoading}
                        placeholder="Rechercher un produit..."
                        options={produitOptions}
                        menuPortalTarget={selectMenuPortalTarget}
                        menuPosition="fixed"
                        menuPlacement="auto"
                        menuShouldScrollIntoView={false}
                        maxMenuHeight={260}
                        styles={selectStyles}
                        value={
                          d.produit_id
                            ? produitOptions.find(
                                (opt) => opt.value === d.produit_id
                              ) ?? null
                            : null
                        }
                        onChange={(option) =>
                          setForm((s) => ({
                            ...s,
                            details: s.details.map((x, i) =>
                              i === idx
                                ? { ...x, produit_id: option?.value ?? "" }
                                : x
                            ),
                          }))
                        }
                      />
                    </td>
                    <td>
                      <Form.Control
                        type="number"
                        value={d.quantite_commandee}
                        onChange={(e) =>
                          setForm((s) => ({
                            ...s,
                            details: s.details.map((x, i) =>
                              i === idx
                                ? { ...x, quantite_commandee: e.target.value }
                                : x
                            ),
                          }))
                        }
                        disabled={isSaving}
                      />
                    </td>
                    <td>
                      <Form.Control
                        type="number"
                        value={d.lot_size}
                        onChange={(e) =>
                          setForm((s) => ({
                            ...s,
                            details: s.details.map((x, i) =>
                              i === idx ? { ...x, lot_size: e.target.value } : x
                            ),
                          }))
                        }
                        disabled={isSaving}
                      />
                    </td>
                    <td className="text-end">
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => removeDetailRow(idx)}
                        disabled={isSaving || form.details.length <= 1}
                      >
                        ×
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>

        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeModal} disabled={isSaving}>
            Annuler
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Enregistrement..." : "Enregistrer"}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={isReceptionOpen} onHide={closeReception} centered size="xl">
        <Modal.Header closeButton={!isReceptionSaving}>
          <Modal.Title>Réception de commande</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {receptionError && <Alert variant="danger">{receptionError}</Alert>}

          {isReceptionLoading ? (
            <div className="d-flex align-items-center gap-2">
              <Spinner animation="border" size="sm" />
              <span>Chargement...</span>
            </div>
          ) : receptionOrder ? (
            <div className="d-flex flex-column gap-4">
              <Card className="border-0 bg-light">
                <Card.Body className="py-3">
                  <Row className="g-2 align-items-center">
                    <Col md={4}>
                      <div className="text-muted">Commande</div>
                      <div className="fw-semibold">{receptionOrder.numero}</div>
                    </Col>
                    <Col md={4}>
                      <div className="text-muted">Fournisseur</div>
                      <div className="fw-semibold">
                        {receptionOrder.fournisseur?.nom_fournisseur ||
                          receptionOrder.fournisseur_id}
                      </div>
                    </Col>
                    <Col md={4}>
                      <div className="text-muted">Statut</div>
                      <Badge bg={getStatusVariant(receptionOrder.status)}>
                        {getStatusLabel(receptionOrder.status)}
                      </Badge>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>

              <Card className="border-0 bg-white shadow-sm">
                <Card.Body>
                  <div className="fw-semibold mb-3">Nouvelle réception</div>
                  {receptionSaveError && (
                    <Alert variant="danger">{receptionSaveError}</Alert>
                  )}
                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Group controlId="reception_produit_id">
                        <Form.Label>Produit</Form.Label>
                        <Form.Select
                          value={receptionForm.produit_id}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              produit_id: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving || isProduitsLoading}
                        >
                          <option value="">-- Choisir produit --</option>
                          {(receptionOrder.details ?? []).map((d) => {
                            const remaining = getRemainingForProduit(d.produit_id);
                            return (
                              <option
                                key={d.produit_id}
                                value={String(d.produit_id)}
                                disabled={remaining <= 0}
                              >
                                {getProduitLabel(d.produit_id)} — restant {remaining}
                              </option>
                            );
                          })}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_date">
                        <Form.Label>Date réception</Form.Label>
                        <Form.Control
                          type="date"
                          value={receptionForm.date_reception}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              date_reception: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          min={todayDate()}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_quantite">
                        <Form.Label>Quantité reçue</Form.Label>
                        <Form.Control
                          type="number"
                          value={receptionForm.reception_quantite}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              reception_quantite: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          min={1}
                          max={
                            receptionForm.produit_id
                              ? getRemainingForProduit(
                                  Number(receptionForm.produit_id)
                                )
                              : undefined
                          }
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_unite">
                        <Form.Label>Unité</Form.Label>
                        <Form.Control
                          value={receptionForm.unite}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              unite: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          placeholder="Ex: KG"
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_montant">
                        <Form.Label>Montant</Form.Label>
                        <Form.Control
                          value={receptionForm.montant}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              montant: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          placeholder="Ex: 12.50"
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_numero_livraison">
                        <Form.Label>N° livraison</Form.Label>
                        <Form.Control
                          value={receptionForm.numero_livraison}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              numero_livraison: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          placeholder="Ex: LIV-2026-0001"
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_lot">
                        <Form.Label>Lot</Form.Label>
                        <Form.Control
                          value={receptionForm.lot}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              lot: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          placeholder="Ex: LOT-001"
                          required
                        />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group controlId="reception_date_expiration">
                        <Form.Label>Date expiration</Form.Label>
                        <Form.Control
                          type="date"
                          value={receptionForm.expiry_date}
                          onChange={(e) =>
                            setReceptionForm((s) => ({
                              ...s,
                              expiry_date: e.target.value,
                            }))
                          }
                          disabled={isReceptionSaving}
                          min={todayDate()}
                          required
                          isInvalid={Boolean(receptionFieldErrors.expiry_date)}
                        />
                        <Form.Control.Feedback type="invalid">
                          {receptionFieldErrors.expiry_date}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>

              <div>
                <div className="fw-semibold mb-2">Produits commandés</div>
                <Table responsive size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Quantité commandée</th>
                      <th>Réceptionnée</th>
                      <th>Restant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(receptionOrder.details ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-muted">
                          Aucun détail de commande
                        </td>
                      </tr>
                    ) : (
                      (receptionOrder.details ?? []).map((d) => {
                        const received = receivedByProduit.get(d.produit_id) ?? 0;
                        const remaining = Math.max(
                          0,
                          d.quantite_commandee - received
                        );
                        return (
                          <tr key={d.id}>
                            <td>{getProduitLabel(d.produit_id)}</td>
                            <td>{d.quantite_commandee}</td>
                            <td>{received}</td>
                            <td>
                              <span className={remaining === 0 ? "text-success" : ""}>
                                {remaining}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </Table>
              </div>

              <Card className="border-0 bg-light">
                <Card.Body>
                  <div className="fw-semibold mb-2">Réceptions</div>
                  <Table responsive size="sm" className="mb-0">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Produit</th>
                        <th>Quantité</th>
                        <th>Unité</th>
                        <th>Montant</th>
                        <th>Livraison</th>
                        <th>Lot</th>
                        <th>Expiration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receptions.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-muted">
                            Aucune réception enregistrée
                          </td>
                        </tr>
                      ) : (
                        receptions.map((r) => (
                          <tr key={r.id}>
                            <td className="text-muted">
                              {toDateOnly(r.date_reception)}
                            </td>
                            <td>{getProduitLabel(r.produit_id)}</td>
                            <td>{r.reception_quantite}</td>
                            <td className="text-muted">{r.unite ?? ""}</td>
                            <td className="text-muted">{r.montant ?? ""}</td>
                            <td className="text-muted">{r.numero_livraison ?? ""}</td>
                            <td className="text-muted">{r.lot ?? ""}</td>
                            <td className="text-muted">
                              {toDateOnly(r.expiry_date)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>

              
            </div>
          ) : (
            <div className="text-muted">Aucune commande sélectionnée.</div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeReception} disabled={isReceptionSaving}>
            Fermer
          </Button>
          <Button
            onClick={handleReceptionSave}
            disabled={isReceptionSaving || isReceptionLoading || allRemainingZero}
          >
            {isReceptionSaving ? "Enregistrement..." : "Ajouter réception"}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={isDetailsOpen} onHide={closeDetails} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Détails de commande</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailsError && <Alert variant="danger">{detailsError}</Alert>}

          {isDetailsLoading ? (
            <div className="d-flex align-items-center gap-2">
              <Spinner animation="border" size="sm" />
              <span>Chargement...</span>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {detailsOrder && (
                <div className="d-flex flex-wrap gap-3">
                  <div>
                    <div className="text-muted">Commande</div>
                    <div className="fw-semibold">{detailsOrder.numero}</div>
                  </div>
                  <div>
                    <div className="text-muted">Fournisseur</div>
                    <div className="fw-semibold">
                      {detailsOrder.fournisseur?.nom_fournisseur ||
                        detailsOrder.fournisseur_id}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted">Statut</div>
                    <Badge bg={getStatusVariant(detailsOrder.status)}>
                      {getStatusLabel(detailsOrder.status)}
                    </Badge>
                  </div>
                </div>
              )}

              <Table responsive size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Quantité commandée</th>
                    <th>Taille de lot</th>
                  </tr>
                </thead>
                <tbody>
                  {detailsItems && detailsItems.length > 0 ? (
                    detailsItems.map((d) => (
                      <tr key={d.id}>
                        <td>{getProduitLabel(d.produit_id)}</td>
                        <td>{d.quantite_commandee}</td>
                        <td>{d.lot_size}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="text-muted">
                        Aucun détail disponible
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeDetails}>
            Fermer
          </Button>
        </Modal.Footer>
      </Modal>
    </Row>
  );
};

export default Commandes;


