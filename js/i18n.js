// Traductions EN / FR / ES, détection automatique et formats de date.
import { parseYmd } from './util.js';

export const LANGS = ['en', 'fr', 'es'];
export const LANG_NAMES = { en: 'English', fr: 'Français', es: 'Español' };

const pl = (n, one, many) => (Math.abs(n) === 1 ? one : many);

const D = {
  en: {
    'tab.today': 'Today',
    'tab.grid': 'Grid',
    'tab.progress': 'Progress',
    'menu': 'Settings and help',

    'today.prev': 'Previous day',
    'today.next': 'Next day',
    'today.back': 'Back to today',
    'today.score': 'Day score',
    'today.counts': (k, m, n) => `${k} done · ${m} missed · ${n} planned`,
    'today.counted': 'Counted in your curve',
    'today.notCounted': 'Not counted yet. Tick an action, write in the journal or validate the day.',
    'today.validate': 'Validate the day',
    'today.forget': 'Remove from the curve',
    'today.forgetQ': 'Remove this day from the curve?',
    'today.forgetYes': 'Remove',
    'today.journal': 'Journal',
    'today.journalPh': 'What I did, what I learned, what I’ll do tomorrow',
    'today.none': 'Nothing planned on this day.',
    'today.removed': '(action removed from the grid)',
    'today.emptyTitle': 'Your grid is still empty',
    'today.emptyText': 'Write your goal, your 8 pillars and their actions. Then come back here every evening to tick what you did.',
    'today.emptyBtn': 'Fill my grid',
    'today.goal': 'Goal',
    'today.noGoal': 'No goal yet',
    'today.actions': 'Planned actions',
    'today.saved': 'Saved',

    'grid.hintBlocks': 'Tap a block to open it.',
    'grid.hintCells': 'Tap a cell to write in it.',
    'grid.all': 'All blocks',
    'grid.prevBlock': 'Previous block',
    'grid.nextBlock': 'Next block',
    'grid.goal': 'Your goal',
    'grid.pillar': (n) => `Pillar ${n}`,
    'grid.add': 'Add',
    'grid.addTo': (p) => `Add an action to ${p}`,
    'grid.center': 'Goal and pillars',
    'grid.filled': (n) => `${n}/8`,

    'freq.every': 'every day',
    'freq.weekdays': 'Mon–Fri',
    'freq.none': 'not tracked',

    'ed.goalTitle': 'Your goal',
    'ed.goalSub': 'The big aim, written in the centre of the grid.',
    'ed.pillarTitle': (n) => `Pillar ${n}`,
    'ed.pillarSub': 'One of the 8 areas that lead to your goal.',
    'ed.actionTitle': (p, n) => `${p} · action ${n}`,
    'ed.actionSub': 'A concrete action: each evening, you must be able to say whether you did it.',
    'ed.days': 'The days you’ll do it',
    'ed.every': 'Every day',
    'ed.weekdays': 'Weekdays',
    'ed.none': 'Don’t track',
    'ed.cancel': 'Cancel',
    'ed.save': 'Save',

    'pr.total': 'Total score',
    'pr.today': 'Today',
    'pr.rate': 'Completion',
    'pr.rateSub': 'of planned actions done',
    'pr.streak': 'Days in a row',
    'pr.best': (n) => `Best: ${n} ${pl(n, 'day', 'days')}`,
    'pr.record': 'Record',
    'pr.curve': 'Cumulative score',
    'pr.period': 'Period',
    'pr.r7': '7 d',
    'pr.r30': '30 d',
    'pr.r90': '90 d',
    'pr.rAll': 'All',
    'pr.pillars': 'The 8 pillars',
    'pr.pts': (n) => `${n} pts`,
    'pr.days': (n) => `${n} ${pl(n, 'day', 'days')} counted`,
    'pr.emptyTitle': 'No curve yet',
    'pr.emptyText': 'Your curve appears after your first counted day. Go to Today, tick what you did, and come back.',
    'pr.emptyBtn': 'Tick my day',
    'pr.chart': 'Cumulative score curve',

    'st.title': 'Settings and help',
    'st.language': 'Language',
    'st.theme': 'Theme',
    'st.dark': 'Dark',
    'st.light': 'Light',
    'st.data': 'Your data',
    'st.privacy': 'Everything stays on this device. No account, no ads, no tracking. Export a backup from time to time.',
    'st.export': 'Export a backup',
    'st.import': 'Import a backup',
    'st.reset': 'Erase everything',
    'st.resetQ': 'Erase your grid and your whole history on this device? This cannot be undone.',
    'st.resetYes': 'Erase',
    'st.help': 'How it works',
    'st.h1': '1 goal in the centre, 8 pillars around it, 8 actions per pillar: 64 actions in all.',
    'st.h2': 'Each action has its days. On a planned day: done, +1; missed, −1. Other days, and untracked actions, don’t count.',
    'st.h3': 'A day enters your curve as soon as you tick an action, write in the journal or validate it. Use the arrows to go back and fix a past day.',
    'st.tour': 'Replay the introduction',
    'st.legal': 'Inspired by the Harada method (Open Window 64). Not affiliated with the Harada Education Institute.',
    'st.close': 'Close',
    'st.version': (v) => `Version ${v} · free and open`,

    'im.title': 'Import this backup?',
    'im.summary': (g, a, d) => `${g ? '“' + g + '” · ' : ''}${a} ${pl(a, 'action', 'actions')} · ${d} ${pl(d, 'day', 'days')} of history`,
    'im.warn': 'It will replace the grid and history on this device.',
    'im.ok': 'Import',
    'im.done': 'Backup imported',
    'im.error': 'This file can’t be read.',
    'ex.done': 'Backup downloaded',
    'reset.done': 'Everything was erased',

    'demo.banner': 'You’re exploring Paul’s grid. Nothing is saved.',
    'demo.start': 'Start my grid',

    'tour.skip': 'Skip',
    'tour.next': 'Next',
    'tour.back': 'Back',
    'tour.s0t': 'Meet Paul',
    'tour.s0': 'Paul is a third-year economics student. He has one ambition: graduate top of his class. Let’s see how he turns it into a daily routine.',
    'tour.s1t': 'One goal, in the centre',
    'tour.s1': 'Everything starts from a single goal, written in the middle of a 9 × 9 grid.',
    'tour.s2t': 'Eight pillars',
    'tour.s2': 'Around it, the 8 areas he must master to get there.',
    'tour.s3t': 'Sixty-four actions',
    'tour.s3': 'Each pillar gets 8 concrete actions, with the days he’ll do them. Here is his “Health & energy” pillar.',
    'tour.s4t': 'Each evening, he ticks',
    'tour.s4': 'Planned and done: +1. Planned and missed: −1. Try it: tick what Paul did today.',
    'tour.s5t': 'Day after day, a curve',
    'tour.s5': 'The points add up. A bad day dents the curve; consistency makes it climb. Here are Paul’s last weeks.',
    'tour.s6t': 'Your turn',
    'tour.s6': 'Write your goal, your pillars and your actions. Everything stays on your device.',
    'tour.start': 'Start my grid',
    'tour.mine': 'Back to my grid',
    'tour.explore': 'Explore Paul’s grid',

    'sw.ready': 'Ready to work offline',
  },

  fr: {
    'tab.today': 'Aujourd’hui',
    'tab.grid': 'Grille',
    'tab.progress': 'Progrès',
    'menu': 'Réglages et aide',

    'today.prev': 'Jour précédent',
    'today.next': 'Jour suivant',
    'today.back': 'Revenir à aujourd’hui',
    'today.score': 'Score du jour',
    'today.counts': (k, m, n) => `${k} ${pl(k, 'faite', 'faites')} · ${m} ${pl(m, 'manquée', 'manquées')} · ${n} ${pl(n, 'prévue', 'prévues')}`,
    'today.counted': 'Journée comptée dans ta courbe',
    'today.notCounted': 'Pas encore comptée. Coche une action, écris au journal ou valide la journée.',
    'today.validate': 'Valider la journée',
    'today.forget': 'Retirer de la courbe',
    'today.forgetQ': 'Retirer ce jour de la courbe ?',
    'today.forgetYes': 'Retirer',
    'today.journal': 'Journal',
    'today.journalPh': 'Ce que j’ai fait, ce que j’ai appris, ce que je ferai demain',
    'today.none': 'Aucune action prévue ce jour-là.',
    'today.removed': '(action retirée de la grille)',
    'today.emptyTitle': 'Ta grille est encore vide',
    'today.emptyText': 'Écris ton objectif, tes 8 piliers et leurs actions. Ensuite, reviens ici chaque soir cocher ce que tu as fait.',
    'today.emptyBtn': 'Remplir ma grille',
    'today.goal': 'Objectif',
    'today.noGoal': 'Pas encore d’objectif',
    'today.actions': 'Actions prévues',
    'today.saved': 'Enregistré',

    'grid.hintBlocks': 'Touche un bloc pour l’ouvrir.',
    'grid.hintCells': 'Touche une case pour écrire dedans.',
    'grid.all': 'Tous les blocs',
    'grid.prevBlock': 'Bloc précédent',
    'grid.nextBlock': 'Bloc suivant',
    'grid.goal': 'Ton objectif',
    'grid.pillar': (n) => `Pilier ${n}`,
    'grid.add': 'Ajouter',
    'grid.addTo': (p) => `Ajouter une action à ${p}`,
    'grid.center': 'Objectif et piliers',
    'grid.filled': (n) => `${n}/8`,

    'freq.every': 'chaque jour',
    'freq.weekdays': 'lun–ven',
    'freq.none': 'non suivie',

    'ed.goalTitle': 'Ton objectif',
    'ed.goalSub': 'Le grand but, au centre de la grille.',
    'ed.pillarTitle': (n) => `Pilier ${n}`,
    'ed.pillarSub': 'Un des 8 domaines qui mènent à ton objectif.',
    'ed.actionTitle': (p, n) => `${p} · action ${n}`,
    'ed.actionSub': 'Une action concrète : le soir, tu dois pouvoir dire si tu l’as faite ou non.',
    'ed.days': 'Les jours où tu la fais',
    'ed.every': 'Tous les jours',
    'ed.weekdays': 'En semaine',
    'ed.none': 'Ne pas suivre',
    'ed.cancel': 'Annuler',
    'ed.save': 'Enregistrer',

    'pr.total': 'Score total',
    'pr.today': 'Aujourd’hui',
    'pr.rate': 'Réalisation',
    'pr.rateSub': 'des actions prévues faites',
    'pr.streak': 'Jours d’affilée',
    'pr.best': (n) => `Record : ${n} ${pl(n, 'jour', 'jours')}`,
    'pr.record': 'Record',
    'pr.curve': 'Score cumulé',
    'pr.period': 'Période',
    'pr.r7': '7 j',
    'pr.r30': '30 j',
    'pr.r90': '90 j',
    'pr.rAll': 'Tout',
    'pr.pillars': 'Les 8 piliers',
    'pr.pts': (n) => `${n} pts`,
    'pr.days': (n) => `${n} ${pl(n, 'jour compté', 'jours comptés')}`,
    'pr.emptyTitle': 'Pas encore de courbe',
    'pr.emptyText': 'Ta courbe apparaît après ta première journée comptée. Va dans « Aujourd’hui », coche ce que tu as fait, et reviens ici.',
    'pr.emptyBtn': 'Cocher ma journée',
    'pr.chart': 'Courbe du score cumulé',

    'st.title': 'Réglages et aide',
    'st.language': 'Langue',
    'st.theme': 'Thème',
    'st.dark': 'Sombre',
    'st.light': 'Clair',
    'st.data': 'Tes données',
    'st.privacy': 'Tout reste sur cet appareil. Pas de compte, pas de publicité, pas de pistage. Exporte une sauvegarde de temps en temps.',
    'st.export': 'Exporter une sauvegarde',
    'st.import': 'Importer une sauvegarde',
    'st.reset': 'Tout effacer',
    'st.resetQ': 'Effacer ta grille et tout ton historique sur cet appareil ? C’est définitif.',
    'st.resetYes': 'Effacer',
    'st.help': 'Comment ça marche',
    'st.h1': '1 objectif au centre, 8 piliers autour, 8 actions par pilier : 64 actions en tout.',
    'st.h2': 'Chaque action a ses jours. Un jour prévu : faite, +1 ; manquée, −1. Les autres jours, et les actions non suivies, ne comptent pas.',
    'st.h3': 'Une journée entre dans ta courbe dès que tu coches une action, écris au journal ou la valides. Les flèches te ramènent sur un jour passé pour le corriger.',
    'st.tour': 'Revoir la présentation',
    'st.legal': 'Inspiré de la méthode Harada (Open Window 64). Non affilié au Harada Education Institute.',
    'st.close': 'Fermer',
    'st.version': (v) => `Version ${v} · gratuit`,

    'im.title': 'Importer cette sauvegarde ?',
    'im.summary': (g, a, d) => `${g ? '« ' + g + ' » · ' : ''}${a} ${pl(a, 'action', 'actions')} · ${d} ${pl(d, 'jour', 'jours')} d’historique`,
    'im.warn': 'Elle remplacera la grille et l’historique de cet appareil.',
    'im.ok': 'Importer',
    'im.done': 'Sauvegarde importée',
    'im.error': 'Ce fichier ne peut pas être lu.',
    'ex.done': 'Sauvegarde téléchargée',
    'reset.done': 'Tout a été effacé',

    'demo.banner': 'Tu explores la grille de Paul. Rien n’est enregistré.',
    'demo.start': 'Commencer ma grille',

    'tour.skip': 'Passer',
    'tour.next': 'Suivant',
    'tour.back': 'Retour',
    'tour.s0t': 'Voici Paul',
    'tour.s0': 'Paul est en troisième année d’économie. Il a une ambition : finir major de sa promo. Voyons comment il en fait une routine quotidienne.',
    'tour.s1t': 'Un objectif, au centre',
    'tour.s1': 'Tout part d’un seul objectif, écrit au milieu d’une grille de 9 × 9.',
    'tour.s2t': 'Huit piliers',
    'tour.s2': 'Autour, les 8 domaines qu’il doit maîtriser pour y arriver.',
    'tour.s3t': 'Soixante-quatre actions',
    'tour.s3': 'Chaque pilier reçoit 8 actions concrètes, avec les jours où il les fera. Voici son pilier « Santé et énergie ».',
    'tour.s4t': 'Chaque soir, il coche',
    'tour.s4': 'Prévue et faite : +1. Prévue et manquée : −1. Essaie : coche ce que Paul a fait aujourd’hui.',
    'tour.s5t': 'Jour après jour, une courbe',
    'tour.s5': 'Les points s’additionnent. Une mauvaise journée creuse la courbe ; la régularité la fait monter. Voici les dernières semaines de Paul.',
    'tour.s6t': 'À toi',
    'tour.s6': 'Écris ton objectif, tes piliers et tes actions. Tout reste sur ton appareil.',
    'tour.start': 'Commencer ma grille',
    'tour.mine': 'Revenir à ma grille',
    'tour.explore': 'Explorer la grille de Paul',

    'sw.ready': 'Prêt à fonctionner hors ligne',
  },

  es: {
    'tab.today': 'Hoy',
    'tab.grid': 'Cuadrícula',
    'tab.progress': 'Progreso',
    'menu': 'Ajustes y ayuda',

    'today.prev': 'Día anterior',
    'today.next': 'Día siguiente',
    'today.back': 'Volver a hoy',
    'today.score': 'Puntuación del día',
    'today.counts': (k, m, n) => `${k} ${pl(k, 'hecha', 'hechas')} · ${m} ${pl(m, 'fallada', 'falladas')} · ${n} ${pl(n, 'prevista', 'previstas')}`,
    'today.counted': 'Día contado en tu curva',
    'today.notCounted': 'Aún no cuenta. Marca una acción, escribe en el diario o valida el día.',
    'today.validate': 'Validar el día',
    'today.forget': 'Quitar de la curva',
    'today.forgetQ': '¿Quitar este día de la curva?',
    'today.forgetYes': 'Quitar',
    'today.journal': 'Diario',
    'today.journalPh': 'Lo que hice, lo que aprendí, lo que haré mañana',
    'today.none': 'Nada previsto ese día.',
    'today.removed': '(acción eliminada de la cuadrícula)',
    'today.emptyTitle': 'Tu cuadrícula está vacía',
    'today.emptyText': 'Escribe tu objetivo, tus 8 pilares y sus acciones. Después, vuelve aquí cada noche a marcar lo que hiciste.',
    'today.emptyBtn': 'Rellenar mi cuadrícula',
    'today.goal': 'Objetivo',
    'today.noGoal': 'Aún sin objetivo',
    'today.actions': 'Acciones previstas',
    'today.saved': 'Guardado',

    'grid.hintBlocks': 'Toca un bloque para abrirlo.',
    'grid.hintCells': 'Toca una casilla para escribir en ella.',
    'grid.all': 'Todos los bloques',
    'grid.prevBlock': 'Bloque anterior',
    'grid.nextBlock': 'Bloque siguiente',
    'grid.goal': 'Tu objetivo',
    'grid.pillar': (n) => `Pilar ${n}`,
    'grid.add': 'Añadir',
    'grid.addTo': (p) => `Añadir una acción a ${p}`,
    'grid.center': 'Objetivo y pilares',
    'grid.filled': (n) => `${n}/8`,

    'freq.every': 'cada día',
    'freq.weekdays': 'lun–vie',
    'freq.none': 'sin seguimiento',

    'ed.goalTitle': 'Tu objetivo',
    'ed.goalSub': 'La gran meta, en el centro de la cuadrícula.',
    'ed.pillarTitle': (n) => `Pilar ${n}`,
    'ed.pillarSub': 'Una de las 8 áreas que llevan a tu objetivo.',
    'ed.actionTitle': (p, n) => `${p} · acción ${n}`,
    'ed.actionSub': 'Una acción concreta: cada noche debes poder decir si la hiciste o no.',
    'ed.days': 'Los días en que la haces',
    'ed.every': 'Todos los días',
    'ed.weekdays': 'Entre semana',
    'ed.none': 'No seguir',
    'ed.cancel': 'Cancelar',
    'ed.save': 'Guardar',

    'pr.total': 'Puntuación total',
    'pr.today': 'Hoy',
    'pr.rate': 'Cumplimiento',
    'pr.rateSub': 'de las acciones previstas',
    'pr.streak': 'Días seguidos',
    'pr.best': (n) => `Récord: ${n} ${pl(n, 'día', 'días')}`,
    'pr.record': 'Récord',
    'pr.curve': 'Puntuación acumulada',
    'pr.period': 'Periodo',
    'pr.r7': '7 d',
    'pr.r30': '30 d',
    'pr.r90': '90 d',
    'pr.rAll': 'Todo',
    'pr.pillars': 'Los 8 pilares',
    'pr.pts': (n) => `${n} pts`,
    'pr.days': (n) => `${n} ${pl(n, 'día contado', 'días contados')}`,
    'pr.emptyTitle': 'Aún no hay curva',
    'pr.emptyText': 'Tu curva aparece tras tu primer día contado. Ve a «Hoy», marca lo que hiciste y vuelve aquí.',
    'pr.emptyBtn': 'Marcar mi día',
    'pr.chart': 'Curva de puntuación acumulada',

    'st.title': 'Ajustes y ayuda',
    'st.language': 'Idioma',
    'st.theme': 'Tema',
    'st.dark': 'Oscuro',
    'st.light': 'Claro',
    'st.data': 'Tus datos',
    'st.privacy': 'Todo se queda en este dispositivo. Sin cuenta, sin anuncios, sin rastreo. Exporta una copia de vez en cuando.',
    'st.export': 'Exportar una copia',
    'st.import': 'Importar una copia',
    'st.reset': 'Borrarlo todo',
    'st.resetQ': '¿Borrar tu cuadrícula y todo tu historial en este dispositivo? No se puede deshacer.',
    'st.resetYes': 'Borrar',
    'st.help': 'Cómo funciona',
    'st.h1': '1 objetivo en el centro, 8 pilares alrededor, 8 acciones por pilar: 64 acciones en total.',
    'st.h2': 'Cada acción tiene sus días. Un día previsto: hecha, +1; fallada, −1. Los demás días, y las acciones sin seguimiento, no cuentan.',
    'st.h3': 'Un día entra en tu curva en cuanto marcas una acción, escribes en el diario o lo validas. Las flechas te llevan a un día pasado para corregirlo.',
    'st.tour': 'Ver de nuevo la presentación',
    'st.legal': 'Inspirado en el método Harada (Open Window 64). Sin afiliación con el Harada Education Institute.',
    'st.close': 'Cerrar',
    'st.version': (v) => `Versión ${v} · gratis`,

    'im.title': '¿Importar esta copia?',
    'im.summary': (g, a, d) => `${g ? '«' + g + '» · ' : ''}${a} ${pl(a, 'acción', 'acciones')} · ${d} ${pl(d, 'día', 'días')} de historial`,
    'im.warn': 'Sustituirá la cuadrícula y el historial de este dispositivo.',
    'im.ok': 'Importar',
    'im.done': 'Copia importada',
    'im.error': 'No se puede leer este archivo.',
    'ex.done': 'Copia descargada',
    'reset.done': 'Todo se ha borrado',

    'demo.banner': 'Estás explorando la cuadrícula de Paul. No se guarda nada.',
    'demo.start': 'Empezar mi cuadrícula',

    'tour.skip': 'Saltar',
    'tour.next': 'Siguiente',
    'tour.back': 'Atrás',
    'tour.s0t': 'Te presentamos a Paul',
    'tour.s0': 'Paul estudia tercero de Economía. Tiene una ambición: terminar el primero de su promoción. Veamos cómo la convierte en una rutina diaria.',
    'tour.s1t': 'Un objetivo, en el centro',
    'tour.s1': 'Todo parte de un único objetivo, escrito en medio de una cuadrícula de 9 × 9.',
    'tour.s2t': 'Ocho pilares',
    'tour.s2': 'Alrededor, las 8 áreas que debe dominar para lograrlo.',
    'tour.s3t': 'Sesenta y cuatro acciones',
    'tour.s3': 'Cada pilar recibe 8 acciones concretas, con los días en que las hará. Este es su pilar «Salud y energía».',
    'tour.s4t': 'Cada noche, marca',
    'tour.s4': 'Prevista y hecha: +1. Prevista y fallada: −1. Pruébalo: marca lo que Paul hizo hoy.',
    'tour.s5t': 'Día tras día, una curva',
    'tour.s5': 'Los puntos se suman. Un mal día hunde la curva; la constancia la hace subir. Estas son las últimas semanas de Paul.',
    'tour.s6t': 'Tu turno',
    'tour.s6': 'Escribe tu objetivo, tus pilares y tus acciones. Todo se queda en tu dispositivo.',
    'tour.start': 'Empezar mi cuadrícula',
    'tour.mine': 'Volver a mi cuadrícula',
    'tour.explore': 'Explorar la cuadrícula de Paul',

    'sw.ready': 'Listo para funcionar sin conexión',
  },
};

let lang = 'en';
const listeners = new Set();

export function detectLang() {
  const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const base = String(l).toLowerCase().slice(0, 2);
    if (LANGS.includes(base)) return base;
  }
  return 'en';
}

export const getLang = () => lang;
export function setLang(l) {
  lang = LANGS.includes(l) ? l : 'en';
  document.documentElement.lang = lang;
  listeners.forEach((f) => f(lang));
}
export const onLang = (f) => listeners.add(f);

export function t(key, ...args) {
  const v = D[lang][key] ?? D.en[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const fmtDate = (s, opts) =>
  cap(parseYmd(s).toLocaleDateString(lang, opts || { weekday: 'long', day: 'numeric', month: 'long' }));

// Initiales des jours, de lundi à dimanche, dans la langue courante.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export function dayShort(wd) {
  // 2023-01-01 était un dimanche.
  const d = new Date(2023, 0, 1 + wd);
  return cap(d.toLocaleDateString(lang, { weekday: 'short' }).replace('.', ''));
}
export function dayLong(wd) {
  const d = new Date(2023, 0, 1 + wd);
  return d.toLocaleDateString(lang, { weekday: 'long' });
}

export function freqLabel(d) {
  if (!d.length) return t('freq.none');
  if (d.length === 7) return t('freq.every');
  if (d.length === 5 && [1, 2, 3, 4, 5].every((x) => d.includes(x))) return t('freq.weekdays');
  return WEEK_ORDER.filter((x) => d.includes(x)).map(dayShort).join(' ');
}
