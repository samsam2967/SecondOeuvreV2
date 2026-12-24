import type { PostId } from "../types";

/** Importance de l'outil pour le poste. */
export type ToolLevel = "indispensable" | "utile" | "confort" | "securite";

/** « commun » = nécessaire sur tous les postes. */
export type ToolPost = PostId | "commun";

export interface ToolDef {
  id: string;
  post: ToolPost;
  level: ToolLevel;
  name: string;
  /** Prix d'achat indicatif, neuf, TTC (€). Modifiable dans la page. */
  price: number;
  /** À quoi il sert, en une phrase. */
  use: string;
  /** Prix de location indicatif par jour (€) si l'outil se loue couramment. */
  rent?: number;
  /** Nombre d'exemplaires utiles par défaut (1 si absent). */
  qty?: number;
  /** Même outil physique que d'autres lignes d'autres postes : au total il n'est compté qu'une fois. */
  same?: string;
}

export const TOOL_LEVELS: Record<ToolLevel, { label: string; hint: string; color: string }> = {
  indispensable: { label: "Indispensable", hint: "Sans lui, le travail ne se fait pas ou se fait mal.", color: "#b45309" },
  utile: { label: "Utile", hint: "Fait gagner beaucoup de temps ou de qualité.", color: "#0369a1" },
  confort: { label: "Confort", hint: "Pas nécessaire, mais le chantier est plus agréable ou plus précis.", color: "#7c3aed" },
  securite: { label: "Sécurité", hint: "Protection : à ne pas négliger.", color: "#dc2626" },
};

export const TOOL_POSTS: { id: ToolPost; label: string }[] = [
  { id: "commun", label: "Tous les postes" },
  { id: "placo", label: "Placo & cloisons" },
  { id: "isolation", label: "Isolation" },
  { id: "electricite", label: "Électricité" },
  { id: "sanitaire", label: "Sanitaire & plomberie" },
  { id: "vmc", label: "VMC" },
  { id: "chauffage", label: "Chauffage" },
  { id: "peinture", label: "Peinture" },
  { id: "carrelage", label: "Carrelage & sols" },
  { id: "quincaillerie", label: "Portes, plinthes & quincaillerie" },
];

type L = "i" | "u" | "c" | "s";
const LV: Record<L, ToolLevel> = { i: "indispensable", u: "utile", c: "confort", s: "securite" };

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

/** [niveau, nom, prix, usage, location/jour?, quantité?] */
type Row = [L, string, number, string, number?, number?, string?];

function block(post: ToolPost, rows: Row[]): ToolDef[] {
  return rows.map(([l, name, price, use, rent, qty, same]) => ({ id: `${post}:${slug(name)}`, post, level: LV[l], name, price, use, rent, qty, same }));
}

export const TOOLS: ToolDef[] = [
  // ─────────── Tous les postes ───────────
  ...block("commun", [
    ["i", "Mètre ruban 5 m", 9, "Prendre toutes les cotes ; en prendre un second pour ne jamais le chercher.", undefined, 2],
    ["u", "Mètre ruban 8 à 10 m", 14, "Grandes longueurs, hauteurs sous plafond, diagonales de pièce."],
    ["u", "Télémètre laser", 40, "Mesurer une pièce seul, en quelques secondes, surfaces et volumes compris.", undefined, undefined, "telemetre"],
    ["i", "Niveau à bulle 60 cm", 13, "Vérifier l'aplomb et l'horizontalité des petits éléments."],
    ["i", "Niveau à bulle 120 cm", 28, "Poser rails, cloisons, carrelage, meubles : le niveau de base du chantier."],
    ["u", "Niveau à bulle 200 cm", 50, "Aplomb d'une cloison entière ou d'un cadre de porte."],
    ["i", "Niveau laser en croix autonivelant", 90, "Tracer des lignes horizontales et verticales sur les murs (rails, prises, carrelage).", 25],
    ["c", "Niveau laser rotatif + cellule et trépied", 250, "Niveau de toute une pièce ou d'un étage : sol, chape, plafond.", 40],
    ["u", "Trépied de chantier pour laser", 40, "Tenir le laser à bonne hauteur sans le poser par terre."],
    ["u", "Fil à plomb", 6, "Aplomb d'un mur, d'une gaine, d'une chute."],
    ["u", "Cordeau traceur à craie", 11, "Tracer de longues lignes droites au sol, sur plafond ou murs."],
    ["i", "Équerre 30 cm", 10, "Tracer et contrôler les angles droits."],
    ["u", "Grande équerre de maçon 60 cm", 20, "Angles de pièces, coupes de grands panneaux."],
    ["i", "Règle alu 2 m (règle à araser)", 25, "Tracer et couper droit, contrôler la planéité d'un mur ou d'une chape."],
    ["i", "Cutter + lames de rechange", 9, "Couper placo, isolant, membranes, bandes, cartons."],
    ["i", "Crayons de charpentier + marqueur", 8, "Repérages lisibles sur tous supports.", undefined, 1],
    ["i", "Marteau de coffreur 500 g", 14, "Enfoncer, démonter, caler."],
    ["u", "Maillet caoutchouc", 11, "Frapper sans abîmer : carrelage, rails, panneaux."],
    ["i", "Jeu de tournevis plats et cruciformes", 25, "Visser à la main, démonter, régler."],
    ["u", "Jeu de clés Allen (6 pans)", 9, "Régler portes, mitigeurs, collecteurs."],
    ["i", "Pince multiprise", 16, "Serrer, tenir, dévisser sans clé adaptée.", undefined, undefined, "pince-multiprise"],
    ["i", "Pince coupante diagonale", 13, "Couper fils, colliers, clous."],
    ["u", "Pince universelle", 14, "Tenir, plier, couper : l'outil à tout faire."],
    ["i", "Clé à molette 250 mm", 15, "Écrous et raccords de toutes tailles."],
    ["u", "Jeu de clés plates et à œil", 28, "Boulonnerie et raccords.", undefined, undefined, "cles-plates"],
    ["c", "Coffret cliquet et douilles", 45, "Serrer vite, dans les endroits étroits."],
    ["u", "Pied-de-biche / arrache-clou", 16, "Déposer, soulever, démonter proprement."],
    ["u", "Burin + massette", 18, "Casser localement un enduit, une saignée, un carreau."],
    ["u", "Scie égoïne", 13, "Couper bois, chevrons, plinthes à la main."],
    ["u", "Scie à métaux", 13, "Couper rails, tiges filetées, tubes."],
    ["c", "Scie japonaise", 20, "Coupe fine et propre, sans effort."],
    ["i", "Perceuse-visseuse 18 V + 2 batteries", 120, "L'outil le plus utilisé du chantier : perçage et vissage."],
    ["i", "Perforateur SDS+ avec burin", 130, "Percer béton, brique, parpaing et faire des saignées.", 35],
    ["u", "Visseuse à choc 18 V", 100, "Visser sans fatigue (vis longues, ossatures, tire-fonds)."],
    ["i", "Meuleuse Ø125 mm", 55, "Couper métal, carrelage, béton ; saignées avec carter."],
    ["u", "Scie sauteuse", 65, "Découpes courbes et trappes dans bois, placo, panneaux."],
    ["u", "Scie circulaire", 75, "Débiter panneaux et planches."],
    ["c", "Scie à onglet radiale", 170, "Plinthes, baguettes, cadres : coupes d'angle nettes.", 30],
    ["u", "Outil oscillant multifonction", 75, "Découper à fleur : bas de chambranle, boîtiers, trappes."],
    ["c", "Ponceuse excentrique", 65, "Poncer bois, enduit, peinture sans marque."],
    ["u", "Pistolet à mastic", 11, "Poser mastics, silicones et colles en cartouche.", undefined, undefined, "pistolet-mastic"],
    ["u", "Pistolet à colle chaude", 16, "Fixations légères, maintien provisoire.", undefined, undefined, "pistolet-colle"],
    ["c", "Décapeur thermique", 35, "Décoller peintures, rétracter gaines, assouplir matériaux."],
    ["i", "Aspirateur de chantier eau et poussières", 110, "Nettoyer en continu ; indispensable avec le ponçage et la découpe.", 25],
    ["i", "Jeu de forets béton, métal et bois", 35, "Percer tous les matériaux avec le bon foret."],
    ["u", "Jeu d'embouts de vissage", 22, "PH, PZ, Torx, plats : en avoir de rechange."],
    ["u", "Scies cloches (Ø 35 à 83 mm)", 35, "Boîtiers, passages de gaines, traversées."],
    ["u", "Disques diamant Ø125 (lot)", 25, "Carrelage, béton, saignées."],
    ["i", "Rallonge de chantier 25 m", 30, "Alimenter les outils loin des prises."],
    ["u", "Multiprise de chantier", 25, "Brancher plusieurs outils sur un point."],
    ["c", "Enrouleur 50 m", 50, "Couvrir toute la maison avec un seul câble."],
    ["i", "Projecteur LED de chantier sur pied", 45, "Voir ce que l'on fait, éviter les erreurs de finition.", undefined, 2],
    ["u", "Lampe frontale rechargeable", 22, "Travailler les mains libres sous un évier, dans un faux-plafond."],
    ["i", "Escabeau 4 marches", 50, "Atteindre le haut des murs et les plafonds courants."],
    ["u", "Échelle transformable", 100, "Hauteurs variables, escaliers, trémies."],
    ["u", "Échafaudage roulant", 450, "Plafonds, cage d'escalier, pignons : indispensable en hauteur.", 40],
    ["u", "Tréteaux (la paire)", 45, "Établi de fortune pour couper et mélanger."],
    ["c", "Plateforme de travail individuelle (PIRL)", 130, "Travail stable à 1,5 – 2 m sans échafaudage complet."],
    ["u", "Brouette", 75, "Évacuer gravats, sacs et matériaux."],
    ["c", "Diable de manutention", 50, "Déplacer plaques, sacs et cartons lourds."],
    ["u", "Seaux de maçon (lot de 3)", 15, "Mélanger, transporter, nettoyer."],
    ["u", "Caisse à outils", 40, "Ranger et transporter l'essentiel d'une pièce à l'autre."],
    ["c", "Servante / établi mobile", 85, "Tout à portée de main, à bonne hauteur."],
    ["c", "Ceinture porte-outils", 30, "Avoir cutter, mètre et crayon toujours sur soi."],
    ["u", "Balai, pelle et balayette", 22, "Tenir le chantier propre : sécurité et finition."],
    ["u", "Bâches de protection (lot)", 18, "Protéger sols, menuiseries et meubles."],
    ["u", "Film de protection de sol", 22, "Couvrir carrelage et parquet posés avant la suite."],
    ["u", "Sacs à gravats (lot)", 18, "Évacuer les déchets ; à ajouter aux frais de benne."],
    ["s", "Lunettes de protection", 7, "Éclats, poussières, projections : toujours en place.", undefined, 2],
    ["s", "Casque antibruit", 22, "Perforateur, meuleuse, scie : obligatoire à partir d'un travail prolongé."],
    ["s", "Bouchons d'oreilles (boîte)", 9, "En complément, ou pour les petits travaux bruyants."],
    ["s", "Masques FFP2 (boîte de 10)", 22, "Poussières de placo, ponçage, isolants."],
    ["s", "Demi-masque à cartouches", 40, "Solvants, colles, peintures et poussières fines."],
    ["s", "Gants de manutention (lot)", 15, "Protéger les mains partout, sauf aux machines tournantes.", undefined, 2],
    ["s", "Gants anti-coupure", 14, "Cutters, rails métalliques, verre, carrelage."],
    ["s", "Genouillères", 22, "Poser carrelage, plinthes, finitions au sol sans se ruiner les genoux.", undefined, undefined, "genouilleres"],
    ["s", "Chaussures de sécurité", 75, "Chutes d'objets, clous, sols encombrés."],
    ["s", "Casque de chantier", 14, "Travail en hauteur ou sous échafaudage."],
    ["s", "Combinaison jetable (lot)", 16, "Isolants, peinture, poussières : garder ses vêtements propres."],
    ["s", "Trousse de secours", 22, "Coupures, brûlures, projections : à portée de main."],
    ["s", "Extincteur 2 kg", 28, "Décapeur, meuleuse, disque chaud : un départ de feu reste possible."],
    ["c", "Radio / enceinte de chantier", 60, "Le confort du chantier, à l'épreuve de la poussière."],
    ["c", "Siège ou tabouret roulant de chantier", 35, "S'asseoir pour les travaux bas, ménager le dos."],
    ["c", "Gourde / glacière de chantier", 25, "Boire régulièrement, surtout l'été."],
  ]),

  // ─────────── Placo & cloisons ───────────
  ...block("placo", [
    ["i", "Cisaille à métaux (coupe-profilés)", 22, "Couper rails et montants au bon repère, sans les tordre.", undefined, undefined, "cisaille"],
    ["u", "Pince à sertir rails et montants", 28, "Assembler montant et rail sans vis (poinçonneuse)."],
    ["i", "Couteau à placo (cutter à plaque)", 9, "Entailler la plaque avant de la casser proprement."],
    ["u", "Rabot / râpe à placo", 14, "Chanfreiner et ajuster les bords de plaques."],
    ["u", "Scie à guichet / scie cloche à placo", 12, "Découper les boîtiers, spots et trappes dans la plaque."],
    ["i", "Lève-plaque (monte-plaque)", 110, "Tenir une plaque au plafond pendant qu'on la visse : à deux, c'est dur.", 25],
    ["c", "Chariot porte-plaques", 45, "Transporter et ranger les plaques sans les casser."],
    ["u", "Visseuse à placo avec butée", 95, "Vis à profondeur constante sans percer le carton (la plus grosse économie de temps).", 15],
    ["i", "Embouts de vissage placo (butée)", 12, "Évitent d'enfoncer la vis trop profond.", undefined, 2],
    ["i", "Règle en T / équerre à placo 1,20 m", 22, "Tracer et couper les plaques d'équerre."],
    ["i", "Jeu de couteaux à enduire (10 à 25 cm)", 28, "Bandes, joints et rebouchages."],
    ["i", "Platoir / couteau à enduire 40 cm", 22, "Passes de finition larges sur les joints."],
    ["u", "Lisseuse inox 25 cm", 16, "Enduit de finition fin et régulier."],
    ["u", "Couteau d'angle intérieur", 18, "Finir les angles rentrants au rendu net."],
    ["u", "Platoir d'angle sortant", 20, "Finir les angles saillants avec la cornière."],
    ["u", "Auge / bac à enduit", 12, "Préparer et reprendre l'enduit proprement."],
    ["i", "Malaxeur pour perceuse", 16, "Mélanger l'enduit sans grumeaux."],
    ["u", "Seau gradué 12 L", 6, "Doser l'eau et l'enduit.", undefined, 2],
    ["c", "Ponceuse à enduit à bras (girafe)", 220, "Poncer plafonds et murs en hauteur, avec aspiration.", 45, undefined, "girafe"],
    ["u", "Cale à poncer + papier abrasif", 12, "Poncer à la main les petites reprises."],
    ["c", "Éponge à joint (lot)", 8, "Lisser l'enduit frais, réduire le ponçage."],
    ["u", "Pied-de-biche à plaques", 14, "Remonter la plaque en butée contre le plafond."],
    ["c", "Dérouleur de bande à joint", 16, "Poser la bande sans se battre avec le rouleau."],
    ["c", "Gabarit de découpe de plaque (règle de coupe)", 25, "Coupes répétées toujours à la bonne cote."],
  ]),

  // ─────────── Isolation ───────────
  ...block("isolation", [
    ["i", "Couteau à isolant (lame crantée)", 22, "Couper laine minérale ou fibre de bois proprement, sans la déchirer."],
    ["u", "Scie à isolant (fibre de bois)", 32, "Coupe franche des panneaux rigides."],
    ["i", "Agrafeuse manuelle ou électrique", 35, "Fixer pare-vapeur et sous-toiture sur ossature."],
    ["u", "Pistolet à mousse PU", 28, "Combler les joints autour des cadres et passages.", undefined, 1],
    ["i", "Dérouleur de ruban adhésif", 15, "Poser les rubans d'étanchéité à l'air rapidement et droit."],
    ["u", "Rouleau de marouflage", 10, "Faire adhérer les adhésifs de pare-vapeur."],
    ["u", "Cisaille à métaux (ossature)", 22, "Rails et suspentes (voir aussi Placo).", undefined, undefined, "cisaille"],
    ["u", "Lunettes étanches", 9, "Les fibres irritent les yeux : protection fermée."],
    ["s", "Combinaison jetable à capuche", 16, "Évite les démangeaisons dues aux fibres."],
    ["s", "Masque FFP3 (boîte)", 30, "Fibres minérales : protection renforcée en combles."],
    ["c", "Thermomètre infrarouge", 28, "Repérer les zones froides et les ponts thermiques.", undefined, undefined, "thermo-ir"],
    ["c", "Thermo-hygromètre", 18, "Contrôler l'humidité avant de fermer une paroi."],
    ["c", "Caméra thermique", 250, "Vérifier l'isolation terminée.", 55, undefined, "camera-thermique"],
    ["c", "Porte soufflante (test d'étanchéité à l'air)", 0, "Mesurer l'étanchéité : à louer ou à confier à un professionnel.", 120],
    ["c", "Machine à souffler la ouate", 0, "Souffler de l'isolant en combles perdus : se loue, souvent avec l'isolant.", 90],
    ["u", "Tire-clou / pince à agrafes", 10, "Retirer les agrafes ou les fixations posées de travers."],
    ["c", "Planche à découper 1,2 m", 18, "Découper les panneaux sans abîmer le sol."],
  ]),

  // ─────────── Électricité ───────────
  ...block("electricite", [
    ["i", "Vérificateur d'absence de tension (VAT)", 45, "Contrôler qu'un circuit est bien hors tension avant d'y toucher."],
    ["i", "Multimètre", 40, "Mesurer tension, continuité, résistance."],
    ["u", "Détecteur de tension sans contact", 15, "Repérer vite un fil sous tension."],
    ["i", "Pince à dénuder automatique", 22, "Dénuder sans abîmer le cuivre."],
    ["i", "Pince coupante de précision", 14, "Couper les fils au ras."],
    ["i", "Jeu de tournevis isolés 1000 V", 32, "Travailler à proximité d'une installation, en sécurité."],
    ["u", "Pince à sertir embouts", 25, "Embouts de câblage fiables au tableau."],
    ["i", "Tire-fil (aiguille de tirage) 25 m", 28, "Passer les câbles dans les gaines ICTA."],
    ["u", "Fil de tirage polyester", 10, "Laisser un fil dans la gaine pour tirer plus tard."],
    ["i", "Scie cloche Ø68 mm", 14, "Percer les boîtes d'encastrement dans le placo ou la brique."],
    ["u", "Scie cloche Ø82 mm", 15, "Boîtes profondes et gros appareillages."],
    ["u", "Rainureuse (saignées)", 160, "Faire proprement les saignées dans les murs.", 40],
    ["c", "Carter à saignée pour meuleuse", 55, "Transformer la meuleuse en rainureuse de dépannage."],
    ["i", "Gabarit de repérage et mètre à niveau (prises)", 12, "Aligner boîtiers et hauteurs conformes à la norme."],
    ["u", "Cintre / ressort à cintrer", 14, "Cintrer proprement les tubes sans les écraser."],
    ["u", "Testeur de prise", 14, "Vérifier phase, neutre et terre sur chaque prise."],
    ["c", "Détecteur de câbles et de métaux", 55, "Éviter de percer dans un câble ou un tuyau."],
    ["c", "Testeur d'isolement (mégohmmètre)", 160, "Tester l'isolement avant mise sous tension.", 30],
    ["u", "Testeur de continuité de terre", 40, "Contrôler les liaisons équipotentielles."],
    ["u", "Pince à sertir et testeur RJ45", 35, "Câbler le réseau VDI : prises et brassage."],
    ["u", "Pince à frapper (punch down)", 15, "Connecter les prises RJ45 murales."],
    ["c", "Étiqueteuse (repérage des circuits)", 45, "Étiqueter tableau et câbles : gain de temps pour toute la vie de la maison."],
    ["u", "Dévidoir / dérouleur de câble", 25, "Dérouler les couronnes sans nœud."],
    ["u", "Pistolet à colle (fixations de gaines)", 16, "Maintenir gaines et boîtiers en attendant le plâtre.", undefined, undefined, "pistolet-colle"],
    ["u", "Pince à dénuder les gaines (cutter à câble)", 14, "Entailler les gaines rondes sans toucher aux fils."],
    ["c", "Escabeau isolant", 70, "Intervenir près de câbles actifs sans risque de conduction."],
    ["c", "Fer à souder + étain", 32, "Raccords électroniques, interphone, boîtes de dérivation."],
    ["u", "Marqueur indélébile (lot)", 8, "Repérer les fils (phase, neutre, retours)."],
  ]),

  // ─────────── Sanitaire & plomberie ───────────
  ...block("sanitaire", [
    ["i", "Coupe-tube PER / multicouche (ciseaux)", 16, "Couper les tubes d'alimentation en angle droit.", undefined, undefined, "coupe-tube-per"],
    ["u", "Coupe-tube cuivre", 16, "Couper le cuivre sans bavure."],
    ["i", "Calibreur / ébavureur de tube", 13, "Remettre le tube à section et à diamètre avant le raccord."],
    ["i", "Pince à sertir PER / multicouche (mâchoires 16, 20, 25)", 140, "Sertir les raccords : solution la plus sûre.", 25, undefined, "pince-sertir-per"],
    ["u", "Pince à glissement PER", 45, "Poser des raccords à glissement sans pince à sertir."],
    ["u", "Cintreuse à ressort pour cuivre ou multicouche", 22, "Cintrer sans écraser."],
    ["i", "Scie à PVC (égoïne fine)", 13, "Couper les évacuations Ø32 à Ø100."],
    ["u", "Coupe-tube PVC Ø100", 45, "Coupe d'équerre sur les gros tubes d'évacuation."],
    ["i", "Râpe / ébavureur PVC", 7, "Chanfreiner l'extrémité du tube avant collage."],
    ["i", "Clé serre-tube", 25, "Serrer ou desserrer les gros raccords filetés."],
    ["u", "Pince multiprise réglable (clé à griffe)", 30, "Tenir et serrer tubes et écrous.", undefined, undefined, "pince-multiprise"],
    ["u", "Clé à sangle", 14, "Dévisser un siphon, un tube sans l'abîmer."],
    ["u", "Clé à pipe (robinetterie)", 16, "Serrer les robinets dans les endroits étroits."],
    ["i", "Pompe d'épreuve avec manomètre", 90, "Mettre le réseau sous pression pour vérifier l'étanchéité avant de fermer.", 20, undefined, "pompe-epreuve"],
    ["u", "Bouchon d'essai pour évacuation", 22, "Tester l'étanchéité de la chute à l'eau."],
    ["c", "Chalumeau + gaz (brasage cuivre)", 35, "Souder du cuivre si le réseau en comporte."],
    ["u", "Scie cloche diamant Ø100-110", 85, "Percer murs et dalles pour passer une chute.", 40],
    ["u", "Foret à bois long et tarière", 30, "Traverser solives et cloisons épaisses."],
    ["c", "Furet de débouchage 5 m", 28, "Déboucher une évacuation encombrée de plâtre ou de gravats."],
    ["u", "Pistolet à silicone sanitaire", 11, "Étanchéifier receveur, bac, lavabo."],
    ["u", "Niveau numérique / pentomètre", 28, "Contrôler les pentes d'évacuation (1 à 3 cm/m)."],
    ["c", "Caméra d'inspection de canalisation", 60, "Vérifier une chute ou un tuyau enterré avant de la fermer."],
    ["u", "Clé de purge / clé de collecteur", 12, "Régler et purger les nourrices."],
    ["u", "Bac de récupération d'eau", 12, "Éviter l'eau au sol au démontage d'un siphon."],
  ]),

  // ─────────── VMC ───────────
  ...block("vmc", [
    ["i", "Cutter à gaines / ciseaux de découpe", 14, "Couper les gaines souples et isolées."],
    ["i", "Collier de serrage et pince (type Serflex)", 18, "Serrer les gaines sur leurs raccords sans fuite."],
    ["u", "Scie cloche Ø125 / Ø160", 30, "Percer les traversées de murs et plafonds pour les gaines."],
    ["u", "Riveteuse à main", 20, "Fixer manchettes et conduits rigides."],
    ["i", "Pistolet à mastic", 11, "Étancher les raccords, bouches et traversées."],
    ["u", "Ruban aluminium adhésif + dérouleur", 18, "Étanchéifier les jonctions de gaines."],
    ["c", "Anémomètre / débitmètre de bouche", 70, "Mesurer le débit réel de chaque bouche à la mise en service.", 25],
    ["c", "Manomètre différentiel", 80, "Contrôler les pertes de charge de l'installation."],
    ["u", "Mètre laser (longueurs de réseau)", 40, "Mesurer et vérifier les longueurs réelles du réseau.", undefined, undefined, "telemetre"],
    ["u", "Fumigène de test", 20, "Repérer les fuites et les chemins d'air."],
    ["c", "Pince à cercler", 30, "Fixer proprement les gaines isolées aux supports."],
  ]),

  // ─────────── Chauffage ───────────
  ...block("chauffage", [
    ["i", "Pistolet / tacker à agrafes pour tube de plancher chauffant", 45, "Fixer le tube sur l'isolant à intervalle régulier."],
    ["u", "Dérouleur de tube de plancher chauffant", 85, "Dérouler sans vrille ni coque en solo ; très utile en 100 m."],
    ["i", "Coupe-tube PER / multicouche", 16, "Coupe d'équerre pour les raccords.", undefined, undefined, "coupe-tube-per"],
    ["i", "Pince à sertir PER / multicouche", 140, "Raccords de collecteur et de piquage.", 25, undefined, "pince-sertir-per"],
    ["i", "Pompe d'épreuve + manomètre", 90, "Épreuve de pression avant chape (6 bar, 24 h).", 20, undefined, "pompe-epreuve"],
    ["u", "Pompe de remplissage / purge manuelle", 35, "Remplir et purger le réseau avant l'essai."],
    ["u", "Clé de réglage des débitmètres de collecteur", 15, "Équilibrer chaque boucle."],
    ["i", "Humidimètre à chape (CM)", 90, "Vérifier que la chape est assez sèche avant carrelage ou parquet.", 20],
    ["u", "Thermomètre infrarouge", 28, "Contrôler les températures de départ / retour."],
    ["c", "Caméra thermique", 250, "Visualiser les boucles et trouver une fuite sous la chape.", 55],
    ["u", "Marqueur et cordeau pour tracer les boucles", 15, "Repérer l'entraxe sur l'isolant avant d'agrafer."],
    ["u", "Clés plates et à cliquet", 28, "Collecteurs, vannes, thermostatiques.", undefined, undefined, "cles-plates"],
    ["c", "Niveau pour chape / règle de maçon 3 m", 35, "Contrôler la planéité de la chape finie."],
    ["u", "Genouillères épaisses (gel)", 30, "Travailler à genoux sur l'isolant sans l'écraser.", undefined, undefined, "genouilleres"],
  ]),

  // ─────────── Peinture ───────────
  ...block("peinture", [
    ["i", "Perche télescopique (2 m)", 22, "Rouler plafonds et hauts de murs sans s'épuiser."],
    ["i", "Rouleau 180 + manchons (lot)", 25, "Murs et plafonds : prévoir un manchon propre par couche."],
    ["u", "Rouleau 250 mm", 18, "Grandes surfaces, plafonds."],
    ["u", "Rouleau laqueur et mini-rouleaux", 12, "Portes, plinthes, radiateurs : finition sans trace."],
    ["i", "Jeu de pinceaux à rechampir", 22, "Contours, angles, huisseries."],
    ["i", "Brosse plate 100 mm", 12, "Reprises, grandes surfaces à la brosse."],
    ["i", "Bac à peinture + grille d'essorage", 10, "Charger le rouleau régulièrement."],
    ["u", "Seau de peinture avec grille", 14, "Travailler avec de grandes quantités."],
    ["u", "Mélangeur à peinture pour perceuse", 12, "Homogénéiser la peinture avant emploi."],
    ["u", "Tamis / filtre à peinture", 6, "Retirer les grumeaux d'une peinture déjà ouverte."],
    ["i", "Couteaux de peintre (3 pièces)", 14, "Reboucher, gratter, enduire les petits défauts."],
    ["u", "Grattoir / couteau à décaper", 9, "Retirer anciennes peintures et papiers."],
    ["i", "Cale à poncer + papier abrasif (assortiment)", 20, "Poncer entre les couches et sur les enduits."],
    ["c", "Ponceuse à bras (girafe)", 220, "Poncer murs et plafonds avec aspiration : finition plus propre.", 45, undefined, "girafe"],
    ["c", "Pistolet à peinture airless", 320, "Peindre rapidement de grandes surfaces, finition très lisse.", 50],
    ["u", "Rouleau de masquage + dérouleur", 20, "Protéger les lignes de coupe sans bavure."],
    ["u", "Éclairage rasant (projecteur)", 40, "Repérer les défauts d'enduit avant de peindre."],
    ["c", "Rallonge de perche + pied d'appui", 18, "Grandes hauteurs, angles de plafond."],
    ["u", "Baguette de protection plinthes / fenêtres", 10, "Masquer proprement sans ruban."],
    ["c", "Nettoyeur pour pinceaux et rouleaux", 12, "Garder ses outils propres et durables."],
  ]),

  // ─────────── Carrelage & sols ───────────
  ...block("carrelage", [
    ["i", "Coupe-carreaux manuel 90 cm", 85, "Coupe droite sur carrelage et grès cérame : l'outil de base.", 20],
    ["u", "Coupe-carreaux électrique (scie à eau)", 190, "Coupes d'onglet, grands formats, grès épais.", 35],
    ["u", "Pince à gruger", 16, "Découper des encoches autour de tuyaux et de seuils."],
    ["u", "Scie cloche diamant (kit)", 55, "Percer carrelage pour tuyaux, prises et bondes."],
    ["i", "Peigne / spatule crantée (U6, U9, 10 mm)", 22, "Étaler la colle à épaisseur régulière : selon la taille de carreau.", undefined, 2],
    ["u", "Ventouse de pose", 25, "Manipuler et poser les grands formats sans les casser."],
    ["i", "Maillet caoutchouc blanc", 11, "Tasser les carreaux sans marquer."],
    ["i", "Malaxeur 1600 W + pale", 70, "Mélanger colle et joint comme il faut.", 20],
    ["i", "Seau de mélange 20 L (lot de 2)", 14, "Préparer colle et joint séparément."],
    ["i", "Raclette à joint caoutchouc", 9, "Garnir les joints sans les creuser."],
    ["i", "Éponge à joint + seau de rinçage", 14, "Nettoyer le joint au bon moment."],
    ["u", "Taloche éponge", 12, "Finition du joint sur grande surface."],
    ["u", "Lisseur de joint silicone", 10, "Silicone propre aux angles et au receveur."],
    ["u", "Rouleau débulleur à pointes (ragréage)", 28, "Chasser les bulles d'un ragréage autolissant."],
    ["c", "Chaussures à clous (ragréage)", 22, "Marcher dans un ragréage frais sans le marquer."],
    ["u", "Règle alu 2,5 m", 28, "Contrôler la planéité du support et de la pose."],
    ["u", "Pinces de nivellement + clé", 35, "Poser sans désaffleurement (grands formats)."],
    ["u", "Croisillons et cales (assortiment de tailles)", 10, "Joints réguliers : des tailles différentes."],
    ["u", "Jauge de contour", 22, "Reproduire une découpe complexe autour d'un obstacle."],
    ["u", "Ciseaux à natte de désolidarisation", 14, "Découper la natte au bon format."],
    ["u", "Kit de pose de sol stratifié", 28, "Tire-lame, cale et frappe pour le stratifié ou le vinyle."],
    ["c", "Ponceuse béton / meule à poncer", 60, "Préparer un support ou araser une ancienne chape.", 40],
    ["c", "Genouillères gel professionnelles", 28, "Une journée à genoux : indispensable à la pose.", undefined, undefined, "genouilleres"],
    ["u", "Papier kraft ou carton de gabarit", 10, "Faire un gabarit grandeur nature avant de couper."],
  ]),

  // ─────────── Portes, plinthes & quincaillerie ───────────
  ...block("quincaillerie", [
    ["i", "Boîte à onglets + scie à dos", 22, "Couper plinthes et baguettes à 45° à la main."],
    ["u", "Rabot manuel", 30, "Ajuster une porte, un cadre, une plinthe."],
    ["i", "Jeu de ciseaux à bois", 28, "Entailler les gâches, paumelles et serrures."],
    ["u", "Gabarit de ferrage (paumelles et serrure)", 45, "Entailler les paumelles et la serrure à la bonne cote.", 10],
    ["c", "Défonceuse", 130, "Fraiser serrures et paumelles proprement.", 25],
    ["u", "Serre-joints (lot de 4)", 32, "Maintenir pièces et collage."],
    ["u", "Équerre d'onglet", 15, "Tracer des coupes d'angle exactes."],
    ["c", "Rabot électrique", 75, "Retoucher une porte sur le chantier sans fatigue.", 20],
    ["u", "Chasse-clou", 6, "Enfoncer les pointes sans abîmer la surface."],
    ["c", "Cloueur de finition (air ou batterie)", 160, "Poser plinthes et encadrements sans marteau.", 25],
    ["u", "Pied-de-biche plat (déposer plinthes)", 15, "Démonter anciennes plinthes sans casser le mur."],
    ["u", "Mètre pliant", 11, "Mesurer en gardant le mètre rigide."],
    ["c", "Compas à plinthes (traceur de contour)", 12, "Tracer le contour d'un mur irrégulier sur la plinthe."],
    ["u", "Lime / râpe à bois", 12, "Retoucher les chants."],
    ["u", "Gabarit de perçage de poignée", 20, "Percer au bon entraxe et à la bonne hauteur."],
  ]),
];

export const TOOL_BY_ID = new Map(TOOLS.map((t) => [t.id, t]));

// ───────────── Réglages enregistrés avec le projet ─────────────

export type ToolMode = "buy" | "rent" | "have" | "skip";

/** Choix de l'utilisateur sur un outil : tout est facultatif, l'absence signifie « valeur du catalogue ». */
export interface ToolEntry {
  price?: number;
  rent?: number;
  mode?: ToolMode;
  qty?: number;
  days?: number;
  note?: string;
}

export interface CustomTool {
  id: string;
  post: ToolPost;
  level: ToolLevel;
  name: string;
  price: number;
  rent?: number;
  use?: string;
}

export interface ToolsSettings {
  entries: Record<string, ToolEntry>;
  custom: CustomTool[];
}

/** Choix par défaut : on prévoit d'acheter ce qui est indispensable, utile ou de sécurité ; le confort reste à la main. */
export const defaultMode = (level: ToolLevel): ToolMode => (level === "confort" ? "skip" : "buy");
