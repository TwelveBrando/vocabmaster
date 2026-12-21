import type { GrammarLecture, GrammarTopic } from '../../types/grammar';

const topicId = 'a1_topic_9_present_continuous';
type Sections = GrammarLecture['contentSections'];
const lesson = (number: number, title: string, subtitle: string, contentSections: Sections): GrammarLecture => ({
  id: 'lecture_a1_9_' + number,
  topicId,
  subtopicId: 'a1_9_' + number + '_continuous',
  title, subtitle, contentSections, readTimeMinutes: 4,
  exercises: {multipleChoice: [], fillBlank: [], findMistake: []},
});

const lessons = [
  lesson(1, 'Present Continuous. Что происходит сейчас?', 'Опишите происходящее в комнате, на улице или на фотографии.', [
    {
      title: '1. Один момент на фотографии',
      paragraphs: [
        'Представьте, что вы звоните другу из парка. Он спрашивает, чем все заняты. Вы оглядываетесь и отвечаете «Tom is reading. The kids are playing». Так вы описываете действия, которые видите прямо сейчас.',
        'В английском для такого описания нужны две части. Первая, am, is или are, зависит от того, кто действует. Вторая называет действие и заканчивается на -ing.',
      ],
      table: { headers: ['Кто', 'Связка', 'Действие', 'Перевод'], rows: [
        ['I', 'am', 'waiting.', 'Я жду.'], ['Tom', 'is', 'reading.', 'Том читает.'],
        ['The kids', 'are', 'playing.', 'Дети играют.'],
      ] },
      callout: {type:'rule',title:'Проверяйте обе части',text:'I’m waiting. She’s reading. We’re playing. В короткой форме связка прячется в сокращении, но по-прежнему нужна.'},
    },
    {
      title: '2. Как добавить -ing',
      paragraphs: ['Часто достаточно приписать -ing. Посмотрите, какая буква стоит в конце исходного слова.'],
      table: {headers:['Случай','Было','Стало'], rows:[
        ['Обычная форма','read, play','reading, playing'], ['Конечная немая e исчезает','make, write','making, writing'],
        ['В коротком слове после одной гласной удваиваем конечную согласную','sit, run','sitting, running'],
        ['Конечное ie заменяем на y','lie','lying'],
      ]},
      callout:{type:'note',title:'Почему playing и reading?',text:'Конечные w, x и y не удваиваются. В read перед согласной стоят две гласные буквы, поэтому d остаётся одна.'},
    },
    {
      title: '3. Временное занятие',
      paragraphs: ['Иногда действие длится несколько дней. Человек может сказать «I’m reading a book about space this week», даже если сейчас едет в метро без книги. Важно, что чтение началось и ещё продолжается.'],
      examples: [
        {english:'We’re staying with friends this week.',russian:'На этой неделе мы живём у друзей.'},
        {english:'My sister is learning to swim.',russian:'Моя сестра учится плавать.'},
      ],
    },
  ]),
  lesson(2, 'Вопросы и отрицания в Present Continuous', 'Узнайте, что делает собеседник, и поправьте неверную догадку.', [
    {
      title:'1. Из сообщения в вопрос',
      paragraphs:['Вы видите, что Лена держит телефон. Чтобы спросить, снимает ли она видео, перенесите is в начало. Форма filming остаётся на месте.'],
      table:{headers:['Сообщение','Вопрос','Краткий ответ'],rows:[
        ['She is filming.','Is she filming?','Yes, she is.'],
        ['You are working.','Are you working?','No, I’m not.'],
        ['They are leaving.','Are they leaving?','Yes, they are.'],
      ]},
      callout:{type:'rule',title:'Смена точки зрения',text:'Если спрашивают вас одного, на Are you…? отвечайте I am. Если обращаются к вашей группе, отвечайте We are.'},
    },
    {
      title:'2. Как поправить собеседника',
      paragraphs:['Поставьте not сразу после am, is или are. Затем можно сказать, что происходит на самом деле.'],
      examples:[
        {english:'I’m not sleeping. I’m listening.',russian:'Я не сплю. Я слушаю.'},
        {english:'He isn’t running. He’s walking.',russian:'Он не бежит. Он идёт пешком.'},
        {english:'They aren’t watching TV.',russian:'Они не смотрят телевизор.'},
      ],
      callout:{type:'warning',title:'Короткий ответ',text:'В конце утвердительного ответа оставьте полную форму. На Is he coming? отвечают Yes, he is. В отрицательном ответе можно сказать No, he isn’t.'},
    },
    {
      title:'3. Когда нужен развёрнутый ответ',
      paragraphs:['Если вам нужна конкретная деталь, поставьте вопросительное слово перед связкой. What спрашивает о действии или предмете, where — о месте.'],
      examples:[
        {english:'What are you making? — A salad.',russian:'Что ты готовишь? — Салат.'},
        {english:'Where is he going? — To the station.',russian:'Куда он идёт? — На станцию.'},
      ],
    },
  ]),
  lesson(3, 'Present Simple или Present Continuous?', 'Выберите время, когда привычный порядок дня меняется.', [
    {
      title:'1. Два рассказа об одном человеке',
      paragraphs:['В русском «я работаю» может описывать и работу вообще, и конкретный момент. В английском сначала определите, что вы хотите сказать о действии.'],
      table:{headers:['Обычно','Сейчас или временно'],rows:[
        ['I work in a café.','I’m working from home today.'],
        ['She walks to school.','She’s taking the bus today.'],
        ['They play chess on Fridays.','They’re playing chess now.'],
      ]},
    },
    {
      title:'2. Вопрос выдаёт смысл',
      paragraphs:['За завтраком вас спрашивают о привычках. Во время звонка собеседник хочет узнать, чем вы заняты прямо сейчас. Сравните, как меняется начало вопроса.'],
      examples:[
        {english:'What do you usually have for breakfast?',russian:'Что ты обычно ешь на завтрак?'},
        {english:'What are you eating?',russian:'Что ты сейчас ешь?'},
      ],
      callout:{type:'rule',title:'Две схемы',text:'Для обычного действия используйте do или does с начальной формой глагола. Для действия в процессе используйте am, is или are с формой на -ing.'},
    },
    {
      title:'3. Почему одного слова now недостаточно',
      paragraphs:['Глаголы know, want, need и like в обычных значениях передают состояние. Даже когда речь идёт о текущем моменте, обычно выбирают Present Simple.'],
      examples:[
        {english:'I need your help now.',russian:'Мне сейчас нужна твоя помощь.'},
        {english:'I’m looking for my keys.',russian:'Я ищу свои ключи.'},
      ],
      callout:{type:'note',title:'Проверка по смыслу',text:'Спросите себя, можно ли наблюдать действие в процессе. Поиск ключей можно снять на видео. Потребность в помощи вы описываете как состояние.'},
    },
  ]),
];

export const topic9Lectures = Object.fromEntries(lessons.map(item => [item.id, item]));
export const topic9: GrammarTopic = {
  id: topicId, level:'A1', number:9, title:'Present Continuous',
  titleRussian:'Действия прямо сейчас',
  description:'Что происходит сейчас, как задать вопрос и как отличить временное действие от привычки.',
  iconName:'Clock', badge:'В процессе',
  subtopics:lessons.map((item, index) => ({
    id:item.subtopicId, title:'9.' + (index + 1) + '. ' + item.title, description:item.subtitle,
    readTimeMinutes:item.readTimeMinutes, exercisesCount:48, lectureId:item.id,
  })),
};
