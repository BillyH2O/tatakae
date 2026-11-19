# Tatakae — Spécification produit (référence, texte du demandeur)

Note : la section 3 (cristaux) est absente du texte d'origine ; seul son contenu partiel (puces ci-dessous, sous « ## » vide) subsiste. Hypothèse retenue : cristaux = solde affiché, départ à 0, modèle portefeuille/historique extensible, aucune règle d'attribution, aucune boutique, fonctionnalité isolée. Les maquettes (`internal/refs/*.png`) montrent aussi un écran « Temps d'écran » (30 cristaux = 10 min) : la partie cristaux n'est PAS implémentée (pas de boutique/règle inventée, blocage sans paiement en cristaux). Le suivi du temps d'écran lui-même est implémenté depuis le 2026-11-06 (décision du propriétaire, voir §11).

Demande : tu es développeur senior mobile, product designer et ingénieur d'applications de productivité. Construis une application mobile fonctionnelle de concentration et de suivi des habitudes, identité RPG/anime originale. Utilisable au quotidien, données persistantes, interactions réelles, design soigné.

Les spécifications ci-dessous sont la référence produit. Les images jointes sont des références visuelles : leurs éventuelles incohérences de chiffres ou de disposition ne doivent pas être reproduites.

Le projet doit être versionné pour chaque étape par branche GitHub.

## 1. Façon de travailler

Par défaut :
- React Native avec Expo et TypeScript strict.
- Expo Router pour la navigation.
- SQLite pour les données persistantes.
- Composants et graphiques natifs adaptés à React Native.
- Un development build lorsque les fonctionnalités natives le nécessitent.

Vérifier les versions compatibles et les documentations officielles avant d'ajouter les dépendances. Éviter de multiplier les bibliothèques.

Commencer par résumer brièvement l'architecture, les hypothèses et les étapes. Puis implémenter réellement le produit. Ne pas attendre une validation pour chaque décision réversible.

Travailler par étapes vérifiables. Ne jamais prétendre qu'une fonctionnalité native fonctionne si elle est simulée ou non testée.

Interface en français. Code et types en anglais.

## 2. Concept et périmètre

L'application aide l'utilisateur à :
1. Choisir une tâche ou une habitude.
2. Lancer une session de concentration.
3. Réduire les distractions.
4. Enregistrer le temps réalisé.
5. Observer sa régularité et sa progression.

Univers : entraînement, quêtes, progression d'un personnage de manga/RPG. Illustrations et symboles originaux, sans reprendre personnages, logos ou éléments distinctifs d'une franchise.

Le temps de focus est la mesure principale : du temps chronométré, pas une preuve de travail effectif. La concentration est une appréciation facultative donnée par l'utilisateur.

MVP : sans compte, hors ligne, profil local (un compte facultatif permet depuis la synchronisation cloud, voir ARCHITECTURE §11 #13). Pas de backend, de paiement, de publicité, de guilde, de coach IA. Un classement mondial facultatif existe depuis (§16, ARCHITECTURE §11 #15).

## 3. Cristaux (section d'origine manquante — puces conservées)

- afficher le solde dans le bandeau ;
- commencer à zéro en utilisation réelle ;
- conserver un modèle de portefeuille et d'historique extensible ;
- ne pas inventer de boutique ni de règles d'attribution ;
- isoler cette fonctionnalité pour pouvoir la modifier ensuite.

Les soldes visibles dans les maquettes sont uniquement des exemples.

## 4. Direction artistique

Thème bleu des références :
- fond sombre, bleu nuit et noir ;
- bleu électrique comme couleur d'action ;
- texte blanc et gris bleuté ;
- paysage anime original sur toute la surface de l'écran ;
- panneaux sombres légèrement transparents ;
- contours fins, coins légèrement anguleux ;
- icônes cohérentes, typographie nette.

Aucun pixel art. Éviter halos excessifs, énormes badges, cadres épais, panneaux imbriqués, effets de verre trop marqués.

Le paysage reste derrière l'interface. Il ne doit jamais créer une grande zone décorative vide au-dessus du header ou entre le header et le calendrier.

Même paysage sur toutes les pages :
- Accueil et Profil : panneaux ~90 % opaques.
- Quêtes : panneaux presque opaques.
- Stats : fond uni dans les graphiques.
- Focus : paysage davantage assombri.

Respecter les safe areas et tailles réelles d'un téléphone. Prévoir le défilement plutôt que de réduire excessivement la typographie.

Les illustrations servent de fonds ou d'assets. Ne jamais transformer une capture complète de maquette en interface cliquable : textes, boutons, graphiques = vrais composants.

## 5. Navigation et bandeau permanent

Navigation principale : Accueil, Quêtes, Stats, Profil. Le Focus s'ouvre dans un écran dédié.

Un bandeau compact reste visible sur toutes les pages, y compris pendant le Focus.

Première ligne : petite photo modifiable ; pseudo ; niveau ; solde de cristaux.
Deuxième ligne : Aujourd'hui : temps de focus / objectif ; Semaine : temps de focus / objectif.

Cible : ~80–95 points de hauteur hors safe area, ajustable selon lisibilité.

Le bandeau reste fixe pendant le défilement. Il ne répète pas une grande illustration ou un titre de page.

La photo ouvre le profil. Les statistiques ouvrent la période correspondante.

Les statistiques du bandeau représentent toujours la date actuelle, même si une autre journée est sélectionnée dans le calendrier.

## 6. Accueil

État actuel : une seule vue (l'illustration, plus de vue liste). En haut à droite, mini-radar Discipline des 7 derniers jours avec sa note ; un toucher ouvre Stats. Les boutons thème et son sont juste au-dessus de la prochaine quête du jour.

Ordre exact :

### A. Bandeau permanent

### B. Calendrier de la semaine
Immédiatement sous le bandeau, espacement normal. Sept jours, lundi→dimanche. Chaque cellule : jour de semaine ; date ; score quotidien ; couleur associée.

Aujourd'hui sélectionné par défaut, identifiable par un contour. Un toucher sur une date change les quêtes et la répartition par catégorie en dessous. Permettre de consulter les autres semaines.

Score quotidien : `min(100, minutes de focus / objectif quotidien × 100)`. Arrondir uniquement à l'affichage.

Couleurs : 0–39 orange atténué ; 40–79 ambre ; 80–99 vert clair ; 100 vert soutenu.

Cas particuliers : aujourd'hui → score « en cours » ; jour futur → aucun score ; repos prévu → indicateur neutre ; aucun objectif défini → pas de score ; jour passé actif avec objectif mais aucune session → zéro.

La couleur ne doit jamais être le seul moyen de comprendre le résultat. Le score mesure l'atteinte de l'objectif de focus, pas la productivité réelle.

### C. Deux blocs côte à côte
Gauche : « Forme du moment ». Radar à quatre axes : Force, Endurance, Mental, Constance. Porte sur les 14 derniers jours, lié à la date actuelle, indépendant du jour sélectionné.

Droite : « Par catégorie ». Minutes de focus par catégorie pour le jour sélectionné : icône ; nom ; durée ; barre horizontale comparative. Échelle commune (pas des objectifs). Trois principales catégories, « Voir tout » si nécessaire. Inclure « Sans catégorie ».

Petits écrans ou grands textes : empiler les deux blocs plutôt que les rendre illisibles.

### D. Quêtes du jour sélectionné
Tâches et occurrences d'habitudes prévues : titre ; type ou catégorie ; validation ; action pour lancer une session. Courte liste puis « Voir toutes les quêtes ». Éléments terminés repliables. Bouton « Session libre ». Pas de tuiles reproduisant la navigation du footer.

## 7. Radar : règles transparentes

Calculs isolés dans des fonctions pures testables. Fenêtre : 14 derniers jours jusqu'à aujourd'hui.

Affichage « Focus form » (libellés en clair, pour ne pas se confondre avec les stats de personnage) : Force → « Focus quality », Endurance → « Time vs goal », Mental → « Sessions finished », Constance → « Goal days hit ». Il vit dans Stats > Pomodoro et suit la période choisie (Home garde les 14 derniers jours) : radar sans chiffres, une ligne courte par axe (nom, score /100, barre), le détail au toucher.

**Discipline (Stats > Summary).** Tenue des engagements sur la période choisie (jours écoulés seulement), 5 axes sur 100 : Focus time (= Endurance), Habits (habitudes cochées / prévues), Missions (missions faites / dues, comme l'indicateur Missions), Goal days (= Constance), Follow-through (= Mental). Aujourd'hui ne compte que ce qui est déjà fait. Score global = moyenne des axes qui ont des données (un axe sans donnée affiche « — » et sort de la moyenne, jamais de faux zéro), avec l'écart à la période précédente (même nombre de jours, comme les autres comparaisons de Stats) ; contour pointillé = cette période précédente. Focus quality (notes facultatives) n'y entre pas. Calcul : `domain/discipline.ts`.

- Force — concentration ressentie : note facultative 1–5 après chaque session. Score = moyenne des notes × 20. Session non notée ≠ zéro. Afficher le nombre de sessions notées. Avant trois évaluations : « Données insuffisantes ».
- Endurance — volume prévu réalisé : `min(100, temps de focus réalisé / somme des objectifs applicables × 100)`. Aujourd'hui : préciser « en cours ». Exclure jours futurs et jours sans objectif du dénominateur.
- Mental — sessions menées à terme : `sessions chronométrées terminées / sessions chronométrées clôturées × 100`. Exclure : sessions en cours, chronomètres libres, entrées corrigées manuellement. Conserver le motif d'un arrêt anticipé, sans message culpabilisant.
- Constance — rythme respecté : sur les jours passés dont un objectif était prévu : `jours ayant atteint l'objectif / jours prévus × 100`. Exclure repos, jours futurs, aujourd'hui tant qu'il n'est pas terminé.

Pour chaque axe : valeur réelle au toucher ; explication du calcul ; données insuffisantes traitées explicitement ; jamais de faux zéro pour une donnée absente. Si nécessaire, liste textuelle accessible en complément du radar.

## 8. Quêtes : tâches et habitudes

### Tâche ponctuelle
Champs : titre obligatoire ; catégorie facultative ; date facultative ; priorité ; statut ; date de réalisation. Reste ouverte jusqu'à validation explicite.

### Habitude
Champs : titre ; catégorie facultative ; jours prévus de la semaine ; rappel facultatif ; statut actif/archivé. Créer des occurrences distinctes par date. Valider une occurrence ne termine pas l'habitude. MVP : jours précis de la semaine, pas de règles de récurrence complexes.

Une session est liée à une catégorie seulement, jamais à une tâche ni à une habitude. Les tâches (« To do ») sont une simple liste à cocher, jamais mission prioritaire. Depuis une habitude, « lancer le focus » ouvre la préparation avec sa catégorie (et, pour une habitude à durée, les minutes restantes) ; l'habitude se coche à la main.

Prévoir : création, modification, archivage ; vues Aujourd'hui et Toutes ; tâches sans date ; choix d'une mission prioritaire ; lancement du focus depuis une quête. Une session a au maximum une catégorie (pas de doubles comptes).

## 9. Pomodoro et sessions

Avant de commencer : sélectionner une quête (facultatif) ; une catégorie ; une durée (25 min par défaut) ou chronomètre libre ; activer le blocage si disponible et autorisé.

Pendant : bandeau permanent ; mission affichée ; grand timer ; Pause / Reprendre / Terminer ; état réel du blocage.

Après : minutes réalisées ; note facultative de concentration ; XP gagnée ; possibilité de terminer la quête associée ; proposition de pause.

Pause courte configurable (5 min par défaut). Les pauses ne comptent jamais comme focus. Le cycle suivant démarre uniquement après une action de l'utilisateur.

### Fiabilité du timer
Ne pas dépendre uniquement de `setInterval`. Persister : début de session ; durée prévue ; état ; intervalles de pause ; fin effective. Recalculer l'affichage depuis les horodatages au retour au premier plan.

Une session chronométrée se termine à son échéance, même si l'app reste en arrière-plan. Ne jamais compter du temps au-delà de la durée prévue. Empêcher deux sessions simultanées. Prévenir doubles enregistrements et doubles récompenses lors d'un redémarrage ou d'un double toucher. Une session arrêtée conserve ses minutes réellement effectuées.

Chronomètre libre resté actif après fermeture : demander confirmation du temps au retour si la durée paraît anormale.

Notifications locales de fin lorsque l'environnement le permet. Le refus des notifications ne bloque pas le timer.

## 10. Blocage des distractions

Volontaire et lié à une session. Aucun paiement en cristaux. Séparer : interface ; permissions ; implémentations natives par plateforme.

Vérifier les API et règles officielles actuelles d'iOS et Android. N'inventer aucune API universelle.

Le blocage commence au lancement et est retiré à la pause, à la fin ou à l'abandon. Le réappliquer à la reprise. Prévoir une récupération sûre après fermeture inattendue.

Si la fonctionnalité native ne peut pas être exécutée dans l'environnement disponible : l'indiquer précisément ; garder le reste de l'app fonctionnel ; afficher « Blocage non disponible dans cette version » ; ne jamais afficher « Applications bloquées » sans état natif confirmé ; documenter la configuration et les tests restants.

## 11. Statistiques

Prévoir : sélection semaine/mois ; temps total de focus ; nombre de sessions ; durée moyenne ; histogramme par jour ; progression de l'objectif hebdomadaire ; répartition par catégorie ; heatmap globale de régularité ; historique des sessions.

**Ordre de Stats > Summary.** Filtre de période → bandeau verdict (score Discipline, temps de focus, niveaux gagnés, chacun avec son écart à la période précédente) → Discipline (avec le point faible, texte seul : l'axe mesuré le plus bas sous 60, `PRODUCT.discipline.weakThreshold`) → Character → liste des 6 indicateurs (Total focus, Missions, Journal, Temps d'écran, Blocage, Compétence ; « — » et une note là où l'appareil ne mesure pas). Les radars (Discipline, Character, Focus form) sont affichés petits à gauche avec leurs notes à droite, et empilés sous ~300 pt de large ou avec un grand texte.

Temps d'écran (onglet « Screen ») : total, moyenne par jour, catégorie principale, histogramme par jour, répartition par catégorie et par appli, filtre par catégorie ; la catégorie d'une appli (proposée par Android) est modifiable. Android : mesuré via l'accès à l'usage et stocké jour par jour (Android ne garde qu'environ une semaine). iOS : rapport dessiné par iOS (extension DeviceActivityReport, catégories d'Apple), sans historique dans l'app. Ailleurs ou sans permission : « — » et une explication, jamais une estimation. Moins de temps que la période précédente = tendance positive.

La fiche d'une habitude a son propre calendrier de réalisation. Distinguer absence, repos prévu, objectif manqué. Permettre les corrections manuelles de sessions et les identifier comme telles. Les totaux du header, de l'accueil et de Stats viennent des mêmes calculs.

## 12. Profil, XP et réglages

Profil : photo modifiable ; pseudo ; niveau ; XP ; cristaux ; statistiques cumulées ; paramètres.

**Catégories fixes et fiche personnage.** 8 catégories fixes (migration 024), impossibles à créer, renommer ou supprimer ; on peut seulement les masquer et les réordonner. Chacune entraîne une stat : Santé → Vitalité, Apprentissage → Intelligence, Travail → Force, Relations → Charisme, Créativité → Dextérité, Esprit → Sagesse, Finances → Or, Foyer → Endurance. XP d'une stat (HYPOTHÈSE PRODUIT, `PRODUCT.categoryStats`) = XP de focus chronométré des sessions de la catégorie + 10 par habitude cochée + 15 par tâche terminée. Niveau : seuils triangulaires, pas de 30 XP. Le niveau global n'en dépend pas. Radar dans l'onglet Stats (vue résumé, au-dessus de « Forme actuelle ») à N axes (catégories visibles, au moins 3), icône au bout de chaque axe, anneaux tous les 5 niveaux, contour pointillé = niveaux au début de la période choisie dans Stats (jour, semaine, mois), « +N » sur les stats qui ont monté ; les niveaux sont lus à la fin de la période (aujourd'hui si elle n'est pas finie). Distinct du radar « Forme actuelle » (§7), qui mesure la productivité.

Progression provisoire, isolée dans une configuration : 1 XP par minute entière de focus enregistrée ; aucun bonus pour cocher une tâche ; niveau dérivé de seuils configurables ; aucune attribution rétroactive en double. Identifier cette règle comme hypothèse produit modifiable.

Réglages : objectifs quotidiens par jour de semaine ; jours de repos ; objectif hebdomadaire ; durée des sessions et pauses ; catégories (masquer, réordonner) ; rappels ; blocage ; export et suppression des données.

Un changement d'objectif ne réécrit pas silencieusement les scores des journées passées.

## 13. Données et cas limites

Modèles distincts : profil ; catégorie ; tâche ; habitude ; occurrence d'habitude ; session ; pauses de session ; évaluation de concentration ; objectifs datés ; transactions XP ; portefeuille et transactions de cristaux ; paramètres.

Horodatages stockés correctement ; fuseau local pour les journées. Traiter : session traversant minuit ; changement de semaine ; changement d'heure ; catégories archivées ; absence de données ; restauration après fermeture.

Répartir les minutes d'une session traversant minuit entre les journées concernées. Identifiants stables et opérations atomiques pour l'enregistrement d'une session et de ses récompenses.

Données de démonstration uniquement via un mode démo explicite. Un nouvel utilisateur commence avec des données réelles vides.

## 14. Validation et livraison

Tester en priorité : fiabilité du timer ; pauses et reprise ; fermeture/réouverture ; calculs des scores et totaux ; changement de date ; habitudes récurrentes ; prévention des doublons ; persistance.

Vérifier visuellement sur plusieurs tailles de téléphone : header compact ; calendrier immédiatement dessous ; pas de chevauchement ; libellés lisibles ; cibles tactiles suffisantes ; grands textes ; contraste sur le paysage ; clavier et formulaires.

Livrer : 1) code complet et structuré ; 2) instructions exactes de lancement ; 3) fonctionnalités réellement disponibles ; 4) limitations et dépendances natives restantes ; 5) résumé des vérifications effectuées ; 6) hypothèses produit centralisées et faciles à modifier.

Ne pas conclure après une simple maquette ou un plan. Implémenter le MVP par étapes jusqu'à obtenir une version exécutable et cohérente.

## 15. Campagnes événementielles (onglet Event)

Une campagne est un défi daté programmé par l'admin pour tous les joueurs (ex. « Winter Arc », 66 jours) : un nom, une description, une image, une couleur, un jour de début, une durée en jours et une liste de quêtes quotidiennes. Elle se rejoint volontairement ; rien ne change pour qui ne la rejoint pas.

**Navigation.** Quêtes a trois filtres : Daily · Special · Event. Event remplace l'ancien filtre XP. Il montre la ou les campagnes rejointes (bannière avec l'image, « Jour X / N », quêtes du jour cochables), puis les campagnes à rejoindre, puis les bilans des campagnes terminées ; sinon « Aucun événement pour l'instant ». Un point sur l'onglet Event signale des quêtes de campagne restant à faire aujourd'hui. Le filtre de catégorie y est grisé (une quête de campagne n'a pas de catégorie). Toucher une bannière ouvre l'écran de la campagne : image, description, rejoindre / quitter, quêtes du jour, grille des N jours, série, taux, règles, puis le bilan à la fin. Les quêtes XP de la semaine restent sur le tableau des quêtes (header) et sont résumées sur l'accueil (« Quêtes 2/6 »).

**Séparation.** Les quêtes de campagne ne sont pas des habitudes : elles ont leurs propres données (inscription, coches) et ne modifient ni les habitudes, ni leurs séries, ni la grille de régularité, ni les stats Habits. À la fin, le bilan propose « Garder comme habitude » sur chaque quête cochée : c'est le seul moment où une quête de campagne devient une habitude, au choix de l'utilisateur.

**Quêtes d'une campagne.** Toutes sont quotidiennes. Deux sortes : *à cocher* (discipline déclarée : « Lever 6 h ») et *mesurée* (même liste de mesures que les quêtes XP, avec un objectif par jour : « 25 min de focus »). Une quête à cocher ne se coche que le jour même ; les jours passés sont en lecture seule. Une quête mesurée se valide seule sur les données que l'app enregistre ce jour-là.

**Jours comptés.** Du jour d'inscription (ou du début de la campagne si l'inscription est antérieure) jusqu'au dernier jour. Un jour est réussi quand toutes ses quêtes sont faites. Quitter une campagne supprime son inscription et ses coches (confirmation) ; l'XP déjà gagnée reste.

**Récompenses.** XP du jour quand un jour est réussi (une fois, clé `campaign:<id>:<jour>`), bonus de fin si le taux de jours réussis atteint le seuil (`PRODUCT.campaigns.successRate`, clé `campaign:<id>:finish`). Payées automatiquement, comme les quêtes XP.

**Bilan.** Jours réussis / jours comptés, taux, meilleure série, réussite par quête, XP gagnée, badge si le seuil est atteint. Il reste consultable après la fin, même si l'admin supprime la campagne (copie locale prise à l'inscription et rafraîchie tant qu'elle est en ligne).

**Admin.** Réglages > Admin > Campagnes : créer, modifier, supprimer. Image : une image de la bibliothèque de l'app ou une adresse https. Bornes dans `PRODUCT.campaigns` et identiques côté serveur. Lecture publique `GET /campaigns/live`, écriture admin `/admin/campaigns`.

**Hors ligne.** La dernière copie des campagnes reste utilisée ; inscriptions et coches sont locales (non synchronisées dans cette version).

## 16. Classement mondial (onglet Leaderboard)

Cinquième onglet de la barre (couronne). Facultatif : il faut un compte cloud et rejoindre le classement (feuille « Join the ranking », qui dit ce qui devient public). Quitter supprime les lignes et la photo du serveur.

**Ce qui est classé.** Uniquement ce que l'app mesure elle-même : le focus du minuteur (jamais une saisie manuelle ni une session corrigée), les jours actifs (≥ `PRODUCT.leaderboard.activeDayMinSec` de focus minuteur dans la journée) et le temps d'écran moyen par jour complet là où Android le mesure. Habitudes, tâches, journal et campagnes se cochent à la main : ils ne comptent jamais. Le niveau est affiché mais ne sert pas à classer (une partie de l'XP vient de cases cochées).

**Périodes et métriques.** Semaine (locale, du lundi), mois, depuis toujours. Quatre classements : Power, Focus, Streak (jours actifs), Screen (le moins de temps d'écran ; seulement les joueurs mesurés avec au moins un jour actif).

**Power (0–1000), calculé par le serveur.** 50 % focus (plafonné à 2 h par jour de la période), 30 % régularité (jours actifs ÷ jours de la période), 20 % temps d'écran (1 h 30 par jour ou moins = plein, 6 h = 0). Écran non mesuré (iOS, web, accès refusé) : moitié des points, pour que couper l'accès ne fasse pas gagner. Depuis toujours : au moins 30 jours au dénominateur. Valeurs dans `PRODUCT.leaderboard.score` et `server/api/src/leaderboard.ts` (le serveur fait foi).

**Affiché.** Podium des trois premiers, puis la liste : rang, photo (ou logo de l'app), pseudo (nom du profil), niveau, focus, temps d'écran (« — » s'il n'est pas mesuré), jours actifs, valeur classée. Barre « moi » en bas (rang, valeur), fiche joueur au toucher (détail de Power). Démo : joueurs fictifs marqués « Demo players », la base de démo joue « moi ».

**Hors ligne.** La dernière copie de chaque classement reste affichée (« Offline · updated hh:mm »).
