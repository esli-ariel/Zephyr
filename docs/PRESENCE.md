# Présence de Zéphyr — interface 0.9

Sous la scène principale, **Plus d'options** contient le choix **Points / Mascotte** (mémorisé localement dans `zephyr.visualMode`, sans donnée de compte, d'audio ou de caméra). L'ancien buste holographique et les 15 objets en points ont été retirés.

## Globe de points (WebGL, `frontend/presence-3d.mjs`)

2 100 points sur une sphère, plus denses par endroits, avec un halo épars. Environ 900 nœuds de surface sont reliés à leurs voisins (liens cyan, liens ambre pour les nœuds chauds). La couleur suit la langue apprise au repos (anglais bleu, espagnol corail, allemand ambre, italien vert, portugais vert clair, français turquoise) puis l'état : écoute turquoise, réflexion violette, réponse ambre.

- **Repos** : rotation lente, impulsions lumineuses qui voyagent de nœud en nœud, points repoussés par le pointeur.
- **Écoute** : le globe se resserre.
- **Réflexion** : des salves d'activité se propagent de neurone en neurone (parcours en largeur du réseau) ; les nœuds touchés grossissent et blanchissent, les liens s'allument au passage.
- **Réponse** : la surface ondule en anneaux concentriques avec le volume, et un anneau sonore s'échappe à chaque pic de voix.
- **Qualité adaptative** : si le temps de calcul d'une image dépasse environ 9 ms (téléphones), le globe réduit les points à 1 300 et rafraîchit les liens une image sur deux.
- **Sans WebGL** : repli en dessin 2D du même globe (sans liens), voir `app.js`.

## Mascotte « bonhomme de mots » (`frontend/mascot.js`)

Une bulle de dialogue en SVG. Elle porte le **chapeau de la langue apprise** (béret, melon, sombrero, chapeau tyrolien, toque, toque de diplômé par défaut) et des **lettres de cette langue** tournent autour d'elle. Elle cligne, suit le pointeur du regard, se penche pour écouter, lève les yeux avec des bulles de pensée en réflexion, ouvre la bouche selon le volume et lance des étincelles en parlant. Mouvements réduits : aucun balancement ni orbite.

## Confort quotidien (`frontend/shell-ui.js`, `frontend/streak.js`)

Menu **Plus d'options** (vocal continu, réglages, caméra, essai de la voix, apparence, Sons, Sous-titres, Réduire les animations), invitation changeante sous le titre, séance du jour en tête, barre d'espace pour parler, vibration courte, bips discrets, sous-titres de la réponse parlée, série de jours calculée localement (`zephyr.days`, jamais envoyée), onboarding en trois choix à la première visite (`zephyr.onboarded`). Barre d'onglets en bas sur téléphone.

Aucun son, caméra ou donnée n'est envoyé hors de l'appareil par ces fonctions.
