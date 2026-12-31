import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { repoUrl } from './reviews'

const repo = repoUrl.slice('https://github.com/'.length)
const storageKey = 'paper-fleet:stars:'+repo
const lifetime=300000
const snapshot=Number(import.meta.env.VITE_STARS)
const valid=(n:unknown):n is number=>typeof n==='number' && Number.isSafeInteger(n) && n>=0
function recent() {
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey)||'null')
    if (saved && valid(saved.count) && valid(saved.time)) return saved as {count:number;time:number}
  } catch { /* Storage is optional. */ }
}

export function StarLink() {
  const [total,update]=useState(()=>recent()?.count ?? (valid(snapshot)?snapshot:undefined))
  useEffect(()=>{
    const request=new AbortController()
    let last=0
    async function refresh() {
      const now=Date.now()
      const cached=recent()
      if (cached && now-cached.time<lifetime) { update(cached.count); return }
      if (now-last<60000 || document.hidden) return
      last=now
      try {
        const response=await fetch('https://api.github.com/repos/'+repo, {signal:AbortSignal.any([request.signal,AbortSignal.timeout(4500)])})
        if (!response.ok) return
        const count=(await response.json()).stargazers_count
        if (!valid(count)) return
        update(count)
        localStorage.setItem(storageKey,JSON.stringify({count,time:Date.now()}))
      } catch { /* Keep the last public count when the API is rate limited. */ }
    }
    void refresh()
    document.addEventListener('visibilitychange',refresh)
    const timer=setInterval(refresh,lifetime)
    return ()=>{clearInterval(timer);request.abort();document.removeEventListener('visibilitychange',refresh)}
  },[])
  return <a className="star-link" href={repoUrl} target="_blank" rel="noopener noreferrer" title="前往 GitHub 为 Paper Fleet 点 Star">
    <Star size={17} fill="#ffce43" color="#92600d"/><span>Star</span>
    {total!==undefined && <b>{total.toLocaleString('en-US')}</b>}
  </a>
}
