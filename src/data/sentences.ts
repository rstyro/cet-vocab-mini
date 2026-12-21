/**
 * 句子认词题库。
 *
 * 单词卡只能练到「看到词想起中文」，而四六级阅读丢分主要丢在
 * 「词都认识、句子还是没读懂」和「同义替换认不出来」。这一整套题
 * 就是把词放回句子里，考四类真实考点：
 *
 * - collocation 固定搭配：adapt to / dispose of / impose on，介词错一个就废
 * - synonym     近义替换：语境说「足够」，选项里给 adequate / abundant / accurate
 * - confusable  易混词：affect/effect、principal/principle、raise/rise
 * - context     熟词僻义：address 当「讲话」、figure 当「认为」、last 当「持续」
 * - phrase      词块搭配：account for / in terms of / take advantage of，
 *               空里填的是整个短语而不是一个词，四个选项都是同结构的短语
 * - grammar     语法结构：非谓语 / 从句 / 时态语态 / 虚拟 / 倒装 / 一致 / 比较级，
 *               四个选项是同一个语法槽位的不同形式，靠句法规则排除
 *
 * 约定：
 * 1. `sentence` 里空缺处统一写 `___`（三个下划线），渲染层据此切分。
 * 2. `options[answer]` 必须与 `file` 在词库里的词形完全一致——答错时要把
 *    这个词写进记忆盒和错词本，对不上就没有学习记录。
 *    phrase 类是例外：答案是多词短语，用 `blank` 写出完整填空内容，
 *    `file` 指向短语里的锚点词（account for 记到 account），
 *    记忆盒仍然有地方落，解析卡则只显示短语本身，不显示锚点词的释义。
 * 3. 干扰项只要「语法上能塞进去、意思不对」，不必是词库里的词；
 *    四个选项必须在句法上都能填，避免靠词性就能猜出答案。
 * 4. 句子统一用一般现在时或 will + 动词原形，免得考成时态变形。
 * 5. phrase 类的四个选项必须同结构（V + prep / prep + n + prep），
 *    否则一眼就能靠搭配形状排除，等于没考。
 * 6. grammar 类不指向任何单词：不写 `file`，`blank` 存正确形式（可能是
 *    分词、助动词组合或从句连接词）。它不写记忆盒，只进错题本；
 *    也因此第 4 条对它不适用——时态本身就是考点，句子里必须有各种时间。
 */

export type SentenceTag =
  | 'collocation'
  | 'synonym'
  | 'confusable'
  | 'context'
  | 'phrase'
  | 'grammar'

export interface SentenceItem {
  /** 稳定 id，错题本按它记录答错的是哪一题 */
  id: string
  /**
   * 正确词对应的词库文件名，用于写记忆盒。
   * 只有 grammar 类没有这个字段（答案不是单词，词库里也没有对应音频）。
   */
  file?: string
  /** 题干，空缺处为 ___ */
  sentence: string
  /** 四个候选词 */
  options: string[]
  /** 正确项下标 */
  answer: number
  /** 题干译文，答完展示 */
  translation: string
  /** 一句话考点解析 */
  note: string
  /**
   * 空里该填的完整内容，phrase 与 grammar 类必须写。
   * 缺省时填空内容就是 `file` 在词库里的词形，单词题不必写这个字段。
   */
  blank?: string
  tag: SentenceTag
}

/** 考点标签文案 */
export const SENTENCE_TAG_TEXT: Record<SentenceTag, string> = {
  collocation: '固定搭配',
  synonym: '近义替换',
  confusable: '易混词',
  context: '熟词僻义',
  phrase: '词块搭配',
  grammar: '语法结构'
}

export const SENTENCE_ITEMS: SentenceItem[] = [
  /* ---------------- 固定搭配 ---------------- */
  {
    id: 's01',
    file: 'adapt.mp3',
    sentence: 'Children usually ___ to a new school faster than adults.',
    options: ['adapt', 'adopt', 'attend', 'attract'],
    answer: 0,
    translation: '孩子适应新学校通常比大人快。',
    note: 'adapt to 适应；adopt 是「收养、采纳」，后面不接 to。',
    tag: 'collocation'
  },
  {
    id: 's02',
    file: 'rely.mp3',
    sentence: 'You can ___ on her to keep the secret.',
    options: ['rely', 'relax', 'relieve', 'release'],
    answer: 0,
    translation: '你可以指望她保守这个秘密。',
    note: 'rely on 依靠、指望；relieve 是「减轻」，别混。',
    tag: 'collocation'
  },
  {
    id: 's03',
    file: 'cope.mp3',
    sentence: 'Small shops find it hard to ___ with rising rents.',
    options: ['cope', 'hope', 'copy', 'operate'],
    answer: 0,
    translation: '小店很难应付不断上涨的房租。',
    note: 'cope with 应付、处理，阅读里高频出现。',
    tag: 'collocation'
  },
  {
    id: 's04',
    file: 'dispose.mp3',
    sentence: 'Please ___ of your rubbish in the bins provided.',
    options: ['dispose', 'display', 'distribute', 'dispute'],
    answer: 0,
    translation: '请把垃圾丢进提供的垃圾桶。',
    note: 'dispose of 处理掉；display 是「展示」，没有 of 搭配。',
    tag: 'collocation'
  },
  {
    id: 's05',
    file: 'attach.mp3',
    sentence: 'Please ___ a recent photo to your application form.',
    options: ['attach', 'attack', 'attract', 'attend'],
    answer: 0,
    translation: '请在申请表上附一张近期照片。',
    note: 'attach A to B，把 A 附到 B 上。',
    tag: 'collocation'
  },
  {
    id: 's06',
    file: 'interfere.mp3',
    sentence: "Don't ___ with other people's private affairs.",
    options: ['interfere', 'interpret', 'interview', 'interrupt'],
    answer: 0,
    translation: '不要干涉别人的私事。',
    note: 'interfere with 干涉、妨碍；interpret 是「解释、口译」。',
    tag: 'collocation'
  },
  {
    id: 's07',
    file: 'impose.mp3',
    sentence: 'The government decided to ___ a new tax on tobacco.',
    options: ['impose', 'expose', 'compose', 'oppose'],
    answer: 0,
    translation: '政府决定对烟草征收一项新税。',
    note: 'impose sth on sb，把……强加于。',
    tag: 'collocation'
  },
  {
    id: 's08',
    file: 'prohibit.mp3',
    sentence: 'The new rule will ___ smoking in all offices.',
    options: ['prohibit', 'permit', 'promote', 'protest'],
    answer: 0,
    translation: '新规定将禁止在所有办公室吸烟。',
    note: 'prohibit doing sth 禁止做某事；permit 意思正好相反。',
    tag: 'collocation'
  },
  {
    id: 's09',
    file: 'substitute.mp3',
    sentence: 'You can ___ honey for sugar in this recipe.',
    options: ['substitute', 'constitute', 'subtract', 'submit'],
    answer: 0,
    translation: '这个配方里你可以用蜂蜜代替糖。',
    note: 'substitute A for B，用 A 代替 B；别和 constitute「构成」混。',
    tag: 'collocation'
  },
  {
    id: 's10',
    file: 'aware.mp3',
    sentence: 'She was not ___ of the danger ahead.',
    options: ['aware', 'awake', 'awful', 'awkward'],
    answer: 0,
    translation: '她没有意识到前方的危险。',
    note: 'be aware of 意识到；awake 是「醒着的」。',
    tag: 'collocation'
  },
  {
    id: 's11',
    file: 'essential.mp3',
    sentence: 'Water is ___ to all forms of life.',
    options: ['essential', 'optional', 'occasional', 'official'],
    answer: 0,
    translation: '水对一切生命形式都必不可少。',
    note: 'be essential to 对……必不可少，写作里好用的替换词。',
    tag: 'collocation'
  },
  {
    id: 's12',
    file: 'abundant.mp3',
    sentence: 'The region is ___ in natural resources.',
    options: ['abundant', 'absent', 'absolute', 'abnormal'],
    answer: 0,
    translation: '这个地区自然资源丰富。',
    note: 'be abundant in 富于、盛产；absent 是「缺席的」。',
    tag: 'collocation'
  },
  {
    id: 's13',
    file: 'adequate.mp3',
    sentence: 'The room is ___ for two people, but not for four.',
    options: ['adequate', 'accurate', 'abundant', 'absolute'],
    answer: 0,
    translation: '这房间住两个人够用，四个人就不行了。',
    note: 'adequate for 足够……使用；accurate 是「准确的」。',
    tag: 'collocation'
  },
  {
    id: 's14',
    file: 'sensitive.mp3',
    sentence: 'Her skin is very ___ to strong sunlight.',
    options: ['sensitive', 'sensible', 'positive', 'passive'],
    answer: 0,
    translation: '她的皮肤对强烈的阳光很敏感。',
    note: 'be sensitive to 对……敏感；sensible 是「明智的」。',
    tag: 'confusable'
  },
  {
    id: 's15',
    file: 'distinguish.mp3',
    sentence: 'It is hard to ___ between the twins.',
    options: ['distinguish', 'distribute', 'disturb', 'display'],
    answer: 0,
    translation: '很难分辨这对双胞胎。',
    note: 'distinguish between A and B 区分两者。',
    tag: 'collocation'
  },
  {
    id: 's16',
    file: 'restrict.mp3',
    sentence: 'The new policy will ___ the number of cars in the city centre.',
    options: ['restrict', 'restrain', 'remain', 'resist'],
    answer: 0,
    translation: '新政策将限制市中心汽车的数量。',
    note: 'restrict 限制范围或数量；restrain 是抑制情绪、克制动作（restrain oneself）。',
    tag: 'confusable'
  },

  /* ---------------- 近义替换 ---------------- */
  {
    id: 's17',
    file: 'reluctant.mp3',
    sentence: 'He was ___ to admit that he had made a mistake.',
    options: ['reluctant', 'reliable', 'relevant', 'remarkable'],
    answer: 0,
    translation: '他不愿意承认自己犯了错。',
    note: 'be reluctant to do 不愿做，阅读里常替换 unwilling。',
    tag: 'synonym'
  },
  {
    id: 's18',
    file: 'inevitable.mp3',
    sentence: 'With so little practice, defeat was ___.',
    options: ['inevitable', 'invisible', 'individual', 'inferior'],
    answer: 0,
    translation: '练得这么少，失败是不可避免的。',
    note: 'inevitable = certain to happen，写作替换 unavoidable。',
    tag: 'synonym'
  },
  {
    id: 's19',
    file: 'temporary.mp3',
    sentence: "This is only a ___ job; I'll look for something permanent later.",
    options: ['temporary', 'tedious', 'tender', 'tremendous'],
    answer: 0,
    translation: '这只是份临时工作，之后我会找长期的。',
    note: 'temporary 与 permanent 成对，是反义线索题的常客。',
    tag: 'synonym'
  },
  {
    id: 's20',
    file: 'severe.mp3',
    sentence: 'The city is facing a ___ shortage of water.',
    options: ['severe', 'secure', 'sincere', 'stable'],
    answer: 0,
    translation: '这座城市面临严重缺水。',
    note: 'severe 严重的，常修饰 shortage / damage / weather。',
    tag: 'synonym'
  },
  {
    id: 's21',
    file: 'flexible.mp3',
    sentence: 'Our working hours are ___ — you can start any time before ten.',
    options: ['flexible', 'fluent', 'formal', 'fatal'],
    answer: 0,
    translation: '我们的工作时间很灵活，十点前随时可以开始。',
    note: '破折号后面就是解释，这就是阅读里的「同义复现」。',
    tag: 'synonym'
  },
  {
    id: 's22',
    file: 'modest.mp3',
    sentence: 'Despite his success, he remains ___ about his achievements.',
    options: ['modest', 'modern', 'massive', 'mature'],
    answer: 0,
    translation: '尽管很成功，他对自己的成就仍然很谦虚。',
    note: 'modest 谦虚的；也常考「不大的」这一义：a modest income。',
    tag: 'synonym'
  },
  {
    id: 's23',
    file: 'optimistic.mp3',
    sentence: 'She stays ___ about her chances of passing the exam.',
    options: ['optimistic', 'optional', 'oral', 'ordinary'],
    answer: 0,
    translation: '她对通过考试的机会保持乐观。',
    note: 'be optimistic about 对……乐观，反义 pessimistic。',
    tag: 'synonym'
  },
  {
    id: 's24',
    file: 'reliable.mp3',
    sentence: 'We need a ___ supplier who never misses a deadline.',
    options: ['reliable', 'reluctant', 'relevant', 'remote'],
    answer: 0,
    translation: '我们需要一个从不误期的可靠供应商。',
    note: '后半句「从不误期」就是在给 reliable 下定义。',
    tag: 'synonym'
  },
  {
    id: 's25',
    file: 'prominent.mp3',
    sentence: 'He played a ___ role in the negotiations.',
    options: ['prominent', 'permanent', 'possible', 'portable'],
    answer: 0,
    translation: '他在谈判中起了重要作用。',
    note: 'play a prominent role 扮演重要角色，写作可替换 important。',
    tag: 'synonym'
  },
  {
    id: 's26',
    file: 'outstanding.mp3',
    sentence: 'Her performance was ___ — the best I have seen this year.',
    options: ['outstanding', 'outgoing', 'outdoor', 'outer'],
    answer: 0,
    translation: '她的表演非常出色，是我今年看过最好的。',
    note: '破折号后的 the best 直接给了提示。',
    tag: 'synonym'
  },
  {
    id: 's27',
    file: 'available.mp3',
    sentence: 'Tickets are still ___ at the box office.',
    options: ['available', 'avoidable', 'acceptable', 'advisable'],
    answer: 0,
    translation: '售票处仍有票。',
    note: 'available 可获得的，是「还有」的书面说法。',
    tag: 'synonym'
  },
  {
    id: 's28',
    file: 'efficient.mp3',
    sentence: 'The new filing system is far more ___ — it saves us two hours a day.',
    options: ['efficient', 'sufficient', 'confident', 'obedient'],
    answer: 0,
    translation: '新的归档系统效率高得多，每天给我们省两小时。',
    note: 'efficient 高效的；sufficient 是「充足的」，拼写像但意思不同。',
    tag: 'confusable'
  },
  {
    id: 's29',
    file: 'private.mp3',
    sentence: 'She never talks about her ___ life at work.',
    options: ['private', 'public', 'polite', 'plain'],
    answer: 0,
    translation: '她在单位从不谈自己的私生活。',
    note: 'private life 私生活，与 public 相对。',
    tag: 'synonym'
  },
  {
    id: 's30',
    file: 'maintain.mp3',
    sentence: 'It is hard to ___ such a large house on one salary.',
    options: ['maintain', 'remain', 'obtain', 'contain'],
    answer: 0,
    translation: '靠一份工资维持这么大一栋房子很难。',
    note: 'maintain 维持、保养；remain 是不及物动词，不能带宾语。',
    tag: 'confusable'
  },
  {
    id: 's31',
    file: 'promote.mp3',
    sentence: 'The campaign aims to ___ healthier eating habits.',
    options: ['promote', 'prohibit', 'propose', 'protest'],
    answer: 0,
    translation: '这项运动旨在推广更健康的饮食习惯。',
    note: 'promote 促进、推广，也可指「升职」。',
    tag: 'context'
  },
  {
    id: 's32',
    file: 'neglect.mp3',
    sentence: 'Do not ___ small problems; they grow fast.',
    options: ['neglect', 'notice', 'negotiate', 'narrow'],
    answer: 0,
    translation: '别忽视小问题，它们长得很快。',
    note: 'neglect 忽视（该做而没做），比 ignore 多一层「失职」。',
    tag: 'context'
  },

  /* ---------------- 易混词 ---------------- */
  {
    id: 's33',
    file: 'affect.mp3',
    sentence: 'The bad weather will ___ the flight schedule.',
    options: ['affect', 'effect', 'effort', 'afford'],
    answer: 0,
    translation: '恶劣天气会影响航班时刻。',
    note: 'affect 动词「影响」；effect 通常作名词「效果」。',
    tag: 'confusable'
  },
  {
    id: 's34',
    file: 'principal.mp3',
    sentence: 'The ___ reason for his failure was lack of preparation.',
    options: ['principal', 'principle', 'prince', 'print'],
    answer: 0,
    translation: '他失败的主要原因是准备不足。',
    note: 'principal 形容词「主要的」；principle 名词「原则」。',
    tag: 'confusable'
  },
  {
    id: 's35',
    file: 'raise.mp3',
    sentence: 'The school plans to ___ money for a new library.',
    options: ['raise', 'rise', 'arise', 'arouse'],
    answer: 0,
    translation: '学校打算为新图书馆筹款。',
    note: 'raise 及物；rise / arise 不及物，后面不能直接跟宾语。',
    tag: 'confusable'
  },
  {
    id: 's36',
    file: 'preserve.mp3',
    sentence: 'We must ___ these old buildings for future generations.',
    options: ['preserve', 'reserve', 'observe', 'deserve'],
    answer: 0,
    translation: '我们必须为后代保护这些老建筑。',
    note: 'preserve 保护保存；reserve 是「预订、保留」。',
    tag: 'confusable'
  },
  {
    id: 's37',
    file: 'observe.mp3',
    sentence: "Scientists continue to ___ the birds' migration.",
    options: ['observe', 'deserve', 'preserve', 'reserve'],
    answer: 0,
    translation: '科学家继续观察这些鸟的迁徙。',
    note: 'observe 观察；另一常用义是「遵守」：observe the rules。',
    tag: 'context'
  },
  {
    id: 's38',
    file: 'acquire.mp3',
    sentence: 'It takes years to ___ fluency in a foreign language.',
    options: ['acquire', 'require', 'inquire', 'enquire'],
    answer: 0,
    translation: '要花好几年才能熟练掌握一门外语。',
    note: 'acquire 获得（能力、习惯）；require 需要。',
    tag: 'confusable'
  },
  {
    id: 's39',
    file: 'expand.mp3',
    sentence: 'The company plans to ___ into overseas markets.',
    options: ['expand', 'expend', 'expect', 'explain'],
    answer: 0,
    translation: '公司计划向海外市场扩张。',
    note: 'expand 扩大；expend 花费，只差一个字母。',
    tag: 'confusable'
  },
  {
    id: 's40',
    file: 'sensible.mp3',
    sentence: 'It was ___ of you to bring an umbrella.',
    options: ['sensible', 'sensitive', 'separate', 'peaceful'],
    answer: 0,
    translation: '你带伞来真是明智。',
    note: 'It is sensible of sb to do，夸人做事明智；sensitive 是敏感。',
    tag: 'confusable'
  },
  {
    id: 's41',
    file: 'adopt.mp3',
    sentence: 'The committee decided to ___ the new proposal.',
    options: ['adopt', 'adapt', 'admit', 'admire'],
    answer: 0,
    translation: '委员会决定采纳这项新提案。',
    note: 'adopt 采纳、收养；adapt 是改编、适应。',
    tag: 'confusable'
  },
  {
    id: 's42',
    file: 'consume.mp3',
    sentence: 'This old heater will ___ a lot of electricity.',
    options: ['consume', 'assume', 'resume', 'presume'],
    answer: 0,
    translation: '这台旧取暖器很费电。',
    note: 'consume 消耗；assume 假定，resume 恢复。',
    tag: 'confusable'
  },
  {
    id: 's43',
    file: 'conservation.mp3',
    sentence: 'Wildlife ___ depends on protecting natural habitats.',
    options: ['conservation', 'conversation', 'conservative', 'consideration'],
    answer: 0,
    translation: '野生动物保护有赖于保护自然栖息地。',
    note: 'conservation 保护（名词）；conversation 对话，拼写极易混。',
    tag: 'confusable'
  },
  {
    id: 's44',
    file: 'approve.mp3',
    sentence: 'The board is expected to ___ the budget next week.',
    options: ['approve', 'improve', 'prove', 'remove'],
    answer: 0,
    translation: '董事会预计下周批准这份预算。',
    note: 'approve 批准；improve 改善。',
    tag: 'confusable'
  },
  {
    id: 's45',
    file: 'reject.mp3',
    sentence: 'The editor decided to ___ his manuscript.',
    options: ['reject', 'reflect', 'receive', 'reduce'],
    answer: 0,
    translation: '编辑决定退掉他的稿子。',
    note: 'reject 拒绝接受；receive 是「收到」，态度完全不同。',
    tag: 'confusable'
  },
  {
    id: 's46',
    file: 'commit.mp3',
    sentence: 'She did not want to ___ herself to a final answer.',
    options: ['commit', 'submit', 'permit', 'omit'],
    answer: 0,
    translation: '她不想把话说定。',
    note: 'commit oneself to 承诺、致力于；commit 另有「犯错」义。',
    tag: 'context'
  },

  /* ---------------- 熟词僻义 ---------------- */
  {
    id: 's47',
    file: 'address.mp3',
    sentence: 'The mayor will ___ the crowd at noon.',
    options: ['address', 'assess', 'assist', 'assume'],
    answer: 0,
    translation: '市长将在中午向人群讲话。',
    note: 'address 不只是「地址」，作动词有「向……讲话」「处理」。',
    tag: 'context'
  },
  {
    id: 's48',
    file: 'book.mp3',
    sentence: "I'd like to ___ a table for two at seven.",
    options: ['book', 'look', 'cook', 'take'],
    answer: 0,
    translation: '我想订一张七点的两人桌。',
    note: 'book 作动词是「预订」，和 reserve 同义。',
    tag: 'context'
  },
  {
    id: 's49',
    file: 'last.mp3',
    sentence: 'The meeting will ___ about three hours.',
    options: ['last', 'lost', 'less', 'late'],
    answer: 0,
    translation: '会议将持续约三个小时。',
    note: 'last 作动词是「持续」，阅读里出现频率极高。',
    tag: 'context'
  },
  {
    id: 's50',
    file: 'figure.mp3',
    sentence: 'I ___ the meeting will end before noon.',
    options: ['figure', 'finish', 'follow', 'fill'],
    answer: 0,
    translation: '我估摸会议中午前能结束。',
    note: 'figure 口语里是「认为、估计」；另有名词「数字、人物」。',
    tag: 'context'
  },
  {
    id: 's51',
    file: 'treat.mp3',
    sentence: 'Let me ___ you to dinner tonight.',
    options: ['treat', 'trust', 'trick', 'trace'],
    answer: 0,
    translation: '今晚我请你吃饭。',
    note: 'treat sb to sth 请客；treat 另有「对待、治疗」。',
    tag: 'context'
  },
  {
    id: 's52',
    file: 'issue.mp3',
    sentence: 'The company will ___ a statement denying the rumor.',
    options: ['issue', 'insist', 'insert', 'invite'],
    answer: 0,
    translation: '公司将发布声明否认这一传言。',
    note: 'issue 作动词是「发布、发行」；作名词是「问题」。',
    tag: 'context'
  },
  {
    id: 's53',
    file: 'matter.mp3',
    sentence: "It doesn't ___ whether we start now or later.",
    options: ['matter', 'master', 'manner', 'market'],
    answer: 0,
    translation: '现在开始还是晚点开始都无所谓。',
    note: 'matter 作动词是「要紧」；manner 是「方式」，别混。',
    tag: 'context'
  },
  {
    id: 's54',
    file: 'spare.mp3',
    sentence: 'Can you ___ a few minutes to look at this report?',
    options: ['spare', 'spend', 'split', 'spark'],
    answer: 0,
    translation: '能抽几分钟看看这份报告吗？',
    note: 'spare 抽出（时间）；spare time 是「业余时间」。',
    tag: 'context'
  },
  {
    id: 's55',
    file: 'hold.mp3',
    sentence: 'The hall can ___ up to five hundred people.',
    options: ['hold', 'hide', 'hire', 'hate'],
    answer: 0,
    translation: '这个大厅能容纳五百人。',
    note: 'hold 有「容纳」义，同义替换 seat / accommodate。',
    tag: 'context'
  },
  {
    id: 's56',
    file: 'cost.mp3',
    sentence: 'The delay ___ us two days.',
    options: ['cost', 'cast', 'case', 'cause'],
    answer: 0,
    translation: '这次延误让我们损失了两天。',
    note: 'cost 过去式仍是 cost；cost sb sth 使某人付出代价。',
    tag: 'context'
  },
  {
    id: 's57',
    file: 'board.mp3',
    sentence: 'Passengers should ___ the train ten minutes before departure.',
    options: ['board', 'border', 'broad', 'abroad'],
    answer: 0,
    translation: '乘客应在开车前十分钟上车。',
    note: 'board 作动词是「上车/船/飞机」；abroad 是副词「在国外」。',
    tag: 'context'
  },
  {
    id: 's58',
    file: 'reveal.mp3',
    sentence: 'The report will ___ the truth behind the delay.',
    options: ['reveal', 'revise', 'remain', 'reserve'],
    answer: 0,
    translation: '这份报告将揭示延误背后的真相。',
    note: 'reveal 揭示，阅读同义替换 show / disclose。',
    tag: 'context'
  },
  {
    id: 's59',
    file: 'encounter.mp3',
    sentence: 'Travelers may ___ delays at the border.',
    options: ['encounter', 'encourage', 'enclose', 'enforce'],
    answer: 0,
    translation: '旅客可能会在边境遇到延误。',
    note: 'encounter 遭遇（问题、困难），比 meet 正式。',
    tag: 'context'
  },
  {
    id: 's60',
    file: 'emphasize.mp3',
    sentence: 'The teacher will ___ the importance of daily reading.',
    options: ['emphasize', 'criticize', 'apologize', 'realize'],
    answer: 0,
    translation: '老师会强调每天阅读的重要性。',
    note: 'emphasize 强调，名词 emphasis；写作常用。',
    tag: 'context'
  },
  {
    id: 's61',
    file: 'estimate.mp3',
    sentence: 'Engineers ___ that the bridge will take two years to build.',
    options: ['estimate', 'evaluate', 'establish', 'eliminate'],
    answer: 0,
    translation: '工程师估计这座桥要建两年。',
    note: 'estimate 估计数量/时间；evaluate 是「评估价值」。',
    tag: 'confusable'
  },
  {
    id: 's62',
    file: 'disturb.mp3',
    sentence: 'Please do not ___ him while he is working.',
    options: ['disturb', 'distribute', 'display', 'dismiss'],
    answer: 0,
    translation: '他工作时请不要打扰他。',
    note: 'disturb 打扰；distribute 分发，前缀像但意思远。',
    tag: 'context'
  },
  {
    id: 's63',
    file: 'delay.mp3',
    sentence: 'Heavy snow may ___ all flights this evening.',
    options: ['delay', 'decay', 'delete', 'deliver'],
    answer: 0,
    translation: '大雪可能使今晚所有航班延误。',
    note: 'delay 推迟、延误；decay 是「腐烂」。',
    tag: 'context'
  },
  {
    id: 's64',
    file: 'reinforce.mp3',
    sentence: 'The results ___ our belief that the method works.',
    options: ['reinforce', 'reflect', 'reduce', 'refuse'],
    answer: 0,
    translation: '结果强化了我们对该方法有效的信心。',
    note: 'reinforce 加强（观点、结构），同义 strengthen。',
    tag: 'synonym'
  },

  /* ---------------- 第二批：高频词搭配与语境（A–F） ---------------- */
  {
    id: 's65',
    file: 'appeal.mp3',
    sentence: 'The new design will ___ to younger buyers.',
    options: ['appeal', 'apply', 'appear', 'approve'],
    answer: 0,
    translation: '新设计对年轻买家会有吸引力。',
    note: 'appeal to 对……有吸引力；apply to 是「适用于」。',
    tag: 'collocation'
  },
  {
    id: 's66',
    file: 'appreciate.mp3',
    sentence: 'I really ___ your help with the report.',
    options: ['appreciate', 'approach', 'approve', 'apologize'],
    answer: 0,
    translation: '非常感谢你帮我弄这份报告。',
    note: 'appreciate 感激、欣赏，后面直接接宾语，不说 appreciate for。',
    tag: 'collocation'
  },
  {
    id: 's67',
    file: 'approach.mp3',
    sentence: 'We need a new ___ to the problem.',
    options: ['approach', 'attempt', 'access', 'arrival'],
    answer: 0,
    translation: '这个问题我们得换个新思路。',
    note: 'approach to 解决……的方法；access to 是「进入、使用」。',
    tag: 'collocation'
  },
  {
    id: 's68',
    file: 'appropriate.mp3',
    sentence: 'Jeans are not ___ for a job interview.',
    options: ['appropriate', 'approximate', 'adequate', 'apparent'],
    answer: 0,
    translation: '牛仔裤不适合面试穿。',
    note: 'be appropriate for 适合某场合；approximate 是「大约的」。',
    tag: 'collocation'
  },
  {
    id: 's69',
    file: 'appoint.mp3',
    sentence: 'The board will ___ a new director next month.',
    options: ['appoint', 'appeal', 'apply', 'appear'],
    answer: 0,
    translation: '董事会下个月将任命一位新董事。',
    note: 'appoint sb as/to 任命某人为……。',
    tag: 'collocation'
  },
  {
    id: 's70',
    file: 'authority.mp3',
    sentence: 'The local ___ has banned the sale of fireworks.',
    options: ['authority', 'author', 'authentic', 'automatic'],
    answer: 0,
    translation: '当地主管部门已禁止销售烟花。',
    note: 'authority 当局（可数，常用复数 the authorities）；author 是「作者」。',
    tag: 'context'
  },
  {
    id: 's71',
    file: 'assume.mp3',
    sentence: 'She will ___ full responsibility for the mistake.',
    options: ['assume', 'consume', 'resume', 'presume'],
    answer: 0,
    translation: '她将为这个错误承担全部责任。',
    note: 'assume responsibility 承担责任；assume 另有「假定」义，consume 消耗、resume 恢复。',
    tag: 'confusable'
  },
  {
    id: 's72',
    file: 'attitude.mp3',
    sentence: 'Her ___ towards work has changed a lot.',
    options: ['attitude', 'altitude', 'attribute', 'aptitude'],
    answer: 0,
    translation: '她对工作的态度变了很多。',
    note: 'attitude 态度；altitude 高度，attribute 是「属性、归因」。',
    tag: 'confusable'
  },
  {
    id: 's73',
    file: 'barrier.mp3',
    sentence: 'Language can be a ___ to communication.',
    options: ['barrier', 'border', 'burden', 'bargain'],
    answer: 0,
    translation: '语言可能成为沟通的障碍。',
    note: 'barrier to 障碍；border 是「国界、边界」。',
    tag: 'collocation'
  },
  {
    id: 's74',
    file: 'benefit.mp3',
    sentence: 'The new policy will bring lasting ___ to rural families, raising their income by a third.',
    options: ['benefit', 'budget', 'burden', 'belief'],
    answer: 0,
    translation: '新政策会给农村家庭带来长久的好处，使他们的收入提高三分之一。',
    note: 'benefit 好处、利益；burden 是「负担」，意思正好相反。',
    tag: 'synonym'
  },
  {
    id: 's75',
    file: 'burden.mp3',
    sentence: 'Heavy taxes are a ___ on small businesses.',
    options: ['burden', 'barrier', 'bundle', 'bureau'],
    answer: 0,
    translation: '重税对小企业是负担。',
    note: 'a burden on 对……是负担；bundle 是「一捆」。',
    tag: 'collocation'
  },
  {
    id: 's76',
    file: 'calculate.mp3',
    sentence: 'Let me ___ the total cost first.',
    options: ['calculate', 'circulate', 'cultivate', 'celebrate'],
    answer: 0,
    translation: '我先算一下总花费。',
    note: 'calculate 计算；circulate 是「循环、流传」。',
    tag: 'confusable'
  },
  {
    id: 's77',
    file: 'cancel.mp3',
    sentence: 'They had to ___ the flight because of the storm.',
    options: ['cancel', 'conceal', 'compete', 'conquer'],
    answer: 0,
    translation: '因为暴风雨他们只好取消航班。',
    note: 'cancel 取消；conceal 是「隐藏」。',
    tag: 'context'
  },
  {
    id: 's78',
    file: 'candidate.mp3',
    sentence: 'She is the strongest ___ for the post.',
    options: ['candidate', 'calendar', 'casual', 'cradle'],
    answer: 0,
    translation: '她是这个职位最有力的候选人。',
    note: 'candidate for 某职位的候选人。',
    tag: 'collocation'
  },
  {
    id: 's79',
    file: 'career.mp3',
    sentence: 'He gave up a promising ___ in law.',
    options: ['career', 'cargo', 'carrier', 'carve'],
    answer: 0,
    translation: '他放弃了前景不错的法律职业。',
    note: 'career 职业生涯；carrier 是「承运人、载体」。',
    tag: 'confusable'
  },
  {
    id: 's80',
    file: 'casual.mp3',
    sentence: 'The dress code is ___, so jeans are fine.',
    options: ['casual', 'crucial', 'cultural', 'curious'],
    answer: 0,
    translation: '着装要求很随意，牛仔裤就行。',
    note: 'casual 非正式的、随便的；crucial 是「关键的」。',
    tag: 'confusable'
  },
  {
    id: 's81',
    file: 'challenge.mp3',
    sentence: 'Climate change is a global ___ for every country.',
    options: ['challenge', 'chance', 'change', 'charge'],
    answer: 0,
    translation: '气候变化是每个国家都面临的全球性挑战。',
    note: 'challenge 挑战；charge 是「收费、指控」。',
    tag: 'synonym'
  },
  {
    id: 's82',
    file: 'check.mp3',
    sentence: 'The guard will ___ your ticket at the gate.',
    options: ['check', 'cheek', 'cheat', 'cheque'],
    answer: 0,
    translation: '门卫会在门口查票。',
    note: 'check 检查；cheat 是「作弊」，cheque 是「支票」。',
    tag: 'confusable'
  },
  {
    id: 's83',
    file: 'comment.mp3',
    sentence: 'The minister refused to ___ on the report.',
    options: ['comment', 'command', 'commit', 'compare'],
    answer: 0,
    translation: '部长拒绝就这份报告发表评论。',
    note: 'comment on 对……发表评论。',
    tag: 'collocation'
  },
  {
    id: 's84',
    file: 'compete.mp3',
    sentence: 'Small firms find it hard to ___ with big chains.',
    options: ['compete', 'complete', 'compare', 'compose'],
    answer: 0,
    translation: '小公司很难和连锁巨头竞争。',
    note: 'compete with 与……竞争；compare with 是「与……比较」。',
    tag: 'collocation'
  },
  {
    id: 's85',
    file: 'consent.mp3',
    sentence: 'You cannot publish the photo without her written ___.',
    options: ['consent', 'contest', 'content', 'context'],
    answer: 0,
    translation: '没有她的书面同意，你不能发布这张照片。',
    note: 'consent 同意（不可数）；contest 是「比赛」。',
    tag: 'confusable'
  },
  {
    id: 's86',
    file: 'constant.mp3',
    sentence: 'The machine needs ___ attention.',
    options: ['constant', 'content', 'confident', 'convenient'],
    answer: 0,
    translation: '这台机器需要不断照看。',
    note: 'constant 持续不断的；content 是「内容、满足的」。',
    tag: 'confusable'
  },
  {
    id: 's87',
    file: 'contribute.mp3',
    sentence: 'Everyone can ___ to the success of the team.',
    options: ['contribute', 'distribute', 'attribute', 'constitute'],
    answer: 0,
    translation: '每个人都能为团队的成功出力。',
    note: 'contribute to 为……做贡献；attribute A to B 是「把 A 归因于 B」。',
    tag: 'collocation'
  },
  {
    id: 's88',
    file: 'core.mp3',
    sentence: 'Reading sits at the ___ of the new curriculum.',
    options: ['core', 'care', 'cure', 'cord'],
    answer: 0,
    translation: '阅读处于新课程的核心位置。',
    note: 'at the core of 处于……的核心。',
    tag: 'collocation'
  },
  {
    id: 's89',
    file: 'data.mp3',
    sentence: 'The ___ show a clear rise in sales.',
    options: ['data', 'date', 'debt', 'deal'],
    answer: 0,
    translation: '数据显示销量明显上升。',
    note: 'data 常作复数用，谓语用 show；date 是「日期」。',
    tag: 'context'
  },
  {
    id: 's90',
    file: 'debate.mp3',
    sentence: 'The bill is still under ___ in parliament.',
    options: ['debate', 'debt', 'decade', 'defeat'],
    answer: 0,
    translation: '这项法案还在议会辩论中。',
    note: 'under debate 在辩论中，固定说法。',
    tag: 'collocation'
  },
  {
    id: 's91',
    file: 'debt.mp3',
    sentence: 'He is still paying off his student ___ after ten years.',
    options: ['debt', 'doubt', 'deed', 'deal'],
    answer: 0,
    translation: '十年了他还在还助学贷款。',
    note: 'debt 债务，b 不发音；in debt 是「欠债」。',
    tag: 'confusable'
  },
  {
    id: 's92',
    file: 'decade.mp3',
    sentence: 'The village has changed a lot over the past ___.',
    options: ['decade', 'decay', 'decree', 'decline'],
    answer: 0,
    translation: '过去十年这个村子变化很大。',
    note: 'decade 十年；decay 是「腐烂」，decline 是「下降」。',
    tag: 'confusable'
  },
  {
    id: 's93',
    file: 'decent.mp3',
    sentence: 'He earns a ___ salary but works long hours.',
    options: ['decent', 'decorate', 'defect', 'decisive'],
    answer: 0,
    translation: '他工资还算像样，但工作时间长。',
    note: 'decent 像样的、体面的；defect 是「缺陷」。',
    tag: 'synonym'
  },
  {
    id: 's94',
    file: 'deposit.mp3',
    sentence: 'You need to pay a ___ before moving in.',
    options: ['deposit', 'display', 'dispute', 'district'],
    answer: 0,
    translation: '搬进去之前要先交押金。',
    note: 'deposit 押金、定金，也可作动词「存放」。',
    tag: 'context'
  },
  {
    id: 's95',
    file: 'deserve.mp3',
    sentence: 'After such hard work, you ___ a break.',
    options: ['deserve', 'preserve', 'reserve', 'observe'],
    answer: 0,
    translation: '这么辛苦之后，你该休息一下。',
    note: 'deserve 值得、应得；reserve 是「预订、保留」。',
    tag: 'confusable'
  },
  {
    id: 's96',
    file: 'device.mp3',
    sentence: 'This ___ measures the air quality in the room.',
    options: ['device', 'devise', 'divide', 'advice'],
    answer: 0,
    translation: '这个装置能测室内空气质量。',
    note: 'device 名词「装置」；devise 是动词「设计、想出」。',
    tag: 'confusable'
  },
  {
    id: 's97',
    file: 'discipline.mp3',
    sentence: 'Good ___ is essential in the classroom.',
    options: ['discipline', 'disciple', 'disguise', 'discourse'],
    answer: 0,
    translation: '课堂上良好的纪律必不可少。',
    note: 'discipline 纪律、训练；disciple 是「门徒」。',
    tag: 'context'
  },
  {
    id: 's98',
    file: 'display.mp3',
    sentence: 'The museum will ___ the painting for one month.',
    options: ['display', 'displace', 'dispose', 'dismiss'],
    answer: 0,
    translation: '博物馆将展出这幅画一个月。',
    note: 'display 展出；dismiss 是「解散、解雇」。',
    tag: 'context'
  },
  {
    id: 's99',
    file: 'distribute.mp3',
    sentence: 'Volunteers will ___ food to the flood victims.',
    options: ['distribute', 'contribute', 'attribute', 'disturb'],
    answer: 0,
    translation: '志愿者将把食物分发给洪灾受灾者。',
    note: 'distribute A to B 把 A 分发给 B。',
    tag: 'collocation'
  },
  {
    id: 's100',
    file: 'domestic.mp3',
    sentence: 'The airline mainly serves ___ routes.',
    options: ['domestic', 'dominant', 'dramatic', 'diplomatic'],
    answer: 0,
    translation: '这家航空公司主要飞国内航线。',
    note: 'domestic 国内的、家庭的；dominant 是「占优势的」。',
    tag: 'context'
  },
  {
    id: 's101',
    file: 'dump.mp3',
    sentence: 'It is illegal to ___ waste into the river.',
    options: ['dump', 'dumb', 'damp', 'dim'],
    answer: 0,
    translation: '往河里倒垃圾是违法的。',
    note: 'dump 倾倒（垃圾）；dumb 是「哑的」，damp 是「潮湿的」。',
    tag: 'confusable'
  },
  {
    id: 's102',
    file: 'emotion.mp3',
    sentence: 'There was little ___ in his voice.',
    options: ['emotion', 'motion', 'motive', 'mode'],
    answer: 0,
    translation: '他的声音里没什么情绪。',
    note: 'emotion 情感；motion 是「动作、动议」。',
    tag: 'confusable'
  },
  {
    id: 's103',
    file: 'ensure.mp3',
    sentence: 'Please ___ that all windows are closed.',
    options: ['ensure', 'insure', 'assure', 'endure'],
    answer: 0,
    translation: '请确保所有窗户都关好了。',
    note: 'ensure that 确保；insure 是「投保」，assure 是「向某人保证」。',
    tag: 'confusable'
  },
  {
    id: 's104',
    file: 'environment.mp3',
    sentence: 'We must protect the ___ for future generations.',
    options: ['environment', 'equipment', 'enterprise', 'entertainment'],
    answer: 0,
    translation: '我们必须为后代保护环境。',
    note: 'environment 环境；equipment 是「设备」，不可数。',
    tag: 'context'
  },
  {
    id: 's105',
    file: 'evil.mp3',
    sentence: 'Money is not the root of all ___.',
    options: ['evil', 'eve', 'era', 'event'],
    answer: 0,
    translation: '金钱并非万恶之源。',
    note: 'evil 邪恶；the root of all evil 是常见说法。',
    tag: 'context'
  },
  {
    id: 's106',
    file: 'expense.mp3',
    sentence: "The trip was paid for at the company's ___.",
    options: ['expense', 'expect', 'expand', 'expert'],
    answer: 0,
    translation: '这趟差旅由公司出钱。',
    note: "at sb's expense 由某人出钱，也可指「以某人为代价」。",
    tag: 'collocation'
  },
  {
    id: 's107',
    file: 'facility.mp3',
    sentence: 'The school has a new sports ___ for students.',
    options: ['facility', 'faculty', 'factory', 'fabric'],
    answer: 0,
    translation: '学校给学生新建了一处运动设施。',
    note: 'facility 设施（常说 facilities）；faculty 是「院系、全体教员」。',
    tag: 'confusable'
  },

  /* ---------------- 第二批：高频词搭配与语境（F–Z） ---------------- */
  {
    id: 's108',
    file: 'fatal.mp3',
    sentence: 'One mistake here can be ___.',
    options: ['fatal', 'fate', 'factual', 'federal'],
    answer: 0,
    translation: '在这里犯一个错就可能是致命的。',
    note: 'fatal 致命的；fate 是名词「命运」，词形像但词性不同。',
    tag: 'confusable'
  },
  {
    id: 's109',
    file: 'focus.mp3',
    sentence: "Let's ___ on the main issue.",
    options: ['focus', 'fix', 'force', 'forge'],
    answer: 0,
    translation: '我们聚焦主要问题吧。',
    note: 'focus on 聚焦于；fix on 是「选定、固定」。',
    tag: 'collocation'
  },
  {
    id: 's110',
    file: 'forbid.mp3',
    sentence: 'The rules ___ the use of phones in class.',
    options: ['forbid', 'forecast', 'forgive', 'foresee'],
    answer: 0,
    translation: '规定禁止上课时使用手机。',
    note: 'forbid 禁止，常用 forbid sb to do sth。',
    tag: 'context'
  },
  {
    id: 's111',
    file: 'guarantee.mp3',
    sentence: 'The watch comes with a two-year ___ against defects.',
    options: ['guarantee', 'guidance', 'guideline', 'guardian'],
    answer: 0,
    translation: '这块表有两年保修。',
    note: 'guarantee 保修、保证；guidance 是「指导」。',
    tag: 'context'
  },
  {
    id: 's112',
    file: 'guilty.mp3',
    sentence: 'He felt ___ about lying to his parents.',
    options: ['guilty', 'guilt', 'guarded', 'graceful'],
    answer: 0,
    translation: '他因为对父母撒谎而感到内疚。',
    note: 'feel guilty about 对……感到内疚；guilt 是名词。',
    tag: 'collocation'
  },
  {
    id: 's113',
    file: 'identify.mp3',
    sentence: 'Can you ___ the man in this photo?',
    options: ['identify', 'identity', 'identical', 'idle'],
    answer: 0,
    translation: '你能认出照片上这个人吗？',
    note: 'identify 认出、识别（动词）；identity 是名词「身份」。',
    tag: 'confusable'
  },
  {
    id: 's114',
    file: 'illegal.mp3',
    sentence: 'It is ___ to park on this street.',
    options: ['illegal', 'illiterate', 'illogical', 'eligible'],
    answer: 0,
    translation: '在这条街上停车是违法的。',
    note: 'illegal 违法的；illiterate 是「文盲的」。',
    tag: 'context'
  },
  {
    id: 's115',
    file: 'impact.mp3',
    sentence: 'The new tax will have a big ___ on families.',
    options: ['impact', 'impart', 'impulse', 'imprint'],
    answer: 0,
    translation: '新税将对家庭产生很大影响。',
    note: 'have an impact on 对……有影响，写作可替换 effect。',
    tag: 'collocation'
  },
  {
    id: 's116',
    file: 'impatient.mp3',
    sentence: 'He gets ___ when the bus is late.',
    options: ['impatient', 'impossible', 'impartial', 'impolite'],
    answer: 0,
    translation: '公交晚点时他就不耐烦。',
    note: 'impatient 不耐烦；impartial 是「公正的」，别混。',
    tag: 'confusable'
  },
  {
    id: 's117',
    file: 'indispensable.mp3',
    sentence: 'A good dictionary is ___ for language learners.',
    options: ['indispensable', 'indisputable', 'independent', 'indifferent'],
    answer: 0,
    translation: '一本好词典对学语言的人必不可少。',
    note: 'indispensable 必不可少的，比 necessary 语气更强。',
    tag: 'synonym'
  },
  {
    id: 's118',
    file: 'infer.mp3',
    sentence: 'From her tone we can ___ that she is angry.',
    options: ['infer', 'inferior', 'inquire', 'interfere'],
    answer: 0,
    translation: '从她的语气可以推断她生气了。',
    note: 'infer 推断；inferior 是形容词「较差的」。',
    tag: 'context'
  },
  {
    id: 's119',
    file: 'insurance.mp3',
    sentence: 'Health ___ is required for all employees.',
    options: ['insurance', 'assurance', 'instance', 'insistence'],
    answer: 0,
    translation: '所有员工都必须有医疗保险。',
    note: 'insurance 保险；assurance 是「保证、信心」。',
    tag: 'confusable'
  },
  {
    id: 's120',
    file: 'interpret.mp3',
    sentence: 'How do you ___ this poem?',
    options: ['interpret', 'interrupt', 'interview', 'intervene'],
    answer: 0,
    translation: '这首诗你怎么理解？',
    note: 'interpret 解释、口译；interrupt 是「打断」。',
    tag: 'context'
  },
  {
    id: 's121',
    file: 'investigate.mp3',
    sentence: 'The police will ___ the cause of the fire.',
    options: ['investigate', 'invest', 'invent', 'invite'],
    answer: 0,
    translation: '警方将调查起火原因。',
    note: 'investigate 调查；invest 是「投资」。',
    tag: 'context'
  },
  {
    id: 's122',
    file: 'isolate.mp3',
    sentence: 'Doctors may ___ the patient to stop the infection.',
    options: ['isolate', 'insulate', 'insult', 'insist'],
    answer: 0,
    translation: '医生可能会隔离病人以防传染。',
    note: 'isolate 隔离；insulate 是「绝缘、隔热」。',
    tag: 'confusable'
  },
  {
    id: 's123',
    file: 'launch.mp3',
    sentence: 'The company will ___ a new satellite next month.',
    options: ['launch', 'lunch', 'league', 'lodge'],
    answer: 0,
    translation: '公司下个月将发射一颗新卫星。',
    note: 'launch 发射、发起；lunch 是「午餐」，只差一个字母。',
    tag: 'confusable'
  },
  {
    id: 's124',
    file: 'leak.mp3',
    sentence: 'Gas can ___ silently from an old pipe.',
    options: ['leak', 'lean', 'leap', 'lead'],
    answer: 0,
    translation: '老管道可能悄悄漏气。',
    note: 'leak 泄漏；lean 是「倾斜、倚靠」。',
    tag: 'context'
  },
  {
    id: 's125',
    file: 'mission.mp3',
    sentence: 'Their ___ is to rescue the trapped miners.',
    options: ['mission', 'missile', 'mixture', 'manner'],
    answer: 0,
    translation: '他们的任务是救出被困矿工。',
    note: 'mission 任务、使命；missile 是「导弹」。',
    tag: 'confusable'
  },
  {
    id: 's126',
    file: 'mutual.mp3',
    sentence: 'The agreement is based on ___ trust.',
    options: ['mutual', 'mature', 'manual', 'moral'],
    answer: 0,
    translation: '这份协议建立在相互信任的基础上。',
    note: 'mutual 相互的、共同的；manual 是「手工的、手册」。',
    tag: 'context'
  },
  {
    id: 's127',
    file: 'negative.mp3',
    sentence: 'Too much screen time has a ___ effect on sleep.',
    options: ['negative', 'neglect', 'neutral', 'notable'],
    answer: 0,
    translation: '看屏幕太久对睡眠有负面影响。',
    note: 'negative 负面的，反义 positive；neutral 是「中立的」。',
    tag: 'synonym'
  },
  {
    id: 's128',
    file: 'nevertheless.mp3',
    sentence: 'It was raining; ___ we decided to go out.',
    options: ['nevertheless', 'moreover', 'therefore', 'otherwise'],
    answer: 0,
    translation: '当时在下雨，不过我们还是决定出门。',
    note: 'nevertheless 然而、尽管如此，表转折；therefore 表结果。',
    tag: 'context'
  },
  {
    id: 's129',
    file: 'obstacle.mp3',
    sentence: 'Cost is the main ___ to the plan.',
    options: ['obstacle', 'occasion', 'observation', 'obsession'],
    answer: 0,
    translation: '成本是这项计划的主要障碍。',
    note: 'obstacle to 障碍；occasion 是「场合、时机」。',
    tag: 'collocation'
  },
  {
    id: 's130',
    file: 'offend.mp3',
    sentence: 'His rude remarks ___ many readers.',
    options: ['offend', 'defend', 'offer', 'offset'],
    answer: 0,
    translation: '他粗鲁的言辞冒犯了很多读者。',
    note: 'offend 冒犯；be offended by 是「被……冒犯」。',
    tag: 'confusable'
  },
  {
    id: 's131',
    file: 'omit.mp3',
    sentence: 'You can ___ this step if you are in a hurry.',
    options: ['omit', 'emit', 'submit', 'permit'],
    answer: 0,
    translation: '赶时间的话这一步可以省略。',
    note: 'omit 省略、遗漏；emit 是「发出」。',
    tag: 'confusable'
  },
  {
    id: 's132',
    file: 'opponent.mp3',
    sentence: 'He beat his ___ in three sets.',
    options: ['opponent', 'opportunity', 'opinion', 'component'],
    answer: 0,
    translation: '他三盘击败了对手。',
    note: 'opponent 对手；component 是「组成部分」。',
    tag: 'confusable'
  },
  {
    id: 's133',
    file: 'opportunity.mp3',
    sentence: 'This job is a great ___ to learn new skills.',
    options: ['opportunity', 'operation', 'occasion', 'occupation'],
    answer: 0,
    translation: '这份工作是学新技能的好机会。',
    note: 'opportunity to do 做某事的机会；occupation 是「职业」。',
    tag: 'collocation'
  },
  {
    id: 's134',
    file: 'optional.mp3',
    sentence: 'The swimming class is ___, not required.',
    options: ['optional', 'oral', 'official', 'occasional'],
    answer: 0,
    translation: '游泳课是选修的，不是必修。',
    note: 'optional 可选的；后半句 not required 就是同义提示。',
    tag: 'synonym'
  },
  {
    id: 's135',
    file: 'origin.mp3',
    sentence: 'The ___ of the word is still unknown.',
    options: ['origin', 'original', 'organ', 'organization'],
    answer: 0,
    translation: '这个词的来源至今不明。',
    note: 'origin 起源（名词）；original 是形容词「最初的」。',
    tag: 'confusable'
  },
  {
    id: 's136',
    file: 'physical.mp3',
    sentence: 'Regular ___ exercise keeps you healthy.',
    options: ['physical', 'physician', 'typical', 'technical'],
    answer: 0,
    translation: '规律的体育锻炼让你保持健康。',
    note: 'physical 身体的、物理的；physician 是「内科医生」。',
    tag: 'context'
  },
  {
    id: 's137',
    file: 'positive.mp3',
    sentence: 'Try to stay ___ even when things go wrong.',
    options: ['positive', 'possible', 'passive', 'personal'],
    answer: 0,
    translation: '事情不顺时也要尽量保持积极。',
    note: 'positive 积极的，反义 passive「消极的」，拼写只差一个字母。',
    tag: 'confusable'
  },
  {
    id: 's138',
    file: 'postpone.mp3',
    sentence: 'They had to ___ the match because of rain.',
    options: ['postpone', 'propose', 'oppose', 'impose'],
    answer: 0,
    translation: '因为下雨他们只好推迟比赛。',
    note: 'postpone 推迟，后接动名词：postpone doing sth。',
    tag: 'confusable'
  },
  {
    id: 's139',
    file: 'potential.mp3',
    sentence: 'She has great ___ as a designer.',
    options: ['potential', 'patience', 'pattern', 'passion'],
    answer: 0,
    translation: '她做设计师很有潜力。',
    note: 'potential 潜力（不可数）；patience 是「耐心」。',
    tag: 'context'
  },
  {
    id: 's140',
    file: 'prejudice.mp3',
    sentence: 'He grew up with a ___ against foreigners.',
    options: ['prejudice', 'judgement', 'justice', 'pride'],
    answer: 0,
    translation: '他从小对外国人抱有偏见。',
    note: 'prejudice against 对……的偏见，阅读里的态度题高频词。',
    tag: 'collocation'
  },
  {
    id: 's141',
    file: 'pressure.mp3',
    sentence: 'Students are under a lot of ___ before exams.',
    options: ['pressure', 'pleasure', 'measure', 'treasure'],
    answer: 0,
    translation: '考试前学生压力很大。',
    note: 'under pressure 承受压力；pleasure 是「愉快」。',
    tag: 'collocation'
  },
  {
    id: 's142',
    file: 'pursue.mp3',
    sentence: 'Police will ___ the car along the highway.',
    options: ['pursue', 'purchase', 'propose', 'persuade'],
    answer: 0,
    translation: '警察将沿高速追那辆车。',
    note: 'pursue 追赶、追求；purchase 是「购买」。',
    tag: 'context'
  },
  {
    id: 's143',
    file: 'reflect.mp3',
    sentence: 'His words ___ a deep concern for safety.',
    options: ['reflect', 'reject', 'react', 'respect'],
    answer: 0,
    translation: '他的话反映出对安全的深切关注。',
    note: 'reflect 反映、反射；react 后接 to，是「对……作出反应」。',
    tag: 'context'
  },
  {
    id: 's144',
    file: 'remind.mp3',
    sentence: 'Please ___ me to call the dentist.',
    options: ['remind', 'remain', 'remark', 'render'],
    answer: 0,
    translation: '请提醒我给牙医打电话。',
    note: 'remind sb to do 提醒某人做某事；remain 是「仍然是」。',
    tag: 'collocation'
  },
  {
    id: 's145',
    file: 'represent.mp3',
    sentence: "These figures ___ last year's sales.",
    options: ['represent', 'present', 'prevent', 'protest'],
    answer: 0,
    translation: '这些数字代表去年的销售额。',
    note: 'represent 代表；present 是「呈现、赠送」。',
    tag: 'confusable'
  },
  {
    id: 's146',
    file: 'requirement.mp3',
    sentence: 'The job has a strict ___ for experience.',
    options: ['requirement', 'request', 'question', 'acquirement'],
    answer: 0,
    translation: '这份工作对经验有严格要求。',
    note: 'requirement 要求（名词）；require 是动词，别混词性。',
    tag: 'context'
  },
  {
    id: 's147',
    file: 'resolve.mp3',
    sentence: 'They hope to ___ the dispute peacefully.',
    options: ['resolve', 'revolve', 'reserve', 'reveal'],
    answer: 0,
    translation: '他们希望和平解决这场纠纷。',
    note: 'resolve 解决（问题）；revolve 是「旋转」。',
    tag: 'confusable'
  },
  {
    id: 's148',
    file: 'respond.mp3',
    sentence: 'He did not ___ to my email.',
    options: ['respond', 'report', 'request', 'respect'],
    answer: 0,
    translation: '他没有回我的邮件。',
    note: 'respond to 回复、回应；名词是 response。',
    tag: 'collocation'
  },
  {
    id: 's149',
    file: 'resume.mp3',
    sentence: 'We will ___ the meeting after lunch.',
    options: ['resume', 'assume', 'presume', 'consume'],
    answer: 0,
    translation: '午饭后我们继续开会。',
    note: 'resume 重新开始；assume 假定，consume 消耗。',
    tag: 'confusable'
  },
  {
    id: 's150',
    file: 'retain.mp3',
    sentence: 'The company struggles to ___ good staff.',
    options: ['retain', 'detain', 'attain', 'contain'],
    answer: 0,
    translation: '这家公司很难留住好员工。',
    note: 'retain 留住、保留；attain 是「达到」，contain 是「包含」。',
    tag: 'confusable'
  },

  /* ---------------- 第三批：词块搭配（phrase） ----------------
   * 空里填整个短语，四个选项同结构，考的是「哪个短语在这句里说得通」。
   * file 指向短语里的锚点词，只用来写记忆盒，解析卡不显示锚点词释义。
   */
  {
    id: 's151',
    file: 'account.mp3',
    sentence: 'Rising fuel costs ___ a large part of the price increase.',
    options: ['account for', 'allow for', 'call for', 'provide for'],
    answer: 0,
    blank: 'account for',
    translation: '燃油涨价占了这次价格上调的很大一部分。',
    note: 'account for 占（比例）、解释；allow for 把…考虑进去；call for 需要；provide for 供养。',
    tag: 'phrase'
  },
  {
    id: 's152',
    file: 'allow.mp3',
    sentence: 'The schedule should ___ possible delays in delivery.',
    options: ['allow for', 'account for', 'stand for', 'ask for'],
    answer: 0,
    blank: 'allow for',
    translation: '这份进度表应该把可能出现的延迟考虑进去。',
    note: 'allow for 预留余地、考虑到；account for 解释；stand for 代表；ask for 请求。',
    tag: 'phrase'
  },
  {
    id: 's153',
    file: 'call.mp3',
    sentence: 'These problems ___ immediate action.',
    options: ['call for', 'call on', 'call off', 'call up'],
    answer: 0,
    blank: 'call for',
    translation: '这些问题需要立刻采取行动。',
    note: 'call for 需要、要求；call on 拜访、号召；call off 取消；call up 打电话。',
    tag: 'phrase'
  },
  {
    id: 's154',
    file: 'provide.mp3',
    sentence: 'His salary is enough to ___ a family of four.',
    options: ['provide for', 'wait for', 'look for', 'hope for'],
    answer: 0,
    blank: 'provide for',
    translation: '他的工资足够养活四口之家。',
    note: 'provide for 供养、为…提供所需；look for 寻找；hope for 希望得到；wait for 等待。',
    tag: 'phrase'
  },
  {
    id: 's155',
    file: 'stand.mp3',
    sentence: 'The letters UN ___ the United Nations.',
    options: ['stand for', 'stand by', 'stand out', 'stand up'],
    answer: 0,
    blank: 'stand for',
    translation: 'UN 这两个字母代表联合国。',
    note: 'stand for 代表；stand by 支持、袖手旁观；stand out 突出；stand up 起立。',
    tag: 'phrase'
  },
  {
    id: 's156',
    file: 'substitute.mp3',
    sentence: 'No other player can ___ the team captain.',
    options: ['substitute for', 'compensate for', 'account for', 'answer for'],
    answer: 0,
    blank: 'substitute for',
    translation: '没有别的球员能替代队长。',
    note: 'substitute for 替代；compensate for 补偿；account for 解释；answer for 对…负责。',
    tag: 'phrase'
  },
  {
    id: 's157',
    file: 'place.mp3',
    sentence: 'They will use plastic ___ steel to cut costs.',
    options: ['in place of', 'in terms of', 'in charge of', 'in favour of'],
    answer: 0,
    blank: 'in place of',
    translation: '为降低成本，他们将用塑料代替钢材。',
    note: 'in place of 代替；in terms of 就…而言；in charge of 负责；in favour of 支持。',
    tag: 'phrase'
  },
  {
    id: 's158',
    file: 'instead.mp3',
    sentence: "Let's walk ___ taking the bus.",
    options: ['instead of', 'because of', 'in case of', 'in spite of'],
    answer: 0,
    blank: 'instead of',
    translation: '我们走路吧，别坐公交了。',
    note: 'instead of 而不是，后接名词或动名词；in case of 万一发生。',
    tag: 'phrase'
  },
  {
    id: 's159',
    file: 'term.mp3',
    sentence: 'This option is the best ___ cost.',
    options: ['in terms of', 'in place of', 'in charge of', 'in favour of'],
    answer: 0,
    blank: 'in terms of',
    translation: '就成本而言，这个方案最好。',
    note: 'in terms of 就…而言、在…方面，写作里的万能过渡短语。',
    tag: 'phrase'
  },
  {
    id: 's160',
    file: 'charge.mp3',
    sentence: 'She is ___ the whole sales team.',
    options: ['in charge of', 'in favour of', 'in need of', 'in place of'],
    answer: 0,
    blank: 'in charge of',
    translation: '她负责整个销售团队。',
    note: 'in charge of 负责、掌管；in need of 需要。',
    tag: 'phrase'
  },
  {
    id: 's161',
    file: 'favour.mp3',
    sentence: 'Most members voted ___ the new plan.',
    options: ['in favour of', 'in place of', 'in terms of', 'in contrast to'],
    answer: 0,
    blank: 'in favour of',
    translation: '多数成员投票支持新方案。',
    note: 'in favour of 支持、赞成；vote in favour of 投票赞成。',
    tag: 'phrase'
  },
  {
    id: 's162',
    file: 'behalf.mp3',
    sentence: 'I am writing ___ the whole department.',
    options: ['on behalf of', 'on account of', 'on top of', 'in return for'],
    answer: 0,
    blank: 'on behalf of',
    translation: '我代表整个部门写这封信。',
    note: 'on behalf of 代表；on account of 由于；in return for 作为…的回报。',
    tag: 'phrase'
  },
  {
    id: 's163',
    file: 'means.mp3',
    sentence: 'The data is sent ___ a secure network.',
    options: ['by means of', 'in place of', 'in terms of', 'at the cost of'],
    answer: 0,
    blank: 'by means of',
    translation: '数据通过一个安全网络传输。',
    note: 'by means of 通过…手段；in terms of 就…而言；at the cost of 以…为代价。',
    tag: 'phrase'
  },
  {
    id: 's164',
    file: 'result.mp3',
    sentence: 'Sales dropped ___ the bad weather.',
    options: ['as a result of', 'in spite of', 'in case of', 'in place of'],
    answer: 0,
    blank: 'as a result of',
    translation: '由于天气不好，销量下滑了。',
    note: 'as a result of 由于；in spite of 尽管。',
    tag: 'phrase'
  },
  {
    id: 's165',
    file: 'expense.mp3',
    sentence: 'He built his career ___ his family life.',
    options: ['at the expense of', 'in favour of', 'on behalf of', 'in terms of'],
    answer: 0,
    blank: 'at the expense of',
    translation: '他以牺牲家庭生活为代价换来事业。',
    note: 'at the expense of 以…为代价（多指牺牲另一方）。',
    tag: 'phrase'
  },
  {
    id: 's166',
    file: 'addition.mp3',
    sentence: 'She speaks French ___ English.',
    options: ['in addition to', 'in contrast to', 'in response to', 'in relation to'],
    answer: 0,
    blank: 'in addition to',
    translation: '除了英语，她还会说法语。',
    note: 'in addition to 除…之外（还）；in contrast to 与…相比。',
    tag: 'phrase'
  },
  {
    id: 's167',
    file: 'response.mp3',
    sentence: 'The company changed its policy ___ customer complaints.',
    options: ['in response to', 'in addition to', 'in contrast to', 'in place of'],
    answer: 0,
    blank: 'in response to',
    translation: '公司针对顾客投诉调整了政策。',
    note: 'in response to 作为对…的回应；in addition to 除…之外。',
    tag: 'phrase'
  },
  {
    id: 's168',
    file: 'contrast.mp3',
    sentence: 'This city is very quiet ___ the capital.',
    options: ['in contrast to', 'in addition to', 'in response to', 'in terms of'],
    answer: 0,
    blank: 'in contrast to',
    translation: '与首都相比，这座城市很安静。',
    note: 'in contrast to 与…形成对比；in terms of 就…而言。',
    tag: 'phrase'
  },
  {
    id: 's169',
    file: 'relation.mp3',
    sentence: "The question is ___ the company's future.",
    options: ['in relation to', 'in addition to', 'in contrast to', 'in charge of'],
    answer: 0,
    blank: 'in relation to',
    translation: '这个问题关系到公司的未来。',
    note: 'in relation to 关于、与…有关。',
    tag: 'phrase'
  },
  {
    id: 's170',
    file: 'regard.mp3',
    sentence: 'We have no comments ___ your letter.',
    options: ['with regard to', 'in charge of', 'on behalf of', 'at the risk of'],
    answer: 0,
    blank: 'with regard to',
    translation: '关于你的来信，我们没有意见。',
    note: 'with regard to 关于、就…而言，regard 用单数。',
    tag: 'phrase'
  },
  {
    id: 's171',
    file: 'apart.mp3',
    sentence: 'The car is perfect ___ the price.',
    options: ['apart from', 'instead of', 'because of', 'in favour of'],
    answer: 0,
    blank: 'apart from',
    translation: '除了价格，这辆车很完美。',
    note: 'apart from 除了…之外；instead of 而不是；in favour of 支持。',
    tag: 'phrase'
  },
  {
    id: 's172',
    file: 'rather.mp3',
    sentence: 'She chose to walk ___ wait for the bus.',
    options: ['rather than', 'more than', 'other than', 'better than'],
    answer: 0,
    blank: 'rather than',
    translation: '她选择走路而不是等公交。',
    note: 'rather than 而不是，前后要接同结构；other than 除了。',
    tag: 'phrase'
  },
  {
    id: 's173',
    file: 'due.mp3',
    sentence: 'The flight was delayed ___ heavy fog.',
    options: ['due to', 'instead of', 'apart from', 'rather than'],
    answer: 0,
    blank: 'due to',
    translation: '航班因大雾而延误。',
    note: 'due to 由于，后接名词；because of 同义但更口语。',
    tag: 'phrase'
  },
  {
    id: 's174',
    file: 'prior.mp3',
    sentence: 'All forms must be sent ___ the interview.',
    options: ['prior to', 'due to', 'apart from', 'instead of'],
    answer: 0,
    blank: 'prior to',
    translation: '所有表格都必须在面试前寄出。',
    note: 'prior to 在…之前，比 before 正式，四六级翻译常用。',
    tag: 'phrase'
  },
  {
    id: 's175',
    file: 'subject.mp3',
    sentence: 'All prices are ___ change without notice.',
    options: ['subject to', 'similar to', 'equal to', 'contrary to'],
    answer: 0,
    blank: 'subject to',
    translation: '所有价格如有变动，恕不另行通知。',
    note: 'be subject to 易受…影响、以…为条件；告示里的固定说法。',
    tag: 'phrase'
  },
  {
    id: 's176',
    file: 'consequence.mp3',
    sentence: 'The river dried up ___ the long drought.',
    options: ['as a consequence of', 'in spite of', 'in case of', 'in favour of'],
    answer: 0,
    blank: 'as a consequence of',
    translation: '由于长期干旱，这条河干涸了。',
    note: 'as a consequence of 由于（= as a result of）。',
    tag: 'phrase'
  },
  {
    id: 's177',
    file: 'order.mp3',
    sentence: 'She got up early ___ catch the first train.',
    options: ['in order to', 'in addition to', 'in contrast to', 'in response to'],
    answer: 0,
    blank: 'in order to',
    translation: '她早起是为了赶上头班车。',
    note: 'in order to 后接动词原形；in addition to 后接名词。',
    tag: 'phrase'
  },
  {
    id: 's178',
    file: 'sense.mp3',
    sentence: 'I cannot ___ this sentence.',
    options: ['make sense of', 'make use of', 'make fun of', 'make way for'],
    answer: 0,
    blank: 'make sense of',
    translation: '我弄不懂这句话。',
    note: 'make sense of 弄懂；make fun of 取笑；make use of 利用。',
    tag: 'phrase'
  },
  {
    id: 's179',
    file: 'sight.mp3',
    sentence: 'We must not ___ the main goal.',
    options: ['lose sight of', 'take care of', 'make sense of', 'get rid of'],
    answer: 0,
    blank: 'lose sight of',
    translation: '我们不能忘记主要目标。',
    note: 'lose sight of 忘记、忽视（原义「看不见」）。',
    tag: 'phrase'
  },
  {
    id: 's180',
    file: 'track.mp3',
    sentence: 'It is hard to ___ all these changes.',
    options: ['keep track of', 'lose sight of', 'take advantage of', 'get rid of'],
    answer: 0,
    blank: 'keep track of',
    translation: '很难掌握所有这些变化的动向。',
    note: 'keep track of 掌握…的动态；lose sight of 忘记。',
    tag: 'phrase'
  },
  {
    id: 's181',
    file: 'light.mp3',
    sentence: 'The study will ___ the causes of the disease.',
    options: ['shed light on', 'take pride in', 'play a role in', 'give rise to'],
    answer: 0,
    blank: 'shed light on',
    translation: '这项研究将阐明该病的成因。',
    note: 'shed light on 阐明、使…清楚，阅读里常指研究的作用。',
    tag: 'phrase'
  },
  {
    id: 's182',
    file: 'balance.mp3',
    sentence: 'Parents must ___ between work and family.',
    options: ['strike a balance', 'take a chance', 'make a difference', 'draw a conclusion'],
    answer: 0,
    blank: 'strike a balance',
    translation: '父母必须在工作和家庭之间取得平衡。',
    note: 'strike a balance 取得平衡，常与 between 连用。',
    tag: 'phrase'
  },
  {
    id: 's183',
    file: 'role.mp3',
    sentence: 'Diet and exercise ___ heart health.',
    options: ['play a role in', 'take part in', 'make use of', 'give rise to'],
    answer: 0,
    blank: 'play a role in',
    translation: '饮食和运动对心脏健康有影响。',
    note: 'play a role in 在…中起作用；take part in 参加（活动）。',
    tag: 'phrase'
  },
  {
    id: 's184',
    file: 'rise.mp3',
    sentence: 'Poor planning can ___ serious problems.',
    options: ['give rise to', 'give way to', 'give in to', 'give up on'],
    answer: 0,
    blank: 'give rise to',
    translation: '计划不周会引发严重问题。',
    note: 'give rise to 引起；give way to 让位于；give in to 屈服于。',
    tag: 'phrase'
  },
  {
    id: 's185',
    file: 'importance.mp3',
    sentence: 'Schools ___ mental health.',
    options: ['attach importance to', 'take advantage of', 'make sense of', 'keep track of'],
    answer: 0,
    blank: 'attach importance to',
    translation: '学校重视心理健康。',
    note: 'attach importance to 重视，后接名词或动名词。',
    tag: 'phrase'
  },
  {
    id: 's186',
    file: 'attention.mp3',
    sentence: 'Drivers must ___ road signs.',
    options: ['pay attention to', 'pay a visit to', 'take care of', 'look forward to'],
    answer: 0,
    blank: 'pay attention to',
    translation: '司机必须注意路标。',
    note: 'pay attention to 注意，to 是介词，后面接名词或动名词。',
    tag: 'phrase'
  },
  {
    id: 's187',
    file: 'advantage.mp3',
    sentence: 'Students should ___ the free courses.',
    options: ['take advantage of', 'take part in', 'take care of', 'take pride in'],
    answer: 0,
    blank: 'take advantage of',
    translation: '学生应该利用这些免费课程。',
    note: 'take advantage of 利用（机会、资源）；take pride in 以…自豪。',
    tag: 'phrase'
  },
  {
    id: 's188',
    file: 'capable.mp3',
    sentence: 'She is ___ solving such problems.',
    options: ['capable of', 'aware of', 'typical of', 'short of'],
    answer: 0,
    blank: 'capable of',
    translation: '她有能力解决这类问题。',
    note: 'be capable of doing 有能力做；be short of 缺少。',
    tag: 'phrase'
  },
  {
    id: 's189',
    file: 'aware.mp3',
    sentence: 'Are you ___ the risks involved?',
    options: ['aware of', 'capable of', 'typical of', 'short of'],
    answer: 0,
    blank: 'aware of',
    translation: '你意识到其中的风险了吗？',
    note: 'be aware of 意识到；be capable of 有能力。',
    tag: 'phrase'
  },
  {
    id: 's190',
    file: 'case.mp3',
    sentence: 'Keep a spare key nearby ___ emergency.',
    options: ['in case of', 'in charge of', 'in favour of', 'in place of'],
    answer: 0,
    blank: 'in case of',
    translation: '在附近放一把备用钥匙，以防紧急情况。',
    note: 'in case of 万一发生，后接名词；in case 后面要接句子。',
    tag: 'phrase'
  },
  {
    id: 's191',
    file: 'typical.mp3',
    sentence: 'It is ___ him to arrive late.',
    options: ['typical of', 'aware of', 'capable of', 'short of'],
    answer: 0,
    blank: 'typical of',
    translation: '迟到是他一贯的作风。',
    note: 'It is typical of sb to do 某人一贯如此，是…的特点。',
    tag: 'phrase'
  },
  {
    id: 's192',
    file: 'short.mp3',
    sentence: "We are ___ time, so let's start now.",
    options: ['short of', 'typical of', 'aware of', 'capable of'],
    answer: 0,
    blank: 'short of',
    translation: '我们时间不够，现在就开始吧。',
    note: 'be short of 缺少（时间、钱、人手）。',
    tag: 'phrase'
  },
  {
    id: 's193',
    file: 'liable.mp3',
    sentence: 'Such careless errors are ___ happen again.',
    options: ['liable to', 'similar to', 'equal to', 'contrary to'],
    answer: 0,
    blank: 'liable to',
    translation: '这种粗心的错误很容易再次发生。',
    note: 'be liable to do 易于做（多指不好的事）；subject to 多接名词。',
    tag: 'phrase'
  },
  {
    id: 's194',
    file: 'carry.mp3',
    sentence: 'The team will ___ the survey next week.',
    options: ['carry out', 'carry on', 'carry off', 'carry away'],
    answer: 0,
    blank: 'carry out',
    translation: '团队下周将开展这项调查。',
    note: 'carry out 执行、实施；carry on 继续进行。',
    tag: 'phrase'
  },
  {
    id: 's195',
    file: 'bring.mp3',
    sentence: 'The internet will ___ huge changes in how we shop.',
    options: ['bring about', 'bring up', 'bring in', 'bring down'],
    answer: 0,
    blank: 'bring about',
    translation: '互联网将给我们的购物方式带来巨大变化。',
    note: 'bring about 引起、带来；bring up 抚养、提出。',
    tag: 'phrase'
  },
  {
    id: 's196',
    file: 'break.mp3',
    sentence: 'Old cars often ___ on long trips.',
    options: ['break down', 'break out', 'break in', 'break up'],
    answer: 0,
    blank: 'break down',
    translation: '旧车跑长途时常出故障。',
    note: 'break down 出故障；break out 爆发；break up 分手、解散。',
    tag: 'phrase'
  },
  {
    id: 's197',
    file: 'figure.mp3',
    sentence: 'I cannot ___ how this machine works.',
    options: ['figure out', 'find out', 'point out', 'rule out'],
    answer: 0,
    blank: 'figure out',
    translation: '我弄不明白这台机器怎么运转。',
    note: 'figure out 弄明白（= work out）；find out 查明事实。',
    tag: 'phrase'
  },
  {
    id: 's198',
    file: 'rule.mp3',
    sentence: 'The doctors cannot ___ a broken bone.',
    options: ['rule out', 'figure out', 'carry out', 'point out'],
    answer: 0,
    blank: 'rule out',
    translation: '医生无法排除骨折的可能。',
    note: 'rule out 排除（可能性）；figure out 弄明白。',
    tag: 'phrase'
  },
  {
    id: 's199',
    file: 'point.mp3',
    sentence: 'The teacher will ___ the mistakes in your essay.',
    options: ['point out', 'carry out', 'figure out', 'rule out'],
    answer: 0,
    blank: 'point out',
    translation: '老师会指出你作文里的错误。',
    note: 'point out 指出；carry out 执行。',
    tag: 'phrase'
  },
  {
    id: 's200',
    file: 'mean.mp3',
    sentence: 'What do you ___ that word?',
    options: ['mean by', 'look at', 'think of', 'care about'],
    answer: 0,
    blank: 'mean by',
    translation: '你说那个词是什么意思？',
    note: 'What do you mean by…? 固定问法，by 引出被解释的内容。',
    tag: 'phrase'
  },
  {
    id: 's201',
    file: 'accord.mp3',
    sentence: 'The match will go on ___ the schedule.',
    options: ['according to', 'because of', 'instead of', 'due to'],
    answer: 0,
    blank: 'according to',
    translation: '比赛将按日程进行。',
    note: 'according to 根据（后接信息源）；due to 由于。',
    tag: 'phrase'
  },
  {
    id: 's202',
    file: 'advance.mp3',
    sentence: 'Please book your tickets ___.',
    options: ['in advance', 'in detail', 'in general', 'in return'],
    answer: 0,
    blank: 'in advance',
    translation: '请提前订票。',
    note: 'in advance 提前、预先，比 early 更书面。',
    tag: 'phrase'
  },
  {
    id: 's203',
    file: 'detail.mp3',
    sentence: 'The report describes the process ___.',
    options: ['in detail', 'in advance', 'in practice', 'on purpose'],
    answer: 0,
    blank: 'in detail',
    translation: '报告详细描述了这一流程。',
    note: 'in detail 详细地；in advance 提前。',
    tag: 'phrase'
  },
  {
    id: 's204',
    file: 'effect.mp3',
    sentence: 'The new rule is already ___.',
    options: ['in effect', 'in advance', 'in detail', 'in general'],
    answer: 0,
    blank: 'in effect',
    translation: '新规定已经生效。',
    note: 'in effect 生效、实际上；take effect 也表示生效，但 take 是动词。',
    tag: 'phrase'
  },
  {
    id: 's205',
    file: 'general.mp3',
    sentence: 'Students ___ prefer short videos.',
    options: ['in general', 'in detail', 'in advance', 'in return'],
    answer: 0,
    blank: 'in general',
    translation: '总的来说，学生更喜欢短视频。',
    note: 'in general 一般来说、总体上。',
    tag: 'phrase'
  },
  {
    id: 's206',
    file: 'practice.mp3',
    sentence: 'The theory is simple, but ___ it is hard.',
    options: ['in practice', 'in advance', 'in detail', 'in general'],
    answer: 0,
    blank: 'in practice',
    translation: '理论很简单，但实际操作起来很难。',
    note: 'in practice 实际上、在实践中，与 in theory 相对。',
    tag: 'phrase'
  },
  {
    id: 's207',
    file: 'conclusion.mp3',
    sentence: '___, the plan is worth trying.',
    options: ['In conclusion', 'In addition', 'In contrast', 'In return'],
    answer: 0,
    blank: 'In conclusion',
    translation: '总之，这个方案值得一试。',
    note: 'in conclusion 总之（= to sum up），写作结尾段开头常用。',
    tag: 'phrase'
  },
  {
    id: 's208',
    file: 'purpose.mp3',
    sentence: 'He broke the glass ___.',
    options: ['on purpose', 'in advance', 'in return', 'in detail'],
    answer: 0,
    blank: 'on purpose',
    translation: '他故意打碎了玻璃。',
    note: 'on purpose 故意；by accident 偶然，两者常成对考。',
    tag: 'phrase'
  },
  {
    id: 's209',
    file: 'return.mp3',
    sentence: 'She helped me and asked for nothing ___.',
    options: ['in return', 'in advance', 'on purpose', 'in detail'],
    answer: 0,
    blank: 'in return',
    translation: '她帮了我，却不求任何回报。',
    note: 'in return 作为回报，常与 for 连用：in return for sth。',
    tag: 'phrase'
  },
  {
    id: 's210',
    file: 'risk.mp3',
    sentence: 'He told the truth ___ losing his job.',
    options: ['at the risk of', 'in charge of', 'in favour of', 'in place of'],
    answer: 0,
    blank: 'at the risk of',
    translation: '他冒着丢工作的风险说出了真相。',
    note: 'at the risk of 冒着…的风险，后接动名词。',
    tag: 'phrase'
  },

  /* ---------------- 第四批：语法结构（grammar） ----------------
   * 对应国开学位英语「词语用法与语法结构」里语法的那一半。
   * 没有 file：答案不是单词，不写记忆盒，只进错题本。
   * 四个选项占同一个语法槽位，只能靠规则排除。
   */

  /* --- 非谓语动词 --- */
  {
    id: 's211',
    sentence: 'She is used to ___ up early.',
    options: ['getting', 'get', 'got', 'gets'],
    answer: 0,
    blank: 'getting',
    translation: '她习惯早起。',
    note: 'be used to 里的 to 是介词，后接动名词；used to do 才是「过去常常」。',
    tag: 'grammar'
  },
  {
    id: 's212',
    sentence: 'The manager had the report ___ before Friday.',
    options: ['finished', 'finishing', 'finish', 'to finish'],
    answer: 0,
    blank: 'finished',
    translation: '经理让人在周五前把报告写完。',
    note: 'have sth done 表示「让某事被做」，宾语和补足语是被动关系。',
    tag: 'grammar'
  },
  {
    id: 's213',
    sentence: '___ from the top, the city looks beautiful.',
    options: ['Seen', 'Seeing', 'To see', 'See'],
    answer: 0,
    blank: 'Seen',
    translation: '从顶上看，这座城市很美。',
    note: '城市是「被看」的，用过去分词作状语；若主语是主动动作才用 -ing。',
    tag: 'grammar'
  },
  {
    id: 's214',
    sentence: 'He hurried to the station, only ___ the train had left.',
    options: ['to find', 'finding', 'found', 'find'],
    answer: 0,
    blank: 'to find',
    translation: '他赶到车站，结果却发现火车已经开走了。',
    note: 'only to do 引出出乎意料的结果，是固定考法。',
    tag: 'grammar'
  },
  {
    id: 's215',
    sentence: 'I would rather ___ at home tonight.',
    options: ['stay', 'to stay', 'staying', 'stayed'],
    answer: 0,
    blank: 'stay',
    translation: '今晚我宁愿待在家里。',
    note: 'would rather 后接动词原形；后接从句时用过去式（would rather sb did）。',
    tag: 'grammar'
  },
  {
    id: 's216',
    sentence: 'The problem is worth ___.',
    options: ['discussing', 'to discuss', 'discuss', 'discussed'],
    answer: 0,
    blank: 'discussing',
    translation: '这个问题值得讨论。',
    note: 'be worth doing 主动形式表被动，不能说 worth to discuss。',
    tag: 'grammar'
  },
  {
    id: 's217',
    sentence: '___ the news, she burst into tears.',
    options: ['Hearing', 'Heard', 'To hear', 'Hear'],
    answer: 0,
    blank: 'Hearing',
    translation: '听到这个消息，她突然哭了起来。',
    note: '她主动听到，用现在分词作状语；Heard 要主语被动才行。',
    tag: 'grammar'
  },
  {
    id: 's218',
    sentence: 'He kept me ___ for an hour.',
    options: ['waiting', 'wait', 'to wait', 'waited'],
    answer: 0,
    blank: 'waiting',
    translation: '他让我等了一个小时。',
    note: 'keep sb doing 一直让某人做某事。',
    tag: 'grammar'
  },
  {
    id: 's219',
    sentence: 'There is nothing ___ about.',
    options: ['to worry', 'worrying', 'worried', 'worry'],
    answer: 0,
    blank: 'to worry',
    translation: '没什么可担心的。',
    note: '不定式作定语修饰 nothing；worry about 的宾语被提前，所以后面留空。',
    tag: 'grammar'
  },
  {
    id: 's220',
    sentence: 'The book ___ on the desk is mine.',
    options: ['lying', 'lain', 'laid', 'lie'],
    answer: 0,
    blank: 'lying',
    translation: '桌上放着的那本书是我的。',
    note: 'lying 是 lie（躺、平放）的现在分词，作后置定语；lain 是过去分词，laid 是 lay（放置）。',
    tag: 'grammar'
  },
  {
    id: 's221',
    sentence: "I don't know how ___ this machine.",
    options: ['to start', 'starting', 'start', 'started'],
    answer: 0,
    blank: 'to start',
    translation: '我不知道怎么启动这台机器。',
    note: '疑问词 + 不定式可作宾语，不说 how starting。',
    tag: 'grammar'
  },
  {
    id: 's222',
    sentence: 'Not ___ the answer, he kept silent.',
    options: ['knowing', 'known', 'to know', 'know'],
    answer: 0,
    blank: 'knowing',
    translation: '由于不知道答案，他保持沉默。',
    note: '现在分词的否定式是 not doing，作原因状语。',
    tag: 'grammar'
  },

  /* --- 从句 --- */
  {
    id: 's223',
    sentence: 'This is the house ___ we lived last year.',
    options: ['where', 'which', 'that', 'what'],
    answer: 0,
    blank: 'where',
    translation: '这就是我们去年住过的房子。',
    note: '从句不缺主宾，缺地点状语，用关系副词 where（= in which）。',
    tag: 'grammar'
  },
  {
    id: 's224',
    sentence: 'The reason ___ he was late is unknown.',
    options: ['why', 'which', 'because', 'what'],
    answer: 0,
    blank: 'why',
    translation: '他迟到的原因不明。',
    note: 'reason 后接 why 引导的定语从句；because 不能引导定语从句。',
    tag: 'grammar'
  },
  {
    id: 's225',
    sentence: '___ he said at the meeting surprised everyone.',
    options: ['What', 'That', 'Which', 'It'],
    answer: 0,
    blank: 'What',
    translation: '他在会上说的话让大家很吃惊。',
    note: '主语从句里 said 缺宾语，要用 what（= the thing that）。',
    tag: 'grammar'
  },
  {
    id: 's226',
    sentence: 'It is still unknown ___ the meeting will be held.',
    options: ['whether', 'that', 'what', 'which'],
    answer: 0,
    blank: 'whether',
    translation: '会议是否举行仍然不清楚。',
    note: 'it 作形式主语，真正主语是 whether 从句；「是否」不能用 that。',
    tag: 'grammar'
  },
  {
    id: 's227',
    sentence: "I'll call you ___ I arrive.",
    options: ['as soon as', 'as long as', 'so that', 'even if'],
    answer: 0,
    blank: 'as soon as',
    translation: '我一到就给你打电话。',
    note: 'as soon as 引导时间状语从句，主句用将来时、从句用一般现在时。',
    tag: 'grammar'
  },
  {
    id: 's228',
    sentence: 'He speaks English ___ he were an American.',
    options: ['as if', 'so that', 'in case', 'unless'],
    answer: 0,
    blank: 'as if',
    translation: '他说英语就像个美国人。',
    note: 'as if 从句用 were 是虚拟语气，表示与事实相反。',
    tag: 'grammar'
  },
  {
    id: 's229',
    sentence: 'The book, ___ cover is red, is mine.',
    options: ['whose', 'which', 'that', 'what'],
    answer: 0,
    blank: 'whose',
    translation: '这本封面是红色的书是我的。',
    note: 'cover 与 the book 是所属关系，用 whose 作定语。',
    tag: 'grammar'
  },
  {
    id: 's230',
    sentence: '___ hard he tries, he cannot pass.',
    options: ['However', 'Whatever', 'Whenever', 'Wherever'],
    answer: 0,
    blank: 'However',
    translation: '不管他多努力，都通不过。',
    note: 'however + 形容词/副词 + 主谓，引导让步状语从句。',
    tag: 'grammar'
  },
  {
    id: 's231',
    sentence: 'It was not until midnight ___ he came back.',
    options: ['that', 'when', 'which', 'then'],
    answer: 0,
    blank: 'that',
    translation: '直到半夜他才回来。',
    note: 'not until 的强调句型固定用 that：It was not until... that...。',
    tag: 'grammar'
  },
  {
    id: 's232',
    sentence: 'There are fifty students, ___ twenty are girls.',
    options: ['of whom', 'of which', 'whose', 'that'],
    answer: 0,
    blank: 'of whom',
    translation: '有五十名学生，其中二十名是女生。',
    note: '「其中」用 of whom（指人）；of which 指物。',
    tag: 'grammar'
  },
  {
    id: 's233',
    sentence: '___ you work harder, you will fail.',
    options: ['Unless', 'If', 'Although', 'Because'],
    answer: 0,
    blank: 'Unless',
    translation: '除非你更努力，否则会失败。',
    note: 'unless = if not，从句用现在时表将来。',
    tag: 'grammar'
  },
  {
    id: 's234',
    sentence: 'This is the very book ___ I am looking for.',
    options: ['that', 'which', 'what', 'who'],
    answer: 0,
    blank: 'that',
    translation: '这正是我在找的那本书。',
    note: '先行词被 the very 修饰时，关系代词只能用 that。',
    tag: 'grammar'
  },

  /* --- 时态与语态 --- */
  {
    id: 's235',
    sentence: 'By the end of last year, he ___ in the factory for ten years.',
    options: ['had worked', 'has worked', 'worked', 'works'],
    answer: 0,
    blank: 'had worked',
    translation: '到去年年底，他已经在那家工厂干了十年。',
    note: 'by the end of + 过去时间，主句用过去完成时。',
    tag: 'grammar'
  },
  {
    id: 's236',
    sentence: 'Look! The children ___ football.',
    options: ['are playing', 'play', 'played', 'will play'],
    answer: 0,
    blank: 'are playing',
    translation: '看！孩子们正在踢足球。',
    note: 'Look! 提示动作正在发生，用现在进行时。',
    tag: 'grammar'
  },
  {
    id: 's237',
    sentence: 'The bridge ___ next year.',
    options: ['will be built', 'will build', 'is building', 'builds'],
    answer: 0,
    blank: 'will be built',
    translation: '这座桥明年建成。',
    note: '桥是被建的，将来时被动语态 will be done。',
    tag: 'grammar'
  },
  {
    id: 's238',
    sentence: "I ___ him since he left.",
    options: ["haven't seen", "didn't see", "don't see", "hadn't seen"],
    answer: 0,
    blank: "haven't seen",
    translation: '他走以后我就没见过他。',
    note: 'since 引导的时间状语要求主句用现在完成时。',
    tag: 'grammar'
  },
  {
    id: 's239',
    sentence: 'When I got home, my mother ___ dinner.',
    options: ['was cooking', 'cooks', 'has cooked', 'is cooking'],
    answer: 0,
    blank: 'was cooking',
    translation: '我到家时，妈妈正在做晚饭。',
    note: '过去某时刻正在发生的动作用过去进行时。',
    tag: 'grammar'
  },
  {
    id: 's240',
    sentence: 'The letter ___ yesterday.',
    options: ['was sent', 'is sent', 'sent', 'has sent'],
    answer: 0,
    blank: 'was sent',
    translation: '这封信是昨天寄出的。',
    note: 'yesterday 定过去，信是被寄的，用一般过去时的被动语态。',
    tag: 'grammar'
  },
  {
    id: 's241',
    sentence: 'She said she ___ the film before.',
    options: ['had seen', 'has seen', 'saw', 'sees'],
    answer: 0,
    blank: 'had seen',
    translation: '她说她以前看过这部电影。',
    note: '宾语从句的时态要跟主句过去时呼应，更早的动作使用过去完成时。',
    tag: 'grammar'
  },
  {
    id: 's242',
    sentence: 'It ___ for three days.',
    options: ['has been raining', 'rains', 'rained', 'is raining'],
    answer: 0,
    blank: 'has been raining',
    translation: '雨已经下了三天了。',
    note: 'for + 一段时间，且动作还在持续，用现在完成进行时。',
    tag: 'grammar'
  },
  {
    id: 's243',
    sentence: 'He ___ to Beijing three times.',
    options: ['has been', 'has gone', 'went', 'goes'],
    answer: 0,
    blank: 'has been',
    translation: '他去过北京三次。',
    note: 'have been to 表示「去过（已回来）」；have gone to 是「去了（还没回来）」，不能接次数。',
    tag: 'grammar'
  },
  {
    id: 's244',
    sentence: 'Listen! Someone ___ at the door.',
    options: ['is knocking', 'knocks', 'knocked', 'will knock'],
    answer: 0,
    blank: 'is knocking',
    translation: '听！有人在敲门。',
    note: 'Listen! 与 Look! 一样提示现在进行时。',
    tag: 'grammar'
  },

  /* --- 虚拟语气 --- */
  {
    id: 's245',
    sentence: 'If I ___ you, I would accept the offer.',
    options: ['were', 'am', 'will be', 'had been'],
    answer: 0,
    blank: 'were',
    translation: '如果我是你，我会接受这个提议。',
    note: '与现在事实相反，从句用 were，主句用 would do。',
    tag: 'grammar'
  },
  {
    id: 's246',
    sentence: 'If he ___ harder, he would have passed.',
    options: ['had studied', 'studied', 'studies', 'would study'],
    answer: 0,
    blank: 'had studied',
    translation: '如果他当时更努力，就通过了。',
    note: '与过去事实相反：从句 had done，主句 would have done。',
    tag: 'grammar'
  },
  {
    id: 's247',
    sentence: 'I wish I ___ taller.',
    options: ['were', 'am', 'will be', 'had been'],
    answer: 0,
    blank: 'were',
    translation: '我希望自己高一点。',
    note: 'wish 后表示与现在事实相反，用过去式（be 动词一律 were）。',
    tag: 'grammar'
  },
  {
    id: 's248',
    sentence: 'It is necessary that he ___ the report at once.',
    options: ['hand in', 'hands in', 'handed in', 'will hand in'],
    answer: 0,
    blank: 'hand in',
    translation: '他必须马上把报告交上来。',
    note: 'It is necessary that 从句用 (should) + 动词原形，should 可省略。',
    tag: 'grammar'
  },
  {
    id: 's249',
    sentence: 'He talks as if he ___ everything.',
    options: ['knew', 'knows', 'has known', 'will know'],
    answer: 0,
    blank: 'knew',
    translation: '他说话的样子好像什么都懂。',
    note: 'as if 表示与现在事实相反，从句用过去式。',
    tag: 'grammar'
  },
  {
    id: 's250',
    sentence: '___ it not been for your help, we would have failed.',
    options: ['Had', 'If', 'Were', 'Should'],
    answer: 0,
    blank: 'Had',
    translation: '要不是你帮忙，我们就失败了。',
    note: '虚拟条件句省略 if 时把 had 提前倒装：Had it not been for...。',
    tag: 'grammar'
  },
  {
    id: 's251',
    sentence: 'I would rather you ___ tomorrow.',
    options: ['came', 'come', 'will come', 'had come'],
    answer: 0,
    blank: 'came',
    translation: '我宁愿你明天来。',
    note: 'would rather + 从句表示现在的愿望，从句用过去式。',
    tag: 'grammar'
  },
  {
    id: 's252',
    sentence: "It's high time we ___.",
    options: ['left', 'leave', 'will leave', 'had left'],
    answer: 0,
    blank: 'left',
    translation: '我们该走了。',
    note: 'It is high time (that) sb did 是固定的虚拟句式。',
    tag: 'grammar'
  },

  /* --- 倒装与强调 --- */
  {
    id: 's253',
    sentence: 'Never ___ such a beautiful sight.',
    options: ['have I seen', 'I have seen', 'I saw', 'did I saw'],
    answer: 0,
    blank: 'have I seen',
    translation: '我从没见过这么美的景象。',
    note: '否定词 Never 置于句首，主句部分倒装。',
    tag: 'grammar'
  },
  {
    id: 's254',
    sentence: 'Only then ___ the importance of health.',
    options: ['did he realize', 'he realized', 'he did realize', 'realized he'],
    answer: 0,
    blank: 'did he realize',
    translation: '直到那时他才意识到健康的重要性。',
    note: 'Only + 状语置于句首，主句用部分倒装。',
    tag: 'grammar'
  },
  {
    id: 's255',
    sentence: 'Hardly ___ the door when the phone rang.',
    options: ['had he closed', 'he had closed', 'did he close', 'he closed'],
    answer: 0,
    blank: 'had he closed',
    translation: '他刚关上门，电话就响了。',
    note: 'hardly...when 句型，hardly 置句首时用过去完成时并倒装。',
    tag: 'grammar'
  },
  {
    id: 's256',
    sentence: 'So fast ___ that nobody could catch him.',
    options: ['did he run', 'he ran', 'he did run', 'ran he'],
    answer: 0,
    blank: 'did he run',
    translation: '他跑得太快，没人能追上。',
    note: 'so + 形容词/副词置于句首，主句部分倒装。',
    tag: 'grammar'
  },
  {
    id: 's257',
    sentence: 'Not until he left ___ how much he meant to me.',
    options: ['did I realize', 'I realized', 'I did realize', 'realized I'],
    answer: 0,
    blank: 'did I realize',
    translation: '直到他离开，我才意识到他对我多重要。',
    note: 'not until 置于句首时，主句部分倒装（注意与强调句 It was not until... that 区分）。',
    tag: 'grammar'
  },
  {
    id: 's258',
    sentence: 'It was in 2008 ___ the Olympic Games were held in Beijing.',
    options: ['that', 'when', 'which', 'where'],
    answer: 0,
    blank: 'that',
    translation: '奥运会是在 2008 年于北京举办的。',
    note: '强调时间状语的强调句型固定用 that，不能用 when。',
    tag: 'grammar'
  },

  /* --- 主谓一致 --- */
  {
    id: 's259',
    sentence: 'Neither of the answers ___ correct.',
    options: ['is', 'are', 'were', 'be'],
    answer: 0,
    blank: 'is',
    translation: '两个答案都不对。',
    note: 'neither of + 复数名词作主语，谓语用单数。',
    tag: 'grammar'
  },
  {
    id: 's260',
    sentence: 'The number of students ___ increasing.',
    options: ['is', 'are', 'were', 'be'],
    answer: 0,
    blank: 'is',
    translation: '学生人数在增加。',
    note: 'the number of 中心词是 number，谓语用单数。',
    tag: 'grammar'
  },
  {
    id: 's261',
    sentence: 'A number of students ___ absent today.',
    options: ['are', 'is', 'was', 'has'],
    answer: 0,
    blank: 'are',
    translation: '今天有不少学生缺席。',
    note: 'a number of 意思是「许多」，谓语跟后面的复数名词一致。',
    tag: 'grammar'
  },
  {
    id: 's262',
    sentence: 'Each of the boys ___ a prize.',
    options: ['gets', 'get', 'are getting', 'have got'],
    answer: 0,
    blank: 'gets',
    translation: '每个男孩都得到一份奖品。',
    note: 'each of + 复数名词作主语，谓语用单数。',
    tag: 'grammar'
  },
  {
    id: 's263',
    sentence: 'The teacher, together with his students, ___ coming.',
    options: ['is', 'are', 'were', 'be'],
    answer: 0,
    blank: 'is',
    translation: '老师和学生们正往这边来。',
    note: 'together with 引导的部分是插入成分，谓语仍与 the teacher 一致。',
    tag: 'grammar'
  },
  {
    id: 's264',
    sentence: 'Either you or he ___ right.',
    options: ['is', 'are', 'am', 'be'],
    answer: 0,
    blank: 'is',
    translation: '要么你对，要么他对。',
    note: 'either...or 连接主语时遵循就近原则，与 he 一致用 is。',
    tag: 'grammar'
  },

  /* --- 比较级与介词搭配 --- */
  {
    id: 's265',
    sentence: 'This book is ___ than that one.',
    options: ['more interesting', 'most interesting', 'interesting', 'the most interesting'],
    answer: 0,
    blank: 'more interesting',
    translation: '这本书比那本有趣。',
    note: 'than 提示比较级；多音节形容词加 more。',
    tag: 'grammar'
  },
  {
    id: 's266',
    sentence: 'He is the ___ of the two brothers.',
    options: ['taller', 'tallest', 'tall', 'more tall'],
    answer: 0,
    blank: 'taller',
    translation: '两兄弟中他个子高一些。',
    note: 'of the two 表示两者之间比较，用比较级（前面可加 the）。',
    tag: 'grammar'
  },
  {
    id: 's267',
    sentence: 'The more you practice, ___ you will be.',
    options: ['the better', 'better', 'the best', 'best'],
    answer: 0,
    blank: 'the better',
    translation: '练得越多，你就越强。',
    note: 'the + 比较级, the + 比较级 表示「越……越……」。',
    tag: 'grammar'
  },
  {
    id: 's268',
    sentence: 'I prefer tea ___ coffee.',
    options: ['to', 'than', 'over', 'with'],
    answer: 0,
    blank: 'to',
    translation: '比起咖啡我更喜欢茶。',
    note: 'prefer A to B 是固定搭配，不能用 than。',
    tag: 'grammar'
  },
  {
    id: 's269',
    sentence: 'She is good ___ playing the piano.',
    options: ['at', 'in', 'on', 'for'],
    answer: 0,
    blank: 'at',
    translation: '她钢琴弹得好。',
    note: 'be good at doing 擅长做某事。',
    tag: 'grammar'
  },
  {
    id: 's270',
    sentence: 'He is different ___ his brother.',
    options: ['from', 'with', 'by', 'of'],
    answer: 0,
    blank: 'from',
    translation: '他和他哥哥不一样。',
    note: 'be different from 是标准搭配（美式也可用 than，考试以 from 为准）。',
    tag: 'grammar'
  }
]

/** 题库总题数 */
export const SENTENCE_TOTAL = SENTENCE_ITEMS.length

/** 按 id 取题，错题本回放用 */
const BY_ID = new Map<string, SentenceItem>()
SENTENCE_ITEMS.forEach((item) => BY_ID.set(item.id, item))

export function sentenceById(id: string): SentenceItem | undefined {
  return BY_ID.get(id)
}
