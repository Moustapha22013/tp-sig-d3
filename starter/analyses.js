// Analyses complémentaires : cartographie avancée (bivariée, Dorling), vues liées (brossage, petits multiples),
// récit guidé (annotations, étapes, défilement) et qualité des données.
import {
  AUTEUR, DATE_CARTE, charger, joindre, jointureSpatiale, classer, creerCarte, legendeClasses,
  fr, entier, un, pct, nombre, afficherErreur, estNouakchott
} from "./commun.js";

const d3 = window.d3;

let J, osm, geoBrut, eds, codps;
try {
  const base = await charger({points: true});
  geoBrut = base.geoBrut; osm = base.osm;
  J = joindre(base.lignes, base.geoBrut, base.table);
  [eds, codps] = await Promise.all([
    d3.csv("../data/eds_2019_2021_regions.csv", d3.autoType),
    d3.csv("../data/bonus/population_2022_codps.csv", d3.autoType)
  ]);
} catch (err) {
  if (!document.getElementById("erreur").textContent) afficherErreur("Erreur : " + err.message);
  throw err;
}
document.getElementById("etat").style.display = "none";

const {geo, wilayas, national: N} = J;
const par = nom => wilayas.find(d => d.nom === nom);
const occ = d => d.taux_occupation_14_64;
const bleus = classer(wilayas.map(occ), "jenks", d3.schemeBlues[5]); // mêmes classes que la partie 1
const liste = noms => noms.length <= 1 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
const infobulle = (sel, f) => sel.selectAll("title").data(d => [d]).join("title").text(f);

// ===========================================================================
// Carte bivariée 3 × 3 (chômage × activité)
// ===========================================================================
{
  const ch = d => d.taux_chomage_14_64, ac = d => d.taux_activite_14_64;
  const terciles = f => [d3.quantile(wilayas, 1 / 3, f), d3.quantile(wilayas, 2 / 3, f)];
  const sCh = terciles(ch), sAc = terciles(ac);
  const classe3 = (v, s) => v < s[0] ? 0 : v < s[1] ? 1 : 2;
  // Palette bivariée (J. Stevens) : ligne = activité (bas → haut), colonne = chômage (bas → haut).
  const BIV = [["#e8e8e8", "#e4acac", "#c85a5a"], ["#b0d5df", "#ad9ea5", "#985356"], ["#64acbe", "#627f8c", "#574249"]];
  const cellule = d => [classe3(ac(d), sAc), classe3(ch(d), sCh)];
  const couleur = d => { const [i, j] = cellule(d); return BIV[i][j]; };

  const carte = creerCarte("#a2-carte", wilayas, geo, {idMotif: "h-a2"});
  carte.formes.attr("fill", couleur);
  infobulle(carte.formes, d => `${d.nom} : activité ${pct(ac(d))}, chômage ${pct(ch(d))}`);

  // Légende carrée 3 × 3 avec les seuils.
  const c = 46, L = 350, H = 230, x0 = 92, y0 = 22;
  const svg = d3.select("#a2-legende").append("svg").attr("viewBox", `0 0 ${L} ${H}`).style("max-width", "330px")
    .attr("role", "img").attr("aria-label", "Légende bivariée 3 sur 3");
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const n = wilayas.filter(d => cellule(d)[0] === i && cellule(d)[1] === j).length;
    svg.append("rect").attr("x", x0 + j * c).attr("y", y0 + (2 - i) * c).attr("width", c).attr("height", c).attr("fill", BIV[i][j]);
    svg.append("text").attr("x", x0 + j * c + c / 2).attr("y", y0 + (2 - i) * c + c / 2).attr("dy", "0.35em")
      .attr("text-anchor", "middle").attr("font-size", 11).attr("fill", i + j >= 3 ? "#fff" : "#333").text(n || "");
  }
  const t = (x, y, s, o = {}) => svg.append("text").attr("x", x).attr("y", y).attr("font-size", o.size ?? 10.5)
    .attr("text-anchor", o.anchor ?? "middle").attr("fill", "#444").attr("font-weight", o.bold ? 700 : 400).text(s);
  t(x0 + 1.5 * c, y0 + 3 * c + 30, "Chômage →", {bold: true});
  [sCh[0], sCh[1]].forEach((s, k) => t(x0 + (k + 1) * c, y0 + 3 * c + 13, un(s)));
  t(x0 - 8, y0 - 8, "↑ Activité", {anchor: "start", bold: true});
  [sAc[1], sAc[0]].forEach((s, k) => t(x0 - 6, y0 + (k + 1) * c + 4, un(s), {anchor: "end"}));
  t(x0 + 3 * c + 6, y0 + 10, "fort chômage", {anchor: "start", size: 9.5});
  t(x0 + 3 * c + 6, y0 + 22, "et forte activité", {anchor: "start", size: 9.5});
  d3.select("#a2-legende").append("p").attr("class", "legende-note").html(
    `Seuils (terciles) : chômage ${un(sCh[0])} % et ${un(sCh[1])} % ; activité ${un(sAc[0])} % et ${un(sAc[1])} %.
     Chiffre dans chaque case : nombre de wilayas. Valeurs nationales : chômage ${pct(N.taux_chomage_14_64)}, activité ${pct(N.taux_activite_14_64)}.`);

  const coin = (i, j) => wilayas.filter(d => cellule(d)[0] === i && cellule(d)[1] === j);
  const hautHaut = coin(2, 2), hautBas = coin(2, 0), basBas = coin(0, 0);
  d3.select("#a2-texte").html(
    `<b>Combinaison inattendue.</b> ${liste(hautHaut.map(d => `${d.nom} (activité ${pct(ac(d))}, chômage ${pct(ch(d))})`))}
     sont dans la case foncée en haut à droite : beaucoup d'adultes s'y déclarent actifs, et beaucoup de ces actifs ne trouvent pas
     d'emploi. Une carte du seul chômage les classerait avec des wilayas peu actives ; la légende carrée montre qu'il s'agit d'un autre
     profil. À l'opposé, ${liste(hautBas.map(d => d.nom))} (case bleue en haut à gauche) combine${hautBas.length > 1 ? "nt" : ""} forte activité et faible
     chômage.${basBas.length ? ` Aucune case n'est « bonne » en soi : ${liste(basBas.map(d => d.nom))} ${basBas.length > 1 ? "ont" : "a"} un chômage bas surtout parce que peu d'adultes s'y déclarent actifs (Q11).` : ""}`);
}

// ===========================================================================
// Cartogramme de Dorling
// ===========================================================================
{
  const L = 620, H = 540;
  const svg = d3.select("#a3-carte").append("svg").attr("viewBox", `0 0 ${L} ${H}`)
    .attr("aria-label", "Cartogramme de Dorling des wilayas");
  const projection = d3.geoEqualEarth().fitExtent([[8, 8], [L - 8, H - 8]], geo);
  const chemin = d3.geoPath(projection);
  svg.append("g").selectAll("path").data(wilayas).join("path").attr("d", d => chemin(d.feature))
    .attr("fill", "#f1f0eb").attr("stroke", "#d6d4cc");
  const rayon = d3.scaleSqrt([0, d3.max(wilayas, d => d.pop_14_64)], [0, 58]);
  const noeuds = wilayas.map(d => {
    const [x, y] = chemin.centroid(d.feature);
    return {d, x, y, x0: x, y0: y, r: rayon(d.pop_14_64)};
  });
  // Attraction faible vers le centre de la wilaya, collision forte : les cercles ne se chevauchent pas.
  // Le maintien dans le cadre se fait dans la boucle, pour que la collision s'applique encore ensuite.
  const sim = d3.forceSimulation(noeuds)
    .force("x", d3.forceX(n => n.x0).strength(0.08))
    .force("y", d3.forceY(n => n.y0).strength(0.08))
    .force("collide", d3.forceCollide(n => n.r + 2).strength(1).iterations(6))
    .stop();
  for (let i = 0; i < 600; i++) {
    sim.tick(); // calcul hors animation : seule la position finale compte
    for (const n of noeuds) { n.x = Math.max(n.r + 2, Math.min(L - n.r - 2, n.x)); n.y = Math.max(n.r + 2, Math.min(H - n.r - 2, n.y)); }
  }
  const chevauchements = d3.sum(noeuds, (a, i) => noeuds.slice(i + 1).filter(b => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 0.5).length);
  console.info("Dorling : chevauchements restants =", chevauchements);
  const g = svg.append("g").selectAll("g").data(noeuds).join("g").attr("transform", n => `translate(${n.x},${n.y})`);
  g.append("circle").attr("r", n => n.r).attr("fill", n => bleus.couleur(occ(n.d))).attr("stroke", "#fff").attr("stroke-width", 1.2);
  // Étiquettes dans un calque au-dessus de tous les cercles : dans le cercle s'il est assez grand, sinon juste dessous.
  svg.append("g").attr("pointer-events", "none").selectAll("text").data(noeuds).join("text")
    .attr("class", "etiquette-point").attr("text-anchor", "middle")
    .attr("x", n => n.x).attr("y", n => n.y).attr("dy", n => n.r > 22 ? "0.35em" : n.r + 11)
    .text(n => n.d.nom.replace("Nouakchott ", "Nkt ").replace("Dakhlet Nouadhibou", "Nouadhibou"));
  infobulle(g, n => `${n.d.nom} : ${pct(occ(n.d))} des 14-64 ans en emploi, ${entier(n.d.pop_14_64)} personnes de 14-64 ans`);

  legendeClasses("#a3-legende", bleus, {titre: "Couleur : taux d'occupation des 14-64 ans (%)", national: N.taux_occupation_14_64});
  // Légende de taille : cercles emboîtés alignés en bas, valeurs à droite.
  const ref = [400000, 200000, 50000], base = 128, cx = 70;
  const l = d3.select("#a3-legende").append("svg").attr("viewBox", "0 0 300 136").style("max-width", "300px")
    .attr("role", "img").attr("aria-label", "Taille des cercles : 50 000, 200 000 et 400 000 personnes");
  const gl = l.selectAll("g").data(ref).join("g");
  gl.append("circle").attr("cx", cx).attr("cy", v => base - rayon(v)).attr("r", rayon).attr("fill", "none").attr("stroke", "#555");
  gl.append("line").attr("x1", cx).attr("x2", cx + 90).attr("y1", v => base - 2 * rayon(v)).attr("y2", v => base - 2 * rayon(v))
    .attr("stroke", "#999").attr("stroke-dasharray", "2 2");
  gl.append("text").attr("x", cx + 94).attr("y", v => base - 2 * rayon(v)).attr("dy", "0.35em").attr("font-size", 11).text(v => `${entier(v)} pers.`);
  d3.select("#a3-legende").append("p").attr("class", "legende-note").text("Aire du cercle : personnes de 14-64 ans (même échelle d3.scaleSqrt que la carte).");

  const aire = d => d.aire, totalAire = d3.sum(wilayas, aire);
  const grandes = d3.sort(wilayas, d => -d.aire).slice(0, 3);
  const nkc = wilayas.filter(estNouakchott);
  d3.select("#a3-texte").html(`
    <p><b>Ce que montre la carte en aplats (partie 1).</b> La surface : ${liste(grandes.map(d => d.nom))} couvrent
      ${pct(100 * d3.sum(grandes, aire) / totalAire)} du territoire, donc de la carte, mais ne comptent que
      ${pct(100 * d3.sum(grandes, d => d.pop_14_64) / N.pop_14_64)} des 14-64 ans. Elle place bien chaque wilaya et ses voisines.</p>
    <p><b>Ce que montre le Dorling.</b> Les personnes : Nouakchott (trois wilayas, ${pct(100 * d3.sum(nkc, aire) / totalAire)} du territoire)
      devient le plus gros ensemble avec ${pct(100 * d3.sum(nkc, d => d.pop_14_64) / N.pop_14_64)} des 14-64 ans, et ses deux grands cercles
      clairs (Nord et Sud, sous la moyenne nationale) pèsent plus que le cercle foncé d'Inchiri, minuscule.</p>
    <p><b>Ce qu'il cache.</b> Les formes, les frontières et les distances : les cercles sont déplacés pour ne pas se chevaucher,
      et on ne peut plus mesurer une surface ni lire la géographie fine. Les deux cartes se complètent : l'une répond à « où ? »,
      l'autre à « combien de personnes ? ».</p>`);
}

// ===========================================================================
// Nuage avec brossage, carte, barres et petits multiples liés
// ===========================================================================
const etatB = {brosse: null, survol: null, selection: null}; // brosse : Set de P-codes, ou null
const vuesB = []; // fonctions de mise à jour à rappeler après chaque changement d'état
function changerB(patch) { Object.assign(etatB, patch); vuesB.forEach(f => f()); }
const actif = d => etatB.brosse == null || etatB.brosse.has(d.pcode);
function brancherB(sel) {
  sel.attr("tabindex", 0)
    .on("pointerenter focus", (e, d) => changerB({survol: d.pcode}))
    .on("pointerleave blur", () => changerB({survol: null}))
    .on("click", (e, d) => changerB({selection: etatB.selection === d.pcode ? null : d.pcode}))
    .on("keydown", (e, d) => { if (e.key === "Enter") changerB({selection: etatB.selection === d.pcode ? null : d.pcode}); });
}
function surligner(sel) {
  sel.classed("estompee", d => !actif(d))
    .classed("survol", d => d.pcode === etatB.survol)
    .classed("choisie", d => d.pcode === etatB.selection);
}

// --- Nuage + brosse
const xU = d => d.part_universite_10_plus * 100;
{
  const S = {L: 600, H: 420, g: 52, d: 18, h: 22, b: 46};
  const svg = d3.select("#b-nuage").append("svg").attr("viewBox", `0 0 ${S.L} ${S.H}`)
    .attr("aria-label", "Nuage de points : niveau d'études et taux d'occupation, avec brossage");
  const x = d3.scaleLog([0.3, 16], [S.g, S.L - S.d]);
  const y = d3.scaleLinear(d3.extent(wilayas, occ), [S.H - S.b, S.h]).nice();
  const r = d3.scaleSqrt([0, d3.max(wilayas, d => d.pop_14_64)], [3, 22]);
  svg.append("g").attr("transform", `translate(0,${S.H - S.b})`)
    .call(d3.axisBottom(x).tickValues([0.5, 1, 2, 5, 10]).tickFormat(v => `${fr.format("~f")(v)} %`));
  svg.append("g").attr("transform", `translate(${S.g},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(fr.format(".0f")));
  svg.append("text").attr("class", "titre-axe").attr("x", S.L - S.d).attr("y", S.H - 8).attr("text-anchor", "end")
    .text("Part des 10 ans et + de niveau université (échelle log.)");
  svg.append("text").attr("class", "titre-axe").attr("x", S.g + 4).attr("y", S.h - 6).text("Taux d'occupation 14-64 ans (%)");
  svg.append("line").attr("class", "ref-nationale").attr("x1", S.g).attr("x2", S.L - S.d)
    .attr("y1", y(N.taux_occupation_14_64)).attr("y2", y(N.taux_occupation_14_64));

  // La brosse est sous les points : on peut tracer un rectangle et survoler les points.
  const brosse = d3.brush().extent([[S.g, S.h], [S.L - S.d, S.H - S.b]])
    .on("brush end", ({selection}) => {
      if (!selection) { changerB({brosse: null}); return; }
      const [[x0, y0], [x1, y1]] = selection;
      changerB({brosse: new Set(wilayas.filter(d => {
        const px = x(xU(d)), py = y(occ(d));
        return px >= x0 && px <= x1 && py >= y0 && py <= y1;
      }).map(d => d.pcode))});
    });
  const gBrosse = svg.append("g").attr("class", "brosse").call(brosse);
  const points = svg.append("g").selectAll("circle").data(d3.sort(wilayas, d => -d.pop_14_64), d => d.pcode).join("circle")
    .attr("class", "point").attr("cx", d => x(xU(d))).attr("cy", d => y(occ(d))).attr("r", d => r(d.pop_14_64))
    .attr("aria-label", d => d.nom);
  brancherB(points);
  infobulle(points, d => `${d.nom} : ${pct(xU(d))} de niveau université, ${pct(occ(d))} en emploi`);
  const etiquettes = svg.append("g").selectAll("text").data(wilayas, d => d.pcode).join("text")
    .attr("class", "etiquette-point").attr("text-anchor", d => x(xU(d)) > S.L - 70 ? "end" : "middle")
    .attr("x", d => x(xU(d)) + (x(xU(d)) > S.L - 70 ? r(d.pop_14_64) : 0))
    .attr("y", d => y(occ(d)) - r(d.pop_14_64) - 4).text(d => d.nom);
  vuesB.push(() => {
    surligner(points);
    etiquettes.attr("display", d => (etatB.brosse ? etatB.brosse.has(d.pcode) : xU(d) > 1.5) || d.pcode === etatB.survol ? null : "none");
  });

  d3.select("#b-exemple").on("click", () => gBrosse.call(brosse.move, [[x(0.3) + 1, S.h], [x(1), S.H - S.b]]));
  d3.select("#b-effacer").on("click", () => gBrosse.call(brosse.move, null));
  // ?brosse=exemple dans l'adresse : ouvre la page avec la sélection d'exemple (pour la capture).
  if (new URLSearchParams(location.search).get("brosse") === "exemple") {
    setTimeout(() => d3.select("#b-exemple").dispatch("click"), 0);
  }
}

// --- Carte liée
{
  const carte = creerCarte("#b-carte", wilayas, geo, {idMotif: "h-b"});
  carte.formes.attr("fill", d => bleus.couleur(occ(d)));
  brancherB(carte.formes);
  infobulle(carte.formes, d => `${d.nom} : ${pct(occ(d))} en emploi`);
  vuesB.push(() => surligner(carte.formes));
}

// --- Barres liées
{
  const B = {L: 600, H: 15 * 22 + 40, g: 140, d: 60, h: 10, b: 28};
  const tri = d3.sort(wilayas, d => -occ(d));
  const yb = d3.scaleBand(tri.map(d => d.pcode), [B.h, B.H - B.b]).padding(0.2);
  const xb = d3.scaleLinear([0, d3.max(wilayas, occ)], [B.g, B.L - B.d]).nice();
  const svg = d3.select("#b-barres").append("svg").attr("viewBox", `0 0 ${B.L} ${B.H}`).attr("aria-label", "Classement des wilayas");
  svg.append("g").attr("transform", `translate(0,${B.H - B.b})`).call(d3.axisBottom(xb).ticks(6).tickFormat(fr.format(".0f")));
  const barres = svg.append("g").selectAll("g").data(tri, d => d.pcode).join("g").attr("class", "barre")
    .attr("transform", d => `translate(0,${yb(d.pcode)})`);
  barres.append("rect").attr("x", B.g).attr("height", yb.bandwidth()).attr("width", d => xb(occ(d)) - B.g).attr("fill", d => bleus.couleur(occ(d)));
  barres.append("text").attr("class", "nom").attr("x", B.g - 6).attr("y", yb.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.nom);
  barres.append("text").attr("class", "val").attr("x", d => xb(occ(d)) + 4).attr("y", yb.bandwidth() / 2).attr("dy", "0.35em").text(d => pct(occ(d)));
  svg.append("line").attr("class", "ref-nationale").attr("x1", xb(N.taux_occupation_14_64)).attr("x2", xb(N.taux_occupation_14_64))
    .attr("y1", B.h - 4).attr("y2", B.H - B.b);
  brancherB(barres);
  vuesB.push(() => surligner(barres));
}

// --- Texte de la sélection
vuesB.push(() => {
  const box = d3.select("#b-texte");
  if (!etatB.brosse) { box.text("Aucune sélection : tracez un rectangle dans le nuage, ou cliquez sur « Exemple »."); return; }
  const choisies = wilayas.filter(d => etatB.brosse.has(d.pcode));
  if (!choisies.length) { box.text("Le rectangle ne contient aucune wilaya."); return; }
  const fleuve = ["Trarza", "Brakna", "Gorgol", "Guidimagha"], est = ["Hodh Chargui", "Hodh El Gharbi", "Assaba", "Tagant"];
  const nF = choisies.filter(d => fleuve.includes(d.nom)).length, nE = choisies.filter(d => est.includes(d.nom)).length;
  const nN = choisies.filter(estNouakchott).length;
  box.html(`<b>${choisies.length} wilaya${choisies.length > 1 ? "s" : ""} sélectionnée${choisies.length > 1 ? "s" : ""}</b> :
    ${liste(choisies.map(d => d.nom))}. Taux d'occupation de ${pct(d3.min(choisies, occ))} à ${pct(d3.max(choisies, occ))},
    part de niveau université de ${pct(d3.min(choisies, xU))} à ${pct(d3.max(choisies, xU))}.
    Géographie : ${nF} le long du fleuve Sénégal, ${nE} dans l'est et le centre (Hodhs, Assaba, Tagant), ${nN} à Nouakchott,
    ${choisies.length - nF - nE - nN} au nord.`);
});

// --- Petits multiples femmes / hommes
{
  const lignesMM = [
    {cle: "activite", titre: "Taux d'activité", palette: d3.schemeBlues[5], f: d => d.taux_activite_14_64_femmes, h: d => d.taux_activite_14_64_hommes},
    {cle: "chomage", titre: "Taux de chômage", palette: d3.schemeOranges[5], f: d => d.taux_chomage_14_64_femmes, h: d => d.taux_chomage_14_64_hommes}
  ];
  const grille = d3.select("#b3-grille");
  lignesMM.forEach(l => {
    // Une seule échelle pour les deux cartes de la ligne : valeurs femmes ET hommes réunies.
    const cl = classer([...wilayas.map(l.f), ...wilayas.map(l.h)], "egaux", l.palette);
    for (const [sexe, acc] of [["Femmes", l.f], ["Hommes", l.h]]) {
      const cellule = grille.append("div").attr("class", "panneau mini");
      cellule.append("h3").text(`${l.titre} · ${sexe}`);
      const id = `b3-${l.cle}-${sexe}`;
      cellule.append("div").attr("id", id);
      const carte = creerCarte(`#${id}`, wilayas, geo, {idMotif: `h-${id}`});
      carte.etiquettes.remove();
      carte.formes.attr("fill", d => cl.couleur(acc(d)) ?? carte.motif);
      brancherB(carte.formes);
      infobulle(carte.formes, d => `${d.nom} · ${sexe.toLowerCase()} : ${l.titre.toLowerCase()} ${pct(acc(d))}`);
      vuesB.push(() => surligner(carte.formes));
    }
    const leg = grille.append("div").attr("class", "panneau mini-legende");
    legendeClasses(leg.node(), cl, {titre: `${l.titre} (%) : échelle commune femmes / hommes`, objet: "carte-wilaya"});
    leg.append("p").attr("class", "legende-note").text("Effectifs : les 30 valeurs (15 wilayas × femmes et hommes) réunies.");
  });
  const ecartCh = d => d.taux_chomage_14_64_femmes - d.taux_chomage_14_64_hommes;
  const ecartAc = d => d.taux_activite_14_64_hommes - d.taux_activite_14_64_femmes;
  const [maxCh] = d3.sort(wilayas, d => -ecartCh(d)), [minCh] = d3.sort(wilayas, ecartCh);
  const [maxAc] = d3.sort(wilayas, d => -ecartAc(d)), [minAc] = d3.sort(wilayas, ecartAc);
  const inverses = wilayas.filter(d => ecartCh(d) < 0);
  d3.select("#b3-texte").html(`
    <p><b>Écart femmes-hommes, en chiffres.</b> Au niveau national, ${pct(N.taux_activite_14_64_femmes)} des femmes de 14-64 ans se déclarent
      actives contre ${pct(N.taux_activite_14_64_hommes)} des hommes (${un(N.taux_activite_14_64_hommes - N.taux_activite_14_64_femmes)} points d'écart),
      et ${pct(N.taux_chomage_14_64_femmes)} des actives sont au chômage contre ${pct(N.taux_chomage_14_64_hommes)} des actifs.
      L'écart d'activité va de ${un(ecartAc(minAc))} points (${minAc.nom}) à ${un(ecartAc(maxAc))} points (${maxAc.nom}).
      L'écart de chômage est le plus grand en ${maxCh.nom} : ${pct(maxCh.taux_chomage_14_64_femmes)} chez les femmes contre
      ${pct(maxCh.taux_chomage_14_64_hommes)} chez les hommes. Il s'inverse dans ${inverses.length} wilayas
      (${liste(inverses.map(d => d.nom))}), où le chômage des femmes est plus bas, jusqu'à ${un(-ecartCh(minCh))} points en ${minCh.nom}.</p>
    <p class="note">Ces chiffres décrivent des écarts ; ces données ne permettent pas d'en dire la cause.</p>`);
}
changerB({});

// ===========================================================================
// Annotations, récit guidé (boutons) et défilement (IntersectionObserver)
// ===========================================================================
{
  const carte = creerCarte("#c-carte", wilayas, geo, {idMotif: "h-c"});
  const gAnnot = carte.svg.append("g").attr("class", "annotations").attr("pointer-events", "none");
  const oranges = classer(wilayas.map(d => d.taux_chomage_14_64), "jenks", d3.schemeOranges[5]);
  const ins = par("Inchiri"), nkn = par("Nouakchott Nord"), nks = par("Nouakchott Sud");
  const totalChomeurs = N.actifs_14_64 - N.occupes_14_64;
  const point = d => (estNouakchott(d) ? carte.cheminCarton : carte.chemin).centroid(d.feature);

  const ETAPES = [
    {indicateur: "occupation", mesure: "taux", selection: [],
      texte: `<h3>1. Les meilleures chances sont au nord</h3><p>En 2023, ${pct(occ(ins))} des 14-64 ans de l'Inchiri occupent un emploi,
        le taux le plus élevé du pays (${pct(N.taux_occupation_14_64)} au niveau national). Mais à Nouakchott Nord, la wilaya la plus dense,
        le taux n'est que de ${pct(occ(nkn))}.</p>`,
      annotations: [
        {d: ins, dx: 110, dy: -70, lignes: [`Inchiri : ${pct(occ(ins))}`, `record, sur ${entier(ins.pop_14_64)} pers.`]},
        {d: nkn, pos: [14, 232], lignes: [`Nkt Nord : ${pct(occ(nkn))}`, "sous la moyenne"]}
      ]},
    {indicateur: "chomage", mesure: "effectifs", selection: [],
      texte: `<h3>2. Mais les chômeurs sont à Nouakchott</h3><p>En nombre de personnes, la carte s'inverse : Nouakchott Sud compte
        ${entier(nks.chomeurs)} chômeurs et Nouakchott Nord ${entier(nkn.chomeurs)}, soit ${pct(100 * (nks.chomeurs + nkn.chomeurs) / totalChomeurs)}
        des chômeurs du pays. L'Inchiri en compte ${entier(ins.chomeurs)}.</p>`,
      annotations: [{d: nks, dx: 125, dy: 70, lignes: [`Nouakchott Sud : ${entier(nks.chomeurs)}`, "chômeurs, le plus grand cercle"]}]},
    {indicateur: "chomage", mesure: "taux", selection: [ins.pcode, nks.pcode],
      texte: `<h3>3. Deux wilayas, deux priorités</h3><p>Taux de chômage : ${pct(ins.taux_chomage_14_64)} en Inchiri, ${pct(nks.taux_chomage_14_64)}
        à Nouakchott Sud. Un taux élevé sur ${entier(nks.actifs_14_64)} actifs pèse plus, pour un organisme public,
        qu'un taux bas sur ${entier(ins.actifs_14_64)} actifs.</p>`,
      annotations: [
        {d: ins, dx: 110, dy: -70, lignes: [`Inchiri : ${pct(ins.taux_chomage_14_64)}`, `sur ${entier(ins.actifs_14_64)} actifs`]},
        {d: nks, dx: 125, dy: 70, lignes: [`Nouakchott Sud : ${pct(nks.taux_chomage_14_64)}`, `sur ${entier(nks.actifs_14_64)} actifs`]}
      ]},
    {libre: true, indicateur: "occupation", mesure: "taux", selection: [], annotations: [],
      texte: `<h3>4. À vous</h3><p>Le récit est terminé : les boutons au-dessus de la carte vous rendent la main. Changez d'indicateur et de
        mesure, et survolez les wilayas pour vérifier ce qui précède.</p>`}
  ];
  const etat = {etape: 0, indicateur: "occupation", mesure: "taux"};

  function dessiner() {
    const e = ETAPES[etat.etape];
    const {indicateur, mesure} = e.libre ? etat : e;
    const val = indicateur === "occupation"
      ? (mesure === "taux" ? occ : d => d.occupes_14_64)
      : (mesure === "taux" ? d => d.taux_chomage_14_64 : d => d.chomeurs);
    const cl = indicateur === "occupation" ? bleus : oranges;
    if (mesure === "taux") {
      carte.formes.attr("fill", d => cl.couleur(val(d)));
      carte.cercles(null, null);
      legendeClasses("#c-legende", cl, {titre: `${indicateur === "occupation" ? "Taux d'occupation" : "Taux de chômage"} des 14-64 ans (%)`,
        national: indicateur === "occupation" ? N.taux_occupation_14_64 : N.taux_chomage_14_64});
    } else {
      const rayon = d3.scaleSqrt([0, d3.max(wilayas, val)], [0, 30]);
      carte.formes.attr("fill", "#e8e6e0");
      carte.cercles(val, rayon, indicateur === "occupation" ? "#1f5f8b" : "#b4531f");
      d3.select("#c-legende").html(`<p class="legende-note">Aire des cercles : ${indicateur === "occupation" ? "personnes en emploi" : "chômeurs"}
        de 14-64 ans (le plus grand : ${entier(d3.max(wilayas, val))}).</p>`);
    }
    carte.formes.classed("choisie", d => e.selection.includes(d.pcode));
    infobulle(carte.formes, d => `${d.nom} : ${mesure === "taux" ? pct(val(d)) : `${entier(val(d))} personnes`}`);

    // annotations (texte + trait de rappel), chacune avec un chiffre du fichier.
    const a = gAnnot.selectAll("g.annotation").data(e.annotations, x => x.d.pcode + x.lignes[0]).join("g").attr("class", "annotation");
    a.selectAll("*").remove();
    a.each(function (x) {
      const [px, py] = point(x.d);
      const [tx, ty] = x.pos ?? [px + x.dx, py + x.dy]; // position du texte : absolue, ou décalée depuis la wilaya
      const g = d3.select(this);
      g.append("circle").attr("cx", px).attr("cy", py).attr("r", 3.5).attr("fill", "#1b2733");
      g.append("path").attr("d", `M${px},${py}L${tx - 4},${ty}`).attr("stroke", "#1b2733").attr("fill", "none");
      const t = g.append("text").attr("x", tx).attr("y", ty).attr("class", "texte-annotation");
      x.lignes.forEach((s, i) => t.append("tspan").attr("x", tx).attr("dy", i ? "1.2em" : "0.3em").attr("font-weight", i ? 400 : 700).text(s));
    });

    d3.select("#c-numero").text(`Étape ${etat.etape + 1} sur ${ETAPES.length}`);
    d3.select("#c-prec").property("disabled", etat.etape === 0);
    d3.select("#c-suiv").property("disabled", etat.etape === ETAPES.length - 1);
    d3.select("#c-libre").property("hidden", !e.libre);
    etapes.classed("active", (x, i) => i === etat.etape);
    bInd.attr("aria-pressed", o => o === etat.indicateur);
    bMes.attr("aria-pressed", o => o === etat.mesure);
  }
  function allerA(i, defiler = false) {
    etat.etape = Math.max(0, Math.min(ETAPES.length - 1, i));
    dessiner();
    if (defiler) etapes.nodes()[etat.etape].scrollIntoView?.({behavior: "smooth", block: "center"});
  }

  const etapes = d3.select("#c-etapes").selectAll("section").data(ETAPES).join("section")
    .attr("class", "etape").html(e => e.texte);
  const bInd = d3.select("#c-indicateur").selectAll("button").data(["occupation", "chomage"]).join("button").attr("type", "button")
    .text(o => o === "occupation" ? "Emploi" : "Chômage").on("click", (ev, o) => { etat.indicateur = o; dessiner(); });
  const bMes = d3.select("#c-mesure").selectAll("button").data(["taux", "effectifs"]).join("button").attr("type", "button")
    .text(o => o === "taux" ? "Taux" : "Effectifs").on("click", (ev, o) => { etat.mesure = o; dessiner(); });
  d3.select("#c-prec").on("click", () => allerA(etat.etape - 1, true));
  d3.select("#c-suiv").on("click", () => allerA(etat.etape + 1, true));

  // Défilement. Une étape devient active quand elle passe au milieu de l'écran.
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(entrees => {
      for (const en of entrees) if (en.isIntersecting) allerA(etapes.nodes().indexOf(en.target));
    }, {rootMargin: "-45% 0px -45% 0px"});
    etapes.each(function () { obs.observe(this); });
  }
  allerA(0);
}

// ===========================================================================
// Points OSM hors de toute wilaya
// ===========================================================================
{
  const {horsWilaya, bilan} = jointureSpatiale(geo, geoBrut, osm);
  const L = 620, H = 560;
  const tout = {type: "FeatureCollection", features: [...geo.features, ...horsWilaya]};
  const projection = d3.geoEqualEarth().fitExtent([[10, 10], [L - 10, H - 10]], tout);
  const chemin = d3.geoPath(projection);
  const svg = d3.select("#d1-carte").append("svg").attr("viewBox", `0 0 ${L} ${H}`)
    .attr("aria-label", "Établissements OSM dans et hors des wilayas");
  svg.append("g").selectAll("path").data(geo.features).join("path").attr("d", chemin).attr("fill", "#f1f0eb").attr("stroke", "#c9c6bd");
  const dedans = osm.features.filter(p => !horsWilaya.includes(p));
  svg.append("g").selectAll("circle").data(dedans).join("circle")
    .attr("transform", p => `translate(${projection(p.geometry.coordinates)})`).attr("r", 1.8).attr("fill", "#8a96a3");
  svg.append("g").selectAll("circle").data(horsWilaya).join("circle")
    .attr("transform", p => `translate(${projection(p.geometry.coordinates)})`).attr("r", 3.6)
    .attr("fill", "#d1495b").attr("stroke", "#fff").attr("stroke-width", .8)
    .append("title").text(p => `${p.properties.nom ?? "sans nom"} (${p.properties.amenity ?? "type vide"}) : ${p.geometry.coordinates.map(c => fr.format(".3f")(c)).join(" ; ")}`);
  const nord = horsWilaya.filter(p => p.geometry.coordinates[1] > 19);
  const fleuve = horsWilaya.filter(p => p.geometry.coordinates[1] <= 17.5);
  const autres = horsWilaya.length - nord.length - fleuve.length;
  d3.select("#d1-texte").html(`
    <p><b>${bilan.hors} établissements sur ${bilan.total}</b> (en rouge) ne tombent dans aucune wilaya ; ${bilan.dedans} sont dedans (en gris).
      La somme est conservée : ${bilan.dedans} + ${bilan.hors} = ${bilan.total}.</p>
    <ol>
      <li><b>Le long du fleuve Sénégal (${fleuve.length} points, latitude ≤ 17,5°)</b> : l'export OpenStreetMap couvre un rectangle autour du pays,
        qui déborde sur l'autre rive (Sénégal, Mali) ; d'autres points sont sur la frontière, que les limites simplifiées déplacent de quelques centaines de mètres.</li>
      <li><b>Sur la côte, autour de Nouadhibou (${nord.length} points, latitude &gt; 19°)</b> : des bâtiments au bord de l'eau tombent juste hors
        du trait de côte simplifié.</li>
      ${autres ? `<li><b>Ailleurs (${autres} points)</b> : même effet de simplification le long des frontières.</li>` : ""}
    </ol>
    <p>Ce sont des limites des fichiers, pas des erreurs du code : on les compte et on les montre, sans les rattacher en silence à la wilaya la plus proche.</p>
    <p class="note">Source : OpenStreetMap (HOT, export 2026), donnée collaborative ; limites COD-AB v03 simplifiées.</p>`);
}

// ===========================================================================
// COD-PS 2022 : jointure par P-code puis par nom
// ===========================================================================
{
  const parPcode = new Map(geo.features.map(f => [f.properties.adm1_pcode, f.properties.adm1_name]));
  const noms = new Set(geo.features.map(f => f.properties.adm1_name));
  const lignes = codps.map(l => {
    const viaCode = parPcode.get(l.ADM1_PCODE) ?? null;
    const viaNom = noms.has(l.ADM1_EN) ? l.ADM1_EN : null;
    let verdict;
    if (viaCode === l.ADM1_EN) verdict = "les deux concordent";
    else if (viaNom) verdict = `P-code faux : ${l.ADM1_PCODE} désigne ${viaCode} sur la carte`;
    else verdict = viaCode ? `nom différent ; le P-code pointe vers ${viaCode}, une autre wilaya` : "aucune correspondance";
    return {...l, viaCode, viaNom, verdict};
  });
  const nCode = lignes.filter(l => l.viaCode).length, nCodeJuste = lignes.filter(l => l.viaCode === l.ADM1_EN).length;
  const nNom = lignes.filter(l => l.viaNom).length;
  d3.select("#d2-texte").html(`
    <p><b>Par P-code</b> : ${nCode} lignes sur ${codps.length} trouvent un polygone, ce qui semble ${nCode === codps.length ? "parfait" : "presque parfait"}.
      Mais ${nCodeJuste === 0 ? "aucune ne tombe" : `${nCodeJuste} seulement tombent`} sur la bonne wilaya : le fichier COD-PS numérote les wilayas dans l'ordre alphabétique (MR01 = Adrar), alors que les limites COD-AB v03
      utilisent le code officiel (MR01 = Hodh Chargui, MR07 = Adrar). La jointure « réussit » sans erreur et attribue la population de l'Adrar au Hodh Chargui.</p>
    <p><b>Par nom</b> : ${nNom} lignes sur ${codps.length} se joignent exactement ; les autres diffèrent par l'orthographe
      (Hodh El Chargi, Tris-Zemmour, Guidimakha), la ponctuation (Dakhlet-Nouadhibou) ou le découpage (une seule « Nouakchott » pour trois wilayas
      depuis 2014). La jointure par nom échoue, mais elle échoue <i>visiblement</i>.</p>
    <p><b>Règle.</b> Un code n'est fiable que dans son propre référentiel : vérifiez que les deux fichiers utilisent la même version de P-codes
      (même source, même date) et contrôlez quelques lignes par le nom avant de faire confiance à une jointure qui ne signale aucune erreur.</p>`);
  const t = d3.select("#d2-table").append("table");
  t.append("thead").append("tr").selectAll("th")
    .data(["Ligne COD-PS (nom, P-code)", "Polygone trouvé par P-code", "Polygone trouvé par nom", "Verdict"]).join("th").text(x => x);
  t.append("tbody").selectAll("tr").data(lignes).join("tr").selectAll("td")
    .data(l => [`${l.ADM1_EN} (${l.ADM1_PCODE})`, l.viaCode ?? "aucun", l.viaNom ?? "aucun", l.verdict]).join("td").text(x => x);

  // Comparaison 2022 / 2023 avec une correspondance de noms corrigée à la main (et Nouakchott = somme des trois).
  const corr = {"Dakhlet-Nouadhibou": ["Dakhlet Nouadhibou"], "Guidimakha": ["Guidimagha"], "Hodh El Chargi": ["Hodh Chargui"],
    "Tris-Zemmour": ["Tiris Zemmour"], "Nouakchott": ["Nouakchott Nord", "Nouakchott Ouest", "Nouakchott Sud"]};
  const comp = codps.map(l => {
    const cibles = corr[l.ADM1_EN] ?? [l.ADM1_EN];
    const p2023 = d3.sum(cibles, n => par(n)?.population);
    return {nom: l.ADM1_EN, cibles: cibles.join(" + "), p2022: l.T_TL, p2023, ecart: 100 * (l.T_TL - p2023) / p2023};
  });
  const tp = d3.select("#d2-pop").append("table");
  tp.append("thead").append("tr").selectAll("th")
    .data(["COD-PS 2022", "Wilaya(s) du recensement", "Projection 2022", "Recensement 2023", "Écart"]).join("th").text(x => x);
  tp.append("tbody").selectAll("tr").data(comp).join("tr").selectAll("td")
    .data(c => [c.nom, c.cibles, entier(c.p2022), entier(c.p2023), `${c.ecart > 0 ? "+" : ""}${un(c.ecart)} %`]).join("td").text(x => x);
  const tot22 = d3.sum(codps, l => l.T_TL);
  d3.select("#d2-pop").append("p").attr("class", "note").text(
    `Total : ${entier(tot22)} en 2022 (projection) contre ${entier(N.population)} en 2023 (recensement), soit ${un(100 * (tot22 - N.population) / N.population)} %.
     Une projection n'est pas un recensement : les écarts par wilaya (de ${un(d3.min(comp, c => c.ecart))} % à ${un(d3.max(comp, c => c.ecart))} %)
     sont bien plus grands qu'une année de croissance. Ne pas mélanger les deux comme dénominateur (Q4).`);
}

// ===========================================================================
// Variable EDS avec la région fusionnée Tiris Zemmour + Inchiri
// ===========================================================================
{
  const FUSION = "Tiris Zemour et Inchiri";
  const alias = {"Hodh Echargui": "Hodh Chargui", "Hodh Gharbi": "Hodh El Gharbi"};
  const region = new Map(); // nom de wilaya → ligne EDS
  for (const r of eds) {
    if (r.region_eds === FUSION) { region.set("Tiris Zemmour", r); region.set("Inchiri", r); }
    else region.set(alias[r.region_eds] ?? r.region_eds, r);
  }
  const manquantes = wilayas.filter(d => !region.has(d.nom)).map(d => d.nom);
  if (manquantes.length) throw new Error(`EDS : wilayas sans région d'enquête : ${manquantes}`);
  const val = d => region.get(d.nom).internet_12_mois_femmes_15_49;
  const fusionnee = d => region.get(d.nom).region_eds === FUSION;
  // Classification sur les 14 régions (la région fusionnée compte une fois).
  const cl = classer(eds.map(r => r.internet_12_mois_femmes_15_49), "jenks", d3.schemePurples[5]);

  const carte = creerCarte("#d3-carte", wilayas, geo, {idMotif: "h-d3"});
  carte.formes.attr("fill", d => cl.couleur(val(d)));
  // Une seule forme pour la région fusionnée : pas de frontière intérieure, un contour pointillé autour des deux.
  const deux = wilayas.filter(fusionnee);
  carte.svg.insert("g", ".aplats").selectAll("path").data(deux).join("path")
    .attr("d", d => carte.chemin(d.feature)).attr("fill", "none").attr("stroke", "#3b2a5c").attr("stroke-width", 3.5).attr("stroke-dasharray", "6 3");
  carte.formes.filter(fusionnee).attr("stroke", "none");
  carte.etiquettes.filter(fusionnee).remove();
  const [cx, cy] = d3.geoPath(carte.projection).centroid({type: "FeatureCollection", features: deux.map(d => d.feature)});
  const r0 = region.get("Inchiri");
  const [lx, ly] = [cx + 40, cy + 40]; // dans le Tiris Zemmour, loin du contour pointillé
  const lab = carte.svg.append("text").attr("class", "texte-annotation").attr("x", lx).attr("y", ly).attr("text-anchor", "middle");
  ["Tiris Zemmour + Inchiri", `une seule région d'enquête : ${pct(val(deux[0]))}`, `(n = ${entier(r0.effectif_non_pondere_femmes)} femmes)`]
    .forEach((s, i) => lab.append("tspan").attr("x", lx).attr("dy", i ? "1.2em" : "-0.6em").attr("font-weight", i ? 400 : 700).text(s));
  infobulle(carte.formes, d => {
    const r = region.get(d.nom);
    return `${d.nom}${fusionnee(d) ? " (région EDS « Tiris Zemour et Inchiri »)" : ""} : ${pct(val(d))} ; ${entier(r.effectif_non_pondere_femmes)} femmes enquêtées`;
  });
  legendeClasses("#d3-legende", cl, {titre: "Femmes 15-49 ans ayant utilisé internet (12 mois), %", objet: "région"});
  d3.select("#d3-legende").append("p").attr("class", "legende-note").html(
    "<b>Contour pointillé</b> : Tiris Zemmour et Inchiri forment <b>une seule région</b> dans l'EDS. Leur couleur commune est une seule estimation, "
    + "pas deux mesures ; aucune wilaya ne reçoit une valeur qui n'est pas celle de sa région d'enquête. Effectifs d'enquête (non pondérés) dans le tableau.");
  const tb = d3.select("#d3-table").append("table");
  tb.append("thead").append("tr").selectAll("th").data(["Région d'enquête", "Internet, femmes 15-49 ans", "Femmes enquêtées (n)"]).join("th").text(x => x);
  tb.append("tbody").selectAll("tr").data(d3.sort(eds, r => -r.internet_12_mois_femmes_15_49)).join("tr")
    .style("font-weight", r => r.region_eds === FUSION ? 700 : null)
    .selectAll("td").data(r => [r.region_eds, pct(r.internet_12_mois_femmes_15_49), entier(r.effectif_non_pondere_femmes)]).join("td").text(x => x);
  d3.select("#d3-table").append("p").attr("class", "note").text(
    `Les effectifs vont de ${entier(d3.min(eds, r => r.effectif_non_pondere_femmes))} à ${entier(d3.max(eds, r => r.effectif_non_pondere_femmes))} femmes par région :
     chaque pourcentage est une estimation avec une marge d'erreur de plusieurs points, plus grande là où l'échantillon est petit.`);
}

d3.select("#source").html(
  `Sources : ANSADE, RGPH 2023 (<code>dataset.csv</code>) ; EDS 2019-2021 (<code>eds_2019_2021_regions.csv</code>) ; HDX COD-PS 2022 ;
   OpenStreetMap (HOT, 2026) ; limites COD-AB v03 (ANSADE / OCHA, 2024). Projection Equal Earth. Réalisation : ${AUTEUR}, ${DATE_CARTE}.`);
