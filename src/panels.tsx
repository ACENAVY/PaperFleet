import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowRight, BookOpen, Bot, Check, ChevronDown, ClipboardPaste, Copy, Download, FileJson,
  FileText, FileUp, ImageDown, Link2, Trash2,
} from 'lucide-react'
import {
  buildPrompt, cardText, cards, caseLink, criteria, downloadSkill, index, isLink,
  parseDraft, repoUrl, saveFile, verdicts, verifyReview, type Card, type Review,
} from './reviews'
import { arxivId, materialFor, matchPapers, pdfUrl, searchOnline, type Paper } from './papers'
import { Badge, crew, Out, styles, type Feedback } from './ui'
import { poster } from './poster'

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
      <li>输入论文标题、DOI、arXiv 或 PIR 编号，核实版本后点“开始复核”。</li>
      <li>定位具体质疑，粘贴原文或从本机 PDF 选取段落，复制专属 Prompt 给你的 Agent。</li>
      <li>导入 Agent 返回的 JSON，逐项检查原文、反证与边界。可以下载图片，或将草稿留在本机。</li>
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
    <h3>论文检索和本地数据</h3>
    <p>检索时，标题、DOI 或 arXiv 编号会发送到 Crossref、DataCite 等公开文献索引。PIR 编号在本地匹配。每篇论文、出版物和外部材料按原来源许可使用。</p>
    <p>PDF 文字提取、复核卡预览、导入和导出都在浏览器内完成。交给 Agent 前，先确认要分享的摘录和附件。本机草稿建议及时导出备份。</p>
    <div className="actions">
      <button className="button" onClick={() => saveFile('paper-broadside-index.json', JSON.stringify(index, null, 2), 'application/json')}><Download size={17} />下载质疑索引</button>
      <Out href="https://www.crossref.org/">Crossref</Out><Out href="https://datacite.org/">DataCite</Out>
    </div>
  </div>
}

function PromptBox({ prompt, feedback, importCard }: { prompt: string; feedback: Feedback; importCard: Action }) {
  return <>
    <div className="actions main-actions">
      <button className="button primary" onClick={() => feedback.copy(prompt, 'Prompt 已复制，可粘贴给 Agent')}><Copy size={17} />复制 Prompt</button>
      <button className="button" onClick={downloadSkill}><Download size={17} />下载 Skill</button>
    </div>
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
      <div><h3>把复核任务交给你的 Agent</h3>
        <p>复制通用指令，附上论文和质疑。也可以先<button className="inline-link" onClick={begin}>搜索论文</button>，自动带上对应的来源和材料。</p>
      </div>
    </div>
    <p>常用 Codex 时，解压 Skill 包，把整个 <code>paper-fleet-review</code> 文件夹放到 <code>~/.codex/skills/</code>，在新对话中用 <code>$paper-fleet-review</code> 调用。</p>
    <PromptBox prompt={buildPrompt()} feedback={feedback} importCard={importCard} />
  </div>
}

export function PaperPanel({ initial, feedback, importCard }: { initial: Paper; feedback: Feedback; importCard: Action }) {
  const [paper, setPaper] = useState(initial)
  const [challenge, setChallenge] = useState(initial.question || '')
  const [excerpt, setExcerpt] = useState('')
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [pdfText, setPdfText] = useState('')
  const [notice, setNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const textField = useRef<HTMLTextAreaElement>(null)
  const manual = initial.origin === '手动填写'
  const pdf = paper.pdf || pdfUrl(paper.url)
  const handout = materialFor(paper, challenge, excerpt)
  const prompt = buildPrompt(handout)

  useEffect(() => {
    if (manual || initial.abstract) return
    const key = arxivId(initial.url) || initial.doi
    if (!key) return
    const controller = new AbortController()
    searchOnline(key, controller.signal).then(({ results }) => {
      if (controller.signal.aborted) return
      const record = results[0]
      if (record) setPaper(current => ({ ...current, abstract: record.abstract, pdf: current.pdf || record.pdf }))
    }).catch(() => {})
    return () => controller.abort()
  }, [initial, manual])

  async function attach(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setProgress('正在打开 PDF…')
    try {
      const { readPDF } = await import('./pdf')
      const result = await readPDF(file, setProgress)
      setPdfText(result.text)
      setNotice(`已提取 ${result.read} / ${result.total} 页文字${result.truncated ? '，已达到长度上限' : ''}。请选中相关段落加入摘录。`)
      if (!paper.title) setPaper(p => ({ ...p, title: file.name.replace(/\.pdf$/i, '') }))
    } catch (e) { setError('读取 PDF 失败。' + errText(e)) }
    finally { setProgress('') }
  }
  function includeText() {
    const field = textField.current!
    const selection = field.value.slice(field.selectionStart, field.selectionEnd)
    if (!selection) { feedback.toast('先在提取的文字里选中需要的段落'); return }
    if (selection.length + excerpt.length > 30000) { feedback.toast('摘录过长，请缩短至三万字以内'); return }
    const page = field.value.slice(0, field.selectionStart).match(/【PDF 第 \d+ 页】/g)?.at(-1)
    setExcerpt([excerpt, selection.startsWith('【PDF') ? selection : [page, selection].filter(Boolean).join('\n')].filter(Boolean).join('\n\n'))
    feedback.toast('已加入原文摘录')
  }

  return <div className="reading">
    {manual ? <>
      <label>论文标题<input value={paper.title} onChange={e => setPaper({ ...paper, title: e.target.value })} placeholder="输入题名或上传 PDF" /></label>
      <label>原文链接<input type="url" value={paper.url} onChange={e => setPaper({ ...paper, url: e.target.value.trim() })} placeholder="https://…" /></label>
      {paper.url && !isLink(paper.url) && <p className="error">请填写 HTTPS 链接。</p>}
    </> : <>
      <h3>{paper.title}</h3>
      <div className="small-meta">{[paper.citation, paper.doi].filter(Boolean).join(' · ')}</div>
    </>}
    <div className="actions paper-actions">
      <Out href={paper.url}><BookOpen size={16} />查看原文</Out>
      {pdf && <Out href={pdf}><FileText size={16} />查看 / 下载 PDF</Out>}
      <button className="text-button" onClick={() => saveFile('paper-materials.md', handout, 'text/markdown;charset=utf-8')}><Download />下载复核材料</button>
    </div>
    {paper.issue && <div className="clue">
      <Out href={caseLink(paper.issue.id)}>{paper.issue.id} · 原始质疑</Out>
      <p>{paper.issue.claim}</p>
      <div className="small-meta">原登记评估　{paper.issue.assessment} · 更新于 {paper.issue.updated}</div>
      <Out href={index.license}>Paper Broadside contributors · CC BY 4.0 · 摘录</Out>
    </div>}
    {paper.abstract && <details>
      <summary>查看索引摘要 <ChevronDown size={16} /></summary><p className="abstract">{paper.abstract}</p>
    </details>}
    <label>要复核的具体问题
      <textarea rows={2} placeholder={paper.issue ? '可补充更具体的问题，留空则复核上方原始质疑' : '例如，表 2 和正文中的数字是否用了同一个分母？'} value={challenge} maxLength={4000} onChange={e => setChallenge(e.target.value)} />
    </label>
    <div className="label-row"><label htmlFor="excerpt">原文摘录或补充材料</label>
      <button className="text-button" disabled={!!progress} onClick={() => input.current?.click()}><FileUp />从本机 PDF 提取</button>
      <input type="file" hidden accept=".pdf,application/pdf" ref={input} onChange={attach} />
    </div>
    {progress && <p role="status">{progress}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {pdfText && <div className="extraction">
      <p>{notice}</p><textarea ref={textField} aria-label="本机 PDF 文字" value={pdfText} rows={7} readOnly />
      <div className="actions"><button className="text-button" onClick={includeText}><Check />加入选中文段</button>
        <button className="text-button" onClick={() => saveFile('paper-text.txt', pdfText, 'text/plain;charset=utf-8')}><Download />下载已提取文本</button>
        <button className="text-button" onClick={() => setPdfText('')}>收起文本</button></div>
    </div>}
    <textarea id="excerpt" rows={3} value={excerpt} maxLength={30000} onChange={e => setExcerpt(e.target.value)} placeholder="可粘贴方法、表格、作者回应等，注明版本和页码。" />
    <p className="hint">Prompt 会带上以上材料和复核规则，交给你使用的 Agent 即可。</p>
    {!manual || (paper.title.trim() && isLink(paper.url)) ?
      <PromptBox prompt={prompt} feedback={feedback} importCard={importCard} /> :
      <><p className="hint">填好题名和 HTTPS 原文链接即可生成专属 Prompt。</p>{feedback.feedback}</>}
  </div>
}

export function CardPanel({ card, feedback, remove, review }: {
  card: Card; feedback: Feedback; remove: (id: string) => void; review: (paper: Paper) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const draft = card.kind === '本机草稿'
  const official = card.finding
  const shareUrl = location.origin + location.pathname + '#card/' + card.id
  const json = JSON.stringify(verifyReview(card, true), null, 2)
  const linkedCase = card.sources.find(s => s.url.startsWith('https://stlin256.github.io/paper-broadside/cases/'))
  function openPaper() {
    const found = linkedCase && matchPapers(linkedCase.url)[0]
    const paper = found || { title: card.paper, url: card.paperUrl, citation: card.version, origin: 'Paper Fleet' }
    review({ ...paper, question: card.challenge })
  }
  async function downloadImage() {
    setBusy(true)
    try { await poster(card, styles[card.verdict].color) }
    catch { feedback.toast('图片生成失败，请重试或下载 JSON') }
    finally { setBusy(false) }
  }
  return <div className="reading">
    <div className="detail-status"><Badge value={card.verdict} /><span>{card.kind === '已复核' ? '已人工复核' : card.kind + ' · 待人工复核'}　{card.date}</span></div>
    <h3 className="detail-head">{card.headline}</h3>
    <Out href={card.paperUrl}>{card.paper}</Out>
    <div className="small-meta">{card.version}</div>
    <p className="conclusion">{card.summary}</p>
    {official && <div className="clue">
      <Out href={official.url}>{official.institution} · {official.date}</Out>
      <p>{official.scope}</p>
    </div>}
    <div className="parts">
      <h4>待核问题</h4><p>{card.challenge}</p>
      <h4>核查依据</h4><p>{card.evidence}</p>
      <h4>其他解释与反证</h4><p>{card.alternative}</p>
      <h4>结论边界</h4><p>{card.limit}</p>
      <h4>核对来源</h4>
      {card.sources.map((s, i) => <div key={i}><Out href={s.url}>{s.label}</Out></div>)}
      {linkedCase && <p className="hint">质疑线索经转述 · Paper Broadside contributors · <Out href={index.license}>CC BY 4.0</Out></p>}
    </div>
    <div className="actions main-actions">
      <button className="button primary" disabled={busy} onClick={downloadImage}><ImageDown size={17} />下载图片</button>
      <button className="button" onClick={() => saveFile(card.id + '.json', json, 'application/json')}><FileJson size={17} />下载 JSON</button>
      <button className="button" onClick={() => feedback.copy(cardText(card), '复核卡文字已复制')}><Copy size={16} />复制卡片</button>
      {!draft && <button className="button" onClick={() => feedback.copy(shareUrl, '分享链接已复制')}><Link2 size={16} />分享链接</button>}
    </div>
    <div className="next-step">
      <button className="text-button" onClick={openPaper}><Bot />用自己的 Agent 复核</button>
      {draft && <button className="text-button danger" onClick={() => setConfirmDelete(!confirmDelete)}><Trash2 />删除草稿</button>}
      {!draft && repoUrl && <Out href={repoUrl + '/issues/new?title=' + encodeURIComponent('复核反馈 · ' + card.headline)}>纠错或回应</Out>}
    </div>
    {confirmDelete && <div className="next-step">
      <span>删除此设备中的这份草稿？</span>
      <button className="text-button danger" onClick={() => { try { remove(card.id) } catch (e) { feedback.toast(errText(e)) } }}>确认删除</button>
      <button className="text-button" onClick={() => setConfirmDelete(false)}>取消</button>
    </div>}
    {draft && repoUrl && <details>
      <summary>提交公开复核 <ChevronDown /></summary>
      <p>核对来源并去掉私人信息后，复制 JSON，到 GitHub 新建文件并提交 PR。提交的内容将公开，维护者复核后方可收录。</p>
      <div className="actions">
        <button className="text-button" onClick={() => feedback.copy(json, '投稿内容已复制')}>复制 JSON</button>
        <Out href={repoUrl + '/new/main?filename=data/reviews/' + card.date + '-' + card.id + '.json'}>到 GitHub 投稿</Out>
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
        <p>{preview.challenge}</p><p>{preview.evidence}</p><p>{preview.alternative}</p><p>{preview.limit}</p>
        {preview.sources.map((s, i) => <div key={i}><Out href={s.url}>{s.label}</Out></div>)}
      </details>
    </div>}
    <button className="button primary" disabled={!preview || !!error} onClick={() => {
      if (preview) { try { save(preview) } catch (e) { setError(errText(e)) } }
    }}><ClipboardPaste size={17} />保存到本机草稿</button>
  </div>
}
