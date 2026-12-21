# Comptes locaux et sessions — 0.8.0-alpha.1

## Utilisation

Dans `/ui/`, ouvrir **Se connecter → Créer un compte**. Renseigner prénom, adresse
e-mail et mot de passe de 8 à 128 caractères, puis sa confirmation. Le compte est
utilisable immédiatement. Le bouton **Mon compte** permet de se déconnecter.
Les comptes appartiennent à cette installation de Zéphyr. Par défaut (`EMAIL_DELIVERY=off`)
aucun e-mail n’est envoyé ; avec un serveur SMTP configuré, l’adresse est confirmée par
lien et le mot de passe peut être réinitialisé (voir « E-mails de compte » ci-dessous).

Chaque compte reçoit un profil vide. Les anciens profils anonymes restent dans
SQLite, mais un compte ne peut pas les réclamer par leur UUID depuis l’API.

## API

| Route | Fonction |
|---|---|
| `POST /api/auth/register` | Créer le compte et ouvrir une session |
| `POST /api/auth/login` | Ouvrir une nouvelle session et remplacer le cookie présenté |
| `GET /api/auth/session` | Retrouver le compte et son `learner_id` principal |
| `POST /api/auth/logout` | Révoquer la session et supprimer le cookie |
| `GET /api/auth/options` | Savoir si les e-mails et la confirmation obligatoire sont actifs |
| `POST /api/auth/verify-email` | Confirmer l’adresse avec `{"token": "..."}` |
| `POST /api/auth/resend-verification` | Renvoyer le lien de confirmation (`{"email": "..."}`) |
| `POST /api/auth/forgot-password` | Demander un lien de réinitialisation (`{"email": "..."}`) |
| `POST /api/auth/reset-password` | Choisir un nouveau mot de passe (`{"token", "password"}`) |

Les mutations exigent `X-Zephyr-Request: 1`. L’origine, lorsqu’elle est fournie,
doit correspondre à celle du serveur. Le marqueur est documenté dans `/docs`
avec la valeur 1. Les requêtes pédagogiques exigent aussi `X-Learner-ID` : le
serveur vérifie que ce profil appartient au compte authentifié. Un profil d’un
autre compte, ou un ancien profil non rattaché, renvoie `404`. Sans session : `401`.

Les cookies sont utilisés automatiquement par l’interface sur la même origine.
Les jetons ne sont pas renvoyés dans le JSON ni stockés dans localStorage.
Pour un script local sans mot de passe dans l’historique du shell :

```python
from getpass import getpass
import httpx

with httpx.Client(base_url="http://127.0.0.1:8001", headers={"X-Zephyr-Request": "1"}) as client:
    response = client.post("/api/auth/login", json={
        "email": input("E-mail : ").strip(), "password": getpass("Mot de passe : "),
    })
    response.raise_for_status()
    client.headers["X-Learner-ID"] = response.json()["learner_id"]
    print(client.get("/api/learner/profile").json())
```

## Stockage et sécurité

- SQLite conserve comptes, propriétaires des profils et sessions dans la même base
  que les états pédagogiques. L’inscription et son premier profil sont atomiques.
- Mots de passe : scrypt avec sel aléatoire de 16 octets, N=131072, r=8, p=1.
  La comparaison utilise `compare_digest` ; les mots de passe ne sont pas enregistrés
  en clair. Les erreurs de validation d’authentification ne recopient pas la saisie.
- Sessions opaques aléatoires de 256 bits, empreintes SHA-256 côté serveur,
  expiration absolue de 7 jours. Déconnexion et remplacement d’une session présentée
  révoquent l’ancien jeton. Une session expirée ne donne plus accès aux données.
- Cookie `HttpOnly`, `SameSite=Strict`, chemin `/`, aucun domaine explicite.
  `Secure` est activé par `AUTH_COOKIE_SECURE=true` en HTTPS.
- Mutations : en-tête dédié et contrôle de l’origine. Aucun CORS permissif ajouté.
- Limitation des tentatives, persistée dans SQLite, sur une fenêtre de 15 minutes :
  connexion 30/IP et 10/e-mail ; inscription 10/IP et 5/e-mail. Réponse `429` avec
  `Retry-After`. Deux calculs de mot de passe simultanés au maximum par processus.

Références : [stockage des mots de passe OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
et [sessions OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## Configuration

`AUTH_ENABLED=true` par défaut, avec `PERSISTENCE_ENABLED=true` requis. L’ancien
mode `AUTH_ENABLED=false` est réservé aux tests et outils locaux. Il ne convient
pas à une installation exposée. Avec `APP_ENV=production`, le démarrage exige
l’authentification et `AUTH_COOKIE_SECURE=true` ; le service doit être servi en HTTPS.
Le prototype tourne par défaut dans un seul processus API ; `MULTI_PROCESS=true` autorise
plusieurs workers (voir le README).

La sauvegarde SQLite existante inclut désormais les comptes et sessions.
Une restauration revient aussi à l’état des sessions à la date de cette copie ;
une maintenance peut les révoquer avant remise en service.

## E-mails de compte

Configuration (`backend/.env`, voir `.env.example`) : `EMAIL_DELIVERY=smtp`, `SMTP_HOST`,
`SMTP_PORT`, `SMTP_SECURITY` (`starttls` par défaut, `ssl` ou `none`), `SMTP_USERNAME`,
`SMTP_PASSWORD`, `SMTP_FROM` et `PUBLIC_BASE_URL` (adresse publique utilisée dans les
liens). `EMAIL_DELIVERY=console` écrit les liens dans les journaux du serveur pour tester
en local ; il est refusé en production. Une configuration incohérente empêche le démarrage.

- **Confirmation d’adresse** : un lien valable 24 h est envoyé à l’inscription. Par défaut
  le compte reste utilisable immédiatement et la confirmation est facultative. Avec
  `EMAIL_VERIFICATION_REQUIRED=true`, l’inscription n’ouvre pas de session (`202`) et la
  connexion répond `403` tant que l’adresse n’est pas confirmée — uniquement après un mot de
  passe correct, pour ne rien révéler sur les comptes. Les comptes créés avant l’activation
  restent non confirmés et doivent demander un lien (« Renvoyer le lien »).
- **Mot de passe oublié** : lien valable 1 h, à usage unique. La réinitialisation révoque
  toutes les sessions du compte, confirme l’adresse et n’ouvre pas de session automatiquement.
  Un mot de passe invalide (`422`) ne consomme pas le lien.
- **Sécurité** : jetons aléatoires de 256 bits, stockés hachés (SHA-256) ; un nouvel envoi
  invalide le lien précédent du même type ; le jeton est dans le fragment de l’URL
  (`/ui/#reset-password=…`), donc absent des journaux du serveur et des en-têtes `Referer`
  et retiré de la barre d’adresse à l’ouverture. `forgot-password` et `resend-verification`
  répondent `202` que le compte existe ou non et envoient hors de la réponse HTTP. Limites sur
  15 min : 10/IP et 3/adresse pour les demandes de lien, 20/IP (confirmation) et 10/IP
  (réinitialisation). Les échecs d’envoi sont journalisés sans l’adresse.
- Sans configuration d’e-mail, `forgot-password` répond `503` et l’interface n’affiche pas le lien.

### Anciens comptes et inscription répétée

Les comptes créés avant la confirmation d'adresse sont marqués `legacy_account` à la migration : activer `EMAIL_VERIFICATION_REQUIRED` ne les bloque pas, et leur écran de compte propose de confirmer l'adresse. Avec la confirmation obligatoire, s'inscrire avec une adresse déjà utilisée donne la même réponse (`202`) qu'une nouvelle inscription, et le propriétaire reçoit un e-mail « vous avez déjà un compte ». Avec la confirmation facultative (connexion immédiate), une adresse déjà utilisée reste signalée par `409`.

## Récupérer un ancien profil local

Une copie pré-authentification a été créée lors de la mise à jour du 12 novembre :
`backend/data/zephyr-before-accounts-20261112.sqlite3` (locale, ignorée par Git).

1. Créer le compte normalement et conserver une copie de la base actuelle.
2. Arrêter l’API et retrouver l’UUID du profil à récupérer dans les données locales.
3. Depuis `backend/`, avec l’environnement virtuel activé :

   ```sh
   python -m app.auth utilisateur@example.com UUID_ANCIEN_PROFIL
   ```

4. Relancer l’API et se reconnecter. Le profil récupéré devient le profil principal.

Cette commande est uniquement locale, sans endpoint public. Elle refuse un profil
qui appartient déjà à un compte et révoque les sessions du compte destinataire.
Elle ne supprime ni l’ancien profil ni le profil vide créé à l’inscription.

## Vocal continu

Après connexion, cliquer **∞ Vocal continu** et autoriser le microphone. Le cycle
est : écoute → transcription envoyée → réponse → lecture vocale → nouvelle écoute.
Le micro est libéré pendant la réflexion et la voix de Zéphyr. La dictée dépend
du navigateur et peut utiliser son service distant ; elle n’est pas garantie hors ligne.

Le mode s’arrête au second clic, sur erreur de permission/service, à l’ouverture
du profil/compte, à la déconnexion ou quand l’onglet est masqué. Il ne reprend pas
automatiquement au rechargement. La saisie texte reste disponible. La dictée est
en français par défaut et configurable indépendamment de la lecture dans **Réglages vocaux** ; la prononciation des mots visuels utilise leur langue. Le mode relecture attend votre envoi. Voir [VOICE.md](VOICE.md).

## Validation

274 tests Python et 7 tests Node réussis, 2 avertissements de dépendances connus.
Les tests couvrent comptes distincts, cookies, rotation/révocation/expiration,
redémarrage, transaction d’inscription, anciennes données, limitation et mutations
interdites. Trois tests du contrôleur vocal valident l’activation explicite,
l’annulation et le blocage de capture pendant un état occupé. Les formulaires ont
été inspectés sur mobile et ordinateur ; aucun compte personnel n’a été créé à
la place de l’utilisateur. La boucle avec une voix réelle reste à essayer après
création du compte et autorisation du micro.

## Ajustement du 12 novembre : mot de passe et présentation

À la demande de l’utilisateur, le minimum d’inscription est passé de 15 à **8 caractères**
sur le serveur et dans le formulaire. Le maximum reste de 128 et les anciens mots
de passe restent valides. Un test refuse sept caractères, accepte exactement huit
et vérifie la connexion avec ce mot de passe.

Connexion/inscription : panneau Zéphyr sur ordinateur, champs et espacements
recomposés, navigation par onglets et affichage/masquage des mots de passe. À la
fermeture du dialogue, ces champs sont vidés même s’ils étaient visibles.
Le formulaire a été vérifié à 319 et 1200 px, sans débordement horizontal.

## Accès depuis la navigation latérale

Le bouton Compte se trouve désormais en bas de la barre latérale, et dans le menu sur mobile. Les flux de connexion/inscription/déconnexion et protections restent inchangés. La page Mon profil affiche l’identité pédagogique et permet de la modifier séparément de celle du compte. Hors session, elle invite à se connecter sans afficher de données privées. Les installations sans authentification présentent explicitement Profil local. [Guide PROFILE](PROFILE.md).
