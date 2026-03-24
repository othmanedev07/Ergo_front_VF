import { useEffect, useMemo, useState } from "react";
import { Alert, Card, Col, Row, Spinner, Table } from "react-bootstrap";
import axios from "axios";
import { PageHeading } from "widgets";

type CouvertureRow = {
  nom_produit?: string;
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

const Couvertures = () => {
  const [rows, setRows] = useState<CouvertureRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem("auth_token");
        const res = await axios.get("http://127.0.0.1:8000/api/couvertures", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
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

  const tableRows = useMemo(() => {
    const byProduit = new Map<string, Partial<Record<string, number | null>>>();
    for (const r of rows) {
      const produit = r.nom_produit?.trim();
      const moisRaw = r.mois?.trim().toLowerCase();
      if (!produit || !moisRaw) continue;

      const moisKey = moisRaw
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

      if (!byProduit.has(produit)) byProduit.set(produit, {});
      if (r.couverture !== null && r.couverture !== undefined && r.couverture !== "") {
        byProduit.get(produit)![moisKey] = Number(r.couverture);
      }
    }
    return Array.from(byProduit.entries()).map(([produit, byMois]) => ({
      produit,
      byMois,
    }));
  }, [rows]);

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
                  {tableRows.length === 0 ? (
                    <tr>
                      <td colSpan={1 + MONTHS.length} className="text-muted">
                        Aucune donnee
                      </td>
                    </tr>
                  ) : (
                    tableRows.map((item) => (
                      <tr key={item.produit}>
                        <td className="fw-semibold">{item.produit}</td>
                        {MONTHS.map((m) => (
                          <td key={m.value}>{item.byMois[m.value] ?? ""}</td>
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

export default Couvertures;