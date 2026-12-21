/**
 * 48 个音素单独发音的文件名（不含路径），由 scripts/build-phoneme-audio.mjs 生成。
 * 音频在 src/static/phonemes/<slug>.mp3，打进主包；不要手写这张表。
 */
export const PHONEME_AUDIO: Record<string, string> = {
  'iː': 'i-long',
  'ɪ': 'i-short',
  'e': 'e',
  'æ': 'a-short',
  'ɑː': 'aa-long',
  'ʌ': 'u-open',
  'ɔː': 'aw-long',
  'ɒ': 'o-short',
  'uː': 'u-long',
  'ʊ': 'u-short',
  'ɜː': 'er-long',
  'ə': 'schwa',
  'eɪ': 'ei',
  'aɪ': 'ai',
  'ɔɪ': 'oi',
  'aʊ': 'au',
  'əʊ': 'ou',
  'ɪə': 'ia',
  'eə': 'ea',
  'ʊə': 'ua',
  'p': 'p',
  'b': 'b',
  't': 't',
  'd': 'd',
  'k': 'k',
  'g': 'g',
  'f': 'f',
  'v': 'v',
  's': 's',
  'z': 'z',
  'θ': 'th-voiceless',
  'ð': 'th-voiced',
  'ʃ': 'sh',
  'ʒ': 'zh',
  'tʃ': 'ch',
  'dʒ': 'j-voiced',
  'tr': 'tr',
  'dr': 'dr',
  'ts': 'ts',
  'dz': 'dz',
  'm': 'm',
  'n': 'n',
  'ŋ': 'ng',
  'h': 'h',
  'l': 'l',
  'r': 'r',
  'j': 'y',
  'w': 'w'
}

/** 音素发音文件的完整路径，找不到返回 null */
export function phonemeAudioPath(sym: string): string | null {
  const slug = PHONEME_AUDIO[sym]
  return slug ? `/static/phonemes/${slug}.mp3` : null
}
