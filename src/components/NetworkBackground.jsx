import { useEffect, useRef } from 'react'

export default function NetworkBackground() {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    let width = 0, height = 0, frame = 0, nodes = [], mouse = { x: -9999, y: -9999 }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth; height = window.innerHeight
      canvas.width = width * ratio; canvas.height = height * ratio
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      const count = Math.min(220, Math.max(90, Math.round((width * height) / 9000)))
      nodes = Array.from({ length: count }, () => {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - .5) * .68, vy: (Math.random() - .5) * .68,
          radius: Math.random() < .2 ? Math.random() * 4 + 3 : Math.random() * 1.8 + .7,
          phase: Math.random() * Math.PI * 2,
        }
      })
    }

    function draw() {
      context.clearRect(0, 0, width, height)
      const light = document.documentElement.dataset.theme === 'light'
        || Boolean(canvas.closest('.simple-login-page'))
      const maxDistance = width < 700 ? 135 : 178
      nodes.forEach((node, index) => {
        node.x += node.vx; node.y += node.vy
        if (node.x < -10) node.x = width + 10; if (node.x > width + 10) node.x = -10
        if (node.y < -10) node.y = height + 10; if (node.y > height + 10) node.y = -10
        const mouseDistance = Math.hypot(node.x - mouse.x, node.y - mouse.y)
        if (mouseDistance < 150) {
          node.x += (node.x - mouse.x) * .004; node.y += (node.y - mouse.y) * .004
        }
        const pulse = node.radius + Math.sin(performance.now() * .0012 + node.phase) * .18
        context.beginPath(); context.arc(node.x, node.y, pulse, 0, Math.PI * 2)
        context.fillStyle = light ? 'rgba(76,82,87,.88)' : 'rgba(88,185,255,.8)'; context.fill()
        for (let otherIndex = index + 1; otherIndex < nodes.length; otherIndex++) {
          const other = nodes[otherIndex], distance = Math.hypot(node.x - other.x, node.y - other.y)
          if (distance < maxDistance) {
            const opacity = (1 - distance / maxDistance) * (light ? .52 : .36)
            context.beginPath(); context.moveTo(node.x, node.y); context.lineTo(other.x, other.y)
            context.strokeStyle = light
              ? `rgba(104,111,117,${opacity})`
              : `rgba(72,174,235,${opacity})`
            context.lineWidth = .7; context.stroke()
          }
        }
        if (mouseDistance < 175) {
          context.beginPath(); context.moveTo(node.x, node.y); context.lineTo(mouse.x, mouse.y)
          context.strokeStyle = light
            ? `rgba(91,99,106,${(1 - mouseDistance / 175) * .48})`
            : `rgba(102,197,255,${(1 - mouseDistance / 175) * .35})`
          context.lineWidth = .8; context.stroke()
        }
      })
      frame = requestAnimationFrame(draw)
    }

    function move(event) { mouse = { x: event.clientX, y: event.clientY } }

    resize(); draw()
    window.addEventListener('resize', resize); window.addEventListener('mousemove', move)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('mousemove', move) }
  }, [])

  return <canvas ref={canvasRef} className="network-canvas" aria-hidden="true"/>
}

