import { places, objects } from './scenes.js';

export const lessons = ['lecture_a1_1_1', 'lecture_a1_1_2', 'lecture_a1_1_3'];
export const blocks = [
  'Выбор ответа',
  'Пропуски',
  'Сборка предложения',
  'Исправление ошибок',
  'Преобразование',
  'Перевод с русского',
  'Мини-диалоги',
  'Ситуации',
  'Мини-текст',
];
export const requirements = [
  'Используйте am, is и are хотя бы по одному разу. Можно сокращать формы.',
  'Задайте два разных общих вопроса с to be и дайте два разных отрицательных ответа с to be.',
  'Употребите this, these, that и those хотя бы по одному разу. Говорите от своего лица.',
];
const skills = [
  ['is', 'am', 'are', 'short-is', 'short-am', 'short-are'],
  ['question-are', 'negative-is', 'question-is', 'negative-are', 'reply-is', 'reply-are'],
  ['This', 'Those', 'That', 'These', 'This', 'Those'],
];
export function skillFor(lesson, slot) {
  const i = lessons.indexOf(lesson),
    block = Math.floor(slot / 6);
  if (i < 0 || !Number.isInteger(slot) || slot < 0 || slot > 48) throw Error('Invalid slot');
  if (slot === 48) return 'writing';
  if (i === 1) {
    if ([8, 20, 44].includes(slot)) return 'question-am';
    if ([9, 16, 43].includes(slot)) return 'negative-am';
  }
  const skill = skills[i][(slot + block) % 6];
  if (i === 1 && block === 4)
    return ['question-is', 'negative-are', 'question-are', 'negative-is', 'question-am', 'negative-am'][
      slot % 6
    ];
  return skill;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[.?!,"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const expand = (s) =>
  norm(s)
    .replace(
      /\b(i|he|she|it|we|you|they|that)('m|'re|'s)\b/g,
      (_, p, f) => p + ' ' + { "'m": 'am', "'re": 'are', "'s": 'is' }[f],
    )
    .replace(/\b(is|are)n't\b/g, '$1 not');
export function matchAnswer(t, text) {
  if (!t.answer) return false;
  if (t.skill.startsWith('reply') && /^(yes|no),? (i'm|(she|he|it)'s|(we|they|you)'re)$/i.test(norm(text)))
    return false;
  if (t.strict || t.slot < 6) return norm(text) === norm(t.answer);
  if (t.skill.startsWith('reply') && t.slot < 12) return norm(text) === norm(t.answer);
  if (t.slot >= 30 && t.slot < 36 && lessons[2] === t.lesson) {
    const given = expand(text),
      expected = expand(t.answer);
    return (
      given === expected ||
      given ===
        expected.replace(
          /^(this|that) is the ([a-z])/,
          (_, d, a) => d + ' is ' + (/[aeiou]/.test(a) ? 'an' : 'a') + ' ' + a,
        ) ||
      (/^(these|those) /.test(expected) && given === expected.replace(' are the ', ' are '))
    );
  }
  return expand(text) === expand(t.answer);
}
const stop = new Set(
  'a an the i he she you they we it is are am be not this that these those their our his her my your for near at in with from to of by on under over and or as up here there today now very red blue white green black big small new one two three four five yes no some'.split(
    ' ',
  ),
);
export function keywords(s) {
  return [
    ...new Set(
      expand(s)
        .split(/[^a-z]+/)
        .filter((w) => w.length > 1 && !stop.has(w))
        .map((w) =>
          w
            .replace(/ies$/, 'y')
            .replace(/(ch|sh|x|ss)es$/, '$1')
            .replace(/([^su])s$/, '$1')
            .replace(/(ing|ed)$/, ''),
        ),
    ),
  ];
}
const shuffle = (xs, r) => {
  const items = xs.slice();
  for (let n = items.length - 1; n > 0; n--) {
    const j = Math.floor(r() * (n + 1));
    [items[j], items[n]] = [items[n], items[j]];
  }
  return items;
};
const topics = [
  'Вы знакомитесь с участниками языкового клуба',
  'Вы встречаете гостей на вокзале',
  'Вы на первой тренировке команды',
  'Вы ищете свободное место в кафе',
  'Вы готовитесь к школьному концерту',
  'Вы в походе у озера',
  'Вы обсуждаете семейное фото',
  'Вы выбираете подарок другу',
  'Вы на экскурсии в зоопарке',
  'Вы заблудились в новом городе',
  'Вы собираете группу на пляже',
  'Вы встречаете соседей в новом доме',
  'Вы на уроке рисования',
  'Вы готовитесь к полёту',
  'Вы в очереди за билетами',
  'Вы в библиотеке перед экзаменом',
  'Вы готовите ужин вместе',
  'Вы ждёте начала фильма',
  'Вы на ярмарке игрушек',
  'Вы в парке после дождя',
];
const displays = [
  'в комнате|книга и карандаши|стул и коробки',
  'в кафе|чашка и ложки|торт и яблоки',
  'на улице|велосипед и машины|дом и деревья',
  'в классе|стол и тетради|доска и карты',
  'на пляже|мяч и полотенца|лодка и птицы',
  'на ферме|кошка и утки|лошадь и собаки',
  'на рынке|груша и бананы|арбуз и лимоны',
  'в прихожей|сумка и ключи|шляпа и куртки',
  'в магазине|телефон и часы (несколько)|ноутбук и камеры',
  'в музее|картина и монеты|ваза и статуи',
  'на кухне|кастрюля и тарелки|холодильник и бутылки',
  'в зале|гитара и барабаны|пианино и флейты',
  'в саду|скамейка и цветы|фонтан и кусты',
  'в аэропорту|чемодан и билеты|самолёт и автобусы',
  'на празднике|подарок и свечи|открытка и воздушные шары',
  'в лесу|палатка и рюкзаки|река и камни',
  'на стадионе|флаг и мячи|игрок и болельщики',
  'в зоопарке|панда и зебры|слон и обезьяны',
  'на почте|конверт и марки|посылка и письма',
  'в мастерской|молоток и гвозди|лестница и инструменты',
];
function writing(i, topic) {
  const [place, near, far] = topic.split('|');
  return i === 2
    ? `Покажите другу предметы ${place}. Рядом с вами — ${near}. Вдали от вас — ${far}.`
    : topic +
        (i === 0
          ? '. Расскажите о себе, другом человеке и вашей группе.'
          : '. Напишите диалог двух участников.');
}
const demonstratives = ['This', 'That', 'These', 'Those'];
const forms = ['am', 'is', 'are'];
const short = { am: "'m", is: "'s", are: "'re" };
// Identified situations, rather than a second draw of a personal name.
const singularScenes = [
  ['The next bus', 'here', 'Следующий автобус уже здесь'],
  ['It', 'six o’clock', 'Сейчас шесть часов'],
  ['The sky', 'clear today', 'Сегодня ясное небо'],
  ['The tea', 'too hot', 'Чай слишком горячий'],
  ['The film', 'over', 'Фильм закончился'],
  ['The lesson', 'at noon', 'Урок в полдень'],
  ['My watch', 'slow', 'Мои часы отстают'],
  ['The shop', 'closed', 'Магазин закрыт'],
  ['The music', 'too loud', 'Музыка слишком громкая'],
  ['My suitcase', 'heavy', 'Мой чемодан тяжёлый'],
  ['The road', 'wet', 'Дорога мокрая'],
  ['The museum', 'free today', 'Сегодня вход в музей бесплатный'],
  ['My neighbour', 'a pilot', 'Мой сосед — пилот'],
  ['The kitchen', 'clean', 'Кухня чистая'],
  ['It', 'sunny outside', 'На улице солнечно'],
  ['The bread', 'fresh', 'Хлеб свежий'],
  ['The ticket', 'ten pounds', 'Билет стоит десять фунтов'],
  ['The game', 'on Saturday', 'Игра в субботу'],
  ['My little brother', 'five', 'Моему младшему брату пять лет'],
  ['The book', 'about animals', 'Книга о животных'],
];
const pluralScenes = [
  ['Our seats', 'near the exit'],
  ['The kids', 'at school'],
  ['My shoes', 'dirty'],
  ['The lights', 'off'],
  ['The shops', 'open'],
  ['The trains', 'late'],
  ['Your glasses', 'on the shelf'],
  ['The streets', 'quiet'],
  ['Our neighbours', 'friendly'],
  ['The apples', 'sweet'],
  ['My parents', 'on holiday'],
  ['The flowers', 'for Mum'],
  ['The twins', 'ten today'],
  ['The tickets', 'cheap'],
  ['Both teams', 'ready'],
  ['My hands', 'cold'],
  ['The bags', 'empty'],
  ['The dogs', 'outside'],
  ['The mountains', 'beautiful'],
  ['The sandwiches', 'for lunch'],
];
const pronouns = { am: ['I'], is: ['He', 'She'], are: ['We', 'They', 'You'] };
const ru = { I: 'Я', He: 'Он', She: 'Она', We: 'Мы', They: 'Они', You: 'Вы' };
const pick = (xs, r) => xs[Math.floor(r() * xs.length)];
// All answer keys are derived here, including for model-proposed scenes.
// A provider can supply a setting but cannot set the key or the score.
export function renderTask(lesson, slot, row, r = Math.random) {
  const i = lessons.indexOf(lesson),
    skill = skillFor(lesson, slot),
    b = Math.floor(slot / 6);
  const task = {
    lesson,
    slot,
    skill,
    scene: row[0],
    words: keywords(row[0]),
    question: '',
    prompt: '',
    answer: '',
    options: [],
    explanation: '',
    strict: false,
  };
  if (b === 8)
    return {
      ...task,
      scene: row[0].split('|')[0],
      words: row[0]
        .split('|')[0]
        .toLowerCase()
        .split(/[^а-яё]+/)
        .filter((w) => w.length > 3)
        .map((w) => 'ru:' + w.slice(0, 5)),
      question: writing(i, row[0]),
      prompt: 'Напишите 4–6 предложений. ' + requirements[i],
    };
  let full,
    wrong,
    gap,
    key,
    choices,
    source,
    change,
    translation,
    dialog,
    situation,
    detail = '';
  if (i === 2) {
    const [one, single, many, context, plural, meaning] = row;
    const far = skill === 'That' || skill === 'Those',
      multi = skill === 'These' || skill === 'Those';
    const noun = multi ? plural : one,
      verb = multi ? 'are' : 'is';
    detail = `Вы показываете изображения на стенде от своего лица. ${far ? 'Далеко от вас' : 'Рядом с вами'} — ${multi ? 'несколько предметов' : 'один предмет'}.`;
    task.words = keywords(one + ' ' + context);
    key = skill;
    choices = demonstratives;
    const tail = `${verb} the ${noun} ${context}.`;
    gap = '___ ' + tail;
    full = skill + ' ' + tail;
    wrong = demonstratives[(demonstratives.indexOf(skill) + 2) % 4] + ' ' + tail;
    source =
      demonstratives[(demonstratives.indexOf(skill) + 2) % 4] +
      ' ' +
      (multi ? 'is the ' + one : 'are the ' + plural) +
      ' ' +
      context +
      '.';
    change = `Измените число на ${multi ? 'множественное' : 'единственное'}, сохранив расстояние.`;
    translation = `Это ${multi ? many : single} ${meaning}.`;
    dialog = `— Which ${noun}? — ___ ${tail}`;
    situation = `Вас просят показать ${multi ? 'нужные предметы' : 'нужный предмет'}. Начните с указательного слова и используйте «the ${noun} ${context}».`;
    task.explanation = `Слово «${noun}». ${multi ? 'Множественное' : 'Единственное'} число, ${far ? 'далеко' : 'близко'} от говорящего. Нужна связка «${skill} ${verb}».`;
    if ([0, 1, 2, 3, 6, 7].includes(b) && !/^(of|about|with) /.test(context) && r() < 0.5) {
      const rest = noun + ' ' + verb + ' ' + context + '.';
      gap = '___ ' + rest;
      full = skill + ' ' + rest;
      wrong = demonstratives[(demonstratives.indexOf(skill) + 2) % 4] + ' ' + rest;
      dialog = '— Which ' + noun + '? — ___ ' + rest;
      situation =
        'Подпишите фото. Начните с указательного слова. Затем назовите предмет и его назначение или место. Опоры — ' +
        noun +
        ' • ' +
        context +
        '.';
    }
  } else {
    const [tail, base, fem, pl, subject] = row;
    const form = skill.split('-').at(-1),
      contraction = skill.startsWith('short');
    const ask = skill.startsWith('question'),
      negative = skill.startsWith('negative'),
      reply = skill.startsWith('reply');
    const person =
        subject ||
        pick(
          b === 6 && form === 'are' ? ['They'] : reply && form === 'are' ? ['They', 'You'] : pronouns[form],
          r,
        ),
      sub = person === 'I' ? 'I' : person[0].toLowerCase() + person.slice(1);
    if (subject) {
      task.scene = subject + ' ' + tail;
      task.words = keywords(task.scene);
    }
    const meaning = person === 'She' && fem ? fem : form === 'are' && pl ? pl : base;
    const plain = `${person} ${form} ${tail}.`,
      reduced = `${person}${short[form]} ${tail}.`;
    const question = `${cap(form)} ${sub} ${tail}?`;
    const other = form === 'is' ? 'are' : 'is';
    const neg = `${person} ${form} not ${tail}.`;
    const answerSub = person === 'You' ? 'we' : sub;
    const replyText = `No, ${answerSub} ${form} not.`;
    key = ask
      ? cap(form)
      : negative
        ? form + ' not'
        : reply
          ? form + "n't"
          : contraction
            ? person + short[form]
            : form;
    choices = ask
      ? ['Is', 'Are', 'Am', 'Do']
      : negative
        ? ['is not', 'are not', 'am not', 'do not']
        : reply
          ? ["isn't", "aren't", "don't", "doesn't"]
          : contraction
            ? ["'m", "'s", "'re"].map((s) => person + s)
            : [...forms, 'be'];
    full = ask ? question : negative ? neg : reply ? replyText : contraction ? reduced : plain;
    wrong = ask
      ? `${cap(other)} ${sub} ${tail}?`
      : reply
        ? `No, ${answerSub} ${other} not.`
        : contraction
          ? person + short[other] + ' ' + tail + '.'
          : person + ' ' + other + (negative ? ' not ' : ' ') + tail + '.';
    gap = ask
      ? `___ ${sub} ${tail}?`
      : reply
        ? `No, ${answerSub} ___.`
        : contraction
          ? `___ ${tail}.`
          : `${person} ___ ${tail}.`;
    detail = reply
      ? question + (person === 'You' ? ' (Отвечайте за группу.)' : '')
      : contraction
        ? `Подлежащее — ${person}. Используйте сокращение.`
        : negative
          ? 'Нужно отрицание.'
          : ask
            ? 'Нужен общий вопрос.'
            : 'Используйте полную форму.';
    if (reply && (b === 0 || b === 1)) detail += ' Дайте краткий отрицательный ответ с сокращением.';
    task.strict = (contraction || i === 0 || (reply && b < 2)) && b !== 5;
    source = i === 0 && !contraction ? reduced : plain;
    change =
      i === 0
        ? contraction
          ? 'Запишите с сокращением.'
          : 'Раскройте сокращение.'
        : ask
          ? 'Задайте общий вопрос.'
          : 'Сделайте предложение отрицательным.';
    translation = ru[person] + (negative ? ' не ' : ' ') + meaning + (ask ? '?' : '.');
    if (subject) translation = base;
    if (reply)
      translation = 'Нет, ' + ru[cap(answerSub)].toLowerCase() + ' не ' + meaning + '. Ответьте кратко.';
    dialog = reply
      ? '— … (нет)'
      : ask
        ? `— …? — Yes, ${person === 'You' ? 'we' : sub} ${form}. (${tail})`
        : `— ${form === 'am' ? 'Are you' : cap(form) + ' ' + sub} ${tail}? — ${negative ? 'No' : 'Yes'}, …`;
    const contact =
      b === 7
        ? pick(
            [
              'В чате класса',
              'В записке для друга',
              'В сообщении семье',
              'В ответе организатору встречи',
              'В подписи к фотографии',
              'В письме однокласснику',
            ],
            r,
          )
        : '';
    situation = reply
      ? 'Друг прислал вопрос. Ответьте кратко и отрицательно.'
      : `${contact} нужно ${ask ? 'уточнить информацию' : negative ? 'опровергнуть сообщение' : 'сообщить факт'}. Составьте фразу из опор «${person} • ${tail}».`;
    if (b === 6 && i === 0) {
      dialog =
        '— ' +
        (form === 'am' ? 'А ты?' : person === 'He' ? 'А он?' : person === 'She' ? 'А она?' : 'А они?') +
        ' — … (' +
        tail +
        ')';
    }
    task.explanation = reply
      ? `После No ставим местоимение и отрицание «${answerSub} ${form} not».`
      : ask
        ? `В общем вопросе ${form} ставится перед ${sub}.`
        : `С ${person} нужна форма ${form}.` +
          (negative
            ? ' Для отрицания добавляем not.'
            : subject
              ? ''
              : ` Сокращение — ${person}${short[form]}.`);
  }
  if (i === 0 && b === 5) {
    detail = 'Можно использовать сокращения.';
    task.strict = false;
  }
  const instructions = [
    'Выберите форму.',
    'Заполните пропуск.',
    'Соберите реплику из частей.',
    'Исправьте ошибку. Запишите всю реплику.',
    change,
    'Переведите на английский.',
    i === 2 ? 'Дополните реплику одним словом.' : 'Дополните диалог целой репликой без Yes или No в начале.',
    'Составьте одно предложение.',
  ];
  if (b === 6 && i === 1 && skill.startsWith('question'))
    instructions[b] = 'Восстановите вопрос по ответу и подсказке в скобках.';
  if (b === 6 && i === 0) instructions[b] = 'Ответьте на английском целой фразой с указанными словами.';
  if (b === 6 && skill.startsWith('reply'))
    instructions[b] = 'Дайте короткий отрицательный ответ, начиная с No.';
  task.prompt = instructions[b] + (b === 4 && i < 2 ? '' : ' ' + detail);
  task.question = [gap, gap, '', wrong, source, translation, dialog, situation][b];
  task.answer = b < 2 || (b === 6 && i === 2) ? key : full;
  if (b === 0) task.options = shuffle(choices, r);
  if (b === 2) {
    task.options = shuffle(full.replace(/[.?]$/, '').split(' '), r);
    if (matchAnswer(task, task.options.join(' '))) task.options.push(task.options.shift());
  }
  return task;
}
export function fits(t, history) {
  const block = Math.floor(t.slot / 6);
  return !history.some((prev) => {
    if (prev.scene === t.scene || (block === 8 && norm(prev.scene) === norm(t.scene))) return true;
    if (prev.fingerprint && prev.fingerprint === t.fingerprint) return true;
    if (!t.words.length || !prev.words.length) return false;
    const overlap = t.words.filter((w) => prev.words.includes(w)).length;
    return (
      overlap > 0 &&
      ((block !== 8 && Math.floor(prev.slot / 6) === block) ||
        overlap >= Math.min(t.words.length, prev.words.length))
    );
  });
}
export function fingerprint(t) {
  if (t.skill.startsWith('reply')) return norm(t.prompt + ' ' + t.question);
  return norm(t.question.replace('___', t.answer) || t.answer)
    .replace(/\b(red|blue|green|one|two|three|\d+)\b/g, '')
    .trim();
}
export function makeTask(lesson, slot, history = [], random = Math.random) {
  const i = lessons.indexOf(lesson);
  const rule = skillFor(lesson, slot);
  const pool = rule.endsWith('is') ? singularScenes : pluralScenes;
  if (
    ['is', 'are', 'question-is', 'question-are'].includes(rule) &&
    [0, 1, 2, 3, 7].includes(Math.floor(slot / 6)) &&
    (random() < 0.67 || history.some((h) => h.slot === slot && /^(at|in|on|by|near) /.test(h.scene)))
  ) {
    for (const [sub, pred, ru] of shuffle(pool, random)) {
      const t = renderTask(lesson, slot, [pred, ru, '', '', sub], random);
      t.fingerprint = fingerprint(t);
      if (fits(t, history)) return t;
    }
  }
  const rows = slot === 48 ? (i === 2 ? displays : topics).map((x) => [x]) : i === 2 ? objects : places;
  const seen = new Set(history.map((h) => h.scene));
  const shuffled = shuffle(rows, random);
  // Alternate purposes, origins, contents and locations when a learner repeats a slot.
  if (i === 2 && slot !== 48) {
    const previous = history.filter((h) => h.slot === slot).slice(-3);
    const group = (s) =>
      /\bfor\b/.test(s)
        ? 'purpose'
        : /\b(from|to)\b/.test(s)
          ? 'route'
          : /\b(of|with|about)\b/.test(s)
            ? 'detail'
            : 'location';
    const recent = previous.map((h) => group(h.fingerprint || ''));
    const penalty = (row) => recent.filter((g) => g === group(row[3])).length;
    shuffled.sort((a, b) => penalty(a) - penalty(b));
  }
  // Bring states, qualities and times into each set alongside places.
  if (i < 2 && slot !== 48 && slot % 6 === 1 && !(slot >= 30 && slot < 36))
    shuffled.sort((a, b) => b.length - a.length);
  for (const row of shuffled) {
    if (seen.has(row[0])) continue;
    if (i < 2 && slot !== 48 && (!keywords(row[0]).length || !row[1])) continue;
    if (
      i < 2 &&
      slot >= 30 &&
      slot < 36 &&
      (row.length > 2 || /in a hurry|on time|back from Spain|warm in/.test(row[0]))
    )
      continue;
    const task = renderTask(lesson, slot, row, random);
    task.fingerprint = fingerprint(task);
    if (fits(task, history)) return task;
  }
  return null;
}
