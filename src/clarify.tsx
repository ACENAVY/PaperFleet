import { useState } from 'react'
import { Handoff } from './handoff'
import { ArrowRight, BookOpen, ChevronDown, Copy, Download, FilePenLine, Link2, Search, UsersRound } from 'lucide-react'
import { caseLink, index, isLink, repoUrl, saveFile, type Card } from './reviews'
import { discussionFor, forIssue, opinions, panelStatus, progressText, roundFor, rounds, splitOpinions, type Opinion, type RecordEntry } from './cases'
import { Discussion } from './features'
import { Badge, crew, Out, styles, type Feedback } from './ui'

type Go = (record: RecordEntry) => void
export const address = (id: string) => location.origin + location.pathname + '#case/' + id
const local = () => ['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const oneLine = (s: string) => s.trim().replace(/\s+/g, ' ')

function Reply({ record, feedback }: { record?: RecordEntry; feedback: Feedback }) {
  const [title, setTitle] = useState(record?.title || '')
  const [url, setUrl] = useState(record?.url || '')
  const [question, setQuestion] = useState('')
  const [detail, setDetail] = useState('')
  const [source, setSource] = useState('')
  const ready = !!(oneLine(title) && isLink(url) && (record || oneLine(question)) && detail.trim() && isLink(source))
  const body = [
    '## 申请独立复核 · ' + (record?.id || oneLine(title)), '论文　' + oneLine(title) + '\n' + url,
    record ? '对应登记　' + caseLink(record.id) : '待核问题\n' + question.trim(),
    '希望澄清或更正的内容\n' + detail.trim(), '可核实的公开依据\n' + source,
    '请核对版本、原始材料和其他解释。请在原复核页更新处理结果及依据。',
  ].join('\n\n')
  return <div className="reply">
    <Handoff kind={record?'补充证据':'申请澄清'} context={record?{topicId:record.id,paper:record.title,paperUrl:record.url,claim:record.claim,source:caseLink(record.id)}:undefined}/>
    <details><summary>手动整理回应（可选）<ChevronDown/></summary>
    {!record && <>
      <label>论文标题<input value={title} maxLength={600} onChange={e => setTitle(e.target.value)} /></label>
      <label>原文链接<input type="url" placeholder="https://…" value={url} onChange={e => setUrl(e.target.value.trim())} /></label>
      <label>质疑及出处<textarea rows={2} value={question} maxLength={1500} onChange={e => setQuestion(e.target.value)} placeholder="请写清具体说法和来源" /></label>
    </>}
    <label>希望澄清或更正什么？
      <textarea rows={3} maxLength={3000} value={detail} onChange={e => setDetail(e.target.value)} placeholder="例如，表 4 报告单模型验证集，表 5 使用集成模型。请注明版本、页码和复算步骤。" />
    </label>
    <label>公开证据链接<input type="url" placeholder="论文、勘误、公开回应或代码的 HTTPS 地址" value={source} onChange={e => setSource(e.target.value.trim())} /></label>
    {((url && !isLink(url)) || (source && !isLink(source))) && <p className="error">请填写完整的 HTTPS 链接。</p>}
    {ready && <pre className="reply-preview">{body}</pre>}
    <div className="actions main-actions">
      <button className="button primary" disabled={!ready} onClick={() => feedback.copy(body, '已复制，尚未提交')}><Copy size={16} />复制回应草稿</button>
      <button className="button" disabled={!ready} onClick={() => saveFile((record?.id || 'paper-fleet') + '-response.md', body, 'text/markdown;charset=utf-8')}><Download size={16}/>下载草稿</button>
    </div>
    <p className="hint">这里只生成本地草稿，关闭窗口前请自行保存。{local() ? '本地预览期间不会向 GitHub 提交。' :
      <>检查后可粘贴到 <Out href={repoUrl + '/issues/new'}>GitHub Issues</Out>。公开提交前请再次核对。</>}</p>
    </details>
  </div>
}

function Distribution({ votes }: { votes: Opinion[] }) {
  const lines = splitOpinions(votes)
  return <div className="proportions">
    <div className="bar" aria-hidden="true">{lines.map(row => <i key={row.value} style={{ flexGrow: row.count, background: styles[row.value].color }} />)}</div>
    {lines.map(row => <div className="stat" key={row.value}>
      <span><i style={{ background: styles[row.value].color }} />{row.value}</span>
      <span>{row.count} 人　{row.percentage}%</span>
    </div>)}
  </div>
}

function Demo() {
  const [updated, setUpdated] = useState(false)
  const panel: Opinion[] = ['合理解释', '合理解释', updated ? '合理解释' : '证据不足']
  const votes: Opinion[] = ['合理解释','合理解释','合理解释','合理解释','合理解释','合理解释','原文支持','原文支持','质疑成立','证据不足']
  return <div className="pilot">
    <div className="small-meta">虚构示例 · 以下人数、意见和材料仅供演示</div>
    <h4>同一个模型，为什么有 84 分和 87 分？</h4>
    <p>社区 · {votes.length} 人提交有效意见，引用 2 组材料</p>
    <Distribution votes={votes} />
    <p className="hint">百分比只描述参与者的意见。多人引用同一材料时，证据可能重复。</p>
    <div className="switch-row">
      <button aria-pressed={!updated} onClick={() => setUpdated(false)}>补证前</button>
      <button aria-pressed={updated} onClick={() => setUpdated(true)}>作者补证后</button>
    </div>
    <div aria-live="polite">
      <h4>{panelStatus(panel, 2)} · 3 位受邀专家 / 2 家机构</h4>
      <p>{updated ? '公开评测记录显示，84 是验证集成绩，87 是测试集成绩。三位专家分别核实后都认为差异有合理解释。维护者核对依据后，可以将这条质疑标为已澄清。' :
        '两位专家认为可能用了不同数据集，一位认为缺少评测记录。此时保留分歧，等待可核对的材料。'}</p>
    </div>
  </div>
}

export function Clarifications({ start, show, feedback }: { start: () => void; show: Go; feedback: Feedback }) {
  const done = rounds.filter(r => r.status === '已澄清')
  const updates = rounds.flatMap(r=>r.events.filter(e=>e.kind==='更正').map(event=>({event,record:r.record})))
    .sort((a,b)=>b.event.date.localeCompare(a.event.date))
  const example = index.records.find(r => r.id === 'PIR-2026-000175')
  return <div className="reading">
    <div className="agent-intro">{crew('原文支持')}<div>
      <h3>让澄清和质疑一样容易被找到</h3>
      <p>论文受到质疑？找到对应条目，查看复算、补充原文或作者回应。每条质疑有独立链接，后续更正保留在同一页。</p>
    </div></div>
    <div className="actions">
      <button className="button primary" onClick={start}><Search size={17} />查找我的论文</button>
      {example && <button className="button" onClick={() => show(example)}>查看版本对照示例 <ArrowRight size={16}/></button>}
    </div>
    <details className="request-box">
      <summary><FilePenLine /> 申请澄清或新增复核 <ChevronDown /></summary>
      <Reply feedback={feedback} />
    </details>
    {!!updates.length && <>
      <h3>可核对的版本更正</h3>
      <p className="hint">旧截图可能来自不同版本。以下记录展示原文改动，单独标注会审进度。</p>
      {updates.map(({record,event})=><button className="case-ref" key={record.id+event.url} onClick={()=>show(record)}>
        {event.text} <ArrowRight size={15}/><small>{event.date} · {record.id}</small>
      </button>)}
    </>}
    <h3>已澄清的质疑</h3>
    {done.length ? done.map(({record, decision}) => <button key={record.id} className="case-ref" onClick={() => show(record)}>{record.title}<small>{decision?.text}</small></button>) :
      <p className="hint">目前还没有通过会审的澄清。AI 示例和本机草稿均不计入。</p>}
    <h3>一条质疑如何得到澄清？</h3>
    <ol>
      <li>任何人都可以核对原文、复算并提交卡片。维护者按同一问题和同一版本分组，核验身份、来源和利益关系。每人只保留一份当前意见。</li>
      <li>受邀专家通过 GitHub 关联 ORCID，维护者再核对机构主页和相关研究。邀请覆盖至少两家机构，有利益冲突的人员回避。</li>
      <li>试行标准为至少三位受邀专家独立复核，全部意见一致后由维护者公开依据。只有原文支持或有据可查的合理解释才能标为已澄清。分歧继续保留，出现新证据可以重审。</li>
    </ol>
    <details className="request-box"><summary><UsersRound /> 看一次多人复核演示 <ChevronDown /></summary><Demo /></details>
    <p className="hint">同一论文可以有多条不同结论。意见占比按参与者人数计算。学术不端依有权机构的正式决定登记。</p>
    {feedback.feedback}
  </div>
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
  const votes = current?.publicEntries || []
  const experts = current?.invited || []
  const status = current?.status || (reviewed.length ? '复核中' : '待独立复核')
  return <div className="reading progress">
    <div className="detail-status"><strong className={'progress-label' + (cleared ? ' resolved' : '')}>{status}</strong>{record.id}</div>
    <h3 className="detail-head">{record.title}</h3>
    <Out href={record.url}>{record.journal || '查看论文原文'}</Out>
    {current && <div className="small-meta">复核范围　{current.version}</div>}
    <div className="conclusion">
      {decision ? <><Badge value={decision.verdict} /><p>{decision.text}</p><Out href={decision.url}>{decision.date} · 会审依据</Out></> :
        current?.stale ? '登记内容或证据发生变化，前次结论已暂停展示，等待重新复核。' :
          '等待独立复核。可补充原始记录、复算过程或作者回应。'}
    </div>
    {current?.events.map((item, i) => <div className="timeline" key={i}>
      <Out href={item.url}>{item.date} · {item.kind}</Out><p>{item.text}</p>
    </div>)}
    <div className="actions">
      <button className="button primary" onClick={review}><Search size={16} />独立复核</button>
      <button className="button" onClick={() => feedback.copy(progressText(record,link),'已复制进展与来源')}><Copy size={16}/>{cleared ? '复制澄清说明' : '复制进展'}</button>
      <button className="button" onClick={() => feedback.copy(link, local() ? '已复制本机链接，暂不能对外分享' : '链接已复制')}><Link2 size={16}/>复制链接</button>
    </div>
    <details className="request-box"><summary><FilePenLine /> 补充证据或作者回应 · Agent 投稿 <ChevronDown /></summary><Reply record={record} feedback={feedback} /></details>
    <Discussion posts={discussionFor(record.id)} expanded/>
    <details className="original"><summary><BookOpen /> 查看原始质疑与限定条件 <ChevronDown /></summary>
      <p>{record.claim}</p>
      <Out href={caseLink(record.id)}>原登记与后续说明 · {record.updated}</Out>
      {!record.sourceUrl && <p className="hint">摘录自 Paper Broadside contributors · <Out href={index.license}>CC BY 4.0</Out></p>}
    </details>
    {!!samples.length && <><h4>原文对照与复算</h4><p className="hint">以下内容由 AI 辅助整理，未经人工会审，不计入意见统计。</p>
      {samples.map(c => <button key={c.id} className="case-ref" onClick={() => card(c)}>{c.headline} <ArrowRight size={15}/><small>{c.summary}</small></button>)}</>}
    <h4>社区复核 · {votes.length} 人</h4>
    {votes.length ? <>
      <Distribution votes={votes.map(e=>e.vote)} />
      <p className="hint">共 {new Set(votes.map(e => e.evidenceGroup)).size} 组材料。百分比按参与者的有效意见计算。</p>
    </> : <p className="hint">暂无符合统计条件的社区意见。AI 草稿、重复提交和受邀专家意见单独处理。</p>}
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
