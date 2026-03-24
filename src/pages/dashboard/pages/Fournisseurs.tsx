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
import { PageHeading } from "widgets";
import {
  fournisseursService,
  type Fournisseur,
  type FournisseurCreateRequest,
} from "services/fournisseurs";
import { getValidationErrorMessageFr } from "utils/validation";

type FormState = {
  nom_fournisseur: string;
  email: string;
  telephone: string;
  adresse: string;
  ice: string;
  if: string;
};

const defaultForm: FormState = {
  nom_fournisseur: "",
  email: "",
  telephone: "",
  adresse: "",
  ice: "",
  if: "",
};

const PAGE_SIZE = 10;

const Fournisseurs = () => {
  const [items, setItems] = useState<Fournisseur[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Fournisseur | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const refresh = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const list = await fournisseursService.list();
      setItems(list);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const validationMessage = getValidationErrorMessageFr(err);
        if (validationMessage) {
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((f) =>
      f.nom_fournisseur.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const openCreate = () => {
    setEditing(null);
    setForm(defaultForm);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const openEdit = (f: Fournisseur) => {
    setEditing(f);
    setForm({
      nom_fournisseur: f.nom_fournisseur || "",
      email: f.email || "",
      telephone: f.telephone || "",
      adresse: f.adresse || "",
      ice: f.ice || "",
      if: f.if || "",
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
      const payload: FournisseurCreateRequest = {
        nom_fournisseur: form.nom_fournisseur.trim(),
        email: form.email.trim() ? form.email.trim() : null,
        telephone: form.telephone.trim() ? form.telephone.trim() : null,
        adresse: form.adresse.trim() ? form.adresse.trim() : null,
        ice: form.ice.trim() ? form.ice.trim() : null,
        if: form.if.trim() ? form.if.trim() : null,
      };

      if (!payload.nom_fournisseur) {
        setSaveError("Nom fournisseur est requis");
        return;
      }

      if (editing) {
        await fournisseursService.update(editing.id, payload);
      } else {
        await fournisseursService.create(payload);
      }

      setIsModalOpen(false);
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

  const handleArchive = async (f: Fournisseur) => {
    const ok = window.confirm(
      `Archiver le fournisseur "${f.nom_fournisseur}" ?`
    );
    if (!ok) return;

    try {
      await fournisseursService.archive(f.id);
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
        <PageHeading heading="Fournisseurs" />

        <Card className="mb-4">
          <Card.Body>
            <Row className="g-2 align-items-center">
              <Col md={6}>
                <Form.Control
                  placeholder="Rechercher par nom fournisseur..."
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
                      <th>Email</th>
                      <th>Téléphone</th>
                      <th>Adresse</th>
                      <th>ICE</th>
                      <th>IF</th>
                      <th style={{ width: 180 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-muted">
                          Aucun fournisseur
                        </td>
                      </tr>
                    ) : (
                      paged.map((f) => (
                        <tr key={f.id}>
                          <td>{f.id}</td>
                          <td>{f.nom_fournisseur}</td>
                          <td className="text-muted">{f.email || ""}</td>
                          <td className="text-muted">{f.telephone || ""}</td>
                          <td className="text-muted">{f.adresse || ""}</td>
                          <td className="text-muted">{f.ice || ""}</td>
                          <td className="text-muted">{f.if || ""}</td>
                          <td>
                            <div className="d-flex gap-2">
                              <Button
                                size="sm"
                                variant="outline-primary"
                                onClick={() => openEdit(f)}
                              >
                                Modifier
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-danger"
                                onClick={() => handleArchive(f)}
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
                    {filtered.length} fournisseur(s) — Page {currentPage} /{" "}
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
            {editing ? "Modifier fournisseur" : "Ajouter fournisseur"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}

          <Form.Group className="mb-3" controlId="nom_fournisseur">
            <Form.Label>Nom fournisseur</Form.Label>
            <Form.Control
              value={form.nom_fournisseur}
              onChange={(e) =>
                setForm((s) => ({ ...s, nom_fournisseur: e.target.value }))
              }
              disabled={isSaving}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="email">
            <Form.Label>Email</Form.Label>
            <Form.Control
              type="email"
              value={form.email}
              onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
              disabled={isSaving}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="telephone">
            <Form.Label>Téléphone</Form.Label>
            <Form.Control
              value={form.telephone}
              onChange={(e) =>
                setForm((s) => ({ ...s, telephone: e.target.value }))
              }
              disabled={isSaving}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="adresse">
            <Form.Label>Adresse</Form.Label>
            <Form.Control
              value={form.adresse}
              onChange={(e) =>
                setForm((s) => ({ ...s, adresse: e.target.value }))
              }
              disabled={isSaving}
              required
            />
          </Form.Group>

          <Row>
            <Col md={6}>
              <Form.Group className="mb-3" controlId="ice">
                <Form.Label>ICE</Form.Label>
                <Form.Control
                  value={form.ice}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, ice: e.target.value }))
                  }
                  disabled={isSaving}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-0" controlId="if">
                <Form.Label>IF</Form.Label>
                <Form.Control
                  value={form.if}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, if: e.target.value }))
                  }
                  disabled={isSaving}
                  required
                />
              </Form.Group>
            </Col>
          </Row>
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

export default Fournisseurs;
