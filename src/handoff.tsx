import { useEffect, useRef, useState } from 'react'
import { Bot, Check, ChevronDown, Copy, Download, ImagePlus, X } from 'lucide-react'
import { downloadIntake, intakePrompt, packScreenshots, replyPrompt, type ReplyTarget, type RequestKind } from './intake'
import { saveFile } from './reviews'
import { useFeedback } from './ui'

export function ResponseTask({target}:{target:ReplyTarget}) {
  const prompt=replyPrompt(target)
  const preview=useRef<HTMLTextAreaElement>(null)
  const [result,setResult]=useState<'ready'|'copied'|'manual'>('ready')
  const specific=!!(target.card || target.topic)
  const copied=result==='copied'
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      setResult('copied')
    } catch {
      setResult('manual')
      preview.current?.focus()
      preview.current?.select()
    }
  }
  return <section className="response-task">
    <div className="reply-next" role="status">
      <strong>{copied ? <Check size={18}/> : <Bot size={18}/>}
        {copied?'指令已复制，尚未提交':result==='manual'?'请手动复制下方已选中的文字':'把指令发给本地 Agent'}
      </strong>
      <p>{copied?'现在打开 Codex 或其他 Agent，粘贴到聊天框。':'复制下方文字，粘贴到 Codex 等工具的聊天框。'}
        {specific?'已带上论文和质疑，有新材料可以一起发。':target.query?.trim()?'已带上搜索词，也可以附上回应链接或截图。':'再附上论文题目、回应链接或截图，任选一样即可。'}</p>
    </div>
    <p>Agent 会查原文、整理回应，先给你看草稿。你确认后，它才会向 GitHub 提交公开的修改申请（PR）。</p>
    <div className="reply-caption">完整指令</div>
    <textarea aria-label="发给 Agent 的完整回应指令" ref={preview} readOnly rows={7} value={prompt}/>
    <div className="actions">
      <button className="button primary" onClick={copy}><Copy size={16}/>{copied?'再次复制指令':'复制给 Agent 的指令'}</button>
      <button className="text-button" onClick={()=>saveFile('paper-fleet-response.txt',prompt,'text/plain;charset=utf-8')}><Download/>下载指令</button>
    </div>
  </section>
}

function Thumb({file}:{file:File}) {
  const [url,setUrl] = useState('')
  useEffect(()=>{
    const src = URL.createObjectURL(file)
    setUrl(src)
    return ()=>URL.revokeObjectURL(src)
  },[file])
  return url ? <img src={url} alt="所选截图预览"/> : null
}

export function Handoff({kind, context, screenshots=false}: { kind:RequestKind; context?:object; screenshots?:boolean }) {
  const feedback=useFeedback()
  const input=useRef<HTMLInputElement>(null)
  const [files,setFiles]=useState<File[]>([])
  const [error,fail]=useState('')
  const [packing,setPacking]=useState(false)
  const prompt=intakePrompt(kind,context)
  useEffect(()=>{
    if (!screenshots) return
    const paste=(e:ClipboardEvent)=>{
      if(e.clipboardData?.files.length) {e.preventDefault();add(e.clipboardData.files)}
    }
    document.addEventListener('paste',paste)
    return ()=>document.removeEventListener('paste',paste)
  },[screenshots,files])
  function add(incoming:FileList) {
    const next=[...files,...Array.from(incoming)]
    if (next.some(f=>!/^image\/(jpeg|png|webp)$/.test(f.type))) return fail('请选择 PNG、JPEG 或 WebP 截图。')
    if (next.length>8 || next.reduce((n,f)=>n+f.size,0)>24*1024*1024) return fail('最多 8 张截图，总大小不超过 24 MB。')
    fail('')
    setFiles(next)
  }
  async function download() {
    setPacking(true)
    try {
      const zip=await packScreenshots(files,prompt)
      saveFile('paper-fleet-screenshots.zip',new Uint8Array(zip),'application/zip')
      feedback.toast('已打包，将 ZIP 交给支持读图的 Agent')
    } catch (e) { fail(e instanceof Error ? e.message : '打包失败，请重试') }
    finally { setPacking(false) }
  }
  return <section className="handoff" onDragOver={e=>{if(screenshots) e.preventDefault()}} onDrop={e=>{
    if (screenshots) { e.preventDefault(); add(e.dataTransfer.files) }
  }}>
    <strong><Bot size={20}/>{screenshots ? '截图登记' : kind + ' · 交给 Agent'}</strong>
    <p>{screenshots ? '把指令和截图或分享链接发给能看图的 Agent。它会找原帖、辨认账号和日期、关联论文，整理好 PR 等你确认。' : '把指令和已有材料发给 Agent。它会找到原文、核对版本并起草 PR，等你确认再提交。'}</p>
    <div className="actions">
      <button className="button primary" onClick={()=>feedback.copy(prompt, '已复制，附上截图或链接发给 Agent')}><Copy size={16}/>{screenshots ? '复制登记 Prompt' : '复制'+kind+'指令'}</button>
      <button className="button" onClick={downloadIntake}><Download size={16}/>下载登记 Skill</button>
    </div>
    {screenshots && <>
      <input ref={input} hidden type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e=>{
        if(e.target.files?.length) add(e.target.files)
        e.target.value=''
      }}/>
      <button className="drop-zone" onClick={()=>input.current?.click()}><ImagePlus size={20}/>选择、拖入或粘贴截图，和指令一起打包</button>
      {files.length>0 && <div className="shots">
        {files.map((f,i)=><button key={i} aria-label={'移除截图 '+(i+1)} onClick={()=>{setFiles(files.filter((_,j)=>i!==j));fail('')}}><Thumb file={f}/><X size={16}/></button>)}
        <button className="button primary" disabled={packing} onClick={download}><Download size={16}/>{packing?'正在打包':'下载任务包 · '+files.length+' 张'}</button>
      </div>}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="hint">打包在本机完成。请先遮住私信和联系方式。原图只交给 Agent 核对，PR 只收录可公开的文字与来源。</p>
    </>}
    <details><summary>预览指令 <ChevronDown size={15}/></summary>
      <textarea className="mono" aria-label={kind+'指令'} readOnly rows={6} value={prompt}/>
    </details>
    {feedback.feedback}
  </section>
}
