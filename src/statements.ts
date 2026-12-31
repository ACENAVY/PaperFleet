import raw from '../data/statements.json'
import { cards, isLink, type Card } from './reviews'

const states = ['待核实','复算吻合','原文可核','证据不足','已核实失实','已更正','复议中']
export interface Statement {
  id: string; topic: string; platform: string; account: string; date: string; url: string; cardId: string
  claim: string; status: string; explanation: string; evidence: string
  role: string; group: string; reviewRequired?: boolean; profileUrl?: string
  response?: string; review?: { reviewers: number[]; decision: string; date: string; noConflict: boolean }
}

export function publicIdentity(row:Statement) {
  if (row.profileUrl) return row.profileUrl
  if (row.platform==='脉脉') return ''
  return row.account.trim().toLowerCase()
}

export function tally(rows: Statement[]) {
  return {
    total: rows.length,
    supported: rows.filter(s=>s.status === '复算吻合').length,
    falseClaims: rows.filter(s=>s.status === '已核实失实').length,
    corrected: rows.filter(s=>s.status === '已更正').length,
  }
}

function validDate(s:string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s
}

export function checkStatements(rows: Statement[], library: Card[]) {
  const seen = new Set<string>()
  const posts = new Set<string>()
  const topics = new Set<string>()
  return rows.map(row => {
    const card = library.find(c => c.id === row.cardId)
    if (!card || !states.includes(row.status) || !isLink(row.url) || !isLink(row.evidence) ||
      (row.response !== undefined && !isLink(row.response)) || !validDate(row.date) ||
      (row.profileUrl !== undefined && (!isLink(row.profileUrl) || row.profileUrl===row.url)) ||
      (row.reviewRequired !== undefined && typeof row.reviewRequired !== 'boolean') ||
      ![row.id,row.topic,row.platform,row.account,row.claim,row.explanation,row.role,row.group].every(s => typeof s === 'string' && s.trim())) {
      throw Error('公开说法缺少可核验的原帖、依据、日期、卡片或状态')
    }
    const post = new URL(row.url)
    for (const key of [...post.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(key)) post.searchParams.delete(key)
    const key = post.origin + post.pathname.replace(/\/$/, '') + post.search + post.hash
    const topic = [row.platform,publicIdentity(row)||row.url,row.topic].map(v=>v.trim().replace(/^@/,'')).join('|')
    if (seen.has(row.id) || posts.has(key) || topics.has(topic)) throw Error('同一原帖或同一事项不可重复计数')
    seen.add(row.id)
    posts.add(key)
    topics.add(topic)
    if (row.status === '已更正' && !row.response) throw Error('请附公开更正链接')
    if (row.status === '已核实失实') {
      const review = row.review
      if (!publicIdentity(row) || !review || !isLink(review.decision) || review.decision === row.url || row.evidence === row.url ||
        review.noConflict !== true || !validDate(review.date) || review.date < row.date ||
        new Set(review.reviewers).size < 2 || !review.reviewers.every(n => Number.isSafeInteger(n) && n > 0)) {
        throw Error('失实记录必须有独立反证、两位人工复核人及公开决定')
      }
    }
    return { ...row, card }
  })
}

export const statements = checkStatements(raw, cards)
