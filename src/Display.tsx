import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Clapperboard, Sparkles, Waves } from 'lucide-react'

const setting = 'enso-shield-display-v2'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function preferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(setting) || '{}')
    return { cinema: saved.cinema === true, motion: saved.motion !== false }
  } catch {
    return { cinema: false, motion: true }
  }
}

const Display = createContext({
  cinema: false,
  motion: true,
  limited: false,
  toggle: (_key: 'cinema' | 'motion') => {},
})

export const useMotion = () => useContext(Display).motion

// Keep pointer interactions out of React's render path, including during telemetry updates.
function attachEffects() {
  // Older engines can silently apply a pseudo-element animation to the button itself.
  const supportsRipple = 'KeyframeEffect' in window && 'pseudoElement' in KeyframeEffect.prototype
  const targets =
    'button:is(.button,.icon-button,.bare-icon,.metric,.location),.sidebar nav button,.view-switch button,.map-controls button,.sim-control button'
  function ripple(e: PointerEvent | KeyboardEvent) {
    if (!supportsRipple || !(e.target instanceof Element)) return
    const button = e.target.closest<HTMLButtonElement>(targets)
    if (!button || button.disabled) return
    const keys = e instanceof KeyboardEvent
    if (keys ? e.repeat || ![' ', 'Enter'].includes(e.key) : e.button !== 0) return
    const rect = button.getBoundingClientRect()
    const x = keys ? rect.width / 2 : e.clientX - rect.left
    const y = keys ? rect.height / 2 : e.clientY - rect.top
    const distance = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y))
    button.animate(
      [
        { clipPath: 'circle(0 at ' + x + 'px ' + y + 'px)', opacity: 0.32 },
        { clipPath: 'circle(' + distance + 'px at ' + x + 'px ' + y + 'px)', opacity: 0 },
      ],
      { pseudoElement: '::after', duration: 500, easing: 'cubic-bezier(.16,.75,.34,1)', id: 'aqua-ripple' },
    )
  }
  function reflect(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return
    const card = e.target.closest<HTMLElement>('button.metric,.button.primary')
    if (!card) return
    const rect = card.getBoundingClientRect()
    card.style.setProperty('--spot-x', e.clientX - rect.left + 'px')
    card.style.setProperty('--spot-y', e.clientY - rect.top + 'px')
  }
  document.addEventListener('pointerdown', ripple)
  document.addEventListener('keydown', ripple)
  document.addEventListener('pointermove', reflect)
  return () => {
    document.removeEventListener('pointerdown', ripple)
    document.removeEventListener('keydown', ripple)
    document.removeEventListener('pointermove', reflect)
    document
      .getAnimations()
      .filter((a) => a.id === 'aqua-ripple')
      .forEach((a) => a.cancel())
  }
}

export function DisplayProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(preferences)
  const [limited, setLimited] = useState(reduced.matches)
  const motion = prefs.motion && !limited
  useEffect(() => {
    const changed = () => setLimited(reduced.matches)
    reduced.addEventListener('change', changed)
    return () => reduced.removeEventListener('change', changed)
  }, [])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = prefs.cinema ? 'cinema' : 'atlas'
    root.dataset.motion = motion ? 'on' : 'off'
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', prefs.cinema ? '#07111F' : '#F3EDE0')
    try {
      localStorage.setItem(setting, JSON.stringify(prefs))
    } catch {
      /* Session-only preferences. */
    }
  }, [prefs, motion])
  useEffect(() => (motion ? attachEffects() : undefined), [motion])
  return (
    <Display.Provider
      value={{
        cinema: prefs.cinema,
        motion,
        limited,
        toggle: (key) => setPrefs((p) => ({ ...p, [key]: !p[key] })),
      }}
    >
      {children}
    </Display.Provider>
  )
}

export function DisplayControls() {
  const { cinema, motion, limited, toggle } = useContext(Display)
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(e: Event) {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      e.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open])
  return (
    <div ref={wrap} className="display-controls">
      <button
        ref={trigger}
        className="bare-icon display-trigger"
        aria-label="Display settings"
        title="Display settings"
        aria-expanded={open}
        aria-controls={open ? 'display-options' : undefined}
        onClick={() => setOpen(!open)}
      >
        <Sparkles size={18} />
      </button>
      {open && (
        <div
          className="display-options panel"
          id="display-options"
          role="group"
          aria-label="Display settings"
        >
          <strong>Display settings</strong>
          <button role="switch" aria-checked={cinema} onClick={() => toggle('cinema')}>
            <Clapperboard size={17} />
            Dark control mode
            <i />
          </button>
          <button role="switch" aria-checked={motion} disabled={limited} onClick={() => toggle('motion')}>
            <Waves size={17} />
            Motion effects
            <i />
          </button>
          {limited && <small>Your device has reduced motion enabled.</small>}
        </div>
      )}
    </div>
  )
}
