import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { readdir,readFile } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'
import { contributors, renderWall } from './contributors.mjs'

// Contributor credit covers all merged PRs, independently of review eligibility.
{
  const user=(id,login,type='User')=>({id,login,type})
  const owner=user(1,'Captain')
  const merged=user=>({merged_at:'2026-01-01',user})
  const first=Array.from({length:100},()=>merged(user(2,'Crew')))
  const second=[merged(owner),merged(user(3,'Build','Bot')),{user:user(4,'Closed')},merged(user(5,'Author'))]
  const users=contributors('a/b', path=>path==='repos/a/b'?{owner}:path.endsWith('page=1')?first:second)
  assert.deepEqual(users.map(u=>u.id),[5,1,2])
  const readme=await readFile('README.md','utf8')
  const rendered=renderWall(readme,users)
  assert.equal(renderWall(rendered,users),rendered)
  assert.equal(rendered.split('title="@Crew"').length,2)
  assert.throws(()=>renderWall('no markers',users))
  assert.throws(()=>renderWall(readme,[]))
}

// Load the same validators and Markdown as the browser, including cards from PRs.
const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { cards, parseDraft, verifyReview, buildPrompt, submissionPrompt, invitePrompt, peerPrompt, topics, headline, cardText } = await server.ssrLoadModule('/src/reviews.ts')
  const { matchPapers, materialFor, searchOnline, paperPrompt, bibTeX, sameCitation } = await server.ssrLoadModule('/src/papers.ts')
  const { validateIntake, intakePrompt, replyPrompt, packScreenshots, platforms } = await server.ssrLoadModule('/src/intake.ts')
  const { featured,verdicts } = await server.ssrLoadModule('/src/reviews.ts')
  const { participation,validateTarget,supportGroup,highlights } = await server.ssrLoadModule('/src/participation.ts')
  const { readRounds, linkedId, forIssue, splitOpinions, panelStatus,rounds } = await server.ssrLoadModule('/src/cases.ts')
  const { questionLists } = await server.ssrLoadModule('/src/questions.tsx')
  const lists=questionLists()
  assert.equal(lists['全部'].length,topics.length)
  assert.equal(lists['还没有复核卡'].length+lists['已有复核卡'].length,topics.length)
  assert.equal(questionLists('姚顺雨','数据划分')['已有复核卡'][0].record.id,'PF-2026-000001')
  assert.equal(questionLists('PIR-2026-000137')['有回应或更正'][0].response.kind,'更正')
  assert.equal(questionLists('PIR-2026-000207')['全部'][0].cards.some(c=>c.id==='locomo-version'),false)
  assert.ok(rounds.find(r=>r.record.id==='PF-2026-000001').events.some(e=>e.kind==='作者说明' && e.date==='2022-07-23'))
  assert.ok(rounds.find(r=>r.record.id==='PF-2026-000002').events.some(e=>e.kind==='撤回'))
  const { statements, checkStatements, tally, publicIdentity, resolveStatements, accountRows } = await server.ssrLoadModule('/src/statements.ts')
  assert.ok(verdicts.every(v=>cards.filter(c=>c.verdict===v).length>=11))
  assert.ok(new Set(cards.filter(c=>c.kind==='机构公告').map(c=>c.paperUrl)).size>=12)
  for (const c of featured) assert.ok(forIssue(linkedId(c)).includes(c))
  assert.equal(matchPapers('Dong Guanting')[0].issue.id,'PF-2026-000002')
  assert.equal(matchPapers('Stream 3D-VLM')[0].issue.id,'PF-2026-000003')
  const rdtf=matchPapers('rdtf')[0]
  assert.equal(rdtf.authors.length,8)
  assert.ok(bibTeX(rdtf).includes('eprint = {2503.17735}'))
  assert.ok(paperPrompt(rdtf).includes(bibTeX(rdtf)))
  assert.ok(!sameCitation({...rdtf,url:rdtf.url+'v1'},{...rdtf,url:rdtf.url+'v2'}))
  assert.ok(['小红书','抖音','脉脉'].every(p=>platforms.includes(p)))
  const intake={kind:'登记说法',claimType:'事实断言',paper:headline.paper,paperUrl:headline.paperUrl,cardId:headline.id,
    claim:'核对',note:'补充材料',evidence:headline.paperUrl,platform:'脉脉',account:'测试',date:'2025-01-04',url:'https://example.org/source'}
  assert.equal(publicIdentity(intake),'')
  assert.ok(validateIntake(intake))
  for (const invalid of [{status:'已核实失实'},{url:'file:///tmp'},{date:'2026-02-30'},{cardId:'wrong'}]) {
    assert.throws(()=>validateIntake({...intake,...invalid}))
  }
  const instruction=intakePrompt(intake.kind,{platform:intake.platform})
  const packet=unzipSync(await packScreenshots([new File(['abc'],'private.png',{type:'image/png'})],instruction))
  assert.deepEqual(Object.keys(packet),['TASK.md','screenshot-1.png'])
  assert.equal(strFromU8(packet['TASK.md']),instruction)
  await assert.rejects(()=>packScreenshots([new File(['x'],'bad.txt',{type:'text/plain'})],instruction))
  for (const name of await readdir('data/requests').catch(e=>{if(e.code==='ENOENT')return [];throw e})) {
    if (name==='README.md') continue
    assert.ok(name.length<=117)
    assert.match(name,/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.json$/)
    validateIntake(JSON.parse(await readFile('data/requests/'+name,'utf8')))
  }
  assert.equal(cards.length, new Set(cards.map(c => c.id)).size, 'Duplicate card ID')
  for (const card of cards) {
    validateTarget(card,cards)
    if (card.finding) continue
    assert.deepEqual(parseDraft(JSON.stringify(card)), verifyReview(card))
  }
  const sample = cards.find(c => c.kind === '示例')
  const peers=[1,2,3,4,5].map(i=>({...sample,id:'peer-'+i,kind:'已复核',reviewOf:sample.id,
    verdict:i===2?'证据不足':'原文支持',independentlyChecked:i!==5,noConflict:i!==4}))
  const fromPR=peers.map((c,i)=>({cardId:c.id,githubId:[7,7,9,11,12][i],pr:i+1,mergedAt:'2026-12-12'}))
  const opinions=participation(sample,fromPR,[sample,...peers])
  assert.equal(opinions.count,3)
  assert.equal(opinions.personal,2)
  assert.equal(opinions.distribution[0].percentage,66.7)
  assert.equal(opinions.groups,1)
  assert.equal(opinions.entries.find(v=>v.githubId===7).vote,'证据不足')
  assert.equal(participation(sample,[...fromPR,{cardId:sample.id,githubId:7,pr:10,mergedAt:'2026-12-11'}],[sample,...peers]).count,2)
  const invitation={...sample,kind:'已复核',verdict:'待复核'}
  assert.equal(verifyReview(invitation).verdict,'待复核')
  assert.throws(()=>verifyReview({...peers[0],verdict:'待复核'}))
  assert.throws(()=>validateTarget({...peers[0],challenge:'unrelated'},[sample]))
  const responses=[peers[0],{...peers[2],noConflict:undefined,sources:[{label:'Extra',url:'https://example.org/other'}]}]
  assert.equal(supportGroup(invitation,participation(invitation,fromPR,[invitation,...responses])),'社区复核支持')
  assert.equal(supportGroup(invitation,opinions),undefined)
  assert.equal(supportGroup(invitation,participation(invitation,fromPR,[invitation,peers[0],peers[2]])),undefined)
  const now=Date.parse('2026-12-30T12:00:00Z'),day=86400000
  const roots=Array.from({length:12},(_,i)=>({...sample,id:'open-'+i}))
  const library=[...roots,...featured], authors=[]
  const register=(i,githubId,ago)=>{
    const entry={...peers[0],reviewOf:roots[i].id,id:'reply-'+authors.length}
    library.push(entry)
    authors.push({cardId:entry.id,githubId,pr:authors.length+1,mergedAt:new Date(now-ago).toISOString()})
  }
  register(0,1,7*day)
  register(0,2,-day)
  assert.deepEqual(highlights(now,authors,library).map(x=>x.card),featured)
  register(0,1,7*day-1)
  register(0,1,day)
  register(0,2,10*day)
  const [first,...fill]=highlights(now,authors,library)
  assert.equal(first.recent,1)
  assert.equal(first.count,2)
  assert.equal(fill.length,2)
  for(let i=1;i<12;i++) register(i,77,12000-i)
  register(5,88,3*day)
  const ranked=highlights(now,authors,library)
  assert.equal(ranked.length,10)
  assert.equal(ranked[0].card.id,'open-5')
  assert.equal(ranked[1].card.id,'open-11')
  assert.equal(new Set(ranked.map(x=>x.card.id)).size,10)
  assert.deepEqual(highlights(now+9*day,authors,library).map(x=>x.card),featured)
  assert.throws(()=>validateTarget({...peers[0],version:'unrelated'},[sample]))
  assert.throws(() => parseDraft(JSON.stringify({ ...sample, verdict: '已认定不端' })))
  assert.throws(() => parseDraft(JSON.stringify({ ...sample, paperUrl: 'javascript:void(0)' })))
  assert.ok(submissionPrompt(sample).includes('明确同意'))
  assert.ok(buildPrompt().includes('不得自动'))
  assert.throws(() => verifyReview({...sample, strength: '长'.repeat(161)}))
  assert.ok(cardText(cards.find(c=>c.id==='resnet-top5')).includes('值得肯定的做法'))
  assert.equal(new Set(topics.map(t=>t.id)).size,topics.length)
  for (const row of topics) {
    const matches = matchPapers(row.id)
    assert.equal(matches.length, 1, 'Ambiguous PIR ' + row.id)
    assert.equal(matches[0].issue.id, row.id)
    const prompt = buildPrompt(materialFor(matches[0], '', ''))
    assert.ok(prompt.includes(row.claim) && prompt.includes(row.url))
  }
  assert.equal(linkedId(headline),'PF-2026-000001')
  assert.ok(replyPrompt().includes('论文题目') && !replyPrompt().includes('登记说法'))
  assert.ok(replyPrompt({query:' RDTF '}).includes('RDTF'))
  const response=replyPrompt({card:headline,topic:topics.find(r=>r.id===linkedId(headline))})
  const star=matchPapers('PIR-2026-000137')[0]
  assert.ok(paperPrompt(star).includes('"reviewOf":"starvla-revision"'))
  for(const text of [paperPrompt(star),peerPrompt(headline),invitePrompt('RDTF'),buildPrompt(),submissionPrompt(sample),response,instruction,
    ...['复核说法','更正说法','申请澄清','补充证据'].map(k=>intakePrompt(k))]) {
    assert.equal(text.split('要我帮你提交 PR 吗？').length,2)
    assert.ok(text.lastIndexOf('要我帮你提交 PR 吗？')>text.indexOf('## 本次材料'))
    assert.ok(text.trim().endsWith('「帮我提交 PR」「先修改」或「暂不提交」。'))
  }
  assert.ok([headline.paper,headline.paperUrl,headline.id,linkedId(headline),'等我明确同意后','SKILL.md'].every(s=>response.includes(s)))
  assert.equal(matchPapers('姚顺雨')[0].issue.id, linkedId(headline))
  const webshop = matchPapers('PF-2026-000001')[0]
  assert.ok(paperPrompt(webshop).includes('"reviewOf":"webshop"'))
  const context = materialFor(webshop,'','')
  assert.ok(context.includes('webshop-split-audit') && context.includes('作者说明'))
  assert.ok(!materialFor(webshop,'','',false).includes('webshop-split-audit'))
  assert.ok(!materialFor(matchPapers('PIR-2026-000175')[0],'','').includes('webshop-split-audit'))
  assert.ok(forIssue('PIR-2026-000175').some(c=>c.id==='locomo-version'))
  assert.ok(!forIssue('PIR-2026-000207').some(c=>c.id==='locomo-version'))
  assert.ok(!matchPapers('2604.05014v1').some(p=>p.issue?.id==='PIR-2026-000137'))
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () => { throw Error('test offline') }
    const offline = async q => (await searchOnline(q,new AbortController().signal)).results[0]?.url
    assert.equal(await offline('10.1038/nature14539'),'https://doi.org/10.1038/nature14539')
    assert.equal(await offline('2604.05014v1'),'https://arxiv.org/abs/2604.05014v1')
  } finally { globalThis.fetch = originalFetch }

  // Synthetic fixtures never enter the site or its public data.
  const topic = topics.find(t=>t.id==='PIR-2026-000137')
  const ref = forIssue(topic.id)[0]
  const experts = [1,2,3].map(n=>({githubId:n, institution:n===3?'B':'A', fields:['Test'], record:'https://example.org/'+n}))
  const tests = [1,2,3,4].map(n=>({...ref,id:'test-'+n,kind:'已复核',verdict:n===4?'证据不足':'原文支持'}))
  const entries = tests.map((c,i)=>({cardId:c.id,githubId:i+1,pr:i+1,evidenceGroup:'A',invited:i<3,noConflict:true}))
  const round = {id:topic.id, field:'Test', sourceUpdated:topic.updated, version:ref.version, entries, events:[],
    decision:{date:ref.date,verdict:'原文支持',text:'test',url:'https://example.org/review'}}
  const run = (patch={}, library=tests) => readRounds({experts,rounds:[{...round,...patch}]},library,topics)[0]
  assert.equal(run().status,'已澄清')
  const reopened = readRounds({experts,rounds:[round]},tests,topics,[{card:ref,reviewRequired:true}])[0]
  assert.equal(reopened.status,'重新复核中')
  assert.equal(reopened.decision,undefined)
  assert.equal(reopened.publicEntries.length,1)
  assert.equal(run().publicEntries.length,1)
  assert.equal(run().invited.length,3)
  assert.equal(run({decision:undefined}).status,'复核中')
  assert.equal(run({sourceUpdated:'2000-01-01'}).decision,undefined)
  assert.equal(run({events:[{kind:'重新复核',text:'test',date:ref.date,url:'https://example.org/update'}]}).status,'重新复核中')
  assert.equal(run({entries:entries.slice(0,2)}).decision,undefined)
  assert.equal(run({},[{...tests[0],verdict:'证据不足'},...tests.slice(1)]).decision,undefined)
  assert.equal(panelStatus(['合理解释','合理解释','合理解释'],1),'会审中')
  assert.equal(splitOpinions(['原文支持','原文支持','证据不足'])[0].percentage,66.7)
  assert.throws(()=>run({entries:[...entries,entries[0]]}))
  assert.throws(()=>run({field:'Different'}))
  assert.throws(()=>run({version:'Different'}))
  assert.throws(()=>run({entries:[{...entries[0],noConflict:false}]}))
  assert.throws(()=>run({},[{...tests[0],kind:'示例'},...tests.slice(1)]))
  assert.throws(()=>run({},[{...tests[0],verdict:'已认定不端'},...tests.slice(1)]))

  const example = JSON.parse(await readFile('data/statements.json','utf8')).find(s=>s.id==='webshop-search-68')
  const input={...intake,platform:'脉脉',id:'request-open',profileUrl:'https://example.org/user/77?utm_source=ref'}
  const checks=[1,2,3].map(n=>({...input,kind:'复核说法',id:'check-'+n,statementId:input.id,result:'直接反证',
    independentlyChecked:true,noConflict:true,evidence:'https://example.org/source-'+n}))
  const ids=[input,...checks].map((c,i)=>({cardId:c.id,githubId:i+1,pr:41+i,mergedAt:'2026-12-02T12:00:00Z'}))
  const compute=(rows,accounts=ids)=>resolveStatements([],rows,accounts,cards)
  const recorded=(rows,accounts)=>tally(compute(rows,accounts)).falseClaims
  const reviewed=[input,...checks.slice(0,2)]
  assert.equal(publicIdentity(input),'https://example.org/user/77')
  assert.equal(recorded([input]),0)
  assert.equal(recorded(reviewed.slice(0,2)),0)
  assert.equal(recorded(reviewed),1)
  assert.equal(recorded(reviewed,[]),0)
  assert.equal(recorded(reviewed,ids.map(r=>({...r,githubId:2}))),0)
  assert.equal(recorded(reviewed,[ids[0],{...ids[1],githubId:3},ids[2]]),0)
  assert.equal(recorded(reviewed,[ids[0],{...ids[1],githubId:1},ids[2]]),0)
  assert.equal(recorded([{...input,profileUrl:undefined},...checks]),0)
  assert.equal(recorded([{...input,account:'匿名'},...checks]),0)
  assert.equal(recorded([{...input,claimType:'提问'},...checks]),0)
  const [one]=compute(reviewed)
  const counts=accountRows([example,one,{...one,topic:'second'},{...one,profileUrl:'https://example.org/user/78'},
    {...one,account:'匿名'},{...one,platform:'小红书'},{...one,status:'已更正'}])
  assert.deepEqual(counts.map(r=>r.falseClaims),[2,1,1,0])
  assert.equal(counts[0].corrected,1)
  for (const patch of [{noConflict:false},{independentlyChecked:false},{evidence:input.url+'?utm_campaign=1'}]) {
    assert.equal(recorded([input,checks[0],{...checks[1],...patch}]),0)
  }
  assert.equal(recorded([...reviewed,{...checks[2],result:'原帖有据'}]),0)
  const fixed=compute([...reviewed,{...checks[2],kind:'更正说法',correction:'公开更正'}])
  assert.equal(tally(fixed).corrected,1)
  assert.equal(tally(fixed).falseClaims,0)
  assert.throws(()=>compute([input,{...input,id:'repeat',url:input.url+'?utm_medium=x'}]))
  const check={kind:'复核说法',platform:example.platform,account:example.account,date:example.date,
    claim:example.claim,url:example.url,statementId:example.id,cardId:example.cardId,paper:headline.paper,
    paperUrl:headline.paperUrl,note:'测试',evidence:example.evidence,result:'原帖有据',independentlyChecked:true,noConflict:true}
  assert.ok(validateIntake(check))
  for (const bad of [{claim:'篡改'},{result:'失实'},{noConflict:'true'},{statementId:'wrong'}]) assert.throws(()=>validateIntake({...check,...bad}))
  assert.equal(tally([example]).falseClaims,0)
  const disputed = {...example,status:'已核实失实'}
  assert.throws(()=>checkStatements([disputed],cards))
  assert.throws(()=>checkStatements([example,{...example,id:'new',url:'https://example.org/repost'}],cards))
  const review = {reviewers:[1,2],noConflict:true,date:example.date,decision:'https://example.org/ruling'}
  assert.throws(()=>checkStatements([{...disputed,review:{...review,reviewers:[1,1]}}],cards))
  assert.equal(tally(checkStatements([{...disputed,review}],cards)).falseClaims,1)
  for (const status of ['已更正','复议中','待核实','证据不足']) {
    assert.equal(tally(checkStatements([{...disputed,review,status}],cards)).falseClaims,0)
  }
  console.log(`Checked ${cards.length} cards, ${topics.length} topics, invitations, corrections and statement counts.`)
} finally {
  await server.close()
}
