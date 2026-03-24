import { useState } from "react";
import { Alert, Button, Form, Modal } from "react-bootstrap";
import axios from "axios";
import { useAuthUser } from "hooks/useAuthUser";
import { usersService } from "services/users";
import { getValidationErrorMessageFr } from "utils/validation";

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

interface AddUserButtonProps {
  wrapperClassName?: string;
  buttonClassName?: string;
  size?: "sm" | "lg";
}

export const AddUserButton: React.FC<AddUserButtonProps> = ({
  wrapperClassName,
  buttonClassName,
  size = "sm",
}) => {
  const user = useAuthUser();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);

  const role =
    user &&
    typeof user === "object" &&
    "role" in user &&
    typeof (user as { role?: unknown }).role === "string"
      ? (user as { role: string }).role
      : null;

  if (role !== "admin") {
    return null;
  }

  const openModal = () => {
    setForm(defaultForm);
    setSaveError(null);
    setIsOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsOpen(false);
  };

  const handleSave = async () => {
    setSaveError(null);

    const payload = {
      nom_complet: form.nom_complet.trim(),
      email: form.email.trim(),
      password: form.password,
      role: form.role.trim() ? form.role.trim() : undefined,
    };

    if (!payload.nom_complet) {
      setSaveError("Nom complet est requis");
      return;
    }
    if (!payload.email) {
      setSaveError("Email est requis");
      return;
    }
    if (!payload.password) {
      setSaveError("Mot de passe est requis");
      return;
    }

    setIsSaving(true);
    try {
      await usersService.create(payload);
      setIsOpen(false);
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

  return (
    <>
      <li className={wrapperClassName || "nav-item me-2"}>
        <Button
          size={size}
          className={buttonClassName || "d-inline-flex align-items-center"}
          onClick={openModal}
        >
          <i className="fe fe-user-plus me-1"></i>
          Ajouter utilisateur
        </Button>
      </li>

      <Modal show={isOpen} onHide={closeModal} centered>
        <Modal.Header closeButton={!isSaving}>
          <Modal.Title>Ajouter utilisateur</Modal.Title>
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
            <Form.Label>Mot de passe</Form.Label>
            <Form.Control
              type="password"
              value={form.password}
              onChange={(e) =>
                setForm((s) => ({ ...s, password: e.target.value }))
              }
              disabled={isSaving}
              required
            />
          </Form.Group>

          <Form.Group className="mb-0" controlId="role">
            <Form.Label>Rôle</Form.Label>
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
    </>
  );
};
