// Partie 2 : récit interactif (tâches 2.2 à 2.5, avec la 2.4 facultative).
// Principe (CM 4) : UN état partagé, modifié par une seule fonction (changer), lu par toutes les vues.
import {
  AUTEUR, DATE_CARTE, SEUIL_PETITE_POPULATION, charger, joindre, classer, creerCarte, legendeClasses,
  fr, entier, un, pct, nombre, afficherErreur, estNouakchott
} from "./commun.js";

const d3 = window.d3;

let J;
try {
  const {lignes, geoBrut, table} = await charger();
  J = joindre(lignes, geoBrut, table); // jointure vérifiée : s'arrête avec un message si elle échoue
} catch (err) {
  if (!document.getElementById("erreur").textContent) afficherErreur("Erreur : " + err.message);
  throw err;
}
document.getElementById("etat").style.display = "none";

const {geo, wilayas, national: N} = J;
const parCode = new Map(wilayas.map(d => [d.pcode, d]));
const SEUIL = SEUIL_PETITE_POPULATION;

// ---------------------------------------------------------------------------
// L'état (une seule source de vérité)
// ---------------------------------------------------------------------------
const etat = {
  indicateur: "occupation", // "occupation" | "chomage"
  mesure: "taux",           // "taux" | "effectifs"
  milieu: "ensemble",       // "ensemble" | "urbain" | "rural" (chômage en taux seulement)
  axeNuage: "chomage",      // axe vertical du nuage
  survol: null,             // P-code survolé
  selection: []             // au plus deux P-codes
};

// Ce que l'état demande d'afficher : valeur, unité, population concernée, référence nationale.
function vue() {
  const {indicateur, mesure, milieu} = etat;
  if (indicateur === "occupation") {
    const pop = d => d.pop_14_64;
    return mesure === "taux"
      ? {taux: true, valeur: d => d.taux_occupation_14_64, national: N.taux_occupation_14_64, pop, popLib: "personnes de 14-64 ans",
         libelle: "Taux d'occupation des 14-64 ans", palette: d3.schemeBlues[5],
         titre: "Part des 14-64 ans qui occupent un emploi, en %, par wilaya, recensement 2023. Classes : ruptures naturelles (Jenks)."}
      : {taux: false, valeur: d => d.occupes_14_64, pop, popLib: "personnes de 14-64 ans", couleur: "#1f5f8b",
         libelle: "Personnes de 14-64 ans en emploi",
         titre: "Nombre de personnes de 14-64 ans en emploi, par wilaya, recensement 2023 (cercles : aire proportionnelle)."};
  }
  if (mesure === "effectifs") {
    return {taux: false, valeur: d => d.chomeurs, pop: d => d.actifs_14_64, popLib: "actifs de 14-64 ans", couleur: "#b4531f",
      libelle: "Chômeurs de 14-64 ans (actifs − occupés)",
      titre: "Nombre de chômeurs de 14-64 ans (actifs − occupés), par wilaya, recensement 2023 (cercles : aire proportionnelle)."};
  }
  const col = milieu === "ensemble" ? "taux_chomage_14_64" : `taux_chomage_14_64_${milieu}`;
  const pop = milieu === "ensemble" ? d => d.actifs_14_64
    : d => d[milieu === "rural" ? "population_rurale" : "population_urbaine"] ?? null;
  const ici = milieu === "ensemble" ? "" : ` en milieu ${milieu}`;
  return {taux: true, valeur: d => d[col] ?? null, national: N[col], pop, palette: d3.schemeOranges[5],
    popLib: milieu === "ensemble" ? "actifs de 14-64 ans" : `habitants ${milieu === "rural" ? "ruraux" : "urbains"} (tous âges)`,
    libelle: `Taux de chômage des 14-64 ans${ici}`,
    titre: `Chômeurs en % des actifs de 14-64 ans${ici}, par wilaya, recensement 2023 (déclaratif, pas la définition BIT des enquêtes). Classes : Jenks.`};
}
const petite = (v, d) => v.pop(d) != null && v.pop(d) < SEUIL;

// La seule fonction qui modifie l'état. Les vues ne se « surveillent » pas : elles relisent l'état.
function changer(patch, evenement) {
  const avant = {...etat};
  Object.assign(etat, patch);
  if (etat.indicateur === "occupation" || etat.mesure === "effectifs") etat.milieu = "ensemble";
  const donnees = ["indicateur", "mesure", "milieu"].some(k => avant[k] !== etat[k]);
  if (donnees) majDonnees();
  if (avant.axeNuage !== etat.axeNuage) majNuage();
  majSurbrillance();
  majInfobulle(evenement);
  if (avant.selection !== etat.selection) majComparaison();
}
function basculerSelection(code) {
  const s = etat.selection.includes(code)
    ? etat.selection.filter(c => c !== code)          // recliquer = désélectionner
    : [...etat.selection, code].slice(-2);             // 3e clic : la plus ancienne sort
  changer({selection: s});
}

// Survol, focus clavier, clic, Entrée : branchés de la même façon sur toutes les vues.
function brancher(sel) {
  sel.on("pointerenter", (e, d) => changer({survol: d.pcode}, e))
    .on("pointermove", e => placerInfobulle(e))
    .on("pointerleave", () => changer({survol: null}))
    .on("focus", (e, d) => changer({survol: d.pcode}, e))
    .on("blur", () => changer({survol: null}))
    .on("click", (e, d) => basculerSelection(d.pcode))
    .on("keydown", (e, d) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); basculerSelection(d.pcode); }
    });
}

// ---------------------------------------------------------------------------
// Commandes
// ---------------------------------------------------------------------------
function groupe(id, options, cle) {
  return d3.select(id).selectAll("button").data(options).join("button").attr("type", "button")
    .text(o => o.texte).on("click", (e, o) => changer({[cle]: o.valeur}));
}
const bIndic = groupe("#choix-indicateur", [{valeur: "occupation", texte: "Emploi"}, {valeur: "chomage", texte: "Chômage"}], "indicateur");
const bMesure = groupe("#choix-mesure", [{valeur: "taux", texte: "Taux"}, {valeur: "effectifs", texte: "Effectifs"}], "mesure");
const bMilieu = groupe("#choix-milieu", ["ensemble", "urbain", "rural"].map(m => ({valeur: m, texte: m[0].toUpperCase() + m.slice(1)})), "milieu");
const bNuage = groupe("#choix-nuage", [{valeur: "chomage", texte: "Taux de chômage"}, {valeur: "occupation", texte: "Taux d'occupation"}], "axeNuage");
function majCommandes() {
  bIndic.attr("aria-pressed", o => o.valeur === etat.indicateur);
  bMesure.attr("aria-pressed", o => o.valeur === etat.mesure);
  bMilieu.attr("aria-pressed", o => o.valeur === etat.milieu)
    .property("disabled", etat.indicateur !== "chomage" || etat.mesure !== "taux")
    .attr("title", etat.indicateur !== "chomage" || etat.mesure !== "taux"
      ? "Le filtre par milieu ne vaut que pour le taux de chômage (le fichier ne donne pas d'effectifs par milieu)." : null);
  bNuage.attr("aria-pressed", o => o.valeur === etat.axeNuage);
}

// ---------------------------------------------------------------------------
// Vue 1 : la carte (aplats en taux, cercles proportionnels en effectifs)
// ---------------------------------------------------------------------------
const carte = creerCarte("#vue-carte", wilayas, geo, {idMotif: "hachures-p2"});
brancher(carte.formes);
let couleurDe = () => "#ccc";

function legendeCercles(rayon, v) {
  const box = d3.select("#legende").html("");
  box.append("p").attr("class", "legende-titre").text(v.libelle);
  const m = d3.max(wilayas, v.valeur);
  const arrondi = x => { const p = 10 ** Math.floor(Math.log10(x)); return Math.round(x / p) * p; };
  const refs = [...new Set([m * 0.08, m * 0.35, m].map(arrondi))];
  const svg = box.append("svg").attr("viewBox", "0 0 260 78").style("max-width", "260px")
    .attr("role", "img").attr("aria-label", "Cercles de référence");
  const g = svg.selectAll("g").data(refs).join("g").attr("transform", (d, i) => `translate(${40 + i * 85},${36})`);
  g.append("circle").attr("r", rayon).attr("fill", v.couleur).attr("fill-opacity", .78);
  g.append("text").attr("y", 50).attr("text-anchor", "middle").attr("font-size", 11).text(entier);
  box.append("p").attr("class", "legende-note").text("Même échelle (d3.scaleSqrt) que la carte : l'aire du cercle est proportionnelle au nombre de personnes.");
}

// ---------------------------------------------------------------------------
// Vue 2 : barres triées, liées par la clé P-code
// ---------------------------------------------------------------------------
const B = {L: 600, H: 15 * 27 + 62, gauche: 150, droite: 92, haut: 26, bas: 34};
const svgB = d3.select("#vue-barres").append("svg").attr("viewBox", `0 0 ${B.L} ${B.H}`)
  .attr("aria-label", "Classement des 15 wilayas");
const gAxe = svgB.append("g").attr("transform", `translate(0,${B.H - B.bas})`);
const titreAxe = svgB.append("text").attr("class", "titre-axe").attr("x", B.L - B.droite).attr("y", B.H - 2).attr("text-anchor", "end");
const gBarres = svgB.append("g");
const reference = svgB.append("g").attr("class", "reference").attr("pointer-events", "none");
reference.append("line").attr("y1", B.haut - 6).attr("y2", B.H - B.bas);
const refTexte = reference.append("text").attr("y", B.haut - 10).attr("text-anchor", "middle");
let barres;

function majBarres(v) {
  // Tri décroissant ; les wilayas sans valeur vont en bas (elles ne sont pas « à zéro »).
  const tri = d3.sort(wilayas, d => v.valeur(d) == null ? Infinity : -v.valeur(d));
  const y = d3.scaleBand(tri.map(d => d.pcode), [B.haut, B.H - B.bas]).padding(0.2);
  const x = d3.scaleLinear([0, d3.max([...wilayas.map(v.valeur), v.taux ? v.national : 0])], [B.gauche, B.L - B.droite]).nice();
  const t = svgB.transition().duration(750);

  // .data(wilayas, d => d.pcode) : la clé P-code associe chaque groupe <g> à SA wilaya, quel que soit l'ordre.
  //  - entrée : au premier rendu, crée un <g> par wilaya (rectangle, nom, valeur) ;
  //  - mise à jour : à chaque changement d'indicateur, de mesure ou de milieu, le MÊME <g> glisse à son
  //    nouveau rang et sa barre change de longueur (transition) ;
  //  - sortie : supprimerait la barre d'une wilaya absente des données (jamais ici : toujours 15 wilayas).
  barres = gBarres.selectAll("g.barre").data(wilayas, d => d.pcode).join(
    entree => {
      const g = entree.append("g").attr("class", "barre").attr("tabindex", 0).attr("role", "button")
        .attr("transform", d => `translate(0,${y(d.pcode)})`);
      g.append("rect").attr("x", B.gauche).attr("width", 0);
      g.append("text").attr("class", "nom").attr("x", B.gauche - 6).attr("text-anchor", "end").attr("dy", "0.35em");
      g.append("text").attr("class", "val").attr("x", B.gauche + 4).attr("dy", "0.35em");
      return g;
    },
    maj => maj,
    sortie => sortie.remove()
  );
  barres.attr("aria-label", d => `${d.nom} : ${v.taux ? pct(v.valeur(d)) : nombre(v.valeur(d))}`);
  barres.transition(t).attr("transform", d => `translate(0,${y(d.pcode)})`);
  barres.select("rect").attr("height", y.bandwidth()).attr("fill", d => couleurDe(d))
    .transition(t).attr("width", d => v.valeur(d) == null ? 0 : x(v.valeur(d)) - B.gauche);
  barres.select(".nom").attr("y", y.bandwidth() / 2).text(d => d.nom + (v.taux && petite(v, d) ? " ⚠" : ""));
  barres.select(".val").attr("y", y.bandwidth() / 2)
    .text(d => v.valeur(d) == null ? "donnée absente (pas de milieu rural)" : v.taux ? pct(v.valeur(d)) : entier(v.valeur(d)))
    .transition(t).attr("x", d => (v.valeur(d) == null ? B.gauche : x(v.valeur(d))) + 4);
  gAxe.transition(t).call(d3.axisBottom(x).ticks(5).tickFormat(v.taux ? fr.format(".0f") : fr.format(",.0f")));
  titreAxe.text(v.taux ? "en %" : "personnes");
  brancher(barres);

  // Trait de référence : la valeur nationale vient de la ligne « Total », pas d'une moyenne des 15 taux.
  reference.attr("display", v.taux ? null : "none");
  if (v.taux) {
    reference.select("line").transition(t).attr("x1", x(v.national)).attr("x2", x(v.national));
    refTexte.transition(t).attr("x", x(v.national)).text(`Mauritanie : ${pct(v.national)}`);
  }
}

// ---------------------------------------------------------------------------
// Mise à jour quand indicateur / mesure / milieu changent
// ---------------------------------------------------------------------------
function majDonnees() {
  const v = vue();
  majCommandes();
  d3.select("#titre-vue").text(v.titre);
  const absentes = wilayas.filter(d => v.valeur(d) == null);
  if (v.taux) {
    const cl = classer(wilayas.map(v.valeur), "jenks", v.palette);
    couleurDe = d => cl.couleur(v.valeur(d)) ?? carte.motif;
    carte.formes.attr("fill", couleurDe);
    carte.cercles(null, null);
    legendeClasses("#legende", cl, {titre: `${v.libelle} (%)`, absentes: absentes.length, motif: carte.motif, national: v.national});
  } else {
    const rayon = d3.scaleSqrt([0, d3.max(wilayas, v.valeur)], [0, 30]);
    couleurDe = () => v.couleur;
    carte.formes.attr("fill", "#e8e6e0");
    carte.cercles(v.valeur, rayon, v.couleur);
    legendeCercles(rayon, v);
  }
  majBarres(v);

  // Avertissements : petites populations et données absentes.
  const fragiles = v.taux ? wilayas.filter(d => petite(v, d)) : [];
  const msgs = [];
  if (fragiles.length) {
    msgs.push(`⚠ Taux calculés sur moins de ${entier(SEUIL)} ${v.popLib} : ` +
      fragiles.map(d => `${d.nom} (${pct(v.valeur(d))} sur ${entier(v.pop(d))})`).join(", ") +
      ". Quelques personnes de plus ou de moins font varier ces taux de plusieurs points : à ne pas mettre en titre.");
  }
  if (absentes.length) {
    msgs.push(`Hachures : ${absentes.map(d => d.nom).join(", ")} n'ont pas de milieu ${etat.milieu} dans le recensement ` +
      "(donnée absente, pas un zéro).");
  }
  d3.select("#avertissement").property("hidden", !msgs.length).html(msgs.join("<br>"));
}

function majSurbrillance() {
  const s = d => d.pcode === etat.survol, c = d => etat.selection.includes(d.pcode);
  carte.formes.classed("survol", s).classed("choisie", c);
  carte.formes.filter(d => s(d) || c(d)).raise();
  barres.classed("survol", s).classed("choisie", c);
  points.classed("survol", s).classed("choisie", c);
  etiquettesPoints.attr("display", d => (etiquetteFixe(d) || s(d) || c(d)) ? null : "none");
}

// ---------------------------------------------------------------------------
// Infobulle (souris, toucher et clavier)
// ---------------------------------------------------------------------------
const infobulle = d3.select("#infobulle");
function placerInfobulle(e) {
  if (!e) return;
  let x, y;
  if (e.pageX != null && e.type.startsWith("pointer")) { x = e.pageX + 14; y = e.pageY + 14; }
  else {
    const r = e.target.getBoundingClientRect();
    x = r.left + window.scrollX + r.width / 2; y = r.bottom + window.scrollY + 6;
  }
  x = Math.min(x, window.scrollX + document.documentElement.clientWidth - 275);
  infobulle.style("left", `${Math.max(4, x)}px`).style("top", `${y}px`);
}
function majInfobulle(e) {
  if (!etat.survol) { infobulle.style("opacity", 0); return; }
  const d = parCode.get(etat.survol), v = vue();
  const val = v.valeur(d);
  infobulle.html(`<b>${d.nom}</b>${v.libelle} : <strong>${v.taux ? pct(val) : `${nombre(val)} personnes`}</strong>` +
    (v.taux ? `<br>Mauritanie : ${pct(v.national)}` : `<br>Part du pays : ${pct(100 * val / d3.sum(wilayas, v.valeur))}`) +
    `<br>Population concernée : ${nombre(v.pop(d))} ${v.popLib}` +
    (v.taux && petite(v, d) ? `<br>⚠ moins de ${entier(SEUIL)} personnes : taux fragile` : "") +
    `<br><span class="note">Clic ou Entrée : comparer</span>`)
    .style("opacity", 1);
  placerInfobulle(e);
}

// ---------------------------------------------------------------------------
// Comparaison de deux wilayas
// ---------------------------------------------------------------------------
const aireTotale = d3.sum(wilayas, d => d.aire);
const nat = {...N, nom: "Mauritanie", densite: N.population / aireTotale};
const LIGNES_COMPARAISON = [
  ["Taux d'occupation 14-64 ans", d => d.taux_occupation_14_64, "taux"],
  ["Taux d'activité 14-64 ans", d => d.taux_activite_14_64, "taux"],
  ["Taux de chômage 14-64 ans", d => d.taux_chomage_14_64, "taux"],
  ["Chômage, milieu urbain", d => d.taux_chomage_14_64_urbain, "taux"],
  ["Chômage, milieu rural", d => d.taux_chomage_14_64_rural, "taux"],
  ["Chômage des femmes", d => d.taux_chomage_14_64_femmes, "taux"],
  ["Chômage des hommes", d => d.taux_chomage_14_64_hommes, "taux"],
  ["Personnes en emploi", d => d.occupes_14_64, "n"],
  ["Chômeurs (actifs − occupés)", d => d.chomeurs, "n"],
  ["Population de 14-64 ans", d => d.pop_14_64, "n"],
  ["Niveau université (10 ans et +)", d => d.part_universite_10_plus * 100, "taux"],
  ["Densité (hab./km²)", d => d.densite, "d"]
];
function majComparaison() {
  const box = d3.select("#comparaison").html("");
  const choisies = etat.selection.map(c => parCode.get(c));
  if (!choisies.length) { box.append("p").attr("class", "note").text("Aucune wilaya sélectionnée : cliquez sur une wilaya, puis sur une deuxième."); return; }
  const cols = [...choisies, nat];
  const f = (v, type) => v == null ? "donnée absente" : type === "taux" ? pct(v) : type === "d" ? un(v) : entier(v);
  const ecart = (l) => {
    if (choisies.length < 2) return null;
    const [a, b] = choisies.map(l[1]);
    if (a == null || b == null) return "—";
    return l[2] === "taux" ? `${a - b > 0 ? "+" : ""}${un(a - b)} pt` : `${a - b > 0 ? "+" : ""}${l[2] === "d" ? un(a - b) : entier(a - b)}`;
  };
  const t = box.append("table");
  const entetes = ["", ...cols.map(c => c.nom), ...(choisies.length === 2 ? [`Écart (${choisies[0].nom} − ${choisies[1].nom})`] : [])];
  t.append("thead").append("tr").selectAll("th").data(entetes).join("th").text(x => x);
  t.append("tbody").selectAll("tr").data(LIGNES_COMPARAISON).join("tr")
    .selectAll("td").data(l => [l[0], ...cols.map(c => f(l[1](c), l[2])), ...(choisies.length === 2 ? [ecart(l)] : [])])
    .join("td").text(x => x);
  if (choisies.length === 1) box.append("p").attr("class", "note").text("Sélectionnez une deuxième wilaya pour comparer.");
  box.append("p").attr("class", "note").text("Source : ANSADE, RGPH 2023 (dataset.csv). Colonne « Mauritanie » : ligne Total du fichier.");
}

// ---------------------------------------------------------------------------
// Vue 3 (contre-exemple) : nuage niveau d'études × emploi, taille = population de 14-64 ans
// ---------------------------------------------------------------------------
const S = {L: 600, H: 420, g: 52, d: 18, h: 18, b: 46};
const svgS = d3.select("#vue-nuage").append("svg").attr("viewBox", `0 0 ${S.L} ${S.H}`)
  .attr("aria-label", "Nuage de points : part de niveau université et emploi par wilaya");
const xS = d3.scaleLog([0.3, 16], [S.g, S.L - S.d]);
const rS = d3.scaleSqrt([0, d3.max(wilayas, d => d.pop_14_64)], [3, 24]);
const xU = d => d.part_universite_10_plus * 100;
svgS.append("g").attr("transform", `translate(0,${S.H - S.b})`)
  .call(d3.axisBottom(xS).tickValues([0.5, 1, 2, 5, 10]).tickFormat(v => `${fr.format("~f")(v)} %`));
svgS.append("text").attr("class", "titre-axe").attr("x", S.L - S.d).attr("y", S.H - 8).attr("text-anchor", "end")
  .text("Part des 10 ans et + de niveau université (échelle logarithmique)");
const gAxeY = svgS.append("g").attr("transform", `translate(${S.g},0)`);
const titreY = svgS.append("text").attr("class", "titre-axe").attr("x", S.g + 4).attr("y", S.h - 4);
const croix = svgS.append("g").attr("class", "reference").attr("pointer-events", "none");
croix.append("line").attr("class", "h");
const croixTexte = croix.append("text").attr("text-anchor", "end");
const gPoints = svgS.append("g");
const points = gPoints.selectAll("circle").data(d3.sort(wilayas, d => -d.pop_14_64), d => d.pcode).join("circle")
  .attr("class", "point").attr("tabindex", 0).attr("role", "button").attr("aria-label", d => d.nom)
  .attr("cx", d => xS(xU(d))).attr("r", d => rS(d.pop_14_64));
const etiquetteFixe = d => xU(d) > 1.5;
const etiquettesPoints = svgS.append("g").selectAll("text").data(wilayas, d => d.pcode).join("text")
  .attr("class", "etiquette-point").attr("text-anchor", "middle").text(d => d.nom);
brancher(points);

const AXES_NUAGE = {
  chomage: {valeur: d => d.taux_chomage_14_64, libelle: "Taux de chômage 14-64 ans (%)", national: N.taux_chomage_14_64},
  occupation: {valeur: d => d.taux_occupation_14_64, libelle: "Taux d'occupation 14-64 ans (%)", national: N.taux_occupation_14_64}
};
const correlation = (xs, ys) => {
  const mx = d3.mean(xs), my = d3.mean(ys);
  return d3.sum(xs, (x, i) => (x - mx) * (ys[i] - my)) / Math.sqrt(d3.sum(xs, x => (x - mx) ** 2) * d3.sum(ys, y => (y - my) ** 2));
};
const par = nomW => wilayas.find(d => d.nom === nomW);

function majNuage() {
  const a = AXES_NUAGE[etat.axeNuage];
  const y = d3.scaleLinear(d3.extent([...wilayas.map(a.valeur), a.national]), [S.H - S.b, S.h + 10]).nice();
  const t = svgS.transition().duration(700);
  gAxeY.transition(t).call(d3.axisLeft(y).ticks(6).tickFormat(fr.format(".0f")));
  titreY.text(a.libelle);
  points.transition(t).attr("cy", d => y(a.valeur(d)));
  // Étiquette au-dessus du cercle ; Nouakchott Nord passe dessous (sinon elle chevauche Sud),
  // et les points proches du bord droit sont alignés à droite pour ne pas être coupés.
  etiquettesPoints
    .attr("text-anchor", d => xS(xU(d)) > S.L - 70 ? "end" : "middle")
    .transition(t)
    .attr("x", d => xS(xU(d)) + (xS(xU(d)) > S.L - 70 ? rS(d.pop_14_64) : 0))
    .attr("y", d => d.nom === "Nouakchott Nord"
      ? y(a.valeur(d)) + rS(d.pop_14_64) + 12
      : y(a.valeur(d)) - rS(d.pop_14_64) - 4);
  croix.select(".h").transition(t).attr("x1", S.g).attr("x2", S.L - S.d).attr("y1", y(a.national)).attr("y2", y(a.national));
  croixTexte.transition(t).attr("x", S.L - S.d).attr("y", y(a.national) - 4).text(`Mauritanie : ${pct(a.national)}`);

  const r = correlation(wilayas.map(xU), wilayas.map(a.valeur));
  const nko = par("Nouakchott Ouest"), nkn = par("Nouakchott Nord"), nks = par("Nouakchott Sud");
  const inc = par("Inchiri"), adr = par("Adrar");
  const lecture = etat.axeNuage === "chomage"
    ? `<p><b>Observation.</b> Nouakchott Ouest, la wilaya la plus diplômée (${pct(xU(nko))} de niveau université), a un chômage de
       ${pct(nko.taux_chomage_14_64)}, sous la valeur nationale (${pct(N.taux_chomage_14_64)}) ; Nouakchott Nord et Sud, moins diplômées
       (${pct(xU(nkn))} et ${pct(xU(nks))}), ont les chômages les plus élevés après Adrar (${pct(nkn.taux_chomage_14_64)} et ${pct(nks.taux_chomage_14_64)}). Sur les 15 wilayas, le lien est presque nul : r = ${fr.format(".2f")(r)}.</p>
       <p><b>Limite.</b> Ce sont 15 moyennes de wilayas : elles ne disent rien des diplômés eux-mêmes (erreur écologique).
       Le fait d'être urbain fait monter à la fois le niveau d'études et le chômage déclaré (facteur de confusion).</p>`
    : `<p><b>Observation.</b> Les wilayas plus diplômées ont plutôt un taux d'occupation plus élevé (r = ${fr.format(".2f")(r)}, 15 points),
       mais Inchiri (${pct(inc.taux_occupation_14_64)}) est loin au-dessus de toutes les autres, et Adrar, pourtant plus diplômée
       (${pct(xU(adr))}) que les wilayas du sud, a le taux le plus bas (${pct(adr.taux_occupation_14_64)}).</p>
       <p><b>Hypothèse.</b> L'activité minière, le port ou la ville expliqueraient à la fois plus d'emplois et plus de diplômés ;
       il faudrait des données par secteur d'activité et par individu pour le tester.</p>`;
  d3.select("#contre-lecture").html(lecture + `<p class="note">Taille du cercle : population de 14-64 ans. Trait : valeur nationale (ligne Total).</p>`);
}

// ---------------------------------------------------------------------------
// Textes du récit, calculés à partir des données (aucun chiffre tapé à la main)
// ---------------------------------------------------------------------------
const occ = d => d.taux_occupation_14_64;
const tri = d3.sort(wilayas, d => -occ(d));
const hautes = tri.slice(0, 4), reste = tri.slice(4);
const partDe = (groupeW, f, total) => 100 * d3.sum(groupeW, f) / total;
const nkc = wilayas.filter(estNouakchott);
const sudEst = wilayas.filter(d => ["Hodh Chargui", "Hodh El Gharbi", "Assaba", "Gorgol", "Guidimagha"].includes(d.nom));
const inc = par("Inchiri");

d3.select("#contexte").html(
  `Au recensement de 2023, la Mauritanie compte ${entier(N.population)} habitants, dont ${entier(N.pop_14_64)} de 14 à 64 ans.
   ${entier(N.occupes_14_64)} d'entre eux déclarent occuper un emploi : un taux d'occupation de ${pct(N.taux_occupation_14_64)}.
   Le taux de chômage déclaré au recensement est de ${pct(N.taux_chomage_14_64)} des actifs ; ce n'est pas le chiffre de l'enquête emploi
   de l'ANSADE (14,04 % au 3<sup>e</sup> trimestre 2026, normes du BIT) : les définitions, les dates et les méthodes diffèrent.
   Ici, tous les chiffres viennent du recensement.`);

d3.select("#observation").html(
  `${hautes.map(d => `${d.nom} (${pct(occ(d))})`).join(", ")} dépassent nettement la valeur nationale ; les onze autres wilayas sont
   entre ${pct(d3.min(reste, occ))} et ${pct(d3.max(reste, occ))}. Passez en <b>Effectifs</b> ou en <b>Chômage</b> pour voir ce que cette carte ne montre pas.`);

d3.select("#contre-texte").html(
  `Mon titre de la partie 1 affirmait que les chances d'emploi sont meilleures au nord et sur la côte. Deux vues peuvent le contredire.
   D'abord les effectifs : ces quatre wilayas ne regroupent que ${pct(partDe(hautes, d => d.pop_14_64, N.pop_14_64))} des 14-64 ans,
   ${pct(partDe(hautes, d => d.occupes_14_64, N.occupes_14_64))} des emplois et ${pct(partDe(hautes, d => d.chomeurs, N.actifs_14_64 - N.occupes_14_64))} des chômeurs
   <button class="lien-bouton" type="button" id="voir-effectifs">Voir les chômeurs en effectifs</button>.
   Ensuite le nuage ci-dessous : si le niveau d'études expliquait l'emploi, les points devraient s'aligner.`);
d3.select("#voir-effectifs").on("click", () => {
  changer({indicateur: "chomage", mesure: "effectifs"});
  document.getElementById("titre-vue").scrollIntoView({behavior: "smooth", block: "start"});
});

d3.select("#conclusion").html(`
  <p><b>Thèse nuancée.</b> En taux, la thèse tient : en 2023, ${hautes.map(d => d.nom).join(", ")} ont les plus forts taux d'occupation
  (de ${pct(occ(hautes[3]))} à ${pct(occ(hautes[0]))}, contre ${pct(N.taux_occupation_14_64)} pour le pays ; dataset.csv, colonne taux_occupation_14_64).
  En effectifs, elle ne dit pas où agir : Nouakchott (trois wilayas) et le Sud-Est (Hodh Chargui, Hodh El Gharbi, Assaba, Gorgol, Guidimagha)
  regroupent ${pct(partDe([...nkc, ...sudEst], d => d.chomeurs, N.actifs_14_64 - N.occupes_14_64))} des chômeurs du pays,
  dont ${pct(partDe(nkc, d => d.chomeurs, N.actifs_14_64 - N.occupes_14_64))} pour Nouakchott seule.</p>
  <p><b>Ce que la moyenne cache.</b> À Inchiri, le taux le plus élevé repose sur ${entier(inc.actifs_14_64)} actifs ; le chômage y est de
  ${pct(inc.taux_chomage_14_64_urbain)} en ville contre ${pct(inc.taux_chomage_14_64_rural)} en milieu rural, et de
  ${pct(inc.taux_chomage_14_64_femmes)} chez les femmes contre ${pct(inc.taux_chomage_14_64_hommes)} chez les hommes.</p>
  <p><b>Limites.</b> Une seule date (recensement fin 2023), des réponses déclarées, une moyenne par wilaya (MAUP) et aucune information
  sur la qualité des emplois (secteur informel, revenus). Ces données ne permettent pas de dire pourquoi l'emploi est plus fréquent au nord.</p>`);

d3.select("#source").html(
  `Sources : ANSADE, RGPH 2023 (<code>dataset.csv</code>) ; limites COD-AB v03 (ANSADE / OCHA, 2024). Projection Equal Earth.
   Réalisation : ${AUTEUR}, ${DATE_CARTE}. Code : D3.js 7.9.0.`);

// Premier rendu
majDonnees();
majNuage();
majSurbrillance();
majComparaison();
