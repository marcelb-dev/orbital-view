import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  controlsHintLines,
  type GlobeControlHint,
} from '../../Globe/model/globeControlHints.ts'
import {
  CONTROLS_HINT_AUTO_HIDE_MS,
  CONTROLS_HINT_HIGHLIGHT_MS,
  CONTROLS_HINT_PULSE_MS,
  isTouchControls,
  prefersReducedMotion,
  readControlsHintSeen,
  writeControlsHintSeen,
  type ControlsHintAttention,
} from '../model/controlsHintModel.ts'

export interface ControlsHintViewModel {
  cardOpen: boolean
  infoVisible: boolean
  hints: readonly GlobeControlHint[]
  attention: ControlsHintAttention
  closeCard: () => void
  reopenCard: () => void
  onGlobeInteract: () => void
}

export function useControlsHintViewModel(): ControlsHintViewModel {
  const [seenOnLoad] = useState(readControlsHintSeen)
  const [cardOpen, setCardOpen] = useState(() => !seenOnLoad)
  const [infoVisible, setInfoVisible] = useState(() => seenOnLoad)
  const [attention, setAttention] = useState<ControlsHintAttention>(null)
  const cardOpenRef = useRef(cardOpen)
  const infoVisibleRef = useRef(infoVisible)
  const hints = useMemo(() => controlsHintLines(isTouchControls()), [])

  useEffect(() => {
    cardOpenRef.current = cardOpen
  }, [cardOpen])

  useEffect(() => {
    infoVisibleRef.current = infoVisible
  }, [infoVisible])

  const closeCard = useCallback(() => {
    if (!cardOpenRef.current) return
    const firstReveal = !infoVisibleRef.current
    cardOpenRef.current = false
    infoVisibleRef.current = true
    setCardOpen(false)
    setInfoVisible(true)
    writeControlsHintSeen()
    if (firstReveal) {
      setAttention(prefersReducedMotion() ? 'highlight' : 'pulse')
    }
  }, [])

  const reopenCard = useCallback(() => {
    cardOpenRef.current = true
    setCardOpen(true)
  }, [])

  const onGlobeInteract = useCallback(() => {
    if (cardOpenRef.current) closeCard()
  }, [closeCard])

  useEffect(() => {
    if (!cardOpen) return
    const timeoutId = window.setTimeout(() => closeCard(), CONTROLS_HINT_AUTO_HIDE_MS)
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeCard()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timeoutId)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [cardOpen, closeCard])

  useEffect(() => {
    if (!attention) return
    const duration = attention === 'pulse' ? CONTROLS_HINT_PULSE_MS : CONTROLS_HINT_HIGHLIGHT_MS
    const timeoutId = window.setTimeout(() => setAttention(null), duration)
    return () => window.clearTimeout(timeoutId)
  }, [attention])

  return {
    cardOpen,
    infoVisible,
    hints,
    attention,
    closeCard,
    reopenCard,
    onGlobeInteract,
  }
}
