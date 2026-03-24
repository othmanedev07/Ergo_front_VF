import { useEffect, useState } from "react";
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
import { PageHeading } from "widgets";
import {
  purchaseOrderDelivriesService,
  type PurchaseOrderDelivry,
} from "services/purchaseOrderDelivries";
import { getValidationErrorMessageFr } from "utils/validation";

type FormState = {
  purchase_order_id: string;
  produit_id: string;
  date_reception: string;
  reception_quantite: string;
  unite: string;
  montant: string;
  total: string;
  numero_livraison: string;
  lot: string;
};

const defaultForm: FormState = {
  purchase_order_id: "",
  produit_id: "",
  date_reception: "",
  reception_quantite: "",
  unite: "",
  montant: "",
  total: "",
  numero_livraison: "",
  lot: "",
};

type FiltersState = {
  purchase_order_id: string;
  produit_id: string;
  date_from: string;
  date_to: string;
};

const defaultFilters: FiltersState = {
  purchase_order_id: "",
  produit_id: "",
  date_from: "",
  date_to: "",
};

const PER_PAGE = 15;

const toDateOnly = (value: string | null | undefined) => {
  if (!value) return "";
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
};

const ReceptionCommandes = () => {
  const [items, setItems] = useState<PurchaseOrderDelivry[]>([]);
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [filtersDraft, setFiltersDraft] =
    useState<FiltersState>(defaultFilters);
  const [filtersApplied, setFiltersApplied] =
    useState<FiltersState>(defaultFilters);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseOrderDelivry | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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
      const purchaseOrderId = Number(filtersApplied.purchase_order_id);
      const produitId = Number(filtersApplied.produit_id);

      const { data, meta: listMeta } = await purchaseOrderDelivriesService.list({
        page,
        per_page: PER_PAGE,
        purchase_order_id:
          Number.isFinite(purchaseOrderId) && purchaseOrderId > 0
            ? purchaseOrderId
            : undefined,
        produit_id:
          Number.isFinite(produitId) && produitId > 0 ? produitId : undefined,
        date_from: filtersApplied.date_from || undefined,
        date_to: filtersApplied.date_to || undefined,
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
    setForm(defaultForm);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const openEdit = (d: PurchaseOrderDelivry) => {
    setEditing(d);
    setForm({
      purchase_order_id: String(d.purchase_order_id ?? ""),
      produit_id: String(d.produit_id ?? ""),
      date_reception: toDateOnly(d.date_reception),
      reception_quantite: String(d.reception_quantite ?? ""),
      unite: d.unite ?? "",
      montant: d.montant ?? "",
      total: d.total ?? "",
      numero_livraison: d.numero_livraison ?? "",
      lot: d.lot ?? "",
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
      const receptionQuantite = Number(form.reception_quantite);

      if (!Number.isFinite(purchaseOrderId) || purchaseOrderId <= 0) {
        setSaveError("Le champ purchase_order_id est obligatoire");
        return;
      }
      if (!Number.isFinite(produitId) || produitId <= 0) {
        setSaveError("Le champ produit_id est obligatoire");
        return;
      }
      if (!form.date_reception) {
        setSaveError("La date de réception est obligatoire");
        return;
      }
      if (!Number.isFinite(receptionQuantite) || receptionQuantite <= 0) {
        setSaveError("La quantité réceptionnée est obligatoire");
        return;
      }

      const payload = {
        purchase_order_id: purchaseOrderId,
        produit_id: produitId,
        date_reception: form.date_reception,
        reception_quantite: receptionQuantite,
        unite: form.unite.trim() ? form.unite.trim() : null,
        montant: form.montant.trim() ? form.montant.trim() : null,
        total: form.total.trim() ? form.total.trim() : null,
        numero_livraison: form.numero_livraison.trim()
          ? form.numero_livraison.trim()
          : null,
        lot: form.lot.trim() ? form.lot.trim() : null,
      };

      if (editing) {
        await purchaseOrderDelivriesService.update(editing.id, payload);
      } else {
        await purchaseOrderDelivriesService.create(payload);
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
        <PageHeading heading="Réception des commandes" />

        <Card className="mb-4">
          <Card.Body>
            <Form>
              <Row className="g-3 align-items-end">
                <Col md={3}>
                  <Form.Group controlId="filter_purchase_order_id">
                    <Form.Label>Commande ID</Form.Label>
                    <Form.Control
                      type="number"
                      placeholder="Ex: 12"
                      value={filtersDraft.purchase_order_id}
                      onChange={(e) =>
                        setFiltersDraft((s) => ({
                          ...s,
                          purchase_order_id: e.target.value,
                        }))
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="filter_produit_id">
                    <Form.Label>Produit ID</Form.Label>
                    <Form.Control
                      type="number"
                      placeholder="Ex: 5"
                      value={filtersDraft.produit_id}
                      onChange={(e) =>
                        setFiltersDraft((s) => ({
                          ...s,
                          produit_id: e.target.value,
                        }))
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="filter_date_from">
                    <Form.Label>Date du</Form.Label>
                    <Form.Control
                      type="date"
                      value={filtersDraft.date_from}
                      onChange={(e) =>
                        setFiltersDraft((s) => ({
                          ...s,
                          date_from: e.target.value,
                        }))
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="filter_date_to">
                    <Form.Label>Au</Form.Label>
                    <Form.Control
                      type="date"
                      value={filtersDraft.date_to}
                      onChange={(e) =>
                        setFiltersDraft((s) => ({
                          ...s,
                          date_to: e.target.value,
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
                      setFiltersApplied(filtersDraft);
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
                      <th>Date réception</th>
                      <th>Quantité</th>
                      <th>Unité</th>
                      <th>Montant</th>
                      <th>Total</th>
                      <th>N° livraison</th>
                      <th>Lot</th>
                      <th style={{ width: 130 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="text-muted">
                          Aucune réception
                        </td>
                      </tr>
                    ) : (
                      items.map((d) => (
                        <tr key={d.id}>
                          <td>{d.id}</td>
                          <td className="text-muted">{d.purchase_order_id}</td>
                          <td className="text-muted">{d.produit_id}</td>
                          <td className="text-muted">
                            {toDateOnly(d.date_reception)}
                          </td>
                          <td>{d.reception_quantite}</td>
                          <td className="text-muted">{d.unite ?? ""}</td>
                          <td className="text-muted">{d.montant ?? ""}</td>
                          <td className="text-muted">{d.total ?? ""}</td>
                          <td className="text-muted">{d.numero_livraison ?? ""}</td>
                          <td className="text-muted">{d.lot ?? ""}</td>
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
                    {total !== null ? `${total} réception(s) — ` : ""}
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
            {editing ? "Modifier réception" : "Ajouter réception"}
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
                    disabled={isSaving}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="produit_id">
                  <Form.Label>Produit ID</Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Ex: 5"
                    value={form.produit_id}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, produit_id: e.target.value }))
                    }
                    disabled={isSaving}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="date_reception">
                  <Form.Label>Date réception</Form.Label>
                  <Form.Control
                    type="date"
                    value={form.date_reception}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, date_reception: e.target.value }))
                    }
                    disabled={isSaving}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="reception_quantite">
                  <Form.Label>Quantité réception</Form.Label>
                  <Form.Control
                    type="number"
                    placeholder="Ex: 100"
                    value={form.reception_quantite}
                    onChange={(e) =>
                      setForm((s) => ({
                        ...s,
                        reception_quantite: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="unite">
                  <Form.Label>Unité</Form.Label>
                  <Form.Control
                    placeholder="Ex: KG"
                    value={form.unite}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, unite: e.target.value }))
                    }
                    disabled={isSaving}
                    maxLength={20}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="montant">
                  <Form.Label>Montant</Form.Label>
                  <Form.Control
                    placeholder="Ex: 12.50"
                    value={form.montant}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, montant: e.target.value }))
                    }
                    disabled={isSaving}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="total">
                  <Form.Label>Total</Form.Label>
                  <Form.Control
                    placeholder="Ex: 1250.00"
                    value={form.total}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, total: e.target.value }))
                    }
                    disabled={isSaving}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-0" controlId="numero_livraison">
                  <Form.Label>Numéro livraison</Form.Label>
                  <Form.Control
                    placeholder="Ex: LIV-2026-0001"
                    value={form.numero_livraison}
                    onChange={(e) =>
                      setForm((s) => ({
                        ...s,
                        numero_livraison: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    maxLength={50}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-0" controlId="lot">
                  <Form.Label>Lot</Form.Label>
                  <Form.Control
                    placeholder="Ex: LOT-001"
                    value={form.lot}
                    onChange={(e) =>
                      setForm((s) => ({ ...s, lot: e.target.value }))
                    }
                    disabled={isSaving}
                    maxLength={50}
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

export default ReceptionCommandes;

