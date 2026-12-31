import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, ArrowUpRight, Bot, BookOpen, Check, ChevronDown, Copy, Download, FileText, FileUp,
  House, Layers, LoaderCircle, Menu, Moon, Plus, Scale, Search, Sun, X,
} from 'lucide-react'
import {
  cards, downloadSkill, draftKey, index, loadDrafts, repoUrl, saveFile, verifyReview, verdicts, type Card,
  type Review, type Verdict,
} from './reviews'
import { manualPaper, matchPapers, samePaper, searchOnline, type Paper } from './papers'
import { Badge, crew, Modal, Out, styles, useFeedback } from './ui'
import { AgentPanel, CardPanel, Guidelines, ImportPanel, PaperPanel, Sources } from './panels'
import './style.css'

type Panel = { page: 'guide' | 'sources' | 'tools' | 'import' }
  | { page: 'card'; card: Card }
  | { page: 'paper'; paper: Paper }

const titles = {
  card: '复核卡详情', paper: '论文复核', tools: 'Agent 工具', import: '导入复核卡',
  guide: '复核标准', sources: '数据来源与许可',
}

function ReviewTile({ card, onSelect }: { card: Card; onSelect: () => void }) {
  return <button className={'review-tile ' + styles[card.verdict].name} onClick={onSelect}>
    <div className="tile-top"><Badge value={card.verdict} />{crew(card.verdict)}</div>
    <h3>{card.headline}</h3>
    <div className="paper-title"><FileText size={15} /><span>{card.paper}</span></div>
    <p>{card.summary}</p>
    <div className="tile-bottom">
      <span>{card.kind === '示例' ? '复核示例' : card.kind} <b>·</b> {card.date}</span>
      <span>查看复核 <ArrowRight size={16} /></span>
    </div>
  </button>
}

function searchLabel(count: number) {
  return count > 0 ? '找到 ' + count + ' 条记录' : '暂无匹配记录'
}

function SearchResults({ query, open, reset }: { query: string; open: (panel: Panel) => void; reset: () => void }) {
  const [visible, setVisible] = useState(6)
  const [local] = useState(() => matchPapers(query))
  const [remote, setRemote] = useState<Paper[]>([])
  const [state, setState] = useState<'loading' | 'partial' | 'done'>('loading')
  useEffect(() => {
    const controller = new AbortController()
    searchOnline(query, controller.signal).then(({ results, failed }) => {
      if (controller.signal.aborted) return
      setRemote(results)
      setState(failed ? 'partial' : 'done')
    }).catch(() => { if (!controller.signal.aborted) setState('partial') })
    return () => controller.abort()
  }, [query])

  const combined = [
    ...local.map(item => {
      const online = remote.find(p => samePaper(p.url, item.url) || (item.doi && item.doi.toLowerCase() === p.doi?.toLowerCase()))
      return { ...item, abstract: online?.abstract, pdf: online?.pdf }
    }),
    ...remote.filter(p => !local.some(item => samePaper(item.url, p.url) || (item.doi && item.doi.toLowerCase() === p.doi?.toLowerCase()))),
  ]
  const manual = manualPaper(query)
  return <>
    <div className="section-head search-head">
      <h2><Search />搜索结果</h2>
      <button className="text-button" onClick={reset}><X size={16} />退出搜索</button>
    </div>
    <div className="result-info" role="status">
      <span>“{query}” · {combined.length === 0 && state === 'loading' ? '检索中' : searchLabel(combined.length)}</span>
      {state === 'loading' && <span><LoaderCircle className="spin" size={15} />正在查询外部文献索引</span>}
      {state === 'partial' && <span>部分文献索引暂时无法访问，可用题名或链接手动复核。</span>}
    </div>
    <div className="results">
      {combined.slice(0, visible).map(p => <article className="paper-row" key={p.issue?.id || p.url}>
        <div className="paper-info">
          <div className="small-meta">{[p.origin, p.issue?.id, p.citation, p.doi].filter(Boolean).join('  ·  ')}</div>
          <h3><button onClick={() => open({ page: 'paper', paper: p })}>{p.title}</button></h3>
          {p.issue && <p>待核线索　{p.issue.claim}</p>}
          <div className="paper-links">
            <Out href={p.url}>查看原文</Out>
            {cards.filter(c => samePaper(c.paperUrl, p.url)).map(c =>
              <button key={c.id} onClick={() => open({ page: 'card', card: c })}><Layers size={15} />查看复核卡</button>)}
          </div>
        </div>
        <button className="button primary" onClick={() => open({ page: 'paper', paper: p })}>
          开始复核 <ArrowRight size={17} />
        </button>
      </article>)}
      {combined.length > visible && <button className="button more" onClick={() => setVisible(n => n + 10)}>显示更多结果 <ChevronDown size={16} /></button>}
    </div>
    <div className="manual-row">
      <span>{combined.length ? '没找到对应版本？' : '可以填写原文链接，或导入本机 PDF。'}</span>
      <button className="text-button" onClick={() => open({ page: 'paper', paper: manual })}><Plus size={16} />手动添加论文</button>
    </div>
    {local.some(p => p.issue) && <button className="credit-link" onClick={() => open({ page: 'sources' })}>
      线索来自 Paper Broadside contributors · CC BY 4.0 · 数据截至 {index.date}
    </button>}
  </>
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
  const [menu, setMenu] = useState(false)
  const [view, setView] = useState<'home' | 'cards'>('home')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [drafts, setDrafts] = useState(loadDrafts)
  const outputRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const feedback = useFeedback()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('paper-fleet:theme', theme) } catch { /* Session-only theme */ }
  }, [theme])
  useEffect(() => {
    const followLink = () => {
      const id = location.hash.replace(/^#card\//, '')
      const card = cards.find(c => c.id === id)
      if (card) setPanel({ page: 'card', card })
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
    if (location.hash.startsWith('#card/')) history.replaceState(null, '', location.pathname + location.search)
    setPanel(next)
  }

  function browse(destination: 'home' | 'cards') {
    open(null)
    setView(destination)
    setFilter('全部')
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
      feedback.toast('请输入论文标题、DOI、arXiv 或 PIR 编号')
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
  const library = [...drafts, ...cards]
  const visible = library.filter(item =>
    filter === '全部' || (filter === '本机草稿' ? item.kind === filter : item.verdict === filter))
  const filters: Filter[] = ['全部', ...verdicts]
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
          <button onClick={() => open({ page: 'guide' })}><Scale />复核标准</button>
          <button onClick={() => open({ page: 'tools' })}><Bot />Agent 工具</button>
        </nav>
        <div className="head-actions">
          <button className="icon-button switch-theme" aria-label={theme === 'light' ? '切换深色' : '切换浅色'}
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon /> : <Sun />}</button>
          <button className="button upload" onClick={() => open({ page: 'import' })}><FileUp size={17} />导入复核卡</button>
          <button className="icon-button menu" aria-label="导航菜单" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
    <main className="wrap">
      <section className="hero" aria-label="论文检索">
        <img className="fleet" fetchPriority="high" src="./art/fleet.webp" width="1536" height="1024" alt="海军企鹅站在舰首，朝岸上的陆军企鹅发射一架纸飞机" />
        <div className="hero-content">
          <h1>海军<span>大反攻</span><i aria-hidden="true"><b /></i></h1>
          <p>做科研要严谨，质疑科研也一样。</p>
          <form onSubmit={e => { e.preventDefault(); submitSearch() }} className="search">
            <Search size={22} />
            <input aria-label="查找论文" ref={inputRef} value={text} autoComplete="off" maxLength={350}
              onChange={e => setText(e.target.value)} placeholder="输入论文标题、DOI、arXiv 或 PIR 编号" />
            {text && <button type="button" aria-label="清空检索" className="clear" onClick={() => {
              setQuery(''); setText(''); inputRef.current?.focus()
            }}><X size={16} /></button>}
            <button className="button primary" type="submit">搜索论文 <ArrowRight size={18} /></button>
          </form>
          <div className="quick">
            <button onClick={() => open({ page: 'tools' })}><Copy />复制 Prompt</button>
            <button onClick={downloadSkill}><Download />下载 Skill</button>
            <button onClick={() => open({ page: 'guide' })}><BookOpen />如何复核</button>
          </div>
        </div>
      </section>
      <section className="library" ref={outputRef} aria-label={query ? '论文搜索结果' : '复核卡库'}>
        {query ? <SearchResults key={query} query={query} open={open} reset={() => browse('home')} /> : <>
          <div className="section-head">
            <h2><Layers />复核卡库</h2>
            <div className="filters" aria-label="筛选复核结论">
              {filters.map(f => <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
                {f === '本机草稿' && <Check size={13} />}{f}
              </button>)}
            </div>
          </div>
          <div className="grid">
            {visible.map(c => <ReviewTile key={c.id} card={c} onSelect={() => open({ page: 'card', card: c })} />)}
          </div>
          {!visible.length && <div className="blank">
            {crew('证据不足')}<h3>暂无“{filter}”的复核卡</h3>
            <p>涉及不端的正式决定，需核实认定机构、范围和原文后才能登记。</p>
            <button className="button" onClick={() => setFilter('全部')}>查看全部</button>
          </div>}
        </>}
      </section>
    </main>
    <footer>
      <div className="wrap footer-inner">
        <div><strong>Paper Fleet</strong> <span>每张卡只讨论一个可核查的问题。</span></div>
        <div className="foot-actions">
          <button onClick={() => open({ page: 'sources' })}>数据来源与许可</button>
          <button onClick={() => saveFile('paper-fleet.json', JSON.stringify(cards, null, 2), 'application/json')}>
            公开卡库 JSON <Download size={14} />
          </button>
          {repoUrl && <a href={repoUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={14} /></a>}
        </div>
      </div>
    </footer>
    {panel && <Modal key={panel.page} title={titles[panel.page]} close={() => open(null)}>
      {panel.page === 'guide' && <Guidelines tools={() => open({ page: 'tools' })} />}
      {panel.page === 'sources' && <Sources />}
      {panel.page === 'import' && <ImportPanel save={saveDraft} />}
      {panel.page === 'tools' && <AgentPanel feedback={feedback} begin={() => { browse('home'); inputRef.current?.focus() }} importCard={() => open({ page: 'import' })} />}
      {panel.page === 'card' && <CardPanel card={panel.card} feedback={feedback} remove={remove} review={p => open({ page: 'paper', paper: p })} />}
      {panel.page === 'paper' && <PaperPanel initial={panel.paper} feedback={feedback} importCard={() => open({ page: 'import' })} />}
    </Modal>}
    {!panel && feedback.feedback}
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
