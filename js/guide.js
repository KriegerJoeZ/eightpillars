// Modèle guidé : consignes affichées dans une grille vide (objectif, une question par pilier,
// un exemple par action). Ce sont des aides de saisie, jamais des données : rien n'est
// enregistré tant que l'utilisateur n'écrit pas, et elles ne comptent pas dans le score.
// Les 8 thèmes couvrent un objectif annuel : savoir-faire, entourage, santé, temps,
// moral, moyens, visibilité, routine.
import { getLang } from './i18n.js';

const G = {
  en: {
    goal: 'Your big goal for the year',
    q: [
      'What skill must you build?',
      'Who can help you or open doors?',
      'Which health habit carries you?',
      'What wastes your time?',
      'How will you keep your spirits up?',
      'What money or means do you need?',
      'What should people see of your work?',
      'Which daily routine anchors it all?',
    ],
    ex: [
      ['Read 20 pages', '1 hour of practice', 'One online lesson', 'Redo a failed exercise', 'Learn 5 new words', 'Watch one tutorial', 'Ask for feedback', 'Write a summary sheet'],
      ['Email a mentor', 'Thank someone', 'Coffee with a colleague', 'Go to one event', 'Ask an expert a question', 'Help someone out', 'Follow up a contact', 'Share a useful article'],
      ['In bed by 11 pm', '30-minute walk', '2 litres of water', 'Vegetables at lunch', '10 minutes of stretching', 'No screen in bed', 'Workout', 'No sugar in the evening'],
      ['Phone in another room', 'Social media 20 min max', 'Notifications off', 'One task at a time', 'Say no to one meeting', 'No series on weeknights', 'Block a distracting site', 'Tidy my desk'],
      ['Note 3 wins', 'Call someone close', '10 minutes of meditation', 'Get some fresh air', 'A hobby without screens', 'Evening journal', 'Music on the way', 'Celebrate progress'],
      ['Track my spending', 'Save 10 €', 'Compare one price', 'Review my budget', 'Sell something unused', 'Cook my own lunch', 'Look for a grant', 'List the tools I need'],
      ['Post one progress update', 'Update my CV', 'Show a draft', 'Write a short report', 'Speak up in a meeting', 'Update my portfolio', 'Ask for an opinion', 'Share a result'],
      ['Reread my goal', 'Plan the next day', 'Wake up at a set time', 'Evening review', 'Pick 3 priorities', 'Prepare my things', 'Sunday weekly review', 'Tick my day'],
    ],
  },
  fr: {
    goal: 'Ton grand objectif de l’année',
    q: [
      'Quelle compétence dois-tu acquérir ?',
      'Qui peut t’aider ou t’ouvrir des portes ?',
      'Quelle habitude de santé te porte ?',
      'Qu’est-ce qui te fait perdre du temps ?',
      'Comment vas-tu garder le moral ?',
      'De quel argent ou de quels moyens as-tu besoin ?',
      'Qu’est-ce qui doit se voir de ton travail ?',
      'Quelle routine quotidienne ancre tout ça ?',
    ],
    ex: [
      ['Lire 20 pages', '1 h de pratique', 'Une leçon en ligne', 'Refaire un exercice raté', 'Apprendre 5 mots', 'Regarder un tutoriel', 'Demander un retour', 'Une fiche de synthèse'],
      ['Écrire à un mentor', 'Remercier quelqu’un', 'Café avec un collègue', 'Aller à un événement', 'Questionner un expert', 'Rendre un service', 'Relancer un contact', 'Partager un article utile'],
      ['Coucher avant 23 h', '30 min de marche', '2 litres d’eau', 'Des légumes à midi', '10 min d’étirements', 'Pas d’écran au lit', 'Séance de sport', 'Pas de sucre le soir'],
      ['Téléphone dans une autre pièce', 'Réseaux 20 min max', 'Notifications coupées', 'Une tâche à la fois', 'Dire non à une réunion', 'Pas de série en semaine', 'Bloquer un site', 'Ranger mon bureau'],
      ['Noter 3 réussites', 'Appeler un proche', '10 min de méditation', 'Prendre l’air', 'Un loisir sans écran', 'Journal du soir', 'Musique en chemin', 'Fêter un progrès'],
      ['Noter mes dépenses', 'Épargner 10 €', 'Comparer un prix', 'Revoir mon budget', 'Vendre un objet inutile', 'Préparer mon repas', 'Chercher une aide', 'Lister le matériel'],
      ['Publier un progrès', 'Mettre à jour mon CV', 'Montrer un brouillon', 'Écrire un bilan', 'Prendre la parole', 'Ranger mon portfolio', 'Demander un avis', 'Partager un résultat'],
      ['Relire mon objectif', 'Préparer le lendemain', 'Lever à heure fixe', 'Bilan du soir', 'Choisir 3 priorités', 'Préparer mes affaires', 'Revue du dimanche', 'Cocher ma journée'],
    ],
  },
  es: {
    goal: 'Tu gran objetivo del año',
    q: [
      '¿Qué habilidad debes adquirir?',
      '¿Quién puede ayudarte o abrirte puertas?',
      '¿Qué hábito de salud te sostiene?',
      '¿Qué te hace perder el tiempo?',
      '¿Cómo vas a mantener el ánimo?',
      '¿Qué dinero o medios necesitas?',
      '¿Qué debe verse de tu trabajo?',
      '¿Qué rutina diaria lo sostiene todo?',
    ],
    ex: [
      ['Leer 20 páginas', '1 h de práctica', 'Una lección en línea', 'Repetir un ejercicio fallido', 'Aprender 5 palabras', 'Ver un tutorial', 'Pedir una opinión', 'Una ficha de resumen'],
      ['Escribir a un mentor', 'Dar las gracias', 'Café con un colega', 'Ir a un evento', 'Preguntar a un experto', 'Hacer un favor', 'Retomar un contacto', 'Compartir un artículo'],
      ['Acostarme antes de las 23 h', '30 min de paseo', '2 litros de agua', 'Verdura al mediodía', '10 min de estiramientos', 'Sin pantalla en la cama', 'Sesión de deporte', 'Sin azúcar por la noche'],
      ['Móvil en otra habitación', 'Redes 20 min máx.', 'Notificaciones apagadas', 'Una tarea a la vez', 'Decir no a una reunión', 'Sin series entre semana', 'Bloquear una web', 'Ordenar mi escritorio'],
      ['Anotar 3 logros', 'Llamar a alguien querido', '10 min de meditación', 'Salir a tomar el aire', 'Un hobby sin pantallas', 'Diario de la noche', 'Música por el camino', 'Celebrar un avance'],
      ['Anotar mis gastos', 'Ahorrar 10 €', 'Comparar un precio', 'Revisar mi presupuesto', 'Vender algo que no uso', 'Preparar mi comida', 'Buscar una ayuda', 'Listar el material'],
      ['Publicar un avance', 'Actualizar mi CV', 'Enseñar un borrador', 'Escribir un balance', 'Hablar en una reunión', 'Ordenar mi portafolio', 'Pedir una opinión', 'Compartir un resultado'],
      ['Releer mi objetivo', 'Preparar el día siguiente', 'Levantarme a hora fija', 'Balance de la noche', 'Elegir 3 prioridades', 'Preparar mis cosas', 'Revisión del domingo', 'Marcar mi día'],
    ],
  },
};

const L = () => G[getLang()] || G.en;
export const guideGoal = () => L().goal;
export const guideQ = (p) => L().q[p];
// Exemple d'une case d'action vide. Pilier sans nom : exemple de sa place. Pilier nommé :
// exemple du thème reconnu dans son nom, sinon un exemple neutre (jamais « Lire 20 pages »
// sous « Endurance »).
const NX = {
  en: ['10 minutes on it', 'One small step', 'Note one win', 'Ask for advice', 'Prepare tomorrow', 'Reread my goal', 'One practice session', 'Evening check-in'],
  fr: ['10 minutes dessus', 'Une petite étape', 'Noter un progrès', 'Demander un conseil', 'Préparer demain', 'Relire mon objectif', 'Une séance de pratique', 'Faire le point le soir'],
  es: ['10 minutos en ello', 'Un pequeño paso', 'Anotar un avance', 'Pedir un consejo', 'Preparar mañana', 'Releer mi objetivo', 'Una sesión de práctica', 'Balance de la tarde'],
};
export function guideEx(p, a, name = '') {
  if (!name.trim()) return L().ex[p][a];
  const th = themeOf(name, -1);
  return th < 0 ? (NX[getLang()] || NX.en)[a] : L().ex[th][a];
}

// --- Consignes qui défilent dans la zone d'écriture (création guidée et Grille) ---
// Des idées de piliers, et pour chaque thème des actions courtes au format « Quand…, je… ».
const Q = {
  en: {
    names: ['Skills', 'Network', 'Health & energy', 'Time & focus', 'Morale', 'Money & means', 'Visibility', 'Routine'],
    acts: [
      ['When I sit at my desk, I do 20 minutes of practice.', 'When I get home, I reread today’s notes.', 'When I get stuck, I ask one question.', 'When I take the bus, I review 5 flashcards.'],
      ['When I open my email, I write to one contact.', 'When it’s Friday, I thank someone.', 'When a meeting ends, I note one person to follow up.', 'When I find a useful article, I share it.'],
      ['When it’s 10:30 pm, I put my phone away.', 'When I get up, I drink a glass of water.', 'When I have lunch, I add vegetables.', 'When I get home, I walk for 20 minutes.'],
      ['When I start working, I turn notifications off.', 'When I reach my desk, I pick 3 priorities.', 'When I want to scroll, I put the phone down.', 'When a task takes under 2 minutes, I do it now.'],
      ['When I go to bed, I note 3 wins.', 'When I wake up, I meditate for 5 minutes.', 'When I feel tense, I step outside.', 'When it’s Sunday, I call someone close.'],
      ['When I pay, I note the expense.', 'When my pay arrives, I set 10% aside.', 'When I want to buy, I wait 24 hours.', 'When it’s Sunday, I prepare my lunches.'],
      ['When I finish a step, I post an update.', 'When it’s Friday, I write a short report.', 'When I have an idea in a meeting, I say it.', 'When I finish a project, I update my CV.'],
      ['When I get up, I reread my goal.', 'When I finish dinner, I prepare tomorrow.', 'When it’s 9 pm, I tick my day.', 'When it’s Sunday evening, I do my weekly review.'],
    ],
  },
  fr: {
    names: ['Compétences', 'Réseau', 'Santé et énergie', 'Temps et concentration', 'Moral', 'Budget et moyens', 'Visibilité', 'Routine'],
    acts: [
      ['Quand je m’assois au bureau, je pratique 20 minutes.', 'Quand je rentre, je relis mes notes du jour.', 'Quand je bloque, je pose une question.', 'Quand je prends le bus, je révise 5 fiches.'],
      ['Quand j’ouvre mes mails, j’écris à un contact.', 'Quand c’est vendredi, je remercie quelqu’un.', 'Quand une réunion se termine, je note qui relancer.', 'Quand je trouve un article utile, je le partage.'],
      ['Quand il est 22 h 30, je pose mon téléphone.', 'Quand je me lève, je bois un verre d’eau.', 'Quand je déjeune, j’ajoute des légumes.', 'Quand je rentre, je marche 20 minutes.'],
      ['Quand je commence à travailler, je coupe les notifications.', 'Quand j’arrive au bureau, je choisis 3 priorités.', 'Quand j’ai envie de scroller, je pose le téléphone.', 'Quand une tâche prend moins de 2 minutes, je la fais.'],
      ['Quand je me couche, je note 3 réussites.', 'Quand je me réveille, je médite 5 minutes.', 'Quand je me sens tendu, je sors prendre l’air.', 'Quand c’est dimanche, j’appelle un proche.'],
      ['Quand je paie, je note la dépense.', 'Quand ma paie arrive, je mets 10 % de côté.', 'Quand j’ai envie d’acheter, j’attends 24 heures.', 'Quand c’est dimanche, je prépare mes repas.'],
      ['Quand je finis une étape, je publie un progrès.', 'Quand c’est vendredi, j’écris un court bilan.', 'Quand j’ai une idée en réunion, je la dis.', 'Quand je termine un projet, je mets à jour mon CV.'],
      ['Quand je me lève, je relis mon objectif.', 'Quand je finis de dîner, je prépare le lendemain.', 'Quand il est 21 h, je coche ma journée.', 'Quand c’est dimanche soir, je fais ma revue de la semaine.'],
    ],
  },
  es: {
    names: ['Habilidades', 'Contactos', 'Salud y energía', 'Tiempo y concentración', 'Ánimo', 'Dinero y medios', 'Visibilidad', 'Rutina'],
    acts: [
      ['Cuando me siento al escritorio, practico 20 minutos.', 'Cuando vuelvo a casa, repaso los apuntes del día.', 'Cuando me atasco, hago una pregunta.', 'Cuando cojo el autobús, repaso 5 fichas.'],
      ['Cuando abro el correo, escribo a un contacto.', 'Cuando es viernes, doy las gracias a alguien.', 'Cuando acaba una reunión, anoto a quién llamar.', 'Cuando encuentro un artículo útil, lo comparto.'],
      ['Cuando son las 22:30, dejo el móvil.', 'Cuando me levanto, bebo un vaso de agua.', 'Cuando como, añado verdura.', 'Cuando vuelvo a casa, camino 20 minutos.'],
      ['Cuando empiezo a trabajar, apago las notificaciones.', 'Cuando llego al escritorio, elijo 3 prioridades.', 'Cuando me apetece mirar el móvil, lo dejo.', 'Cuando una tarea lleva menos de 2 minutos, la hago ya.'],
      ['Cuando me acuesto, anoto 3 logros.', 'Cuando me despierto, medito 5 minutos.', 'Cuando me siento tenso, salgo a tomar el aire.', 'Cuando es domingo, llamo a alguien querido.'],
      ['Cuando pago, anoto el gasto.', 'Cuando cobro, aparto el 10 %.', 'Cuando quiero comprar algo, espero 24 horas.', 'Cuando es domingo, preparo mis comidas.'],
      ['Cuando termino una etapa, publico un avance.', 'Cuando es viernes, escribo un breve balance.', 'Cuando tengo una idea en una reunión, la digo.', 'Cuando acabo un proyecto, actualizo mi CV.'],
      ['Cuando me levanto, releo mi objetivo.', 'Cuando termino de cenar, preparo el día siguiente.', 'Cuando son las 21 h, marco mi día.', 'Cuando es domingo por la noche, reviso la semana.'],
    ],
  },
};

// Thème d'un pilier d'après les mots de son nom (débuts de mots, sans accents ; « $ » : mot exact),
// sinon d'après sa place.
const KEYS = [
  ['compet', 'skill', 'savoir', 'etud', 'study', 'studi', 'cours$', 'class', 'apprend', 'learn', 'aprend', 'habilid', 'formation', 'langu', 'idioma', 'examen', 'exam', 'revis', 'repas', 'travail', 'technique', 'tecnic'],
  ['reseau', 'network', 'contact', 'relation', 'entourage', 'mentor', 'ami', 'friend', 'famil', 'social', 'equipe', 'team', 'equipo'],
  ['sante', 'health', 'salud', 'sport', 'deporte', 'energ', 'sommeil', 'sleep', 'sueno', 'dormir', 'forme', 'fitness', 'corps', 'body', 'cuerpo', 'nutri', 'aliment', 'food', 'endurance', 'course', 'courir', 'run', 'marathon', 'correr', 'velo', 'bike', 'muscu', 'gym'],
  ['temps', 'time', 'tiempo', 'focus', 'concentr', 'organis', 'organiz', 'productiv', 'priorit', 'agenda'],
  ['moral', 'mental', 'mind', 'animo', 'bien', 'well', 'stress', 'estres', 'emotion', 'emocion', 'confian', 'confid', 'calme', 'calm', 'calma', 'serenit', 'joie', 'joy'],
  ['argent', 'money', 'dinero', 'budget', 'presupuest', 'financ', 'moyen', 'means', 'medio', 'epargn', 'saving', 'ahorr', 'materiel'],
  ['visib', 'image', 'imagen', 'reput', 'public', 'communic', 'comunic', 'portfolio', 'cv', 'marque', 'brand', 'marca', 'presence', 'presenc'],
  ['routine', 'rutina', 'habit', 'habitud', 'discipl', 'quotid', 'daily', 'diari', 'matin', 'morning', 'manana', 'soir', 'evening', 'noche'],
];
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function themeOf(name, p) {
  const words = fold(name || '').split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < KEYS.length; i++) if (words.some((w) => KEYS[i].some((k) => (k.endsWith('$') ? w === k.slice(0, -1) : w.startsWith(k))))) return i;
  return p;
}
const QL = () => Q[getLang()] || Q.en;
export const guidePillarNames = () => QL().names;
export const guideActs = (p, name) => QL().acts[themeOf(name, p)];
