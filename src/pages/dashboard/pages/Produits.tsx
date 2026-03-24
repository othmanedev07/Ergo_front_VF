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
import { PageHeading } from "widgets";
import axios from "axios";
import {
  produitsService,
  type Produit,
  type ProduitActive,
} from "services/produits";
import { getValidationErrorMessageFr } from "utils/validation";

type FormState = {
  nom_produit: string;
  description: string;
  composant: string;
  active: ProduitActive;
};

const defaultForm: FormState = {
  nom_produit: "",
  description: "",
  composant: "",
  active: "oui",
};

const PAGE_SIZE = 10;

const Produits = () => {
  const [items, setItems] = useState<Produit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Produit | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const refresh = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const list = await produitsService.list();
      setItems(list);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          (err.response?.data &&
            typeof err.response.data === "object" &&
            err.response.data !== null &&
            "message" in err.response.data &&
            typeof (err.response.data as { message?: unknown }).message ===
              "string" &&
            (err.response.data as { message: string }).message) ||
            err.message ||
            "Erreur de chargement"
        );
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) => p.nom_produit.toLowerCase().includes(q));
  }, [items, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const openCreate = () => {
    setEditing(null);
    setForm(defaultForm);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const openEdit = (p: Produit) => {
    setEditing(p);
    setForm({
      nom_produit: p.nom_produit || "",
      description: p.description || "",
      composant: p.composant || "",
      active: p.active,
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
      const payload = {
        nom_produit: form.nom_produit.trim(),
        active: form.active,
        description: form.description.trim() ? form.description.trim() : null,
        composant: form.composant.trim() ? form.composant.trim() : null,
      };

      if (!payload.nom_produit) {
        setSaveError("Nom produit est requis");
        return;
      }

      if (editing) {
        await produitsService.update(editing.id, payload);
      } else {
        await produitsService.create(payload);
      }

      setIsModalOpen(false);
      await refresh();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const validationMessage = getValidationErrorMessageFr(err);
        if (validationMessage) {
          if (/taille de lot/i.test(validationMessage)) {
            setSaveError("Erreur de validation");
            return;
          }
          setSaveError(validationMessage);
          return;
        }

        const data = err.response?.data;
        const apiMessage =
          typeof data === "object" &&
          data !== null &&
          "message" in data &&
          typeof (data as { message?: unknown }).message === "string"
            ? (data as { message: string }).message
            : null;
        setSaveError(apiMessage || err.message || "Erreur");
      } else if (err instanceof Error) {
        setSaveError(err.message);
      } else {
        setSaveError("Erreur");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleArchive = async (p: Produit) => {
    const ok = window.confirm(
      `Archiver le produit "${p.nom_produit}" (active=non) ?`
    );
    if (!ok) return;

    try {
      await produitsService.archive(p.id);
      await refresh();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.message || "Erreur archivage");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Erreur archivage");
      }
    }
  };

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Produits" />

        <Card className="mb-4">
          <Card.Body>
            <Row className="g-2 align-items-center">
              <Col md={6}>
                <Form.Control
                  placeholder="Rechercher par nom..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </Col>
              <Col md="auto" className="ms-md-auto">
                <Button onClick={openCreate}>Ajouter</Button>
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
                      <th>Nom</th>
                      <th>Description</th>
                      <th>Composant</th>
                      <th style={{ width: 100 }}>Active</th>
                      <th style={{ width: 180 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Aucun produit
                        </td>
                      </tr>
                    ) : (
                      paged.map((p) => (
                        <tr key={p.id}>
                          <td>{p.id}</td>
                          <td>{p.nom_produit}</td>
                          <td className="text-muted">{p.description || ""}</td>
                          <td className="text-muted">{p.composant || ""}</td>
                          <td>{p.active}</td>
                          <td>
                            <div className="d-flex gap-2">
                              <Button
                                size="sm"
                                variant="outline-primary"
                                onClick={() => openEdit(p)}
                              >
                                Modifier
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-danger"
                                onClick={() => handleArchive(p)}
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

                <div className="d-flex justify-content-between align-items-center">
                  <div className="text-muted">
                    {filtered.length} produit(s) — Page {currentPage} /{" "}
                    {totalPages}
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
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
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
            {editing ? "Modifier produit" : "Ajouter produit"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}

          <Form.Group className="mb-3" controlId="nom_produit">
            <Form.Label>Nom produit</Form.Label>
            <Form.Control
              value={form.nom_produit}
              onChange={(e) =>
                setForm((s) => ({ ...s, nom_produit: e.target.value }))
              }
              disabled={isSaving}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="active">
            <Form.Label>Active</Form.Label>
            <Form.Select
              value={form.active}
              onChange={(e) =>
                setForm((s) => ({ ...s, active: e.target.value as ProduitActive }))
              }
              disabled={isSaving}
            >
              <option value="oui">oui</option>
              <option value="non">non</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3" controlId="composant">
            <Form.Label>Composant</Form.Label>
            <Form.Control
              value={form.composant}
              onChange={(e) =>
                setForm((s) => ({ ...s, composant: e.target.value }))
              }
              disabled={isSaving}
            />
          </Form.Group>

          <Form.Group className="mb-0" controlId="description">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((s) => ({ ...s, description: e.target.value }))
              }
              disabled={isSaving}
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

export default Produits;
