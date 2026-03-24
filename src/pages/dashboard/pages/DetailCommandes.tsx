import { useEffect, useMemo, useState } from "react";
import {
  Alert,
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
import { useSearchParams } from "react-router-dom";
import { PageHeading } from "widgets";
import {
  purchaseOrderDetailsService,
  type PurchaseOrderDetail,
} from "services/purchaseOrderDetails";
import {
  purchaseOrdersService,
  type PurchaseOrder,
} from "services/purchaseOrders";
import { produitsService, type Produit } from "services/produits";
import { getValidationErrorMessageFr } from "utils/validation";
import Select from "react-select";

type FormState = {
  purchase_order_id: string;
  produit_id: string;
  quantite_commandee: string;
  lot_size: string;
};

const defaultForm: FormState = {
  purchase_order_id: "",
  produit_id: "",
  quantite_commandee: "",
  lot_size: "",
};

type FiltersState = {
  purchase_order_id: string;
  produit_id: string;
};

const PER_PAGE = 15;

const DetailCommandes = () => {
  const [searchParams] = useSearchParams();
  const purchaseOrderIdFromUrl = searchParams.get("purchase_order_id") ?? "";
  const produitIdFromUrl = searchParams.get("produit_id") ?? "";

  const [items, setItems] = useState<PurchaseOrderDetail[]>([]);
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [isProduitsLoading, setIsProduitsLoading] = useState(false);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [isPurchaseOrdersLoading, setIsPurchaseOrdersLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [filtersDraft, setFiltersDraft] = useState<FiltersState>(() => ({
    purchase_order_id: purchaseOrderIdFromUrl,
    produit_id: produitIdFromUrl,
  }));
  const [filtersApplied, setFiltersApplied] = useState<FiltersState>(() => ({
    purchase_order_id: purchaseOrderIdFromUrl,
    produit_id: produitIdFromUrl,
  }));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseOrderDetail | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const produitOptions = useMemo(
    () =>
      produits.map((p) => ({
        value: String(p.id),
        label: `${p.nom_produit} (#${p.id})`,
      })),
    [produits]
  );

  const produitFilterOptions = useMemo(
    () =>
      produits.map((p) => ({
        value: String(p.id),
        label: p.nom_produit,
      })),
    [produits]
  );

  const commandeOptions = useMemo(
    () =>
      purchaseOrders.map((po) => ({
        value: String(po.id),
        label: po.numero,
      })),
    [purchaseOrders]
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

  const getProduitLabel = (produitId?: number | string | null) => {
    if (!produitId) return "—";
    const id = Number(produitId);
    const found = produits.find((p) => p.id === id);
    return found ? found.nom_produit : `#${id}`;
  };

  const getCommandeNumero = (commandeId?: number | string | null) => {
    if (!commandeId) return "—";
    const id = Number(commandeId);
    const found = purchaseOrders.find((po) => po.id === id);
    return found?.numero || `#${id}`;
  };

  useEffect(() => {
    const hasUrlFilters = Boolean(purchaseOrderIdFromUrl || produitIdFromUrl);
    if (!hasUrlFilters) return;

    const next = {
      purchase_order_id: purchaseOrderIdFromUrl,
      produit_id: produitIdFromUrl,
    };
    setFiltersDraft(next);
    setFiltersApplied(next);
    setPage(1);
  }, [purchaseOrderIdFromUrl, produitIdFromUrl]);

  useEffect(() => {
    const loadProduits = async () => {
      setIsProduitsLoading(true);
      try {
        const list = await produitsService.list();
        setProduits(list);
      } catch (err) {
        if (axios.isAxiosError(err)) {
          setError(err.message || "Erreur de chargement");
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Erreur de chargement");
        }
      } finally {
        setIsProduitsLoading(false);
      }
    };

    loadProduits();
  }, []);

  useEffect(() => {
    const loadOrders = async () => {
      setIsPurchaseOrdersLoading(true);
      try {
        const list = await purchaseOrdersService.list();
        setPurchaseOrders(list);
      } catch (err) {
        if (axios.isAxiosError(err)) {
          setError(err.message || "Erreur de chargement");
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Erreur de chargement");
        }
      } finally {
        setIsPurchaseOrdersLoading(false);
      }
    };

    loadOrders();
  }, []);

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
      const purchaseOrderIdStr =
        purchaseOrderIdFromUrl || filtersApplied.purchase_order_id;
      const produitIdStr = produitIdFromUrl || filtersApplied.produit_id;

      const purchaseOrderId = Number(purchaseOrderIdStr);
      const produitId = Number(produitIdStr);

      if (purchaseOrderIdFromUrl) {
        if (!Number.isFinite(purchaseOrderId) || purchaseOrderId <= 0) {
          setError("ID de commande invalide");
          return;
        }
      }

      const { data, meta: listMeta } = await purchaseOrderDetailsService.list({
        page,
        per_page: PER_PAGE,
        purchase_order_id:
          Number.isFinite(purchaseOrderId) && purchaseOrderId > 0
            ? purchaseOrderId
            : undefined,
        produit_id:
          Number.isFinite(produitId) && produitId > 0 ? produitId : undefined,
      });

      setItems(data);
      setMeta(listMeta ?? null);
    } catch (err) {
      setError(getApiErrorMessage(err, "Erreur de chargement"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, [page, filtersApplied]);

  const total =
    meta && typeof meta.total === "number" ? (meta.total as number) : null;
  const totalPages =
    total !== null ? Math.max(1, Math.ceil(total / PER_PAGE)) : null;
  const canGoNext =
    totalPages !== null ? page < totalPages : items.length >= PER_PAGE;

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...defaultForm,
      purchase_order_id: purchaseOrderIdFromUrl || defaultForm.purchase_order_id,
      produit_id: produitIdFromUrl || defaultForm.produit_id,
    });
    setSaveError(null);
    setIsModalOpen(true);
  };

  const openEdit = (d: PurchaseOrderDetail) => {
    setEditing(d);
    setForm({
      purchase_order_id: String(d.purchase_order_id ?? ""),
      produit_id: String(d.produit_id ?? ""),
      quantite_commandee: String(d.quantite_commandee ?? ""),
      lot_size: String(d.lot_size ?? ""),
    });
    setSaveError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const purchaseOrderId = Number(form.purchase_order_id);
      const produitId = Number(form.produit_id);
      const quantiteCommandee = Number(form.quantite_commandee);
      const lotSizeRaw = form.lot_size.trim();
      const lotSize = lotSizeRaw ? Number(lotSizeRaw) : null;

      if (!Number.isFinite(purchaseOrderId) || purchaseOrderId <= 0) {
        setSaveError("Le champ bon de commande est obligatoire");
        return;
      }
      if (!Number.isFinite(produitId) || produitId <= 0) {
        setSaveError("Le champ produit est obligatoire");
        return;
      }
      if (!Number.isFinite(quantiteCommandee) || quantiteCommandee <= 0) {
        setSaveError("La quantité commandée est obligatoire");
        return;
      }
      if (
        lotSizeRaw &&
        (!Number.isFinite(lotSize ?? Number.NaN) || (lotSize ?? 0) <= 0)
      ) {
        setSaveError("La taille de lot est invalide");
        return;
      }

      const payload = {
        purchase_order_id: purchaseOrderId,
        produit_id: produitId,
        quantite_commandee: quantiteCommandee,
        lot_size: lotSize,
      };

      if (editing) {
        await purchaseOrderDetailsService.update(editing.id, payload);
      } else {
        await purchaseOrderDetailsService.create(payload);
      }

      setIsModalOpen(false);
      await refresh();
    } catch (err) {
      setSaveError(getApiErrorMessage(err, "Erreur lors de l'enregistrement"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading
          heading={
            purchaseOrderIdFromUrl
              ? `Détails de commande ${getCommandeNumero(
                  Number(purchaseOrderIdFromUrl)
                )}`
              : "Détails de commande"
          }
        />

        <Card className="mb-4">
          <Card.Body>
            <Form>
              <Row className="g-3 align-items-end">
                <Col md={4}>
                  <Form.Group controlId="filter_purchase_order_id">
                    <Form.Label>Numero commande</Form.Label>
                    <Select
                      classNamePrefix="react-select"
                      isSearchable
                      isClearable
                      isDisabled={
                        Boolean(purchaseOrderIdFromUrl) ||
                        isPurchaseOrdersLoading
                      }
                      placeholder="Rechercher une commande..."
                      options={commandeOptions}
                      menuPortalTarget={selectMenuPortalTarget}
                      menuPosition="fixed"
                      menuPlacement="auto"
                      menuShouldScrollIntoView={false}
                      maxMenuHeight={260}
                      styles={selectStyles}
                      value={
                        filtersDraft.purchase_order_id
                          ? commandeOptions.find(
                              (opt) =>
                                opt.value === filtersDraft.purchase_order_id
                            ) ?? null
                          : null
                      }
                      onChange={(option) =>
                        setFiltersDraft((s) => ({
                          ...s,
                          purchase_order_id: option?.value ?? "",
                        }))
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="filter_produit_id">
                    <Form.Label>Produit</Form.Label>
                    <Select
                      classNamePrefix="react-select"
                      isSearchable
                      isClearable
                      isDisabled={isProduitsLoading}
                      placeholder="Rechercher un produit..."
                      options={produitFilterOptions}
                      menuPortalTarget={selectMenuPortalTarget}
                      menuPosition="fixed"
                      menuPlacement="auto"
                      menuShouldScrollIntoView={false}
                      maxMenuHeight={260}
                      styles={selectStyles}
                      value={
                        filtersDraft.produit_id
                          ? produitFilterOptions.find(
                              (opt) => opt.value === filtersDraft.produit_id
                            ) ?? null
                          : null
                      }
                      onChange={(option) =>
                        setFiltersDraft((s) => ({
                          ...s,
                          produit_id: option?.value ?? "",
                        }))
                      }
                    />
                  </Form.Group>
                </Col>

                <Col xs="auto" className="ms-md-auto d-flex gap-2">
                  <Button
                    variant="outline-secondary"
                    onClick={() => {
                      setPage(1);
                      setFiltersApplied({
                        ...filtersDraft,
                        purchase_order_id:
                          purchaseOrderIdFromUrl ||
                          filtersDraft.purchase_order_id,
                        produit_id: produitIdFromUrl || filtersDraft.produit_id,
                      });
                    }}
                    disabled={isLoading}
                  >
                    Filtrer
                  </Button>
                  <Button onClick={openCreate}>Ajouter</Button>
                </Col>
              </Row>
            </Form>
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
                      <th>Commande</th>
                      <th>Produit</th>
                      <th>Quantité commandée</th>
                      <th>Taille de lot</th>
                      <th style={{ width: 130 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Aucun détail
                        </td>
                      </tr>
                    ) : (
                      items.map((d) => (
                        <tr key={d.id}>
                          <td>{d.id}</td>
                          <td className="text-muted">
                            {d.purchase_order?.numero ||
                              getCommandeNumero(d.purchase_order_id)}
                          </td>
                          <td>{getProduitLabel(d.produit_id)}</td>
                          <td>{d.quantite_commandee}</td>
                          <td>{d.lot_size}</td>
                          <td>
                            <Button
                              size="sm"
                              variant="outline-primary"
                              onClick={() => openEdit(d)}
                            >
                              Modifier
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>

                <div className="d-flex justify-content-between align-items-center">
                  <div className="text-muted">
                    {total !== null ? `${total} élément(s) — ` : ""}
                    Page {page}
                    {totalPages !== null ? ` / ${totalPages}` : ""}
                  </div>
                  <div className="d-flex gap-2">
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Précédent
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      disabled={!canGoNext}
                      onClick={() => setPage((p) => p + 1)}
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

      <Modal show={isModalOpen} onHide={closeModal} centered>
        <Modal.Header closeButton={!isSaving}>
          <Modal.Title>
            {editing ? "Modifier détail" : "Ajouter détail"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}

          <Form>
            <Row className="g-3">
              <Col md={6}>
                <Form.Group className="mb-3" controlId="purchase_order_id">
                  <Form.Label>Commande ID</Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Ex: 12"
                    value={form.purchase_order_id}
                    onChange={(e) =>
                      setForm((s) => ({
                        ...s,
                        purchase_order_id: e.target.value,
                      }))
                    }
                    disabled={isSaving || Boolean(purchaseOrderIdFromUrl)}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="produit_id">
                  <Form.Label>Produit</Form.Label>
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
                      form.produit_id
                        ? produitOptions.find(
                            (opt) => opt.value === form.produit_id
                          ) ?? null
                        : null
                    }
                    onChange={(option) =>
                      setForm((s) => ({
                        ...s,
                        produit_id: option?.value ?? "",
                      }))
                    }
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-0" controlId="quantite_commandee">
                  <Form.Label>Quantité commandée</Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Ex: 200"
                    value={form.quantite_commandee}
                    onChange={(e) =>
                      setForm((s) => ({
                        ...s,
                        quantite_commandee: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-0" controlId="lot_size">
                  <Form.Label>Taille de lot</Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Ex: 50"
                    value={form.lot_size}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, lot_size: e.target.value }))
                    }
                    disabled={isSaving}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
          </Form>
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
    </Row>
  );
};

export default DetailCommandes;

