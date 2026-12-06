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
    { t: 'Le petit lapin', x: 'Le petit lapin a faim. Il mange une carotte. Il est content.' },
    { t: 'La pluie', x: 'Il pleut sur la ville. Léa met sa cape. Elle saute dans une flaque.' },
    { t: 'Le poisson rouge', x: 'Mon poisson est rouge. Il nage dans le bocal. Je lui donne à manger.' },
    { t: 'Au parc', x: 'Paul va au parc avec Papi. Il joue sur le toboggan. Papi lit le journal.' },
    { t: 'La lune', x: 'Le soir, la lune se lève. Mila regarde le ciel. Elle voit une étoile.' },
    { t: 'Le bonhomme de neige', x: 'Il neige. Tom fait un bonhomme de neige. Il a un nez en carotte.' },
    { t: 'Le chaton', x: 'Le chaton joue avec une balle. Il saute sur le canapé. Lola rit.' },
    { t: 'Le bonnet rouge', x: 'Il fait froid. Nina met son bonnet rouge. Elle va à l\'école.' },
    { t: 'Le bus', x: 'Le bus est jaune. Papi monte dedans. Il va à la gare.' },
    { t: 'Le pique-nique', x: 'Nous mangeons dans le pré. Maman a du pain et du jus. Le soleil brille.' }
  ],
  ce1: [
    { t: 'Les flaques', x: 'Ce matin, il pleut. Léa met son manteau et ses bottes. Elle saute dans les flaques avec son petit frère. Leur chien court derrière eux.' },
    { t: 'Au marché', x: 'Au marché, nous achetons des fraises, des carottes et du pain. Le marchand est gentil. Il nous donne une pomme.' },
    { t: 'Le ballon', x: 'Mon ami Hugo habite près de l\'école. Le soir, nous jouons au ballon dans le jardin. Quand la nuit tombe, nous rentrons.' },
    { t: 'Le dragon', x: 'La maîtresse lit une histoire. Les élèves écoutent en silence. C\'est l\'histoire d\'un dragon qui a peur du noir.' },
    { t: 'Le gâteau', x: 'Pour mon anniversaire, Papi prépare un gros gâteau au chocolat. Mes amis chantent. Je souffle les sept bougies.' },
    { t: 'La lettre au père Noël', x: 'Ce soir, Nina écrit une lettre au père Noël. Elle demande un livre pour elle et des crayons pour son frère. Puis elle pose sa lettre près du sapin.' },
    { t: 'Les pommes', x: 'Dans le jardin, les pommes sont mûres. Nous les ramassons dans de grands paniers. Maman prépare une compote.' },
    { t: 'La piscine', x: 'Le mercredi, les enfants vont à la piscine. Ils plongent dans l\'eau fraîche. Le surveillant regarde le bassin.' },
    { t: 'Le cirque', x: 'Le cirque est arrivé en ville. Les clowns font rire les enfants. Un éléphant gris salue le public.' },
    { t: 'Les escargots', x: 'Après la pluie, les escargots sortent. Ils glissent sur les feuilles vertes. Leurs coquilles brillent au soleil.' },
    { t: 'La rentrée', x: 'C\'est la rentrée. Les élèves rangent leurs cahiers neufs dans leurs cartables. La maîtresse écrit la date au tableau.' },
    { t: 'Les guirlandes', x: 'Nous décorons la classe pour Noël. Les guirlandes dorées brillent. Les flocons en papier pendent aux fenêtres.' },
    { t: 'La montagne', x: 'Mes parents aiment la montagne. Nous marchons sur les chemins. Au sommet, nous voyons des marmottes et un grand lac.' },
    { t: 'Le train', x: 'Demain, nous prenons le train. Ma grand-mère nous attend à la gare. Elle a préparé des crêpes et une soupe.' },
    { t: 'La grenouille', x: 'Une grenouille verte saute dans la mare. Les enfants la regardent. Elle attrape une mouche avec sa langue.' },
    { t: 'Le papillon', x: 'Dans le jardin, un papillon se pose sur une fleur. Ses ailes sont jaunes et bleues. Mon petit frère essaie de le suivre.' }
  ],
  ce2: [
    { t: 'Les châteaux de sable', x: 'Pendant les vacances, nous étions au bord de la mer. Chaque matin, mon frère et moi construisions des châteaux de sable. Les vagues les détruisaient, mais nous recommencions toujours.' },
    { t: 'Le hérisson', x: 'Le hérisson se cache sous les feuilles mortes. Il dort tout l\'hiver et se réveille au printemps. Il cherche alors des insectes et des escargots pour se nourrir.' },
    { t: 'La soupe de Grand-mère', x: 'Grand-mère prépare une soupe de légumes. Elle épluche les pommes de terre, coupe les poireaux et ajoute un peu de sel. Toute la maison sent bon.' },
    { t: 'Le jardin de l\'école', x: 'Les enfants plantent des graines dans le jardin de l\'école. Ils les arrosent tous les jours. Bientôt, de jolies fleurs jaunes pousseront le long du mur.' },
    { t: 'La cabane', x: 'Au fond du jardin, mes cousins ont construit une cabane avec de vieilles planches. Le mercredi, nous y allons pour lire des bandes dessinées et manger des biscuits.' },
    { t: 'Le marché de Noël', x: 'Sur la place, les chalets du marché de Noël brillaient de mille lumières. Nous marchions doucement entre les étals. Papa achetait des marrons chauds et Maman choisissait une bougie parfumée.' },
    { t: 'La forêt en automne', x: 'En automne, les feuilles des arbres jaunissent et tombent. Les écureuils cachent des noisettes. Les champignons poussent au pied des grands chênes.' },
    { t: 'Autrefois', x: 'Autrefois, les enfants allaient à l\'école à pied. Ils portaient des blouses grises et écrivaient avec une plume. L\'hiver, le poêle chauffait la classe.' },
    { t: 'Le potager', x: 'Mon grand-père cultive un potager. Il arrose les salades et les tomates chaque soir. Les petits radis rouges sont presque prêts.' },
    { t: 'La mer', x: 'Les vagues roulent sur le sable doré. Les mouettes crient au-dessus des rochers. Nous cherchons des coquillages et des crabes.' },
    { t: 'Le musée', x: 'Au musée, nous regardions de vieux tableaux et des statues anciennes. Le guide racontait leur histoire. Nous l\'écoutions en silence.' },
    { t: 'La patinoire', x: 'Le samedi, nous allons à la patinoire. Mes amis glissent sur la glace lisse. Je tombe souvent, mais je me relève en riant.' },
    { t: 'Les vacances à la ferme', x: 'Pendant les vacances, nous allions chez mon oncle. Il avait une grande ferme. Le matin, je donnais du grain aux poules et je ramassais les œufs.' },
    { t: 'La bibliothèque', x: 'Le samedi, Inès va à la bibliothèque du quartier. Elle choisit des livres d\'aventures et des bandes dessinées. Puis elle les lit dans un grand fauteuil.' },
    { t: 'Le cerf-volant', x: 'Le vent soufflait fort sur la plage. Mon père et moi, nous lancions un cerf-volant rouge. Il montait très haut dans le ciel gris.' },
    { t: 'Les fourmis', x: 'Les petites fourmis noires transportent des miettes de pain. Elles marchent en file jusqu\'à leur fourmilière. Elles travaillent sans jamais s\'arrêter.' }
  ],
  cm1: [
    { t: 'La cabane abandonnée', x: 'Au fond de la forêt, une vieille cabane abandonnée attirait la curiosité des enfants du village. Un après-midi, Paul et Inès décidèrent d\'y entrer. La porte grinça, et une chouette s\'envola brusquement.' },
    { t: 'Les pompiers', x: 'Les pompiers sont arrivés rapidement. Ils ont déroulé leurs tuyaux et ont éteint l\'incendie en quelques minutes. Les habitants, soulagés, les ont chaleureusement remerciés.' },
    { t: 'Les oiseaux migrateurs', x: 'Chaque automne, des milliers d\'oiseaux quittent nos régions pour rejoindre l\'Afrique. Ils parcourent de longues distances sans se perdre, guidés par le soleil et les étoiles.' },
    { t: 'Le marchand de glaces', x: 'Le marchand de glaces s\'installe sur la place dès les premiers beaux jours. Les enfants se précipitent vers lui, leurs pièces serrées dans la main, et choisissent leurs parfums préférés.' },
    { t: 'La tempête', x: 'Toute la nuit, le vent a soufflé sur la côte. Au matin, les pêcheurs ont découvert leurs bateaux renversés sur la plage. Ils se sont mis au travail sans attendre.' },
    { t: 'La nuit de Noël', x: 'La neige est tombée toute la journée. Le soir, la famille s\'est réunie autour de la grande table. Quand minuit a sonné, les enfants se sont précipités vers le sapin pour découvrir leurs cadeaux.' },
    { t: 'Le voyage en train', x: 'Le train est parti à l\'heure. Par la fenêtre, nous avons vu défiler les champs, les rivières et les villages. Le soir, nous sommes arrivés à Marseille, fatigués mais heureux.' },
    { t: 'Le chevalier', x: 'Le chevalier monta sur son cheval et franchit le pont-levis. Il traversa la forêt sombre et arriva devant le château. Le roi l\'accueillit avec joie.' },
    { t: 'La fête de l\'école', x: 'Les parents ont installé des tables dans la cour. Les élèves ont chanté et ont joué une pièce de théâtre. À la fin, tout le monde a applaudi longuement.' },
    { t: 'Le volcan', x: 'Le volcan s\'est réveillé un matin d\'été. Une épaisse fumée est montée vers le ciel, puis la lave a coulé sur ses pentes. Les habitants ont quitté leurs maisons.' },
    { t: 'La boulangerie', x: 'Chaque matin, le boulanger se lève avant le jour. Il pétrit la pâte et enfourne les baguettes. Quand le soleil se lève, l\'odeur du pain chaud envahit la rue.' },
    { t: 'Le renard et la poule', x: 'Une nuit, le renard s\'approcha du poulailler. Il guetta longtemps, mais le chien aboya. Le renard s\'enfuit dans les bois sans rien emporter.' },
    { t: 'Le match de rugby', x: 'Samedi dernier, nous sommes allés voir un match de rugby. Les joueurs ont couru sous la pluie pendant toute la partie. À la fin, notre équipe a gagné et les supporters ont chanté.' },
    { t: 'Le vieux marin', x: 'Le vieux marin raconta son voyage aux enfants. Il avait traversé l\'océan sur un petit voilier. Une nuit, une baleine nagea près de son bateau.' },
    { t: 'Les cerises', x: 'Ma tante a cueilli des cerises dans son verger. Elle en a fait de la confiture et un clafoutis. Nous avons tout goûté le soir même.' },
    { t: 'La sortie au musée', x: 'Ce matin, la classe est partie au musée. Les élèves ont observé des statues et des tableaux anciens. Ils ont posé beaucoup de questions au guide.' }
  ],
  cm2: [
    { t: 'Le départ du navire', x: 'Lorsque le navire quitta le port, les passagers se pressèrent sur le pont pour saluer leurs familles. Le vent gonflait les voiles, et la côte disparut peu à peu derrière l\'horizon brumeux.' },
    { t: 'Les explorateurs', x: 'Les explorateurs avançaient péniblement dans la neige épaisse. Leurs provisions s\'épuisaient, mais ils gardaient l\'espoir d\'atteindre le refuge avant la tombée de la nuit. Soudain, une lumière apparut au loin.' },
    { t: 'Les cartes postales', x: 'Ma grand-tante conservait dans son grenier une collection de vieilles cartes postales. Elle aimait nous raconter l\'histoire de chacune d\'elles : un voyage en Italie, une fête de village, une rencontre inoubliable.' },
    { t: 'Les abeilles', x: 'Les abeilles jouent un rôle essentiel dans la nature. En butinant les fleurs, elles transportent le pollen et permettent ainsi aux fruits de se former. Sans elles, nos vergers seraient bien moins généreux.' },
    { t: 'Le concert', x: 'Ce soir-là, les musiciens s\'étaient installés sous les platanes de la place. Dès les premières notes, les conversations cessèrent. Même les enfants, d\'ordinaire si bruyants, écoutaient sans bouger.' },
    { t: 'Le réveillon à la montagne', x: 'Cette année-là, nous passâmes le réveillon dans un chalet perdu au milieu des montagnes. Dehors, le vent hurlait et les flocons tourbillonnaient. À l\'intérieur, le feu crépitait dans la cheminée et l\'odeur des marrons grillés emplissait la pièce.' },
    { t: 'La grotte', x: 'Les spéléologues descendirent lentement dans la grotte. Leurs lampes éclairaient des stalactites immenses qui pendaient de la voûte. Au fond, ils découvrirent un lac souterrain aux eaux transparentes.' },
    { t: 'La course', x: 'Le jour de la course, les coureurs se sont alignés sur la ligne de départ. Dès le signal, ils se sont élancés sous les encouragements du public. Ma sœur, épuisée mais fière, a franchi la ligne en troisième position.' },
    { t: 'Le phare', x: 'Sur l\'île battue par les vents se dresse un vieux phare. Autrefois, un gardien y vivait toute l\'année ; chaque soir, il allumait la lampe qui guidait les navires. Aujourd\'hui, la lumière s\'allume toute seule.' },
    { t: 'La lettre', x: 'Ma chère cousine, je t\'écris depuis la montagne, où nous passons nos vacances. Hier, nous avons marché jusqu\'à un lac gelé. Les sommets enneigés étaient magnifiques. Je t\'embrasse.' },
    { t: 'Les dinosaures', x: 'Il y a des millions d\'années, les dinosaures peuplaient la Terre. Certains étaient gigantesques, d\'autres pas plus grands qu\'une poule. Les fossiles que les scientifiques ont retrouvés nous permettent de les connaître.' },
    { t: 'Le marché de Provence', x: 'Sous les platanes, les marchands ont dressé leurs étals colorés. On y trouve des olives, des fromages de chèvre et des herbes parfumées. Les touristes flânent entre les allées en goûtant les spécialités.' },
    { t: 'La traversée', x: 'Après plusieurs semaines de navigation, les marins aperçurent enfin une île. Ils jetèrent l\'ancre dans une baie paisible et descendirent à terre. Des oiseaux aux couleurs vives s\'envolèrent à leur approche.' },
    { t: 'Le jardin partagé', x: 'Dans notre quartier, les habitants ont créé un jardin partagé. Chacun y cultive ses légumes et échange ses conseils. Les tomates que nous avons récoltées étaient délicieuses.' },
    { t: 'L\'orage', x: 'Le ciel s\'assombrit brusquement et de grosses gouttes commencèrent à tomber. Les promeneurs se réfugièrent sous un porche. Quelques minutes plus tard, un arc-en-ciel apparut au-dessus des toits.' },
    { t: 'La classe de neige', x: 'Pendant la classe de neige, nous avons appris à skier. Les moniteurs étaient patients et nous encourageaient sans cesse. Le dernier jour, chacun a reçu une médaille bien méritée.' }
  ]
};
if (typeof module !== 'undefined') module.exports = { NIVEAUX: NIVEAUX, DICTEES: DICTEES };
