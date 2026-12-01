/* Règles à travailler, par classe, d'après les programmes de français de l'école (cycle 2 : CP, CE1, CE2 ; cycle 3 : CM1, CM2).
   classes : où la règle est proposée. dire : ce qui est demandé au service IA. Pour ajouter une règle, copier une ligne. */
var THEMES = [
  { id: 'orthographe', nom: 'Orthographe des mots' },
  { id: 'accords', nom: 'Accords' },
  { id: 'conjugaison', nom: 'Conjugaison' },
  { id: 'homophones', nom: 'Mots qui se ressemblent' }
];
var REGLES = [
  { id: 'muettes', theme: 'orthographe', nom: 'Lettres muettes en fin de mot', classes: ['cp', 'ce1'], dire: 'des mots avec une lettre muette finale (grand, petit, chat, souris, loup)' },
  { id: 'mbp', theme: 'orthographe', nom: 'm devant m, b, p', classes: ['cp', 'ce1', 'ce2'], dire: 'la règle du m devant m, b, p (pompier, tambour, emmener)' },
  { id: 'invariables', theme: 'orthographe', nom: 'Mots invariables', classes: ['cp', 'ce1', 'ce2', 'cm1', 'cm2'], dire: 'des mots invariables courants du niveau (toujours, beaucoup, maintenant, pendant, souvent, parce que, déjà, aussi, très, bientôt)' },
  { id: 'ment', theme: 'orthographe', nom: 'Adverbes en -ment', classes: ['ce2', 'cm1', 'cm2'], dire: 'des adverbes en -ment (doucement, rapidement, gentiment)' },
  { id: 'dialogue', theme: 'orthographe', nom: 'Ponctuation et dialogue', classes: ['ce2', 'cm1', 'cm2'], dire: 'la ponctuation : point, virgule, point d\'interrogation, point d\'exclamation, et un court dialogue entre guillemets' },

  { id: 'gn', theme: 'accords', nom: 'Accords dans le groupe nominal', classes: ['cp', 'ce1', 'ce2', 'cm1', 'cm2'], dire: 'l\'accord en genre et en nombre dans le groupe nominal (déterminant, nom, adjectif)' },
  { id: 'pluriel', theme: 'accords', nom: 'Pluriel des noms (-s, -x)', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'le pluriel des noms en -s et en -x (les jeux, les cailloux)' },
  { id: 'al-aux', theme: 'accords', nom: 'Pluriel en -al / -aux', classes: ['ce2', 'cm1', 'cm2'], dire: 'le pluriel des noms en -al qui deviennent -aux (cheval, chevaux)' },
  { id: 'adjectif', theme: 'accords', nom: 'Accord de l\'adjectif', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'l\'accord de l\'adjectif avec le nom, au féminin et au pluriel' },
  { id: 'feminin', theme: 'accords', nom: 'Le féminin (-e, -euse, -trice)', classes: ['ce2', 'cm1', 'cm2'], dire: 'le féminin des noms et des adjectifs (joyeux, joyeuse ; lecteur, lectrice)' },
  { id: 'sujet-verbe', theme: 'accords', nom: 'Accord du verbe avec le sujet', classes: ['cp', 'ce1', 'ce2', 'cm1', 'cm2'], dire: 'l\'accord du verbe avec son sujet, y compris quand le sujet est un groupe nominal au pluriel' },
  { id: 'sujet-inverse', theme: 'accords', nom: 'Sujet placé après le verbe', classes: ['cm2'], dire: 'l\'accord du verbe avec un sujet inversé (Dans la cour jouent les enfants)' },
  { id: 'attribut', theme: 'accords', nom: 'Accord avec être (attribut)', classes: ['cm1', 'cm2'], dire: 'l\'accord de l\'adjectif attribut du sujet après le verbe être (elles sont contentes)' },
  { id: 'pp-etre', theme: 'accords', nom: 'Participe passé avec être', classes: ['cm1', 'cm2'], dire: 'l\'accord du participe passé employé avec être (elles sont parties)' },
  { id: 'pp-avoir', theme: 'accords', nom: 'Participe passé avec avoir', classes: ['cm2'], dire: 'le participe passé employé avec avoir : pas d\'accord avec le sujet, accord avec le complément d\'objet direct placé avant le verbe' },

  { id: 'etre-avoir', theme: 'conjugaison', nom: 'Être et avoir au présent', classes: ['cp', 'ce1'], dire: 'les verbes être et avoir au présent, à toutes les personnes' },
  { id: 'present-er', theme: 'conjugaison', nom: 'Présent des verbes en -er', classes: ['cp', 'ce1', 'ce2', 'cm1'], dire: 'le présent des verbes du 1er groupe (en -er)' },
  { id: 'present-3', theme: 'conjugaison', nom: 'Présent : faire, aller, dire, venir…', classes: ['ce2', 'cm1', 'cm2'], dire: 'le présent des verbes faire, aller, dire, venir, pouvoir, voir, vouloir, prendre' },
  { id: 'present-2', theme: 'conjugaison', nom: 'Présent des verbes en -ir (finir)', classes: ['cm1', 'cm2'], dire: 'le présent des verbes du 2e groupe (finir, grandir, choisir)' },
  { id: 'imparfait', theme: 'conjugaison', nom: 'L\'imparfait', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'l\'imparfait de l\'indicatif' },
  { id: 'futur', theme: 'conjugaison', nom: 'Le futur', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'le futur simple de l\'indicatif' },
  { id: 'passe-compose', theme: 'conjugaison', nom: 'Le passé composé', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'le passé composé avec avoir et avec être' },
  { id: 'passe-simple', theme: 'conjugaison', nom: 'Le passé simple', classes: ['cm2'], dire: 'le passé simple, surtout aux 3es personnes' },
  { id: 'plus-que-parfait', theme: 'conjugaison', nom: 'Le plus-que-parfait', classes: ['cm2'], dire: 'le plus-que-parfait' },
  { id: 'er-e', theme: 'conjugaison', nom: 'Finir en -er ou en -é ?', classes: ['ce2', 'cm1', 'cm2'], dire: 'la différence entre l\'infinitif en -er et le participe passé en -é (il va manger / il a mangé)' },

  { id: 'a-a', theme: 'homophones', nom: 'a / à', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'les homophones a et à' },
  { id: 'et-est', theme: 'homophones', nom: 'et / est', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'les homophones et et est' },
  { id: 'son-sont', theme: 'homophones', nom: 'son / sont, on / ont', classes: ['ce1', 'ce2', 'cm1', 'cm2'], dire: 'les homophones son / sont et on / ont' },
  { id: 'ces-ses', theme: 'homophones', nom: 'ces / ses, ce / se', classes: ['ce2', 'cm1', 'cm2'], dire: 'les homophones ces / ses et ce / se' },
  { id: 'ou-ou', theme: 'homophones', nom: 'ou / où', classes: ['ce2', 'cm1', 'cm2'], dire: 'les homophones ou et où' },
  { id: 'leur', theme: 'homophones', nom: 'leur / leurs, la / l\'a / là', classes: ['cm1', 'cm2'], dire: 'les homophones leur / leurs et la / l\'a / là' }
];
if (typeof module !== 'undefined') module.exports = { THEMES: THEMES, REGLES: REGLES };
