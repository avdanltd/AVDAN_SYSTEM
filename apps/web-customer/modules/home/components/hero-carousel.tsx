'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

import { bannerSrc } from '../lib/default-content'
import { useBannerHref } from '../hooks/use-banner-href'
import type { HeroSlide } from '../types'

const SLIDE_MS = 6000

/**
 * Admin-managed hero: 0 to 6 slides, crossfade with a slow image drift, autoplay about every six
 * seconds, paused by hover, focus, touch, the pause button or reduced-motion, with progress in the dots.
 */
export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const hrefFor = useBannerHref()
  const [index, setIndex] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [reduced, setReduced] = useState(false)
  const heroRef = useRef<HTMLElement>(null)
  const elapsed = useRef(0)
  const count = slides.length

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const go = useCallback(
    (next: number) => {
      elapsed.current = 0
      heroRef.current?.style.setProperty('--progress', '0')
      setIndex(((next % count) + count) % count)
    },
    [count],
  )

  const paused = userPaused || held || reduced || count < 2

  useEffect(() => {
    if (paused) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      elapsed.current += now - last
      last = now
      heroRef.current?.style.setProperty('--progress', String(Math.min(elapsed.current / SLIDE_MS, 1)))
      if (elapsed.current >= SLIDE_MS) {
        go(index + 1)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paused, index, go])

  if (count === 0) return null

  return (
    <section
      ref={heroRef}
      aria-label="Featured collections"
      aria-roledescription="carousel"
      className={`hero${paused ? ' paused' : ''}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onTouchStart={() => setHeld(true)}
      onTouchEnd={() => setHeld(false)}
    >
      {slides.map((s, i) => {
        const Title = i === 0 ? 'h1' : 'h2'
        return (
          <div
            key={s.id}
            className={`slide${i === index ? ' current' : ''}`}
            style={{ ['--base' as string]: s.colour }}
            inert={i !== index}
            aria-label={`${i + 1} of ${count}`}
            role="group"
            aria-roledescription="slide"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="heroart" src={bannerSrc(s.art)} alt="" fetchPriority={i === 0 ? 'high' : 'low'} />
            <div className="herocopy">
              <span className="kicker">{s.label}</span>
              <Title className="herotitle">
                {s.headline}
                <br />
                <em>{s.accent}</em>
              </Title>
              <p>{s.copy}</p>
              {s.button && (
                <Link href={hrefFor(s)} className="btn gold">
                  {s.button}
                </Link>
              )}
            </div>
          </div>
        )
      })}

      {count > 1 && (
        <>
          <div className="dots">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className="dot"
                aria-label={`Go to slide ${i + 1}`}
                aria-pressed={i === index}
                onClick={() => go(i)}
              >
                <i />
              </button>
            ))}
          </div>
          <div className="arrows">
            <button
              type="button"
              className="square pause"
              aria-label={userPaused ? 'Play carousel' : 'Pause carousel'}
              onClick={() => setUserPaused((v) => !v)}
            >
              {userPaused ? <Play size={17} strokeWidth={3} /> : <Pause size={17} strokeWidth={3} />}
            </button>
            <button type="button" className="square" aria-label="Previous slide" onClick={() => go(index - 1)}>
              <ChevronLeft size={20} />
            </button>
            <button type="button" className="square" aria-label="Next slide" onClick={() => go(index + 1)}>
              <ChevronRight size={20} />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
