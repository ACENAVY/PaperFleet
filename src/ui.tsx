import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpenCheck, CircleAlert, CircleHelp, ExternalLink, Lightbulb, ShieldCheck, UsersRound, X } from 'lucide-react'
import { type Verdict, isLink } from './reviews'

export const styles = {
  待复核: { name: 'explain', Icon: UsersRound, color: '#1566ca' },
  原文支持: { name: 'support', Icon: ShieldCheck, color: '#088363' },
  合理解释: { name: 'explain', Icon: Lightbulb, color: '#1566ca' },
  质疑成立: { name: 'problem', Icon: CircleAlert, color: '#c95129' },
  证据不足: { name: 'pending', Icon: CircleHelp, color: '#8e5b13' },
  已认定不端: { name: 'finding', Icon: BookOpenCheck, color: '#b71943' },
}

export function Badge({ value, active=false }: { value: Verdict; active?:boolean }) {
  const { name, Icon } = styles[value]
  return <span className={'badge ' + name}><Icon size={16} strokeWidth={2.4} />{active && value==='待复核'?'复核中':value}</span>
}

export function crew(value: Verdict) {
  return <span className={'crew ' + styles[value].name} aria-hidden="true" />
}

export function Out({ href, children, className = '' }: { href?: string; children: ReactNode; className?: string }) {
  if (!isLink(href)) return null
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
    {children}<ExternalLink size={14} aria-hidden="true" />
  </a>
}

export function Modal({ children, close, title }: { children: ReactNode; close: () => void; title: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = ''
    }
  }, [])
  return <dialog ref={ref} className="modal" aria-label={title}
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-inner">
      <div className="modal-title">
        <h2>{title}</h2>
        <button type="button" className="icon-button close" aria-label="关闭" onClick={close}><X /></button>
      </div>
      <div className="modal-body">{children}</div>
    </div>
  </dialog>
}

export function useFeedback() {
  const [message, setMessage] = useState('')
  const [manual, setManual] = useState('')
  const timeout = useRef<number>(undefined)
  const toast = (text: string) => {
    setMessage(text)
    clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => setMessage(''), 2800)
  }
  useEffect(() => () => clearTimeout(timeout.current), [])
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast(label)
      return true
    } catch {
      setManual(text)
      return false
    }
  }
  return {
    toast, copy, feedback: <>
      {message && <div role="status" className="toast">{message}</div>}
      {manual && <Modal title="请手动复制" close={() => setManual('')}>
        <textarea rows={10} readOnly value={manual} ref={el => { el?.select() }} />
      </Modal>}
    </>,
  }
}
export type Feedback = ReturnType<typeof useFeedback>
