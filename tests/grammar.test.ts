import { describe, expect, it } from 'vitest'
import {
  GRAMMAR_SECTIONS,
  GRAMMAR_TERMS,
  GRAMMAR_TOTAL,
  grammarTermById
} from '@/data/grammar'

describe('语法基础条目', () => {
  it('三组齐全，条目总数与导出一致，id 不重复', () => {
    expect(GRAMMAR_SECTIONS.map((s) => s.key)).toEqual(['part', 'member', 'pattern'])
    expect(GRAMMAR_TOTAL).toBe(GRAMMAR_TERMS.length)
    expect(new Set(GRAMMAR_TERMS.map((t) => t.id)).size).toBe(GRAMMAR_TOTAL)
    // 词性 10（含数词、感叹词）+ 句子成分 6 + 五大句型 5
    expect(GRAMMAR_SECTIONS.map((s) => s.items.length)).toEqual([10, 6, 5])
  })

  it('每组都有名字和说明', () => {
    for (const section of GRAMMAR_SECTIONS) {
      expect(section.name.trim().length, section.key).toBeGreaterThan(0)
      expect(section.desc.trim().length, section.key).toBeGreaterThan(0)
    }
  })

  it('每个字段都不为空：定义、怎么认、例句、标注、译文、考点', () => {
    for (const term of GRAMMAR_TERMS) {
      expect(term.name.trim().length, term.id).toBeGreaterThan(0)
      expect(term.latin.trim().length, term.id).toBeGreaterThan(0)
      expect(term.brief.trim().length, term.id).toBeGreaterThan(0)
      expect(term.howTo.trim().length, term.id).toBeGreaterThan(0)
      expect(term.example.trim().length, term.id).toBeGreaterThan(0)
      expect(term.marks.trim().length, term.id).toBeGreaterThan(0)
      expect(term.translation.trim().length, term.id).toBeGreaterThan(0)
      expect(term.exam.trim().length, term.id).toBeGreaterThan(0)
    }
  })

  it('例句是完整句子：首字母大写、以句末标点收尾', () => {
    for (const term of GRAMMAR_TERMS) {
      expect(/^[A-Z]/.test(term.example), term.id).toBe(true)
      expect(/[.?!]$/.test(term.example), term.id).toBe(true)
    }
  })

  it('例句里不出现未解释的标记符号，纯文本就能渲染', () => {
    for (const term of GRAMMAR_TERMS) {
      expect(/[*_`<>]/.test(term.example), term.id).toBe(false)
      expect(/[*_`<>]/.test(term.marks), term.id).toBe(false)
    }
  })

  it('能按 id 找回条目', () => {
    expect(grammarTermById('noun')?.name).toBe('名词')
    expect(grammarTermById('subject')?.name).toBe('主语')
    expect(grammarTermById('not-exist')).toBeUndefined()
  })
})
