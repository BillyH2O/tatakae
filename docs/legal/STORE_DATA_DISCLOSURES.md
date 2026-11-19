# Fiches confidentialité des stores — réponses à saisir

Source de vérité : le code au 2026-11-14. Les textes publics sont servis par l'API (`server/api/src/legal.ts`) :

- Politique de confidentialité : `https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech/legal/privacy`
- Conditions d'utilisation : `https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech/legal/terms`
- Suppression de compte (Google) : `…/legal/privacy#delete-account`

(Changer `EXPO_PUBLIC_PRIVACY_URL` / `EXPO_PUBLIC_TERMS_URL` si les pages passent sur un site à vous.)

**À relire à chaque nouvelle fonctionnalité réseau** (store SDK type RevenueCat, analytics, push…) : les deux fiches et la politique doivent changer en même temps.

## Ce qui sort de l'appareil (inventaire)

| Donnée | Quand | Où | Lié à l'utilisateur |
|---|---|---|---|
| E-mail, nom, mot de passe (haché) ou identifiant Apple/Google | Création de compte (optionnel) | Neon Auth (US) | Oui |
| Copie de la base locale (quêtes, sessions, journal humeur/énergie, objectifs, réglages, chemin local de la photo) | Synchro activée | Neon `sync_records` (US) | Oui |
| Pseudo, niveau, XP, temps de focus, jours actifs, score, **miniature photo** (si partagée), **moyenne de temps d'écran** (Android) | Classement (opt-in) | Neon, **public** | Oui |
| Message, e-mail de réponse (optionnel), OS + versions | Support | Neon Function → Resend (US) → boîte support | Oui si e-mail |
| Crash, traces de perf, modèle/OS/version | Toujours en release (DSN dans les variables EAS de production) | Sentry, organisation `tatakae-eb`, région UE (Allemagne) | Non (`sendDefaultPii: false`, pas de user id, IP non stockées) |
| Signalements de joueurs (raison, note, hash IP si sans compte) | Signalement | Neon | Oui |

Ne sortent **jamais** : fichiers photo de la galerie, temps d'écran par app (iOS : Apple ne le donne même pas à l'app ; Android : stocké en local), règles de blocage, notifications (locales, pas de push token).

## Apple — App Privacy (« Nutrition Label »)

**Tracking : Non** (pas d'IDFA, pas de SDK pub, pas de courtier de données).

**Données liées à l'utilisateur** — finalité *App Functionality* uniquement, pour toutes :

| Catégorie Apple | Type | Remarque |
|---|---|---|
| Contact Info | Name | compte |
| Contact Info | Email Address | compte, support |
| User Content | Photos or Videos | miniature de profil sur le classement |
| User Content | Customer Support | messages support |
| User Content | Other User Content | quêtes, journal, objectifs synchronisés |
| Identifiers | User ID | id Neon Auth / identifiant Sign in with Apple |
| Usage Data | Other Usage Data | temps de focus, jours actifs, moyenne temps d'écran (classement) |

**Données non liées à l'utilisateur** — finalité *App Functionality* (ajouter *Analytics* si vous utilisez les traces de perf pour décider du produit) :

| Diagnostics | Crash Data, Performance Data, Other Diagnostic Data | Sentry |
| Usage Data | Product Interaction | PostHog (EU), seulement après accord dans l'app — finalité **Analytics** |

Ne pas déclarer : Purchases (pas de SDK store branché, `PRODUCT.premium.storeOpen`), Location, Contacts, Health, Browsing History, Search History, Sensitive Info, Financial Info.
➜ **Le jour où un SDK d'achat (RevenueCat…) est branché : ajouter Purchases › Purchase History (lié, App Functionality).**

URL de politique : champ « Privacy Policy URL ». Les CGU vont dans la description ou dans le champ « License Agreement » (EULA personnalisé) — Apple exige un lien vers les conditions pour un abonnement auto-renouvelable, présent aussi dans l'app (offre Legend Pass).

## Google Play — Data safety

- Données collectées ou partagées : **Oui**
- Chiffrées en transit : **Oui** (HTTPS)
- Moyen de demander la suppression : **Oui** — dans l'app (Réglages › Account & backup › Delete account) + URL `…/legal/privacy#delete-account`
- Partage avec des tiers : **Non** (Neon, Sentry, Resend sont des sous-traitants ; l'affichage public du classement est une action initiée par l'utilisateur)

| Catégorie Google | Type | Collecté | Optionnel | Finalités |
|---|---|---|---|---|
| Personal info | Name | Oui | Oui | Account management, App functionality |
| Personal info | Email address | Oui | Oui | Account management, Developer communications (réponse support) |
| Personal info | User IDs | Oui | Oui | Account management |
| Photos and videos | Photos | Oui | Oui | App functionality |
| App activity | Other user-generated content | Oui | Oui | App functionality (synchro, support) |
| App activity | Other actions | Oui | Oui | App functionality (stats du classement, moyenne temps d'écran) |
| App info and performance | Crash logs | Oui | **Non** | App functionality, Analytics |
| App info and performance | Diagnostics | Oui | **Non** | App functionality, Analytics |
| Device or other IDs | Device or other IDs | Oui (prudence : id d'installation Sentry, `device_id` de synchro) | Non | App functionality |
| App activity | App interactions | Oui (seulement après accord) | **Oui** (opt-in, désactivable dans les réglages) | Analytics (PostHog, EU) |

« Processed ephemerally » : Non. Ne pas déclarer : Location, Financial info, Health and fitness, Messages, Audio, Files and docs, Calendar, Contacts, Web browsing, Installed apps (la liste des apps n'est **pas** envoyée).

## Autres points à faire dans les consoles

- **Google — accès aux données d'usage** (`PACKAGE_USAGE_STATS`) : remplir la déclaration de permission sensible en expliquant le temps d'écran affiché à l'utilisateur et la moyenne optionnelle du classement.
- **Apple — Family Controls** : l'entitlement de distribution est déjà demandé ; la description de revue doit dire que les données Screen Time restent sur l'appareil.
- **Sentry** : fait le 2026-11-18 — projet `tatakae-eb/tatakae` en région UE, « Prevent Storing of IP Addresses » et Data Scrubber activés. Reste : `SENTRY_AUTH_TOKEN` (secret EAS) pour des traces de pile lisibles.
- **Variables serveur** (Neon Function) : `LEGAL_PUBLISHER_NAME`, `LEGAL_PUBLISHER_ADDRESS`, `LEGAL_CONTACT_EMAIL`, puis redéployer. Sans elles, les pages affichent « [to fill: …] ».
