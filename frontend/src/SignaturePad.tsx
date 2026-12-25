import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { PDFDocument, StandardFonts } from 'pdf-lib'

const MARK = 'stageensa-signatures'

export function SignaturePad({ pdfUrl, role, busy, onSigned }: {
  pdfUrl: string; role: 'ETUDIANT' | 'ENTREPRISE'; busy: boolean; onSigned: (data: FormData) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [drawn, setDrawn] = useState(false)
  const [error, setError] = useState('')

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return [(e.clientX - box.left) * e.currentTarget.width / box.width,
      (e.clientY - box.top) * e.currentTarget.height / box.height] as const
  }
  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const ctx = e.currentTarget.getContext('2d')!
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#0b1f4d'
    ctx.beginPath(); ctx.moveTo(...point(e)); drawing.current = true
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const ctx = e.currentTarget.getContext('2d')!
    ctx.lineTo(...point(e)); ctx.stroke(); setDrawn(true)
  }
  const clear = () => {
    canvas.current!.getContext('2d')!.clearRect(0, 0, 600, 180); setDrawn(false)
  }
  const sign = async () => {
    setError('')
    try {
      const response = await fetch(pdfUrl, { credentials: 'include' })
      if (!response.ok) throw new Error()
      const pdf = await PDFDocument.load(await response.arrayBuffer())
      const marked = pdf.getKeywords()?.includes(MARK)
      const page = marked ? pdf.getPages()[pdf.getPageCount() - 1] : pdf.addPage([595, 842])
      const font = await pdf.embedFont(StandardFonts.Helvetica)
      if (!marked) page.drawText('Signatures électroniques', { x: 60, y: 770, size: 18, font })
      pdf.setKeywords([MARK])
      const y = role === 'ETUDIANT' ? 600 : 400
      const image = await pdf.embedPng(canvas.current!.toDataURL('image/png'))
      page.drawRectangle({ x: 60, y: y - 30, width: 340, height: 150, borderWidth: 1, opacity: 0 })
      page.drawImage(image, { x: 70, y, width: 300, height: 90 })
      const who = role === 'ETUDIANT' ? 'Étudiant' : 'Entreprise'
      page.drawText(`${who} - signé le ${new Date().toLocaleString('fr-FR')}`, { x: 70, y: y - 20, size: 10, font })
      const data = new FormData()
      data.append('file', new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' }), 'convention-signee.pdf')
      onSigned(data)
    } catch {
      setError('Signature impossible : le PDF n’a pas pu être préparé.')
    }
  }
  return <div className="inline-form">
    <label>Signez dans le cadre (souris ou doigt)</label>
    <canvas ref={canvas} width={600} height={180} onPointerDown={start} onPointerMove={move}
      onPointerUp={() => { drawing.current = false }} onPointerCancel={() => { drawing.current = false }}
      style={{ width: '100%', maxWidth: 600, background: '#fff', border: '2px dashed #8a93a6', borderRadius: 8, touchAction: 'none' }} />
    {error && <p className="alert">{error}</p>}
    <div className="actions">
      <button type="button" className="secondary" onClick={clear}>Effacer</button>
      <button type="button" disabled={busy || !drawn} onClick={() => void sign()}>Signer la convention</button>
    </div>
  </div>
}
