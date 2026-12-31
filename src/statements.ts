import raw from '../data/statements.json'
import { cards, isLink, repoUrl, type Card } from './reviews'
import { requests, type Intake } from './requests'
import { merged, mergeOrder, verified, type Merged } from './merged'

const states = ['待核实','复算吻合','原文可核','证据不足','已核实失实','已更正','复议中']
export interface Statement {
  id: string; topic: string; platform: string; account: string; date: string; url: string; cardId: string
  claim: string; status: string; explanation: string; evidence: string
  role: string; group: string; reviewRequired?: boolean; profileUrl?: string
  response?: string; review?: { reviewers: number[]; decision: string; date: string; noConflict: boolean }
  registration?:number
  claimType?:string
  checks?:{pr:number; result:string; note:string; evidence:string}[]
}

export function canonicalLink(value:string) {
  const link=new URL(value)
  for (const key of [...link.searchParams.keys()]) if (/^(utm_|fbclid|gclid|share_|xsec_|spm$)/i.test(key)) link.searchParams.delete(key)
  link.searchParams.sort()
  if (!/^#(?:issuecomment-|discussion_r|comment-|pullrequestreview-)/.test(link.hash)) link.hash=''
  return link.origin+link.pathname.replace(/\/+$/,'')+link.search+link.hash
}

export function publicIdentity(row:Statement) {
  if (/^(?:匿名|已注销|未知|匿名用户|anonymous)$/i.test(row.account.trim())) return ''
  if (['GitHub','X','Reddit'].includes(row.platform)) return row.account.trim().replace(/^@/,'').toLowerCase()
  if (row.profileUrl && isLink(row.profileUrl)) return canonicalLink(row.profileUrl)
  return ''
}

export function counted(s:Statement) {
  return s.status==='已核实失实' && !s.reviewRequired && !!s.review && !!publicIdentity(s) && s.claimType==='事实断言'
}

export function tally(rows: Statement[]) {
  return {
    total: rows.length,
    supported: rows.filter(s=>s.status === '复算吻合').length,
    falseClaims: new Set(rows.filter(counted)
      .map(s=>JSON.stringify([s.platform,publicIdentity(s),s.topic]))).size,
    corrected: rows.filter(s=>s.status === '已更正').length,
  }
}

export function accountRows<T extends Statement>(rows:T[]) {
  const accounts=new Map<string,T[]>()
  for (const s of rows) {
    const identity=publicIdentity(s)
    if (!identity) continue
    const key=JSON.stringify([s.platform,identity])
    const group=accounts.get(key)||[]
    group.push(s)
    accounts.set(key,group)
  }
  return [...accounts].map(([key,posts])=>{
    posts.sort((a,b)=>b.date.localeCompare(a.date))
    const {platform,account,profileUrl,date}=posts[0]
    return {key,platform,account,profileUrl,date,posts,...tally(posts)}
  }).sort((a,b)=>b.falseClaims-a.falseClaims || b.date.localeCompare(a.date) || a.key.localeCompare(b.key))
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
    const key = canonicalLink(row.url)
    const topic = [row.platform,publicIdentity(row)||row.url,row.topic].map(v=>v.trim().replace(/^@/,'')).join('|')
    if (seen.has(row.id) || posts.has(key) || topics.has(topic)) throw Error('同一原帖或同一事项不可重复计数')
    seen.add(row.id)
    posts.add(key)
    topics.add(topic)
    if (row.status === '已更正' && !row.response) throw Error('请附公开更正链接')
    if (row.status === '已核实失实') {
      const review = row.review
      if (row.claimType!=='事实断言' || !publicIdentity(row) || !review || !isLink(review.decision) || review.decision === row.url || row.evidence === row.url ||
        review.noConflict !== true || !validDate(review.date) || review.date < row.date ||
        new Set(review.reviewers).size < 2 || !review.reviewers.every(n => Number.isSafeInteger(n) && n > 0)) {
        throw Error('失实记录必须有独立反证、两位人工复核人及公开决定')
      }
    }
    return { ...row, card }
  })
}

export function resolveStatements(seed:Statement[], intake:Intake[], authors:Merged[], library:Card[]){
  const identities=new Map(authors.filter(verified).map(a=>[a.cardId,a]))
  const additions:Statement[]=intake.filter(r=>r.kind==='登记说法').map(r=>({
    id:r.id,cardId:r.cardId||r.id,topic:r.cardId||r.id,platform:r.platform!,account:r.account!,
    date:r.date!,url:r.url!,profileUrl:r.profileUrl,claim:r.claim,claimType:r.claimType,explanation:r.note,
    evidence:r.evidence,group:r.evidence,role:'社区登记',status:'待核实',registration:identities.get(r.id)?.pr,
  }))
  const rows=checkStatements([...additions.reverse(),...seed],library)
  return rows.map(row=>{
    const history=intake.flatMap(r=>{
      const author=identities.get(r.id)
      return author && r.statementId===row.id ? [{r,author}] : []
    }).sort((a,b)=>mergeOrder(a.author,b.author))
    if (!history.length) return row
    const latest=new Map<number,typeof history[number]>()
    const checks:NonNullable<Statement['checks']>=[]
    let correction: Intake | undefined
    for (const entry of history) {
      const {r,author}=entry
      if (r.kind==='更正说法') {
        correction=r
        checks.push({pr:author.pr,result:r.correction||'请求复议',note:r.note,evidence:r.evidence})
      }
      if (r.kind!=='复核说法' || author.githubId===identities.get(row.id)?.githubId ||
          author.githubId===identities.get(row.cardId)?.githubId || !r.result) continue
      const personal=r.independentlyChecked===true && r.noConflict===true
      checks.push({pr:author.pr,result:personal?r.result:'补充材料',note:r.note,evidence:r.evidence})
      if (personal) latest.set(author.githubId,entry)
      else latest.delete(author.githubId)
    }
    if (correction) return {...row,checks,status:correction.correction==='公开更正'?'已更正':'复议中',response:correction.evidence,review:undefined}
    const peers=[...latest.values()].sort((a,b)=>mergeOrder(a.author,b.author))
    const last=peers.at(-1)
    if (!last || row.claimType!=='事实断言' || !publicIdentity(row) || row.reviewRequired || row.status==='已更正' || row.status==='复议中') return {...row,checks}
    if (peers.some(({r})=>r.result!=='直接反证')) {
      if (row.status==='已核实失实' || peers.some(({r})=>r.result==='直接反证')) return {...row,checks,status:'复议中',review:undefined}
      return {...row,checks}
    }
    if (peers.length<2 || peers.some(({r})=>canonicalLink(r.evidence)===canonicalLink(row.url))) return {...row,checks}
    return {...row,checks,status:'已核实失实',review:{
      reviewers:peers.map(e=>e.author.githubId),noConflict:true,date:last.author.mergedAt.slice(0,10),
      decision:repoUrl+'/pull/'+last.author.pr,
    }}
  })
}

export const statements = resolveStatements(raw,requests,merged,cards)
