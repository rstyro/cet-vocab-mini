/**
 * 生成 48 个音素的单独发音（mp3），供音标馆「听单音」使用。
 *
 * 为什么用 eSpeak-NG：微信小程序不能联网取音频，也没法在线 TTS；而「单音素」
 * 不像单词那样能找到现成可下载的授权素材（Wikipedia 的 IPA 录音在国内不稳定）。
 * eSpeak-NG 支持直接给音素串（`[[S]]`），音色机械但发音位置准确、48 个音口径统一，
 * 对「/ʃ/ 到底怎么发」这件事是够用的；以后要换成真人录音，只要替换同名 mp3。
 *
 * 用法（生成物已提交，平时不用跑）：
 *   # espeak-ng 只在重新生成时需要，装到临时目录，不写进本项目依赖
 *   mkdir -p /tmp/phon && cd /tmp/phon && npm i espeak-ng
 *   ESPEAK_NG_PATH=/tmp/phon/node_modules/espeak-ng/dist/espeak-ng.js \
 *     node scripts/build-phoneme-audio.mjs            # 写到 src/static/phonemes
 *   node scripts/build-phoneme-audio.mjs --dry-run    # 只报告，不写索引
 *
 * 依赖 ffmpeg 在 PATH 里（或用 FFMPEG_BIN 指定），用来剪掉首尾静音、统一音量、转 mp3。
 * 音素 → eSpeak 记号的对应关系用 --ipa 回读校验过，见 MNEMONICS 注释。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** 音素 → [文件名, eSpeak 记号]；eSpeak 用 en-gb（本项目词库是 DJ 英式） */
const MNEMONICS = {
  // 单元音
  'iː': ['i-long', 'i:'],
  'ɪ': ['i-short', 'I'],
  e: ['e', 'e'],
  'æ': ['a-short', 'a'],
  'ɑː': ['aa-long', 'A:'],
  'ʌ': ['u-open', 'V'],
  'ɔː': ['aw-long', 'O:'],
  'ɒ': ['o-short', '0'],
  'uː': ['u-long', 'u:'],
  'ʊ': ['u-short', 'U'],
  'ɜː': ['er-long', '3:'],
  ə: ['schwa', '@'],
  // 双元音：əʊ 用 oU（@U 会插出 r 音）、ɪə 用 i@（I@ 会断成两个音节）
  'eɪ': ['ei', 'eI'],
  'aɪ': ['ai', 'aI'],
  'ɔɪ': ['oi', 'OI'],
  'aʊ': ['au', 'aU'],
  'əʊ': ['ou', 'oU'],
  'ɪə': ['ia', 'i@'],
  'eə': ['ea', 'e@'],
  'ʊə': ['ua', 'U@'],
  // 辅音：浊爆破音 b/d/g/dʒ 不带元音时 eSpeak 只吐静音（-91dB），
  // 只能挂一个轻读的 ə 才听得见，这也是课堂上教 /b/ 读「bə」的做法
  p: ['p', 'p'],
  b: ['b', 'b@'],
  t: ['t', 't'],
  d: ['d', 'd@'],
  k: ['k', 'k'],
  g: ['g', 'g@'],
  f: ['f', 'f'],
  v: ['v', 'v'],
  s: ['s', 's'],
  z: ['z', 'z'],
  'θ': ['th-voiceless', 'T'],
  'ð': ['th-voiced', 'D'],
  'ʃ': ['sh', 'S'],
  'ʒ': ['zh', 'Z'],
  'tʃ': ['ch', 'tS'],
  'dʒ': ['j-voiced', 'dZ@'],
  tr: ['tr', 'tr'],
  dr: ['dr', 'dr'],
  ts: ['ts', 'ts'],
  dz: ['dz', 'dz'],
  m: ['m', 'm'],
  n: ['n', 'n'],
  'ŋ': ['ng', 'N'],
  h: ['h', 'h'],
  l: ['l', 'l'],
  r: ['r', 'r'],
  j: ['y', 'j'],
  w: ['w', 'w']
}

const OUT_DIR = 'src/static/phonemes'
const FFMPEG = process.env.FFMPEG_BIN || 'ffmpeg'
const DRY = process.argv.includes('--dry-run')

/** 剪首尾静音 → 前后各留一点 → 音量统一到 -18 LUFS → 32kbps 单声道 mp3 */
const FILTER = [
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.01',
  'areverse',
  'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.01',
  'areverse',
  'adelay=30',
  'loudnorm=I=-18:TP=-3:LRA=9',
  'apad=pad_dur=0.12'
].join(',')

/** 片段峰值电平（dB），用来拦静音；取不到就返回 0 */
function maxVolume(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], {
    encoding: 'utf8'
  })
  const matched = String(r.stderr || '').match(/max_volume: (-?[\d.]+) dB/)
  return matched ? Number(matched[1]) : 0
}

async function main() {
  let ESpeakNg
  try {
    const id = process.env.ESPEAK_NG_PATH
      ? pathToFileURL(process.env.ESPEAK_NG_PATH).href
      : 'espeak-ng'
    ;({ default: ESpeakNg } = await import(id))
  } catch {
    console.error(
      '缺少 espeak-ng：装到临时目录后指定 ESPEAK_NG_PATH，见文件头用法'
    )
    process.exit(1)
  }

  const tmp = join(tmpdir(), 'phoneme-audio')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  if (!DRY) mkdirSync(OUT_DIR, { recursive: true })

  const rows = []
  for (const [sym, [slug, mnemonic]] of Object.entries(MNEMONICS)) {
    const wav = join(tmp, `${slug}.wav`)
    const mp3 = join(OUT_DIR, `${slug}.mp3`)

    const mod = await ESpeakNg({
      arguments: ['-v', 'en-gb', '-s', '120', '-w', wav, `[[${mnemonic}]]`],
      print: () => {},
      printErr: () => {}
    })
    // wasm 里的虚拟文件系统，要自己捞出来落盘
    writeFileSync(wav, mod.FS.readFile(wav))

    // 静音片段直接拦下：LAME 编码空音会断言崩溃，而且静音文件上线就是 bug
    const level = maxVolume(wav)
    if (level < -60) {
      console.error(`✗ ${sym} ([[${mnemonic}]]) 合成结果是静音（max ${level} dB），检查记号`)
      process.exitCode = 1
      continue
    }

    execFileSync(
      FFMPEG,
      ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '22050', '-b:a', '32k', '-af', FILTER, mp3],
      { stdio: 'inherit' }
    )

    const size = readFileSync(mp3).length
    rows.push({ sym, slug, size, level })
  }

  if (DRY) console.log(`(dry-run) 已经生成 ${rows.length} 个文件到 ${OUT_DIR}，但没有写索引`)
  const map = rows.map((r) => `  '${r.sym}': '${r.slug}'`).join(',\n')
  const content = `/**
 * 48 个音素单独发音的文件名（不含路径），由 scripts/build-phoneme-audio.mjs 生成。
 * 音频在 src/static/phonemes/<slug>.mp3，打进主包；不要手写这张表。
 */
export const PHONEME_AUDIO: Record<string, string> = {
${map}
}

/** 音素发音文件的完整路径，找不到返回 null */
export function phonemeAudioPath(sym: string): string | null {
  const slug = PHONEME_AUDIO[sym]
  return slug ? \`/static/phonemes/\${slug}.mp3\` : null
}
`
  writeFileSync('src/data/phonemeAudio.ts', content)

  const total = rows.reduce((n, r) => n + r.size, 0)
  console.log(`共 ${rows.length} 个音素，合计 ${(total / 1024).toFixed(1)} KB`)
  const big = [...rows].sort((a, b) => b.size - a.size).slice(0, 5)
  console.log('最大的几个：', big.map((r) => `${r.slug} ${r.size}B`).join(' '))
  const small = [...rows].sort((a, b) => a.size - b.size).slice(0, 5)
  console.log('最小的几个：', small.map((r) => `${r.slug} ${r.size}B`).join(' '))
  if (!existsSync('src/data/phonemeAudio.ts')) console.error('索引没写成功')
}

main()
