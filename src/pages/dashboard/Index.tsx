import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Card, Col, Form, Row, Spinner, Table } from "react-bootstrap";
import axios from "axios";
import { PageHeading } from "widgets";
import api from "services/api";
import { Link } from "react-router-dom";
import { purchaseOrdersService, type PurchaseOrder } from "services/purchaseOrders";

type CouvertureRow = {
  produit_id?: number;
  nom_produit?: string;
  annee?: number | string | null;
  mois?: string;
  couverture?: string | number | null;
};

const MONTHS: { value: string; label: string }[] = [
  { value: "janvier", label: "Janvier" },
  { value: "fevrier", label: "Fevrier" },
  { value: "mars", label: "Mars" },
  { value: "avril", label: "Avril" },
  { value: "mai", label: "Mai" },
  { value: "juin", label: "Juin" },
  { value: "juillet", label: "Juillet" },
  { value: "aout", label: "Aout" },
  { value: "septembre", label: "Septembre" },
  { value: "octobre", label: "Octobre" },
  { value: "novembre", label: "Novembre" },
  { value: "decembre", label: "Decembre" },
];

const normalizeMonthKey = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/\u00e9/g, "e")
    .replace(/\u00fb/g, "u")
    .replace(/\u00e2/g, "a")
    .replace(/\u00f4/g, "o")
    .replace(/\u00ef/g, "i")
    .replace(/\u00e7/g, "c")
    .replace(/\u00e8/g, "e")
    .replace(/\u00ea/g, "e")
    .replace(/\u00e0/g, "a")
    .replace(/\u00f9/g, "u");

const MONTH_INDEX = new Map<string, number>(
  MONTHS.map((m, idx) => [m.value, idx])
);

const parseCouvertureValue = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const normalized = trimmed.replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const Dashboard = () => {
  const [rows, setRows] = useState<CouvertureRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedProduit, setSelectedProduit] = useState("");
  const [selectedMois, setSelectedMois] = useState("");
  const [recommendedKeys, setRecommendedKeys] = useState<string[]>([]);
  const [criticalFilter, setCriticalFilter] = useState<"" | "red" | "yellow">(
    ""
  );
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await api.get("/api/couvertures");
        const data = res?.data?.data;
        setRows(Array.isArray(data) ? data : []);
      } catch (err) {
        if (axios.isAxiosError(err)) {
          setError(err.message || "Erreur de chargement");
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Erreur de chargement");
        }
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, []);

  useEffect(() => {
    const loadPurchaseOrders = async () => {
      try {
        const list = await purchaseOrdersService.list();
        setPurchaseOrders(Array.isArray(list) ? list : []);
      } catch {
        setPurchaseOrders([]);
      }
    };
    const onUpdated = () => loadPurchaseOrders();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "purchase-orders:lastChange") loadPurchaseOrders();
    };
    loadPurchaseOrders();
    window.addEventListener("purchase-orders:updated", onUpdated);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("purchase-orders:updated", onUpdated);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const tableRows = useMemo(() => {
    const byProduit = new Map<
      string,
      { produitId?: number; produit: string; byMois: Partial<Record<string, number | null>> }
    >();
    for (const r of rows) {
      const produit = r.nom_produit?.trim();
      const moisRaw = r.mois?.trim().toLowerCase();
      if (!produit || !moisRaw) continue;

      const moisKey = normalizeMonthKey(moisRaw);

      const key =
        typeof r.produit_id === "number" ? `id:${r.produit_id}` : `name:${produit}`;
      if (!byProduit.has(key)) {
        byProduit.set(key, {
          produitId:
            typeof r.produit_id === "number" ? r.produit_id : undefined,
          produit,
          byMois: {},
        });
      } else if (
        byProduit.get(key)!.produitId === undefined &&
        typeof r.produit_id === "number"
      ) {
        byProduit.get(key)!.produitId = r.produit_id;
      }
      const parsed = parseCouvertureValue(r.couverture);
      if (parsed !== null) byProduit.get(key)!.byMois[moisKey] = parsed;
    }
    return Array.from(byProduit.values()).map((value) => ({
      produit: value.produit,
      produitId: value.produitId,
      byMois: value.byMois,
    }));
  }, [rows]);

  const forecastAlerts = useMemo(() => {
    type Hit = {
      key: string;
      produit: string;
      produitId?: number;
      startYear: number;
      startMonthIndex: number;
      coverageMonths: number;
      forecastYear: number;
      forecastMonthIndex: number;
    };
    const bestByProduit = new Map<string, Hit>();
    for (const r of rows) {
      const produit = r.nom_produit?.trim();
      const moisRaw = r.mois?.trim();
      const annee = typeof r.annee === "number" ? r.annee : Number(r.annee);
      if (!produit || !moisRaw || !Number.isFinite(annee)) continue;

      const moisKey = normalizeMonthKey(moisRaw);
      const monthIndex = MONTH_INDEX.get(moisKey);
      if (monthIndex === undefined) continue;

      const val = parseCouvertureValue(r.couverture);
      if (val === null || val > 7) continue;

      const key =
        typeof r.produit_id === "number" ? `id:${r.produit_id}` : `name:${produit}`;
      const existing = bestByProduit.get(key);
      const isEarlier =
        !existing ||
        annee < existing.startYear ||
        (annee === existing.startYear &&
          monthIndex < existing.startMonthIndex);
      if (!isEarlier) continue;

      const totalMonths = annee * 12 + monthIndex + 7;
      const forecastYear = Math.floor(totalMonths / 12);
      const forecastMonthIndex = totalMonths % 12;
      bestByProduit.set(key, {
        key,
        produit,
        produitId:
          typeof r.produit_id === "number" ? r.produit_id : undefined,
        startYear: annee,
        startMonthIndex: monthIndex,
        coverageMonths: val,
        forecastYear,
        forecastMonthIndex,
      });
    }
    return Array.from(bestByProduit.values()).sort((a, b) => {
      const name = a.produit.localeCompare(b.produit);
      if (name !== 0) return name;
      if (a.startYear !== b.startYear) return a.startYear - b.startYear;
      return a.startMonthIndex - b.startMonthIndex;
    });
  }, [rows]);

  const produitOptions = useMemo(() => {
    const names = new Set<string>();
    for (const r of rows) {
      const name = r.nom_produit?.trim();
      if (name) names.add(name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredMonths = useMemo(() => {
    if (!selectedMois) return MONTHS;
    return MONTHS.filter((m) => m.value === selectedMois);
  }, [selectedMois]);

  const rowStatus = useMemo(() => {
    const forecastKeys = new Set(
      forecastAlerts.map((f) => f.key.toLowerCase())
    );
    const inProgressKeys = new Set<string>();
    for (const po of purchaseOrders) {
      if (po.status === "delivered" || po.status === "cancelled") continue;
      const details = po.details ?? [];
      for (const d of details) {
        const id = typeof d.produit_id === "number" ? d.produit_id : Number(d.produit_id);
        if (Number.isFinite(id) && id > 0) {
          inProgressKeys.add(`id:${id}`.toLowerCase());
        }
      }
    }
    const map = new Map<
      string,
      { isRed: boolean; isYellow: boolean; isInProgress: boolean; sortRank: number }
    >();
    for (const item of tableRows) {
      const key =
        typeof item.produitId === "number"
          ? `id:${item.produitId}`
          : `name:${item.produit}`;
      let isRed = false;
      for (const m of MONTHS) {
        const val = parseCouvertureValue(item.byMois[m.value]);
        if (val !== null && val < 7) {
          isRed = true;
          break;
        }
      }
      const isYellow = forecastKeys.has(key.toLowerCase());
      const isInProgress = inProgressKeys.has(key.toLowerCase());
      const sortRank = isRed ? 0 : isYellow ? 1 : 2;
      map.set(key, { isRed, isYellow, isInProgress, sortRank });
    }
    return map;
  }, [tableRows, forecastAlerts, purchaseOrders]);

  const filteredTableRows = useMemo(() => {
    let list = tableRows;
    if (selectedProduit) {
      list = list.filter((item) => item.produit === selectedProduit);
    }
    if (selectedMois) {
      list = list.filter((item) => {
        const value = item.byMois[selectedMois];
        return value !== null && value !== undefined;
      });
    }
    if (criticalFilter) {
      list = list.filter((item) => {
        const key =
          typeof item.produitId === "number"
            ? `id:${item.produitId}`
            : `name:${item.produit}`;
        const status = rowStatus.get(key);
        if (!status) return false;
        return criticalFilter === "red" ? status.isRed : status.isYellow;
      });
    }
    return [...list].sort((a, b) => {
      const keyA =
        typeof a.produitId === "number" ? `id:${a.produitId}` : `name:${a.produit}`;
      const keyB =
        typeof b.produitId === "number" ? `id:${b.produitId}` : `name:${b.produit}`;
      const rankA = rowStatus.get(keyA)?.sortRank ?? 2;
      const rankB = rowStatus.get(keyB)?.sortRank ?? 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.produit.localeCompare(b.produit);
    });
  }, [tableRows, selectedProduit, selectedMois, criticalFilter, rowStatus]);

  const lowCoverageProducts = useMemo(() => {
    const low = new Map<string, { minValue: number; produitId?: number; produit: string }>();
    for (const item of filteredTableRows) {
      for (const m of filteredMonths) {
        const raw = item.byMois[m.value];
        const val = parseCouvertureValue(raw);
        if (val !== null && val < 7) {
          const key =
            typeof item.produitId === "number"
              ? `id:${item.produitId}`
              : `name:${item.produit}`;
          const prev = low.get(key);
          if (!prev || val < prev.minValue) {
            low.set(key, {
              produit: item.produit,
              produitId: item.produitId,
              minValue: val,
            });
          }
        }
      }
    }
    return Array.from(low.entries()).map(([key, value]) => ({
      key,
      ...value,
    }));
  }, [filteredTableRows, filteredMonths]);

  const readRecommended = () => {
    try {
      const raw = localStorage.getItem("app:coverage_recommended_current");
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      setRecommendedKeys(Array.isArray(parsed) ? parsed : []);
    } catch {
      setRecommendedKeys([]);
    }
  };

  useEffect(() => {
    readRecommended();
    const onRecommended = () => readRecommended();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "app:coverage_recommended_current") readRecommended();
    };
    window.addEventListener("coverage:recommended", onRecommended);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("coverage:recommended", onRecommended);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const recommendedSet = useMemo(
    () => new Set(recommendedKeys.map((k) => k.toLowerCase())),
    [recommendedKeys]
  );

  const visibleAlertProducts = useMemo(
    () => lowCoverageProducts.filter((p) => !recommendedSet.has(p.key.toLowerCase())),
    [lowCoverageProducts, recommendedSet]
  );

  const markRecommended = (key: string) => {
    setRecommendedKeys((prev) => {
      const merged = new Set(prev);
      merged.add(key);
      const next = Array.from(merged);
      localStorage.setItem(
        "app:coverage_recommended_current",
        JSON.stringify(next)
      );
      window.dispatchEvent(new Event("coverage:recommended"));
      return next;
    });
  };

  useEffect(() => {
    const visibleForNotifications = visibleAlertProducts;
    const message =
      visibleForNotifications.length > 0
        ? `Recommander le(s) produit(s) : ${visibleForNotifications
            .map((p) => p.produit)
            .join(", ")}.`
        : "";
    const items =
      visibleForNotifications.length > 0
        ? [
            {
              id: "coverage_low",
              sender: "Alert commande",
              message,
            },
          ]
        : [];
    localStorage.setItem("app:notifications", JSON.stringify(items));
    window.dispatchEvent(new Event("notifications:updated"));
  }, [visibleAlertProducts]);

  const getCellClass = (value: number | null | undefined | ""): string => {
    const parsed = parseCouvertureValue(value);
    if (parsed === null) return "";
    if (parsed > 6) return "text-success fw-semibold";
    if (parsed < 6) return "text-danger fw-semibold";
    return "fw-semibold";
  };

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Couvertures" />

        {error && (
          <Alert variant="danger" className="mb-3">
            {error}
          </Alert>
        )}

        <Card>
          <Card.Body>
            <Row className="g-3 align-items-end mb-3">
              <Col xs={12} md={6} lg={4}>
                <Form.Group controlId="filter_produit_nom">
                  <Form.Label>Nom produit</Form.Label>
                  <Form.Select
                    value={selectedProduit}
                    onChange={(e) => setSelectedProduit(e.target.value)}
                    disabled={isLoading}
                  >
                    <option value="">Tous les produits</option>
                    {produitOptions.length === 0 ? (
                      <option value="" disabled>
                        Aucun produit
                      </option>
                    ) : (
                      produitOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))
                    )}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12} md={6} lg={4}>
                <Form.Group controlId="filter_mois">
                  <Form.Label>Mois</Form.Label>
                  <Form.Select
                    value={selectedMois}
                    onChange={(e) => setSelectedMois(e.target.value)}
                    disabled={isLoading}
                  >
                    <option value="">Tous les mois</option>
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={12} md={6} lg={4}>
                <Form.Group controlId="filter_critical_level">
                  <Form.Label>Niveau critique</Form.Label>
                  <Form.Select
                    value={criticalFilter}
                    onChange={(e) =>
                      setCriticalFilter(e.target.value as "" | "red" | "yellow")
                    }
                    disabled={isLoading}
                  >
                    <option value="">Tous</option>
                    <option value="red">Critique (rouge)</option>
                    <option value="yellow">Prévision (jaune)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Row className="g-3 mb-3">
              <Col xs={12} md={6}>
                <Card className="h-100">
                  <Card.Body>
                    <div className="text-muted small">A commander (alerte)</div>
                    <div className="fs-3 fw-semibold">
                      {visibleAlertProducts.length}
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
            {isLoading ? (
              <div className="d-flex align-items-center gap-2">
                <Spinner animation="border" size="sm" />
                <span>Chargement...</span>
              </div>
            ) : (
              <Table responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th>Produit</th>
                    {filteredMonths.map((m) => (
                      <th key={m.value}>{m.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredTableRows.length === 0 ? (
                    <tr>
                      <td colSpan={1 + filteredMonths.length} className="text-muted">
                        Aucune donnee
                      </td>
                    </tr>
                  ) : (
                    filteredTableRows.map((item) => {
                      const key =
                        typeof item.produitId === "number"
                          ? `id:${item.produitId}`
                          : `name:${item.produit}`;
                      const status = rowStatus.get(key);
                      const rowClass = status?.isInProgress
                        ? "table-light"
                        : status?.isRed
                        ? "table-danger"
                        : status?.isYellow
                        ? "table-warning"
                        : "";
                      return (
                      <tr key={key} className={rowClass}>
                        <td className="fw-semibold">
                          <div className="d-flex align-items-center gap-2">
                            <span>{item.produit}</span>
                            {status?.isRed && (
                              <span className="text-danger" title="Critique">
                                <i className="fe fe-alert-triangle" />
                              </span>
                            )}
                            {status?.isYellow && (
                              <span className="text-warning" title="Prévision">
                                <i className="fe fe-alert-circle" />
                              </span>
                            )}
                            {status?.isInProgress && (
                              <span className="text-muted" title="Commande en cours">
                                <i className="fe fe-truck" />
                              </span>
                            )}
                            {status?.isRed && (
                              <Link
                                to={`/pages/commandes?produit_nom=${encodeURIComponent(
                                  item.produit
                                )}`}
                                className="btn btn-sm btn-outline-danger ms-2"
                              >
                                Restock
                              </Link>
                            )}
                          </div>
                          {status?.isInProgress && (
                            <div className="text-muted small mt-1">
                              Statut : commande en cours
                            </div>
                          )}
                          {status?.isYellow && (() => {
                            const forecast = forecastAlerts.find(
                              (f) => f.key.toLowerCase() === key.toLowerCase()
                            );
                            if (!forecast) return null;
                            return (
                              <div className="text-muted small mt-1 text-decoration-underline">
                                Rupture prévue en{" "}
                                {MONTHS[
                                  forecast.forecastMonthIndex
                                ]?.label.toLowerCase()}{" "}
                                {forecast.forecastYear} — il est recommandé de
                                passer une commande.
                              </div>
                            );
                          })()}
                        </td>
                        {filteredMonths.map((m) => {
                          const cellValue = item.byMois[m.value] ?? "";
                          return (
                            <td key={m.value} className={getCellClass(cellValue)}>
                              {cellValue}
                            </td>
                          );
                        })}
                      </tr>
                    )})
                  )}
                </tbody>
              </Table>
            )}
          </Card.Body>
        </Card>
      </Col>
    </Row>
  );
};

export default Dashboard;



