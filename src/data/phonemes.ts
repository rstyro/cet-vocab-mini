/**
 * 48 个英语音素的教学元数据（DJ 英式音标）。
 *
 * 只放「讲什么」：中文近似、口型一句话、易混提醒、清浊配对、经典最小对立对。
 * 不放例词——例词全部来自词库，由 scripts/build-phoneme-words.mjs 生成到
 * data/phonemeWords.ts，这样用户点开 /θ/ 看到的都是自己正在背的词。
 *
 * 分组口径跟国内教材一致：元音 20（单元音 12 + 双元音 8），辅音 28。
 * 顺序也按教材习惯排，音标馆直接按这个数组渲染，不要再排序。
 */

/** 单元音 / 双元音 / 辅音 */
export type PhonemeGroup = 'mono' | 'diph' | 'cons'

export interface Phoneme {
  /** 音标符号，如 `iː`、`tʃ` */
  sym: string
  group: PhonemeGroup
  /**
   * 中文谐音，宫格里直接显示的短标签。
   * 规则：一律给一个能读出声的字 + 括号里补口型/清浊（如 `丝（咬舌，浊）`），
   * 不要写「唇齿浊音」这类纯术语——学生照着读不出来。括号里也不要带出这个
   * 音素之外的元音，否则会多读一个音节（比如 /w/ 写成「哇」就会被读成「w-a」）。
   */
  chinese: string
  /** 口型提示，一句话说完怎么做 */
  mouth: string
  /** 易混提醒（china 学习者最容易错的地方） */
  trap?: string
  /** 清浊配对音素（辅音用，如 p 的配对是 b） */
  pair?: string
  /** 经典最小对立对，只做展示，不带音频 */
  pairs?: readonly (readonly [string, string])[]
}

export const PHONEMES: readonly Phoneme[] = [
  /* ---------- 单元音 12 ---------- */
  {
    sym: 'iː',
    group: 'mono',
    chinese: '衣（长）',
    mouth: '嘴角向两边拉开像微笑，舌前部抬高贴近上颚，声音拉长。',
    trap: 'ship 里的短音不是它，ship 和 sheep 差的就是这一口气的长短。',
    pairs: [
      ['ship', 'sheep'],
      ['sit', 'seat'],
      ['fill', 'feel']
    ]
  },
  {
    sym: 'ɪ',
    group: 'mono',
    chinese: '衣（短松）',
    mouth: '口型比 iː 松，下巴略降，舌前部抬起但不绷紧，短促收住。',
    trap: '它不是「短一点的 iː」，而是另一个音，介于「衣」和「诶」之间。',
    pairs: [
      ['ship', 'sheep'],
      ['bit', 'beat'],
      ['live', 'leave']
    ]
  },
  {
    sym: 'e',
    group: 'mono',
    chinese: '诶（短）',
    mouth: '嘴角微向两边拉，舌前部半抬，开口比 ɪ 大一些。',
    trap: '不要读成「诶依」的双元音，只发前半截。',
    pairs: [
      ['bed', 'bad'],
      ['pen', 'pan'],
      ['said', 'sad']
    ]
  },
  {
    sym: 'æ',
    group: 'mono',
    chinese: '哎（大开口）',
    mouth: '下巴明显下压，嘴角向两边拉，舌尖抵住下齿背。',
    trap: '不是「爱」，嘴要真的张开，否则和 e 分不开。',
    pairs: [
      ['bad', 'bed'],
      ['man', 'men'],
      ['sat', 'set']
    ]
  },
  {
    sym: 'ɑː',
    group: 'mono',
    chinese: '啊（长，口最大）',
    mouth: '嘴张大，舌位靠后放平，像医生看喉咙时让你发的「啊」。',
    trap: '比 ʌ 开口大、舌位更靠后，别发成短促的「啊」。',
    pairs: [
      ['cart', 'cut'],
      ['heart', 'hut']
    ]
  },
  {
    sym: 'ʌ',
    group: 'mono',
    chinese: '啊（短松）',
    mouth: '口型半开，舌中部放松，声音短促不拖。',
    trap: '别读成「阿」，也不用张大嘴；英式里 cut、luck 就是它。',
    pairs: [
      ['cut', 'cart'],
      ['luck', 'lark']
    ]
  },
  {
    sym: 'ɔː',
    group: 'mono',
    chinese: '哦（长，圆唇）',
    mouth: '双唇收圆并向前突，舌后部抬起，声音拉长。',
    trap: '比 ɒ 唇更圆更紧，长度也要够。',
    pairs: [
      ['port', 'pot'],
      ['walk', 'wok']
    ]
  },
  {
    sym: 'ɒ',
    group: 'mono',
    chinese: '哦（短，口略大）',
    mouth: '双唇略圆但放松，开口比 ɔː 大，短促收住。',
    trap: 'hot、dog 里的元音，别拖成长音「哦」。',
    pairs: [
      ['pot', 'port'],
      ['cod', 'cord']
    ]
  },
  {
    sym: 'uː',
    group: 'mono',
    chinese: '乌（长，紧）',
    mouth: '双唇收圆并用力前突，舌后部抬高，声音拉长。',
    trap: '和 ʊ 差在唇的紧张度与长度，fool 和 full 不是一回事。',
    pairs: [
      ['fool', 'full'],
      ['pool', 'pull']
    ]
  },
  {
    sym: 'ʊ',
    group: 'mono',
    chinese: '乌（短松）',
    mouth: '双唇略圆但不紧张，短促放松。',
    trap: 'book、good 里的元音，不要坐到 uː 上。',
    pairs: [
      ['full', 'fool'],
      ['pull', 'pool']
    ]
  },
  {
    sym: 'ɜː',
    group: 'mono',
    chinese: '额（长）',
    mouth: '双唇自然放松微张，舌中部抬起，声音拉长。',
    trap: 'bird、work 里的元音，别带卷舌读成「儿」。',
    pairs: [['bird', 'bed']]
  },
  {
    sym: 'ə',
    group: 'mono',
    chinese: '额（极轻）',
    mouth: '最松弛的短音，嘴唇和舌头都不用力，一带而过。',
    trap: '只出现在非重读音节，about 的第一个音就是它，读重了整个词就变形。'
  },

  /* ---------- 双元音 8 ---------- */
  {
    sym: 'eɪ',
    group: 'diph',
    chinese: '诶（带尾音）',
    mouth: '先发 e，再滑向 ɪ，前重后轻，中间不要断开。',
    trap: '别读成单音「诶」，要有明显的滑动。',
    pairs: [
      ['late', 'let'],
      ['pain', 'pen']
    ]
  },
  {
    sym: 'aɪ',
    group: 'diph',
    chinese: '爱',
    mouth: '从张口的 a 滑向 ɪ，开口由大变小。',
    trap: '起点更接近「哎」而不是「啊」，like 不是「拉伊克」。',
    pairs: [['like', 'lack']]
  },
  {
    sym: 'ɔɪ',
    group: 'diph',
    chinese: '哦衣',
    mouth: '从圆唇的 ɔ 滑向 ɪ，唇形由圆变扁。',
    trap: 'boy、voice 里的音，别拆成两个独立音节。',
    pairs: [['boil', 'bile']]
  },
  {
    sym: 'aʊ',
    group: 'diph',
    chinese: '奥',
    mouth: '从张口的 a 滑向 ʊ，唇形由开到圆。',
    trap: 'house、now 里的音，收尾要收到 ʊ 上。',
    pairs: [['now', 'no']]
  },
  {
    sym: 'əʊ',
    group: 'diph',
    chinese: '欧',
    mouth: '从松弛的 ə 滑向 ʊ，唇形由放松变圆。',
    trap: 'go、home 里的音，别读成一个扁平的「欧」。',
    pairs: [['coat', 'caught']]
  },
  {
    sym: 'ɪə',
    group: 'diph',
    chinese: '伊额',
    mouth: '从 ɪ 滑向 ə，前重后轻，尾巴很轻。',
    trap: 'here、idea 里的音，后面不要再加 r 的音。',
    pairs: [['here', 'hair']]
  },
  {
    sym: 'eə',
    group: 'diph',
    chinese: '诶额',
    mouth: '从 e 滑向 ə，前重后轻。',
    trap: 'care、air 里的音，和 ɪə 的区别在起点。',
    pairs: [['hair', 'here']]
  },
  {
    sym: 'ʊə',
    group: 'diph',
    chinese: '乌额',
    mouth: '从 ʊ 滑向 ə，唇由圆变松。',
    trap: 'tour、sure 里的音，现代口音里常并入 ɔː，听到别慌。',
    pairs: [['tour', 'tore']]
  },

  /* ---------- 辅音 28 ---------- */
  {
    sym: 'p',
    group: 'cons',
    chinese: '泼（不振动）',
    mouth: '双唇紧闭再突然放开，只出气流，声带不振动。',
    trap: '手放嘴前应该感到一股气；放在 s 后面要不送气，sport 别读成「斯破特」。',
    pair: 'b',
    pairs: [['pat', 'bat']]
  },
  {
    sym: 'b',
    group: 'cons',
    chinese: '波（振动）',
    mouth: '口型同 p，但声带要振动。',
    trap: '词尾的 b 要收住，别拖成「波」再带个元音。',
    pair: 'p',
    pairs: [['bat', 'pat']]
  },
  {
    sym: 't',
    group: 'cons',
    chinese: '特（不振动）',
    mouth: '舌尖抵上齿龈，突然放开并送气。',
    trap: 'st 后面不送气，stay 别读成「斯特诶」。',
    pair: 'd',
    pairs: [['ten', 'den']]
  },
  {
    sym: 'd',
    group: 'cons',
    chinese: '得（振动）',
    mouth: '舌位同 t，声带振动。',
    trap: '词尾 d 轻收即可，不必读成完整的「得」。',
    pair: 't',
    pairs: [['den', 'ten']]
  },
  {
    sym: 'k',
    group: 'cons',
    chinese: '克（不振动）',
    mouth: '舌根抵软腭，突然放开送气。',
    trap: 'sk 后面不送气，sky 别读成「斯凯」。',
    pair: 'g',
    pairs: [['coat', 'goat']]
  },
  {
    sym: 'g',
    group: 'cons',
    chinese: '格（振动）',
    mouth: '舌位同 k，声带振动。',
    trap: 'ng 组合里的 g 常常不发音，sing 没有「格」的尾巴。',
    pair: 'k',
    pairs: [['goat', 'coat']]
  },
  {
    sym: 'f',
    group: 'cons',
    chinese: '夫（咬唇）',
    mouth: '上齿轻触下唇，气流从缝隙擦出，不振动。',
    trap: '不能用「呼」代替，上齿必须碰到下唇。',
    pair: 'v',
    pairs: [['fan', 'van']]
  },
  {
    sym: 'v',
    group: 'cons',
    chinese: '夫（咬唇，浊）',
    mouth: '唇齿位置同 f，声带振动。',
    trap: '最容易错成 w；very 不是「威瑞」，上齿要咬住下唇。',
    pair: 'f',
    pairs: [
      ['van', 'fan'],
      ['vest', 'west']
    ]
  },
  {
    sym: 's',
    group: 'cons',
    chinese: '丝',
    mouth: '舌尖靠近齿龈留一条窄缝，气流擦出，不振动。',
    trap: '别和 θ 混，sink 和 think 是两个词。',
    pair: 'z',
    pairs: [['sip', 'zip']]
  },
  {
    sym: 'z',
    group: 'cons',
    chinese: '丝（浊）',
    mouth: '口型同 s，声带振动。',
    trap: '复数和三单的 s 常读 z，bags 的尾巴要振动，别读成清音的「丝」。',
    pair: 's',
    pairs: [['zip', 'sip']]
  },
  {
    sym: 'θ',
    group: 'cons',
    chinese: '丝（咬舌，清）',
    mouth: '舌尖轻放在上下齿之间，气流从齿缝擦出，不振动。',
    trap: '不要用 s 代替；think 不是 sink，three 不是「斯瑞」。',
    pair: 'ð',
    pairs: [
      ['think', 'sink'],
      ['thick', 'sick']
    ]
  },
  {
    sym: 'ð',
    group: 'cons',
    chinese: '丝（咬舌，浊）',
    mouth: '舌位同 θ，声带振动。',
    trap: 'the、this、they 的开头，别读成 z 或 d。',
    pair: 'θ',
    pairs: [['then', 'zen']]
  },
  {
    sym: 'ʃ',
    group: 'cons',
    chinese: '嘘',
    mouth: '双唇略前突，舌面靠近硬腭，气流擦出，不振动。',
    trap: '中文「西」带舌前部抬起，ʃ 要更靠后、唇更圆。',
    pair: 'ʒ',
    pairs: [['ship', 'chip']]
  },
  {
    sym: 'ʒ',
    group: 'cons',
    chinese: '浊的「嘘」',
    mouth: '口型同 ʃ，声带振动。',
    trap: 'measure、usually 里的 s 就是它，别读成「日」。',
    pair: 'ʃ'
  },
  {
    sym: 'tʃ',
    group: 'cons',
    chinese: '吃（不卷舌）',
    mouth: 't 与 ʃ 快速连发，舌尖不卷。',
    trap: '别读成中文「吃」的卷舌音。',
    pair: 'dʒ',
    pairs: [['cheap', 'jeep']]
  },
  {
    sym: 'dʒ',
    group: 'cons',
    chinese: '之（不卷舌）',
    mouth: 'd 与 ʒ 快速连发，舌尖不卷。',
    trap: 'judge、age 里的音，别读成中文「知」。',
    pair: 'tʃ',
    pairs: [['jeep', 'cheap']]
  },
  {
    sym: 'tr',
    group: 'cons',
    chinese: 't+r 连发',
    mouth:
      '它不是一个音，是两个：先发 t——舌尖顶住上齿龈、短促爆破送气；舌尖马上卷起来发 r（卷起但别碰上腭，双唇略圆）。两个动作接在一口气里，中间不塞任何元音。',
    trap:
      'tree 只有一个音节。读成「特-瑞」是把 t 后面塞了个 ə，读成中文「戳」是把舌尖卷上去摩擦了——两种都错。自测：慢速拆成 t…r… 没问题后逐渐加速，加不出元音才算对。',
    pair: 'dr',
    pairs: [['try', 'dry']]
  },
  {
    sym: 'dr',
    group: 'cons',
    chinese: 'd+r 连发',
    mouth:
      '同样两个音：先发 d——舌尖顶住上齿龈、放开时不送气但声带要振动；舌尖马上卷起来发 r，中间不塞元音。',
    trap:
      'dream 别读成「德-瑞姆」，也别读成中文「卓」。「卓」是卷舌摩擦还带 uo，等于两个音节；d 的浊在滑向 r 时不能松掉。',
    pair: 'tr',
    pairs: [['dry', 'try']]
  },
  {
    sym: 'ts',
    group: 'cons',
    chinese: '次',
    mouth: 't 与 s 快速连发，像「次」的收尾。',
    trap: '只出现在词尾或复数，cats 的尾巴就是它。',
    pair: 'dz',
    pairs: [['cats', 'kids']]
  },
  {
    sym: 'dz',
    group: 'cons',
    chinese: '次（振动）',
    mouth: 'd 与 z 快速连发。',
    trap: 'kids、goods 的尾巴，比单独的 z 更短促。',
    pair: 'ts',
    pairs: [['kids', 'cats']]
  },
  {
    sym: 'm',
    group: 'cons',
    chinese: '姆',
    mouth: '双唇闭合，气流全部从鼻子出。',
    trap: '词尾 m 要闭嘴收住，别变成 n。',
    pairs: [['sum', 'sun']]
  },
  {
    sym: 'n',
    group: 'cons',
    chinese: '嗯（舌尖）',
    mouth: '舌尖抵上齿龈，气流从鼻子出。',
    trap: '和 ŋ 的区别在舌尖还是舌根。',
    pairs: [['sun', 'sung']]
  },
  {
    sym: 'ŋ',
    group: 'cons',
    chinese: '嗯（舌根）',
    mouth: '舌根抵住软腭，气流从鼻子出。',
    trap: 'sing 的尾巴只有鼻音，后面没有 g 音，也不要把舌尖顶上齿龈。',
    pairs: [
      ['thin', 'thing'],
      ['sin', 'sing']
    ]
  },
  {
    sym: 'h',
    group: 'cons',
    chinese: '喝（轻）',
    mouth: '气流从喉咙轻擦而出，声带不振动。',
    trap: '只出气，喉部不要摩擦出中文「喝」的浊感。'
  },
  {
    sym: 'l',
    group: 'cons',
    chinese: '勒',
    mouth: '舌尖抵上齿龈，气流从舌头两侧流出。',
    trap: '词尾的 l（feel、milk）要把舌尖留在齿龈上「含住」，不要读成「欧」。',
    pairs: [['light', 'right']]
  },
  {
    sym: 'r',
    group: 'cons',
    chinese: '日（卷舌，轻）',
    mouth: '舌尖卷起靠近齿龈后但不接触，双唇略圆。',
    trap: '不要卷成中文「儿」，舌尖也不能碰到上颚或擦出「日」的摩擦声，否则会发成 l。',
    pairs: [['right', 'light']]
  },
  {
    sym: 'j',
    group: 'cons',
    chinese: '衣（开头）',
    mouth: '舌前部抬向硬腭，快速滑向后面的元音。',
    trap: 'yes、year 的开头，很短，不要拖成「衣」再起音。'
  },
  {
    sym: 'w',
    group: 'cons',
    chinese: '乌（开头）',
    mouth: '双唇收圆前突，再快速滑向元音。',
    trap: '和 v 的区别是双唇不碰上齿，west 不是 vest。',
    pairs: [['west', 'vest']]
  }
]

/** 分组展示信息，音标馆按这个顺序出现 */
export const PHONEME_GROUPS: readonly {
  key: PhonemeGroup
  name: string
  desc: string
}[] = [
  { key: 'mono', name: '单元音', desc: '12 个，决定像不像' },
  { key: 'diph', name: '双元音', desc: '8 个，重点是滑动' },
  { key: 'cons', name: '辅音', desc: '28 个，按清浊成对记' }
]

/** 音素总数，页面算进度用 */
export const PHONEME_COUNT = PHONEMES.length

const bySym = new Map(PHONEMES.map((p) => [p.sym, p]))

/** 按符号取元数据，找不到返回 undefined（外部数据里出现陌生符号时不至于崩） */
export function phonemeOf(sym: string): Phoneme | undefined {
  return bySym.get(sym)
}
