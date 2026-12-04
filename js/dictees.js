/* Banque de dictées gratuites, du CP au CM2. Textes originaux écrits pour le site.
   Pour ajouter une dictée : copier une ligne { t: 'Titre', x: 'Texte.' } dans le bon niveau. */
var NIVEAUX = [
  { id: 'cp',  nom: 'CP',  age: '6-7 ans',  couleur: '#ff8a3d', mots: 3, vitesse: 0.78, secMot: 4,   intro: 'Des phrases courtes avec des mots simples.' },
  { id: 'ce1', nom: 'CE1', age: '7-8 ans',  couleur: '#f6c22b', mots: 4, vitesse: 0.82, secMot: 3.2, intro: 'Le pluriel, les accords simples, les sons difficiles.' },
  { id: 'ce2', nom: 'CE2', age: '8-9 ans',  couleur: '#38c172', mots: 5, vitesse: 0.86, secMot: 2.6, intro: 'Le présent, l\'imparfait, les accords dans le groupe nominal.' },
  { id: 'cm1', nom: 'CM1', age: '9-10 ans', couleur: '#3d9bff', mots: 6, vitesse: 0.9,  secMot: 2.1, intro: 'Le passé composé, le passé simple, les homophones.' },
  { id: 'cm2', nom: 'CM2', age: '10-11 ans',couleur: '#9b6bff', mots: 7, vitesse: 0.94, secMot: 1.8, intro: 'Des textes plus longs et tous les accords.' }
];

var DICTEES = {
  cp: [
    { t: 'Le chat de Papa', x: 'Le chat dort sur le lit. Papa lit un livre. Le chat a chaud.' },
    { t: 'Le vélo de Lili', x: 'Lili a un vélo rouge. Elle va dans la rue avec Rémi. Le vélo va vite.' },
    { t: 'La tarte', x: 'Maman fait une tarte. Tom a une pomme. Il la mange.' },
    { t: 'Le loup', x: 'Le loup est dans le bois. Il a faim. La lune brille.' },
    { t: 'À la ferme', x: 'Sur la ferme, il y a une vache et un âne. La poule picore. Le petit veau dort.' },
    { t: 'Le sapin de Noël', x: 'Papa met le sapin dans le salon. Lili pose une étoile en haut. Le chat joue avec une boule.' }
  ],
  ce1: [
    { t: 'Les flaques', x: 'Ce matin, il pleut. Léa met son manteau et ses bottes. Elle saute dans les flaques avec son petit frère. Leur chien court derrière eux.' },
    { t: 'Au marché', x: 'Au marché, nous achetons des fraises, des carottes et du pain. Le marchand est gentil. Il nous donne une pomme.' },
    { t: 'Le ballon', x: 'Mon ami Hugo habite près de l\'école. Le soir, nous jouons au ballon dans le jardin. Quand la nuit tombe, nous rentrons.' },
    { t: 'Le dragon', x: 'La maîtresse lit une histoire. Les élèves écoutent en silence. C\'est l\'histoire d\'un dragon qui a peur du noir.' },
    { t: 'Le gâteau', x: 'Pour mon anniversaire, Papi prépare un gros gâteau au chocolat. Mes amis chantent. Je souffle les sept bougies.' },
    { t: 'La lettre au père Noël', x: 'Ce soir, Nina écrit une lettre au père Noël. Elle demande un livre pour elle et des crayons pour son frère. Puis elle pose sa lettre près du sapin.' }
  ],
  ce2: [
    { t: 'Les châteaux de sable', x: 'Pendant les vacances, nous étions au bord de la mer. Chaque matin, mon frère et moi construisions des châteaux de sable. Les vagues les détruisaient, mais nous recommencions toujours.' },
    { t: 'Le hérisson', x: 'Le hérisson se cache sous les feuilles mortes. Il dort tout l\'hiver et se réveille au printemps. Il cherche alors des insectes et des escargots pour se nourrir.' },
    { t: 'La soupe de Grand-mère', x: 'Grand-mère prépare une soupe de légumes. Elle épluche les pommes de terre, coupe les poireaux et ajoute un peu de sel. Toute la maison sent bon.' },
    { t: 'Le jardin de l\'école', x: 'Les enfants plantent des graines dans le jardin de l\'école. Ils les arrosent tous les jours. Bientôt, de jolies fleurs jaunes pousseront le long du mur.' },
    { t: 'La cabane', x: 'Au fond du jardin, mes cousins ont construit une cabane avec de vieilles planches. Le mercredi, nous y allons pour lire des bandes dessinées et manger des biscuits.' },
    { t: 'Le marché de Noël', x: 'Sur la place, les chalets du marché de Noël brillaient de mille lumières. Nous marchions doucement entre les étals. Papa achetait des marrons chauds et Maman choisissait une bougie parfumée.' }
  ],
  cm1: [
    { t: 'La cabane abandonnée', x: 'Au fond de la forêt, une vieille cabane abandonnée attirait la curiosité des enfants du village. Un après-midi, Paul et Inès décidèrent d\'y entrer. La porte grinça, et une chouette s\'envola brusquement.' },
    { t: 'Les pompiers', x: 'Les pompiers sont arrivés rapidement. Ils ont déroulé leurs tuyaux et ont éteint l\'incendie en quelques minutes. Les habitants, soulagés, les ont chaleureusement remerciés.' },
    { t: 'Les oiseaux migrateurs', x: 'Chaque automne, des milliers d\'oiseaux quittent nos régions pour rejoindre l\'Afrique. Ils parcourent de longues distances sans se perdre, guidés par le soleil et les étoiles.' },
    { t: 'Le marchand de glaces', x: 'Le marchand de glaces s\'installe sur la place dès les premiers beaux jours. Les enfants se précipitent vers lui, leurs pièces serrées dans la main, et choisissent leurs parfums préférés.' },
    { t: 'La tempête', x: 'Toute la nuit, le vent a soufflé sur la côte. Au matin, les pêcheurs ont découvert leurs bateaux renversés sur la plage. Ils se sont mis au travail sans attendre.' },
    { t: 'La nuit de Noël', x: 'La neige est tombée toute la journée. Le soir, la famille s\'est réunie autour de la grande table. Quand minuit a sonné, les enfants se sont précipités vers le sapin pour découvrir leurs cadeaux.' }
  ],
  cm2: [
    { t: 'Le départ du navire', x: 'Lorsque le navire quitta le port, les passagers se pressèrent sur le pont pour saluer leurs familles. Le vent gonflait les voiles, et la côte disparut peu à peu derrière l\'horizon brumeux.' },
    { t: 'Les explorateurs', x: 'Les explorateurs avançaient péniblement dans la neige épaisse. Leurs provisions s\'épuisaient, mais ils gardaient l\'espoir d\'atteindre le refuge avant la tombée de la nuit. Soudain, une lumière apparut au loin.' },
    { t: 'Les cartes postales', x: 'Ma grand-tante conservait dans son grenier une collection de vieilles cartes postales. Elle aimait nous raconter l\'histoire de chacune d\'elles : un voyage en Italie, une fête de village, une rencontre inoubliable.' },
    { t: 'Les abeilles', x: 'Les abeilles jouent un rôle essentiel dans la nature. En butinant les fleurs, elles transportent le pollen et permettent ainsi aux fruits de se former. Sans elles, nos vergers seraient bien moins généreux.' },
    { t: 'Le concert', x: 'Ce soir-là, les musiciens s\'étaient installés sous les platanes de la place. Dès les premières notes, les conversations cessèrent. Même les enfants, d\'ordinaire si bruyants, écoutaient sans bouger.' },
    { t: 'Le réveillon à la montagne', x: 'Cette année-là, nous passâmes le réveillon dans un chalet perdu au milieu des montagnes. Dehors, le vent hurlait et les flocons tourbillonnaient. À l\'intérieur, le feu crépitait dans la cheminée et l\'odeur des marrons grillés emplissait la pièce.' }
  ]
};
if (typeof module !== 'undefined') module.exports = { NIVEAUX: NIVEAUX, DICTEES: DICTEES };
