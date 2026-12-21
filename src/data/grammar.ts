/**
 * 语法基础：词性、句子成分、五大基本句型。
 *
 * 这一页不是语法教材，只解决一件事——让「语法结构」题目的解析看得懂。
 * 所以每条都按同一个模子写，并且只用大白话：
 *
 * 1. `brief`：一句话说清它是什么，不出现没解释过的术语。
 * 2. `howTo`：怎么在句子里**认出来**，这是能上手的关键。
 * 3. `example` + `marks` + `translation`：一个例句，标出谁是什么成分，配中文。
 * 4. `exam`：这条在考试里怎么用，写的是「看到什么就该选什么」。
 *
 * 写作约定：
 * - 例句一律短句，且是语法题库（data/sentences）里出现过的形态；
 * - `marks` 里给成分名加括号，不要用 Markdown 或富文本标记，渲染层只按纯文本处理；
 * - 只收「考得上」的条目，别往这里堆时态细则、词组辨析，那是别的模块的事；
 * - 词性按传统十类收全（含数词、感叹词），免得看着像漏了：数词是真考点（分数、
 *   dozens of、the + 序数词），感叹词只为「认得出、知道它不影响句子成分」。
 */

export type GrammarGroupKey = 'part' | 'member' | 'pattern'

export interface GrammarTerm {
  /** 稳定 id，展开状态按它记录 */
  id: string
  /** 中文名，如「名词」「主语」 */
  name: string
  /** 英文缩写或式子，显示成左侧小标签 */
  latin: string
  /** 一句话定义 */
  brief: string
  /** 怎么在句子里认出来 */
  howTo: string
  /** 例句（英文） */
  example: string
  /** 例句的成分标注 */
  marks: string
  /** 例句译文 */
  translation: string
  /** 考试里怎么用 */
  exam: string
}

export interface GrammarSection {
  key: GrammarGroupKey
  name: string
  desc: string
  items: GrammarTerm[]
}

export const GRAMMAR_SECTIONS: GrammarSection[] = [
  {
    key: 'part',
    name: '词性',
    desc: '一个词在句子里能扮演什么角色',
    items: [
      {
        id: 'noun',
        name: '名词',
        latin: 'n.',
        brief: '人、事物、地点、概念的名字',
        howTo: '前面能加 a / an / the，后面能加 -s 变复数，就是名词；它在句子里最常作主语、宾语和表语。',
        example: 'The teacher gave us some advice.',
        marks: 'teacher（名词）、advice（名词，不可数，没有复数形式）',
        translation: '老师给了我们一些建议。',
        exam: '常考可数与不可数：advice / information / news 不加 -s，也不能用 a 修饰。'
      },
      {
        id: 'verb',
        name: '动词',
        latin: 'v.',
        brief: '表示动作或状态，会随人称和时态变形',
        howTo: '句子里那个会变形（加 -s / -ed / -ing）的词就是动词，找到它句子结构就清楚一半。',
        example: 'She teaches English at a middle school.',
        marks: 'teaches（谓语动词，第三人称单数加 -es）',
        translation: '她在一所中学教英语。',
        exam: '一个简单句只能有一个谓语动词，第二个动词必须变成非谓语——这是语法题最常考的一条。'
      },
      {
        id: 'adjective',
        name: '形容词',
        latin: 'adj.',
        brief: '说明名词「什么样的」',
        howTo: '能同时塞进「a ___ 名词」和「名词 is ___」这两个位置。',
        example: 'He is a careful driver.',
        marks: 'careful（形容词，修饰 driver）',
        translation: '他是个细心的司机。',
        exam: '形容词只修饰名词，修饰动作要用副词：drive carefully，不是 drive careful。'
      },
      {
        id: 'numeral',
        name: '数词',
        latin: 'num.',
        brief: '表示数量（one / two）或顺序（first / second）',
        howTo: '说「几个」的是基数词，说「第几」的是序数词；序数词前面通常要加 the。',
        example: 'Two-thirds of the students in our class are girls.',
        marks: 'Two-thirds（数词，构成主语的一部分）；are 跟着 students 走',
        translation: '我们班三分之二的学生是女生。',
        exam: '分数、百分数 + of + 复数名词作主语时，谓语跟 of 后面的名词一致；dozens of / hundreds of 表泛指要加 -s，前面有具体数字时不加（two hundred students）。'
      },
      {
        id: 'adverb',
        name: '副词',
        latin: 'adv.',
        brief: '说明动作「怎么、何时、何地、到什么程度」',
        howTo: '很多以 -ly 结尾，修饰动词、形容词或整个句子；少数还能放在名词后面作定语（the words below）。',
        example: 'He drives carefully on rainy days.',
        marks: 'carefully（副词，修饰 drives）',
        translation: '雨天他开车很小心。',
        exam: '动词后面本该用副词却给了形容词，是最常见的错项，看到动词就检查这一处。'
      },
      {
        id: 'preposition',
        name: '介词',
        latin: 'prep.',
        brief: '放在名词前，表示时间、地点、方式等关系',
        howTo: '后面一定跟名词、代词或动名词，不能直接跟句子；「介词 + 宾语」合起来在句子里作定语或状语。',
        example: 'She is good at singing.',
        marks: 'at（介词）+ singing（动名词，介词后面不能用 to do）',
        translation: '她唱歌很好。',
        exam: '介词后接 doing：look forward to hearing、be used to getting。介词搭配只能背，题库里已收 20 多条。'
      },
      {
        id: 'pronoun',
        name: '代词',
        latin: 'pron.',
        brief: '代替名词，避免重复',
        howTo: 'I / you / he / it / this / some / all 这一类，能顶替一个名词的位置。',
        example: 'Tom lost his key, so he looked for it everywhere.',
        marks: 'he（主格，代 Tom 作主语）、it（宾格，代 key 作宾语）',
        translation: '汤姆把钥匙丢了，所以他到处找它。',
        exam: '主语位置用主格（I），动词和介词后面用宾格（me），选错格就是错项。'
      },
      {
        id: 'article',
        name: '冠词',
        latin: 'art.',
        brief: 'a / an / the，戴在名词前的「帽子」',
        howTo: '永远紧挨着名词，不单独使用，也不修饰动词。',
        example: 'He waited for an hour at the station.',
        marks: 'an（用在元音音素前）、the（特指那个车站）',
        translation: '他在车站等了一个小时。',
        exam: 'a / an 看读音不看字母：an hour、a university。泛指用 a/an，特指用 the。'
      },
      {
        id: 'conjunction',
        name: '连词',
        latin: 'conj.',
        brief: '连接词、短语或两个句子',
        howTo: '分两类：并列连词（and / but / or / so）连对等的两部分，从属连词（when / because / although / that / whether）把从句挂到主句上。',
        example: 'He was tired, but he kept working.',
        marks: 'but（连词，连接两个分句）',
        translation: '他累了，但还是继续工作。',
        exam: 'although 和 but、because 和 so 不能同时出现，这是最高频的错项之一。'
      },
      {
        id: 'interjection',
        name: '感叹词',
        latin: 'int.',
        brief: '表示情绪：oh / well / hey / wow',
        howTo: '单独成句或放在句首，用逗号隔开，不充当句子成分，去掉它句子照样成立。',
        example: 'Well, I think you are right.',
        marks: 'Well（感叹词，独立成分，不影响后面的主语和谓语）',
        translation: '嗯，我觉得你说得对。',
        exam: '选择题里几乎不单独考，认得出、知道它不占句子成分就行；真正考的是 what / how 引导的感叹句。'
      }
    ]
  },
  {
    key: 'member',
    name: '句子成分',
    desc: '一句话是由哪几块拼起来的',
    items: [
      {
        id: 'subject',
        name: '主语',
        latin: 'S',
        brief: '句子说的是「谁 / 什么」，动作的发出者',
        howTo: '放在谓语动词前面，回答 who / what；能当主语的有名词、代词、不定式、动名词和从句。',
        example: 'The old man in the corner is my uncle.',
        marks: 'The old man（主语）；in the corner 是定语，谓语是 is',
        translation: '角落里那位老人是我叔叔。',
        exam: '主谓一致要找真正的主语：the number of、together with 后面的部分都不算；there be 句型里 be 后面的名词才是主语（There are many customers）。'
      },
      {
        id: 'predicate',
        name: '谓语',
        latin: 'V',
        brief: '说明主语「做什么 / 是什么」，由动词充当',
        howTo: '句子里唯一那个会随时间变形的动词，有三种长相：单个动词（saw）、情态动词 + 原形（can speak）、助动词 + 动词（is talking / have seen）。',
        example: 'She has finished the report.',
        marks: 'has finished（谓语，现在完成时）',
        translation: '她已经写完了报告。',
        exam: '一个简单句只有一个谓语，出现第二个动词就必须用非谓语——12 道非谓语题全靠这一条判断。'
      },
      {
        id: 'object',
        name: '宾语',
        latin: 'O',
        brief: '动作的承受者，回答「做了什么 / 对谁做」',
        howTo: '跟在及物动词或介词后面，可以是名词、代词、不定式、动名词或从句（enjoy working / write down what he said）。',
        example: 'He bought a new bike last week.',
        marks: 'a new bike（宾语）；last week 是时间状语',
        translation: '他上周买了一辆新自行车。',
        exam: '介词宾语要用宾格或动名词：depend on it、be good at singing。'
      },
      {
        id: 'predicative',
        name: '表语',
        latin: 'P',
        brief: '在 be / look / seem 后面，说明主语的身份或状态',
        howTo: '看到「主语 + be（或 look / smell / become）+ ？」，那个问号就是表语；它多是名词或形容词，也可以是从句（That is why he came）。',
        example: 'The soup smells nice.',
        marks: 'nice（表语，形容词）；smells 是系动词',
        translation: '这汤闻起来很香。',
        exam: '系动词后接形容词不接副词：tastes good，不是 tastes well。'
      },
      {
        id: 'attributive',
        name: '定语',
        latin: 'Attr',
        brief: '修饰名词：什么样的、谁的、哪来的',
        howTo: '分前置和后置两种：单个词多在名词前（a clever boy），短语和从句要放在名词后（the girl at the door / standing there）。',
        example: 'The girl standing at the door is my sister.',
        marks: 'standing at the door（定语，修饰 the girl，放在名词后面）',
        translation: '站在门口的那个女孩是我妹妹。',
        exam: '定语从句就是「放在名词后面的一整句定语」，语法题里从句那 12 道主要考它。'
      },
      {
        id: 'adverbial',
        name: '状语',
        latin: 'Adv',
        brief: '说明时间、地点、原因、条件、方式、程度',
        howTo: '位置最灵活，句首、句中、句末都可能；去掉它句子依然成立。按作用分时间、地点、原因、目的、结果、条件、让步、方式、程度、伴随十类。',
        example: 'Because it rained, we stayed at home.',
        marks: 'Because it rained（原因状语从句）',
        translation: '因为下雨，我们待在家里。',
        exam: 'only to do、分词作状语、Not until 置句首倒装，考的都是状语，别把它当主语去找。'
      }
    ]
  },
  {
    key: 'pattern',
    name: '五大基本句型',
    desc: '所有英文句子都是这五种变出来的',
    items: [
      {
        id: 'sv',
        name: '主谓',
        latin: 'S + V',
        brief: '主语 + 不及物动词，说完就完整',
        howTo: '动词后面不需要宾语，意思已经完整；后面跟的副词、介词短语、状语从句都算状语（They talked for half an hour）。',
        example: 'Birds fly.',
        marks: 'Birds（主语）+ fly（谓语）',
        translation: '鸟会飞。',
        exam: '不及物动词不能硬加宾语：happen、arrive、rise 都是这一类，多一个宾语就是错项。'
      },
      {
        id: 'svo',
        name: '主谓宾',
        latin: 'S + V + O',
        brief: '主语 + 及物动词 + 宾语',
        howTo: '动词后面必须有一个承受动作的对象。',
        example: 'She likes music.',
        marks: 'She（主语）+ likes（谓语）+ music（宾语）',
        translation: '她喜欢音乐。',
        exam: 'adapt、impose、dispose 这类词还要再配固定介词才接得上宾语，题库里的搭配题就在考这个。'
      },
      {
        id: 'svp',
        name: '主系表',
        latin: 'S + V + P',
        brief: '主语 + 系动词 + 表语',
        howTo: '动词是 be / look / sound / smell / taste / become / seem 时，后面跟的是表语，不是宾语。',
        example: 'She is a teacher.',
        marks: 'She（主语）+ is（系动词）+ a teacher（表语）',
        translation: '她是老师。',
        exam: '系动词后面接形容词，不接副词；这一条能排掉一半的副词错项。'
      },
      {
        id: 'svoo',
        name: '主谓双宾',
        latin: 'S + V + O + O',
        brief: '动词后面跟两个宾语：给谁 + 给了什么',
        howTo: '常见动词 give / send / show / tell / offer / buy，后面能接两个名词。',
        example: 'He gave me a book.',
        marks: 'me（间接宾语，给谁）+ a book（直接宾语，给了什么）',
        translation: '他给了我一本书。',
        exam: '两个宾语换顺序要加介词：gave a book to me，介词漏掉就是错项。'
      },
      {
        id: 'svoc',
        name: '主谓宾补',
        latin: 'S + V + O + C',
        brief: '宾语后面再加一个词，补足宾语的身份或状态',
        howTo: 'make / find / keep / consider / call 后面常见，宾语和补语之间能加个「是」。',
        example: 'They made him captain.',
        marks: 'him（宾语）+ captain（宾语补足语）',
        translation: '他们选他当队长。',
        exam: 'have sth done、keep sb waiting 都是这个句型：宾语和补语是被动关系时用过去分词；find / make + it + 形容词 + to do 里 it 是形式宾语，真宾语在后面。'
      }
    ]
  }
]

/** 全部条目拍平，页面按 id 查找用 */
export const GRAMMAR_TERMS: GrammarTerm[] = GRAMMAR_SECTIONS.flatMap((section) => section.items)

/** 条目总数，首页入口上显示 */
export const GRAMMAR_TOTAL = GRAMMAR_TERMS.length

const BY_ID = new Map<string, GrammarTerm>()
GRAMMAR_TERMS.forEach((term) => BY_ID.set(term.id, term))

/** 按 id 找条目，找不到返回 undefined */
export function grammarTermById(id: string): GrammarTerm | undefined {
  return BY_ID.get(id)
}
