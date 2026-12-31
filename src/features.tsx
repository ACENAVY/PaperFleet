import { useEffect, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Download, Pause, Pin, Play, Search } from 'lucide-react'
import { headline, index, saveFile, topics, repoUrl, type Card } from './reviews'
import { forIssue, roundFor, type RecordEntry } from './cases'
import { publicIdentity, statements, tally, type Statement } from './statements'
import { Out, useFeedback } from './ui'
import { Handoff } from './handoff'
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

export function Statements({ show }: {show:(c:Card)=>void}) {
  const feedback=useFeedback()
  const [platform, setPlatform] = useState('')
  const [account, setAccount] = useState('')
  const filter = account.trim().replace(/^@/,'').toLowerCase()
  const found = statements.filter(s=>(!platform || s.platform === platform) && (!filter || s.account.toLowerCase().includes(filter) || s.profileUrl===account.trim()))
  const matches = found.filter(s=>s.platform===platform && (s.account.toLowerCase()===filter || s.profileUrl===account.trim()))
  const exact = matches.length && publicIdentity(matches[0]) && new Set(matches.map(publicIdentity)).size===1 ? matches : []
  const counts = tally(exact)
  const rows = exact.length ? exact : found
  const [errorsOnly,only]=useState(false)
  const errors=rows.filter(s=>tally([s]).falseClaims)
  const shown=errorsOnly ? errors : rows
  return <div className="reading">
    <h3>核对原帖究竟说了什么</h3>
    <p className="hint">按原帖的具体断言核查。每一笔错误记录都能追溯到原帖、反证和复核 PR。</p>
    <Handoff kind="登记说法" screenshots context={{平台提示:platform || '从截图识别',公开账号提示:account.trim()||'从原帖核实'}}/>
    <h4>按平台查账号</h4>
    <div className="query-line">
      <input aria-label="查找具体用户" value={account} onChange={e=>{only(false);setAccount(e.target.value)}} placeholder={platform==='脉脉'?'脉脉用户名或公开主页链接':'输入具体用户名、@账号或主页链接'}/>
      <select aria-label="选择平台" value={platform} onChange={e=>{only(false);setPlatform(e.target.value)}}><option value="">全部平台</option>
        {platforms.map(p=><option key={p}>{p}</option>)}</select>
    </div>
    {exact.length ? <div className="clue"><strong>{platform} · @{exact[0].account}</strong>　<Out href={exact[0].profileUrl}>公开主页</Out>
      <p>已核实错误 <strong>{counts.falseClaims} 次</strong>　已更正 {counts.corrected} 条　共收录 {counts.total} 条</p>
      <p className="hint">同一事项只计一次。复议期间暂停计数，公开更正后单列。</p></div> :
      <p className="hint">{found.length?'匹配 '+found.length+' 条。点击账号查看错误次数和更正记录。':'暂未收录匹配的公开说法。可在上方登记原帖。'}{platform==='脉脉' && ' 脉脉按公开主页区分同名用户，匿名帖只核对内容。'}</p>}
    <div className="switch-row">
      <button aria-pressed={!errorsOnly} onClick={()=>only(false)}>全部记录 {rows.length}</button>
      <button aria-pressed={errorsOnly} onClick={()=>only(true)}>已核实错误 {errors.length}</button>
    </div>
    {errorsOnly && !errors.length && <p className="hint" role="status">没有符合条件的错误记录。</p>}
    {feedback.feedback}
    {shown.map(s => <section key={s.id} className="statement">
      <div className="detail-status"><strong className="progress-label">{s.status}</strong>{s.role} · {s.platform} ·
        {publicIdentity(s)?<button className="inline-link" onClick={()=>{only(false);setPlatform(s.platform);setAccount(s.profileUrl||s.account);document.querySelector('.modal-body .query-line')?.scrollIntoView({block:'start'})}}>@{s.account}</button>:s.account} · {s.date}</div>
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
    <details><summary>什么情况下才会计为失实？ <ChevronDown/></summary>
      <p>原帖有可证伪的具体断言，直接证据明确推翻该断言，经过两位无利益冲突的人工复核者核对并公开依据，才计为已核实失实。仅提出问题、结论有分歧、证据不足、转发同一事项都不增加计数。收到实质反证后暂停计数，公开更正后单列。</p>
    </details>
  </div>
}
