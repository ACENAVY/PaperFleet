import { useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowRight, BookOpen, Bot, Check, ChevronDown, ClipboardPaste, Copy, Download, FileJson,
  FileUp, ImageDown, Trash2,
} from 'lucide-react'
import {
  buildPrompt, cardText, cards, caseLink, criteria, downloadSkill, index, topics,
  parseDraft, peerPrompt, repoUrl, saveFile, submissionPrompt, verdicts, verifyReview, type Card, type Review,
} from './reviews'
import { bibKey, bibTeX, completeCitation, matchPapers, paperPrompt, pdfUrl, type Paper } from './papers'
import { Badge, crew, Out, styles, type Feedback } from './ui'
import { poster } from './poster'
import { discussionFor, linkedId, type RecordEntry } from './cases'
import { Discussion, WebshopDetails } from './features'
import { statements } from './statements'
import { requests } from './requests'
import { merged } from './merged'
import { ResponseTask } from './handoff'
import { participation, supportGroup, recentVotes, windowDays } from './participation'
import { Share } from './share'
import { Distribution } from './clarify'

type Action = () => void
const errText = (e: unknown) => e instanceof Error ? e.message : '操作失败，请重试'

export function Guidelines({ tools }: { tools: Action }) {
  return <div className="reading">
    <h3>一张复核卡，回答一个问题</h3>
    <p>先把原论文和提出的质疑并排放好。确认双方谈的是同一版本、同一批数据和同一种算法，再复算、找反例、写清还缺什么。结论只适用于这条主张。</p>
    <div className="criteria">
      {verdicts.map(value => <div key={value}><Badge value={value} /><p>{criteria[value]}</p></div>)}
    </div>
    <h3>从搜索到分享</h3>
    <ol>
      <li>输入论文标题、DOI、arXiv 或 PIR 编号，选择对应版本，点“复制 Prompt”。</li>
      <li>把指令交给 Agent，由它核对版本、查找原文和更正、复算并准备投稿。</li>
      <li>直接查看 Agent 提供的 PR 预览，或将 JSON 导入本站，查看卡片与下载图片。</li>
      <li>确认好公开内容后，授权 Agent 向 GitHub 发起草稿 PR。</li>
    </ol>
    <p>示例卡由 AI 辅助核对公开材料。本机草稿仅保存在当前浏览器。公开收录由维护者检查来源、反证、利益冲突和授权，保留原始出处、更正与回应。任何人均可提交反证。</p>
    {repoUrl && <p><Out href={repoUrl + '/issues/new'}>提交纠错或回应</Out></p>}
    <button className="button primary" onClick={tools}><Bot size={18} />打开 Agent 工具</button>
  </div>
}

export function Sources() {
  return <div className="reading">
    <h3>原始质疑索引</h3>
    <p>本地索引含 {index.records.length} 条登记，更新于 {index.date}。每条记录都可按 PIR 编号返回作者回应、局限和最新进展。检索到的质疑始终作为待核线索。</p>
    <p>{index.attribution}</p>
    <div className="actions">
      <Out href={index.source}>原始 JSON</Out>
      <Out href="https://github.com/stlin256/paper-broadside/blob/main/DATA-LICENSE.md">原站许可说明</Out>
      <Out href={index.license}>CC BY 4.0</Out>
    </div>
    <h3>机构公告</h3>
    <p>按论文整理 <Out href="https://ori.hhs.gov/content/case_summary">美国科研诚信办公室（ORI）公告</Out>。每张卡标注 DOI、公告日期和涉事图表或段落。多个条目可能出自同一份公告。</p>
    <h3>论文检索和本地数据</h3>
    <p>检索时，标题、DOI 或 arXiv 编号会发送到 Hugging Face、Crossref、DataCite 等公开文献索引。PIR 编号在本地匹配。每篇论文、出版物和外部材料按原来源许可使用。</p>
    <p>BibTeX 生成、截图打包、复核卡预览和导出都在浏览器内完成。交给 Agent 前，先确认要分享的摘录和附件。本机草稿建议及时导出备份。</p>
    <div className="actions">
      <button className="button" onClick={() => saveFile('paper-broadside-index.json', JSON.stringify(index, null, 2), 'application/json')}><Download size={17} />下载质疑索引</button>
      <Out href="https://www.crossref.org/">Crossref</Out><Out href="https://datacite.org/">DataCite</Out>
    </div>
  </div>
}

function PromptButton({prompt,feedback,peer=false}:{prompt:()=>string;feedback:Feedback;peer?:boolean}) {
  const [copied,setCopied]=useState(false)
  async function copy() {
    setCopied(await feedback.copy(prompt(),'已复制，粘贴到 Codex 或你常用的 Agent 里'))
  }
  return <button className="button primary" onClick={copy}>
    {copied?<Check size={17}/>:<Copy size={16}/>}{copied?'已复制 · 再复制':peer?'我也来复核 · 复制 Prompt':'复制 Prompt'}
  </button>
}

function PromptHint() {
  return <p className="hint">把指令发给 Codex 或你常用的 Agent。看过草稿，想公开就回<strong>「帮我提交 PR」</strong>。</p>
}

function PromptBox({ prompt, feedback, importCard }: { prompt: string; feedback: Feedback; importCard: Action }) {
  return <>
    <div className="actions main-actions">
      <PromptButton prompt={()=>prompt} feedback={feedback}/>
      <button className="button" onClick={downloadSkill}><Download size={17} />下载 Skill</button>
    </div>
    <PromptHint/>
    <details>
      <summary>预览完整 Prompt <ChevronDown size={16} /></summary>
      <textarea className="mono" aria-label="完整提示词" readOnly rows={9} value={prompt} />
      <button className="text-button" onClick={() => saveFile('paper-fleet-prompt.txt', prompt, 'text/plain;charset=utf-8')}><Download />下载提示词</button>
    </details>
    <div className="next-step"><span>拿到 Agent 返回的 JSON 了？</span>
      <button className="text-button" onClick={importCard}>导入复核卡 <ArrowRight /></button>
    </div>
    {feedback.feedback}
  </>
}

export function AgentPanel({ feedback, begin, importCard }: { feedback: Feedback; begin: Action; importCard: Action }) {
  return <div className="reading">
    <div className="agent-intro">
      {crew('合理解释')}
      <div><h3>从一篇论文开始</h3>
        <p>带上题目或截图就能查。也可以先<button className="inline-link" onClick={begin}>搜索论文</button>，把原文和相关质疑一起带进指令。</p>
      </div>
    </div>
    <p>常用 Codex 时，解压 Skill 包，把整个 <code>paper-fleet-review</code> 文件夹放到 <code>~/.codex/skills/</code>，在新对话中用 <code>$paper-fleet-review</code> 调用。</p>
    <PromptBox prompt={buildPrompt()} feedback={feedback} importCard={importCard} />
  </div>
}

export function PaperActions({ paper, feedback }: { paper: Paper; feedback: Feedback }) {
  const [busy,setBusy]=useState(false)
  async function download() {
    setBusy(true)
    let item=paper
    try {
      item=await completeCitation(paper)
    } catch { /* A partial record still links to the selected source. */ }
    finally { setBusy(false) }
    saveFile(bibKey(item)+'.bib',bibTeX(item),'application/x-bibtex;charset=utf-8')
    if (!item.authors?.length) feedback.toast('已导出可用题录，作者信息由 Agent 从原文补齐')
  }
  return <div className="paper-actions">
    <button className="button" onClick={download} disabled={busy}><Download size={16}/>{busy?'获取题录中…':'下载 BibTeX'}</button>
    <div className="copy-prompt">
      <PromptButton prompt={()=>paperPrompt(paper)} feedback={feedback}/>
      <button className="button primary" title="下载 Prompt" aria-label="下载 Prompt" onClick={()=>saveFile(bibKey(paper)+'-prompt.txt',paperPrompt(paper),'text/plain;charset=utf-8')}><Download size={16}/></button>
    </div>
  </div>
}

export function PaperPanel({ initial, feedback }: { initial: Paper; feedback: Feedback }) {
  const pdf=initial.pdf || pdfUrl(initial.url)
  return <div className="reading paper-brief">
    <h3>{initial.title || initial.url}</h3>
    <div className="small-meta">{[initial.citation,initial.issue?.id].filter(Boolean).join(' · ')}</div>
    {initial.issue && <div className="clue"><strong>这次要核对的问题</strong>
      <p>{initial.issue.claim}</p><Out href={caseLink(initial.issue.id)}>查看质疑出处</Out>
    </div>}
    <PaperActions paper={initial} feedback={feedback}/>
    <PromptHint/>
    <div className="paper-links">
      <Out href={initial.url}>查看原文</Out>
      {pdf && <Out href={pdf}>下载 PDF</Out>}
    </div>
    {feedback.feedback}
  </div>
}

export function CardPanel({ card, feedback, remove, review, progress }: {
  card: Card; feedback: Feedback; remove: (id: string) => void; review: (paper: Paper) => void; progress: (r:RecordEntry) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const draft = card.kind === '本机草稿'
  const official = card.finding
  const opinions=participation(card)
  const group=supportGroup(card,opinions)
  const additions=requests.filter(r=>r.cardId===card.id && ['补充证据','申请澄清'].includes(r.kind))
  const other=cards.filter(c=>c.reviewOf===opinions.root.id && !opinions.entries.some(e=>e.card.id===c.id))
  const json = JSON.stringify(verifyReview(card, true), null, 2)
  const linkedCase = topics.find(r => r.id === linkedId(card) && r.url === card.paperUrl)
  function openPaper() {
    const found = linkedCase && matchPapers(linkedCase.id)[0]
    const paper = found || { title: card.paper, url: card.paperUrl, citation: card.version, origin: 'Paper Fleet' }
    review({ ...paper, question: card.challenge + (card.id === 'webshop' ? '\n请独立核对论文、脚本和两份数据。\n' + card.sources.slice(0,3).map(s=>s.label+' '+s.url).join('\n') : '') })
  }
  async function downloadImage() {
    setBusy(true)
    try { await poster(card, styles[card.verdict].color) }
    catch { feedback.toast('图片生成失败，请重试或下载 JSON') }
    finally { setBusy(false) }
  }
  return <div className="reading">
    <div className="detail-status"><Badge value={card.verdict} active={opinions.count>0}/><span>{card.kind === '已复核' ? (card.reviewOf ? '复核意见' : card.verdict==='待复核' ? '公开邀请' : '发起人初判') : card.kind} · {card.date}</span>
      {opinions.owner && <Out href={repoUrl+'/pull/'+opinions.owner.pr}>发起 PR #{opinions.owner.pr}</Out>}
    </div>
    <h3 className="detail-head">{card.headline}</h3>
    <Out href={card.paperUrl}>{card.paper}</Out>
    <div className="small-meta">{card.version}</div>
    <p className="conclusion">{card.summary}</p>
    {!draft && <section className="request-box votes">
      {!!opinions.count && <>
        <strong>{opinions.count} 人参与复核 · {opinions.groups} 组来源</strong>
        {group && group!=='自拟核查示例' && <span className="progress-label resolved">{group}</span>}
        <Distribution votes={opinions.entries.map(e=>e.vote)}/>
        <p className="hint">近 {windowDays} 天有 {recentVotes(opinions.entries,Date.now()).recent} 人参与。{opinions.personal} 人声明亲自核对且无利益冲突，{opinions.experts} 人受邀会审。</p>
      </>}
      <div className="actions">
        <PromptButton prompt={()=>peerPrompt(card)} feedback={feedback} peer/>
        <button className="text-button" onClick={()=>saveFile(opinions.root.id+'-review.txt',peerPrompt(card),'text/plain;charset=utf-8')}><Download/>下载 Prompt</button>
      </div>
      <PromptHint/>
      {!!opinions.count && <p className="hint">百分比按参与者的意见计算。同一账号取最新一份，发起人和声明有利益冲突的账号单列。</p>}
      {opinions.entries.map(e=><details key={e.githubId}><summary>{e.expert?'受邀':'社区'} · {e.vote} · PR #{e.pr}<ChevronDown size={15}/></summary>
        <p>{e.card.summary}</p><p>{e.card.evidence}</p>
        <Out href={e.card.sources[0].url}>{e.card.sources[0].label}</Out>　<Out href={repoUrl+'/pull/'+e.pr}>查看复核 PR</Out>
      </details>)}
      {!!other.length && <details><summary>补充与历史意见 · {other.length}<ChevronDown size={15}/></summary>
        {other.map(c=><div key={c.id}><Out href={repoUrl+'/blob/main/data/reviews/'+c.id+'.json'}>{c.date} · {c.summary}</Out></div>)}</details>}
    </section>}
    <Share card={card} feedback={feedback}/>
    {linkedCase && <button className="text-button" onClick={()=>progress(linkedCase)}>{linkedCase.id} · 查看进展或补充回应 <ArrowRight/></button>}
    {card.id === 'webshop' && <WebshopDetails/>}
    <Discussion posts={linkedCase ? discussionFor(linkedCase.id) : statements.filter(p=>p.cardId===card.id)}/>
    {additions.map(item=>{
      const pr=merged.find(row=>row.cardId===item.id)?.pr
      return <section className="clue" key={item.id}><strong>{item.kind}</strong>
        <p>{item.note}</p><Out href={item.evidence}>公开依据</Out>　{pr && <Out href={repoUrl+'/pull/'+pr}>PR #{pr}</Out>}</section>
    })}
    {official && <div className="clue">
      <Out href={official.url}>{official.institution} · {official.date}</Out>
      <p>适用范围　{card.limit}</p>
    </div>}
    <div className="parts">
      {!official && <><h4>待核问题</h4><p>{card.challenge}</p></>}
      <h4>核查依据</h4><p>{card.evidence}</p>
      {card.strength && <><h4>值得肯定的做法</h4><p>{card.strength}</p></>}
      {!official && <><h4>其他解释与反证</h4><p>{card.alternative}</p>
      <h4>复核范围</h4><p>{card.limit}</p></>}
      <h4>核对来源</h4>
      {card.sources.map((s, i) => <div key={i}><Out href={s.url}>{s.label}</Out></div>)}
      {linkedCase && !linkedCase.sourceUrl && <p className="hint">质疑线索经转述 · Paper Broadside contributors · <Out href={index.license}>CC BY 4.0</Out></p>}
    </div>
    <div className="actions main-actions">
      <button className="button" disabled={busy} onClick={downloadImage}><ImageDown size={17} />下载完整长图</button>
      <button className="button" onClick={() => saveFile(card.id + '.json', json, 'application/json')}><FileJson size={17} />下载 JSON</button>
      <button className="button" onClick={() => feedback.copy(cardText(card), '复核卡文字已复制')}><Copy size={16} />复制卡片</button>
    </div>
    <div className="next-step">
      <button className="text-button" onClick={openPaper}><BookOpen />论文与 BibTeX</button>
      {draft && <button className="text-button danger" onClick={() => setConfirmDelete(!confirmDelete)}><Trash2 />删除草稿</button>}
    </div>
    {!draft && <details className="request-box">
      <summary>补充证据或作者回应 · 预览指令 <ChevronDown /></summary>
      <ResponseTask target={{card:opinions.root,topic:linkedCase}}/>
    </details>}
    {confirmDelete && <div className="next-step">
      <span>删除此设备中的这份草稿？</span>
      <button className="text-button danger" onClick={() => { try { remove(card.id) } catch (e) { feedback.toast(errText(e)) } }}>确认删除</button>
      <button className="text-button" onClick={() => setConfirmDelete(false)}>取消</button>
    </div>}
    {draft && repoUrl && <details>
      <summary>提交公开复核 <ChevronDown /></summary>
      <p>指令里有这张卡的完整内容。提交前请核对来源、删掉私人信息。GitHub 的草稿 PR 也会公开。</p>
      <div className="actions">
        <button className="text-button" onClick={()=>feedback.copy(submissionPrompt(card),'已复制投稿预览指令，尚未提交')}><Bot/>复制 Agent 投稿指令</button>
        <button className="text-button" onClick={() => feedback.copy(json, '投稿内容已复制')}>复制 JSON</button>
      </div>
    </details>}
    {feedback.feedback}
  </div>
}

export function ImportPanel({ save }: { save: (review: Review) => void }) {
  const [raw, setRaw] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  let preview: Review | undefined
  let invalid = ''
  if (raw.trim()) {
    try { preview = parseDraft(raw) } catch (e) { invalid = errText(e) }
  }

  async function readFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    if (file.size > 180000) { setError('文件过大，请选择一张复核卡的 JSON。'); return }
    try { setRaw(await file.text()) } catch { setError('文件无法读取，请重新选择。') }
  }
  return <div className="reading">
    <p>粘贴 Agent 返回的 JSON，或选择文件预览。保存后仅在当前浏览器的“本机草稿”中可见。</p>
    <div className="actions">
      <input hidden type="file" ref={input} onChange={readFile} accept=".json,.txt,application/json" />
      <button className="button" onClick={() => input.current?.click()}><FileUp size={17} />选择 JSON 文件</button>
      <button className="text-button" onClick={() => { setError(''); setRaw(JSON.stringify(verifyReview(cards.find(c => c.kind === '示例')), null, 2)) }}>填入示例</button>
    </div>
    <textarea rows={9} className="mono import-text" value={raw} aria-label="复核卡 JSON" placeholder="在这里粘贴一张复核卡的 JSON…"
      onChange={e => { setError(''); setRaw(e.target.value) }} />
    {(error || invalid) && <p role="alert" className="error">{error || invalid}</p>}
    {preview && <div className="clue"><Badge value={preview.verdict} /><h4>{preview.headline}</h4><p>{preview.summary}</p>
      <Out href={preview.paperUrl}>{preview.paper}</Out>
      <details><summary>核对完整内容 <ChevronDown /></summary>
        <p>{preview.challenge}</p><p>{preview.evidence}</p>{preview.strength && <p>{preview.strength}</p>}<p>{preview.alternative}</p><p>{preview.limit}</p>
        {preview.sources.map((s, i) => <div key={i}><Out href={s.url}>{s.label}</Out></div>)}
      </details>
    </div>}
    <button className="button primary" disabled={!preview || !!error} onClick={() => {
      if (preview) { try { save(preview) } catch (e) { setError(errText(e)) } }
    }}><ClipboardPaste size={17} />保存到本机草稿</button>
  </div>
}
