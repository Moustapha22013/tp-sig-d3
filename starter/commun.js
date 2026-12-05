// Code partagé par les parties 1 et 2 : chargement, jointure vérifiée, indicateurs,
// formats français, classification et dessin de la carte (Equal Earth + carton Nouakchott).
const d3 = window.d3;

export const AUTEUR = "Matricule 22013";
export const DATE_CARTE = "décembre 2026";
export const SEUIL_PETITE_POPULATION = 15000; // en dessous, un taux repose sur trop peu de personnes

// ---------------------------------------------------------------------------
// Nombres en français (espace fine insécable U+202F pour les milliers)
// ---------------------------------------------------------------------------
export const fr = d3.formatLocale({decimal: ",", thousands: " ", grouping: [3], currency: ["", " €"]});
export const entier = fr.format(",.0f");
export const un = fr.format(".1f");
export const pct = v => (v == null || !Number.isFinite(v)) ? "donnée absente" : `${un(v)} %`;
export const nombre = v => (v == null || !Number.isFinite(v)) ? "donnée absente" : entier(v);

// ---------------------------------------------------------------------------
// Chargement avec message d'erreur lisible
// ---------------------------------------------------------------------------
export function afficherErreur(message) {
  const boite = document.getElementById("erreur");
  boite.style.display = "block";
  boite.textContent = message;
  const etat = document.getElementById("etat");
  if (etat) etat.style.display = "none";
}

export async function charger({points = false} = {}) {
  try {
    const [lignes, geoBrut, table, osm] = await Promise.all([
      d3.csv("../data/dataset.csv", d3.autoType),
      d3.json("../data/geographic_data.geojson"),
      d3.csv("table_correspondance.csv"),
      points ? d3.json("../data/etablissements_enseignement_osm.geojson") : null
    ]);
    return {lignes, geoBrut, table, osm};
  } catch (err) {
    afficherErreur("Données introuvables : ouvrez la page avec un serveur local depuis la racine du TP " +
      "(Live Server ou python -m http.server 8000). Détail : " + err.message);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Tâche 1.2 : jointure attributaire à gauche (gauche = les 15 polygones), avec diagnostic
// ---------------------------------------------------------------------------
export function joindre(lignes, geoBrut, table) {
  // Rembobinage pour d3-geo (RFC 7946 → sens attendu par d3), puis contrôle d'aire.
  const geo = window.rembobinerPourD3(geoBrut);
  const aireMax = d3.max(geo.features, f => d3.geoArea(f));
  const aireMaxBrut = d3.max(geoBrut.features, f => d3.geoArea(f));
  if (!(aireMax < 0.1)) throw new Error(`Sens des anneaux incorrect : aire max = ${aireMax} sr.`);

  const nomsGeo = new Set(geo.features.map(f => f.properties.adm1_name));
  const nomsTableau = new Set(lignes.map(d => d.wilaya));

  // Diagnostic AVANT correspondance : clés sans partenaire dans les deux sens.
  const avant = {
    clesSansPolygone: [...nomsTableau].filter(n => !nomsGeo.has(n)),
    polygonesSansLigne: [...nomsGeo].filter(n => !nomsTableau.has(n))
  };

  // Correspondance des noms (sans modifier les fichiers).
  const alias = new Map(table.map(d => [d.nom_source, d.nom_geo]));
  const cle = d => alias.get(d.wilaya) ?? d.wilaya;

  // La ligne « Total » n'est pas une wilaya : c'est la référence nationale, on la met à part.
  const national = lignes.find(d => d.wilaya === "Total");
  if (!national) throw new Error("Ligne nationale « Total » absente de dataset.csv.");
  const parWilaya = d3.group(lignes.filter(d => d.wilaya !== "Total"), cle);

  const doublons = [...parWilaya].filter(([, g]) => g.length > 1).map(([k]) => k);
  const apresSansPolygone = [...parWilaya.keys()].filter(k => !nomsGeo.has(k));

  // Jointure à gauche : chaque polygone garde sa place, même sans donnée (ligne = null).
  const wilayas = geo.features.map(f => {
    const ligne = parWilaya.get(f.properties.adm1_name)?.[0] ?? null;
    const d = {
      pcode: f.properties.adm1_pcode,
      nom: f.properties.adm1_name,
      aire: f.properties.area_sqkm,
      feature: f,
      ligne,
      ...(ligne ?? {}),
      ...indicateurs(ligne, national, f.properties.area_sqkm)
    };
    f.properties.donnees = d;
    return d;
  });

  const sansDonnee = wilayas.filter(d => d.ligne == null).map(d => d.nom);
  const jointureInterne = wilayas.filter(d => d.ligne != null).length;
  const controles = {
    objetsJoints: wilayas.length,
    jointureInterne,
    jointureGauche: wilayas.length,
    sansDonnee,
    doublons,
    clesSansPolygone: apresSansPolygone,
    aireMax, aireMaxSansRembobinage: aireMaxBrut
  };
  console.info("Diagnostic avant correspondance", avant);
  console.info("Contrôles de la jointure", controles);
  // On s'arrête plutôt que de dessiner une carte fausse en silence.
  if (sansDonnee.length || doublons.length || wilayas.length !== 15) {
    throw new Error(`Jointure invalide : sans donnée = [${sansDonnee}], doublons = [${doublons}].`);
  }
  return {geo, wilayas, national: {...national, ...indicateurs(national, national, null)}, avant, controles};
}

// Tâche 1.4 : les quatre mesures (absolu, part, taux, densité)
export function indicateurs(l, national, aire) {
  if (!l) return {};
  return {
    chomeurs: l.actifs_14_64 - l.occupes_14_64,                          // nombre absolu
    partEmplois: 100 * l.occupes_14_64 / national.occupes_14_64,         // part du pays (%)
    emploisPour1000: 1000 * l.occupes_14_64 / l.pop_14_64,               // taux (‰ des 14-64 ans)
    densite: aire ? l.population / aire : null,                          // hab./km²
    chomageRecalcule: 100 * (l.actifs_14_64 - l.occupes_14_64) / l.actifs_14_64
  };
}

// ---------------------------------------------------------------------------
// Tâche 1.3 : jointure spatiale points → wilayas (n:1)
// ---------------------------------------------------------------------------
export function jointureSpatiale(geo, geoBrut, osm) {
  const comptes = new Map(geo.features.map(f => [f.properties.adm1_pcode,
    {wilaya: f.properties.adm1_name, etablissements: 0, universites: 0}]));
  const horsWilaya = [];
  for (const p of osm.features) {
    const w = geo.features.find(f => d3.geoContains(f, p.geometry.coordinates));
    if (!w) { horsWilaya.push(p); continue; }
    const c = comptes.get(w.properties.adm1_pcode);
    c.etablissements++;
    if (p.properties.amenity === "university") c.universites++;
  }
  const dedans = d3.sum(comptes.values(), c => c.etablissements);
  // Essai sans rembobinage : chaque polygone « contient » presque tout le globe.
  const p0 = osm.features[0].geometry.coordinates;
  const sansRembobinage = geoBrut.features.filter(f => d3.geoContains(f, p0)).length;
  const bilan = {dedans, hors: horsWilaya.length, total: osm.features.length,
    conserve: dedans + horsWilaya.length === osm.features.length, sansRembobinage};
  console.table([...comptes.values()]);
  console.info("Jointure spatiale", bilan,
    "exemples hors wilaya :", horsWilaya.slice(0, 6).map(p => p.geometry.coordinates));
  return {comptes: [...comptes.values()], horsWilaya, bilan};
}

// ---------------------------------------------------------------------------
// Tâche 1.5 : classifications (seuils + effectifs par classe)
// ---------------------------------------------------------------------------
export const METHODES = {
  jenks: "Ruptures naturelles (Jenks)",
  quantiles: "Quantiles",
  egaux: "Intervalles égaux"
};

export function classer(valeurs, methode, palette) {
  const v = valeurs.filter(x => x != null && Number.isFinite(x));
  const k = palette.length;
  const [min, max] = d3.extent(v);
  let echelle, seuils;
  if (methode === "quantiles") {
    echelle = d3.scaleQuantile().domain(v).range(palette);
    seuils = echelle.quantiles();
  } else if (methode === "egaux") {
    echelle = d3.scaleQuantize().domain([min, max]).range(palette);
    seuils = echelle.thresholds();
  } else if (methode === "jenks") {
    seuils = window.seuilsJenks(v, k); // k − 1 seuils intérieurs (plus petite valeur des classes 2 à k)
    if (seuils.length !== k - 1) throw new Error(`Jenks : ${seuils.length} seuils au lieu de ${k - 1}.`);
    echelle = d3.scaleThreshold().domain(seuils).range(palette);
  } else {
    throw new Error(`Méthode de classification inconnue : « ${methode} ».`);
  }
  const classes = palette.map((couleur, i) => {
    const a = i === 0 ? min : seuils[i - 1];
    const b = i === k - 1 ? max : seuils[i];
    return {couleur, a, b, dernier: i === k - 1, effectif: v.filter(x => echelle(x) === couleur).length};
  });
  // Couleur d'une valeur, en traitant la donnée absente AVANT l'échelle (null < 5 est vrai…).
  const couleur = x => (x == null || !Number.isFinite(x)) ? null : echelle(x);
  return {methode, nom: METHODES[methode], echelle, couleur, seuils, classes, min, max};
}

// Libellé « a à < b » (la borne haute appartient à la classe suivante), dernière classe fermée.
export function libelleClasse(c, unite = "%") {
  // Si l'arrondi rend les deux bornes égales, on affiche une décimale de plus pour rester exact.
  const f = un(c.a) === un(c.b) ? fr.format(".2f") : un;
  if (c.dernier) return c.a === c.b ? `${un(c.a)} ${unite}` : `${f(c.a)} à ${f(c.b)} ${unite}`;
  return `${f(c.a)} à < ${f(c.b)} ${unite}`;
}

// ---------------------------------------------------------------------------
// Carte : Equal Earth + carton Nouakchott, formes liées par la clé P-code
// ---------------------------------------------------------------------------
export const estNouakchott = d => d.nom.startsWith("Nouakchott");

export function creerCarte(selecteur, wilayas, geo, {idMotif = "hachures", L = 620, H = 540} = {}) {
  const svg = d3.select(selecteur).append("svg")
    .attr("viewBox", `0 0 ${L} ${H}`)
    .attr("aria-label", "Carte des 15 wilayas de Mauritanie, projection Equal Earth, avec un carton sur Nouakchott");

  // Motif hachuré pour « donnée absente » (différent d'une petite valeur).
  const motif = svg.append("defs").append("pattern").attr("id", idMotif)
    .attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6)
    .attr("patternTransform", "rotate(45)");
  motif.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#f4f2ec");
  motif.append("line").attr("y2", 6).attr("stroke", "#8a8f94").attr("stroke-width", 1.6);

  const projection = d3.geoEqualEarth().fitExtent([[8, 8], [L - 8, H - 8]], geo);
  const chemin = d3.geoPath(projection);

  const gAplats = svg.append("g").attr("class", "aplats");
  const principal = gAplats.selectAll("path").data(wilayas, d => d.pcode).join("path")
    .attr("class", "wilaya")
    .attr("d", d => chemin(d.feature))
    // Les wilayas de Nouakchott sont trop petites ici : on les rend accessibles dans le carton.
    .attr("tabindex", d => estNouakchott(d) ? null : 0)
    .attr("aria-label", d => d.nom);

  const gCercles = svg.append("g").attr("class", "cercles").attr("pointer-events", "none");

  // Étiquettes des grandes wilayas (texte lisible, halo blanc).
  const etiquettes = svg.append("g").attr("class", "etiquettes").attr("pointer-events", "none")
    .attr("aria-hidden", "true")
    .selectAll("text").data(wilayas.filter(d => !estNouakchott(d)), d => d.pcode).join("text")
    .attr("transform", d => {
      // Petits décalages pour que deux étiquettes voisines ne se touchent pas.
      const [x, y] = chemin.centroid(d.feature);
      const decalage = {"Assaba": [-6, -8], "Hodh El Gharbi": [10, 8]}[d.nom] ?? [0, 0];
      return `translate(${x + decalage[0]},${y + decalage[1]})`;
    })
    .attr("text-anchor", "middle").attr("dy", "0.35em")
    .text(d => d.nom === "Dakhlet Nouadhibou" ? "Dakhlet Nouadh." : d.nom);

  // Carton : seconde projection cadrée sur Nouakchott, dans le coin vide (Sahara occidental).
  const nkc = wilayas.filter(estNouakchott);
  const zoom = {type: "FeatureCollection", features: nkc.map(d => d.feature)};
  const [[bx0, by0], [bx1, by1]] = chemin.bounds(zoom);
  const C = {x: 10, y: 10, w: 175, h: 180};
  svg.append("rect").attr("class", "repere-nkc")
    .attr("x", bx0 - 4).attr("y", by0 - 4).attr("width", bx1 - bx0 + 8).attr("height", by1 - by0 + 8);
  svg.append("line").attr("class", "repere-nkc")
    .attr("x1", bx0 - 4).attr("y1", by0 - 4).attr("x2", C.x + C.w / 2).attr("y2", C.y + C.h);
  const carton = svg.append("g").attr("class", "carton");
  carton.append("rect").attr("class", "fond-carton")
    .attr("x", C.x).attr("y", C.y).attr("width", C.w).attr("height", C.h).attr("rx", 6);
  carton.append("text").attr("class", "titre-carton").attr("x", C.x + 10).attr("y", C.y + 18)
    .text("Nouakchott (agrandi)");
  const projCarton = d3.geoEqualEarth().fitExtent([[C.x + 10, C.y + 28], [C.x + C.w - 10, C.y + C.h - 10]], zoom);
  const cheminCarton = d3.geoPath(projCarton);
  const zoomFormes = carton.append("g").selectAll("path").data(nkc, d => d.pcode).join("path")
    .attr("class", "wilaya").attr("d", d => cheminCarton(d.feature))
    .attr("tabindex", 0).attr("aria-label", d => d.nom);
  const gCerclesCarton = carton.append("g").attr("class", "cercles").attr("pointer-events", "none");
  carton.append("g").attr("pointer-events", "none").attr("aria-hidden", "true")
    .selectAll("text").data(nkc, d => d.pcode).join("text").attr("class", "etiquette-carton")
    .attr("transform", d => `translate(${cheminCarton.centroid(d.feature)})`)
    .attr("text-anchor", "middle").attr("dy", "0.35em")
    .text(d => d.nom.replace("Nouakchott ", ""));

  // Une seule sélection pour les 18 formes (15 de la carte + 3 du carton), chacune gardant sa donnée.
  // (selection.merge ne convient pas ici : il fusionne indice par indice et garderait les 15 premières.)
  const formes = d3.selectAll([...principal.nodes(), ...zoomFormes.nodes()]);

  // Cercles proportionnels (effectifs) : même échelle scaleSqrt dans la carte et le carton.
  function cercles(valeur, rayon, couleur = "#2b3a4a") {
    const donnees = rayon ? wilayas.filter(d => valeur(d) != null).sort((a, b) => valeur(b) - valeur(a)) : [];
    const pos = (d, path) => `translate(${path.centroid(d.feature)})`;
    gCercles.selectAll("circle").data(donnees.filter(d => !estNouakchott(d)), d => d.pcode)
      .join(e => e.append("circle").attr("r", 0))
      .attr("transform", d => pos(d, chemin)).attr("fill", couleur)
      .transition().duration(600).attr("r", d => rayon(valeur(d)));
    gCerclesCarton.selectAll("circle").data(donnees.filter(estNouakchott), d => d.pcode)
      .join(e => e.append("circle").attr("r", 0))
      .attr("transform", d => pos(d, cheminCarton)).attr("fill", couleur)
      .transition().duration(600).attr("r", d => rayon(valeur(d)));
  }

  return {svg, formes, principal, zoomFormes, etiquettes, projection, chemin, cheminCarton, cercles, motif: `url(#${idMotif})`};
}

// Légende des classes (bornes, unité, méthode, effectifs, donnée absente)
export function legendeClasses(selecteur, cl, {unite = "%", titre, absentes = 0, motif, national = null, objet = "wilaya"} = {}) {
  const box = d3.select(selecteur).html("");
  box.append("p").attr("class", "legende-titre").text(titre ?? `${cl.nom}, ${cl.classes.length} classes`);
  const li = box.append("ul").attr("class", "legende-liste").selectAll("li").data(cl.classes).join("li");
  li.append("span").attr("class", "pastille").style("background", d => d.couleur);
  li.append("span").text(d => libelleClasse(d, unite));
  li.append("span").attr("class", "effectif").text(d => `${d.effectif} ${objet}${d.effectif > 1 ? "s" : ""}`);
  if (absentes) {
    const m = box.append("ul").attr("class", "legende-liste").append("li");
    m.append("span").attr("class", "pastille").append("svg").attr("viewBox", "0 0 14 14")
      .append("rect").attr("width", 14).attr("height", 14).attr("fill", motif);
    m.append("span").text("Donnée absente (pas un zéro)");
    m.append("span").attr("class", "effectif").text(`${absentes} wilaya${absentes > 1 ? "s" : ""}`);
  }
  if (national != null) {
    const ici = cl.classes.findIndex(c => c.couleur === cl.couleur(national));
    box.append("p").attr("class", "legende-note")
      .html(`<b>Valeur nationale : ${pct(national)}</b> (ligne Total), dans la classe n° ${ici + 1}.`);
  }
  box.append("p").attr("class", "legende-note").text(`Méthode : ${cl.nom}. Chaque classe va de la borne basse incluse à la borne haute exclue.`);
}
