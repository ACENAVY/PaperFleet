import {useEffect, useState} from 'react'
import {Copy, Download, Send, Share2, Link2} from 'lucide-react'
import {poster, shareImage} from './poster'
import {cardAddress, cardText, saveFile, type Card} from './reviews'
import {styles, type Feedback} from './ui'

type ShareProps = {card:Card;feedback:Feedback}

export function Share({card,feedback}:ShareProps) {
  const [preview,setPreview]=useState(false)
  return <div className="share">
    <div className="actions">
      <button className="button" aria-expanded={preview} onClick={()=>setPreview(!preview)}><Share2 size={16}/>{preview?'收起分享':'分享卡片'}</button>
      {card.kind!=='本机草稿'&&<button className="text-button" onClick={()=>feedback.copy(cardAddress(card),'已复制线上复核卡链接')}><Link2/>复制链接</button>}
    </div>
    {preview && <SharePreview card={card} feedback={feedback}/>}
  </div>
}

function SharePreview({card,feedback}:ShareProps) {
  const [image,setImage]=useState<{url:string;file:File}>()
  const [failed,fail]=useState(false)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true, url=''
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
  async function longImage() {
    setBusy(true)
    try { await poster(card,styles[card.verdict].color) }
    catch { feedback.toast('长图生成失败，可以先复制文字。') }
    finally { setBusy(false) }
  }
  async function copy() {
    if(!image) return
    try {
      await navigator.clipboard.write([new ClipboardItem({'image/png':image.file})])
      feedback.toast('分享图已复制，可直接粘贴到聊天中')
    } catch {
      feedback.toast('浏览器未允许复制图片，请长按或下载分享图')
    }
  }
  async function share() {
    if (!image) return
    try {
      await navigator.share({files:[image.file],title:card.headline})
    } catch(e) {
      if (e instanceof Error && e.name==='AbortError') return
      feedback.toast('可以下载分享图再发送')
    }
  }
  return <div className="share-preview">
    {image ? <>
      <div className="actions">
        {navigator.canShare?.({files:[image.file]}) && <button className="button primary" onClick={share}><Send size={16}/>发送</button>}
        <button className="button" onClick={copy}><Copy size={16}/>复制图片</button>
        <button className="button" onClick={save}><Download size={16}/>下载分享图</button>
      </div>
      <img src={image.url} alt={'分享图 · '+card.paper}/>
    </> : <p role="status" className="hint">{failed?'分享图生成失败，可以下载长图或复制文字。':'正在生成分享图…'}</p>}
    <div className="actions">
      <button className="text-button" disabled={busy} onClick={longImage}><Download/>下载完整长图</button>
      <button className="text-button" onClick={()=>feedback.copy(cardText(card),'复核卡文字已复制')}><Copy/>复制文字</button>
    </div>
  </div>
}
