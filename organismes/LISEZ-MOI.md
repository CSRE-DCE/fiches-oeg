# Une application par organisme

L'application Fiches terrain est **commune** à l'Office de l'Eau et à ses prestataires : mêmes fiches, mêmes contrôles,
même CRT, même synchronisation. Chaque organisme a seulement **son habillage** (couleurs, police, logo, nom), rangé
dans son dossier `organismes/<code>/`. Le reste de l'application n'est jamais modifié par un prestataire.

## Adresses à donner aux agents

| Organisme | Adresse (à ouvrir puis « Ajouter à l'écran d'accueil ») |
|---|---|
| Office de l'Eau | `…/fiches-oeg/` (inchangée) |
| HYDRECO | `…/fiches-oeg/organismes/hydreco/` |
| NBC | `…/fiches-oeg/organismes/nbc/` |
| DGTM | `…/fiches-oeg/organismes/dgtm/` |

La tablette retient l'organisme. Pour revenir à l'application OEG : `…/fiches-oeg/?org=oeg`.

## Ce que le prestataire fournit (dans son seul dossier)

- `theme.css` : ses couleurs (codes hexadécimaux) et, s'il le souhaite, sa police. Valeurs de départ = charte OEG.
- `logo.png` : son logo pour l'en-tête (fond clair, environ 200 × 200 px). Sans ce fichier, le logo OEG reste.
- `organisme.json` : nom affiché, titre de la fenêtre, organisme proposé par défaut dans la fiche.
- `manifest.json` : nom de l'application installée.

La **fiche imprimée et le CRT restent à la charte OEG** (documents remis au maître d'ouvrage).

## Mettre à jour sur GitHub

1. Modifier uniquement les fichiers de `organismes/<code>/` (crayon « Edit » ou « Add file → Upload files »).
2. Enregistrer sur une **nouvelle branche**, ouvrir une **pull request**.
3. L'Office de l'Eau vérifie et fusionne. La mise en ligne est automatique (environ 1 minute).

Les changements dans `organismes/<code>/` ne demandent pas de changer le numéro de version : les tablettes chargent la
charte à jour à la prochaine ouverture avec connexion.

## Ajouter un organisme

Copier `organismes/_modele/` sous un nouveau nom (ex. `organismes/nouveau/`), remplir ses fichiers, ajouter
`index.html` (copier celui d'un autre organisme et remplacer le code), puis ajouter le code à la liste `ORGANISMES`
en tête de `organismes/organisme.js` (cette dernière étape relève de l'Office de l'Eau).
