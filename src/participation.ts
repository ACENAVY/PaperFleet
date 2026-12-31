import { cards, type Card } from './reviews'
import { linkedId, roundFor, splitOpinions, type Opinion } from './cases'

type Merged = {cardId:string;githubId:number;pr:number;mergedAt:string}
type Vote = {githubId:number;pr:number;card:Card;vote:Opinion;group:string;expert:boolean}
// Only the trusted publishing job writes this temporary file. No credentials reach the browser.
const files=import.meta.glob<Merged[]>('../.fleet/merged.json',{eager:true,import:'default'})
const merged=Object.values(files).flat()

export function validateTarget(card:Card, library:Card[]) {
  if (!card.reviewOf) return card
  const root=library.find(c=>c.id===card.reviewOf)
  if (!root || root.reviewOf || root.paperUrl!==card.paperUrl || root.paper!==card.paper || root.version!==card.version ||
    card.verdict==='已认定不端') throw Error('请核对关联卡片、论文及版本 · '+card.id)
  return root
}

export function participation(card:Card, authors=merged, library=cards) {
  const root=library.find(c=>c.id===card.reviewOf)||card
  const record=roundFor(linkedId(root)||'')
  const votes = new Map<number,Vote>()
  const owner=authors.find(a=>a.cardId===root.id)?.githubId
  if (card.kind!=='本机草稿') {
    for (const row of [...authors].sort((a,b)=>a.mergedAt.localeCompare(b.mergedAt)||a.pr-b.pr)) {
      const entry=library.find(c=>c.id===row.cardId)
      if (!entry || entry.reviewOf!==root.id || entry.kind!=='已复核' || entry.verdict==='已认定不端' ||
        !entry.independentlyChecked || !entry.noConflict || !Number.isSafeInteger(row.githubId) || row.githubId<=0 ||
        row.githubId===owner || row.pr<=0 || !Number.isSafeInteger(row.pr)) continue
      if (entry.version!==root.version || entry.paperUrl!==root.paperUrl || entry.paper!==root.paper) continue
      const source=new URL(entry.sources[0].url)
      source.hash=''
      for (const key of [...source.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(key)) source.searchParams.delete(key)
      votes.set(row.githubId,{...row,card:entry,vote:entry.verdict,group:source.href,expert:false})
    }
    if(record?.version===root.version && record.record.url===root.paperUrl && !record.stale) {
      for (const entry of record.entries) {
        if (entry.githubId===owner || entry.card.id===root.id || (entry.card.reviewOf && entry.card.reviewOf!==root.id)) continue
        votes.set(entry.githubId,{...entry,expert:!!entry.expert,group:entry.evidenceGroup})
      }
    }
  }
  const entries=[...votes.values()]
  const community=entries.filter(e=>!e.expert)
  return { count:entries.length, entries, groups:new Set(entries.map(v=>v.group)).size,
    experts:entries.length-community.length, distribution:splitOpinions(community.map(e=>e.vote)) }
}
