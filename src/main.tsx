import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, ArrowUpRight, Bot, Check, ChevronDown, Copy, Download, FileText, ImagePlus,
  House, Layers, LoaderCircle, Menu, Moon, Scale, Search, Sun, X, MessageSquareText, LibraryBig, UsersRound, BookOpenCheck,
} from 'lucide-react'
import {
  buildPrompt, cards, originals, invitePrompt, draftKey, index, topics, loadDrafts, repoUrl, saveFile, verifyReview, verdicts, type Card,
  type Review, type Verdict,
} from './reviews'
import { cachedSearch, matchPapers, sameCitation, samePaper, searchOnline, withMetadata, type Paper } from './papers'
import { Badge, crew, Modal, Out, styles, useFeedback } from './ui'
import { AgentPanel, CardPanel, Guidelines, ImportPanel, PaperActions, PaperPanel, Sources } from './panels'
import { forIssue, linkedId, roundFor, type RecordEntry } from './cases'
import { Clarifications, Progress } from './clarify'
import { Headline, Statements } from './features'
import { Questions } from './questions'
import { Handoff } from './handoff'
import { StarLink } from './star'
import { highlights, participation, supportGroup } from './participation'
import './style.css'

type View='home'|'cards'|'supported'|'statements'|'clarify'|'records'
const viewHash=(view:View)=>view==='home'?'':'#'+view
type Panel = { page: 'guide' | 'sources' | 'tools' | 'import' | 'registration' }
  | { page: 'card'; card: Card }
  | { page: 'case'; record: RecordEntry }
  | { page: 'paper'; paper: Paper }

const titles = {
  card: '复核卡详情', paper: '论文复核', tools: 'Agent 工具', import: '导入复核卡',
  guide: '复核标准', sources: '数据来源与许可',
  case: '复核进展', registration: '登记公开说法',
}

function ReviewTile({ card, onSelect }: { card: Card; onSelect: () => void }) {
  const votes=participation(card)
  return <button className={'review-tile ' + styles[card.verdict].name} onClick={onSelect}>
    <div className="tile-top">
      <div className="tile-meta">
        <Badge value={card.verdict} active={votes.count>0}/>
        <span className="tile-count"><UsersRound size={15}/>{votes.count} 人参与复核</span>
      </div>
      {crew(card.verdict)}
    </div>
    <h3>{card.headline}</h3>
    <div className="paper-title"><FileText size={15} /><span>{card.paper}</span></div>
    <p>{card.summary}</p>
    {votes.count>0 && <span className="vote-line">{votes.distribution.filter(r=>r.count).map(r=>r.value+' '+r.count).join(' · ')}</span>}
    <div className="tile-bottom">
      <span>{card.kind === '示例' ? '示例初判' : card.kind==='已复核'?'社区发起':card.kind} <b>·</b> {card.date}</span>
      <span>{votes.count?'查看意见':'我也来复核'} <ArrowRight size={16} /></span>
    </div>
  </button>
}

function searchLabel(count: number) {
  return count > 0 ? '找到 ' + count + ' 条记录' : '暂无匹配记录'
}

function Supported({show}:{show:(card:Card)=>void}) {
  const [term,setTerm]=useState('')
  const match=originals.filter(c=>[c.paper,c.headline,c.summary,c.paperUrl,linkedId(c)].some(t=>t?.toLowerCase().includes(term.trim().toLowerCase())))
    .map(c=>({c,group:supportGroup(c)})).filter(r=>r.group)
  const groups=[
    ['会审已澄清','受邀专家的意见和依据都在卡片里。'],
    ['社区复核支持','至少两个账号核对了两组来源。每份有效意见都支持原文或给出了合理解释。'],
    ['原文对照','打开卡片，逐项对照论文里的表格、公式和版本。'],
    ['自拟核查示例','用这些例题试试怎么复算。'],
  ]
  return <section className="supported">
    <div className="shore">
      <div>
        <h1>论文澄清馆</h1>
        <p>哪些疑问，回到原文就能说清？</p>
        <span>每张卡对照一个问题，列出原文位置和复算结果。</span>
      </div>
      <img src="./art/shore.svg" width="840" height="240" alt="蓝色军舰向岸上阵地发射一架白色纸飞机"/>
    </div>
    <label className="support-search"><Search size={20}/><input type="search" placeholder="在原文支持中查找论文或问题" aria-label="搜索原文支持" value={term} onChange={e=>setTerm(e.target.value)}/></label>
    {groups.map(([name,intro])=>{
      const rows=match.filter(r=>r.group===name)
      if (!rows.length) return null
      const content=<><p>{intro}</p><div className="grid">{rows.map(({c})=><ReviewTile key={c.id} card={c} onSelect={()=>show(c)}/>)}</div></>
      if (name==='自拟核查示例') return <details key={name} className="support-group" open={!!term.trim()}><summary>{name} · {rows.length} <ChevronDown size={16}/></summary>{content}</details>
      return <section key={name} className="support-group"><h2><BookOpenCheck size={22}/>{name} · {rows.length}</h2>{content}</section>
    })}
    {!match.length && <p role="status">这个题名或问题暂无匹配记录。</p>}
  </section>
}

function SearchResults({ query, open, reset }: { query: string; open: (panel: Panel) => void; reset: () => void }) {
  const feedback = useFeedback()
  const [visible, setVisible] = useState(6)
  const [local] = useState(() => matchPapers(query))
  const [remote, setRemote] = useState<Paper[]>(()=>cachedSearch(query)?.results || [])
  const [state, setState] = useState<'loading' | 'partial' | 'done'>(()=>cachedSearch(query) ? 'done' : 'loading')
  useEffect(() => {
    const controller = new AbortController()
    searchOnline(query, controller.signal, setRemote).then(({ results, failed }) => {
      if (controller.signal.aborted) return
      setRemote(results)
      setState(failed ? 'partial' : 'done')
    }).catch(() => { if (!controller.signal.aborted) setState('partial') })
    return () => controller.abort()
  }, [query])

  const combined = [
    ...local.map(item => {
      const online = remote.find(p=>sameCitation(item,p))
      return withMetadata(item,online)
    }),
    ...remote.filter(p=>!local.some(item=>sameCitation(item,p))),
  ].sort((a,b) => Number(roundFor(b.issue?.id || '')?.status === '已澄清') - Number(roundFor(a.issue?.id || '')?.status === '已澄清'))
  return <>
    <div className="section-head search-head">
      <h2><Search />搜索结果</h2>
      <button className="text-button" onClick={reset}><X size={16} />退出搜索</button>
    </div>
    <div className="result-info" role="status">
      <span>“{query}”{(combined.length > 0 || state!=='loading') && ' · '+searchLabel(combined.length)}</span>
      {state === 'loading' && !combined.length && <span><LoaderCircle className="spin" size={15} />查找论文中</span>}
      {state === 'partial' && !combined.length && <span>部分索引暂无响应，仍可交给 Agent 查找。</span>}
    </div>
    <div className="invite-strip">
      <span>想请大家一起查这篇论文？</span>
      <button className="text-button" onClick={()=>feedback.copy(invitePrompt(query),'已复制发起指令，交给 Agent 核查题名并准备 PR')}><Copy size={16}/>发起复核 · 复制指令</button>
    </div>
    <div className="results">
      {combined.slice(0, visible).map(p => <article className="paper-row" key={p.issue?.id || p.url}>
        <div className="paper-info">
          <div className="small-meta">{[p.sources?.join(' / ') || p.origin, p.issue?.id, p.citation, p.doi].filter(Boolean).join('  ·  ')}</div>
          <h3><button onClick={() => open({ page: 'paper', paper: p })}>{p.title}</button></h3>
          {p.issue && <SearchProgress id={p.issue.id} open={open} />}
          <div className="paper-links">
            <Out href={p.url}>查看原文</Out>
            {!p.issue && originals.filter(c => samePaper(c.paperUrl, p.url) && !linkedId(c)).map(c =>
              <button key={c.id} onClick={() => open({ page: 'card', card: c })}><Layers size={15} />{c.headline}</button>)}
          </div>
        </div>
        <PaperActions paper={p} feedback={feedback}/>
      </article>)}
      {combined.length > visible && <button className="button more" onClick={() => setVisible(n => n + 10)}>显示更多结果 <ChevronDown size={16} /></button>}
    </div>
    <div className="manual-row">
      <span>没找到对应版本？</span>
      <button className="text-button" onClick={()=>feedback.copy(buildPrompt('仅有检索词，请先查找论文并核实版本。检索词为 '+JSON.stringify(query)), '已复制查找与复核指令')}><Copy size={16}/>交给 Agent 查找</button>
    </div>
    {local.some(p => p.origin === 'Paper Broadside') && <button className="credit-link" onClick={() => open({ page: 'sources' })}>
      线索来自 Paper Broadside contributors · CC BY 4.0 · 数据截至 {index.date}
    </button>}
    {feedback.feedback}
  </>
}

function SearchProgress({ id, open }: { id:string; open: (panel: Panel) => void }) {
  const record = topics.find(r=>r.id === id)!
  const group = roundFor(id)
  const related = forIssue(id)
  return <div className="search-progress">
    <button className="text-button" onClick={()=>open({page:'case',record})}>
      <strong className={'progress-label' + (group?.status === '已澄清' ? ' resolved' : '')}>{group?.status || '待独立复核'}</strong>
      {record.category} · 查看进展与回应 <ArrowRight/>
    </button>
    {group?.decision && <p>{group.decision.text}</p>}
    {!group?.decision && group?.events[0] && <p>{group.events[0].text}</p>}
    {related.map(c=><button key={c.id} className="text-button" onClick={()=>open({page:'card',card:c})}>
      {c.kind} · {c.headline}
    </button>)}
    <details><summary>展开原始质疑 <ChevronDown/></summary><p>{record.claim}</p></details>
  </div>
}

type Filter = Verdict | '全部' | '本机草稿'
function App() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('paper-fleet:theme') === 'dark' ? 'dark' : 'light' }
    catch { return 'light' }
  })
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('全部')
  const [limit, setLimit] = useState(12)
  const [menu, setMenu] = useState(false)
  const [view, setView] = useState<View>('home')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [drafts, setDrafts] = useState(loadDrafts)
  const [top,setTop]=useState(()=>highlights())
  useEffect(()=>{
    const refresh=()=>{if (!document.hidden) setTop(highlights())}
    const timer=window.setInterval(refresh,60000)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  },[])
  const outputRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const feedback = useFeedback()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('paper-fleet:theme', theme) } catch { /* Session-only theme */ }
  }, [theme])
  useEffect(() => {
    const followLink = () => {
      const [page,id] = location.hash.slice(1).split('/')
      if (page==='supported' || page==='statements' || page==='clarify' || page==='records' || page==='cards') {
        setView(page)
        setPanel(null)
        if (page==='cards') requestAnimationFrame(()=>outputRef.current?.scrollIntoView({block:'start'}))
        else window.scrollTo(0,0)
        return
      }
      if (!page) setView('home')
      if (page === 'registration') return setPanel({page})
      const record = topics.find(r=>r.id === id)
      if (page === 'case' && record) {setView('records');return setPanel({page, record})}
      const card = cards.find(c=>c.id === id)
      if (page === 'card' && card) return setPanel({page,card})
      setPanel(null)
    }
    followLink()
    window.addEventListener('hashchange', followLink)
    const sync = (e: StorageEvent) => { if (e.key === draftKey) setDrafts(loadDrafts()) }
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('hashchange', followLink)
      window.removeEventListener('storage', sync)
    }
  }, [])

  function open(next: Panel | null) {
    setMenu(false)
    const hash = next?.page === 'case' ? '#case/' + next.record.id :
      next?.page === 'card' && next.card.kind !== '本机草稿' ? '#card/' + next.card.id :
      next?.page==='registration' ? '#registration' : viewHash(view)
    history.replaceState(null, '', location.pathname + location.search + hash)
    setPanel(next)
  }

  function browse(destination: View) {
    setPanel(null)
    setMenu(false)
    history.replaceState(null,'',location.pathname+location.search+viewHash(destination))
    setView(destination)
    setFilter('全部')
    setLimit(12)
    setQuery('')
    setText('')
    requestAnimationFrame(() => {
      if (destination === 'cards') outputRef.current?.scrollIntoView({ behavior: 'smooth' })
      else window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  function submitSearch() {
    if (!text.trim()) {
      inputRef.current?.focus()
      feedback.toast('请输入论文标题、DOI、arXiv 或记录编号')
      return
    }
    setQuery(text.trim())
    setView('home')
    requestAnimationFrame(() => outputRef.current?.scrollIntoView({ behavior: 'smooth' }))
  }

  function storeDrafts(next: Card[]) {
    try {
      localStorage.setItem(draftKey, JSON.stringify(next))
      setDrafts(next)
    } catch {
      throw Error('浏览器无法保存草稿，请先下载 JSON 文件。')
    }
  }
  function saveDraft(review: Review) {
    if(viewHash(view)) setView('cards')
    const card: Card = { ...review, kind: '本机草稿', id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10) }
    const current = loadDrafts()
    const serialized = JSON.stringify(review)
    const previous = current.find(item => JSON.stringify(verifyReview(item)) === serialized)
    if (!previous) storeDrafts([card, ...current])
    setFilter('本机草稿')
    setQuery('')
    setText('')
    open({ page: 'card', card: previous || card })
    feedback.toast(previous ? '已打开同一份草稿' : '已保存到本机草稿')
  }
  const remove = (id: string) => {
    const next = loadDrafts().filter(item => item.id !== id)
    storeDrafts(next)
    if (next.length === 0) setFilter('全部')
    open(null)
  }
  function show(card: Card) { open({page:'card',card}) }
  function showRecord(record: RecordEntry) { open({page:'case',record}) }
  const library = [...drafts, ...originals]
  const select = (f:Filter) => library.filter(c => f === '全部' || (f === '本机草稿' ? c.kind === f : c.verdict === f))
  const pinned = view === 'home' && filter === '全部'
  const visible = select(filter).filter(c=>!pinned || !top.some(s=>s.card.id===c.id))
  const notices = visible.filter(c=>c.kind === '机构公告')
  const filters: Filter[] = ['全部', ...verdicts]
  if (library.some(c=>c.verdict==='待复核')) filters.splice(1,0,'待复核')
  if (drafts.length) filters.push('本机草稿')

  const homeButton = <button className="brand" onClick={() => browse('home')} aria-label="Paper Fleet 首页">
    <img src="./art/captain.webp" width="44" height="44" alt="" />Paper Fleet
  </button>
  return <>
    <header>
      <div className="wrap head-inner">
        {homeButton}
        <nav className={menu ? 'expanded' : ''}>
          <button className={view === 'home' ? 'active' : ''} onClick={() => browse('home')}><House />首页</button>
          <button className={view === 'cards' ? 'active' : ''} onClick={() => browse('cards')}><Layers />复核卡库</button>
          <button className={view === 'supported' ? 'active' : ''} onClick={()=>browse('supported')}><BookOpenCheck/>论文澄清馆</button>
          <button className={view==='records'?'active':''} aria-current={view==='records'?'page':undefined} onClick={()=>browse('records')}><LibraryBig />论文质疑</button>
          <button className={view==='clarify'?'active':''} onClick={()=>browse('clarify')}><MessageSquareText />作者回应</button>
          <button className={view === 'statements' ? 'active' : ''} onClick={()=>browse('statements')}><Scale />说法核查</button>
        </nav>
        <div className="head-actions">
          <StarLink/>
          <button className="icon-button switch-theme" aria-label={theme === 'light' ? '切换深色' : '切换浅色'}
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon /> : <Sun />}</button>
          <button className="button upload" aria-label="Agent 工具" onClick={() => open({ page: 'tools' })}><Bot size={17} />Agent 工具</button>
          <button className="icon-button menu" aria-label="导航菜单" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
    <main className="wrap">
      {view==='records' ? <Questions show={showRecord} card={show} review={paper=>open({page:'paper',paper})} library={()=>browse('cards')}/> :
       view==='clarify' ? <Clarifications show={showRecord} card={show} supported={()=>browse('supported')}/> :
       view==='statements' ? <Statements show={show} register={()=>open({page:'registration'})}/> : view==='supported' ? <Supported show={show}/> : <>
      <section className="hero" aria-label="论文检索">
        <img className="fleet" fetchPriority="high" src="./art/fleet.webp" width="1536" height="1024" alt="海军企鹅站在舰首，朝岸上的陆军企鹅发射一架纸飞机" />
        <div className="hero-content">
          <h1>海军<span>大反攻</span><i aria-hidden="true"><b /></i></h1>
          <p>做科研要严谨，质疑科研也一样。<span className="slogan">向谣言开火，为清白护航。</span></p>
          <form onSubmit={e => { e.preventDefault(); submitSearch() }} className="search">
            <Search size={22} />
            <input aria-label="查找论文" ref={inputRef} value={text} autoComplete="off" maxLength={350}
              onChange={e => setText(e.target.value)} placeholder="论文标题、DOI、arXiv 或编号" />
            {text && <button type="button" aria-label="清空检索" className="clear" onClick={() => {
              setQuery(''); setText(''); inputRef.current?.focus()
            }}><X size={16} /></button>}
            <button className="button primary" type="submit">搜索论文 <ArrowRight size={18} /></button>
          </form>
          <div className="quick">
            <button onClick={() => {
              if (text.trim()) feedback.copy(invitePrompt(text),'已复制题目与发起指令，发给 Agent 即可')
              else {inputRef.current?.focus();feedback.toast('先输入论文题目，再点发起复核复制指令')}
            }}><UsersRound />发起复核</button>
            <button onClick={() => open({page:'registration'})}><ImagePlus />截图登记</button>
            <button onClick={() => browse('supported')}><BookOpenCheck />论文澄清馆</button>
          </div>
        </div>
      </section>
      {!query && pinned && <Headline key={top.map(s=>s.card.id).join('/')} items={top} show={show} suspended={!!panel}/>}
      <section className="library" ref={outputRef} aria-label={query ? '论文搜索结果' : '复核卡库'}>
        {query ? <SearchResults key={query} query={query} open={open} reset={() => browse('home')} /> : <>
          <div className="section-head">
            <h2><Layers />复核卡库</h2>
            <div className="filters" aria-label="筛选复核结论">
              {filters.map(f => <button key={f} onClick={() => { setFilter(f); setLimit(12) }} aria-pressed={filter === f}>
                {f === '本机草稿' && <Check size={13} />}{f==='待复核'?'复核邀请':f} <span>{select(f).length}</span>
              </button>)}
            </div>
          </div>
          {filter === '已认定不端' ? <p className="sources-note">{notices.length} 篇论文涉及 {new Set(notices.map(c=>c.finding?.url)).size} 份美国 ORI 公告。按论文列卡，认定仅限公告指定的当事人和事项。中文摘录待人工核对。</p> :
            <p className="sources-note">标签是发起时的判断。点开卡片看依据和复核意见，或从<button className="inline-link" onClick={()=>browse('records')}>公开质疑</button>里挑一条来查。</p>}
          <div className="grid">
            {visible.slice(0,limit).map(c => <ReviewTile key={c.id} card={c} onSelect={() => open({ page: 'card', card: c })} />)}
          </div>
          {visible.length > limit && <button className="button more" onClick={()=>setLimit(n=>n+12)}>再看 {Math.min(12,visible.length-limit)} 张 <ChevronDown size={16}/></button>}
          {!visible.length && <div className="blank">
            {crew('证据不足')}<h3>暂无“{filter}”的复核卡</h3>
            <p>涉及不端的正式决定，需核实认定机构、范围和原文后才能登记。</p>
            <button className="button" onClick={() => setFilter('全部')}>查看全部</button>
          </div>}
        </>}
      </section>
      </>}
    </main>
    <footer>
      <div className="wrap footer-inner">
        <div><strong>Paper Fleet</strong> <span>每张卡只讨论一个可核查的问题。</span></div>
        <div className="foot-actions">
          <button onClick={() => open({ page: 'guide' })}>复核标准</button>
          <button onClick={() => open({ page: 'import' })}>本机预览</button>
          <button onClick={() => open({ page: 'sources' })}>数据来源与许可</button>
          <button onClick={() => saveFile('paper-fleet.json', JSON.stringify(cards, null, 2), 'application/json')}>
            公开卡库 JSON <Download size={14} />
          </button>
          {repoUrl && <a href={repoUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={14} /></a>}
        </div>
      </div>
      <p className="wrap credit">由 Hy4.1 flash、Hy-Image 3.5 提供技术支持</p>
    </footer>
    {panel && <Modal key={panel.page} title={titles[panel.page]} close={() => open(null)}>
      {panel.page === 'registration' && <div className="reading"><Handoff kind="登记说法" screenshots/><button className="text-button" onClick={()=>browse('statements')}>查看账号核查记录 <ArrowRight size={16}/></button></div>}
      {panel.page === 'case' && <Progress record={panel.record} review={()=>open({page:'paper',paper:matchPapers(panel.record.id)[0]})} card={show} feedback={feedback} />}
      {panel.page === 'guide' && <Guidelines tools={() => open({ page: 'tools' })} />}
      {panel.page === 'sources' && <Sources />}
      {panel.page === 'import' && <ImportPanel save={saveDraft} />}
      {panel.page === 'tools' && <AgentPanel feedback={feedback} begin={() => { browse('home'); inputRef.current?.focus() }} importCard={() => open({ page: 'import' })} />}
      {panel.page === 'card' && <CardPanel card={panel.card} feedback={feedback} remove={remove} progress={showRecord} review={p => open({ page: 'paper', paper: p })} />}
      {panel.page === 'paper' && <PaperPanel initial={panel.paper} feedback={feedback} />}
    </Modal>}
    {!panel && feedback.feedback}
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
