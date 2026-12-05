# TP : Où sont les opportunités ?

- **Nom :** Moustapha Mohamed
- **Matricule :** 22013
- **Date :** 5 décembre 2026
- **Dépôt GitHub :** https://github.com/Moustapha22013/tp-sig-d3
- **Site déployé :** https://tp-sig-d3-pxgvjmchc-moustapha22013s-projects.vercel.app

## Captures

![Partie 1 : carte finale, ruptures naturelles (Jenks)](captures/carte.png)

![Partie 1 : la même carte en quantiles (deuxième méthode)](captures/carte_methode2.png)

![Partie 2 : récit interactif sur ordinateur (haut de page)](captures/recit_ordinateur_1.png)

![Partie 2 : récit interactif sur ordinateur (exploration, contre-exemple, nuage)](captures/recit_ordinateur_2.png)

<div class="rangee">
<img src="captures/recit_telephone_1.png" alt="Téléphone 1/3">
<img src="captures/recit_telephone_2.png" alt="Téléphone 2/3">
<img src="captures/recit_telephone_3.png" alt="Téléphone 3/3">
</div>
<p class="legende">Partie 2 : le même récit sur téléphone (375 px de large), page découpée en trois de gauche à droite.</p>

## Ce que je remarque dans les données

1. `dataset.csv` compte **16 lignes pour 15 wilayas** : la première ligne, `Total`, est la valeur nationale (4 927 532 habitants). Ce n'est pas une wilaya ; il ne faut ni la cartographier ni l'additionner aux autres.
2. **Les unités ne sont pas les mêmes d'une colonne à l'autre** : `taux_chomage_14_64` est en % (0 à 100, ex. 26,43), mais `taux_analphabetisme_15_plus`, `part_universite_10_plus` et `part_femmes` sont des proportions (0 à 1, ex. 0,3069). Le dictionnaire le précise.
3. **Les noms ne sont pas écrits pareil** : `Guidimakha` et `Nouakchott-Nord` (tiret) dans le recensement, `Guidimagha` et `Nouakchott Nord` dans le GeoJSON, `Hodh Echargui` et `Tiris Zemour et Inchiri` (une seule région) dans l'EDS.
4. **Des cellules sont vides** : `population_rurale` et `taux_chomage_14_64_rural` pour les trois wilayas de Nouakchott (pas de milieu rural). Ce n'est pas un zéro.
5. **Les sources n'ont pas la même date ni la même nature** : recensement 2023 (exhaustif, déclaratif), EDS 2019-2021 (enquête par échantillon), bac 2025 et 2026 (deux lignes par wilaya), OpenStreetMap 2026 (collaboratif).

Réponses aux questions de la tâche 0 : `taux_chomage_14_64` est en % des actifs de 14-64 ans ; `taux_analphabetisme_15_plus` est une proportion entre 0 et 1. Le fichier `eds_2019_2021_regions.csv` est la seule enquête (avec la projection de population 2022).

## Thèse initiale

> **En 2023, la part des 14-64 ans qui occupent un emploi (`taux_occupation_14_64`) est plus élevée dans les wilayas du nord et de la côte (Inchiri, Tiris Zemmour, Dakhlet Nouadhibou, Nouakchott) que dans celles du fleuve et de l'est (Gorgol, Brakna, Guidimagha, Hodhs, Assaba).**

- Colonne : `taux_occupation_14_64` (dataset.csv, RGPH 2023).
- Critère de réfutation : la thèse est fausse si une wilaya du fleuve ou de l'est a un taux plus élevé qu'une wilaya du nord ou de la côte, ou si les wilayas de Nouakchott sont sous la valeur nationale (36,22 %).

## Jointures (prédictions, diagnostic, validation)

**Prédictions (avant le code).** Quatre noms diffèrent entre `dataset.csv` et le GeoJSON (Guidimakha et les trois Nouakchott avec tiret). Sans correspondance : jointure interne = **11 lignes**, jointure à gauche = **15 lignes dont 4 sans donnée**. J'avais oublié la ligne `Total` dans mon décompte des clés sans polygone : elle n'a pas de partenaire non plus.

**Diagnostic (console, partie 1).**
- Clés du tableau sans polygone : `Total`, `Guidimakha`, `Nouakchott-Ouest`, `Nouakchott-Nord`, `Nouakchott-Sud`.
- Polygones sans ligne : `Guidimagha`, `Nouakchott Nord`, `Nouakchott Ouest`, `Nouakchott Sud`.

**Correction.** `starter/table_correspondance.csv` convertit 6 noms : 4 pour le recensement (1 orthographe : k/g ; 3 ponctuations : tiret au lieu d'espace) et 2 pour l'EDS (`Hodh Echargui`, `Hodh Gharbi`). La ligne `Total` est **écartée de la jointure** et gardée à part comme référence nationale : ce n'est pas une wilaya, et l'additionner doublerait les effectifs.

**Validation.** Après correspondance : **15 objets joints, 0 polygone sans donnée, 0 clé en double ; jointure interne = jointure à gauche = 15**. Le code s'arrête avec un message d'erreur rouge si une wilaya reste sans donnée. `python tools/audit_join.py --table-de-correspondance starter/table_correspondance.csv` donne les mêmes chiffres (il signale encore `Total`, l'EDS et le bac, voir Q2 et Q3).

**Jointure spatiale.** Après `rembobinerPourD3`, l'aire maximale d'une wilaya est de 0,0064 sr. Sans rembobinage, elle dépasse 12,57 sr (la Terre entière) et le premier point est « contenu » dans 14 polygones sur 15 : le compte est absurde, car chaque wilaya devient « tout le globe sauf elle ». Résultat : **589 points dans une wilaya + 67 hors wilaya = 656**. Ce sont les mêmes comptes que l'audit.

| Wilaya | Établissements OSM | dont universités |
|---|---:|---:|
| Nouakchott Sud | 141 | 4 |
| Nouakchott Ouest | 115 | 14 |
| Nouakchott Nord | 98 | 0 |
| Assaba | 41 | 0 |
| Brakna | 32 | 0 |
| Guidimagha | 30 | 0 |
| Adrar | 24 | 0 |
| Hodh Chargui | 21 | 1 |
| Gorgol | 20 | 0 |
| Tagant | 15 | 0 |
| Hodh El Gharbi | 14 | 0 |
| Trarza | 14 | 1 |
| Dakhlet Nouadhibou | 12 | 0 |
| Tiris Zemmour | 10 | 0 |
| Inchiri | 2 | 0 |
| **Hors de toute wilaya** | **67** | |

Les points hors wilaya sont sur la côte (ex. −17,09 ; 20,83 près de Nouadhibou) et le long du fleuve Sénégal (ex. −16,43 ; 16,20). Ils sont soit juste hors des limites simplifiées, soit de l'autre côté de la frontière (Sénégal, Mali).

## Indicateur choisi

**Taux d'occupation des 14-64 ans** (`taux_occupation_14_64` = occupés ÷ population de 14-64 ans). Il répond à « où a-t-on le plus de chances d'avoir un emploi ? ». Son dénominateur est toute la population en âge de travailler, alors que le chômage ignore les inactifs. Il ne grossit pas avec la taille de la wilaya, contrairement aux effectifs, et il se cartographie en aplats sans tromper.

Contrôle (tâche 1.4) : le taux de chômage recalculé ((actifs − occupés) ÷ actifs) égale `taux_chomage_14_64` à 0,005 point près.

| Wilaya | Chômeurs | Part des emplois du pays | Emplois pour 1 000 pers. 14-64 ans | Densité (hab./km²) |
|---|---:|---:|---:|---:|
| Inchiri | 2 593 | 1,2 % | 568,6 | 0,9 |
| Nouakchott Sud | 77 419 | 13,6 % | 346,9 | 1 835,6 |

Dénominateurs : aucun pour les chômeurs (nombre absolu) ; total national des occupés pour la part ; population de 14-64 ans pour le taux ; superficie (`area_sqkm`) pour la densité.

## Classification

| Méthode (5 classes) | Seuils (%) | Wilayas par classe (claire → foncée) |
|---|---|---|
| Ruptures naturelles (Jenks) | 32,1 · 36,9 · 43,9 · 56,9 | 1 · 6 · 4 · 3 · 1 |
| Quantiles | 33,2 · 34,5 · 37,2 · 43,9 | 3 · 3 · 3 · 3 · 3 |
| Intervalles égaux | 34,2 · 39,9 · 45,5 · 51,2 | 6 · 5 · 2 · 1 · 1 |

**Choix : Jenks, 5 classes.** Les quantiles coupent un groupe de valeurs très proches. Par exemple, Hodh Chargui (37,3 %) et Assaba (37,7 %) passent dans la 4ᵉ classe, plus foncée, alors qu'elles sont à 1,5 point de la moyenne nationale. Cela suggère un écart qui n'existe pas. À l'inverse, Nouakchott Ouest (44,2 %) et Tiris Zemmour (47,5 %) rejoignent Inchiri dans la classe la plus foncée, ce qui cache qu'Inchiri est à part. Les intervalles égaux laissent 11 wilayas dans les deux classes claires et mettent Nouakchott Sud (34,7 %) dans la même classe que le sud-est (≈ 37 %). Jenks suit les ruptures réelles : Adrar seule en bas, un groupe central autour de 32-35 %, un groupe à 37 %, le nord et la côte à 44-48 %, et Inchiri seule. La légende donne les bornes, la méthode, le nombre de wilayas par classe et la valeur nationale (36,2 %, classe 2), pour que le lecteur juge.

**Valeur égale à un seuil.** Brakna (32,10 %) tombe exactement sur le premier seuil de Jenks, car `seuilsJenks` renvoie la plus petite valeur de chaque classe. `d3.scaleThreshold` place une valeur égale au seuil dans la classe **supérieure** : Brakna est donc en classe 2 avec Jenks, mais en classe 1 avec les quantiles (seuil 33,25) et les intervalles égaux (seuil 34,22). La légende l'annonce par ses libellés « a à < b » : la borne basse est incluse, la borne haute exclue. Brakna apparaît donc bien dans « 32,1 à < 36,9 % ».

## Choix de mise en page

- **Titre qui affirme** un message vrai quelle que soit la classification (il repose sur les valeurs, pas sur les classes). Le sous-titre donne l'indicateur, sa définition, la population (14-64 ans), l'unité (%) et l'année (2023).
- **Projection Equal Earth** (aires égales) : la surface colorée est proportionnelle à la surface réelle.
- **Carton de Nouakchott** : les trois wilayas de la capitale (moins de 1 200 km² en tout) sont invisibles à l'échelle du pays. Elles sont agrandies dans le coin vide en haut à gauche et reliées à leur position par un cadre pointillé.
- **Palette séquentielle à une teinte** (Blues de ColorBrewer, lisible en niveaux de gris et par les daltoniens) : plus foncé = plus d'emploi. Le chômage utilise une autre teinte (Oranges) pour ne pas confondre les deux.
- **Données absentes hachurées**, jamais grises comme une petite valeur.
- **Ni échelle graphique ni flèche du nord** : sur une carte du pays entier en Equal Earth, l'échelle linéaire varie, et le nord est en haut comme sur toute carte du pays.
- **Partie 2** : carte et barres côte à côte sur ordinateur, l'une sous l'autre sous 760 px. Le récit suit les six étapes : question, contexte, observation, exploration, contre-exemple, conclusion.

## Interprétation (Observation, Comparaison, Interprétation, Hypothèse, Preuve, Limite)

- **Observation.** En 2023, 56,9 % des 14-64 ans d'Inchiri occupent un emploi, contre 28,6 % en Adrar.
- **Comparaison.** C'est 20,6 points de plus que la valeur nationale (36,2 %) pour Inchiri. Tiris Zemmour (47,5 %), Nouakchott Ouest (44,2 %) et Dakhlet Nouadhibou (43,9 %) sont aussi au-dessus ; les onze autres wilayas sont entre 28,6 % et 37,7 %.
- **Interprétation.** Cela suggère que les chances d'avoir un emploi sont plus élevées dans quelques wilayas du nord et de la côte. Mais ces quatre wilayas ne regroupent que 11,8 % des 14-64 ans du pays.
- **Hypothèse.** Une explication possible serait l'activité minière (Inchiri, Tiris Zemmour) et portuaire (Nouadhibou), qui attire des actifs déjà employés. Il faudrait la répartition des emplois par secteur et les migrations pour le tester.
- **Preuve.** Source : `dataset.csv`, colonnes `taux_occupation_14_64` et `pop_14_64`, ligne `Total` pour la valeur nationale, RGPH 2023.
- **Limite.** Cette conclusion dépend du découpage en wilayas (MAUP : Inchiri compte 20 603 personnes de 14-64 ans), de réponses déclarées au recensement, et ne dit rien de la qualité des emplois (informel, revenus).

## Interactions justifiées

| Interaction | Question du lecteur à laquelle elle répond | Ce qu'elle révèle | Ce qu'elle peut cacher ou fausser |
|---|---|---|---|
| Survol / focus (infobulle) | Quelle est la valeur exacte de cette wilaya, et sur combien de personnes ? | La valeur, l'unité, la valeur nationale et la population concernée | Rien de plus que les barres. Sans population affichée, un taux fragile aurait l'air solide |
| Clic : comparer deux wilayas | Ma wilaya fait-elle mieux que sa voisine, et en quoi ? | Taux et effectifs côte à côte, avec l'écart et la valeur nationale | Le choix des deux wilayas peut fabriquer un contraste (deux extrêmes) |
| Bascule taux / effectifs | Où sont les personnes, et pas seulement les chances ? | Les emplois et les chômeurs sont surtout à Nouakchott et dans le sud-est | Les cercles favorisent les grandes wilayas ; il faut lire la légende des tailles |
| Indicateur emploi / chômage | Le chômage dit-il la même chose que l'emploi ? | Un chômage bas peut cacher une faible activité (Q11) | Deux palettes différentes : on peut comparer des couleurs qui n'ont pas la même échelle |
| Filtre milieu (urbain / rural) | La valeur de la wilaya cache-t-elle un écart ville / campagne ? | Inchiri et Tiris Zemmour : chômage urbain > 35 %, rural < 4 % | Des taux ruraux sur moins de 15 000 habitants (avertissement affiché) ; Nouakchott hachuré |
| Axe du nuage (chômage / occupation) | Le niveau d'études va-t-il avec l'emploi ? | Lien presque nul avec le chômage (r = 0,12), modéré avec l'occupation (r = 0,42) | 15 points : risque d'erreur écologique, et la ville est un facteur de confusion |

Le message principal (le titre et la conclusion) se lit sans toucher à la page. Le survol ne change aucune conclusion : il ne fait que préciser. La bascule taux / effectifs et le nuage peuvent contredire la thèse.

## Ma thèse mise à l'épreuve

- **Ce que je pensais.** Le taux d'occupation est plus élevé au nord et sur la côte (Inchiri, Tiris Zemmour, Dakhlet Nouadhibou, Nouakchott) qu'au fleuve et à l'est.
- **Les vues qui l'ont testée.** La carte en taux, le passage aux effectifs, le filtre urbain / rural et le nuage niveau d'études × emploi.
- **Observation.** Inchiri, Tiris Zemmour, Nouakchott Ouest et Dakhlet Nouadhibou ont bien les quatre taux les plus élevés (43,9 à 56,9 %). Mais Nouakchott Nord (33,4 %) et Sud (34,7 %) sont **sous** la valeur nationale (36,2 %), et le sud-est (Hodh Chargui 37,3 %, Assaba 37,7 %) est **au-dessus** : mon critère de réfutation est rempli pour Nouakchott. En effectifs, les quatre wilayas les mieux placées n'ont que 14,8 % des emplois du pays, et Nouakchott (trois wilayas) concentre 45,5 % des chômeurs.
- **Interprétation.** La thèse est **nuancée** : « au nord et sur la côte » vaut pour quatre wilayas peu peuplées, pas pour Nouakchott dans son ensemble.
- **Hypothèse.** La différence entre Nouakchott Ouest et Nord / Sud pourrait venir du niveau d'études (13,8 % de niveau université contre 5,8 et 4,5 %) ou des quartiers d'activité. Ces données ne permettent pas de le tester.
- **Conclusion révisée.** En 2023 (`dataset.csv`, `taux_occupation_14_64`), les chances d'avoir un emploi sont les plus fortes à Inchiri (56,9 %), mais les besoins, en nombre de personnes, sont à Nouakchott Nord et Sud.

## Réponses Q1 à Q20

**Q1.** Avec une jointure interne, les wilayas mal orthographiées (Guidimagha et les trois Nouakchott) **disparaissent sans message** : 11 polygones au lieu de 15. Sur la carte, elles deviennent des trous ou ne sont pas dessinées ; dans une moyenne, on calcule sur 11 wilayas en croyant en avoir 15, et on perd Nouakchott, qui compte 919 000 personnes de 14-64 ans. C'est plus dangereux qu'une erreur, parce que le résultat a l'air juste.

**Q2.** `bac_2025_2026_wilaya.csv` a 30 lignes : 2 par wilaya (2025 et 2026). La jointure donne **30 lignes pour 15 polygones** (cardinalité n:1). Sur une carte, chaque wilaya est dessinée deux fois et seule la dernière couleur reste visible ; une somme des admis compte les deux années ensemble. Pour rendre la clé unique, on filtre une année (`annee == 2026`) avant de joindre, ou on prend la clé composée wilaya + année.

**Q3.** L'EDS regroupe **Tiris Zemmour et Inchiri** en une seule région (« Tiris Zemour et Inchiri »), d'où 14 lignes. Attribuer la même valeur aux deux wilayas ferait croire à deux mesures indépendantes alors qu'il n'y en a qu'une. Solution 1 : fusionner les deux polygones et dessiner une seule forme « Tiris Zemmour + Inchiri » (coût : la carte ne correspond plus au découpage officiel). Solution 2 : laisser les deux wilayas hachurées « valeur régionale commune » et afficher la valeur avec une note (coût : moins lisible, une valeur à part dans la légende).

**Q4.** Chômage : RGPH **2023** ; internet : EDS **2019-2021** ; bac : **2025 et 2026**. Le sous-titre doit nommer chaque source avec son année et dire que les dates diffèrent. Une population projetée de 2022 ne peut pas servir de dénominateur à des admis de 2025 : ce ne sont ni la même année, ni la même population (tous âges contre candidats). Il faut le nombre d'inscrits de la même année (`inscrits`).

**Q5.** `taux_chomage_14_64` est en % (18 à 38) ; `taux_analphabetisme_15_plus` est une proportion (0,31 au national). Sur un même axe, l'analphabétisme serait écrasé près de zéro, 100 fois trop petit. Écrire « % » dans les deux légendes sans multiplier par 100 afficherait « 0,31 % » d'analphabètes au lieu de 30,7 %.

**Q6.** Non, ce ne sont pas des zéros. Une wilaya à 0 université dans OSM peut en avoir que personne n'a cartographiée : l'absence dans une donnée collaborative ne prouve rien. Le chômage rural de Nouakchott est **absent** parce que Nouakchott n'a pas de milieu rural : ce n'est pas 0 %. Sur la carte, on les montre par des **hachures** avec une entrée « donnée absente (pas un zéro) » dans la légende, jamais en gris clair comme une petite valeur. Dans le code, on teste `v == null` avant l'échelle de couleur.

**Q7.** Non. Nouakchott Sud a le plus de personnes en emploi (`occupes_14_64` = 137 683), mais son taux d'occupation (`taux_occupation_14_64`) n'est que de 34,7 %, sous la moyenne. Inchiri n'a que 11 715 personnes en emploi, mais le taux le plus élevé (56,9 %).

**Q8.** En aplats, le nombre de chômeurs fonce Nouakchott Sud (77 419) et Nord (71 672), puis Hodh Chargui (28 659). Ces wilayas sont foncées parce qu'elles sont peuplées, pas parce qu'on y a plus de risque d'être au chômage. En aplats, Hodh Chargui (182 000 km²) prend aussi une énorme surface de couleur. Un nombre absolu se représente par des **cercles proportionnels** (aire ∝ effectif, `d3.scaleSqrt`).

**Q9.** Avec 15 wilayas et 5 quantiles, la classe la plus foncée contient toujours **3 wilayas**, quelles que soient les valeurs. Des valeurs très proches peuvent être séparées (37,2 % et 37,3 % dans deux classes), et une valeur extrême (Inchiri) est noyée avec deux autres. Les intervalles égaux font l'inverse : la valeur extrême étire le domaine, et ici 11 wilayas tombent dans les deux classes les plus claires.

**Q10.** Pour le taux d'occupation : les **intervalles égaux** donnent 6 · 5 · 2 · 1 · 1 wilayas, presque tout le pays en clair avec deux ou trois wilayas foncées (« quelques wilayas se détachent »). Les **quantiles** donnent 3 · 3 · 3 · 3 · 3, où les couleurs se répartissent à égalité et où le moindre écart prend une teinte différente (« un pays coupé en deux »). Aucune n'est fausse : les deux respectent les données, mais elles racontent des histoires différentes. La faute serait de ne pas dire la méthode et les bornes dans la légende.

**Q11.**

| Wilaya | Chômage (écart au national 26,4 %) | Occupation (écart au national 36,2 %) | Activité (national 49,2 %) |
|---|---:|---:|---:|
| Inchiri | 18,1 % (−8,3 pts) | 56,9 % (+20,6 pts) | 69,4 % |
| Hodh Chargui | 18,9 % (−7,5 pts) | 37,3 % (+1,1 pt) | 46,0 % |
| Guidimagha | 19,4 % (−7,1 pts) | 37,2 % (+1,0 pt) | 46,1 % |

Pour Hodh Chargui et Guidimagha, le chômage est bien plus bas que la moyenne, mais l'occupation à peine plus haute. Le **taux d'activité est plus faible** (46 % contre 49,2 %) : moins de personnes se déclarent actives. Comme le chômage se calcule sur les seuls actifs, il baisse sans qu'il y ait beaucoup plus d'emplois. Inchiri fait exception : son activité très forte (69,4 %) fait monter les deux indicateurs. Un chômage faible ne signifie donc pas un marché du travail solide.

**Q12.** Trarza : chômage urbain 28,3 %, rural 20,5 %, ensemble 23,1 %. Tiris Zemmour : urbain 35,2 %, rural 2,0 %, ensemble 25,6 %. La valeur unique de la wilaya est une moyenne pondérée qui cache un écart de 8 à 33 points entre villes et campagnes. Une valeur unique pour le pays (26,4 %) cacherait en plus l'écart entre wilayas (18,1 % à 37,8 %) et entre milieux (31,0 % en ville, 19,5 % à la campagne).

**Q13.** Parce qu'un même taux ne concerne pas le même nombre de personnes, et qu'un taux sur peu de personnes est fragile. Exemple pour le chômage : **Inchiri 18,1 %** sur 14 308 actifs, **Hodh Chargui 18,9 %** sur 151 335 actifs, soit un facteur de 10,6. Les taux sont voisins, mais il y a 2 593 chômeurs d'un côté et 28 659 de l'autre.

**Q14.** La page s'ouvre sur les **taux d'occupation**, avec la palette Blues (foncé = plus d'emploi), et les barres sont triées par ordre décroissant. Un lecteur qui ne touche à rien retient donc : « le nord et la côte vont bien ». S'il ouvrait sur les **effectifs de chômeurs**, il retiendrait : « le problème est à Nouakchott ». La palette (rouge pour le chômage) et le tri suffisent à orienter la conclusion. C'est pourquoi le titre et la conclusion citent les deux lectures.

**Q15.** En milieu rural, le chômage le plus bas est celui de **Tiris Zemmour : 2,0 %**, sur seulement **10 720 habitants ruraux** (tous âges), suivi d'Inchiri (3,6 % sur 10 527). Je ne le mettrais pas en titre : quelques personnes de plus ou de moins font varier ce taux de plusieurs points, et la page affiche un avertissement sous 15 000 personnes. Dans l'EDS, la région « Tiris Zemour et Inchiri » repose sur 787 femmes et 383 hommes enquêtés (Dakhlet Nouadhibou : 643 femmes). C'est une estimation d'échantillon, avec une marge d'erreur de plusieurs points.

**Q16.** Non. Nouakchott Ouest a la plus forte part de niveau université (13,8 %) et un chômage sous la moyenne (21,7 %), mais Nouakchott Nord et Sud (5,8 % et 4,5 %) ont parmi les chômages les plus élevés (35,8 % et 36,0 %), et Adrar (2,0 %) a le plus élevé (37,8 %). Sur 15 wilayas, la corrélation est presque nulle (r = 0,12). Même une association nette ne permettrait pas de dire que « former plus » ferait baisser le chômage : ce sont des moyennes de wilayas (erreur écologique), sans ordre dans le temps. Il faudrait des données **individuelles** (diplôme et situation d'emploi de chaque personne), suivies dans le temps, ou une évaluation d'un programme de formation.

**Q17.** La densité va de 0,3 hab./km² (Adrar, Tiris Zemmour) à 2 810 (Nouakchott Nord) ; la moyenne nationale est de 4,7. Les wilayas denses et urbaines concentrent les universités et les diplômés, et elles comptent aussi plus de personnes qui se déclarent à la recherche d'un emploi : en ville, on est moins souvent « inactif » qu'à la campagne. Le fait d'être urbain peut donc faire monter **en même temps** le niveau d'études et le chômage déclaré, sans lien direct entre les deux. C'est un facteur de confusion (corrélation log-densité × part université : r = 0,43).

**Q18.** On ne peut pas conclure. Il y a **cinq problèmes** : (1) deux dates différentes (EDS 2019-2021, recensement 2023) ; (2) 14 régions contre 15 wilayas : Tiris Zemmour et Inchiri sont fusionnées, il faut les retirer ou les fusionner, il reste 13 points ; (3) une enquête par échantillon (marges d'erreur) contre un recensement ; (4) des populations différentes (femmes de 15-49 ans contre tous les 14-64 ans) ; (5) seulement 13 moyennes régionales (erreur écologique). Sur ces 13 points, la corrélation entre l'usage d'internet des femmes et le taux d'occupation est r = 0,38 : un lien faible, sur trop peu de points et avec trop de différences de mesure pour en tirer une conclusion.

**Q19.** Exemple : un filtre « wilayas de plus de 50 000 actifs » retirerait Inchiri, Tiris Zemmour et Adrar, et donc le contre-exemple d'Adrar (nord, mais taux le plus bas). Ou un tri qui affiche seulement le « top 5 ». Une interaction qui permet vraiment de trouver un contre-exemple **montre toutes les wilayas** et **change la mesure** (taux ou effectifs, ensemble ou milieu) sans retirer de cas. Son résultat aurait pu aller contre la thèse avant qu'on la regarde.

**Q20.** Mon titre ne peut citer que **26,4 %** (RGPH 2023, 14-64 ans, déclaration au recensement), parce que ma carte vient du même fichier. Le sous-titre doit dire : « taux de chômage déclaré au recensement 2023, chômeurs en % des actifs de 14-64 ans ». On ne peut pas comparer la carte au chiffre d'une autre source (14,04 % ANSADE BIT 2026, 12,1 % ILOSTAT, 10,3 % Banque mondiale) : la définition (critères du BIT), la population (15 ans et plus), la méthode (enquête, modèle) et la date diffèrent.

## Recommandation (250 à 350 mots)

Le recensement de 2023 (ANSADE, `dataset.csv`) montre deux géographies de l'emploi qui ne se recouvrent pas.

En **taux**, les chances d'avoir un emploi sont les plus fortes à Inchiri (56,9 % des 14-64 ans en emploi, colonne `taux_occupation_14_64`), Tiris Zemmour (47,5 %), Nouakchott Ouest (44,2 %) et Dakhlet Nouadhibou (43,9 %), contre 36,2 % pour le pays (carte de la partie 1). Ces quatre wilayas ne regroupent que 11,8 % des 14-64 ans.

En **effectifs**, la vue interactive (partie 2, bascule « effectifs ») montre que Nouakchott Nord et Sud comptent à elles deux 149 091 chômeurs (actifs − occupés, 2023), soit 41 % du total national, avec des taux de chômage déclarés de 35,8 % et 36,0 %. Le Sud-Est (Hodh Chargui, Hodh El Gharbi, Assaba, Gorgol, Guidimagha) en compte 111 102 (30 %), avec un chômage bas mais une faible activité (46 % contre 49,2 %).

Je recommande de **prioriser Nouakchott Nord et Sud**, où un taux élevé touche beaucoup de personnes. En second lieu, il faut **examiner la faible activité du Sud-Est** : un chômage bas n'y signale pas un marché du travail solide, car beaucoup d'adultes ne se déclarent pas actifs. Les forts taux du nord reposent sur peu de personnes (14 308 actifs à Inchiri) et sur des écarts importants : à Inchiri, 47,4 % de chômage chez les femmes contre 11,5 % chez les hommes. Ils ne justifient pas d'y concentrer les efforts.

**Limites.** Ces chiffres sont déclaratifs, datent d'une seule année et sont des moyennes par wilaya. Ils ne disent rien de la qualité des emplois ni de leurs causes. Le chômage « BIT » mesuré par enquête (14,04 % au 3ᵉ trimestre 2026) est bien plus bas : si l'écart vient de la définition, la priorité pourrait changer. Rien ici ne prouve qu'une formation supplémentaire ferait baisser le chômage.

**Avant d'agir**, il faudrait vérifier ces écarts avec l'enquête emploi de l'ANSADE par wilaya, des données par secteur et un travail de terrain à Nouakchott Nord et Sud.

## Journal IA

| Tâche | Outil | Demande | Gardé | Vérification | Modifié ou rejeté, et pourquoi |
|---|---|---|---|---|---|
| Lecture de l'énoncé | Claude (Claude Code) | Résumer le PDF du TP et vérifier ses chiffres contre les fichiers | Le résumé et les contrôles | Chiffres comparés avec `audit_join.py` et les CSV | — |
| 1.2 à 1.6, 2.2 à 2.5 | Claude (Claude Code) | Écrire le code des parties 1 et 2 (`commun.js`, `partie1.js`, `partie2.js`, `style.css`) | Le code | Jointures et comptes comparés à `audit_join.py` ; pages testées dans le navigateur | À compléter : ce que j'ai modifié |
| Analyses complémentaires | Claude (Claude Code) | Écrire `analyses.html` et `analyses.js` (bivariée, Dorling, brossage, petits multiples, récit guidé, qualité des données) | À compléter | Pages testées ; chiffres comparés aux CSV | À compléter : ce que j'ai modifié |
| Rapport | Claude (Claude Code) | Rédiger un brouillon de `rapport.md` | À compléter | Chaque chiffre vérifié dans les fichiers | À compléter : ce que j'ai réécrit |

## Analyses complémentaires

Page dédiée : `starter/analyses.html` (lien depuis la page d'accueil du site). Captures `analyse_1.png` à `analyse_7.png` ci-dessous.

### Cartographie avancée
- **Cercles proportionnels.** Partie 2, bouton « Effectifs » : aire du cercle ∝ nombre de personnes (`d3.scaleSqrt`), légende de trois cercles de référence tracés avec la même échelle. Le cercle de Nouakchott Sud (77 419 chômeurs) est proche du plus grand cercle de la légende (80 000).
- **Carte bivariée 3 × 3.** Chômage × activité des 14-64 ans, seuils par terciles annoncés dans la légende carrée (chômage 21,1 % et 26,7 % ; activité 46,0 % et 52,7 %). **Combinaison inattendue :** Nouakchott Sud (activité 54,2 %, chômage 36,0 %) et Dakhlet Nouadhibou (61,7 %, 28,9 %) sont dans la case foncée « forte activité et fort chômage » : beaucoup d'adultes s'y déclarent actifs sans trouver d'emploi. Une carte du seul chômage les rangerait avec des wilayas peu actives ; la légende carrée montre qu'il s'agit d'un autre profil.
- **Cartogramme de Dorling.** Un cercle par wilaya, aire ∝ population de 14-64 ans, couleur = taux d'occupation (classes Jenks de la partie 1), cercles écartés avec `d3.forceSimulation` et `d3.forceCollide`. **Comparaison :** en aplats, Tiris Zemmour, Adrar et Hodh Chargui occupent 63,6 % de la carte pour 15,1 % des 14-64 ans ; dans le Dorling, Nouakchott (0,1 % du territoire) devient le plus gros ensemble avec 32,8 % des 14-64 ans. L'aplat répond à « où ? », le Dorling à « combien de personnes ? » ; le Dorling perd les formes et les frontières.

### Vues liées et brossage
- **Nuage lié.** Nuage « part de niveau université × taux d'occupation », taille = population, lié à la carte et aux barres par le survol et le clic (même état partagé).
- **Brossage.** `d3.brush` sur le nuage ; les wilayas du rectangle restent vives sur la carte, dans les barres et dans les petits multiples, les autres s'estompent. **Capture `analyse_2.png` :** les six wilayas les moins diplômées (moins de 1 % de niveau université : Assaba, Brakna, Gorgol, Guidimagha, Hodh Chargui, Hodh El Gharbi) forment **un bloc continu au sud et au sud-est** : la vallée du fleuve Sénégal et les Hodhs. Leur taux d'occupation va de 32,1 % à 37,7 %.
- **Petits multiples femmes / hommes.** Quatre cartes (activité et chômage, femmes et hommes), une échelle de couleur commune par ligne, même sélection que le nuage. **Écart décrit :** 38,5 % des femmes de 14-64 ans se déclarent actives contre 61,6 % des hommes (23,1 points) ; l'écart d'activité va de 15,3 points (Guidimagha) à 45,9 points (Tiris Zemmour). Le chômage des femmes est le plus éloigné de celui des hommes en Inchiri (47,4 % contre 11,5 %) ; il est au contraire plus bas que celui des hommes dans 4 wilayas (Gorgol, Guidimagha, Hodh Chargui, Hodh El Gharbi). Ces chiffres décrivent des écarts, sans en dire la cause.

### Annotations et défilement
- **Annotations.** Deux annotations sur la carte (texte + trait de rappel), chacune avec un chiffre du fichier : « Inchiri : 56,9 %, record, sur 20 603 pers. » et « Nouakchott Nord : 33,4 %, sous la moyenne ». Le message se lit sans survol.
- **Récit en étapes.** Boutons « Précédent / Suivant » : (1) taux d'occupation, (2) chômeurs en effectifs (cercles), (3) taux de chômage avec Inchiri et Nouakchott Sud sélectionnées. Chaque étape change l'indicateur, la mesure, la sélection et le texte.
- **Défilement.** Le même récit au défilement avec `IntersectionObserver` : la carte reste fixe (sticky) et chaque bloc de texte qui passe au milieu de l'écran active son étape ; sur téléphone, la carte reste en haut et le texte défile dessous. La 4ᵉ étape, « À vous », affiche les boutons indicateur / mesure et rend la main au lecteur.

### Qualité des données
- **Points hors du pays.** 67 établissements OSM sur 656 ne tombent dans aucune wilaya (589 + 67 = 656). 65 sont le long du fleuve Sénégal : l'export couvre un rectangle qui déborde sur l'autre rive, et la frontière simplifiée se décale de quelques centaines de mètres. 2 sont sur la côte de Nouadhibou, juste hors du trait de côte simplifié. On les montre et on les compte, sans les rattacher en silence à une wilaya.
- **P-code contre nom.** Par P-code, les 13 lignes de `population_2022_codps.csv` trouvent un polygone, mais **aucune n'est la bonne wilaya** : le COD-PS numérote dans l'ordre alphabétique (MR01 = Adrar), les limites COD-AB v03 selon le code officiel (MR01 = Hodh Chargui). Par nom, 8 lignes sur 13 se joignent ; les 5 autres échouent visiblement (orthographe, tiret, une seule « Nouakchott » pour trois wilayas). Population : 4 372 038 en 2022 (projection) contre 4 927 532 en 2023 (recensement), −11,3 %, avec des écarts de −26,4 % (Tiris Zemmour) à −2,3 % (Trarza). **Règle :** vérifier que les deux fichiers utilisent le même référentiel de codes, et contrôler quelques lignes par le nom, avant de faire confiance à une jointure qui ne signale aucune erreur.
- **EDS cartographiée honnêtement.** Usage d'internet des femmes de 15-49 ans (EDS 2019-2021). Tiris Zemmour et Inchiri sont dessinées comme **une seule région** (même couleur, pas de frontière intérieure, contour pointillé, étiquette « une seule région d'enquête : 58,8 %, n = 787 femmes ») ; la légende le dit et un tableau donne les effectifs d'enquête de chaque région (de 643 à 1 786 femmes). Aucune wilaya ne reçoit une valeur qui n'est pas celle de sa région d'enquête.

### Déploiement
- Les pages sont publiées sur Vercel (lien en en-tête), sans serveur local ; le dépôt GitHub est public.
- Vérification sur téléphone : `recit_telephone_1.png` à `recit_telephone_3.png`, prises sur le site déployé à 375 px de large ; données chargées, aucune erreur.

![Analyses complémentaires 1/7 : Carte bivariée chômage × activité, et début du cartogramme de Dorling](captures/analyse_1.png)

![Analyses complémentaires 2/7 : Cartogramme de Dorling, puis brossage dans le nuage (exemple : wilayas les moins diplômées)](captures/analyse_2.png)

![Analyses complémentaires 3/7 : Carte et barres liées à la sélection du nuage](captures/analyse_3.png)

![Analyses complémentaires 4/7 : Petits multiples femmes / hommes, puis début du récit guidé](captures/analyse_4.png)

![Analyses complémentaires 5/7 : Points hors du pays, et jointure P-code contre nom](captures/analyse_5.png)

![Analyses complémentaires 6/7 : Populations 2022 et 2023, puis carte EDS](captures/analyse_6.png)

![Analyses complémentaires 7/7 : Carte EDS : Tiris Zemmour et Inchiri en une seule région d'enquête](captures/analyse_7.png)
