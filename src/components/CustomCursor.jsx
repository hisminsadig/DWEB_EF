import { useEffect, useRef } from 'react'

export default function CustomCursor() {
  const cursorRef = useRef(null)

  useEffect(() => {
    const cursor = cursorRef.current
    const target = { x: -100, y: -100 }
    const current = { x: -100, y: -100 }
    const dotTarget = { x: 0, y: 0 }
    const dotCurrent = { x: 0, y: 0 }
    let started = false
    let frame

    const move = event => {
      if (started) {
        dotTarget.x = Math.max(-7, Math.min(7, (event.clientX - target.x) * .24))
        dotTarget.y = Math.max(-7, Math.min(7, (event.clientY - target.y) * .24))
      }
      target.x = event.clientX
      target.y = event.clientY
      if (!started) {
        current.x = target.x
        current.y = target.y
        started = true
      }
      cursor.classList.remove('hidden')
    }
    const leave = () => cursor.classList.add('hidden')
    const enter = () => cursor.classList.remove('hidden')
    const follow = () => {
      current.x += (target.x - current.x) * .16
      current.y += (target.y - current.y) * .16
      dotTarget.x *= .84
      dotTarget.y *= .84
      dotCurrent.x += (dotTarget.x - dotCurrent.x) * .28
      dotCurrent.y += (dotTarget.y - dotCurrent.y) * .28
      cursor.style.setProperty('--cursor-x', `${current.x}px`)
      cursor.style.setProperty('--cursor-y', `${current.y}px`)
      cursor.style.setProperty('--dot-x', `${dotCurrent.x}px`)
      cursor.style.setProperty('--dot-y', `${dotCurrent.y}px`)
      frame = requestAnimationFrame(follow)
    }

    follow()
    window.addEventListener('mousemove', move)
    document.addEventListener('mouseleave', leave)
    document.addEventListener('mouseenter', enter)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('mousemove', move)
      document.removeEventListener('mouseleave', leave)
      document.removeEventListener('mouseenter', enter)
    }
  }, [])

  return <span ref={cursorRef} className="login-cursor hidden" aria-hidden="true" />
}
