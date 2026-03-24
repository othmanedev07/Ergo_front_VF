import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Row,
  Spinner,
  Table,
} from "react-bootstrap";
import axios from "axios";
import { PageHeading } from "widgets";
import { produitsService, type Produit } from "services/produits";
import { ventesService, type Mois, type Vente } from "services/ventes";
import { getValidationErrorMessageFr } from "utils/validation";

type MonthRow = {
  month: number; // 1..12
  id: number | null;
  mvm_theorique: string;
  mvm_reel: string;
  isSaving: boolean;
  error: string | null;
};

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
    return apiMessage || err.message || "Erreur";
  }
  if (err instanceof Error) return err.message;
  return "Erreur";
};

const getMoisForMonth = (month: number): Mois | null => {
  const m = MONTHS[month - 1];
  return m ? m.value : null;
};

const VentesMensuelles = () => {
  const currentYear = new Date().getUTCFullYear();
  const [year, setYear] = useState<number>(currentYear);

  const [produits, setProduits] = useState<Produit[]>([]);
  const [produitId, setProduitId] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ventes, setVentes] = useState<Vente[]>([]);

  const [rows, setRows] = useState<MonthRow[]>(
    Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      id: null,
      mvm_theorique: "",
      mvm_reel: "",
      isSaving: false,
      error: null,
    }))
  );

  const years = useMemo(() => {
    const ys = [];
    for (let i = currentYear - 4; i <= currentYear + 1; i += 1) ys.push(i);
    return ys;
  }, [currentYear]);

  const refreshProduits = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const list = await produitsService.list();
      setProduits(list);
      setProduitId((prev) => (prev === null && list.length > 0 ? list[0].id : prev));
    } catch (err) {
      setError(getApiMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshVentes = useCallback(async (nextProduitId: number, nextYear: number) => {
    setError(null);
    setIsLoading(true);
    try {
      const list = await ventesService.list({ produit_id: nextProduitId, annee: nextYear });
      setVentes(
        [...list].sort(
          (a, b) =>
            MONTHS.findIndex((m) => m.value === a.mois) -
            MONTHS.findIndex((m) => m.value === b.mois)
        )
      );

      const byMois = new Map<Mois, Vente>();
      for (const v of list) {
        const existing = byMois.get(v.mois);
        if (!existing) {
          byMois.set(v.mois, v);
        } else {
          const prevTime = existing.updated_at ? new Date(existing.updated_at).getTime() : 0;
          const nextTime = v.updated_at ? new Date(v.updated_at).getTime() : 0;
          if (nextTime >= prevTime) byMois.set(v.mois, v);
        }
      }

      setRows((prev) =>
        prev.map((r) => {
          const mois = getMoisForMonth(r.month);
          const v = mois ? byMois.get(mois) : undefined;
          return {
            ...r,
            id: v ? v.id : null,
            mvm_theorique: v ? String(v.mvm_theorique ?? "") : "",
            mvm_reel: v ? String(v.mvm_reel ?? "") : "",
            error: null,
          };
        })
      );
    } catch (err) {
      setError(getApiMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProduits();
  }, [refreshProduits]);

  useEffect(() => {
    if (produitId === null) return;
    refreshVentes(produitId, year);
  }, [produitId, year, refreshVentes]);

  const onChangeRow = (month: number, patch: Partial<MonthRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.month === month ? { ...r, ...patch } : r))
    );
  };

  const getProduitNom = (v: Vente): string => {
    const produitObj = v.produit;
    if (produitObj && typeof produitObj === "object") {
      const maybeNom = (produitObj as { nom_produit?: unknown }).nom_produit;
      if (typeof maybeNom === "string" && maybeNom.trim()) return maybeNom;
    }
    const p = produits.find((x) => x.id === v.produit_id);
    return p?.nom_produit || `#${v.produit_id}`;
  };

  const getMoisLabel = (mois: Mois): string =>
    MONTHS.find((m) => m.value === mois)?.label || mois;

  const saveRow = async (month: number) => {
    if (produitId === null) return;
    const row = rows.find((r) => r.month === month);
    if (!row) return;

    const theo = row.mvm_theorique.trim();
    const reel = row.mvm_reel.trim();
    // Les champs peuvent rester vides temporairement: ne rien envoyer à l'API
    // tant que les deux valeurs ne sont pas remplies.
    if (!theo || !reel) return;

    const mvm_theorique = Number(theo);
    const mvm_reel = Number(reel);

    if (!Number.isFinite(mvm_theorique) || !Number.isFinite(mvm_reel)) {
      onChangeRow(month, { error: "Valeurs invalides" });
      return;
    }

    const mois = getMoisForMonth(month);
    if (!mois) {
      onChangeRow(month, { error: "Mois invalide" });
      return;
    }

    onChangeRow(month, { isSaving: true, error: null });
    try {
      if (row.id) {
        await ventesService.update(row.id, {
          produit_id: produitId,
          annee: year,
          mois,
          mvm_theorique,
          mvm_reel,
        });
      } else {
        await ventesService.create({
          produit_id: produitId,
          annee: year,
          mois,
          mvm_theorique,
          mvm_reel,
        });
      }
      await refreshVentes(produitId, year);
      try {
        localStorage.setItem("stocks:lastChange", String(Date.now()));
        window.dispatchEvent(new CustomEvent("stocks:lastChange"));
      } catch {
        // ignore
      }
    } catch (err) {
      onChangeRow(month, { error: getApiMessage(err) });
    } finally {
      onChangeRow(month, { isSaving: false });
    }
  };

  const deleteRow = async (month: number) => {
    const row = rows.find((r) => r.month === month);
    if (!row?.id) return;
    const ok = window.confirm(
      `Supprimer la vente du mois "${MONTHS[month - 1]?.label || ""}" ?`
    );
    if (!ok) return;
    onChangeRow(month, { isSaving: true, error: null });
    try {
      await ventesService.remove(row.id);
      if (produitId !== null) await refreshVentes(produitId, year);
      try {
        localStorage.setItem("stocks:lastChange", String(Date.now()));
        window.dispatchEvent(new CustomEvent("stocks:lastChange"));
      } catch {
        // ignore
      }
    } catch (err) {
      onChangeRow(month, { error: getApiMessage(err) });
    } finally {
      onChangeRow(month, { isSaving: false });
    }
  };

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Ventes mensuelles" />

        {error && <Alert variant="danger">{error}</Alert>}

        <Card className="mb-4">
          <Card.Body>
            <Row className="g-3 align-items-end mb-3">
              <Col xs={12} md={6}>
                <Form.Group controlId="produit_id">
                  <Form.Label>Produit</Form.Label>
                  <Form.Select
                    value={produitId ?? ""}
                    onChange={(e) =>
                      setProduitId(
                        e.target.value ? Number(e.target.value) : null
                      )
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

              <Col xs={12} md={3}>
                <Form.Group controlId="year">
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

              <Col xs={12} md={3} className="d-flex justify-content-end">
                <Button
                  variant="outline-secondary"
                  onClick={() => {
                    if (produitId === null) return;
                    refreshVentes(produitId, year);
                  }}
                  disabled={isLoading || produitId === null}
                >
                  {isLoading ? (
                    <>
                      <Spinner size="sm" className="me-2" /> Chargement...
                    </>
                  ) : (
                    "Rafraîchir"
                  )}
                </Button>
              </Col>
            </Row>

            <div className="table-responsive">
              <Table hover className="text-nowrap mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Mois</th>
                    <th>MVM théorique</th>
                    <th>MVM réel</th>
                    <th style={{ width: 240 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.month}>
                      <td className="fw-semibold">{MONTHS[r.month - 1]?.label}</td>
                      <td>
                        <Form.Control
                          type="number"
                          value={r.mvm_theorique}
                          onChange={(e) =>
                            onChangeRow(r.month, {
                              mvm_theorique: e.target.value,
                              error: null,
                            })
                          }
                          disabled={isLoading || r.isSaving || produitId === null}
                        />
                      </td>
                      <td>
                        <Form.Control
                          type="number"
                          value={r.mvm_reel}
                          onChange={(e) =>
                            onChangeRow(r.month, {
                              mvm_reel: e.target.value,
                              error: null,
                            })
                          }
                          disabled={isLoading || r.isSaving || produitId === null}
                        />
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => saveRow(r.month)}
                            disabled={isLoading || r.isSaving || produitId === null}
                          >
                            {r.isSaving ? "..." : "Enregistrer"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={() => deleteRow(r.month)}
                            disabled={isLoading || r.isSaving || !r.id}
                          >
                            Supprimer
                          </Button>
                        </div>
                        {r.error && (
                          <div className="text-danger small mt-1">{r.error}</div>
                        )}
                        {r.id && (
                          <div className="text-muted small mt-1">id: {r.id}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <hr className="my-4" />

            <h5 className="mb-3">Ventes enregistrées</h5>
            <div className="table-responsive">
              <Table striped hover className="text-nowrap mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Produit</th>
                    <th>Année</th>
                    <th>Mois</th>
                    <th>MVM théorique</th>
                    <th>MVM réel</th>
                    <th>Mis à jour</th>
                  </tr>
                </thead>
                <tbody>
                  {ventes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-muted">
                        Aucune vente
                      </td>
                    </tr>
                  ) : (
                    ventes.map((v) => (
                      <tr key={v.id}>
                        <td>{v.id}</td>
                        <td>{getProduitNom(v)}</td>
                        <td>{v.annee}</td>
                        <td>{getMoisLabel(v.mois)}</td>
                        <td>{v.mvm_theorique}</td>
                        <td>{v.mvm_reel}</td>
                        <td className="text-muted">{v.updated_at || ""}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </div>

          </Card.Body>
        </Card>
      </Col>
    </Row>
  );
};

export default VentesMensuelles;
