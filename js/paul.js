// La grille de démonstration : Paul, étudiant en troisième année d'économie,
// veut finir major de sa promo. Contenu en EN / FR / ES et historique simulé.
import { normGrid, plannedFor } from './model.js';
import { todayStr, shiftDay, prng } from './util.js';
import { mondayOf } from './cards.js';

const EV = [0, 1, 2, 3, 4, 5, 6];
const WK = [1, 2, 3, 4, 5];

// Jours prévus de chaque action, communs aux trois langues.
const DAYS = [
  [WK, WK, EV, [0], [6], [6], [2, 4], [5]],
  [WK, [6], [1, 3, 5], [2, 4], [3], [1, 4], [0], [0, 6]],
  [EV, [2, 4, 6], EV, EV, EV, EV, [1, 3, 5], WK],
  [EV, EV, [1, 4], EV, EV, [0, 3, 6], [], EV],
  [WK, WK, WK, WK, WK, [2, 4], [3], [5]],
  [EV, EV, WK, [3], [5, 6], [2, 4], [0], [6]],
  [[3, 6], [1, 3, 5], [0], [4], [2, 5], [0], [5], EV],
  [[0, 1, 2, 3, 4], EV, EV, [0], [6], [1, 4], WK, [0, 3]],
];

const TEXT = {
  fr: {
    goal: 'Finir major de ma promo de L3 d’économie',
    pillars: [
      ['Méthode de travail', ['Relire le cours du jour le soir même', '4 sessions Pomodoro de 25 min', 'Téléphone dans une autre pièce pendant le travail', 'Planifier la semaine le dimanche soir', 'Une fiche de synthèse par matière', 'Une annale en conditions réelles', 'Noter mes erreurs dans un carnet', 'Bilan de la semaine le vendredi']],
      ['Maths et statistiques', ['10 exercices par jour', 'Refaire les exercices ratés', 'Apprendre 3 formules', 'Une question au chargé de TD', 'Coder un exercice de stats en R', 'Expliquer une démonstration à voix haute', 'Mettre à jour la fiche de formules', '30 min d’exercices le week-end']],
      ['Santé et énergie', ['Coucher avant 23 h', 'Course de 30 min', '2 litres d’eau', 'Petit-déjeuner complet', 'Pas de café après 16 h', 'Pas d’écran après 22 h 30', '10 min d’étirements', 'Marcher jusqu’à la fac']],
      ['Mental', ['Méditer 10 min le matin', 'Écrire 3 lignes au journal', 'Visualiser le jour des résultats', 'Noter 3 choses réussies', 'Réseaux sociaux : 20 min maximum', 'Lire 20 pages hors programme', 'Respirer 2 min avant chaque partiel', 'Relire mon objectif au réveil']],
      ['Cours et assiduité', ['Arriver 5 min en avance', 'M’asseoir au premier rang', 'Poser une question en cours', 'Prendre mes notes à la main', 'Lire le plan du cours avant d’entrer', 'Participer au moins une fois en TD', 'Rendre les devoirs un jour en avance', 'Passer à la permanence d’un prof']],
      ['Anglais', ['20 min de podcast en anglais', '10 mots de vocabulaire', 'Un article de presse en anglais', 'Conversation avec mon tandem', 'Un épisode de série en VO', 'Écrire un paragraphe en anglais', 'Un test blanc d’anglais', 'Réviser les mots de la semaine']],
      ['Entraide', ['Groupe de révision', 'Expliquer une notion à un camarade', 'Appeler mes parents', 'Tutorat d’un étudiant de L1', 'Déjeuner avec la promo', 'Partager mes fiches avec le groupe', 'Remercier quelqu’un qui m’a aidé', 'Répondre aux messages du groupe']],
      ['Organisation', ['Préparer mon sac la veille', 'Ranger mon bureau le soir', 'Écrire les 3 priorités du jour', 'Budget de la semaine', 'Courses et repas préparés', 'Vider ma boîte mail', 'Lever à 7 h', 'Mettre mon agenda à jour']],
    ],
    notes: [
      'Partiel blanc de stats : 15/20. Revoir les intervalles de confiance.',
      'Couché trop tard, journée molle. Demain, écran coupé à 22 h 30.',
      'Le groupe de révision marche bien, on garde le mercredi.',
      'Bonne course ce matin, j’ai tenu les 4 Pomodoro.',
      'Question posée en amphi, le prof m’a cité en exemple.',
    ],
  },
  en: {
    goal: 'Graduate top of my economics class',
    pillars: [
      ['Study method', ['Review the day’s lectures that evening', 'Four 25-minute focus sessions', 'Phone in another room while studying', 'Plan the week on Sunday evening', 'One summary sheet per subject', 'One past paper, timed', 'Log my mistakes in a notebook', 'Weekly review on Friday']],
      ['Maths & statistics', ['10 exercises a day', 'Redo the exercises I got wrong', 'Learn 3 formulas', 'Ask the tutor one question', 'Code one stats exercise in R', 'Explain a proof out loud', 'Update my formula sheet', '30 min of exercises at the weekend']],
      ['Health & energy', ['In bed before 11 pm', '30-minute run', 'Drink 2 litres of water', 'A proper breakfast', 'No coffee after 4 pm', 'No screens after 10:30 pm', '10 minutes of stretching', 'Walk to campus']],
      ['Mindset', ['Meditate 10 min in the morning', 'Write 3 lines in the journal', 'Picture results day', 'Note 3 things that went well', 'Social media: 20 min max', 'Read 20 pages off the syllabus', '2 minutes of breathing before each test', 'Reread my goal when I wake up']],
      ['Classes & attendance', ['Arrive 5 minutes early', 'Sit in the front row', 'Ask one question in class', 'Take notes by hand', 'Read the lecture outline beforehand', 'Speak up at least once in tutorials', 'Hand in work a day early', 'Visit a professor’s office hours']],
      ['Spanish', ['20-minute Spanish podcast', '10 vocabulary flashcards', 'One news article in Spanish', 'Talk with my language partner', 'One episode of a series in Spanish', 'Write a paragraph in Spanish', 'A practice Spanish test', 'Review the week’s flashcards']],
      ['Support & network', ['Study group', 'Explain a concept to a classmate', 'Call my parents', 'Tutor a first-year student', 'Lunch with classmates', 'Share my notes with the group', 'Thank someone who helped me', 'Reply to the group chat']],
      ['Organisation', ['Pack my bag the night before', 'Tidy my desk in the evening', 'Write the day’s 3 priorities', 'Weekly budget', 'Groceries and meal prep', 'Clear my inbox', 'Up at 7 am', 'Update my calendar']],
    ],
    notes: [
      'Mock stats exam: 15/20. Go back over confidence intervals.',
      'Went to bed too late, sluggish day. Screens off at 10:30 tomorrow.',
      'The study group works well, we’re keeping Wednesdays.',
      'Good run this morning, and I held all four focus sessions.',
      'Asked a question in the lecture hall; the professor used it as an example.',
    ],
  },
  es: {
    goal: 'Terminar el primero de mi promoción de Economía',
    pillars: [
      ['Método de estudio', ['Repasar los apuntes del día esa tarde', '4 sesiones Pomodoro de 25 min', 'Móvil en otra habitación al estudiar', 'Planificar la semana el domingo por la noche', 'Una ficha resumen por asignatura', 'Un examen de otros años cronometrado', 'Apuntar mis errores en un cuaderno', 'Balance de la semana el viernes']],
      ['Matemáticas y estadística', ['10 ejercicios al día', 'Rehacer los ejercicios fallados', 'Aprender 3 fórmulas', 'Una pregunta al profesor de prácticas', 'Programar un ejercicio de estadística en R', 'Explicar una demostración en voz alta', 'Actualizar la ficha de fórmulas', '30 min de ejercicios el fin de semana']],
      ['Salud y energía', ['Acostarme antes de las 23 h', 'Correr 30 minutos', 'Beber 2 litros de agua', 'Desayuno completo', 'Nada de café después de las 16 h', 'Sin pantallas después de las 22:30', '10 min de estiramientos', 'Ir andando a la facultad']],
      ['Mentalidad', ['Meditar 10 min por la mañana', 'Escribir 3 líneas en el diario', 'Visualizar el día de las notas', 'Anotar 3 cosas que salieron bien', 'Redes sociales: 20 min como máximo', 'Leer 20 páginas fuera del temario', 'Respirar 2 min antes de cada examen', 'Releer mi objetivo al despertar']],
      ['Clases y asistencia', ['Llegar 5 minutos antes', 'Sentarme en primera fila', 'Hacer una pregunta en clase', 'Tomar apuntes a mano', 'Leer el guion de la clase antes', 'Participar al menos una vez en prácticas', 'Entregar los trabajos un día antes', 'Ir a la tutoría de un profesor']],
      ['Inglés', ['Podcast de 20 min en inglés', '10 palabras de vocabulario', 'Un artículo de prensa en inglés', 'Conversación con mi tándem', 'Un capítulo de serie en VO', 'Escribir un párrafo en inglés', 'Un examen de práctica de inglés', 'Repasar las palabras de la semana']],
      ['Apoyo y compañeros', ['Grupo de estudio', 'Explicar un concepto a un compañero', 'Llamar a mis padres', 'Tutoría a un estudiante de primero', 'Comer con los compañeros', 'Compartir mis fichas con el grupo', 'Dar las gracias a quien me ayudó', 'Responder al chat del grupo']],
      ['Organización', ['Preparar la mochila la noche anterior', 'Ordenar el escritorio por la noche', 'Escribir las 3 prioridades del día', 'Presupuesto de la semana', 'Compra y comidas preparadas', 'Vaciar la bandeja de entrada', 'Levantarme a las 7 h', 'Poner la agenda al día']],
    ],
    notes: [
      'Simulacro de estadística: 15/20. Repasar los intervalos de confianza.',
      'Me acosté tarde, día flojo. Mañana, pantallas fuera a las 22:30.',
      'El grupo de estudio funciona bien, mantenemos los miércoles.',
      'Buena carrera esta mañana y cumplí las 4 sesiones Pomodoro.',
      'Hice una pregunta en clase y el profesor la puso de ejemplo.',
    ],
  },
};

export function paulGrid(lang) {
  const tx = TEXT[lang] || TEXT.en;
  return normGrid({
    goal: tx.goal,
    pillars: tx.pillars.map(([name, acts], i) => ({ name, actions: acts.map((t, j) => ({ t, d: DAYS[i][j] })) })),
  });
}

// Grille + 35 jours d'historique, de plus en plus réguliers, avec quelques jours difficiles.
export function buildPaul(lang) {
  const tx = TEXT[lang] || TEXT.en;
  const grid = paulGrid(lang);
  const rnd = prng(20261203);
  const days = {};
  const N = 35;
  const today = todayStr();
  for (let i = N; i >= 1; i--) {
    const date = shiftDay(today, -i);
    const planned = plannedFor(grid, date);
    const progress = (N - i) / N;
    let p = 0.48 + 0.4 * progress + (rnd() - 0.5) * 0.12;
    if (i === 27 || i === 16 || i === 9) p = 0.3; // trois jours difficiles
    const done = planned.filter(() => rnd() < p);
    const note = rnd() < 0.3 ? tx.notes[Math.floor(rnd() * tx.notes.length)] : '';
    days[date] = { planned, done, note };
  }
  // Aujourd'hui : la matinée est faite.
  const planned = plannedFor(grid, today);
  days[today] = { planned, done: planned.filter((_, k) => k % 3 !== 2), note: '' };
  return { grid, days, cards: paulCards(today), clicks: [] };
}

// Les cartes de Paul : trois tableaux déjà gagnés et huit images en cours.
// Les morceaux marqués ont été gagnés les semaines précédentes.
const PAUL_IMG = ['hokusai-redfuji', 'gabriel-windmill', 'vermeer-street', 'hiroshige-kanbara', 'avercamp-skaters', 'ruisdael-windmill', 'renoir-seashore', 'degas-dance'];
const PAUL_WON = ['11011101', '10100100', '11101110', '01000100', '10110100', '00101010', '10000000', '11010110'];
const PAUL_OWNED = [
  { id: 'eakins-net', p: 6, w: 4, perfect: false },
  { id: 'cezanne-cards', p: 0, w: 3, perfect: true },
  { id: 'bonheur-horsefair', p: 2, w: 1, perfect: false },
];
export function paulCards(today = todayStr()) {
  const cur = mondayOf(today);
  const wk = (n) => shiftDay(cur, -7 * n);
  return {
    v: 1,
    from: shiftDay(today, -35),
    settled: cur,
    pillars: PAUL_IMG.map((img, p) => ({
      img,
      won: [...PAUL_WON[p]].map((c, a) => (c === '1' ? wk(1 + ((a + p) % 3)) : null)),
      missed: p % 2 === 1,
      bonus: p === 0 ? 1 : 0,
      neg: 0,
      started: wk(4),
    })),
    owned: PAUL_OWNED.map((o) => ({ id: o.id, p: o.p, at: shiftDay(wk(o.w), 6), perfect: o.perfect })),
    log: PAUL_OWNED.map((o) => ({ k: 'card', id: o.id, p: o.p, at: shiftDay(wk(o.w), 6) })),
  };
}

// Les 6 actions que l'on coche pendant la présentation.
export const TOUR_DAY = ['p0a0', 'p1a0', 'p2a0', 'p2a1', 'p3a0', 'p4a2'];
