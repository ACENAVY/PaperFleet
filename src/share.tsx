import {useEffect, useState} from 'react'
import {Copy, Download, Image as ImageIcon, Share2, Link2} from 'lucide-react'
import {shareImage} from './poster'
import {cardAddress, saveFile, type Card} from './reviews'
import {styles, type Feedback} from './ui'

export function Share({card,feedback}:{card:Card;feedback:Feedback}) {
  const [image,setImage]=useState<{url:string;file:File}>()
  const [failed,fail]=useState(false)
  const [preview,setPreview]=useState(false)
  const draft=card.kind==='本机草稿'
  useEffect(()=>{
    let active=true, url=''
    setImage(undefined)
    setPreview(false)
    fail(false)
    shareImage(card,styles[card.verdict].color).then(blob=>{
      if(!active) return
      url=URL.createObjectURL(blob)
      setImage({url,file:new File([blob],'paper-fleet-'+card.id+'-share.png',{type:'image/png'})})
    }).catch(()=>{ if(active) fail(true) })
    return ()=>{active=false;if(url) URL.revokeObjectURL(url)}
  },[card])
  function save() {
    if(image) saveFile(image.file.name,image.file,'image/png')
  }
  async function copy() {
    if(!image) return
    try {
      await navigator.clipboard.write([new ClipboardItem({'image/png':image.file})])
      feedback.toast('分享图已复制，可直接粘贴到聊天中')
    } catch {
      setPreview(true)
      feedback.toast('浏览器未允许复制图片，请长按或下载分享图')
    }
  }
  async function share() {
    if (!image) return
    try {
      const files=[image.file]
      if (navigator.canShare?.({files})) {
        await navigator.share({files,title:card.headline})
      } else if (typeof navigator.clipboard?.write==='function' && typeof ClipboardItem!=='undefined') {
        await copy()
      } else { setPreview(true);save() }
    } catch(e) {
      if (e instanceof Error && e.name==='AbortError') return
      setPreview(true)
      feedback.toast('可直接保存图片或复制链接')
    }
  }
  return <div className="share">
    <div className="actions">
      <button className="button primary" disabled={!image} onClick={share}><Share2 size={16}/>分享卡片</button>
      <button className="button" disabled={!image} onClick={copy}><Copy size={16}/>复制图片</button>
      <button className="text-button" disabled={!image} aria-expanded={preview} onClick={()=>setPreview(!preview)}><ImageIcon/>{preview?'收起预览':'预览分享图'}</button>
      {!draft&&<button className="text-button" onClick={()=>feedback.copy(cardAddress(card),'已复制线上复核卡链接')}><Link2/>复制链接</button>}
    </div>
    {failed&&<p className="hint">分享图生成失败，可从下方下载完整复核记录。</p>}
    {preview && image && <div className="share-preview">
      <img src={image.url} alt={'分享图 · '+card.paper}/>
      <button className="button" onClick={save}><Download size={16}/>下载分享图</button>
    </div>}
  </div>
}
