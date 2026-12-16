'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Mic, Square } from 'lucide-react'
import { handleQuotaResponse, usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { MAX_AUDIO_BYTES, transcriptionResponseSchema } from '@/features/sanctuary/contracts'

const MAX_SECONDS = 180

export default function VoiceButton({ onTranscript }: { onTranscript: (text: string) => void }) {
  const { can } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  useEffect(() => {
    if (state !== 'recording') return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [state])

  useEffect(() => {
    if (seconds >= MAX_SECONDS) recorder.current?.stop()
  }, [seconds])

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), [])

  async function transcribe(blob: Blob) {
    setState('transcribing')
    try {
      if (blob.size > MAX_AUDIO_BYTES)
        throw new Error('That recording is a little long. Try under three minutes.')
      const form = new FormData()
      form.append('audio', new File([blob], 'entry.webm', { type: blob.type || 'audio/webm' }))
      const response = await fetch('/api/transcribe', { method: 'POST', body: form })
      if (await handleQuotaResponse(response)) return
      const parsed = transcriptionResponseSchema.safeParse(await response.json().catch(() => null))
      if (!response.ok || !parsed.success)
        throw new Error('Aura could not hear that clearly. Try again?')
      if (parsed.data.text) onTranscript(parsed.data.text)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Transcription failed.')
    } finally {
      setState('idle')
    }
  }

  async function start() {
    setError(null)
    if (!can('voice')) return showUpgrade('voice')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const media = new MediaRecorder(stream)
      chunks.current = []
      media.ondataavailable = (event) => event.data.size && chunks.current.push(event.data)
      media.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        void transcribe(new Blob(chunks.current, { type: media.mimeType }))
      }
      recorder.current = media
      media.start()
      setSeconds(0)
      setState('recording')
    } catch {
      setError('Microphone access was not allowed.')
    }
  }

  const label =
    state === 'recording'
      ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · tap to finish`
      : state === 'transcribing'
        ? 'Listening back…'
        : 'Speak instead'

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() =>
          state === 'recording' ? recorder.current?.stop() : state === 'idle' && void start()
        }
        disabled={state === 'transcribing'}
        aria-label={state === 'recording' ? 'Stop recording' : 'Record a voice entry'}
        className={`flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${
          state === 'recording'
            ? 'bg-charcoal text-oatmeal'
            : 'text-charcoal/45 hover:bg-charcoal/5 hover:text-charcoal/80'
        }`}
      >
        {state === 'recording' ? (
          <Square size={10} strokeWidth={2} className="animate-pulse" />
        ) : state === 'transcribing' ? (
          <Loader2 size={12} strokeWidth={1.5} className="animate-spin" />
        ) : (
          <Mic size={12} strokeWidth={1.5} />
        )}
        {label}
      </button>
      {error && <p className="pl-3 font-serif text-xs text-charcoal/50">{error}</p>}
    </div>
  )
}
