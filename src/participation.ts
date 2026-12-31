import { cards, type Card } from './reviews'
import { linkedId, roundFor, splitOpinions, isClarified, type Opinion } from './cases'
import { merged, verified, mergeOrder } from './merged'
import { statements } from './statements'

type Vote = {githubId:number;pr:number;card:Card;vote:Opinion;group:string;expert:boolean}

export function validateTarget(card:Card, library:Card[]) {
  if (!card.reviewOf) return card
  const root=library.find(c=>c.id===card.reviewOf)
  if (!root || root.reviewOf || root.paperUrl!==card.paperUrl || root.paper!==card.paper || root.version!==card.version ||
    root.challenge!==card.challenge || card.verdict==='待复核' || card.verdict==='已认定不端') throw Error('请核对关联卡片、论文、具体问题及版本 · '+card.id)
  return root
}

export function participation(card:Card, authors=merged, library=cards) {
  const root=library.find(c=>c.id===card.reviewOf)||card
  const record=roundFor(linkedId(root)||'')
  const votes = new Map<number,Vote>()
  const owner=authors.find(a=>a.cardId===root.id && verified(a))
  if (card.kind!=='本机草稿') {
    for (const row of [...authors].sort(mergeOrder)) {
      const entry=library.find(c=>c.id===row.cardId)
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
        if (entry.githubId===owner?.githubId || entry.card.reviewOf!==root.id ||
          votes.get(entry.githubId)?.pr!==entry.pr || votes.get(entry.githubId)?.card.id!==entry.card.id) continue
        votes.set(entry.githubId,{...entry,expert:!!entry.expert,group:entry.evidenceGroup})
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
