import axios from "axios";

const getAttributeLabelFr = (raw: string) => {
  const key = raw
    .toLowerCase()
    .trim()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ");
  const keyNoSpaces = key.replace(/\s+/g, "");

  const map: Record<string, string> = {
    id: "identifiant",
    annee: "annee",
    mois: "mois",
    lot: "lot",
    unite: "unite",
    montant: "montant",
    total: "total",
    produit: "produit",
    "produit id": "produit",
    produit_id: "produit",
    fournisseur: "fournisseur",
    "fournisseur id": "fournisseur",
    fournisseur_id: "fournisseur",
    "purchase order id": "bon de commande",
    purchaseorderid: "bon de commande",
    purchase_order_id: "bon de commande",
    "date reception": "date de reception",
    date_reception: "date de reception",
    "date livraison": "date de livraison",
    date_livraison: "date de livraison",
    "date commande": "date de commande",
    date_commande: "date de commande",
    "reception quantite": "quantite receptionnee",
    reception_quantite: "quantite receptionnee",
    quantite: "quantite",
    "quantite commandee": "quantite commandee",
    quantite_commandee: "quantite commandee",
    "lot size": "taille de lot",
    lotsize: "taille de lot",
    lot_size: "taille de lot",
    "numero livraison": "numero de livraison",
    numero_livraison: "numero de livraison",
    "expiry date": "date d'expiration",
    expirydate: "date d'expiration",
    expiry_date: "date d'expiration",
    nom_produit: "nom produit",
    nom_fournisseur: "nom fournisseur",
    description: "description",
    composant: "composant",
    email: "email",
    telephone: "telephone",
    adresse: "adresse",
    ice: "ice",
    if: "if",
    mvm_theorique: "mvm theorique",
    mvm_reel: "mvm reel",
  };

  return map[key] ?? map[keyNoSpaces] ?? raw;
};

export const translateValidationMessageToFr = (message: string) => {
  const trimmed = message.trim();

  if (/^SQLSTATE\[22003\]: Numeric value out of range/i.test(trimmed)) {
    return "Valeur num\u00e9rique trop grande pour ce champ.";
  }

  if (/^The given data was invalid\.$/i.test(trimmed)) {
    return "Les donnees envoyees ne sont pas valides.";
  }

  if (
    /^Expiry date does not match existing lot expiry date\.$/i.test(trimmed) ||
    /^The expiry date does not match existing lot expiry date\.$/i.test(trimmed)
  ) {
    return "La date d'expiration ne correspond pas a celle du lot existant.";
  }

  const selectedInvalid = trimmed.match(/^The selected (.+?) is invalid\.$/i);
  if (selectedInvalid) {
    const attr = getAttributeLabelFr(selectedInvalid[1]);
    return `Le champ ${attr} selectionne est invalide.`;
  }

  const required = trimmed.match(/^The (.+?) field is required\.$/i);
  if (required) {
    const attr = getAttributeLabelFr(required[1]);
    return `Le champ ${attr} est obligatoire.`;
  }

  const integer = trimmed.match(/^The (.+?) must be an integer\.$/i);
  if (integer) {
    const attr = getAttributeLabelFr(integer[1]);
    return `Le champ ${attr} doit etre un entier.`;
  }

  const numeric = trimmed.match(/^The (.+?) must be a number\.$/i);
  if (numeric) {
    const attr = getAttributeLabelFr(numeric[1]);
    return `Le champ ${attr} doit etre un nombre.`;
  }

  const date = trimmed.match(/^The (.+?) is not a valid date\.$/i);
  if (date) {
    const attr = getAttributeLabelFr(date[1]);
    return `Le champ ${attr} doit etre une date valide.`;
  }

  const min = trimmed.match(/^The (.+?) must be at least (.+?)\.$/i);
  if (min) {
    const attr = getAttributeLabelFr(min[1]);
    return `Le champ ${attr} doit etre au minimum ${min[2]}.`;
  }

  const max = trimmed.match(/^The (.+?) may not be greater than (.+?)\.$/i);
  if (max) {
    const attr = getAttributeLabelFr(max[1]);
    return `Le champ ${attr} ne peut pas depasser ${max[2]}.`;
  }

  const taken = trimmed.match(/^The (.+?) has already been taken\.$/i);
  if (taken) {
    const attr = getAttributeLabelFr(taken[1]);
    return `Le champ ${attr} est deja utilise.`;
  }

  return message;
};

export const getValidationErrorMessageFr = (err: unknown): string | null => {
  if (!axios.isAxiosError(err)) return null;
  if (err.response?.status !== 422) return null;

  const data = err.response?.data;
  const apiMessage =
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof (data as { message?: unknown }).message === "string"
      ? (data as { message: string }).message
      : null;

  const errors =
    typeof data === "object" &&
    data !== null &&
    "errors" in data &&
    typeof (data as { errors?: unknown }).errors === "object" &&
    (data as { errors?: unknown }).errors !== null
      ? (data as { errors: Record<string, unknown> }).errors
      : null;

  const first =
    errors &&
    Object.values(errors)
      .flatMap((v) => (Array.isArray(v) ? v : []))
      .find((v) => typeof v === "string");

  if (first) {
    return `Erreur de validation : ${translateValidationMessageToFr(first)}`;
  }

  if (apiMessage) {
    return `Erreur de validation : ${translateValidationMessageToFr(apiMessage)}`;
  }

  return "Erreur de validation";
};
