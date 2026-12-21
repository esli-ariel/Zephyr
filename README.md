# 🌪️ Zéphyr

## Version 0.9.1 — comptes, modèle de secours et CI — 19 novembre 2026

Les anciens comptes ne sont plus bloqués par la confirmation d'adresse obligatoire, et une inscription ne révèle plus si une adresse existe (ADR-028). Un **modèle de secours** (`OPENROUTER_FALLBACK_MODELS`, par défaut `openrouter/free` dans `.env.example`) prend le relais si le modèle principal est indisponible ou limité. Un format IA invalide est retenté une fois. La CI vérifie la syntaxe de l'interface, les tests Python et Node, les fichiers référencés par `index.html` et la cohérence de la version.

## Version 0.9.0 — globe, mascotte et confort quotidien — 19 novembre 2026

Le nuage devient un **globe de points relié en réseau** (impulsions lumineuses, neurones qui s'allument en réflexion, anneaux sonores en réponse) et l'avatar est remplacé par la **mascotte « bonhomme de mots »**, avec le chapeau et les lettres de la langue apprise. Nouveau logo, système de design (`theme.css`, police Inter locale), navigation mobile, onboarding, série de jours locale, sous-titres, sons et réduction des animations. Accessibilité : texte minimum 12 px, contrastes AA, titre principal. Les 15 objets en points et le buste sont retirés ; voir [PRESENCE](docs/PRESENCE.md).

## Version 0.8.9 — présence holographique

Objets sans textures : 15 silhouettes en points lumineux, contours renforcés et rotation douce. Avatar humanoïde redessiné en buste continu avec visage en lignes, maillage et particules ; bouche animée par la voix. Choix Points / Avatar mémorisé, phrases d’accueil conservées et aucune interaction souris/toucher sur les points. [Guide de présence](docs/PRESENCE.md). Validation : 293 Python et 40 Node réussis (2 avertissements existants). Serveur local : `/ui/`, API et OpenAPI annoncent 0.8.9.


Assistant d’apprentissage des langues. La version **0.9.0** fournit un
prototype backend Python/FastAPI : conversation avec OpenRouter, profil apprenant,
évaluation adaptative CECRL, leçons, exercices, correction, vocabulaire,
grammaire, recommandations et plans personnalisés.

## Démarrage local

Python 3.12, depuis la racine du dépôt :

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
cp backend/.env.example backend/.env
cd backend
python -m uvicorn app.main:app --reload
```

Renseigner `OPENROUTER_API_KEY` et `OPENROUTER_MODEL` dans `backend/.env` (et, au choix, `OPENROUTER_FALLBACK_MODELS=openrouter/free` : modèle gratuit de secours, quotas gratuits limités)
pour les conversations, la génération et les corrections ouvertes.
Si une variable `DEBUG` existe déjà dans le terminal, elle doit contenir un
booléen (`true` ou `false`) : les variables du terminal priment sur `.env`.

Interface locale : `http://127.0.0.1:8000/ui/` ; API : `http://127.0.0.1:8000` ; documentation interactive :
`http://127.0.0.1:8000/docs`.

## Tests

Depuis la racine, environnement virtuel activé :

```bash
python -m pytest -q
```

Les tests isolent la configuration et bloquent les appels réels à OpenRouter.
Une configuration GitHub Actions exécute la même suite sous Python 3.12.

## Comptes et sélection de l’apprenant

Les comptes sont activés par défaut. Ouvrir `/ui/`, cliquer **Créer un compte**,
puis renseigner prénom, e-mail et phrase secrète de 8 à 128 caractères. La session
est conservée dans un cookie HttpOnly ; **Mon compte** permet de se déconnecter.
Le serveur rattache chaque profil à son compte et refuse l’accès aux autres profils.

Pour un client API, commencer par `/api/auth/register` ou `/api/auth/login`, conserver
les cookies du client et reprendre le `learner_id` renvoyé. Les opérations pédagogiques
exigent `X-Learner-ID` ; les mutations exigent aussi `X-Zephyr-Request: 1`. `/docs`
propose ces champs. `/`, `/health`, `/ui/`, `/docs` et `/openapi.json` restent publics.

`POST /api/learners` crée un profil supplémentaire uniquement pour le compte connecté.
Un UUID absent/mal formé donne `400`, un profil inconnu ou appartenant à un autre
compte `404`, et une session absente/expirée `401`. Les états restent séparés et
les opérations sont sérialisées par apprenant, dans un seul processus API.

Les anciens profils locaux sont conservés sans attribution automatique. Une commande
locale permet de les rattacher après inscription. Les comptes sont propres à cette
installation ; confirmation d’adresse et réinitialisation par e-mail sont disponibles si un serveur SMTP est configuré (désactivées par défaut).
Voir [comptes, API et récupération des anciens profils](docs/ACCOUNTS.md).

## Parcours pédagogique

Avec une session connectée, `X-Learner-ID` et le marqueur de mutation requis :

1. Définir langue et niveau avec `PUT /api/learner/profile`, ou effectuer
   l’évaluation via `/api/assessment/*`.
2. Générer des exercices avec `POST /api/learning/exercises`.
3. Soumettre `{"answer": "..."}` à
   `POST /api/learning/exercises/{exercise_id}/answer`.
   La correction actualise les points faibles et erreurs du profil.
4. Consulter `/api/learning/recommendations` puis `/api/learning/plan`.

Les réponses attendues restent côté serveur pendant la génération.
Les corrections d’exercices fermés sont locales ; les exercices ouverts
utilisent OpenRouter.

Le vocabulaire (`/api/learning/vocabulary`) et la grammaire
(`/api/learning/grammar`) disposent de listes, statistiques et révisions.
Leurs routes `POST .../answer` enregistrent une **autoévaluation** :
`{"word": "hello", "correct": true}` ou
`{"rule": "Present Simple", "correct": false}`.
Elles mettent à jour la maîtrise ; les réponses grammaticales actualisent aussi
l’historique du profil. Les recommandations et plans sont recalculés à la lecture.
Le plan peut être exécuté depuis **Mon parcours → Mon plan** : préparation des activités, correction, enchaînement après validation et reprise persistante. Voir [JOURNEY.md](docs/JOURNEY.md).
`GET /api/learning/plan/current` permet de retrouver le plan actif, y compris après
un redémarrage. Le plan actif est créé par `POST /api/learning/plan/generate` ;
`GET /api/learning/plan` n’en donne qu’un aperçu et ne le remplace pas.
Une activité se termine par son parcours (`.../read` ou `.../answer`) : le client
ne choisit pas son score.

## Exercices liés à une notion

Pour entraîner un mot ou une règle déjà enregistré chez l’apprenant, ajouter
`target_category` et `target` à `POST /api/learning/exercises` :

```json
{
  "topic": "Habitudes quotidiennes",
  "skill": "grammar",
  "count": 2,
  "target_category": "grammar",
  "target": "Present Simple"
}
```

`target_category` accepte `grammar` ou `vocabulary`. Les deux champs doivent être
fournis ensemble ; la notion doit exister chez l’apprenant sélectionné et dans
sa langue cible. Le serveur attache le lien aux exercices générés et attribue
des identifiants uniques. Le modèle ne peut pas choisir ou modifier ce lien.

Chaque soumission corrigée met à jour la maîtrise de la notion liée à partir de
`correct` : réponse correcte ou incorrecte. Pour la grammaire, la maîtrise et
l’historique du profil sont également actualisés. Le score détaillé reste disponible
dans la correction ; il n’est pas utilisé comme pourcentage de maîtrise du mot
ou de la règle. Chaque nouvelle soumission compte comme une tentative.

Les exercices sans lien, y compris les anciens, restent corrigeables et actualisent
les difficultés du profil sans modifier une notion par déduction. Le lien est
conservé dans SQLite et dans les copies de sauvegarde.

## Validation des réponses IA

Les réponses structurées de correction, évaluation, extraction de profil,
génération de leçons et d’exercices sont validées strictement : champs requis,
types, bornes, valeurs autorisées, champs supplémentaires et clés JSON dupliquées.
Les scores doivent être des entiers entre 0 et 100 et `correct` un vrai booléen ;
`"false"`, les scores hors limites et les listes mal formées sont refusés.
Les QCM exigent au moins trois options distinctes et une réponse présente parmi elles.
Le niveau, la compétence et le nombre d’exercices générés doivent correspondre
à la demande ; la langue et le niveau des leçons sont aussi vérifiés.

Une réponse IA invalide ou une panne du fournisseur renvoie `502`. La requête
n’enregistre alors ni contenu partiel ni progrès ; une évaluation indisponible
ne devient plus une note de zéro. Une nouvelle soumission peut être tentée.
Si l’extraction du profil échoue, le chat répond quand même et le profil reste inchangé.
Avec les comptes activés, les routes IA sont limitées à 120 requêtes par compte et par
tranche de 15 minutes (`LLM_RATE_LIMIT`, `0` pour désactiver) ; au-delà, l’API renvoie `429`.
Les erreurs exposées ne recopient pas les réponses brutes du fournisseur.

Le niveau envoyé à `PUT /api/learner/profile` doit être A1, A2, B1, B2, C1 ou C2.
La compétence d’un exercice doit être `vocabulary`, `grammar`, `comprehension`,
`expression` ou `translation`. Une valeur invalide renvoie `422` avant génération.
Ces contrôles garantissent le format, pas la justesse pédagogique d’un modèle réel.

## Sauvegarde durable

SQLite conserve automatiquement le profil (dont les forces et historiques), les
20 derniers messages, les leçons et exercices avec leurs corrigés privés,
le vocabulaire, la grammaire, le plan actif et la session d’évaluation.
Chaque état est stocké dans une ligne SQLite par identifiant et restauré à sa
première utilisation après un redémarrage. Une requête modifiant les données est
confirmée après l’écriture ; un échec d’écriture renvoie `503` et annule sa
modification pour cet apprenant. Les autres profils restent indépendants.
Un état invalide n’est pas remplacé ; son chargement renvoie `503` sans bloquer
les autres apprenants.

Par défaut : `backend/data/zephyr.sqlite3`, indépendant du répertoire de lancement.
`DATABASE_PATH` permet de choisir un autre emplacement (préférer un chemin absolu).
`PERSISTENCE_ENABLED=false` est réservé au mode local sans comptes (`AUTH_ENABLED=false`) ;
avec les comptes activés, la persistance est obligatoire.
Ces données sont locales et ignorées par Git ; le push GitHub ne les sauvegarde pas.

Pour créer une copie cohérente de **tous les apprenants**, même lorsque l’API fonctionne, depuis `backend/`
avec l’environnement virtuel activé :

```bash
python -m app.backup data/zephyr-backup.sqlite3
```

Choisir un nom différent à chaque copie ; une sauvegarde existante n’est jamais
écrasée. Pour restaurer : arrêter l’API, conserver l’ancien fichier et configurer
`DATABASE_PATH` vers une copie du fichier de sauvegarde, puis relancer l’API.
Garder également une copie sur un support distinct pour survivre à une perte du disque.

## Migration depuis la V0.7.0

La base existante est migrée automatiquement à son ouverture, dans une transaction.
Son profil unique est conservé sous l’identifiant :

```text
00000000-0000-0000-0000-000000000001
```

Après rattachement local de ce profil à votre compte, cet identifiant dans
`X-Learner-ID` permet de retrouver les anciennes données (voir `docs/ACCOUNTS.md`).
Il n’existe que si l’ancienne base contenait un état sauvegardé. Les nouveaux
apprenants sont créés vides et ne récupèrent aucune copie de cet état.
Un état ancien invalide annule la migration et empêche le démarrage sans modifier
la base. Conserver une copie de sauvegarde avant une migration ; une base migrée
nécessite la V0.7.1 ou une version ultérieure.

## Limites actuelles

Par défaut, le prototype gère plusieurs apprenants dans **un seul processus API**
(`--workers 1`). Pour lancer plusieurs workers (`uvicorn --workers N`), définir
`MULTI_PROCESS=true` (persistance obligatoire, macOS/Linux) : chaque requête prend un verrou
fichier par apprenant (`backend/data/locks/`, libéré même si un worker plante) et repart de
l’état SQLite à jour, sans écraser les écritures des autres workers. Une requête qui attend
plus de 30 s répond `503`. Les sessions restent en base ; les verrous de mot de passe et la
limitation des tentatives s’appliquent par processus et via SQLite. Les workers doivent
partager le même disque (pas de réseau de fichiers) ; sinon un seul processus. Il dispose maintenant de comptes locaux et de contrôles de propriété des profils. Une première interface de conversation est disponible sur `/ui/`.
Les corrections enrichissent les difficultés du profil et la maîtrise des notions
explicitement liées. La qualité pédagogique du contenu généré n’a pas été validée
par des appels réels pendant les tests de cette version.

La première interface est en HTML/CSS/JavaScript, sans dépendance de compilation. Elle propose une sphère de points, le chat, la dictée lorsque le navigateur la prend en charge et la synthèse vocale. La caméra locale et l’avatar animé sont disponibles ; Next.js et un moteur vocal temps réel externe restent à réaliser. Voir `frontend/README.md` pour les détails et limites.

Voir [l’état du projet](docs/PROGRESSION.md) et les [points ouverts](docs/BUGS.md).

## Interface conversationnelle — aperçu V0.8 (12 novembre 2026)

Ouvrir `/ui/` sur le même port que FastAPI. Lors de la validation locale du 12 novembre,
le port 8000 était occupé : lancement avec `python -m uvicorn app.main:app --host 127.0.0.1 --port 8001`,
puis `http://127.0.0.1:8001/ui/`. Le backend annonce désormais la version 0.8.9.

- Création/restauration de l’apprenant et reprise des messages, identifiant conservé dans le navigateur.
- Sphère de 2 100 points : volume réel du microphone à l’écoute, animation pendant la lecture vocale.
- Micro activé par clic, arrêt à la fin d’une dictée ou manuellement, libération des pistes audio.
- Saisie texte et suggestions, lecture des réponses, coupure et arrêt de la voix.
- Reconnaissance `fr-FR`, dépendante du navigateur et éventuellement de son service distant.
- La voix de synthèse utilise le navigateur, pas un fournisseur vocal temps réel. Son animation
  utilise les événements de lecture et une enveloppe visuelle, pas une analyse de son PCM.
- Aucun écran d’évaluation, de plan ou de correction n’est encore intégré à cette interface.

Validation : 261 tests réussis (2 avertissements), JavaScript vérifié par `node --check`,
chat réel OpenRouter depuis l’interface, état de lecture vocale observé, reprise après rechargement
et affichage mobile/ordinateur contrôlés. Microphone réel et dictée à valider avec l’utilisateur.

Pendant une conversation, les textes près de la sphère disparaissent et les points
bougent davantage. Ils ne réagissent plus au pointeur, au clic ou au toucher. Les messages utiles restent dans le panneau de discussion.
Le mode épuré s’applique aussi à la reprise d’un historique.

Les points peuvent désormais se détacher de la surface puis la rejoindre. Leurs
nuances évoluent lentement. Le bouton soleil/lune en haut à droite sélectionne
le mode jour ou nuit ; le choix est mémorisé dans le navigateur. Sans choix explicite,
le thème suit la préférence système. Le mouvement réduit suspend le détachement.

La sphère bénéficie aussi d’un halo diffus, de points de tailles et luminosités
différentes selon leur profondeur et de mouvements propres aux états : respiration
au repos, ondulations à l’écoute, torsion en spirale en réflexion, expansion à la parole.

## Nuage libre et objets 3D — 12 novembre 2026

Les points se promènent librement, se rassemblent pendant la synthèse vocale
et alternent au repos avec 15 objets sélectionnés, aléatoires, en points et contours holographiques sans texture. Le nom français et la traduction restent fixes sous
l’objet ; les points conservent leur éclat et leur halo, sans interaction au pointeur.

La langue des traductions suit la langue étudiée dans **Mon profil**, restaurée ou
actualisée après un chat. Traductions hors ligne en anglais, espagnol, allemand,
italien, portugais et français ; aucune traduction inventée pour une langue inconnue.
Les objets se forment automatiquement. Les boutons de changement/prononciation et
le sélecteur d’objets ont été retirés pour alléger l’interface. Ces cartes ne marquent
pas automatiquement le vocabulaire comme appris.

Validation ciblée : 4 tests Node et 3 tests d’intégration interface réussis (2 avertissements
Python existants). Affichage et profil persisté contrôlés en navigateur, modes jour/nuit
et mobile 319 px. Aucune publication ni push.

## Profil et évaluation accessibles depuis l’interface

Le bouton **Mon profil et mon niveau** ouvre le parcours pédagogique :

- **Mon profil** : prénom, langue étudiée, niveau déclaré A1–C2 et ajout d’objectifs.
- **Mon niveau** : démarrer/reprendre une évaluation adaptative d’anglais, répondre
  aux QCM ou aux questions ouvertes, consulter la correction et le bilan final.
- Le bilan donne le score global, le niveau estimé, les compétences, forces et
  points à travailler ; il est enregistré dans le profil sans duplication.
- Une session peut être reprise après fermeture ou rechargement. Recommencer
  demande une action explicite et conserve les bilans déjà enregistrés.

La banque actuelle est **uniquement en anglais**. L’interface refuse de l’utiliser
pour une autre langue cible ; elle ne change pas automatiquement la langue du profil.
Les questions ouvertes et le bilan qui les reprend nécessitent OpenRouter. Le résultat
est une estimation pédagogique. Le niveau déclaré peut être modifié, mais le champ
vide ne supprime pas un niveau déjà enregistré.

Validation locale : **263 tests Python et 4 tests Node réussis**, deux avertissements
Python existants. CI enrichie avec la syntaxe et les tests frontend. Les écrans
profil/évaluation ont été vérifiés à 319 et 1100 px. Les écrans de plan d’apprentissage,
d’exercices et de correction constituent la suite du jalon V0.8.

## Vocal continu et validation actuelle

Après connexion, le bouton **∞ Vocal continu** enchaîne écoute, réponse puis reprise
de l’écoute. Le micro est suspendu pendant la réflexion et la synthèse. Un second
clic, une erreur, l’ouverture du profil/compte ou le passage en arrière-plan arrête
le mode ; il ne reprend pas automatiquement au rechargement. La dictée dépend du
navigateur. La boucle avec une voix réelle reste à essayer avec l’utilisateur.

Validation de cette version : **274 tests Python et 7 tests Node réussis**, deux
avertissements Python connus. L’authentification, l’isolement des comptes et le
contrôleur de boucle vocale sont testés. Aucun compte personnel n’est créé par l’agent.
La récupération par e-mail est disponible depuis le 17 novembre (SMTP à configurer). Les écrans plan/exercices et les révisions sont désormais disponibles (voir la mise à jour ci-dessous).

L’écran de compte propose maintenant une présentation en deux panneaux sur
ordinateur, un formulaire compact sur mobile et des onglets Connexion/Inscription.
Le bouton en forme d’œil affiche ou masque chaque champ de mot de passe.

### Réglages vocaux et transcription

Ouvrir **Réglages vocaux ⚙** près du micro pour choisir séparément langues de dictée et de lecture, voix disponible, vitesse, volume, tonalité et pause. Défaut : français, voix recommandée, 0,95× et 1,6 s. L’exemple vocal et le diagnostic de niveau sont accessibles avant connexion.

Les mots provisoires restent distincts ; arrêt manuel attend la finalisation. Désactiver l’envoi automatique pour relire et modifier avant l’envoi. Le vocal continu attend cette validation. Les préférences sont mémorisées localement ; aucun microphone ne démarre au chargement. Le changement de langue de lecture ne traduit pas le texte.

Validation de ce changement : **23 tests Node et 3 Python interface réussis**, deux avertissements connus ; baseline complète précédente 274 Python. Exemple natif et persistance vérifiés, dictée parlée et boucle réelle encore à essayer après autorisation du micro. [Configuration et limites](docs/VOICE.md).

### Parcours et présence vocale — 13 novembre 2026

**Mon parcours → Mon plan** prépare et enchaîne les leçons/exercices après validation ; les corrections et l’activité en cours sont sauvegardées. **Révisions** permet d’ajouter des mots/règles et de les retrouver selon les échéances calculées (1/3/7/14/30/60 jours, oubli : 10 minutes).

**Points / Avatar humanoïde** choisit la présence centrale et mémorise ce choix. **Caméra** ouvre un aperçu local sur activation volontaire. Les 15 objets aléatoires et le buste humanoïde ont un rendu holographique sans texture avec Three.js local ; voir [PRESENCE](docs/PRESENCE.md). Aucune image enregistrée ou envoyée. Guides : [séances et révisions](docs/JOURNEY.md), [caméra et avatar](docs/COMPANION.md).

Validation actuelle : **287 Python et 27 Node réussis**, deux avertissements connus. Parcours navigateur complet avec contenus simulés ; aucune nouvelle validation pédagogique IA réelle, ni boucle parlée ou image caméra réelle. Serveur local relancé sur 8001 ; comptes conservés.

## Séance du jour et exercices à l’oral — 13 novembre 2026

**Ma séance ↗ / Mon parcours → Aujourd’hui** présente les révisions dues, la prochaine activité et les compteurs réels. Cet accueil lit les données sans générer de contenu. La carte reste compacte pendant la conversation.

Dans les exercices du plan, **Répondre à l’oral** produit une dictée modifiable ; **Utiliser cette réponse** reporte le texte, puis **Corriger ma réponse** envoie explicitement. Langue du profil, choix manuel si inconnue, QCM exact, répétition et lecture plus lente. Le vocal du parcours reste séparé de l’envoi automatique du chat ; caméra locale, points et avatar conservent leur direction.

Validation : **293 Python et 34 Node réussis**, deux avertissements existants. Navigateur testé avec voix/contenus simulés, sans microphone ou IA réels ; 319/1280 px sans débordement. Permissions et voix matérielle restent à valider. [Guide et limites](docs/DAILY_SESSION.md).

## Profil et compte dans la navigation

**Mon profil**, dans la barre latérale, ouvre une page complète avec langue, niveau, objectifs, compétences, bilans et progression. **Modifier mon profil** enregistre les changements sans quitter la page. Le compte est accessible en bas de cette navigation ; sur mobile, ouvrir le menu. La conversation et son brouillon sont conservés entre les vues, tandis que les médias s’arrêtent au passage vers le profil.

Lien direct : `/ui/#profil`. Jour/nuit, clavier et menu mobile vérifiés ; 34 Node et 3 Python interface réussis, baseline Python complète précédente 293. [Guide PROFILE](docs/PROFILE.md).
