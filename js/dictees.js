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
    { t: 'Le sapin de Noël', x: 'Papa met le sapin dans le salon. Lili pose une étoile en haut. Le chat joue avec une boule.' },
    { t: 'Le bain', x: 'Léo est dans le bain. Il a un petit canard. Maman lave le dos de Léo.' },
    { t: 'La pluie', x: 'Il pleut sur la ville. Lola a une cape rose. Elle va à l\'école.' },
    { t: 'Le repas', x: 'Papa fait du riz. Tom a une tomate. Le chat a du lait.' },
    { t: 'La neige', x: 'Il y a de la neige. Rémi fait un bonhomme. Il lui met une carotte pour le nez.' }
  ],
  ce1: [
    { t: 'Les flaques', x: 'Ce matin, il pleut. Léa met son manteau et ses bottes. Elle saute dans les flaques avec son petit frère. Leur chien court derrière eux.' },
    { t: 'Au marché', x: 'Au marché, nous achetons des fraises, des carottes et du pain. Le marchand est gentil. Il nous donne une pomme.' },
    { t: 'Le ballon', x: 'Mon ami Hugo habite près de l\'école. Le soir, nous jouons au ballon dans le jardin. Quand la nuit tombe, nous rentrons.' },
    { t: 'Le dragon', x: 'La maîtresse lit une histoire. Les élèves écoutent en silence. C\'est l\'histoire d\'un dragon qui a peur du noir.' },
    { t: 'Le gâteau', x: 'Pour mon anniversaire, Papi prépare un gros gâteau au chocolat. Mes amis chantent. Je souffle les sept bougies.' },
    { t: 'La lettre au père Noël', x: 'Ce soir, Nina écrit une lettre au père Noël. Elle demande un livre pour elle et des crayons pour son frère. Puis elle pose sa lettre près du sapin.' },
    { t: 'Le zoo', x: 'Aujourd\'hui, la classe visite le zoo. Les singes sautent de branche en branche. Les élèves rient et la maîtresse prend des photos.' },
    { t: 'Le goûter', x: 'Après l\'école, Sarah prend son goûter. Elle mange une tartine de beurre et boit un verre de lait. Ensuite, elle fait ses devoirs.' },
    { t: 'La piscine', x: 'Le samedi, Jules va à la piscine avec son père. Il met ses lunettes et plonge dans l\'eau. Il nage comme un petit poisson.' },
    { t: 'Le bonhomme de neige', x: 'Ce matin, le jardin est tout blanc. Les enfants mettent leurs gants et leurs bonnets. Ils font un gros bonhomme de neige avec un chapeau noir.' }
  ],
  ce2: [
    { t: 'Les châteaux de sable', x: 'Pendant les vacances, nous étions au bord de la mer. Chaque matin, mon frère et moi construisions des châteaux de sable. Les vagues les détruisaient, mais nous recommencions toujours.' },
    { t: 'Le hérisson', x: 'Le hérisson se cache sous les feuilles mortes. Il dort tout l\'hiver et se réveille au printemps. Il cherche alors des insectes et des escargots pour se nourrir.' },
    { t: 'La soupe de Grand-mère', x: 'Grand-mère prépare une soupe de légumes. Elle épluche les pommes de terre, coupe les poireaux et ajoute un peu de sel. Toute la maison sent bon.' },
    { t: 'Le jardin de l\'école', x: 'Les enfants plantent des graines dans le jardin de l\'école. Ils les arrosent tous les jours. Bientôt, de jolies fleurs jaunes pousseront le long du mur.' },
    { t: 'La cabane', x: 'Au fond du jardin, mes cousins ont construit une cabane avec de vieilles planches. Le mercredi, nous y allons pour lire des bandes dessinées et manger des biscuits.' },
    { t: 'Le marché de Noël', x: 'Sur la place, les chalets du marché de Noël brillaient de mille lumières. Nous marchions doucement entre les étals. Papa achetait des marrons chauds et Maman choisissait une bougie parfumée.' },
    { t: 'La rentrée', x: 'Le jour de la rentrée, Lucas portait un cartable neuf. Il retrouvait ses camarades dans la cour et découvrait sa nouvelle maîtresse. Elle avait l\'air très gentille.' },
    { t: 'Les écureuils', x: 'Dans le parc, deux écureuils roux grimpent le long des grands chênes. Ils ramassent des noisettes et les cachent pour l\'hiver. Les enfants les observent sans faire de bruit.' },
    { t: 'Le voyage en train', x: 'Demain, nous prendrons le train pour aller chez nos grands-parents. Nous regarderons les champs et les villages par la fenêtre. Grand-père nous attendra sur le quai.' },
    { t: 'La bibliothèque', x: 'Chaque mardi, notre classe va à la bibliothèque du quartier. Chacun choisit un livre et s\'installe sur les gros coussins colorés. La bibliothécaire nous lit parfois une histoire.' }
  ],
  cm1: [
    { t: 'La cabane abandonnée', x: 'Au fond de la forêt, une vieille cabane abandonnée attirait la curiosité des enfants du village. Un après-midi, Paul et Inès décidèrent d\'y entrer. La porte grinça, et une chouette s\'envola brusquement.' },
    { t: 'Les pompiers', x: 'Les pompiers sont arrivés rapidement. Ils ont déroulé leurs tuyaux et ont éteint l\'incendie en quelques minutes. Les habitants, soulagés, les ont chaleureusement remerciés.' },
    { t: 'Les oiseaux migrateurs', x: 'Chaque automne, des milliers d\'oiseaux quittent nos régions pour rejoindre l\'Afrique. Ils parcourent de longues distances sans se perdre, guidés par le soleil et les étoiles.' },
    { t: 'Le marchand de glaces', x: 'Le marchand de glaces s\'installe sur la place dès les premiers beaux jours. Les enfants se précipitent vers lui, leurs pièces serrées dans la main, et choisissent leurs parfums préférés.' },
    { t: 'La tempête', x: 'Toute la nuit, le vent a soufflé sur la côte. Au matin, les pêcheurs ont découvert leurs bateaux renversés sur la plage. Ils se sont mis au travail sans attendre.' },
    { t: 'La nuit de Noël', x: 'La neige est tombée toute la journée. Le soir, la famille s\'est réunie autour de la grande table. Quand minuit a sonné, les enfants se sont précipités vers le sapin pour découvrir leurs cadeaux.' },
    { t: 'Le chiot perdu', x: 'En rentrant de l\'école, Emma a trouvé un petit chiot qui tremblait sous un banc. Elle l\'a ramené à la maison et lui a donné de l\'eau. Le lendemain, ses parents ont retrouvé son propriétaire.' },
    { t: 'Le château fort', x: 'Le chevalier traversa le pont-levis et entra dans la cour du château. Les gardes le saluèrent. Le seigneur l\'attendait dans la grande salle, près de la cheminée.' },
    { t: 'La course', x: 'Dimanche dernier, toute l\'école a participé à une course dans le parc. Les élèves ont couru le plus vite possible. À l\'arrivée, chacun a reçu une médaille et une bouteille d\'eau.' },
    { t: 'Le volcan', x: 'Les scientifiques observèrent le volcan pendant plusieurs jours. Une épaisse fumée s\'échappait du cratère. Ils décidèrent alors de prévenir les habitants des villages voisins.' }
  ],
  cm2: [
    { t: 'Le départ du navire', x: 'Lorsque le navire quitta le port, les passagers se pressèrent sur le pont pour saluer leurs familles. Le vent gonflait les voiles, et la côte disparut peu à peu derrière l\'horizon brumeux.' },
    { t: 'Les explorateurs', x: 'Les explorateurs avançaient péniblement dans la neige épaisse. Leurs provisions s\'épuisaient, mais ils gardaient l\'espoir d\'atteindre le refuge avant la tombée de la nuit. Soudain, une lumière apparut au loin.' },
    { t: 'Les cartes postales', x: 'Ma grand-tante conservait dans son grenier une collection de vieilles cartes postales. Elle aimait nous raconter l\'histoire de chacune d\'elles : un voyage en Italie, une fête de village, une rencontre inoubliable.' },
    { t: 'Les abeilles', x: 'Les abeilles jouent un rôle essentiel dans la nature. En butinant les fleurs, elles transportent le pollen et permettent ainsi aux fruits de se former. Sans elles, nos vergers seraient bien moins généreux.' },
    { t: 'Le concert', x: 'Ce soir-là, les musiciens s\'étaient installés sous les platanes de la place. Dès les premières notes, les conversations cessèrent. Même les enfants, d\'ordinaire si bruyants, écoutaient sans bouger.' },
    { t: 'Le réveillon à la montagne', x: 'Cette année-là, nous passâmes le réveillon dans un chalet perdu au milieu des montagnes. Dehors, le vent hurlait et les flocons tourbillonnaient. À l\'intérieur, le feu crépitait dans la cheminée et l\'odeur des marrons grillés emplissait la pièce.' },
    { t: 'La porte secrète', x: 'Derrière une étagère poussiéreuse, Clara découvrit une petite porte que personne n\'avait jamais remarquée. Elle la poussa doucement et pénétra dans une pièce remplie de livres anciens. Une lumière dorée filtrait à travers les vitraux.' },
    { t: 'Le phare', x: 'Sur l\'île battue par les vents, le vieux gardien de phare montait chaque soir les cent marches de l\'escalier. Il allumait la lampe, puis il surveillait la mer jusqu\'à l\'aube. Grâce à lui, les marins évitaient les rochers.' },
    { t: 'La randonnée', x: 'Partis tôt le matin, les randonneurs atteignirent le sommet vers midi. Le paysage qui s\'offrait à eux était magnifique : des lacs scintillants, des forêts sombres et, au loin, des glaciers immaculés. Ils prirent le temps de reprendre leur souffle.' },
    { t: 'La lettre retrouvée', x: 'En rangeant le grenier, nous avons retrouvé une lettre que notre arrière-grand-père avait écrite pendant la guerre. Les mots, tracés à l\'encre bleue, étaient presque effacés. Nous l\'avons lue à voix haute, émus par tant de tendresse.' }
  ]
};
if (typeof module !== 'undefined') module.exports = { NIVEAUX: NIVEAUX, DICTEES: DICTEES };
