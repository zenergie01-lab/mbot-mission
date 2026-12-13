/* Parcours de compréhension : 3 jeux × 9 étapes.
   Chaque étape : 3 codes au choix, un seul donne le résultat du modèle
   (sauf les étapes « libre » comme le choix du fond, où tout est juste).
   Syntaxe des blocs : {param} = valeur modifiable ; ((x)) = valeur ; [[x]] = bloc rond ;
   «x» = condition dans une autre ; <<x>> = condition hexagonale. */
const E = (t) => ({ c: 'event', t });
const M = (t) => ({ c: 'motion', t });
const L = (t) => ({ c: 'looks', t });
const S = (t) => ({ c: 'sound', t });
const V = (t) => ({ c: 'var', t });
const C = (t, inner, t2, inner2) => ({ c: 'control', t, in: inner, t2, in2: inner2 });
const K = (t) => ({ c: 'control', t });
const N = (t) => ({ c: 'note', t });

/* Fonds disponibles (3 de la bibliothèque mBlock + 3 dessinés) */
const FONDS = {
  lake3: { nom: 'Lake3', fichier: 'lake3.svg', natif: true },
  galaxy: { nom: 'Galaxy', fichier: 'galaxy.png', natif: true },
  classroom3: { nom: 'Classroom3', fichier: 'classroom3.svg', natif: true },
  plage_dessin: { nom: 'Plage', fichier: 'plage_dessin.svg' },
  carnaval_nuit: { nom: 'Nuit de carnaval', fichier: 'carnaval_nuit.svg' },
  arcade_neon: { nom: 'Néon', fichier: 'arcade_neon.svg' },
};

const choixFond = (ids, lecon) => ({
  titre: 'Choisis le fond d\'écran', seance: 1, lutin: 'Scène', libre: true,
  but: 'Ici, pas de mauvaise réponse : choisis le décor de TON jeu. ' + lecon,
  props: ids.map(id => ({ ok: true, patch: { fond: id },
    blocks: [E('quand 🏁 est cliqué'), L(`basculer sur l'arrière-plan [[${FONDS[id].nom}]]`)] })),
});

const chrono = () => ({
  titre: 'Le chrono et la fin de partie', seance: 3, lutin: 'Scène',
  but: 'Le temps démarre à 30 et descend de 1 chaque seconde. À 0, la partie s\'arrête et le score s\'affiche.',
  params: { duree: [5, 120, 'secondes de jeu'] },
  props: [
    { ok: true, patch: { chrono: 'ok' }, blocks: [E('quand 🏁 est cliqué'), V('mettre [[temps]] à {duree}'),
      C('répéter jusqu\'à <<[[temps]] = ((0))>>', [K('attendre ((1)) seconde'), V('ajouter ((-1)) à [[temps]]')]), E('envoyer [[fin]]')] },
    { patch: { chrono: 'never' }, blocks: [E('quand 🏁 est cliqué'), V('mettre [[temps]] à ((30))'),
      C('répéter jusqu\'à <<[[temps]] = ((0))>>', [K('attendre ((1)) seconde')]), E('envoyer [[fin]]')],
      pourquoi: 'Le temps reste bloqué à 30 : il manque « ajouter -1 à temps ». La boucle ne s\'arrête jamais, la partie non plus !' },
    { patch: { chrono: 'instant' }, blocks: [E('quand 🏁 est cliqué'), V('mettre [[temps]] à ((30))'),
      C('répéter ((30)) fois', [V('ajouter ((-1)) à [[temps]]')]), E('envoyer [[fin]]')],
      pourquoi: 'Sans « attendre 1 seconde », l\'ordinateur compte de 30 à 0 en un éclair : la partie est finie avant d\'avoir commencé !' },
  ],
});

const GAMES = {
  plage: {
    nom: 'Opération Plage propre', emoji: '🏖️', couleur: '#1e88e5', fondDefaut: 'lake3',
    pitch: 'Attrape les déchets avec ton épuisette… mais ne touche pas aux bébés tortues !',
    controles: 'Souris : clique sur les déchets',
    base: { fond: 'lake3', netStart: 'none', epuisette: 'none', dechet: 'none', attente: 1, costume: 'sac', clicDechet: 'none', pointsDechet: 1,
      tortue: 'none', vitesseTortue: 3, clicTortue: 'none', pointsTortue: -2, chrono: 'none', duree: 30 },
    steps: [
      choixFond(['lake3', 'plage_dessin', 'galaxy'], 'Le bloc « basculer sur l\'arrière-plan » change le décor de la scène.'),
      { titre: 'L\'épuisette apparaît au centre', seance: 1, lutin: 'Epuisette',
        but: 'Au démarrage, l\'épuisette se montre au milieu de la scène. Le centre, c\'est x = 0 et y = 0 (active « Repère x/y » pour voir).',
        props: [
          { ok: true, patch: { netStart: 'centre' }, blocks: [E('quand 🏁 est cliqué'), L('montrer'), M('aller à x: ((0)) y: ((0))')] },
          { patch: { netStart: 'cache' }, blocks: [E('quand 🏁 est cliqué'), L('cacher'), M('aller à x: ((0)) y: ((0))')],
            pourquoi: 'On ne voit plus l\'épuisette : « cacher » la rend invisible. Il fallait « montrer ».' },
          { patch: { netStart: 'coin' }, blocks: [E('quand 🏁 est cliqué'), L('montrer'), M('aller à x: ((200)) y: ((140))')],
            pourquoi: 'L\'épuisette est dans le coin en haut à droite : x = 200 c\'est à droite, y = 140 c\'est en haut. Le centre, c\'est (0 ; 0).' },
        ] },
      { titre: 'L\'épuisette suit la souris', seance: 1, lutin: 'Epuisette',
        but: 'Quand tu bouges la souris, l\'épuisette la suit partout, tout le temps.',
        props: [
          { ok: true, patch: { epuisette: 'follow' }, blocks: [E('quand 🏁 est cliqué'), L('montrer'), C('répéter indéfiniment', [M('aller à [[pointeur de souris]]')])] },
          { patch: { epuisette: 'once' }, blocks: [E('quand 🏁 est cliqué'), L('montrer'), M('aller à [[pointeur de souris]]')],
            pourquoi: 'L\'épuisette va une seule fois vers la souris, puis ne bouge plus : il manque la boucle « répéter indéfiniment ».' },
          { patch: { epuisette: 'center' }, blocks: [E('quand 🏁 est cliqué'), L('montrer'), C('répéter indéfiniment', [M('aller à x: ((0)) y: ((0))')])],
            pourquoi: 'L\'épuisette reste au centre : « aller à x:0 y:0 » l\'envoie toujours au même endroit, pas vers la souris.' },
        ] },
      { titre: 'Le déchet saute au hasard', seance: 1, lutin: 'Dechet',
        but: 'Le déchet change de place au hasard toutes les secondes.',
        params: { attente: [0.2, 5, 'secondes entre deux sauts'] },
        props: [
          { ok: true, patch: { dechet: 'random' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            M('aller à x: [[aléatoire ((-200)) à ((200))]] y: [[aléatoire ((-150)) à ((40))]]'), K('attendre {attente} seconde')])] },
          { patch: { dechet: 'random', attente: 0 }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            M('aller à x: [[aléatoire ((-200)) à ((200))]] y: [[aléatoire ((-150)) à ((40))]]')])],
            pourquoi: 'Sans « attendre », le déchet saute à chaque image (30 fois par seconde) : impossible de l\'attraper ! Active le ralenti pour le voir.' },
          { patch: { dechet: 'mouse' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [M('aller à [[pointeur de souris]]'), K('attendre ((1)) seconde')])],
            pourquoi: 'Le déchet suit la souris au lieu d\'apparaître au hasard : c\'est « aller à pointeur de souris » au lieu de « aller à x: aléatoire ».' },
        ] },
      { titre: 'Le déchet change de costume', seance: 2, lutin: 'Dechet',
        but: 'À chaque saut, le déchet devient au hasard un sac, une canette ou une bouteille.',
        props: [
          { ok: true, patch: { costume: 'random' }, blocks: [C('répéter indéfiniment', [L('basculer sur le costume [[aléatoire ((1)) à ((3))]]'),
            M('aller à x: [[aléatoire]] y: [[aléatoire]]'), K('attendre ((1)) seconde')])] },
          { patch: { costume: 'suivant' }, blocks: [C('répéter indéfiniment', [L('costume suivant'),
            M('aller à x: [[aléatoire]] y: [[aléatoire]]'), K('attendre ((1)) seconde')])],
            pourquoi: 'Les costumes arrivent toujours dans le même ordre : sac, canette, bouteille, sac… « costume suivant » n\'est pas du hasard.' },
          { patch: { costume: 'sac' }, blocks: [C('répéter indéfiniment', [L('basculer sur le costume [[sac]]'),
            M('aller à x: [[aléatoire]] y: [[aléatoire]]'), K('attendre ((1)) seconde')])],
            pourquoi: 'C\'est toujours un sac : le costume « sac » est choisi à chaque fois.' },
        ] },
      { titre: 'Cliquer sur un déchet = +1 point', seance: 2, lutin: 'Dechet',
        but: 'Chaque clic sur un déchet ajoute 1 au score, fait « pop », et le déchet part ailleurs.',
        params: { pointsDechet: [1, 10, 'points par déchet'] },
        props: [
          { ok: true, patch: { clicDechet: 'ok' }, blocks: [E('quand ce lutin est cliqué'), V('ajouter {pointsDechet} à [[score]]'), S('jouer le son [[pop]]'),
            M('aller à x: [[aléatoire ((-200)) à ((200))]] y: [[aléatoire ((-150)) à ((40))]]')] },
          { patch: { clicDechet: 'set' }, blocks: [E('quand ce lutin est cliqué'), V('mettre [[score]] à ((1))'), S('jouer le son [[pop]]'),
            M('aller à x: [[aléatoire ((-200)) à ((200))]] y: [[aléatoire ((-150)) à ((40))]]')],
            pourquoi: 'Le score reste bloqué à 1 : « mettre à 1 » remplace la valeur, alors que « ajouter 1 » l\'augmente.' },
          { patch: { clicDechet: 'noMove' }, blocks: [E('quand ce lutin est cliqué'), V('ajouter ((1)) à [[score]]'), S('jouer le son [[pop]]')],
            pourquoi: 'Le déchet ne change pas de place quand on l\'attrape : on peut cliquer 50 fois au même endroit. Il manque le « aller à x: aléatoire ».' },
        ] },
      { titre: 'La tortue traverse la plage', seance: 2, lutin: 'Tortue',
        but: 'La tortue avance vers la droite. Arrivée au bord (x > 230), elle repart de la gauche.',
        params: { vitesseTortue: [1, 15, 'pas par image'] },
        props: [
          { ok: true, patch: { tortue: 'ok' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((-230)) y: [[aléatoire ((-150)) à ((-60))]]'), C('répéter indéfiniment', [
            M('ajouter {vitesseTortue} à x'), C('si <<[[abscisse x]] > ((230))>> alors', [M('aller à x: ((-230)) y: [[aléatoire ((-150)) à ((-60))]]')])])] },
          { patch: { tortue: 'noIf' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((-230)) y: [[aléatoire ((-150)) à ((-60))]]'), C('répéter indéfiniment', [M('ajouter ((3)) à x')])],
            pourquoi: 'La tortue reste coincée au bord droit : il manque le test « si abscisse x > 230 alors » qui la renvoie à gauche.' },
          { patch: { tortue: 'up' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((-230)) y: [[aléatoire ((-150)) à ((-60))]]'), C('répéter indéfiniment', [
            M('ajouter ((3)) à y'), C('si <<[[abscisse x]] > ((230))>> alors', [M('aller à x: ((-230)) y: [[aléatoire ((-150)) à ((-60))]]')])])],
            pourquoi: 'La tortue monte vers le ciel ! « ajouter à y » fait monter, « ajouter à x » fait aller à droite.' },
        ] },
      { titre: 'Cliquer sur une tortue = −2 points', seance: 3, lutin: 'Tortue',
        but: 'Si on clique sur une tortue, on perd 2 points et elle dit « Aïe ! Pas moi ! ».',
        params: { pointsTortue: [-10, -1, 'points (négatif !)'] },
        props: [
          { ok: true, patch: { clicTortue: 'ok' }, blocks: [E('quand ce lutin est cliqué'), V('ajouter {pointsTortue} à [[score]]'), S('jouer le son [[oups]]'), L('dire ((Aïe ! Pas moi !)) pendant ((0.5)) secondes')] },
          { patch: { clicTortue: 'plus' }, blocks: [E('quand ce lutin est cliqué'), V('ajouter ((2)) à [[score]]'), S('jouer le son [[pop]]')],
            pourquoi: 'Cliquer sur la tortue fait GAGNER des points ! Il faut ajouter -2 (un nombre négatif) pour en perdre.' },
          { patch: { clicTortue: 'reset' }, blocks: [E('quand ce lutin est cliqué'), V('mettre [[score]] à ((0))'), S('jouer le son [[oups]]')],
            pourquoi: 'Le score retombe à 0 d\'un coup : c\'est trop sévère. « mettre à 0 » efface tout, « ajouter -2 » enlève seulement 2.' },
        ] },
      chrono(),
    ],
  },

  carnaval: {
    nom: 'Tambouyé du Carnaval', emoji: '🥁', couleur: '#8e24aa', fondDefaut: 'galaxy',
    pitch: 'Tape en rythme : clique sur l\'instrument quand sa note passe dans la zone dorée !',
    controles: 'Souris : clique sur les instruments',
    base: { fond: 'galaxy', son: 'none', rebond: 'none', tailleRebond: 125, notes: 'none', vitesseNotes: -4, attenteNotes: 'none',
      clicNote: 'none', zoneBas: -55, zoneHaut: 5, penalite: 'none', toucheNote: 'none', chrono: 'none', duree: 30 },
    steps: [
      choixFond(['galaxy', 'carnaval_nuit', 'classroom3'], 'La zone dorée et les instruments se placent par-dessus le décor.'),
      { titre: 'Cliquer sur un instrument le fait sonner', seance: 1, lutin: 'Tambour (et les 2 autres)',
        but: 'Quand on clique sur le tambour, la grosse caisse ou le chacha, il joue son son.',
        props: [
          { ok: true, patch: { son: 'click' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]')] },
          { patch: { son: 'flag' }, blocks: [E('quand 🏁 est cliqué'), S('jouer le son [[tambour]]')],
            pourquoi: 'Les instruments sonnent une seule fois au démarrage, puis plus rien quand on clique : le bon déclencheur est « quand ce lutin est cliqué ».' },
          { patch: { son: 'space' }, blocks: [E('quand la touche [[espace]] est pressée'), S('jouer le son [[tambour]]')],
            pourquoi: 'Le clic ne fait rien ! Ici, c\'est la barre d\'espace qui joue le tambour. Ce n\'est pas l\'événement demandé.' },
        ] },
      { titre: 'L\'instrument rebondit', seance: 1, lutin: 'Tambour (et les 2 autres)',
        but: 'Quand il sonne, l\'instrument grossit un très court instant puis revient à sa taille normale.',
        params: { tailleRebond: [105, 200, '% pendant le rebond'] },
        props: [
          { ok: true, patch: { rebond: 'ok' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]'), L('mettre la taille à {tailleRebond} %'), K('attendre ((0.1)) seconde'), L('mettre la taille à ((100)) %')] },
          { patch: { rebond: 'stay' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]'), L('mettre la taille à ((125)) %')],
            pourquoi: 'L\'instrument grossit et reste gros pour toujours : il manque le retour à 100 %.' },
          { patch: { rebond: 'none' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]'), L('mettre la taille à ((125)) %'), L('mettre la taille à ((100)) %')],
            pourquoi: 'On ne voit aucun rebond : sans « attendre 0.1 », l\'instrument grossit et rapetisse si vite que l\'œil ne voit rien.' },
        ] },
      { titre: 'Les notes tombent', seance: 1, lutin: 'Note1 (et Note2, Note3)',
        but: 'Une note apparaît en haut (y = 170), descend jusqu\'en bas (y < -125), disparaît, puis recommence.',
        params: { vitesseNotes: [-15, -1, 'pas par image (négatif = descend)'] },
        props: [
          { ok: true, patch: { notes: 'ok' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            M('aller à x: ((-150)) y: ((170))'), L('montrer'),
            C('répéter jusqu\'à <<[[ordonnée y]] < ((-125))>>', [M('ajouter {vitesseNotes} à y')]), L('cacher')])] },
          { patch: { notes: 'once' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((-150)) y: ((170))'), L('montrer'), M('ajouter ((-4)) à y')],
            pourquoi: 'Les notes descendent de 4 pas une seule fois puis restent en haut : il manque les boucles.' },
          { patch: { notes: 'up' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((-150)) y: ((170))'), L('montrer'),
            C('répéter jusqu\'à <<[[ordonnée y]] < ((-125))>>', [M('ajouter ((4)) à y')])],
            pourquoi: 'Les notes restent collées en haut : « ajouter 4 à y » fait MONTER. Pour descendre il faut un nombre négatif (-4).' },
        ] },
      { titre: 'Les notes arrivent au hasard', seance: 2, lutin: 'Note1 (et Note2, Note3)',
        but: 'Avant chaque chute, chaque note attend un temps au hasard : les 3 notes ne tombent pas en même temps.',
        props: [
          { ok: true, patch: { attenteNotes: 'random' }, blocks: [C('répéter indéfiniment', [K('attendre [[aléatoire ((1)) à ((4))]] × ((0.5)) seconde'),
            M('aller à x: ((-150)) y: ((170))'), L('montrer'), N('… la note tombe …'), L('cacher')])] },
          { patch: { attenteNotes: 'fixe' }, blocks: [C('répéter indéfiniment', [K('attendre ((1)) seconde'),
            M('aller à x: ((-150)) y: ((170))'), L('montrer'), N('… la note tombe …'), L('cacher')])],
            pourquoi: 'Les 3 notes tombent toujours ensemble, comme des robots : « attendre 1 seconde » est pareil pour toutes. Le hasard les décale.' },
          { patch: { attenteNotes: 'none' }, blocks: [C('répéter indéfiniment', [
            M('aller à x: ((-150)) y: ((170))'), L('montrer'), N('… la note tombe …'), L('cacher')])],
            pourquoi: 'Sans attente, les notes tombent en continu, sans pause et toutes ensemble : il n\'y a plus de rythme.' },
        ] },
      { titre: 'Taper l\'instrument au bon moment', seance: 2, lutin: 'Tambour (et les 2 autres)',
        but: 'Quand une note est DANS la zone dorée, clique sur SON instrument : +1. (Le ralenti aide à viser.)',
        params: { zoneBas: [-120, 0, 'bas de la zone (y)'], zoneHaut: [-60, 60, 'haut de la zone (y)'] },
        props: [
          { ok: true, patch: { clicNote: 'and' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]'),
            C('si <<«[[ordonnée y de Note1]] > {zoneBas}» et «[[ordonnée y de Note1]] < {zoneHaut}»>> alors', [V('ajouter ((1)) à [[score]]')])] },
          { patch: { clicNote: 'or' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]'),
            C('si <<«[[ordonnée y de Note1]] > ((-55))» ou «[[ordonnée y de Note1]] < ((5))»>> alors', [V('ajouter ((1)) à [[score]]')])],
            pourquoi: 'Chaque coup rapporte un point, même sans note ! Avec « ou », il suffit qu\'UNE condition soit vraie. Il faut « et » : les DEUX à la fois.' },
          { patch: { clicNote: 'gt' }, blocks: [E('quand ce lutin est cliqué'), S('jouer le son [[tambour]]'),
            C('si <<[[ordonnée y de Note1]] > ((-55))>> alors', [V('ajouter ((1)) à [[score]]')])],
            pourquoi: 'Taper trop tôt (quand la note est encore en haut) rapporte aussi un point : il manque la limite haute de la zone (y < 5).' },
        ] },
      { titre: 'Rater fait perdre un point', seance: 2, lutin: 'Tambour (et les 2 autres)',
        but: 'Taper trop tôt ou trop tard (note hors de la zone) fait perdre 1 point : c\'est le « sinon ».',
        props: [
          { ok: true, patch: { penalite: 'moins' }, blocks: [E('quand ce lutin est cliqué'),
            C('si <<la note est dans la zone>> alors', [V('ajouter ((1)) à [[score]]')], 'sinon', [V('ajouter ((-1)) à [[score]]')])] },
          { patch: { penalite: 'plus' }, blocks: [E('quand ce lutin est cliqué'),
            C('si <<la note est dans la zone>> alors', [V('ajouter ((1)) à [[score]]')], 'sinon', [V('ajouter ((1)) à [[score]]')])],
            pourquoi: 'Réussi ou raté, on gagne toujours 1 point : le « sinon » ajoute +1 au lieu de -1.' },
          { patch: { penalite: 'none' }, blocks: [E('quand ce lutin est cliqué'),
            C('si <<la note est dans la zone>> alors', [V('ajouter ((1)) à [[score]]')])],
            pourquoi: 'Rater ne coûte rien : on peut taper sans arrêt sur l\'instrument sans risque. Il manque le « sinon ».' },
        ] },
      { titre: 'La note réussie disparaît', seance: 3, lutin: 'Tambour + Note1',
        but: 'Quand le coup est réussi, la note de cet instrument disparaît tout de suite (on ne peut pas la compter deux fois).',
        props: [
          { ok: true, patch: { toucheNote: 'ok' }, blocks: [E('quand ce lutin est cliqué'), C('si <<la note est dans la zone>> alors', [
            V('ajouter ((1)) à [[score]]'), E('envoyer [[réussi1]]')]), N('Dans le lutin Note1 :'), E('quand je reçois [[réussi1]]'), L('cacher'), M('mettre y à ((-200))')] },
          { patch: { toucheNote: 'noHide' }, blocks: [E('quand ce lutin est cliqué'), C('si <<la note est dans la zone>> alors', [
            V('ajouter ((1)) à [[score]]')])],
            pourquoi: 'La note continue de tomber après le coup réussi : on peut taper 2 ou 3 fois sur la même note. Il faut la faire disparaître.' },
          { patch: { toucheNote: 'wrongLane' }, blocks: [E('quand ce lutin est cliqué'), C('si <<la note est dans la zone>> alors', [
            V('ajouter ((1)) à [[score]]'), E('envoyer [[réussi2]]')]), N('Dans le lutin Note2 :'), E('quand je reçois [[réussi2]]'), L('cacher'), M('mettre y à ((-200))')],
            pourquoi: 'Ce n\'est pas la bonne note qui disparaît : le tambour envoie « réussi2 », c\'est donc la note JAUNE (Note2) qui se cache au lieu de la rouge.' },
        ] },
      chrono(),
    ],
  },

  arcade: {
    nom: 'Chasse aux bonnes notes', emoji: '🎮', couleur: '#d81b60', fondDefaut: 'classroom3',
    pitch: 'Déplace-toi pour attraper les bonnes notes et esquive les mauvaises notes et les remarques !',
    controles: 'Clavier : flèches ← et →',
    base: { fond: 'classroom3', depart: 'centre', deplacement: 'none', vitesseEleve: 8, bonne: 'none', vitesseBonne: -4, contactBonne: 'none', pointsBonne: 1,
      mauvaises: 'none', pointsMauvaise: -1, pointsRemarque: -2, plancher: 'none', visage: 'none', chrono: 'none', duree: 30 },
    steps: [
      choixFond(['classroom3', 'arcade_neon', 'lake3'], 'Les notes et l\'élève se dessinent par-dessus le décor.'),
      { titre: 'L\'élève se place en bas', seance: 1, lutin: 'Eleve',
        but: 'Au démarrage, l\'élève va en bas au milieu de la scène. Active « Repère x/y » : en bas, y est négatif.',
        props: [
          { ok: true, patch: { depart: 'bas' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((0)) y: ((-140))'), L('basculer sur le costume [[content]]')] },
          { patch: { depart: 'haut' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((0)) y: ((140))'), L('basculer sur le costume [[content]]')],
            pourquoi: 'L\'élève est en HAUT : y = 140 est positif. En bas, il faut y = -140.' },
          { patch: { depart: 'gauche' }, blocks: [E('quand 🏁 est cliqué'), M('aller à x: ((-140)) y: ((0))'), L('basculer sur le costume [[content]]')],
            pourquoi: 'L\'élève est à GAUCHE au milieu : on a mis -140 dans x au lieu de y. x = gauche/droite, y = haut/bas.' },
        ] },
      { titre: 'L\'élève se déplace aux flèches', seance: 1, lutin: 'Eleve',
        but: 'Flèche droite → l\'élève va à droite. Flèche gauche → il va à gauche. (Clique d\'abord sur le jeu.)',
        params: { vitesseEleve: [2, 25, 'pas par image'] },
        props: [
          { ok: true, patch: { deplacement: 'ok' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            C('si <<touche [[flèche droite]] pressée ?>> alors', [M('ajouter {vitesseEleve} à x')]),
            C('si <<touche [[flèche gauche]] pressée ?>> alors', [M('ajouter [[0 − vitesse]] à x')])])] },
          { patch: { deplacement: 'once' }, blocks: [E('quand 🏁 est cliqué'),
            C('si <<touche [[flèche droite]] pressée ?>> alors', [M('ajouter ((8)) à x')]),
            C('si <<touche [[flèche gauche]] pressée ?>> alors', [M('ajouter ((-8)) à x')])],
            pourquoi: 'L\'élève ne bouge pas : les touches sont testées une seule fois, au démarrage. Il faut « répéter indéfiniment » pour surveiller le clavier tout le temps.' },
          { patch: { deplacement: 'inverse' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            C('si <<touche [[flèche droite]] pressée ?>> alors', [M('ajouter ((-8)) à x')]),
            C('si <<touche [[flèche gauche]] pressée ?>> alors', [M('ajouter ((8)) à x')])])],
            pourquoi: 'Les commandes sont inversées ! Ajouter un nombre positif à x fait aller à DROITE.' },
        ] },
      { titre: 'La bonne note tombe', seance: 1, lutin: 'BonneNote',
        but: 'Une bonne note (20/20, 18/20…) tombe. Arrivée en bas (y < -170), elle repart d\'en haut à un endroit au hasard.',
        params: { vitesseBonne: [-15, -1, 'pas par image (négatif = descend)'] },
        props: [
          { ok: true, patch: { bonne: 'ok' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [M('ajouter {vitesseBonne} à y'),
            C('si <<[[ordonnée y]] < ((-170))>> alors', [M('aller à x: [[aléatoire ((-210)) à ((210))]] y: ((170))'), L('basculer sur le costume [[aléatoire ((1)) à ((3))]]')])])] },
          { patch: { bonne: 'noIf' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [M('ajouter ((-4)) à y')])],
            pourquoi: 'La note tombe une fois et reste coincée en bas : il manque le test « si ordonnée y < -170 alors » qui la renvoie en haut.' },
          { patch: { bonne: 'sameX' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [M('ajouter ((-4)) à y'),
            C('si <<[[ordonnée y]] < ((-170))>> alors', [M('aller à x: ((0)) y: ((170))')])])],
            pourquoi: 'La note tombe toujours au milieu : x: 0 ne change jamais. Il faut un nombre aléatoire pour la surprise.' },
        ] },
      { titre: 'Attraper une bonne note = +1', seance: 2, lutin: 'BonneNote',
        but: 'Quand la bonne note touche l\'élève : +1 point, « pop », et elle repart d\'en haut.',
        params: { pointsBonne: [1, 10, 'points par bonne note'] },
        props: [
          { ok: true, patch: { contactBonne: 'ok' }, blocks: [C('si <<touche [[Eleve]] ?>> alors', [V('ajouter {pointsBonne} à [[score]]'), S('jouer le son [[pop]]'), E('envoyer [[youpi]]'),
            M('aller à x: [[aléatoire ((-210)) à ((210))]] y: ((170))')])] },
          { patch: { contactBonne: 'noRespawn' }, blocks: [C('si <<touche [[Eleve]] ?>> alors', [V('ajouter ((1)) à [[score]]'), S('jouer le son [[pop]]')])],
            pourquoi: 'Le score s\'emballe : tant que la note touche l\'élève, on gagne 1 point à chaque image ! Il faut la renvoyer en haut tout de suite.' },
          { patch: { contactBonne: 'bord' }, blocks: [C('si <<touche [[bord]] ?>> alors', [V('ajouter ((1)) à [[score]]'),
            M('aller à x: [[aléatoire ((-210)) à ((210))]] y: ((170))')])],
            pourquoi: 'On gagne des points sans rien faire : c\'est le contact avec le BORD qui est testé, pas avec l\'élève.' },
        ] },
      { titre: 'Mauvaises notes et remarques', seance: 2, lutin: 'MauvaiseNote et Remarque',
        but: 'Une mauvaise note qui touche l\'élève : −1. Une remarque (plus rapide) : −2. Il faut les esquiver !',
        params: { pointsMauvaise: [-10, -1, 'points mauvaise note'], pointsRemarque: [-10, -1, 'points remarque'] },
        props: [
          { ok: true, patch: { mauvaises: 'ok' }, blocks: [C('si <<touche [[Eleve]] ?>> alors', [V('ajouter {pointsMauvaise} à [[score]]'), S('jouer le son [[oups]]'), E('envoyer [[aïe]]'),
            M('aller à x: [[aléatoire ((-210)) à ((210))]] y: ((170))')]), N('Remarque : même script, avec ajouter {pointsRemarque} et une vitesse de -6')] },
          { patch: { mauvaises: 'gain' }, blocks: [C('si <<touche [[Eleve]] ?>> alors', [V('ajouter ((1)) à [[score]]'), S('jouer le son [[pop]]'),
            M('aller à x: [[aléatoire ((-210)) à ((210))]] y: ((170))')])],
            pourquoi: 'Les mauvaises notes font gagner des points ! Il faut ajouter un nombre NÉGATIF.' },
          { patch: { mauvaises: 'stop' }, blocks: [C('si <<touche [[Eleve]] ?>> alors', [K('stop [[tout]]')])],
            pourquoi: 'Au premier contact, tout le jeu s\'arrête ! « stop tout » coupe tous les scripts. On voulait juste perdre des points.' },
        ] },
      { titre: 'Le score ne descend pas sous 0', seance: 3, lutin: 'Scène',
        but: 'Le score peut baisser, mais jamais en dessous de 0. (Laisse les mauvaises notes te toucher pour vérifier.)',
        props: [
          { ok: true, patch: { plancher: 'ok' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            C('si <<[[score]] < ((0))>> alors', [V('mettre [[score]] à ((0))')])])] },
          { patch: { plancher: 'inverse' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [
            C('si <<[[score]] > ((0))>> alors', [V('mettre [[score]] à ((0))')])])],
            pourquoi: 'Le score ne peut plus monter : dès qu\'il dépasse 0, il est remis à 0. Le signe « > » est à l\'envers : il fallait « < ».' },
          { patch: { plancher: 'toujours' }, blocks: [E('quand 🏁 est cliqué'), C('répéter indéfiniment', [V('mettre [[score]] à ((0))')])],
            pourquoi: 'Le score reste à 0 quoi qu\'il arrive : sans le « si », la remise à 0 se fait tout le temps.' },
        ] },
      { titre: 'L\'élève fait la grimace', seance: 3, lutin: 'Eleve',
        but: 'Touché par une mauvaise note ou une remarque, l\'élève prend un air déçu un court instant, puis redevient content.',
        props: [
          { ok: true, patch: { visage: 'ok' }, blocks: [E('quand je reçois [[aïe]]'), L('basculer sur le costume [[déçu]]'), K('attendre ((0.4)) seconde'), L('basculer sur le costume [[content]]')] },
          { patch: { visage: 'stay' }, blocks: [E('quand je reçois [[aïe]]'), L('basculer sur le costume [[déçu]]')],
            pourquoi: 'L\'élève reste triste pour toujours après le premier contact : il manque le retour au costume « content ».' },
          { patch: { visage: 'inverse' }, blocks: [E('quand je reçois [[youpi]]'), L('basculer sur le costume [[déçu]]'), K('attendre ((0.4)) seconde'), L('basculer sur le costume [[content]]')],
            pourquoi: 'L\'élève est déçu quand il attrape une BONNE note ! Le script répond au mauvais message (« youpi » au lieu de « aïe »).' },
        ] },
      chrono(),
    ],
  },
};

/* Aide au survol des blocs : ce que fait chaque bloc */
const AIDE = [
  [/^quand 🏁/, 'Événement : le script démarre quand on clique sur le drapeau vert.'],
  [/^quand ce lutin est cliqué/, 'Événement : le script démarre quand on clique sur ce lutin.'],
  [/^quand la touche/, 'Événement : le script démarre quand on appuie sur cette touche.'],
  [/^quand je reçois/, 'Événement : le script démarre quand ce message est envoyé par un autre lutin.'],
  [/^envoyer/, 'Envoie un message à tous les lutins (ceux qui ont « quand je reçois » réagissent).'],
  [/^répéter indéfiniment/, 'Boucle : recommence les blocs à l\'intérieur sans jamais s\'arrêter.'],
  [/^répéter jusqu/, 'Boucle : recommence jusqu\'à ce que la condition devienne vraie.'],
  [/^répéter \(\(/, 'Boucle : recommence un nombre de fois précis.'],
  [/^si .* alors/, 'Condition : les blocs à l\'intérieur ne s\'exécutent que si la condition est vraie.'],
  [/^sinon/, 'Sinon : ce qui se passe quand la condition est fausse.'],
  [/^attendre/, 'Pause : le lutin attend avant de passer au bloc suivant.'],
  [/^aller à x/, 'Mouvement : place le lutin à cette position (x = gauche/droite, y = haut/bas).'],
  [/^aller à \[\[pointeur/, 'Mouvement : place le lutin là où est la souris.'],
  [/^ajouter .* à x/, 'Mouvement : déplace le lutin horizontalement (positif = droite).'],
  [/^ajouter .* à y/, 'Mouvement : déplace le lutin verticalement (positif = haut, négatif = bas).'],
  [/^mettre y/, 'Mouvement : place le lutin à cette hauteur.'],
  [/^ajouter .* à \[\[(score|temps)/, 'Variable : augmente (ou diminue si négatif) la valeur.'],
  [/^mettre \[\[/, 'Variable : remplace la valeur par une nouvelle.'],
  [/^montrer/, 'Apparence : rend le lutin visible.'],
  [/^cacher/, 'Apparence : rend le lutin invisible.'],
  [/costume/, 'Apparence : change le dessin (costume) du lutin.'],
  [/arrière-plan/, 'Apparence : change le décor de la scène.'],
  [/^mettre la taille/, 'Apparence : change la taille du lutin (100 % = normal).'],
  [/^dire/, 'Apparence : affiche une bulle de dialogue.'],
  [/^jouer le son/, 'Son : joue un son.'],
  [/^stop/, 'Arrête des scripts (« tout » arrête le jeu entier).'],
];
