// Each lesson has a specific writing rubric and a different transformation.
const unit = (topic, change, ...targets) => ({ topic, change, targets });
export const units = {
  lecture_a1_2_1: unit('Present Simple affirmative, third person spelling -s/-es/-ies and has', 'change I or they to a named person or vice versa', 'глагол с I или we', 'глагол с he или she'),
  lecture_a1_2_2: unit('Present Simple with do/does, negatives and questions', 'make a question or negative from a positive statement', 'вопрос с do', 'вопрос с does', 'отрицание с do not или does not'),
  lecture_a1_2_3: unit('Position of frequency adverbs before ordinary verbs and after be', 'insert the given frequency adverb in its usual neutral position', 'наречие частоты перед глаголом действия', 'наречие частоты после am, is или are'),
  lecture_a1_3_1: unit('Count and noncount nouns, a/an, some, units of measure', 'use a specified unit and adjust number', 'исчисляемое слово с a или an', 'неисчисляемое слово с some'),
  lecture_a1_3_2: unit('Regular and irregular plural nouns', 'change number and adjust the verb and determiner', 'обычное множественное число', 'исключение во множественном числе'),
  lecture_a1_3_3: unit('A/an, the and zero article (write — for no article). Establish context for definiteness.', 'turn first mention into specific second mention or general plural', 'первое упоминание с a или an', 'повторное упоминание с the', 'множественное число в общем смысле без артикля'),
  lecture_a1_4_1: unit('Personal subject vs object pronouns', 'replace a named person or group with the right pronoun', 'личное местоимение в роли подлежащего', 'объектное местоимение'),
  lecture_a1_4_2: unit('Possessive determiners vs independent possessive pronouns', 'replace a repeated noun phrase with a possessive pronoun', 'притяжательная форма перед существительным', 'самостоятельная форма mine, yours, his, hers, ours или theirs'),
  lecture_a1_4_3: unit('Possessive apostrophes with a singular owner and plural owners', 'replace an of-phrase with a possessive', 'принадлежность одному человеку через ’s', 'принадлежность группе через s’ или нерегулярное множественное число с ’s'),
  lecture_a1_5_1: unit('Time prepositions in, on, at. Avoid regional variants.', 'replace time expression and adjust preposition', 'at с точным временем', 'on с днём недели', 'in с месяцем или частью дня'),
  lecture_a1_5_2: unit('Location in, on and at. Give context that specifies surface, enclosure or meeting point.', 'replace place and adjust preposition to the given context', 'in внутри', 'on на поверхности', 'at у точки встречи'),
  lecture_a1_5_3: unit('Fixed phrases at home, at work, at night, by bus, on foot, on a train', 'change destination, mode of transport or time as instructed', 'место с at home или at work', 'способ передвижения с by или on foot'),
  lecture_a1_6_1: unit('There is and there are. Include questions and negatives.', 'change number, form a question or negate', 'there is в утверждении', 'there are в утверждении', 'вопрос Is there или Are there'),
  lecture_a1_6_2: unit('Some, any and no with explicit positive or negative intent', 'rewrite not any with no or vice versa', 'утверждение с some', 'вопрос с any', 'отрицание с no'),
  lecture_a1_6_3: unit('Much, many, a few, a little, a lot of. Explicitly specify quantity.', 'change count to noncount noun and adjust quantity expression', 'a few с исчисляемым словом', 'a little с неисчисляемым словом', 'вопрос с how much или how many'),
  lecture_a1_7_1: unit('Can, cannot and polite requests with can', 'make a request or negative from a statement', 'умение с can', 'ограничение с cannot или can’t', 'просьба с Can you'),
  lecture_a1_7_2: unit('Must and must not for rules. State intention clearly.', 'rewrite an imperative as an obligation or prohibition', 'обязанность с must', 'запрет с must not или mustn’t'),
  lecture_a1_7_3: unit('Must, have to, has to, do not have to. Explicitly prescribe the form when both are possible.', 'express obligation with have to or remove necessity', 'обязанность с have to или has to', 'отсутствие необходимости с don’t или doesn’t have to', 'запрет с mustn’t или must not'),
  lecture_a1_8_1: unit('Past simple of be, was/were', 'put a present sentence in the past', 'was в единственном числе', 'were с we или they', 'вопрос с was или were'),
  lecture_a1_8_2: unit('Past Simple positive regular and irregular verbs', 'move a habit to yesterday', 'правильный глагол в прошедшем времени', 'неправильный глагол в прошедшем времени'),
  lecture_a1_8_3: unit('Past Simple with did in negatives and questions', 'turn a past statement into a question or negative', 'вопрос с did', 'отрицание с did not или didn’t'),
  lecture_a1_8_4: unit('Common irregular verbs. Focus on past simple V2. Never require perfect tense in writing.', 'change a base form to past or restore base form after did', 'форма went или came', 'форма saw или met', 'форма took или gave'),
  lecture_a1_9_1: unit('Present Continuous affirmative for current actions, spelling of -ing', 'change a routine into an action happening now', 'I am с глаголом на -ing', 'is с глаголом на -ing', 'are с глаголом на -ing'),
  lecture_a1_9_2: unit('Present Continuous yes/no questions and negatives', 'turn an ongoing action into a question or negative', 'вопрос с is или are и глаголом на -ing', 'отрицание с not и глаголом на -ing'),
  lecture_a1_9_3: unit('Present Simple habits vs Present Continuous actions now. Include clear time markers.', 'switch from usually to right now or vice versa', 'привычка в Present Simple', 'действие сейчас в Present Continuous'),
};

export function writingRule(unit) {
  return 'Используйте каждую конструкцию хотя бы один раз — ' + unit.targets.join(' • ') + '.';
}
