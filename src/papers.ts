import { attribution, buildPrompt, cards, caseLink, topics, isLink } from './reviews'
import { discussionFor } from './cases'
import { statements } from './statements'

export interface Paper {
  title: string
  url: string
  origin: string
  doi?: string
  authors?: string[]
  year?: number
  journal?: string
  citation?: string
  issue?: { id: string; claim: string; updated: string; assessment: string }
  abstract?: string
  pdf?: string
  keywords?: string
  question?: string
}

const clean = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const canonical = (s: string) => s.toLowerCase().replace(/\/$/, '')
export const samePaper = (a: string, b: string) => canonical(a) === canonical(b)

export function pdfUrl(url: string) {
  if (/^https:\/\/arxiv\.org\/abs\//.test(url)) return url.replace('/abs/', '/pdf/')
  if (/^https:\/\/aclanthology\.org\/[\w.-]+\/?$/.test(url)) return url.replace(/\/$/, '') + '.pdf'
  if (/^https:\/\/proceedings\.mlr\.press\/v\d+\/[\w-]+\.html$/.test(url)) {
    return url.replace(/\/([\w-]+)\.html$/, '/$1/$1.pdf')
  }
  if (/\.pdf(?:#|\?|$)/i.test(url)) return url
}

const records: Paper[] = topics.map(entry => ({
  title: entry.title, url: entry.url, doi: entry.doi,
  year: Number(entry.published.slice(0,4)) || undefined,
  origin: entry.sourceUrl ? 'Paper Fleet' : 'Paper Broadside', keywords: entry.keywords,
  citation: [entry.journal, entry.published].filter(Boolean).join(' · '),
  issue: { id: entry.id, claim: entry.claim, updated: entry.updated, assessment: entry.assessment },
}))
const extras = [
  ['DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning', '2501.12948'],
  ['BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding', '1810.04805'],
  ['Learning Transferable Visual Models From Natural Language Supervision', '2103.00020', 'CLIP'],
  ['LLaMA: Open and Efficient Foundation Language Models', '2302.13971'],
  ['Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks', '2005.11401', 'RAG'],
  ['Language Models are Few-Shot Learners', '2005.14165', 'GPT-3'],
]
const local: Paper[] = [
  {
    title:'RDTF: Resource-efficient Dual-mask Training Framework for Multi-frame Animated Sticker Generation',
    url:'https://arxiv.org/abs/2503.17735', doi:'10.48550/arXiv.2503.17735', year:2025,
    authors:['Zhiqiang Yuan','Ting Zhang','Peixiang Luo','Ying Deng','Jiapei Zhang','Zexi Jia','Jinchao Zhang','Jie Zhou'],
    origin:'arXiv', citation:'Zhiqiang Yuan 等 · 2025 · arXiv:2503.17735',
  },
  ...cards.filter((c,i) => !records.some(r => samePaper(r.url, c.paperUrl)) &&
    cards.findIndex(other=>samePaper(c.paperUrl, other.paperUrl)) === i).map(c => ({
    title: c.paper, url: c.paperUrl, origin: 'Paper Fleet', citation: c.version,
    keywords: [...cards.filter(other=>samePaper(c.paperUrl,other.paperUrl)).map(other=>other.headline),
      extras.find(([,id])=>arxivId(c.paperUrl)===id)?.[2]].filter(Boolean).join(' '),
  })),
  ...records,
  ...extras.filter(([,id])=>!cards.some(c=>arxivId(c.paperUrl)===id)).map(([title, id, keywords]) => ({ title, url: 'https://arxiv.org/abs/' + id, origin: 'arXiv', keywords })),
]
export function arxivId(q: string) {
  return q.trim().match(/^(?:(?:https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)|arxiv:\s*|(?:https?:\/\/doi\.org\/)?10\.48550\/arxiv\.)?(\d{4}\.\d{4,5}(?:v\d+)?)(?:\.pdf)?(?:[#?].*)?$/i)?.[1]
}
const doiOf = (q: string) => q.trim().match(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/[^\s]+)$/i)?.[1]

export function matchPapers(q: string) {
  const arxiv = arxivId(q)
  const pir = q.match(/(?:^|\/)((?:PIR|PF)-\d{4}-\d{6})(?:\/|$)/i)?.[1]
  const term = clean(pir || arxiv || doiOf(q) || q)
  if (!term) return []
  return local.filter(p => {
    if (arxiv) return arxivId(p.url)?.replace(/v\d+$/i, '') === arxiv.replace(/v\d+$/i, '')
    return [p.title, p.issue?.id, p.doi, p.url, p.issue?.claim, p.keywords, p.citation]
      .some(s => s && clean(s).includes(term))
  }).filter(p => !arxiv || !/v\d+$/i.test(arxiv) || arxivId(p.url)?.toLowerCase() === arxiv.toLowerCase())
    .sort((a, b) => Number(clean(b.title) === term) - Number(clean(a.title) === term))
}

function plain(text: string | undefined) {
  return text?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6500)
}

async function get(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) })
  if (res.status === 404) return null
  if (!res.ok) throw Error('暂时无法访问文献索引')
  return res.json()
}
interface Crossref {
  DOI: string; title?: string[]; abstract?: string; published?: { 'date-parts': number[][] }
  'container-title'?: string[]; author?: { family?: string; given?: string; name?: string }[]; link?: { 'content-type': string; URL: string }[]
}
async function crossref(q: string, doi: string | undefined, signal: AbortSignal): Promise<Paper[]> {
  const suffix = doi ? '/' + doi.split('/').map(encodeURIComponent).join('/') : '?rows=8&query.title=' + encodeURIComponent(q)
  const data = (await get('https://api.crossref.org/works' + suffix, signal))?.message
  if (!data) return []
  const items: Crossref[] = doi ? [data] : data.items
  return items.filter(x => x.title?.[0] && x.DOI).map(item => ({
    title: plain(item.title![0])!, doi: item.DOI, origin: 'Crossref', abstract: plain(item.abstract),
    url: 'https://doi.org/' + item.DOI,
    authors:item.author?.map(a=>a.name || [a.family,a.given].filter(Boolean).join(', ')).filter(Boolean),
    year:item.published?.['date-parts']?.[0]?.[0], journal:item['container-title']?.[0],
    citation: [item.author?.[0]?.family, item['container-title']?.[0], item.published?.['date-parts']?.[0]?.[0]].filter(Boolean).join(' · '),
    pdf: item.link?.find(link => link['content-type'] === 'application/pdf' && isLink(link.URL))?.URL,
  }))
}
interface DataCite {
  doi: string; titles: { title: string }[]; creators: { name: string }[]; publicationYear: number
  descriptions?: { descriptionType: string; description: string }[]
}
async function dataCite(q: string, doi: string | undefined, signal: AbortSignal): Promise<Paper[]> {
  const suffix = doi ? '/' + doi.split('/').map(encodeURIComponent).join('/')
    : '?page[size]=6&query=' + encodeURIComponent('titles.title:(' + q.replace(/[^\p{L}\p{N}\s]/gu, ' ') + ') AND prefix:10.48550')
  const data = (await get('https://api.datacite.org/dois' + suffix, signal))?.data
  if (!data) return []
  const items: { attributes: DataCite }[] = doi ? [data] : data
  return items.map(x => x.attributes).filter(x => x.titles?.[0]?.title && x.doi).map(item => {
    const id = arxivId(item.doi)
    const requested = arxivId(q)
    const selected = requested || id
    return {
      title: plain(item.titles[0].title)!, doi: item.doi, origin: 'DataCite',
      authors:item.creators?.map(a=>a.name).filter(Boolean), year:item.publicationYear,
      url: selected ? 'https://arxiv.org/abs/' + selected : 'https://doi.org/' + item.doi,
      abstract: plain(item.descriptions?.find(d => d.descriptionType === 'Abstract')?.description),
      citation: [item.creators?.[0]?.name, item.publicationYear, selected && 'arXiv:' + selected].filter(Boolean).join(' · '),
    }
  })
}
type SearchResponse = { results: Paper[]; failed: number }
const searches=new Map<string,{time:number;value:SearchResponse}>()
export function cachedSearch(q:string) {
  const item=searches.get(q.trim().toLowerCase())
  if (item && Date.now()-item.time<10*60*1000) return item.value
}
export async function searchOnline(q: string, signal: AbortSignal, partial?:(items:Paper[])=>void) {
  const cached=cachedSearch(q)
  if (cached) return cached
  const id = arxivId(q)
  const doi = id ? '10.48550/arXiv.' + id.replace(/v\d+$/i, '') : doiOf(q)
  if (/(?:PIR|PF)-\d/i.test(q) || (isLink(q) && !doi) || q.length < 2) return { results: [], failed: 0 }
  const requests = [dataCite(q, doi, signal)]
  if (!id) requests.push(crossref(q, doi, signal))
  const results:Paper[]=[]
  const seen = new Set<string>()
  const term=clean(q)
  const responses = await Promise.allSettled(requests.map(async request=>{
    const batch=await request
    if (signal.aborted) return
    for (const p of batch) {
      if (!isLink(p.url) || seen.has(canonical(p.url))) continue
      seen.add(canonical(p.url))
      results.push(p)
    }
    results.sort((a,b)=>Number(clean(b.title).includes(term))-Number(clean(a.title).includes(term)))
    if (results.length) partial?.([...results])
  }))
  if (!results.length && doi && !signal.aborted && isLink(manualPaper(q).url)) {
    results.push({ ...manualPaper(q), citation: '按编号直达原文，请核实题名与版本' })
  }
  const value = { results, failed: responses.filter(r => r.status === 'rejected').length }
  if (results.length && !signal.aborted && !value.failed) {
    if (searches.size>=40) searches.delete(searches.keys().next().value!)
    searches.set(q.trim().toLowerCase(),{time:Date.now(),value})
  }
  return value
}

export function manualPaper(q: string): Paper {
  const id = arxivId(q)
  const doi = doiOf(q)
  const url = id ? 'https://arxiv.org/abs/' + id : doi ? 'https://doi.org/' + doi : isLink(q) ? q : ''
  return { title: id ? 'arXiv:' + id : doi || (url ? '' : q), url, origin: '手动填写', doi }
}

export function externalFor(paper: Paper) {
  return paper.issue ? discussionFor(paper.issue.id) : statements.filter(s=>samePaper(paper.url,s.card.paperUrl))
}

export function withMetadata(paper:Paper, found?:Paper):Paper {
  if (!found) return paper
  return { ...paper, authors:paper.authors || found.authors, doi:paper.doi || found.doi,
    year:paper.year || found.year, journal:paper.journal || found.journal,
    abstract:paper.abstract || found.abstract, pdf:paper.pdf || found.pdf }
}

export async function completeCitation(p:Paper):Promise<Paper> {
  if (p.authors?.length) return p
  const key = arxivId(p.url) || p.doi || doiOf(p.url) || p.title
  const { results } = await searchOnline(key, new AbortController().signal)
  const found = results.find(r=>r.authors?.length && (samePaper(r.url,p.url) ||
    (r.doi && r.doi.toLowerCase()===p.doi?.toLowerCase()) ||
    (!arxivId(p.url) && clean(r.title)===clean(p.title) && (!p.year || p.year===r.year))))
  return withMetadata(p,found)
}

export function materialFor(paper: Paper, issue: string, excerpt: string, includeDiscussion = true) {
  const external = includeDiscussion ? externalFor(paper) : []
  return [
    '论文题名　' + paper.title, paper.url && '原文　' + paper.url, paper.citation,
    paper.doi && 'DOI　' + paper.doi,
    paper.issue && [
      '待核线索（来源登记状态为“' + paper.issue.assessment + '”）', paper.issue.claim,
      paper.issue.id + ' · ' + caseLink(paper.issue.id) + ' · 记录更新 ' + paper.issue.updated,
      paper.origin === 'Paper Broadside' ? attribution : 'Paper Fleet · 原始公开讨论',
      '请在 sources 中保留这个问题的原始登记链接。核对可公开的原始数据与版本，避免把延伸问题当成原帖断言。',
    ].join('\n'),
    issue.trim() && '我的复核问题\n' + issue.trim(),
    paper.abstract && '文献索引摘要（请以所选版本正文为准）\n' + paper.abstract,
    excerpt.trim() && '用户提供的原文或补充材料\n' + excerpt.trim(),
    external.length > 0 && [
      '外部讨论（仅作线索，请先独立复算再交叉核对）',
      ...external.map(s=>[s.date + ' · ' + s.platform + ' · ' + s.role + ' · 材料组 ' + s.group, s.claim,
        '原帖 ' + s.url, '核查依据 ' + s.evidence, s.response && '后续 ' + s.response].filter(Boolean).join('\n')),
      '按原始证据去重，核对版本、独立性、作者回应及更正。说明新增材料对判断的影响，以及仍需核对的具体记录。不要根据转发量、账号声誉或情绪加权。',
    ].join('\n\n'),
    '请核对上述来源和具体版本，材料不足时说明缺口。'
  ].filter(Boolean).join('\n\n')
}

function bibText(value:string) {
  return value.replace(/\s+/g,' ').trim().replace(/\\/g,'\\textbackslash{}').replace(/([%&_#$])/g,'\\$1').replace(/[{}]/g,'')
}

export function bibKey(p:Paper) {
  return (arxivId(p.url) || p.doi || p.title || 'paper').replace(/[^a-z0-9.-]+/ig,'-').slice(0,68)
}

export function bibTeX(p:Paper) {
  const id=arxivId(p.url)
  const doi=p.doi || doiOf(p.url) || (id ? '10.48550/arXiv.'+id.replace(/v\d+$/i,'') : '')
  const fields=[
    p.title && 'title = {{'+bibText(p.title)+'}}',
    p.authors?.length && 'author = {'+p.authors.map(bibText).join(' and ')+'}',
    p.year && 'year = {'+p.year+'}',
    p.journal && 'journal = {'+bibText(p.journal)+'}',
    id && 'eprint = {'+id+'}', id && 'archivePrefix = {arXiv}',
    doi && 'doi = {'+doi.replace(/[{}\\\s]/g,'')+'}',
    isLink(p.url) && 'url = {'+p.url.replace(/[{}]/g,encodeURIComponent)+'}',
  ].filter(Boolean)
  return '@'+(p.journal ? 'article' : 'misc')+'{pf-'+bibKey(p)+',\n  '+fields.join(',\n  ')+'\n}\n'
}

export function paperPrompt(p:Paper) {
  const pdf=p.pdf || pdfUrl(p.url)
  return buildPrompt([
    '请自行获取原文、附录和勘误，查找已有公开质疑及作者回应，核对一项具体主张，完成复核卡和面向 main 的草稿 PR 预览。等我明确同意再提交。',
    bibTeX(p), pdf && 'PDF　'+pdf,
    materialFor(p,p.question || '', ''),
  ].filter(Boolean).join('\n\n'))
}
