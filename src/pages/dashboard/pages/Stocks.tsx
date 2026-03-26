import { useCallback, useEffect, useMemo, useState } from "react";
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
import { produitsService, type Produit } from "services/produits";
import { stocksService, type Stock } from "services/stocks";
import type { Mois } from "services/ventes";
import {
  historiqueStockService,
  type HistoriqueStock,
  type HistoriqueStockType,
} from "services/historiqueStock";
import { getValidationErrorMessageFr } from "utils/validation";

const MONTHS: { value: Mois; label: string }[] = [
  { value: "janvier", label: "Janvier" },
  { value: "février", label: "Février" },
  { value: "mars", label: "Mars" },
  { value: "avril", label: "Avril" },
  { value: "mai", label: "Mai" },
  { value: "juin", label: "Juin" },
  { value: "juillet", label: "Juillet" },
  { value: "août", label: "Août" },
  { value: "septembre", label: "Septembre" },
  { value: "octobre", label: "Octobre" },
  { value: "novembre", label: "Novembre" },
  { value: "décembre", label: "Décembre" },
];

type FormState = {
  produit_id: number | null;
  annee: string;
  mois: Mois | "";
  unite: string;
  lot: string;
  quantite_initiale: string;
};

const getApiMessage = (err: unknown): string => {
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
    const raw = apiMessage || err.message || "Erreur";
    if (/The annee field is required\./i.test(raw)) return "Erreur de validation";
    return raw;
  }
  if (err instanceof Error) return err.message;
  return "Erreur";
};

const Stocks = () => {
  const currentYear = new Date().getUTCFullYear();
  const years = useMemo(() => {
    const ys = [];
    for (let i = currentYear - 4; i <= currentYear + 1; i += 1) ys.push(i);
    return ys;
  }, [currentYear]);

  const [produits, setProduits] = useState<Produit[]>([]);
  const [items, setItems] = useState<Stock[]>([]);
  const [history, setHistory] = useState<HistoriqueStock[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [produitId, setProduitId] = useState<number | null>(null);
  const [year, setYear] = useState<number>(currentYear);
  const [mois, setMois] = useState<Mois | "">("");
  const [historyType, setHistoryType] = useState<HistoriqueStockType | "">("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Stock | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({
    produit_id: null,
    annee: String(currentYear),
    mois: "",
    unite: "",
    lot: "",
    quantite_initiale: "",
  });

  const refreshProduits = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const list = await produitsService.list();
      setProduits(list);
      setProduitId((prev) => {
        if (prev === null) return list.length > 0 ? list[0].id : null;
        return list.some((p) => p.id === prev) ? prev : null;
      });
    } catch (err) {
      setError(getApiMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    setError(null);
    if (produits.length === 0) {
      setItems([]);
      setHistory([]);
      setIsLoading(false);
      return;
    }
    if (produitId === null) {
      setProduitId(produits[0].id);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const list = await stocksService.list({
        produit_id: produitId ?? undefined,
        annee: year,
        mois: mois || undefined,
      });
      let mergedList = list;

      if (!mois && list.length === 0) {
        const perMonth = await Promise.all(
          MONTHS.map((m) =>
            stocksService.list({
              produit_id: produitId ?? undefined,
              annee: year,
              mois: m.value,
            })
          )
        );
        const merged = new Map<number, Stock>();
        perMonth.flat().forEach((s) => {
          if (!merged.has(s.id)) merged.set(s.id, s);
        });
        mergedList = Array.from(merged.values());
      }

      const hasAnnee = mergedList.some((s) => typeof s.annee === "number");
      const filtered = mergedList.filter((s) => {
        // If backend didn't filter by `annee` (fallback), ensure UI does.
        if (hasAnnee && typeof s.annee === "number" && s.annee !== year) return false;
        if (mois && s.mois !== mois) return false;
        return true;
      });
      setItems(
        [...filtered].sort(
          (a, b) =>
            MONTHS.findIndex((m) => m.value === a.mois) -
              MONTHS.findIndex((m) => m.value === b.mois) ||
            b.id - a.id
        )
      );

      const historyParams: {
        produit_id?: number;
        annee?: number;
        mois?: Mois;
        type?: HistoriqueStockType;
      } = {
        type: historyType || undefined,
      };

      if (produitId !== null) {
        historyParams.produit_id = produitId;
        historyParams.annee = year;
        if (mois) historyParams.mois = mois;
      }

      let historyList = await historiqueStockService.list(historyParams);

      if (produitId === null && historyList.length === 0 && produits.length > 0) {
        const perProduct = await Promise.all(
          produits.map((p) =>
            historiqueStockService.list({
              produit_id: p.id,
              annee: year,
              mois: mois || undefined,
              type: historyType || undefined,
            })
          )
        );
        const merged = new Map<number, HistoriqueStock>();
        perProduct.flat().forEach((h) => {
          if (!merged.has(h.id)) merged.set(h.id, h);
        });
        historyList = Array.from(merged.values());
      }

      setHistory(
        [...historyList].sort((a, b) => {
          const at = a.created_at ? new Date(a.created_at).getTime() : 0;
          const bt = b.created_at ? new Date(b.created_at).getTime() : 0;
          return bt - at || b.id - a.id;
        })
      );
    } catch (err) {
      setError(getApiMessage(err));
      setHistory([]);
    } finally {
      setIsLoading(false);
    }
  }, [produitId, year, mois, historyType, produits]);

  useEffect(() => {
    refreshProduits();
  }, [refreshProduits]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "stocks:lastChange") refresh();
    };
    const onCustom = () => refresh();

    window.addEventListener("storage", onStorage);
    window.addEventListener("stocks:lastChange", onCustom as EventListener);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("stocks:lastChange", onCustom as EventListener);
    };
  }, [refresh]);

  const getProduitNom = (s: Stock): string => {
    const produitObj = s.produit;
    if (produitObj && typeof produitObj === "object") {
      const maybeNom = (produitObj as { nom_produit?: unknown }).nom_produit;
      if (typeof maybeNom === "string" && maybeNom.trim()) return maybeNom;
    }
    const p = produits.find((x) => x.id === s.produit_id);
    return p?.nom_produit || `#${s.produit_id}`;
  };

  const getLotValue = (s: Stock): string => {
    const extra = s as Stock & {
      lot_number?: unknown;
      lot_num?: unknown;
      lot_size?: unknown;
    };
    const raw =
      s.lot ??
      extra.lot_number ??
      extra.lot_num ??
      extra.lot_size ??
      "";
    return raw === null || raw === undefined ? "" : String(raw);
  };

  const getProduitNomFromHistory = (h: HistoriqueStock): string => {
    const produitObj = h.produit;
    if (produitObj && typeof produitObj === "object") {
      const maybeNom = (produitObj as { nom_produit?: unknown }).nom_produit;
      if (typeof maybeNom === "string" && maybeNom.trim()) return maybeNom;
    }
    const p = produits.find((x) => x.id === h.produit_id);
    return p?.nom_produit || `#${h.produit_id}`;
  };

  const getMoisLabel = (moisValue?: Mois | null): string => {
    if (!moisValue) return "—";
    return MONTHS.find((m) => m.value === moisValue)?.label || moisValue;
  };

  const openCreate = () => {
    setEditing(null);
    setSaveError(null);
    setForm({
      produit_id: produitId,
      annee: String(year),
      mois: mois || "",
      unite: "",
      lot: "",
      quantite_initiale: "",
    });
    setIsModalOpen(true);
  };

  const openEdit = (s: Stock) => {
    setEditing(s);
    setSaveError(null);
    setForm({
      produit_id: s.produit_id,
      annee: String(s.annee),
      mois: s.mois,
      unite: s.unite,
      lot: getLotValue(s),
      quantite_initiale: "",
    });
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
      const produit_id =
        form.produit_id !== null ? form.produit_id : produitId ?? null;
      const anneeRaw = form.annee.trim();
      const annee = anneeRaw ? Number(anneeRaw) : null;
      const moisValue = form.mois;
      const unite = form.unite.trim();
      const lotValue = form.lot.trim() ? form.lot.trim() : null;
      const quantite_initiale = form.quantite_initiale.trim()
        ? Number(form.quantite_initiale)
        : null;

      if (!produit_id || !Number.isFinite(produit_id)) {
        setSaveError("Produit est requis");
        return;
      }
      if (annee !== null && !Number.isFinite(annee)) {
        setSaveError("Année invalide");
        return;
      }
      if (!moisValue) {
        setSaveError("Mois est requis");
        return;
      }
      if (!unite) {
        setSaveError("Unité est requise");
        return;
      }
      if (quantite_initiale !== null && !Number.isFinite(quantite_initiale)) {
        setSaveError("Quantité initiale invalide");
        return;
      }

      const payload = {
        produit_id: Number(produit_id),
        ...(annee !== null ? { annee } : {}),
        mois: moisValue,
        unite,
        lot: lotValue,
        quantite_initiale,
      };

      if (editing) {
        await stocksService.update(editing.id, payload);
      } else {
        await stocksService.create(payload);
      }

      setIsModalOpen(false);
      await refresh();
    } catch (err) {
      setSaveError(getApiMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (s: Stock) => {
    const ok = window.confirm(
      `Supprimer le stock "${getProduitNom(s)}" ${s.annee ?? ""} ${s.mois} ?`
    );
    if (!ok) return;
    try {
      await stocksService.remove(s.id);
      await refresh();
    } catch (err) {
      setError(getApiMessage(err));
    }
  };

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Stocks" />
        {error && <Alert variant="danger">{error}</Alert>}

        <Card className="mb-4">
          <Card.Body>
            <Row className="g-3 align-items-end mb-3">
              <Col xs={12} md={4}>
                <Form.Group controlId="produit_id">
                  <Form.Label>Produit</Form.Label>
                  <Form.Select
                    value={produitId ?? ""}
                    onChange={(e) =>
                      setProduitId(e.target.value ? Number(e.target.value) : null)
                    }
                    disabled={isLoading}
                  >
                    {produits.length === 0 ? (
                      <option value="">Aucun produit</option>
                    ) : (
                      produits.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nom_produit}
                        </option>
                      ))
                    )}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col xs={12} md={2}>
                <Form.Group controlId="annee">
                  <Form.Label>Année</Form.Label>
                  <Form.Select
                    value={String(year)}
                    onChange={(e) => setYear(Number(e.target.value))}
                    disabled={isLoading}
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col xs={12} md={3}>
                <Form.Group controlId="mois">
                  <Form.Label>Mois</Form.Label>
                  <Form.Select
                    value={mois}
                    onChange={(e) => setMois(e.target.value as Mois | "")}
                    disabled={isLoading}
                  >
                    <option value="">Tous</option>
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col xs={12} md={3}>
                <Form.Group controlId="history_type">
                  <Form.Label>Historique</Form.Label>
                  <Form.Select
                    value={historyType}
                    onChange={(e) =>
                      setHistoryType(e.target.value as HistoriqueStockType | "")
                    }
                    disabled={isLoading}
                  >
                    <option value="">Tous</option>
                    <option value="entry">Entrée</option>
                    <option value="exit">Sortie</option>
                  </Form.Select>
                </Form.Group>
              </Col>

            </Row>

            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="text-muted">{items.length} ligne(s)</div>
              <div className="d-flex gap-2">
<Button onClick={openCreate} disabled={isLoading}>
                  Ajouter stock
                </Button>
              </div>
            </div>

            <Row className="g-4">
              <Col xs={12}>
                <div className="table-responsive">
                  <Table hover className="text-nowrap mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>ID</th>
                        <th>Produit</th>
                        <th>Année</th>
                        <th>Mois</th>
                        <th>Lot</th>
                        <th>Quantité</th>
                        <th>Unité</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-muted">
                            Aucun stock
                          </td>
                        </tr>
                      ) : (
                        items.map((s) => (
                          <tr key={s.id}>
                            <td>{s.id}</td>
                            <td>{getProduitNom(s)}</td>
                            <td>{s.annee ?? ""}</td>
                            <td>
                              {MONTHS.find((m) => m.value === s.mois)?.label ||
                                s.mois}
                            </td>
                            <td className="text-muted">{getLotValue(s)}</td>
                            <td>{s.quantite}</td>
                            <td>{s.unite}</td>
                            <td>
                              <div className="d-flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline-primary"
                                  onClick={() => openEdit(s)}
                                >
                                  Modifier
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  onClick={() => handleDelete(s)}
                                >
                                  Supprimer
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </div>
              </Col>

              <Col xs={12}>
                <div className="fw-semibold mb-3">Historique</div>
                <div className="table-responsive">
                  <Table hover className="text-nowrap mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th>Produit</th>
                        <th>Mois</th>
                        <th>Type</th>
                        <th>Qté</th>
                        <th>Avant</th>
                        <th>Après</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-muted">
                            Aucun historique
                          </td>
                        </tr>
                      ) : (
                        history.map((h) => {
                          const isSortie = h.type === "exit";
                          return (
                            <tr key={h.id}>
                              <td className="text-muted">
                                {h.created_at || ""}
                              </td>
                              <td>{getProduitNomFromHistory(h)}</td>
                              <td>{getMoisLabel(h.mois)}</td>
                              <td>{isSortie ? "Sortie" : "Entrée"}</td>
                              <td className={isSortie ? "text-danger" : "text-success"}>
                                {isSortie ? "-" : "+"}
                                {h.quantite}
                              </td>
                              <td>{h.stock_avant}</td>
                              <td>{h.stock_apres}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </Table>
                </div>
              </Col>
            </Row>
          </Card.Body>
        </Card>
      </Col>

      <Modal show={isModalOpen} onHide={closeModal} centered>
        <Modal.Header closeButton={!isSaving}>
          <Modal.Title>
            {editing ? "Modifier stock" : "Ajouter stock"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}

          <Form.Group className="mb-3" controlId="form_produit_id">
            <Form.Label>Produit</Form.Label>
            <Form.Select
              value={form.produit_id ?? ""}
              onChange={(e) =>
                setForm((s) => ({
                  ...s,
                  produit_id: e.target.value ? Number(e.target.value) : null,
                }))
              }
              disabled={isSaving}
            >
              <option value="">Sélectionner</option>
              {produits.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom_produit}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Row className="g-3">
            <Col xs={12} md={6}>
              <Form.Group controlId="form_annee">
                <Form.Label>Année</Form.Label>
                <Form.Control
                  type="number"
                  value={form.annee}
                  onChange={(e) => setForm((s) => ({ ...s, annee: e.target.value }))}
                  disabled={isSaving}
                  required
                />
              </Form.Group>
            </Col>
            <Col xs={12} md={6}>
              <Form.Group controlId="form_mois">
                <Form.Label>Mois</Form.Label>
                <Form.Select
                  value={form.mois}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, mois: e.target.value as Mois | "" }))
                  }
                  disabled={isSaving}
                >
                  <option value="">Sélectionner</option>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <Row className="g-3 mt-0">
            <Col xs={12} md={6}>
              <Form.Group controlId="form_unite">
                <Form.Label>Unité</Form.Label>
                <Form.Control
                  value={form.unite}
                  onChange={(e) => setForm((s) => ({ ...s, unite: e.target.value }))}
                  disabled={isSaving}
                  placeholder="ex: KG"
                />
              </Form.Group>
            </Col>
            <Col xs={12} md={6}>
              <Form.Group controlId="form_lot">
                <Form.Label>Lot</Form.Label>
                <Form.Control
                  value={form.lot}
                  onChange={(e) => setForm((s) => ({ ...s, lot: e.target.value }))}
                  disabled={isSaving}
                  placeholder="ex: LOT-001"
                />
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mt-3" controlId="form_quantite_initiale">
            <Form.Label>Quantité initiale</Form.Label>
            <Form.Control
              type="number"
              value={form.quantite_initiale}
              onChange={(e) =>
                setForm((s) => ({ ...s, quantite_initiale: e.target.value }))
              }
              disabled={isSaving}
              placeholder="Optionnel"
            />
          </Form.Group>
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

export default Stocks;


