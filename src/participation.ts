import { cards, featured, type Card } from './reviews'
import { linkedId, roundFor, splitOpinions, isClarified, type Opinion } from './cases'
import { merged, verified, mergeOrder } from './merged'
import { statements } from './statements'

type Vote = {githubId:number;pr:number;mergedAt:string;card:Card;vote:Opinion;group:string;expert:boolean}
const byId=new Map(cards.map(c=>[c.id,c]))
const rowsByRoot=new Map<string,typeof merged>()
for(const row of merged) {
  const id=byId.get(row.cardId)?.reviewOf || row.cardId
  const rows=rowsByRoot.get(id) || []
  rows.push(row)
  rowsByRoot.set(id,rows)
}

export function validateTarget(card:Card, library:Card[]) {
  if (!card.reviewOf) return card
  const root=library.find(c=>c.id===card.reviewOf)
  if (!root || root.reviewOf || root.paperUrl!==card.paperUrl || root.paper!==card.paper || root.version!==card.version ||
    root.challenge!==card.challenge || card.verdict==='待复核' || card.verdict==='已认定不端') throw Error('请核对关联卡片、论文、具体问题及版本 · '+card.id)
  return root
}

export function participation(card:Card, authors=merged, library=cards) {
  const map=library===cards ? byId : new Map(library.map(c=>[c.id,c]))
  const root=(card.reviewOf && map.get(card.reviewOf)) || card
  const rows=authors===merged && library===cards ? rowsByRoot.get(root.id)||[] : authors
  const record=roundFor(linkedId(root)||'')
  const votes = new Map<number,Vote>()
  const owner=rows.find(a=>a.cardId===root.id && verified(a))
  if (card.kind!=='本机草稿') {
    for (const row of [...rows].sort(mergeOrder)) {
      const entry=map.get(row.cardId)
      if (!entry || entry.reviewOf!==root.id || entry.kind!=='已复核' || entry.verdict==='已认定不端' ||
        entry.verdict==='待复核' || !verified(row) || row.githubId===owner?.githubId) continue
      if (entry.version!==root.version || entry.paperUrl!==root.paperUrl || entry.paper!==root.paper || entry.challenge!==root.challenge) continue
      if (entry.noConflict===false) { votes.delete(row.githubId); continue }
      const source=new URL(entry.sources[0].url)
      source.hash=''
      for (const key of [...source.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(key)) source.searchParams.delete(key)
      source.searchParams.sort()
      votes.set(row.githubId,{...row,card:entry,vote:entry.verdict,group:source.href,expert:false})
    }
    if(record?.version===root.version && record.record.url===root.paperUrl && !record.stale) {
      for (const entry of record.entries) {
        const vote=votes.get(entry.githubId)
        if (!vote || vote.pr!==entry.pr || vote.card.id!==entry.card.id) continue
        votes.set(entry.githubId,{...vote,expert:!!entry.expert,group:entry.evidenceGroup})
      }
    }
  }
  const entries=[...votes.values()]
  const community=entries.filter(e=>!e.expert)
  const groups=new Set(entries.map(v=>v.group)).size
  const personal=entries.filter(e=>e.card.independentlyChecked && e.card.noConflict).length
  return {root,owner,count:entries.length, entries,groups,personal,community,experts:entries.length-community.length,
    distribution:splitOpinions(entries.map(e=>e.vote)) }
}

export const windowDays=7
export const maxPinned=10
export function recentVotes(entries:Vote[],now:number) {
  const since=now-windowDays*86400000
  const times=entries.map(e=>Date.parse(e.mergedAt)).filter(t=>t>since && t<=now)
  return {recent:times.length,latest:times.reduce((max,t)=>Math.max(t,max),0)}
}

export function highlights(now=Date.now(),authors=merged,library=cards,fallback=featured) {
  const stats=library.filter(c=>!c.reviewOf && c.kind!=='本机草稿').map(card=>{
    const poll=participation(card,authors,library)
    return {card,count:poll.count,...recentVotes(poll.entries,now)}
  })
  const active=stats.filter(s=>s.recent).sort((a,b)=>b.recent-a.recent || b.latest-a.latest || a.card.id.localeCompare(b.card.id))
  const rest=fallback.flatMap(c=>stats.filter(s=>s.card.id===c.id && !s.recent))
  return [...active,...rest.slice(0,Math.max(0,3-active.length))].slice(0,maxPinned)
}

export function supportGroup(card:Card, votes=participation(card)) {
  if (card.reviewOf || card.finding || card.kind==='本机草稿') return
  const id=linkedId(card)
  const round=roundFor(id||'')
  if (round?.stale || statements.some(s=>s.cardId===card.id && s.reviewRequired)) return
  if (round?.decision && round.version===card.version && round.record.url===card.paperUrl)
    return isClarified(round.decision.verdict) ? '会审已澄清' : undefined
  if (votes.entries.some(v=>!isClarified(v.vote))) return
  if (votes.count>=2 && votes.groups>=2) return '社区复核支持'
  if (card.verdict==='原文支持') return !id && card.kind==='示例' ? '自拟核查示例' : '原文对照'
}
