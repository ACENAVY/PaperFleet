import { attribution, cards, caseLink, index, isLink } from './reviews'

export interface Paper {
  title: string
  url: string
  origin: string
  doi?: string
  citation?: string
  issue?: { id: string; claim: string; updated: string; assessment: string }
  abstract?: string
  pdf?: string
  keywords?: string
  question?: string
}

const clean = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const canonical = (s: string) => s.toLowerCase().replace(/(?:v\d+)?\/?$/, '')
export const samePaper = (a: string, b: string) => canonical(a) === canonical(b)

export function pdfUrl(url: string) {
  if (/^https:\/\/arxiv\.org\/abs\//.test(url)) return url.replace('/abs/', '/pdf/')
  if (/^https:\/\/aclanthology\.org\/[\w.-]+\/?$/.test(url)) return url.replace(/\/$/, '') + '.pdf'
  if (/^https:\/\/proceedings\.mlr\.press\/v\d+\/[\w-]+\.html$/.test(url)) {
    return url.replace(/\/([\w-]+)\.html$/, '/$1/$1.pdf')
  }
  if (/\.pdf(?:#|\?|$)/i.test(url)) return url
}

const records: Paper[] = index.records.map(entry => ({
  title: entry.title, url: entry.url, doi: entry.doi,
  origin: 'Paper Broadside', citation: [entry.journal, entry.published].filter(Boolean).join(' · '),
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
  ...cards.filter(c => !records.some(r => samePaper(r.url, c.paperUrl))).map(c => ({
    title: c.paper, url: c.paperUrl, origin: 'Paper Fleet', citation: c.version, keywords: c.headline,
  })),
  ...records,
  ...extras.map(([title, id, keywords]) => ({ title, url: 'https://arxiv.org/abs/' + id, origin: 'arXiv', keywords })),
]
export function arxivId(q: string) {
  return q.trim().match(/^(?:(?:https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)|arxiv:\s*|(?:https?:\/\/doi\.org\/)?10\.48550\/arxiv\.)?(\d{4}\.\d{4,5}(?:v\d+)?)(?:\.pdf)?(?:[#?].*)?$/i)?.[1]
}
const doiOf = (q: string) => q.trim().match(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/[^\s]+)$/i)?.[1]

export function matchPapers(q: string) {
  const arxiv = arxivId(q)
  const pir = q.match(/(?:^|\/)(PIR-\d{4}-\d{6})(?:\/|$)/i)?.[1]
  const term = clean(pir || arxiv || doiOf(q) || q)
  if (!term) return []
  return local.filter(p => {
    if (arxiv) return arxivId(p.url)?.replace(/v\d+$/, '') === arxiv.replace(/v\d+$/, '')
    return [p.title, p.issue?.id, p.doi, p.url, p.issue?.claim, p.keywords, p.citation]
      .some(s => s && clean(s).includes(term))
  }).map(p => {
    if (!arxiv?.includes('v') || arxivId(p.url) === arxiv) return p
    return { ...p, url: 'https://arxiv.org/abs/' + arxiv, citation: 'arXiv:' + arxiv, issue: undefined }
  }).sort((a, b) => Number(clean(b.title) === term) - Number(clean(a.title) === term))
}

function plain(text: string | undefined) {
  return text?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6500)
}

async function get(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) })
  if (res.status === 404) return null
  if (!res.ok) throw Error('暂时无法访问文献索引')
  return res.json()
}
interface Crossref {
  DOI: string; title?: string[]; abstract?: string; published?: { 'date-parts': number[][] }
  'container-title'?: string[]; author?: { family: string }[]; link?: { 'content-type': string; URL: string }[]
}
async function crossref(q: string, doi: string | undefined, signal: AbortSignal): Promise<Paper[]> {
  const suffix = doi ? '/' + encodeURIComponent(doi) : '?rows=8&query.title=' + encodeURIComponent(q)
  const data = (await get('https://api.crossref.org/works' + suffix, signal))?.message
  if (!data) return []
  const items: Crossref[] = doi ? [data] : data.items
  return items.filter(x => x.title?.[0] && x.DOI).map(item => ({
    title: plain(item.title![0])!, doi: item.DOI, origin: 'Crossref', abstract: plain(item.abstract),
    url: 'https://doi.org/' + item.DOI,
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
      url: selected ? 'https://arxiv.org/abs/' + selected : 'https://doi.org/' + item.doi,
      abstract: plain(item.descriptions?.find(d => d.descriptionType === 'Abstract')?.description),
      citation: [item.creators?.[0]?.name, item.publicationYear, selected && 'arXiv:' + selected].filter(Boolean).join(' · '),
    }
  })
}
export async function searchOnline(q: string, signal: AbortSignal) {
  const id = arxivId(q)
  const doi = id ? '10.48550/arXiv.' + id.replace(/v\d+$/i, '') : doiOf(q)
  if (/PIR-\d/i.test(q) || (isLink(q) && !doi) || q.length < 2) return { results: [], failed: 0 }
  const requests = [dataCite(q, doi, signal)]
  if (!id) requests.push(crossref(q, doi, signal))
  const responses = await Promise.allSettled(requests)
  const results = responses.flatMap(r => r.status === 'fulfilled' ? r.value : []).filter(p => isLink(p.url))
  const seen = new Set<string>()
  const ranked = results.sort((a, b) => Number(clean(b.title).includes(clean(q))) - Number(clean(a.title).includes(clean(q))))
  return {
    results: ranked.filter(p => {
      const key = canonical(p.url)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }),
    failed: responses.filter(r => r.status === 'rejected').length,
  }
}

export function manualPaper(q: string): Paper {
  const id = arxivId(q)
  const doi = doiOf(q)
  const url = id ? 'https://arxiv.org/abs/' + id : doi ? 'https://doi.org/' + doi : isLink(q) ? q : ''
  return { title: id ? 'arXiv:' + id : doi || (url ? '' : q), url, origin: '手动填写', doi }
}

export function materialFor(paper: Paper, issue: string, excerpt: string) {
  return [
    '论文题名　' + paper.title, paper.url && '原文　' + paper.url, paper.citation,
    paper.doi && 'DOI　' + paper.doi,
    paper.issue && [
      '待核线索（来源登记状态为“' + paper.issue.assessment + '”）', paper.issue.claim,
      paper.issue.id + ' · ' + caseLink(paper.issue.id) + ' · 记录更新 ' + paper.issue.updated, attribution,
    ].join('\n'),
    issue.trim() && '我的复核问题\n' + issue.trim(),
    paper.abstract && '文献索引摘要（请以所选版本正文为准）\n' + paper.abstract,
    excerpt.trim() && '用户提供的原文或补充材料\n' + excerpt.trim(),
    '请核对上述来源和具体版本，材料不足时说明缺口。'
  ].filter(Boolean).join('\n\n')
}
