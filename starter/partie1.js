// Partie 1 : la carte des opportunités (tâches 1.2 à 1.6).
// Ouvrir avec un serveur local : http://localhost:8000/starter/partie1.html, console ouverte (F12).
import {
  AUTEUR, DATE_CARTE, charger, joindre, jointureSpatiale, classer, creerCarte, legendeClasses,
  METHODES, entier, un, pct, nombre, afficherErreur
} from "./commun.js";

const d3 = window.d3;

let donnees;
try {
  const {lignes, geoBrut, table, osm} = await charger({points: true});
  console.log("Le kit fonctionne :", lignes.length, "lignes,", geoBrut.features.length, "polygones,", osm.features.length, "points.");

  // ---- Tâche 1.2 : jointure attributaire (diagnostic, correspondance, jointure à gauche, contrôles)
  const jointure = joindre(lignes, geoBrut, table);

  // ---- Tâche 1.3 : jointure spatiale
  const spatial = jointureSpatiale(jointure.geo, geoBrut, osm);

  donnees = {...jointure, spatial};
} catch (err) {
  if (!document.getElementById("erreur").textContent) afficherErreur("Erreur : " + err.message);
  throw err;
}
document.getElementById("etat").style.display = "none";

const {geo, wilayas, national, avant, controles, spatial} = donnees;

// ---- Tâche 1.4 : indicateur choisi = taux d'occupation des 14-64 ans.
// Il répond à « où a-t-on le plus de chances d'avoir un emploi ? » : son dénominateur est toute la
// population en âge de travailler (pas seulement les actifs, comme le chômage), il ne dépend pas de la
// taille de la wilaya (contrairement aux effectifs), et il se lit en aplats sans tromper.
const valeur = d => d.taux_occupation_14_64;

// Contrôle du recalcul du chômage (doit égaler taux_chomage_14_64 aux arrondis près).
const ecartMax = d3.max(wilayas, d => Math.abs(d.chomageRecalcule - d.taux_chomage_14_64));
console.info("Écart max entre chômage recalculé et fichier :", ecartMax.toFixed(3), "point");
const deux = wilayas.filter(d => ["Inchiri", "Nouakchott Sud"].includes(d.nom));
console.table(deux.map(d => ({
  wilaya: d.nom, chomeurs: Math.round(d.chomeurs), partEmploisPct: +d.partEmplois.toFixed(2),
  emploisPour1000: +d.emploisPour1000.toFixed(1), densiteHabKm2: +d.densite.toFixed(1),
  chomageRecalcule: +d.chomageRecalcule.toFixed(2), chomageFichier: d.taux_chomage_14_64
})));

// ---- Tâche 1.5 : classifications
const palette = d3.schemeBlues[5];
const classifications = Object.fromEntries(Object.keys(METHODES).map(m => [m, classer(wilayas.map(valeur), m, palette)]));
console.log("Seuils", Object.fromEntries(Object.entries(classifications).map(([m, c]) => [m, c.seuils.map(s => +s.toFixed(2))])));

// ---- Tâche 1.6 : la carte
const carte = creerCarte("#carte", wilayas, geo, {idMotif: "hachures-p1"});
const absentes = wilayas.filter(d => valeur(d) == null).length;

// ?methode=quantiles (ou egaux) dans l'adresse ouvre directement une autre classification (captures).
const demandee = new URLSearchParams(location.search).get("methode");
let methode = demandee in METHODES ? demandee : "jenks";
function dessiner() {
  const cl = classifications[methode];
  carte.formes.attr("fill", d => cl.couleur(valeur(d)) ?? carte.motif);
  carte.formes.selectAll("title").data(d => [d]).join("title")
    .text(d => `${d.nom} : ${pct(valeur(d))} des 14-64 ans en emploi, soit ${entier(d.occupes_14_64)} personnes sur ${entier(d.pop_14_64)}`);
  legendeClasses("#legende", cl, {
    titre: "Taux d'occupation des 14-64 ans (%)", absentes, motif: carte.motif, national: national.taux_occupation_14_64
  });
  d3.select("#choix-methode").selectAll("button").attr("aria-pressed", b => b === methode);
}
d3.select("#choix-methode").selectAll("button").data(Object.keys(METHODES)).join("button")
  .attr("type", "button").text(m => METHODES[m])
  .on("click", (e, m) => { methode = m; dessiner(); });
dessiner();

const tri = d3.sort(wilayas, d => -valeur(d));
const quatre = tri.slice(0, 4);
const reste = tri.slice(4);
d3.select("#a-retenir").html(
  `${quatre.map(d => `${d.nom} (${pct(valeur(d))})`).join(", ")} dépassent nettement la moyenne nationale
  (${pct(national.taux_occupation_14_64)}) ; les onze autres wilayas sont entre ${pct(d3.min(reste, valeur))}
  et ${pct(d3.max(reste, valeur))}. Attention : ces quatre wilayas ne regroupent que
  ${pct(100 * d3.sum(quatre, d => d.pop_14_64) / national.pop_14_64)} des 14-64 ans du pays, et le taux record de
  l'Inchiri repose sur ${entier(quatre[0].pop_14_64)} personnes de 14-64 ans, la plus petite population des 15 wilayas.`);

d3.select("#source").html(
  `Source : ANSADE, Recensement général de la population et de l'habitat (RGPH) 2023, fichier <code>dataset.csv</code>,
  colonne <code>taux_occupation_14_64</code> ; limites des wilayas : COD-AB v03 (ANSADE / OCHA, 2024), simplifiées.
  Carte : ${AUTEUR}, ${DATE_CARTE}. Taux déclaratifs (recensement), non comparables au chômage « BIT » des enquêtes.`);

// ---------------------------------------------------------------------------
// Annexe : tableaux des contrôles (pour le rapport)
// ---------------------------------------------------------------------------
function tableau(selecteur, colonnes, lignes) {
  const t = d3.select(selecteur).html("").append("table");
  t.append("thead").append("tr").selectAll("th").data(colonnes).join("th").text(c => c.titre);
  t.append("tbody").selectAll("tr").data(lignes).join("tr")
    .selectAll("td").data(l => colonnes.map(c => c.f(l))).join("td").text(v => v);
}

d3.select("#controles").html(`
  <ul>
    <li>Avant correspondance, clés du tableau sans polygone : <b>${avant.clesSansPolygone.join(", ")}</b></li>
    <li>Avant correspondance, polygones sans ligne : <b>${avant.polygonesSansLigne.join(", ")}</b></li>
    <li>Après correspondance : <b>${controles.objetsJoints}</b> objets joints (un par polygone),
      jointure interne = <b>${controles.jointureInterne}</b>, jointure à gauche = <b>${controles.jointureGauche}</b></li>
    <li>Polygones sans donnée : <b>${controles.sansDonnee.length}</b> ; clés en double : <b>${controles.doublons.length}</b> ;
      ligne écartée : <b>Total</b> (référence nationale, pas une wilaya)</li>
    <li>Aire max d'une wilaya : ${controles.aireMax.toExponential(2)} sr après rembobinage,
      ${un(controles.aireMaxSansRembobinage)} sr sans (la Terre entière vaut 12,57)</li>
    <li>Écart max chômage recalculé / fichier : ${d3.format(".3f")(ecartMax).replace(".", ",")} point</li>
  </ul>`);

const s = spatial.bilan;
d3.select("#spatial").append("p").html(
  `${s.dedans} points dans une wilaya + ${s.hors} hors de toute wilaya = ${s.dedans + s.hors} (total : ${s.total}, somme conservée : ${s.conserve ? "oui" : "NON"}).
   Sans rembobinage, le premier point est « contenu » dans ${s.sansRembobinage} polygones sur 15.`);
d3.select("#spatial").append("div").attr("id", "spatial-table");
tableau("#spatial-table",
  [{titre: "Wilaya", f: c => c.wilaya}, {titre: "Établissements OSM", f: c => c.etablissements}, {titre: "dont universités", f: c => c.universites}],
  d3.sort(spatial.comptes, c => -c.etablissements));

tableau("#mesures", [
  {titre: "Wilaya", f: d => d.nom},
  {titre: "Chômeurs (actifs − occupés)", f: d => entier(d.chomeurs)},
  {titre: "Part des emplois du pays", f: d => pct(d.partEmplois)},
  {titre: "Emplois pour 1 000 pers. 14-64 ans", f: d => un(d.emploisPour1000)},
  {titre: "Densité (hab./km²)", f: d => un(d.densite)},
  {titre: "Chômage recalculé / fichier", f: d => `${pct(d.chomageRecalcule)} / ${pct(d.taux_chomage_14_64)}`}
], deux);

const lignesSeuils = Object.values(classifications).map(cl => ({
  methode: cl.nom,
  seuils: cl.seuils.map(un).join(" · "),
  effectifs: cl.classes.map(c => c.effectif).join(" · ")
}));
tableau("#seuils", [
  {titre: "Méthode", f: l => l.methode}, {titre: "Seuils (%)", f: l => l.seuils},
  {titre: "Wilayas par classe (claire → foncée)", f: l => l.effectifs}
], lignesSeuils);
const changent = wilayas.filter(d => classifications.jenks.classes.findIndex(c => c.couleur === classifications.jenks.couleur(valeur(d)))
  !== classifications.quantiles.classes.findIndex(c => c.couleur === classifications.quantiles.couleur(valeur(d))));
d3.select("#seuils").append("p").attr("class", "note").text(
  `Wilayas qui changent de classe entre Jenks et quantiles : ${changent.map(d => `${d.nom} (${pct(valeur(d))})`).join(", ")}.`);
console.info("Valeur nationale (ligne Total) :", nombre(national.taux_occupation_14_64), "%");
