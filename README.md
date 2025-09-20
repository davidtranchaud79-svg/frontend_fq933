# Fouquet’s Suite v9.3.3 — Pack complet

PWA multilingue (GitHub Pages) + Backend Apps Script + CSV modèles (Google Sheets).

## 1) Déployer le front (GitHub Pages)

1. Créez un repo **fouquets-suite** puis uploadez tous les fichiers de ce dossier.
2. Activez *Settings → Pages* sur la branche `main` (ou `gh-pages`).  
3. Ouvrez l’URL GitHub Pages fournie.

## 2) Déployer le backend (Apps Script)

1. Dans Google Drive → *Nouveau → Apps Script*.
2. Collez **code.gs** (remplacez tout).  
3. Renseignez `SPREADSHEET_ID` avec l’ID de votre Google Sheet.  
4. `Exécuter → installAll()` (acceptez les autorisations).  
5. *Déployer → Nouveau déploiement → Web app* :
   - Exécuter en tant que : **Moi**
   - Accès : **Tout le monde** (même anonyme)
6. Copiez l’URL `/exec`.

## 3) Préparer le Google Sheet

- Importez les CSV de `/csv` comme nouveaux onglets en conservant **exactement** les noms :  
  `Zones`, `Templates_Journalier`, `Stock_Courant`, `Recettes`, `Recettes_Ingredients`, `Recettes_Categories`.  
- Les feuilles `Mouvements`, `Inventaires`, `Inventaires_Zones`, `Utilisateurs` sont créées par `installAll()`.

## 4) Configurer la PWA

- Ouvrez votre site GitHub Pages → bouton **⚙️ Config**.
- Collez l’URL `/exec` (Apps Script), ajoutez la clé si activée.
- Choisissez la langue et **Enregistrer**.

## 5) Test rapide

- Accueil : KPI + graph.  
- Onglet **Pertes** : enregistrez une perte.  
- Onglet **Journalier** : choisissez un template + quantité.  
- Onglet **Inventaire** : ajoutez des lignes → **Valider zone**.  
- Onglet **Recettes** : filtre *Catégorie*, *Produire*, *Enregistrer prix*.  
- **Rapports** : génère un lien (stub par défaut à étendre).

## Palette & identité

- Bordeaux `#5A0D0D`, Or `#C9A227`, Ivoire `#FFF8E7`.  
- Icônes PWA prêtes (`/icons`).

> Conseil : pour sécuriser l’API, passez `REQUIRE_API_KEY=true` et définissez `API_KEY` dans `code.gs`, puis configurez la même clé dans la PWA.