<<<<<<< HEAD
# bnpl-miniproject
=======
# BNPL Mini Project — Buy Now, Pay Later Platform

Plateforme de paiement en plusieurs fois avec scoring de crédit interne.

## Architecture

- API REST Express pour la gestion des transactions BNPL
- PostgreSQL pour la persistance
- Moteur de scoring interne pour la décision crédit
- Service de paiement simulé avec gestion des erreurs et idempotency

Stack : **Node.js 20 · Express · PostgreSQL · Next.js 14 (TypeScript)**

---

## Prérequis

Assure-toi d'avoir installé sur ta machine :

- [Node.js 20+](https://nodejs.org)
- [PostgreSQL 14+](https://www.postgresql.org/download/)

---

## Lancer le projet en 5 minutes

### Étape 1 — Cloner le projet

```bash
git clone <url-du-repo>
cd bnpl-miniproject
```

---

### Étape 2 — Créer la base de données PostgreSQL

Ouvre un terminal et connecte-toi à PostgreSQL :

```bash
psql -U postgres
```

Crée la base de données :

```sql
CREATE DATABASE bnpl;
\q
```

---

### Étape 3 — Lancer les migrations SQL

Depuis la racine du projet :

```bash
psql -U postgres -d bnpl -f backend/migrations/001_init.sql
```

Cette commande crée les 3 tables et insère deux clients de test :

| ID                                     | Nom               | KYC          | Revenu    | Emploi    |
| -------------------------------------- | ----------------- | ------------ | --------- | --------- |
| `a1b2c3d4-0000-0000-0000-000000000001` | Yassine El Fassi  | ✅ validated | 8 000 MAD | salaried  |
| `a1b2c3d4-0000-0000-0000-000000000002` | Karim Benchekroun | ❌ pending   | 4 000 MAD | freelance |

---

### Étape 4 — Configurer le Backend

```bash
cd backend
npm install
cp .env.example .env
```

Ouvre le fichier `.env` et remplis les variables :

```env
DATABASE_URL=postgresql://postgres:ton_mot_de_passe@localhost:5432/bnpl
PORT=5000
```

---

### Étape 5 — Lancer le Backend

```bash
node src/server.js
```

Tu dois voir dans le terminal :

```
Server running on port 5000
```

---

### Étape 6 — Configurer et lancer le Frontend

Dans un nouveau terminal :

```bash
cd frontend
npm install
npm run dev
```

Le frontend est accessible sur : http://localhost:3000

## Frontend

### La page `/checkout/confirm` simule un checkout BNPL :

- Déclenche automatiquement une requête vers `/transactions/initiate`
- Affiche le résultat de la transaction :
  - statut de la transaction
  - échéancier des paiements (dates + montants)

## Tester l'API avec Postman

### Cas 1 — Approbation (client valide)

```
POST http://localhost:5000/transactions/initiate
```

Headers :

```
Content-Type: application/json
Idempotency-Key: test-key-001
```

Body :

```json
{
  "customer_id": "a1b2c3d4-0000-0000-0000-000000000001",
  "merchant_id": "marchand-test",
  "amount_ttc_mad": 1500,
  "installments": 3
}
```

Réponse attendue (HTTP 201) :

```json
{
  "transaction_id": "uuid",
  "status": "processing",
  "score": 700,
  "schedule": [
    { "installment_no": 1, "amount_mad": 500, "due_date": "2025-05-17" },
    { "installment_no": 2, "amount_mad": 500, "due_date": "2025-06-16" },
    { "installment_no": 3, "amount_mad": 500, "due_date": "2025-07-16" }
  ]
}
```

---

### Cas 2 — Refus KYC (client pending)

Même requête avec le client Karim :

```json
{
  "customer_id": "a1b2c3d4-0000-0000-0000-000000000002",
  "merchant_id": "marchand-test",
  "amount_ttc_mad": 1500,
  "installments": 3
}
```

Réponse attendue (HTTP 422) :

```json
{
  "error": "CREDIT_DECLINED",
  "reason_code": "KYC_REQUIRED"
}
```

---

### Cas 3 — Idempotency (même clé deux fois)

Renvoie exactement la même requête avec le même `Idempotency-Key` — le serveur retourne la transaction existante sans en créer une nouvelle (HTTP 200).

---

### Cas 4 — Erreur paiement

Le mock payment échoue aléatoirement 5% du temps. En cas d'échec, la réponse est :

```json
{
  "error": "PAYMENT_FAILED",
  "message": "Le service de paiement est indisponible Réessayez."
}
```

Aucune transaction n'est créée en base dans ce cas.

---

## Structure du projet

```
bnpl-exercise/
├── backend/
│   ├── src/
│   │   ├── app.js                    # Express app
│   │   ├── server.js                 # Point d'entrée
│   │   ├── routes/
│   │   │   └── transactions.js       # POST /transactions/initiate
│   │   ├── services/
│   │   │   ├── scoringEngine.js      # Moteur de scoring
│   │   │   ├── mockPaymentService.js # Simulation paiement externe
│   │   │   └── scheduleService.js    # Génération des échéances
│   │   └── models/
│   │       └── db.js                 # Pool PostgreSQL
│   ├── migrations/
│   │   └── 001_init.sql              # Création des tables + données de test
│   ├── .env.example                  # Variables d'environnement
│   └── package.json
├── frontend/
│   └── app/
│       └── checkout/
│           └── confirm/
│               └── page.tsx          # Page affichage échéancier
└── README.md
```

---

## Logique de scoring

Le moteur calcule un score entre 0 et 1000 :

| Critère                     | Points   |
| --------------------------- | -------- |
| Revenu >= 10 000 MAD        | +400 pts |
| Revenu >= 5 000 MAD         | +250 pts |
| Revenu >= 3 000 MAD         | +100 pts |
| Emploi salarié              | +300 pts |
| Emploi freelance            | +150 pts |
| Ratio montant/revenu < 30%  | +300 pts |
| Ratio montant/revenu 30–60% | +150 pts |
| Ratio montant/revenu > 60%  | +0 pts   |

**Blocages immédiats :** KYC non validé · client blacklisté · défaut actif

| Score     | Décision        | Limite         |
| --------- | --------------- | -------------- |
| < 400     | REFUSÉ          | —              |
| 400 – 599 | REFUSÉ (review) | —              |
| 600 – 799 | APPROUVÉ        | max 5 000 MAD  |
| >= 800    | APPROUVÉ        | max 10 000 MAD |

---


## Décisions de conception

- **Idempotency key dans les headers** : utilisation du header `Idempotency-Key` pour garantir qu'une même requête ne crée pas plusieurs transactions.

- **Paiement avant insertion en base** : le service de paiement est appelé avant la création de la transaction pour éviter toute incohérence (aucune transaction n’est enregistrée si le paiement échoue).

- **Séparation des responsabilités** :
  - La route gère les validations métier critiques (KYC, blacklist, défaut actif)
  - Le scoring engine est responsable uniquement du calcul du score et de la décision

- **Gestion des erreurs de paiement** : en cas d’échec du service externe, une réponse HTTP 502 est retournée et aucune donnée n’est persistée.

- **Précision financière** : le calcul des échéances garantit que la somme totale correspond exactement au montant initial, en ajustant la dernière échéance.

- **Idempotency en base** : contrainte `UNIQUE` sur `idempotency_key` pour éviter les duplications même en cas de requêtes concurrentes.
>>>>>>> 3419f92 (first commit)
