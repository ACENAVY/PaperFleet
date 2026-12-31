import { cardAddress, saveFile, type Card } from './reviews'
import { participation } from './participation'

function statusLine(card:Card) {
  const {count}=participation(card)
  const label=card.verdict==='待复核' ? (count?'复核中':'待复核') : card.verdict
  const source=card.kind==='已复核' ? (card.reviewOf?'复核意见':'社区发起') : card.kind
  return label+'  ·  '+source+'  ·  参与复核 '+count+' 人'
}

function linesFor(text: string, ctx: CanvasRenderingContext2D, width: number) {
  const lines: string[] = []
  let line = ''
  // Keep numbers, English words and adjacent punctuation together on Chinese lines.
  const tokens = text.match(/[“‘（《【「]*(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|[a-zA-Z0-9]+(?:[.\-_][a-zA-Z0-9]+)*%?|.)[，。；：？！、）》】」”’]*|\n/gu) ?? []
  for (const token of tokens) {
    if (token === '\n' || (line && ctx.measureText(line + token).width > width)) {
      lines.push(line.trimEnd())
      line = ''
    }
    if (!line && !token.trim()) continue
    if (ctx.measureText(token).width <= width) {
      line += token
      continue
    }
    for (const char of token) {
      if (ctx.measureText(line + char).width > width) {
        lines.push(line)
        line = ''
      }
      line += char
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function poster(card: Card, accent: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  const context = canvas.getContext('2d')!
  const family = '"PingFang SC", "Microsoft YaHei", sans-serif'
  const logo = new Image()
  logo.src = './art/captain.webp'
  await logo.decode()
  const blocks: { text: string; x: number; y: number; font: string; color: string }[] = []
  let top = 186
  function block(value: string, size: number, bold = false, color = '#183358', gap = 16, max = 20) {
    const font = (bold ? 'bold ' : '') + size + 'px ' + family
    context.font = font
    const lines = linesFor(value, context, 918)
    lines.slice(0, max).forEach((line, i) => {
      const text = lines.length > max && i === max - 1 ? line.slice(0, -2) + '…' : line
      blocks.push({ text, x: 81, y: top, font, color })
      top += Math.round(size * 1.52)
    })
    top += gap
  }
  block(card.headline, 51, true)
  block(card.paper.replace(/\s+/g,' '), 29, false, '#576c86', 9, Infinity)
  block(card.version, 25, false, '#576c86', 35, 2)
  block(statusLine(card), 33, true, accent)
  block(card.summary, 35, true, '#152f52', 34)
  block('待核问题', 30, true, accent)
  block(card.challenge, 29, false, '#274059', 26, 5)
  block('核查依据', 30, true, accent)
  block(card.evidence, 29, false, '#274059', 26, 9)
  if (card.strength) {
    block('值得肯定的做法', 30, true, accent)
    block(card.strength, 29, false, '#274059', 26, 6)
  }
  block('其他解释与反证', 30, true, accent)
  block(card.alternative, 29, false, '#274059', 26, 6)
  block('复核范围', 30, true, accent)
  block(card.limit, 29, false, '#274059', 40, 8)
  if (card.finding) {
    block('正式决定', 30, true, accent)
    block([card.finding.institution, card.finding.date, card.finding.scope, card.finding.url].join(' · '), 26)
  }
  block('核对来源', 26, true, accent)
  for (const s of card.sources) {
    block(s.label, 23, true, '#485c72', 3, 2)
    block(s.url, 22, false, '#526983', 12, 3)
  }
  top += 14
  block('Paper Fleet  ·  ' + card.id, 24, false, '#536b85')
  canvas.height = top + 72
  context.fillStyle = '#e1f1ff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'white'
  context.beginPath()
  context.roundRect(32, 32, 1016, canvas.height - 64, 34)
  context.fill()
  context.drawImage(logo, 79, 68, 76, 76)
  context.textBaseline = 'top'
  context.fillStyle = '#16315b'
  context.font = 'bold 43px Georgia, serif'
  context.fillText('Paper Fleet', 172, 84)
  context.font = '26px ' + family
  context.fillText(card.date, 840, 93)
  for (const row of blocks) {
    context.fillStyle = row.color
    context.font = row.font
    context.fillText(row.text, row.x, row.y)
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('图片生成失败')
  saveFile('paper-fleet-' + card.id + '.png', blob, 'image/png')
}

async function cardCode(url:string) {
  try {
    const {default:qr}=await import('qrcode-generator')
    const graphic=qr(0,'M')
    graphic.addData(encodeURI(url))
    graphic.make()
    return graphic
  } catch (error) {
    // An old open tab can lose its lazy chunk after a new deployment.
    if (import.meta.env.DEV) console.warn('Using a plain link on the share image',error)
    return null
  }
}

export async function shareImage(card:Card,accent:string) {
  const local = card.kind==='本机草稿'
  const canvas=document.createElement('canvas')
  canvas.width=1080
  const ctx=canvas.getContext('2d')!
  const scene=new Image()
  scene.src='./art/shore.svg'
  const url=local ? card.paperUrl : cardAddress(card)
  const [graphic]=await Promise.all([cardCode(url),scene.decode().catch(()=>null)])
  const text:{x:number;y:number;font:string;value:string;color:string}[]=[]
  let y=310
  function part(value:string,size:number,weight:number,color:string,gap:number,max=Infinity,width=928) {
    const font=weight+' '+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.font=font
    const lines=linesFor(value.replace(/\s+/g,' '),ctx,width)
    lines.slice(0,max).forEach((line,i)=>{
      text.push({x:76,y,font,color,value:i===max-1&&lines.length>max?line.slice(0,-2)+'…':line})
      y+=Math.ceil(size*1.42)
    })
    y+=gap
  }
  part(card.headline,52,750,'#102d51',21)
  part(card.paper,32,500,'#4a6280',32)
  part(statusLine(card),33,700,accent,20)
  part(card.summary,40,650,'#15375c',30)
  part('核查依据',30,700,accent,10)
  part(card.evidence,32,400,'#36506e',25,7)
  const divider=y
  y+=28
  if (graphic) {
    part(local?'本机草稿  ·  扫码读原文':'扫码查看原文、复核依据与后续进展',28,650,'#1c4f85',10,2,690)
  } else {
    part(local?'本机草稿  ·  论文原文':'复核卡与后续进展',28,650,'#1c4f85',6)
    part(url,26,500,'#184f86',12)
  }
  part('来源  ·  '+card.sources[0].label,25,400,'#496382',12,3,graphic?690:928)
  part(card.date+'   /   Paper Fleet',24,450,'#536c87',18)
  canvas.height=Math.max(y+40,divider+265)
  ctx.fillStyle='#e6f3ff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.beginPath()
  ctx.roundRect(25,25,1030,canvas.height-50,36)
  ctx.clip()
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#dff5ff'
  ctx.fillRect(25,25,1030,237)
  if (scene.naturalWidth) ctx.drawImage(scene,235,25,830,237)
  const fade=ctx.createLinearGradient(205,0,435,0)
  fade.addColorStop(0,'#dff5ff')
  fade.addColorStop(1,'#dff5ff00')
  ctx.fillStyle=fade;ctx.fillRect(25,25,420,237)
  ctx.textBaseline='top';ctx.fillStyle='#133760'
  ctx.font='bold 45px Georgia,serif';ctx.fillText('Paper Fleet',68,96)
  ctx.font='bold 28px "PingFang SC",sans-serif';ctx.fillText('海军大反攻',70,158)
  ctx.fillStyle='#dfebf6';ctx.fillRect(76,divider,928,3)
  for (const t of text) {
    ctx.font=t.font;ctx.fillStyle=t.color;ctx.fillText(t.value,t.x,t.y)
  }
  if (graphic) {
    ctx.fillStyle='#112d4c'
    const n=graphic.getModuleCount()
    const unit=Math.max(1,Math.floor(188/n))
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
      if (graphic.isDark(i,j)) ctx.fillRect(1000-(n-j)*unit,divider+29+i*unit,unit,unit)
    }
  }
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('图片生成失败')),'image/png'))
}
