# Fiche App Store — textes à coller

Version gratuite (achat désactivé, `PRODUCT.premium.storeOpen = false`). Textes en anglais (marché US), écrits d'après ce que fait le code au 2026-11-19. Les limites de caractères d'Apple sont indiquées ; chaque texte les respecte.

À relire avant de coller : aucun nom de franchise, de personnage ou de concurrent ne doit apparaître (Apple refuse, et « Tatakae » est déjà un mot connu par un anime).

## URLs (App Store Connect › App Information / Version)

| Champ | Valeur |
|---|---|
| Privacy Policy URL | https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech/legal/privacy |
| Support URL | https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech/legal/support |
| Marketing URL | (vide, facultatif) |
| License Agreement (EULA) | Custom : coller le lien des CGU https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech/legal/terms dans la description, ou laisser l'EULA standard d'Apple tant qu'il n'y a pas d'abonnement |

## Name (30 max)

```
Tatakae: Focus & Habits
```

## Subtitle (30 max)

```
Pomodoro timer, quests and XP
```

## Category

- Primary : **Productivity**
- Secondary : **Health & Fitness** (ou Education)

## Promotional Text (170 max, modifiable sans nouvelle version)

```
Train like a hero: focus sessions, daily quests and real stats. Free, offline, no account needed. Block distracting apps while you work.
```

## Description (4000 max)

```
Turn your focus into a legend.

Tatakae turns your work, study and habits into an RPG training. Pick a quest, start a focus session, and watch your hero level up from the time you really put in.

FOCUS TIMER
• Pomodoro sessions with short and long breaks, fully adjustable
• Link every session to a task or a habit
• Rate your focus after each session if you want
• Ambient soundscapes to stay in the zone

QUESTS AND HABITS
• Daily habits and one-off missions, with names, colours and icons
• Streaks and a regularity grid for every habit
• Limited-time events: join a dated challenge and tick its daily quests

PROGRESS YOU CAN SEE
• XP and levels earned from timed focus
• Weekly and monthly statistics, heatmap and full session history
• A discipline radar that shows where you are strong and where you slip
• Character stats by category

LESS SCREEN, MORE FOCUS
• See your screen time next to your focus time
• Block distracting apps during your sessions (uses Apple's Screen Time; the minutes never leave your iPhone)

YOUR DATA STAYS YOURS
• Works offline, without an account: everything is stored on your phone
• Optional account to back up your progress and use it on another device
• Optional world leaderboard: join only if you want, leave anytime
• No ads, no tracking

Tatakae measures time, not miracles: the work is yours. Start your first fight today.

Terms of Use: https://br-broad-dawn-b538ye1u-sync.compute.c-7.us-east-2.aws.neon.tech/legal/terms
```

## Keywords (100 max, séparés par des virgules, sans espaces)

```
pomodoro,focus,timer,habit,tracker,study,productivity,blocker,screen,time,rpg,xp,discipline,goals
```

Ne pas répéter les mots du nom ou du sous-titre au-delà de ceux-ci, ni de nom de concurrent.

## What's New (première version)

```
First release. Start a focus session, complete your daily quests and level up.
```

## App Review Information › Notes (4000 max)

```
Thank you for reviewing Tatakae.

NO ACCOUNT NEEDED
The whole app works offline without signing in: focus timer, quests, habits, statistics and the app blocker. Data is stored locally on the device.

OPTIONAL ACCOUNT
An account is only used for cloud backup and the world leaderboard. Demo account:
Email: [to fill: demo account email]
Password: [to fill: demo account password]
Account deletion: Settings > Account & backup > Delete account (deletes the account, the cloud backup and the leaderboard entry immediately).

SCREEN TIME / FAMILY CONTROLS
Tatakae uses the Family Controls, ManagedSettings and DeviceActivity frameworks so the user can block apps they choose during their own focus sessions, and to show their own screen time. Authorization is requested by the user for themselves (individual authorization). Screen time minutes are rendered by iOS in a DeviceActivityReport extension and are never read or sent by Tatakae. To try it: Settings > App Blocker, allow Screen Time, pick apps, then start a focus session from Home.

USER-GENERATED CONTENT (LEADERBOARD)
The optional leaderboard shows a player's chosen pseudonym and, if they choose, a profile photo. Before joining, players accept rules (no insults, hate, nudity or impersonation). Every player can be reported from the leaderboard (Report button). Reported names and photos are hidden automatically after enough reports and reviewed by a moderator within 24 hours; players who break the rules are removed and banned from the leaderboard. Contact: see the Support URL.

PURCHASES
This version has no in-app purchases. The "Legend Pass" screen in onboarding only announces a future pass, with no price and no purchase button.

PRIVACY
No ads, no tracking. Crash reports (Sentry, EU region) contain no personal data. Anonymous usage statistics (PostHog, EU region) are opt-in: the app asks first, sends nothing before the user agrees, never links them to the account, and they can be turned off in Settings. Privacy Policy and Terms of Use are linked in Settings > Legal.
```

## Age Rating (questionnaire)

Répondre honnêtement ; réponses attendues d'après l'app :

| Question | Réponse |
|---|---|
| Violence, sexe, langage, drogues, jeux d'argent, horreur, contenu médical | None |
| User-Generated Content | **Yes** (pseudos et photos du classement) — modération en place |
| Messaging / chat | No |
| Unrestricted web access | No |
| Advertising | No |
| Parental controls / age assurance | No |

Résultat probable : 13+ (le contenu généré par les utilisateurs fait monter la classification).

## Avant de soumettre

- [ ] Créer un compte de démo dans l'app et remplir les deux `[to fill]` des notes de revue
- [ ] Captures iPhone 6,9″ (1320 × 2868), 3 à 10 : accueil, minuteur, quêtes, statistiques, bloqueur
- [ ] App Privacy rempli d'après `docs/legal/STORE_DATA_DISCLOSURES.md`
- [ ] Statut non-trader (UE) déclaré
- [ ] Autorisation de distribution Family Controls accordée par Apple
