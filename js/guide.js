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
export const guideEx = (p, a) => L().ex[p][a];
