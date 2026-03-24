import { useEffect, useMemo, useState } from "react";
import { Alert, Card, Col, Row, Spinner, Table } from "react-bootstrap";
import axios from "axios";
import { PageHeading } from "widgets";
import { produitsService, type Produit } from "services/produits";
import { couvertureService, type CouvertureRow } from "services/couverture";
import type { Mois } from "services/ventes";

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

const toAsciiMonthKey = (value: string): string => {
  return value
    .trim()
    .toLowerCase()
    .replace(/\u00e9/g, "e") // �
    .replace(/\u00fb/g, "u") // �
    .replace(/\u00e2/g, "a") // �
    .replace(/\u00f4/g, "o") // �
    .replace(/\u00ef/g, "i") // �
    .replace(/\u00e7/g, "c") // �
    .replace(/\u00c3\u00a9/g, "e") // é
    .replace(/\u00c3\u00bb/g, "u") // û
    .replace(/\u00c3\u00a2/g, "a") // â
    .replace(/\u00c3\u00b4/g, "o") // ô
    .replace(/\u00c3\u00af/g, "i") // ï
    .replace(/\u00c3\u00a7/g, "c"); // ç
};

const MONTH_VALUE_BY_ASCII: Record<string, Mois> = Object.fromEntries(
  MONTHS.map((m) => [toAsciiMonthKey(m.value), m.value])
);

const normalizeMois = (value: unknown): Mois | null => {
  if (typeof value !== "string") return null;
  const key = toAsciiMonthKey(value);
  return MONTH_VALUE_BY_ASCII[key] ?? null;
};

const toNumberOrZero = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
};

const Dashboard = () => {
  const [produits, setProduits] = useState<Produit[]>([]);

  const [rows, setRows] = useState<CouvertureRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadProduits = async () => {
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
      }
    };

    loadProduits();
  }, []);

  useEffect(() => {
    const loadCouverture = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await couvertureService.list();
        setRows(data);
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

    loadCouverture();
  }, []);

  const couvertureByProduit = useMemo(() => {
    const map = new Map<
      string,
      {
        produitNom: string;
        byMois: Partial<Record<Mois, number | null>>;
      }
    >();

    const emptyByMois = (): Partial<Record<Mois, number | null>> => {
      const obj: Partial<Record<Mois, number | null>> = {};
      for (const m of MONTHS) obj[m.value] = 0;
      return obj;
    };

    for (const p of produits) {
      map.set(`id:${p.id}`, {
        produitNom: p.nom_produit,
        byMois: emptyByMois(),
      });
    }

    rows.forEach((row) => {
      const r = row as {
        produit?: { nom_produit?: string };
        produit_id?: number;
        mois?: Mois | string;
        couverture?: number | string | null;
        nom_produit?: string;
      };

      const produitNom =
        r?.nom_produit ||
        r?.produit?.nom_produit ||
        (typeof r?.produit_id === "number"
          ? produits.find((p) => p.id === r.produit_id)?.nom_produit || ""
          : "");
      if (!produitNom) return;
      const key =
        typeof r?.produit_id === "number"
          ? `id:${r.produit_id}`
          : `nom:${produitNom}`;
      if (!map.has(key)) {
        map.set(key, { produitNom, byMois: emptyByMois() });
      }
      const mois = normalizeMois(r?.mois);
      if (mois) {
        map.get(key)!.byMois[mois] = toNumberOrZero(r.couverture);
      }
    });

    const ordered: { produitNom: string; byMois: Partial<Record<Mois, number | null>> }[] =
      [];
    const seen = new Set<string>();
    for (const p of produits) {
      const key = `id:${p.id}`;
      const entry = map.get(key);
      if (entry) {
        ordered.push(entry);
        seen.add(key);
      }
    }
    for (const [key, entry] of map.entries()) {
      if (!seen.has(key)) ordered.push(entry);
    }
    return ordered;
  }, [rows, produits]);

  const couvertureFlat = useMemo(() => {
    const flat: { produit: string; mois: string; couverture: number }[] = [];
    for (const item of couvertureByProduit) {
      for (const m of MONTHS) {
        const value = item.byMois[m.value] ?? 0;
        flat.push({ produit: item.produitNom, mois: m.label, couverture: value });
      }
    }
    return flat;
  }, [couvertureByProduit]);

  useEffect(() => {
    if (couvertureByProduit.length === 0) return;
    console.log("Couvertures (produit x mois):", couvertureByProduit);
    console.log("Couvertures (flat):", couvertureFlat);
  }, [couvertureByProduit, couvertureFlat]);

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Dashboard" />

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
              <Table responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th>Produit</th>
                    {MONTHS.map((m) => (
                      <th key={m.value}>{m.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {couvertureByProduit.length === 0 ? (
                    <tr>
                      <td colSpan={1 + MONTHS.length} className="text-muted">
                        Aucune donnée
                      </td>
                    </tr>
                  ) : (
                    couvertureByProduit.map((item) => (
                      <tr key={item.produitNom}>
                        <td className="fw-semibold">{item.produitNom}</td>
                        {MONTHS.map((m) => (
                          <td key={m.value}>
                            {item.byMois[m.value] ?? "—"}
                          </td>
                        ))}
                      </tr>
                    ))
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

