import type { GrammarLecture } from '../../types/grammar';

export const topic1Lectures: Record<string, GrammarLecture> = {
  lecture_a1_1_1: {
    id: 'lecture_a1_1_1',
    topicId: 'a1_topic_1_to_be',
    subtopicId: 'a1_1_1_to_be_affirmative',
    title: 'Глагол To Be в утвердительных предложениях',
    subtitle: 'Фундаментальный строительный блок английского языка: структура предложения, формы am/is/are и разговорные сокращения',
    readTimeMinutes: 6,
    contentSections: [
      {
        title: '1. Почему глагол To Be необходим в каждом предложении',
        paragraphs: [
          'В русском языке структура простого описательного предложения гибка: мы свободно говорим «Я врач», «Погода чудесная», «Книга на столе». В этих фразах отсутствует выраженный глагол действия в настоящем времени, поскольку глагол-связка «есть / является» со временем редуцировался.',
          'В английском языке синтаксис подчиняется строгому фундаментальному закону: любое грамматически корректное предложение ОБЯЗАНО содержать подлежащее (кто или что совершает действие) и сказуемое (глагол). Если в предложении нет физического или умственного действия (бежать, читать, думать), его роль берёт на себя глагол состояния To Be («быть, существовать, являться, находиться»).',
          'Когда англоязычный человек строит фразу «I am a doctor», на ментальном уровне он буквально сообщает миру: «Я ЕСТЬ / Я СУЩЕСТВУЮ КАК врач». Пропуск этого глагола превращает высказывание в бессвязный набор слов.',
        ],
        callout: {
          type: 'rule',
          title: 'Золотое правило английского синтаксиса',
          text: 'В утвердительном повествовательном предложении порядок слов строго фиксирован: [Подлежащее] + [Глагол To Be] + [Дополнение или Качество]. Менять их местами в утверждении запрещено.',
        },
      },
      {
        title: '2. Парадигма спряжения глагола To Be в настоящем времени',
        paragraphs: [
          'Глагол To Be — единственный глагол в английском языке, имеющий три различные формы в настоящем времени (Present Simple) в зависимости от лица и числа подлежащего:',
          'Обратите внимание на местоимение You: в современном английском языке оно исторически всегда выступает как форма множественного числа («Вы»), даже когда мы обращаемся к одному человеку на «ты». Соответственно, с You всегда употребляется форма ARE.',
          'Местоимение It используется для любых неодушевленных предметов, абстрактных понятий, явлений погоды (It is cold), а также животных, если их пол не подчеркивается владельцем.',
        ],
        table: {
          headers: ['Местоимение', 'Форма To Be', 'Краткая форма', 'Пример предложения', 'Перевод'],
          rows: [
            ['I (Я)', 'am', 'I\'m', 'I am an architect.', 'Я архитектор.'],
            ['He (Он)', 'is', 'He\'s', 'He is very polite.', 'Он очень вежлив.'],
            ['She (Она)', 'is', 'She\'s', 'She is at work.', 'Она на работе.'],
            ['It (Оно / Предмет / Животное)', 'is', 'It\'s', 'It is an old castle.', 'Это старинный замок.'],
            ['We (Мы)', 'are', 'We\'re', 'We are good friends.', 'Мы хорошие друзья.'],
            ['You (Ты / Вы)', 'are', 'You\'re', 'You are completely right.', 'Вы абсолютно правы.'],
            ['They (Они)', 'are', 'They\'re', 'They are ready to leave.', 'Они готовы уходить.'],
          ],
        },
      },
      {
        title: '3. Контексты и ситуации применения',
        paragraphs: [
          'Глагол To Be употребляется в пяти основных жизненных ситуациях:',
          '1. Идентификация личности, имени или профессии: «I am Alexander. She is a senior engineer.» (Обратите внимание: перед профессией в единственном числе обязателен неопределенный артикль a/an).',
          '2. Описание качеств, свойств, размера и характера: «The ocean is deep. His colleagues are honest and reliable.»',
          '3. Указание возраста: «My grandmother is seventy-four years old.» (В отличие от русского «ей 74 года», в английском субъект «является 74-летним»).',
          '4. Местоположение в пространстве: «The financial documents are in the top drawer. Our office is in London.»',
          '5. Физические и эмоциональные состояния: «We are exhausted after the long flight. He is glad to see you.»',
        ],
        examples: [
          {
            english: 'Dr. Watson is an experienced surgeon, and he is always calm in critical situations.',
            russian: 'Доктор Ватсон — опытный хирург, и он всегда спокоен в критических ситуациях.',
            note: 'is + an experienced surgeon (профессия) и is + calm (состояние).',
          },
          {
            english: 'These ancient manuscripts are extremely valuable for historians.',
            russian: 'Эти древние рукописи чрезвычайно ценны для историков.',
            note: 'Подлежащее manuscripts во множественном числе (they) -> глагол are.',
          },
        ],
      },
      {
        title: '4. Тонкости, подводные камни и частые ошибки',
        paragraphs: [
          'Русскоязычные студенты чаще всего сталкиваются со следующими ловушками при использовании глагола To Be:',
        ],
        callout: {
          type: 'warning',
          title: 'Ошибки интерференции русского языка',
          text: '1. «I student» — пропуск глагола-связки. Правильно: «I am a student».\n2. «I have 20 years» — выражение возраста через have. Правильно: «I am 20 years old».\n3. «I am agree» — слово agree в английском является полноценным глаголом (соглашаться), а не прилагательным! Правильно: «I agree».\n4. «The weather it is fine» — дублирование подлежащего. Правильно: «The weather is fine».',
        },
      },
    ],
    exercises: {
      multipleChoice: [
        {
          id: 'mc_1_1_1',
          type: 'multiple_choice',
          question: 'The new financial director and his assistants ______ in the conference room right now.',
          options: ['is', 'are', 'am', 'be'],
          correctAnswer: 'are',
          explanation: 'Подлежащее состоит из нескольких лиц («директор и его помощники» = They), поэтому требуется форма множественного числа ARE.',
          hint: 'Определите число подлежащего: здесь несколько человек (They).',
        },
        {
          id: 'mc_1_1_2',
          type: 'multiple_choice',
          question: 'Look at the thermometer on the wall! It ______ unusually cold outside today.',
          options: ['are', 'is', 'am', 'be'],
          correctAnswer: 'is',
          explanation: 'Для местоимения 3-го лица единственного числа It (погода/окружение) используется форма IS.',
          hint: 'Местоимение It согласуется с формой is.',
        },
      ],
      fillBlank: [
        {
          id: 'fill_1_1_1',
          type: 'fill_blank',
          question: 'My best friend ______ (to be) a professional software engineer in London.',
          prompt: 'Поставьте глагол to be в правильную форму настоящего времени',
          correctAnswer: 'is',
          acceptableAnswers: ['is', '\'s'],
          explanation: 'My best friend — это 3-е лицо единственного числа (He/She), поэтому используется форма IS.',
          hint: 'Друг (он/она) -> is.',
        },
        {
          id: 'fill_1_1_2',
          type: 'fill_blank',
          question: 'We ______ (to be) completely satisfied with the quality of your customer service.',
          prompt: 'Поставьте глагол to be в форму для местоимения We',
          correctAnswer: 'are',
          acceptableAnswers: ['are', '\'re'],
          explanation: 'Для местоимения We используется форма ARE.',
          hint: 'We требует форму are.',
        },
      ],
      findMistake: [
      ],
    },
  },

  lecture_a1_1_2: {
    id: 'lecture_a1_1_2',
    topicId: 'a1_topic_1_to_be',
    subtopicId: 'a1_1_2_to_be_neg_questions',
    title: 'Глагол To Be: Отрицания, Вопросы и Краткие ответы',
    subtitle: 'Самодостаточность сильного глагола: инверсия в вопросах, отрицательные частицы и лаконичные ответы',
    readTimeMinutes: 6,
    contentSections: [
      {
        title: '1. Автономия глагола To Be: почему ему не нужны вспомогательные глаголы',
        paragraphs: [
          'В английской грамматике все глаголы делятся на слабые (обычные смысловые глаголы вроде work, live, play) и сильные. Глагол To Be является абсолютно сильным и автономным глаголом.',
          'Это означает, что для образования отрицаний и вопросов ему категорически не требуются вспомогательные глаголы вроде do, does или did. To Be самостоятельно присоединяет отрицательную частицу NOT и самостоятельно перемещается на первое место в вопросительных конструкциях.',
        ],
        callout: {
          type: 'warning',
          title: 'Категорический запрет',
          text: 'Конструкции «I don\'t am tired», «He doesn\'t is happy» или «Do you are ready?» в английском языке невозможны. Использование вспомогательного глагола DO с формами AM/IS/ARE считается грубейшей ошибкой.',
        },
      },
      {
        title: '2. Отрицательные конструкции и разговорные формы',
        paragraphs: [
          'Для образования отрицания частица NOT ставится непосредственно ПОСЛЕ формы глагола To Be:',
          '• I am not -> I\'m not (Внимание: форма amn\'t в стандартном литературном английском не существует).',
          '• He is not -> He isn\'t (или He\'s not)',
          '• She is not -> She isn\'t (или She\'s not)',
          '• It is not -> It isn\'t (или It\'s not)',
          '• We are not -> We aren\'t (или We\'re not)',
          '• You are not -> You aren\'t (или You\'re not)',
          '• They are not -> They aren\'t (или They\'re not)',
        ],
      },
      {
        title: '3. Вопросительные предложения (Общие и Специальные)',
        paragraphs: [
          'В русском языке вопрос часто формируется исключительно повышением интонации в конце предложения («Ты готов?»). В английском языке вопросительный статус предложения всегда закрепляется грамматически через инверсию — изменение порядка слов.',
          'В общем вопросе (требующем ответа «Да» или «Нет») форма глагола To Be выдвигается на самую первую позицию перед подлежащим: «Are you ready?» | «Is he at home?».',
          'Если вопрос специальный (Where, Why, Who, What, How), вопросительное слово занимает нулевое место, а сразу за ним следует глагол To Be: «Where are your keys?» | «Why is he late?».',
        ],
      },
    ],
    exercises: {
      multipleChoice: [
        {
          id: 'mc_1_2_1',
          type: 'multiple_choice',
          question: '______ your parents at home right now, or are they still at the supermarket?',
          options: ['Is', 'Are', 'Do', 'Does'],
          correctAnswer: 'Are',
          explanation: 'Подлежащее «your parents» (родители = They) — множественное число, поэтому вопрос начинается с формы ARE.',
          hint: 'Родители во множественном числе (They) -> Are.',
        },
        {
          id: 'mc_1_2_2',
          type: 'multiple_choice',
          question: 'We ______ interested in investing in unstable cryptocurrency projects.',
          options: ['don\'t', 'aren\'t', 'isn\'t', 'not are'],
          correctAnswer: 'aren\'t',
          explanation: 'С местоимением We отрицательная форма глагола To Be строится как AREN\'T (are not).',
          hint: 'We + отрицание с To Be -> aren\'t.',
        },
      ],
      fillBlank: [
        {
          id: 'fill_1_2_1',
          type: 'fill_blank',
          question: '______ (to be) your sister currently working at the central hospital?',
          prompt: 'Поставьте глагол to be в правильную вопросительную форму',
          correctAnswer: 'Is',
          acceptableAnswers: ['Is', 'is'],
          explanation: 'Подлежащее your sister (она) в единственном числе, вопрос начинается с IS.',
          hint: 'Сестра (она) -> Is.',
        },
        {
          id: 'fill_1_2_2',
          type: 'fill_blank',
          question: 'They ______ (not / to be) ready to sign the contract until their lawyer arrives.',
          prompt: 'Поставьте глагол to be в отрицательную форму',
          correctAnswer: 'aren\'t',
          acceptableAnswers: ['aren\'t', 'are not', '\'re not'],
          explanation: 'Для местоимения They отрицательная форма — AREN\'T (are not).',
          hint: 'They -> aren\'t.',
        },
      ],
      findMistake: [
      ],
    },
  },

  lecture_a1_1_3: {
    id: 'lecture_a1_1_3',
    topicId: 'a1_topic_1_to_be',
    subtopicId: 'a1_1_3_demonstratives',
    title: 'Указательные местоимения: This, That, These, Those',
    subtitle: 'Пространственная и временная ориентация: ближний и дальний план, единственное и множественное число',
    readTimeMinutes: 5,
    contentSections: [
      {
        title: '1. Концепция дистанции в английском языке',
        paragraphs: [
          'Указательные местоимения в английском языке выполняют функцию навигатора в пространстве и времени. Выбор конкретного местоимения определяется двумя жесткими параметрами: числом предметов (один или несколько) и дистанцией до них (близко или далеко).',
          'Дистанция может быть как физической (предмет в руке против предмета на другом берегу реки), так и психологической/временной (событие прямо сейчас против воспоминания из прошлого).',
        ],
        table: {
          headers: ['Дистанция', 'Единственное число (One)', 'Множественное число (Many)', 'Пример использования'],
          rows: [
            ['Близко (Here / Now)', 'THIS [ðɪs] (Этот / Эта / Это)', 'THESE [ðiːz] (Эти)', 'This book is interesting. / These books are mine.'],
            ['Далеко (There / Then)', 'THAT [ðæt] (Тот / Та / То)', 'THOSE [ðəʊz] (Те)', 'That mountain is high. / Those cars are fast.'],
          ],
        },
      },
    ],
    exercises: {
      multipleChoice: [
        {
          id: 'mc_1_3_1',
          type: 'multiple_choice',
          question: 'Look at ______ beautiful painting hanging on the far wall across the gallery.',
          options: ['that', 'this', 'these', 'those'],
          correctAnswer: 'that',
          explanation: 'Картина одна (painting) и находится далеко (far wall), поэтому используется THAT.',
          hint: 'Один предмет на дальнем расстоянии -> that.',
        },
        {
          id: 'mc_1_3_2',
          type: 'multiple_choice',
          question: 'Could you please hand me ______ documents lying right here on my desk?',
          options: ['these', 'those', 'this', 'that'],
          correctAnswer: 'these',
          explanation: 'Документы во множественном числе (documents) и лежат близко (right here), поэтому используется THESE.',
          hint: 'Множественное число вблизи -> these.',
        },
      ],
      fillBlank: [
        {
          id: 'fill_1_3_1',
          type: 'fill_blank',
          question: 'Look at ______ (that / those) birds flying high in the sky!',
          prompt: 'Выберите правильное местоимение для множественного числа птиц (birds) на расстоянии',
          correctAnswer: 'those',
          acceptableAnswers: ['those'],
          explanation: 'Птицы во множественном числе и высоко в небе, поэтому используется those.',
          hint: 'Мн. число вдалеке -> those.',
        },
        {
          id: 'fill_1_3_2',
          type: 'fill_blank',
          question: '______ (this / these) keys in my pocket belong to the garage.',
          prompt: 'Выберите форму для ключей (keys) в кармане',
          correctAnswer: 'These',
          acceptableAnswers: ['These', 'these'],
          explanation: 'Ключи во множественном числе (keys) и находятся рядом (в кармане) -> These.',
          hint: 'Мн. число рядом -> These.',
        },
      ],
      findMistake: [
      ],
    },
  },
};
