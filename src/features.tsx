import { useEffect, useState } from 'react'
import { ArrowRight, ImagePlus, Scale, ChevronDown, ChevronLeft, ChevronRight, Download, Pause, Pin, Play, Search } from 'lucide-react'
import { headline, index, saveFile, topics, repoUrl, type Card } from './reviews'
import { forIssue, roundFor, type RecordEntry } from './cases'
import { accountRows, counted, publicIdentity, statements, tally, type Statement } from './statements'
import { Out, useFeedback } from './ui'
import { windowDays, type highlights } from './participation'
import { intakePrompt, platforms } from './intake'
import checkWebshop from '../scripts/check-webshop.mjs?raw'
import checkAudit from '../scripts/check-webshop-audit.py?raw'

export function Discussion({ posts, expanded = false }: { posts: typeof statements; expanded?: boolean }) {
  if (!posts.length) return null
  return <section className="discussion">
    <h4>外部讨论与复核依据</h4>
    <p className="hint">{new Set(posts.map(s=>s.platform)).size} 个平台 · {posts.length} 条公开说法 · {new Set(posts.map(s=>s.group)).size} 组来源。相同证据只计一组，讨论热度不参与会审。</p>
    {posts.map(post=><details key={post.id} open={expanded || post.reviewRequired} className="discussion-item">
      <summary>{post.role} · {post.platform}　{post.reviewRequired ? '待人工复核' : post.status} <ChevronDown/></summary>
      <p>{post.claim}</p>
      <p><strong>对判断的影响　</strong>{post.explanation}</p>
      <div className="actions">
        <Out href={post.url}>{post.date} · 原帖</Out>
        {post.evidence !== post.url && <Out href={post.evidence}>核对依据</Out>}
        {post.response && <Out href={post.response}>后续讨论</Out>}
      </div>
      {post.id==='webshop-ablation' && <>
        <p className="hint">复算材料来自第三方公开的 4,779 条预测，涵盖 3 种训练划分，每种 3 个随机种子。每次含 53 条验证指令和 478 条测试指令。</p>
        <button className="text-button" onClick={()=>saveFile('check-webshop-audit.py',checkAudit,'text/x-python')}><Download/>下载外部实验复算脚本</button>
      </>}
    </details>)}
  </section>
}

export function Headline({items,show,suspended}: {items:ReturnType<typeof highlights>; show:(c:Card)=>void; suspended:boolean}) {
  const [at,go]=useState(0)
  const [paused,pause]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [hover,inside]=useState(false)
  const {card,recent,count}=items[at]
  const offset=Math.max(0,Math.min(items.length-3,Math.floor(at/3)*3))
  useEffect(()=>{
    if (suspended || paused || hover) return
    const timer=setInterval(()=>{if (!document.hidden) go(n=>(n+1)%items.length)},8000)
    return ()=>clearInterval(timer)
  },[suspended,paused,hover,at,items.length])
  const choose=(n:number)=>{go((n+items.length)%items.length);pause(true)}
  return <section className="headline" aria-label="置顶复核" aria-roledescription="轮播"
    onMouseEnter={()=>inside(true)} onMouseLeave={()=>inside(false)}
    onFocus={e=>{if(e.target.matches(':focus-visible')) pause(true)}}>
    <div className="headline-top">
      <span className="pin-label" title="近 7 天复核账号多的优先，同票看最近合并时间。最多置顶 10 张，不足 3 张用精选卡补足。"><Pin size={15}/>{recent?'热门复核':'精选复核'}</span>
      <div className="head-stories">
        {items.slice(offset,offset+3).map(({card:item},i)=><button title={item.paper} key={item.id} onClick={()=>choose(offset+i)} aria-pressed={at===offset+i}>{item.paper.split(':')[0]}</button>)}
      </div>
      <div className="pin-controls">
        <span className="pin-index">{at+1} / {items.length}</span>
        <button aria-label="上一条置顶" onClick={()=>choose(at-1)}><ChevronLeft/></button>
        <button aria-label={paused?'播放轮播':'暂停轮播'} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
        <button aria-label="下一条置顶" onClick={()=>choose(at+1)}><ChevronRight/></button>
      </div>
    </div>
    <button className="headline-story" onClick={()=>show(card)} aria-live={paused?'polite':'off'}>
      <span className="lead" key={card.id}>
        <strong>{card.headline}</strong>
        <span className="pin-paper">{card.paper}</span>
        <small>{card.summary}</small>
      </span>
      <span className="pin-link">近 {windowDays} 天 {recent} 人 · 累计复核 {count} 人 <ArrowRight size={16}/></span>
    </button>
  </section>
}

export function WebshopDetails() {
  return <section className="webshop">
    <h4>三种划分的复算结果</h4>
    <table>
      <thead><tr><th>处理方式</th><th>训练</th><th>验证</th><th>测试</th><th>验证重叠</th></tr></thead>
      <tbody>
        <tr><th>公开脚本</th><td>1,479</td><td>68</td><td>704</td><td>68 / 68</td></tr>
        <tr><th>仅改起点</th><td>1,411</td><td>68</td><td>704</td><td>0 / 68</td></tr>
        <tr><th>再用原始键</th><td>1,421</td><td>68</td><td>708</td><td>0 / 68</td></tr>
      </tbody>
    </table>
    <p className="hint">按指令与搜索词的配对次数统计。100% 的分母是 68 对验证样本。三种划分中，训练与测试的来源记录交集均为 0。</p>
    <p>论文报告 1,421 对训练样本。修正训练起点并按原始键查找后，公开数据可得到相同数量。要核实当年的真实划分，还需训练清单和日志。</p>
    <details><summary>查看时间线和复算方法 <ChevronDown /></summary>
      {headline.sources.slice(4).map(s => <div key={s.url} className="timeline"><Out href={s.url}>{s.label}</Out></div>)}
      <p>2022 年 7 月的说明早于 8 月的追问。2026 年 12 月的修复方案来自社区贡献者。以上时间按 UTC 记录。</p>
      <p className="hint">下载后运行 <code>node check-webshop.mjs</code>。脚本只读取固定提交的两份 JSON，独立统计每一对样本的归属，无需下载模型。</p>
      <button className="text-button" onClick={() => saveFile('check-webshop.mjs',checkWebshop,'text/javascript')}><Download/>下载复算脚本</button>
    </details>
  </section>
}

const categories = [...new Set(topics.map(r => r.category))].sort((a,b)=>a.localeCompare(b,'zh-CN'))
export function Directory({ show }: {show: (r:RecordEntry)=>void}) {
  const [category, filter] = useState('')
  const [search, setSearch] = useState('')
  const [limit, more] = useState(8)
  const visible = topics.filter(r => (!category || r.category === category) &&
    [r.title,r.id,r.claim,r.doi,r.journal,r.keywords].some(t => t?.toLowerCase().includes(search.trim().toLowerCase())))
    .sort((a,b)=>Number(roundFor(b.id)?.status === '已澄清') - Number(roundFor(a.id)?.status === '已澄清'))
  return <div className="reading">
    <h3>从一条具体质疑开始</h3>
    <p className="hint">本站整理 {topics.length-index.records.length} 条，另有来自 <Out href={index.source}>Paper Broadside</Out> 的 {index.records.length} 条线索，共涉及 {new Set(topics.map(r=>r.title)).size} 个题名。点开条目可查复核进展、补证或追踪澄清。</p>
    <div className="query-line">
      <input aria-label="检索线索" placeholder="标题、关键词、DOI 或编号" value={search} onChange={e=>{setSearch(e.target.value);more(8)}}/>
      <select aria-label="筛选类别" value={category} onChange={e=>{filter(e.target.value);more(8)}}>
        <option value="">全部类别</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}
      </select>
    </div>
    <p className="hint" role="status">匹配 {visible.length} 条 · 数据截至 {index.date}</p>
    {visible.slice(0,limit).map(r=><button className="case-ref" key={r.id} onClick={()=>show(r)}>
      <small>{r.id}　{r.category} · {roundFor(r.id)?.status || '待独立复核'}{forIssue(r.id).length ? ' · 有对照卡' : ''}</small>
      {r.title} <ArrowRight size={15}/>
    </button>)}
    {visible.length > limit && <button className="button more" onClick={()=>more(n=>n+12)}>再看 12 条 <ChevronDown size={16}/></button>}
    <p className="hint">{index.attribution} <Out href={index.license}>许可说明</Out></p>
  </div>
}

function original(s:Statement & {card:Card}) {
  return {statementId:s.id,url:s.url,claim:s.claim,platform:s.platform,account:s.account,profileUrl:s.profileUrl,
    date:s.date,cardId:s.cardId,paper:s.card.paper,paperUrl:s.card.paperUrl,version:s.card.version,evidenceToCheck:s.evidence}
}

export function Statements({show,register}:{show:(c:Card)=>void; register:()=>void}) {
  const feedback=useFeedback()
  const [platform,setPlatform]=useState('')
  const [account,setAccount]=useState('')
  const [all,setAll]=useState(false)
  const [selected,select]=useState('')
  const [limit,more]=useState(10)
  const [pageSize,expand]=useState(6)
  const query=account.trim().replace(/^@/,'').toLowerCase()
  const filtered=statements.filter(s=>(!platform || platform===s.platform) &&
    (!query || s.account.toLowerCase().includes(query) || s.profileUrl===account.trim()))
  const accounts=accountRows(filtered)
  const counts=tally(filtered)
  const ranked=accounts.filter(a=>a.falseClaims>0)
  const directory=all || query ? accounts : ranked
  const active=accounts.find(a=>a.key===selected)
  const shown=[...(active?.posts||filtered)].sort((a,b)=>
    (active?Number(counted(b))-Number(counted(a)):0) || b.date.localeCompare(a.date))
  function reset() { select('');more(10);expand(6) }
  function inspect(key:string) {
    select(key)
    expand(6)
    requestAnimationFrame(()=>document.getElementById('public-posts')?.scrollIntoView({block:'start'}))
  }
  return <section className="reading accounts">
    <div className="account-hero">
      <div>
        <h1>公开说法核查</h1>
        <p>哪条说法出了错，原帖怎么写，后来改了吗？</p>
        <button className="button primary" onClick={register}><ImagePlus size={17}/>截图登记</button>
      </div>
      <img src="./art/shore.svg" alt="" width="840" height="240"/>
    </div>
    <section className="account-board">
      <div className="account-filters">
        <h2><Scale size={22}/>账号核查记录</h2>
        <div className="query-line">
          <select aria-label="选择平台" value={platform} onChange={e=>{reset();setPlatform(e.target.value)}}><option value="">全部平台</option>
            {platforms.map(p=><option key={p}>{p}</option>)}</select>
          <input type="search" aria-label="查找具体用户" value={account} onChange={e=>{reset();setAccount(e.target.value)}} placeholder={platform==='脉脉'?'脉脉用户名或公开主页链接':'查用户名、@账号或主页链接'}/>
        </div>
      </div>
      <div className="board-status">
        <div className="switch-row">
          <button aria-pressed={!all&&!query} onClick={()=>{reset();setAccount('');setAll(false)}}>有错误记录 {ranked.length}</button>
          <button aria-pressed={all||!!query} onClick={()=>{reset();setAll(true)}}>{query?'匹配账号':'全部账号'} {accounts.length}</button>
        </div>
        <span role="status">收录 {counts.total} 条 · 已核实错误 {counts.falseClaims} 次 · 已更正 {counts.corrected} 条</span>
      </div>
      {directory.length>0 ? <>
        <div className="account-row account-heading">
          <span>平台与账号</span><span>错误次数 ↓</span><span>已更正</span><span>收录</span><span>最近发帖</span><span/>
        </div>
        {directory.slice(0,limit).map(row=><button key={row.key} className="account-row account-hit" aria-pressed={row===active}
          onClick={()=>inspect(row.key)}>
          <span><strong>@{row.account}</strong><small>{row.platform}</small></span>
          <span className={row.falseClaims?'has-errors':''}>{row.falseClaims}</span>
          <span>{row.corrected}</span><span>{row.total}</span>
          <span>{row.date}</span><ArrowRight size={16}/>
        </button>)}
        {directory.length>limit && <button className="text-button" onClick={()=>more(limit+10)}>更多账号 <ChevronDown/></button>}
      </> : <div className="empty-board">
        <strong>{all||query?'暂无匹配的公开账号':'当前没有已核实的错误记录'}</strong>
        {!all&&!query && accounts.length>0 && <button className="text-button" onClick={()=>setAll(true)}>查看全部 {accounts.length} 个账号 <ArrowRight/></button>}
      </div>}
      <details className="account-rules">
        <summary>错误次数怎么算？ <ChevronDown/></summary>
        <p>按已核实错误次数从高到低排列，统计范围为本站收录的公开原帖。每个账号在同一平台的同一事项只记一次。带直接反证的复核须有至少两人亲自核对、声明无利益冲突并通过 PR 审阅。复议时暂停计数，公开更正后单列。</p>
        <p>提问、观点、转述和证据不足的争议均保留在核查记录里。匿名发帖和身份不明确的账号只核对内容。脉脉等平台按公开主页区分同名用户。</p>
      </details>
    </section>
    <div className="account-filters" id="public-posts">
      <h2>{active?active.platform+' · @'+active.account:'最近核查'} <span>{shown.length} 条</span></h2>
      {active && <div className="actions"><Out href={active.profileUrl}>公开主页</Out>
        <button className="text-button" onClick={reset}>返回全部记录 <ArrowRight/></button>
      </div>}
    </div>
    {active && <p>已核实错误 {active.falseClaims} 次 · 已更正 {active.corrected} 条 · 共收录 {active.total} 条</p>}
    {!shown.length && <p className="hint">暂未收录相关原帖。可把截图交给 Agent 登记。</p>}
    {feedback.feedback}
    <div className="post-grid">
    {shown.slice(0,pageSize).map(s => <section key={s.id} className="statement">
      <div className="detail-status"><strong className={'progress-label'+(counted(s)?' has-errors':'')}>{s.status}</strong>{s.claimType||s.role} · {s.platform} ·
        {publicIdentity(s)?<button className="inline-link" onClick={()=>inspect(accounts.find(a=>a.posts.includes(s))!.key)}>@{s.account}</button>:s.account} · {s.date}</div>
      <h4>原帖要点</h4><p>{s.claim}</p>
      <h4>核查记录{s.reviewRequired && ' · 新材料待人工复核'}</h4><p>{s.explanation}</p>
      <div className="actions">
        <Out href={s.url}>原帖</Out><Out href={s.evidence}>核查依据</Out>
        {s.registration && <Out href={repoUrl+'/pull/'+s.registration}>登记 PR #{s.registration}</Out>}
        {s.response && <Out href={s.response}>后续进展</Out>}
        {s.review && <Out href={s.review.decision}>人工复核决定</Out>}
        <button className="text-button" onClick={()=>show(s.card)}><Search/>对应复核卡</button>
      </div>
      {s.checks?.map(r=><div key={r.pr} className="timeline">
        <Out href={repoUrl+'/pull/'+r.pr}>{r.result} · PR #{r.pr}</Out>　<Out href={r.evidence}>依据</Out><p>{r.note}</p>
      </div>)}
      <div className="actions">
        <button className="text-button" onClick={()=>feedback.copy(intakePrompt('复核说法',original(s)), '已复制原帖和复核指令')}>复制原帖复核指令 <ArrowRight size={16}/></button>
        <button className="text-button" onClick={()=>feedback.copy(intakePrompt('更正说法',original(s)), '已复制原帖和更正指令')}>复制反证或更正指令 <ArrowRight size={16}/></button>
      </div>
    </section>)}
    </div>
    {shown.length>pageSize && <button className="button more" onClick={()=>expand(n=>n+6)}>更多记录 <ChevronDown size={15}/></button>}
  </section>
}
