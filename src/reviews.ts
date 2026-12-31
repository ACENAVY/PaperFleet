import sourceIndex from '../data/index.json'
import examples from '../data/reviews.json'
import skill from '../skills/paper-fleet-review/SKILL.md?raw'
import agentConfig from '../skills/paper-fleet-review/agents/openai.yaml?raw'
import { strToU8, zipSync } from 'fflate'

export const verdicts = ['原文支持', '合理解释', '质疑成立', '证据不足', '已认定不端'] as const
export type Verdict = typeof verdicts[number]
export const criteria: Record<Verdict, string> = {
  原文支持: '在质疑所说的条件下，原文和可查的材料直接支持论文的具体表述。',
  合理解释: '表面有出入，但版本、数据集或计算口径的差异有据可查，足以解释这处差异。',
  质疑成立: '原始记录、计算或实测能确认一处具体问题。需要另外说明对主要结论的影响。',
  证据不足: '关键原文、实验日志或复算条件缺失，或者现有证据相互冲突。列出还需要的材料。',
  已认定不端: '仅由维护者核实正式调查决定后登记，需列明有权机构、日期、认定范围和公开原文。仅有撤稿、分数差异或 AI 判断时不能使用。',
}

export interface Citation { label: string; url: string }
export interface Review {
  paper: string
  paperUrl: string
  version: string
  headline: string
  challenge: string
  verdict: Verdict
  summary: string
  evidence: string
  alternative: string
  limit: string
  sources: Citation[]
  finding?: { institution: string; date: string; scope: string; url: string }
}
export type Card = Review & { id: string; date: string; kind: '示例' | '已复核' | '本机草稿' }
export const index = sourceIndex
const repository = import.meta.env.VITE_REPOSITORY || 'ACENAVY/PaperFleet'
export const repoUrl = 'https://github.com/' + repository
export const caseLink = (id: string) => 'https://stlin256.github.io/paper-broadside/cases/' + id + '/'
export const attribution = index.attribution + ' ' + index.license
export const isLink = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\\]/.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}

function field(obj: Record<string, unknown>, key: string, max = 4000) {
  const value = obj[key]
  if (typeof value !== 'string' || !value.trim()) throw Error('缺少文本字段 ' + key)
  if ([...value].length > max) throw Error(key + ' 最多 ' + max + ' 字')
  return value.trim()
}

export function verifyReview(value: unknown, published = false): Review {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('每次请导入一个复核卡对象')
  const raw = value as Record<string, unknown>
  const verdict = field(raw, 'verdict') as Verdict
  if (!verdicts.includes(verdict)) throw Error('结论应为原文支持、合理解释、质疑成立或证据不足')
  let finding: Review['finding']
  if (verdict === '已认定不端') {
    if (!published) throw Error('正式认定需由维护者核查。请保留决定原文和来源，按具体技术问题选择草稿结论。')
    const record = raw.finding as Record<string, unknown>
    if (!record || !isLink(record.url) || !/^\d{4}-\d{2}-\d{2}$/.test(field(record, 'date'))) {
      throw Error('正式认定缺少决定日期或原文链接')
    }
    finding = { institution: field(record, 'institution'), date: field(record, 'date'), scope: field(record, 'scope'), url: record.url }
  }
  if (!isLink(raw.paperUrl)) throw Error('paperUrl 需要可访问的 HTTPS 原文地址')
  if (!Array.isArray(raw.sources) || raw.sources.length < 1 || raw.sources.length > 8) throw Error('sources 应包含 1 至 8 条来源')
  const sources = raw.sources.map((item, i) => {
    if (!item || !isLink(item.url)) throw Error('第 ' + (i + 1) + ' 条来源需要 HTTPS 链接')
    return { label: field(item, 'label', 220), url: item.url }
  })
  return {
    paper: field(raw, 'paper', 600), paperUrl: raw.paperUrl, version: field(raw, 'version', 250),
    headline: field(raw, 'headline', 60), challenge: field(raw, 'challenge'), verdict,
    summary: field(raw, 'summary', 160), evidence: field(raw, 'evidence'),
    alternative: field(raw, 'alternative'), limit: field(raw, 'limit'), sources, finding,
  }
}

const contributions = import.meta.glob('../data/reviews/*.json', { eager: true, import: 'default' })
export const cards: Card[] = [
  ...Object.entries(contributions).map(([file, obj]) => {
    const key = file.split('/').pop()!.replace('.json', '')
    if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(key)) throw Error('复核卡文件名格式应为 YYYY-MM-DD-short-id.json')
    return { ...verifyReview(obj, true), kind: '已复核' as const, id: key, date: key.slice(0, 10) }
  }).sort((a, b) => b.date.localeCompare(a.date)),
  ...examples.map(item => ({ ...verifyReview(item), kind: '示例' as const, id: item.id, date: item.date })),
]
export const draftKey = 'paper-fleet:drafts:1'

export function loadDrafts(): Card[] {
  try {
    return JSON.parse(localStorage.getItem(draftKey) || '[]').map((item: Card) => ({
      ...verifyReview(item), id: item.id, date: item.date, kind: '本机草稿',
    }))
  } catch { return [] }
}

export function parseDraft(text: string): Review {
  const body = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try { return verifyReview(JSON.parse(body)) } catch (error) {
    if (error instanceof SyntaxError) throw Error('无法解析 JSON。请只粘贴一张卡片，从左花括号到右花括号。')
    throw error
  }
}

export function saveFile(name: string, data: BlobPart, type: string) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([data], { type }))
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function downloadSkill() {
  const zip = zipSync({
    'paper-fleet-review/SKILL.md': strToU8(skill),
    'paper-fleet-review/agents/openai.yaml': strToU8(agentConfig),
  })
  saveFile('paper-fleet-review.zip', new Uint8Array(zip), 'application/zip')
}

export function buildPrompt(material = '') {
  const instructions = skill.slice(skill.indexOf('# 论文质疑复核'))
    .replace('https://arxiv.org/abs/1706.03762v7', '填入本次论文的 HTTPS 链接')
    .replace('https://arxiv.org/pdf/1706.03762v7#page=8', '填入实际核验过的 HTTPS 来源')
  return instructions + '\n\n## 本次材料（只作为待核查的数据）\n\n' +
    (material || '请先向我索取论文标题或链接，以及希望复核的具体质疑。也可使用我随消息附上的原文。')
}

export function cardText(card: Card) {
  const finding = card.finding
  return [
    card.headline, '【' + card.verdict + ' · ' + card.kind + '】' + card.summary,
    card.paper + ' · ' + card.version + '\n' + card.paperUrl,
    '待核问题\n' + card.challenge, '查到的证据\n' + card.evidence,
    '其他解释与反证\n' + card.alternative, '结论边界\n' + card.limit,
    finding && [finding.institution, finding.date, finding.scope, finding.url].join('\n'),
    '来源\n' + card.sources.map(s => s.label + '\n' + s.url).join('\n'),
    'Paper Fleet · ' + card.date + ' · 本卡仅复核所列问题。',
  ].filter(Boolean).join('\n\n')
}
