import { useState } from 'react'
import { ArrowRight, ChevronDown, Layers, Search, UsersRound } from 'lucide-react'
import scout from '../.github/art/search.webp'
import { caseLink, index, topics, type Card } from './reviews'
import { forIssue, isResponse, roundFor, type RecordEntry } from './cases'
import { matchPapers, type Paper } from './papers'
import { statements } from './statements'
import { participation } from './participation'
import { Out } from './ui'

function sourceName(record:RecordEntry) {
  if (!record.sourceUrl) return 'Paper Broadside'
  const post=statements.find(s=>s.url===record.sourceUrl)
  if (post) return post.platform+' · @'+post.account
  const host=new URL(record.sourceUrl).hostname
  return host==='www.sri.inf.ethz.ch'?'ETH Zürich · SRI':host
}

// One paper can have several unrelated questions. Link by issue ID, never by title alone.
const rows=topics.map(record=>{
  const cards=forIssue(record.id)
  const round=roundFor(record.id)
  const people=new Set(cards.flatMap(c=>participation(c).entries.map(v=>v.githubId))).size
  return {record,cards,people,source:sourceName(record),response:round?.events.find(isResponse),decision:round?.decision}
})
const categories=[...new Set(topics.map(r=>r.category))].sort((a,b)=>a.localeCompare(b,'zh-CN'))
const tabs=['全部','还没有复核卡','已有复核卡','有回应或更正'] as const
const pageSize=10
export function questionLists(search='',category='') {
  const term=search.trim().toLowerCase()
  const ids=new Set(term ? matchPapers(term).map(p=>p.issue?.id) : [])
  const all=rows.filter(({record:r,source})=>(!category || r.category===category) &&
    (!term || ids.has(r.id) || [r.category,source,caseLink(r.id)].some(s=>s.toLowerCase().includes(term))))
  return { '全部':all,'还没有复核卡':all.filter(row=>!row.cards.length),'已有复核卡':all.filter(row=>row.cards.length),
    '有回应或更正':all.filter(row=>row.response) }
}

export function Questions({show,card,review,library}:{
  show:(record:RecordEntry)=>void; card:(c:Card)=>void; review:(paper:Paper)=>void; library:()=>void
}) {
  const [tab,select]=useState<typeof tabs[number]>('全部')
  const [category,filter]=useState('')
  const [search,searchFor]=useState('')
  const [limit,more]=useState(pageSize)
  const groups=questionLists(search,category)
  const visible=groups[tab]
  function reset() {select('全部');filter('');searchFor('');more(pageSize)}
  return <section className="questions reading">
    <div className="question-hero">
      <div>
        <h1>论文被质疑了什么？</h1>
        <p>这里收集公开质疑和原帖。选一条交给 Agent 核对，或去<button className="inline-link" onClick={library}>复核卡库 <ArrowRight size={15}/></button>看证据和各方意见。</p>
        <div className="query-line">
          <label><Search size={18}/><input type="search" aria-label="搜索论文质疑" placeholder="论文、质疑内容、DOI 或编号" value={search}
            onChange={e=>{searchFor(e.target.value);more(pageSize)}}/></label>
          <select aria-label="筛选问题类别" value={category} onChange={e=>{filter(e.target.value);more(pageSize)}}>
            <option value="">全部类别</option>{categories.map(c=><option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <img className="question-scout" src={scout} alt="" width="168" height="180"/>
    </div>
    <div className="question-tools">
      <div className="filters" role="group" aria-label="筛选复核进展">
        {tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{select(t);more(pageSize)}}>{t}<span>{groups[t].length}</span></button>)}
      </div>
      <span role="status">{search.trim()||category||tab!=='全部' ? <button className="text-button" onClick={reset}>清除筛选</button> :
        <>收录 {index.records.length} 条 Paper Broadside 质疑 · 本站整理 {topics.length-index.records.length} 条</>}</span>
    </div>
    {!visible.length && <div className="empty-board">当前筛选下没有匹配的质疑。<button className="text-button" onClick={reset}>查看全部问题 <ArrowRight/></button></div>}
    <div className="question-list">
      {visible.slice(0,limit).map(({record:r,source,cards,people,response,decision})=><article key={r.id}>
        <div className="question-meta"><span className="progress-label">{r.category}</span>
          <Out href={caseLink(r.id)}>{source}</Out><span>{r.id}</span>
        </div>
        <h2>{r.title}</h2>
        <p><strong>质疑内容</strong>{r.claim}</p>
        {response && <div className="question-update"><strong>{response.kind}</strong>{response.text} <Out href={response.url}>{response.date}</Out></div>}
        {decision && <div className="question-update"><strong>会审结论</strong>{decision.text} <Out href={decision.url}>查看依据</Out></div>}
        <div className="question-bottom">
          <div className="actions">
            <Out href={r.url}>论文原文</Out>
            <button className="text-button" onClick={()=>show(r)}>复核进展 <ArrowRight/></button>
            {people>0 && <small><UsersRound size={14}/> {people} 人参与</small>}
          </div>
          <div className="actions">
            {cards.map(c=><button key={c.id} className="button" onClick={()=>card(c)}><Layers size={15}/>{cards.length===1?'查看复核卡':c.version}</button>)}
            <button className="button primary" onClick={()=>review(matchPapers(r.id)[0])}>{cards.length?'我也来复核':'开始复核'} <ArrowRight size={16}/></button>
          </div>
        </div>
      </article>)}
    </div>
    {visible.length>limit && <button className="button more" onClick={()=>more(n=>n+pageSize)}>再看 {Math.min(pageSize,visible.length-limit)} 条 <ChevronDown size={16}/></button>}
    <p className="hint">{index.attribution} <Out href={index.source}>原始索引 · {index.date}</Out>　<Out href={index.license}>许可说明</Out></p>
  </section>
}
