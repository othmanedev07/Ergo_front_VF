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
import { PageHeading } from "widgets";
import { usersService, type User, type UserUpdateRequest } from "services/users";
import { getValidationErrorMessageFr } from "utils/validation";
import { useAuthUser } from "hooks/useAuthUser";

type FormState = {
  nom_complet: string;
  email: string;
  password: string;
  role: string;
};

const defaultForm: FormState = {
  nom_complet: "",
  email: "",
  password: "",
  role: "user",
};

const Users = () => {
  const authUser = useAuthUser();
  const role =
    authUser &&
    typeof authUser === "object" &&
    "role" in authUser &&
    typeof (authUser as { role?: unknown }).role === "string"
      ? (authUser as { role: string }).role
      : null;

  const [items, setItems] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const refresh = async () => {
    if (role !== "admin") return;
    setError(null);
    setIsLoading(true);
    try {
      const list = await usersService.list();
      setItems(list);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const validationMessage = getValidationErrorMessageFr(err);
        if (validationMessage) {
          setError(validationMessage);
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
  }, [role]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((u) => {
      return (
        u.nom_complet.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [items, query]);

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({
      nom_complet: u.nom_complet || "",
      email: u.email || "",
      password: "",
      role: u.role || "user",
    });
    setSaveError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
  };

  const handleSave = async () => {
    if (!editing) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const payload: UserUpdateRequest = {
        nom_complet: form.nom_complet.trim() || undefined,
        email: form.email.trim() || undefined,
        role: form.role.trim() || undefined,
      };
      if (form.password.trim()) {
        payload.password = form.password;
      }

      await usersService.update(editing.id, payload);
      setIsModalOpen(false);
      await refresh();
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

  const handleDelete = async (u: User) => {
    const ok = window.confirm(`Supprimer l'utilisateur \"${u.nom_complet}\" ?`);
    if (!ok) return;
    try {
      await usersService.remove(u.id);
      await refresh();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.message || "Erreur suppression");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Erreur suppression");
      }
    }
  };

  if (role !== "admin") {
    return (
      <Row className="p-6">
        <Col xs={12}>
          <PageHeading heading="Utilisateurs" />
          <Alert variant="warning">
            Acces reserve aux administrateurs.
          </Alert>
        </Col>
      </Row>
    );
  }

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Utilisateurs" />

        <Card className="mb-4">
          <Card.Body>
            <Row className="g-2 align-items-center">
              <Col md={6}>
                <Form.Control
                  placeholder="Rechercher par nom, email ou role..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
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
              <Table responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th style={{ width: 80 }}>ID</th>
                    <th>Nom complet</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Statut</th>
                    <th style={{ width: 180 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted">
                        Aucun utilisateur
                      </td>
                    </tr>
                  ) : (
                    filtered.map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>{u.nom_complet}</td>
                        <td className="text-muted">{u.email}</td>
                        <td>{u.role}</td>
                        <td>
                          {u.archived_at ? (
                            <Badge bg="secondary">Archive</Badge>
                          ) : (
                            <Badge bg="success">Actif</Badge>
                          )}
                        </td>
                        <td>
                          <div className="d-flex gap-2">
                            <Button
                              size="sm"
                              variant="outline-primary"
                              onClick={() => openEdit(u)}
                            >
                              Modifier
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() => handleDelete(u)}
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
            )}
          </Card.Body>
        </Card>
      </Col>

      <Modal show={isModalOpen} onHide={closeModal} centered>
        <Modal.Header closeButton={!isSaving}>
          <Modal.Title>Modifier utilisateur</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}

          <Form.Group className="mb-3" controlId="nom_complet">
            <Form.Label>Nom complet</Form.Label>
            <Form.Control
              value={form.nom_complet}
              onChange={(e) =>
                setForm((s) => ({ ...s, nom_complet: e.target.value }))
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

          <Form.Group className="mb-3" controlId="password">
            <Form.Label>Nouveau mot de passe</Form.Label>
            <Form.Control
              type="password"
              value={form.password}
              onChange={(e) =>
                setForm((s) => ({ ...s, password: e.target.value }))
              }
              disabled={isSaving}
              placeholder="Laisser vide pour ne pas changer"
            />
          </Form.Group>

          <Form.Group className="mb-0" controlId="role">
            <Form.Label>Role</Form.Label>
            <Form.Control
              value={form.role}
              onChange={(e) => setForm((s) => ({ ...s, role: e.target.value }))}
              disabled={isSaving}
              placeholder="user, admin, comptable..."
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

export default Users;
