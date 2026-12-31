import { useState } from 'react'
import { Handoff } from './handoff'
import { ArrowRight, BookOpen, ChevronDown, Copy, FilePenLine, Link2, Search, MessageSquareText } from 'lucide-react'
import { intakePrompt } from './intake'
import { requests } from './requests'
import { merged } from './merged'
import { originals, caseLink, index, repoUrl, type Card } from './reviews'
import { discussionFor, forIssue, opinions, progressText, roundFor, rounds, splitOpinions, type Opinion, type RecordEntry } from './cases'
import { participation } from './participation'
import { Discussion } from './features'
import { Badge, Out, styles, type Feedback } from './ui'

type Go = (record: RecordEntry) => void
export const address = (id: string) => location.origin + location.pathname + '#case/' + id
const local = () => ['127.0.0.1','localhost','[::1]'].includes(location.hostname)
function Reply({record}: {record?:RecordEntry}) {
  return <Handoff kind={record?'补充证据':'申请澄清'} context={record?{topicId:record.id,paper:record.title,paperUrl:record.url,claim:record.claim,source:caseLink(record.id)}:undefined}/>
}

export function Distribution({ votes }: { votes: Opinion[] }) {
  const lines = splitOpinions(votes)
  return <div className="proportions">
    <div className="bar" aria-hidden="true">{lines.map(row => <i key={row.value} style={{ flexGrow: row.count, background: styles[row.value].color }} />)}</div>
    {lines.map(row => <div className="stat" key={row.value}>
      <span><i style={{ background: styles[row.value].color }} />{row.value}</span>
      <span>{row.count} 人{votes.length?'　'+row.percentage+'%':''}</span>
    </div>)}
  </div>
}

const replies=rounds.flatMap(round=>{
  const events=round.events.filter(e=>['作者回应','作者说明','撤回','更正'].includes(e.kind))
  if (!events.length) return []
  const root=forIssue(round.record.id).find(c=>c.version===round.version)
  return [{round,events,root}]
}).sort((a,b)=>b.events[0].date.localeCompare(a.events[0].date))

const tabs=['全部','作者说明','版本变动','社区补证'] as const
type Tab=typeof tabs[number]

export function Clarifications({show,card,supported,feedback}: {
  show:Go;card:(c:Card)=>void;supported:()=>void;feedback:Feedback
}) {
  const [text,search]=useState('')
  const [tab,select]=useState<Tab>('全部')
  const match=(...terms:(string|undefined)[])=>terms.some(t=>t?.toLowerCase().includes(text.trim().toLowerCase()))
  const visible=replies.filter(({round,root,events})=>{
    const r=round.record
    return match(r.title,r.id,r.keywords,r.url,r.doi,r.claim,root?.headline,...events.map(e=>e.text)) &&
      (tab==='全部' || tab==='作者说明' && events.some(e=>e.kind.startsWith('作者')) ||
        tab==='版本变动' && events.some(e=>e.kind==='更正'||e.kind==='撤回'))
  })
  const incoming=requests.filter(r=>['申请澄清','补充证据'].includes(r.kind) && match(r.paper,r.paperUrl,r.claim,r.note,r.topicId) &&
    (tab==='全部'||tab==='社区补证')).reverse()
  const submit=(context:object)=>feedback.copy(intakePrompt('补充证据',context),'已复制回应指令，把它和公开材料交给 Agent')
  return <section className="reading responses">
    <div className="account-hero">
      <div>
        <h1>作者回应与更正</h1>
        <p>查看作者怎么解释、论文改了什么，以及哪些问题还在复核。</p>
        <div className="actions">
          <button className="button primary" onClick={()=>submit({论文题名:text.trim()||'由随附题名、截图或链接识别'})}><Copy size={17}/>提交回应 · 复制指令</button>
          <button className="text-button" onClick={supported}>去论文澄清馆 <ArrowRight/></button>
        </div>
      </div>
      <img src="./art/shore.svg" alt="" width="840" height="240"/>
    </div>
    <div className="account-filters reply-filters">
      <div className="filters">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>select(t)}>{t}</button>)}</div>
      <div className="query-line"><Search size={18}/><input type="search" aria-label="搜索作者回应" placeholder="搜论文、作者、DOI 或编号" value={text} onChange={e=>search(e.target.value)}/></div>
    </div>
    {!visible.length&&!incoming.length && <div className="empty-board">
      <strong>暂时没有匹配的回应</strong>
      <button className="text-button" onClick={()=>submit({论文题名:text.trim()})}>复制指令，交给 Agent 查找 <ArrowRight/></button>
    </div>}
    {visible.map(({round,root,events})=>{
      const {record:r}=round
      const status=round.decision||round.stale?round.status:root&&participation(root).count?'复核中':'待独立复核'
      return <article key={r.id} className="response">
        <div className="detail-status"><span className="progress-label">{status}</span> {r.id} · {r.category}</div>
        <h2>{r.title}</h2>
        <div className="response-content">
          <section>
            <h4><MessageSquareText size={17}/>原始质疑</h4>
            <p>{r.claim}</p>
            <div className="actions"><Out href={caseLink(r.id)}>查看原帖</Out><Out href={r.url}>论文原文</Out></div>
            {!r.sourceUrl && <div className="small-meta">Paper Broadside contributors · <Out href={index.license}>CC BY 4.0</Out></div>}
          </section>
          <section>{events.map(e=><div key={e.date+e.url} className="timeline">
            <h4>{e.kind==='更正'?'版本更新':e.kind} <Out href={e.url}>{e.date} · 查看出处</Out></h4>
            <p>{e.text}</p>
          </div>)}</section>
        </div>
        <div className="actions response-actions">
          {root && <button className="text-button" onClick={()=>card(root)}>查看复核卡 <ArrowRight/></button>}
          <button className="text-button" onClick={()=>show(r)}>完整时间线 <ArrowRight/></button>
          <button className="text-button" onClick={()=>submit({topicId:r.id,cardId:root?.id,paper:root?.paper||r.title,paperUrl:r.url,claim:r.claim,source:caseLink(r.id)})}><Copy/>补充回应</button>
        </div>
      </article>
    })}
    {incoming.map(r=>{
      const root=originals.find(c=>c.id===(r.cardId||r.id))
      const pr=merged.find(row=>row.cardId===r.id)?.pr
      return <article className="response" key={r.id}>
        <div className="detail-status">社区补证 · {r.kind}</div>
        <h2>{r.paper}</h2><p>{r.claim}</p><p>{r.note}</p>
        <div className="actions"><Out href={r.evidence}>补充依据</Out>
          {pr&&<Out href={repoUrl+'/pull/'+pr}>PR #{pr}</Out>}
          {root&&<button className="text-button" onClick={()=>card(root)}>查看复核卡 <ArrowRight/></button>}</div>
      </article>
    })}
    <p className="hint">提交回应时，把指令和论文题名或截图交给 Agent。它会核对公开来源，等你确认后提 PR。读者提交的材料收在“社区补证”。</p>
  </section>
}

export function Progress({ record, review, card, feedback }: {
  record: RecordEntry; review: () => void; card: (c: Card) => void; feedback: Feedback
}) {
  const current = roundFor(record.id)
  const decision = current?.decision
  const cleared = current?.status === '已澄清'
  const related = forIssue(record.id)
  const reviewed = related.filter(c => c.kind === '已复核')
  const samples = related.filter(c => c.kind === '示例' || c.kind === '复算记录' || c.kind === '资料核对')
  const link = address(record.id)
  const polls=related.map(c=>participation(c))
  const votes = polls.length===1 ? polls[0].community : []
  const experts = current?.invited || []
  const status = votes.length && !decision && !current?.stale ? '复核中' : current?.status || '待独立复核'
  return <div className="reading progress">
    <div className="detail-status"><strong className={'progress-label' + (cleared ? ' resolved' : '')}>{status}</strong>{record.id}</div>
    <h3 className="detail-head">{record.title}</h3>
    <Out href={record.url}>{record.journal || '查看论文原文'}</Out>
    {current && <div className="small-meta">复核范围　{current.version}</div>}
    <div className="conclusion">
      {decision ? <><Badge value={decision.verdict} /><p>{decision.text}</p><Out href={decision.url}>{decision.date} · 会审依据</Out></> :
        current?.stale ? '登记内容或证据发生变化，前次结论已暂停展示，等待重新复核。' :
          votes.length ? '已有 '+votes.length+' 个社区账号参与复核。下方可查看分类支持和来源。' : '欢迎复核。可补充原始记录、复算过程或作者回应。'}
    </div>
    {current?.events.map((item, i) => <div className="timeline" key={i}>
      <Out href={item.url}>{item.date} · {item.kind}</Out><p>{item.text}</p>
    </div>)}
    <div className="actions">
      <button className="button primary" onClick={review}><Search size={16} />独立复核</button>
      <button className="button" onClick={() => feedback.copy(progressText(record,link),'已复制进展与来源')}><Copy size={16}/>{cleared ? '复制澄清说明' : '复制进展'}</button>
      <button className="button" onClick={() => feedback.copy(link, local() ? '已复制本机链接，暂不能对外分享' : '链接已复制')}><Link2 size={16}/>复制链接</button>
    </div>
    <details className="request-box"><summary><FilePenLine /> 补充证据或作者回应 · Agent 投稿 <ChevronDown /></summary><Reply record={record} /></details>
    <Discussion posts={discussionFor(record.id)} expanded/>
    <details className="original"><summary><BookOpen /> 查看原始质疑与限定条件 <ChevronDown /></summary>
      <p>{record.claim}</p>
      <Out href={caseLink(record.id)}>原登记与后续说明 · {record.updated}</Out>
      {!record.sourceUrl && <p className="hint">摘录自 Paper Broadside contributors · <Out href={index.license}>CC BY 4.0</Out></p>}
    </details>
    {!!samples.length && <><h4>原文对照与复算</h4><p className="hint">以下内容由 AI 辅助整理，未经人工会审，不计入意见统计。</p>
      {samples.map(c => <button key={c.id} className="case-ref" onClick={() => card(c)}>{c.headline} <ArrowRight size={15}/><small>{c.summary}</small></button>)}</>}
    {polls.length>1 ? polls.map(p=><div key={p.root.id}>
      <h4>{p.root.headline} · 社区复核 {p.community.length} 人</h4>
      {!!p.community.length && <Distribution votes={p.community.map(e=>e.vote)}/>}
    </div>) : <>
      <h4>社区复核 · {votes.length} 人</h4>
      {votes.length ? <>
        <Distribution votes={votes.map(e=>e.vote)} />
        <p className="hint">共 {new Set(votes.map(e => e.group)).size} 组材料。百分比按参与者的有效意见计算。</p>
      </> : <p className="hint">第一份社区复核 PR 合并后，这里会显示各类意见的人数与占比。</p>}
    </>}
    <h4>受邀专家 · {experts.length} 人</h4>
    <p className="hint">{experts.length ? current!.panel + ' · ' + current!.field + ' · ' + current!.institutions + ' 家机构' : '尚无已登记的专家意见。'}</p>
    {experts.length > 0 && <p>{opinions.map(v => [v,experts.filter(e=>e.vote === v).length] as const).filter(([,n])=>n).map(([v,n])=>v+' '+n+' 人').join(' · ')}</p>}
    {!!reviewed.length && <><h4>查阅各方证据</h4>
      {reviewed.map(c => {
        const e = current?.entries.find(r => r.cardId === c.id)
        return <div key={c.id} className="timeline">
          <button className="text-button" onClick={() => card(c)}>{c.headline} <ArrowRight size={15}/></button>
          {e && <Out href={repoUrl + '/pull/' + e.pr}>{e.expert ? '受邀意见' : '社区意见'} · PR #{e.pr}</Out>}
          {e?.expert && <>　<Out href={e.expert.record}>领域核验</Out></>}
        </div>
      })}</>}
    {feedback.feedback}
  </div>
}
