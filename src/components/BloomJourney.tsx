'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'

const chapters = [
  { label: '01 / The first note', title: 'From a', accent: 'flower.', description: 'Jasmine in bloom. A familiar fragrance, a little moment of wonder.' },
  { label: '02 / The agarbathi', title: 'Into a', accent: 'ritual.', description: 'Find your favourite Shri agarbathi. A single stick, ready for the moment you make your own.' },
  { label: '03 / The spark', title: 'Light a', accent: 'moment.', description: 'Light the tip carefully, then gently extinguish the flame. Place it in a heat-safe holder.' },
  { label: '04 / The fragrance', title: 'Let it', accent: 'linger.', description: 'A fragrant ribbon drifts through your space. Follow the scent, discover your next favourite.' },
] as const
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { x = clamp(x); return x*x*(3-2*x) }
const DESKTOP_PATH = 'M 76 51 C 88 33, 58 27, 47 47 C 33 65, 13 69, 25 51 C 34 38, 67 33, 76 53'
const MOBILE_PATH = 'M 70 68 C 87 58, 47 54, 36 67 C 17 76, 25 77, 45 68 C 65 58, 75 55, 68 67'

/** Reversible scroll-linked story: no idle animation loop or external runtime. */
export function BloomJourney() {
  const journeyRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const trailRef = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const journey = journeyRef.current, stage = stageRef.current, beyond = trailRef.current
    if (!journey || !stage || !beyond) return
    const main = journey.closest('main')
    if (!main) return
    const select = <T extends Element>(selector: string) => stage.querySelector<T>(selector)!
    const guide = select<SVGPathElement>('.scent-guide')
    const pack = select<HTMLElement>('.scent-float'), halo = select<HTMLElement>('.scent-halo')
    const flower = select<SVGSVGElement>('.flower-art'), box = select<HTMLElement>('.pack-shape')
    const stick = select<SVGSVGElement>('.stick-art')
    const flame = select<SVGGElement>('#spark-flame'), ember = select<SVGGElement>('#spark-ember')
    const holder = select<SVGGElement>('#bathi-holder')
    const copies = Array.from(stage.querySelectorAll<HTMLElement>('.scent-copy'))
    const backgrounds = Array.from(stage.querySelectorAll<HTMLElement>('.scent-bg'))
    const steps = Array.from(stage.querySelectorAll<HTMLElement>('.scent-steps i'))
    const petals = Array.from(stage.querySelectorAll<HTMLElement>('.petal'))
    const threads = Array.from(stage.querySelectorAll<SVGPathElement>('.scent-ribbon,.scent-thread,.scent-thread2'))
    const smokePaths = Array.from(stage.querySelectorAll<SVGPathElement>('.scent-smoke path'))
    const trailPaths = Array.from(beyond.querySelectorAll<SVGPathElement>('path'))
    const label = select<HTMLElement>('.scent-label')
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let previousProgress = -1
    const render = () => {
      frame = 0
      if (motion.matches) { beyond.style.display = 'none'; return }
      const sr = stage.getBoundingClientRect(), jr = journey.getBoundingClientRect()
      const H = stage.clientHeight, W = stage.clientWidth, mobile = W <= 768
      const header = parseFloat(getComputedStyle(stage).top) || 0
      if (!H || !W) return
      const v = clamp((header - jr.top) / Math.max(1,journey.offsetHeight - H))
      const pd = mobile ? MOBILE_PATH : DESKTOP_PATH
      if (guide.getAttribute('d') !== pd) guide.setAttribute('d',pd)
      // Only recompute the art when its position changes or it is in view.
      if (v !== previousProgress || (jr.bottom >= header && jr.top <= innerHeight)) {
        previousProgress = v
        const L = guide.getTotalLength()
        const point = (q: number) => guide.getPointAtLength(clamp(q)*L)
        const p = point(v), prev = point(v-.015), next = point(v+.015)
        const x=p.x*W/100, y=p.y*H/100, rotation=Math.max(-11,Math.min(11,(next.x-prev.x)*2.2))
        pack.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${rotation}deg)`
        halo.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
        const bloom=1-smooth((v-.19)/.13),pkg=smooth((v-.15)/.13)*(1-smooth((v-.46)/.15)),inc=smooth((v-.39)/.15)
        flower.style.opacity=String(bloom); flower.style.transform=`scale(${.78+bloom*.23}) rotate(${v*35}deg)`
        box.style.opacity=String(pkg); box.style.transform=`translateX(${-32*inc}%) scale(${.84+pkg*.16}) rotate(${-8*inc}deg)`
        stick.style.opacity=String(inc); stick.style.transform=`translate(${(1-inc)*25}%,${(1-inc)*6}%) scale(${.7+inc*.3})`
        holder.style.opacity=String(smooth((v-.47)/.10))
        const ignition=smooth((v-.52)/.075)*(1-smooth((v-.65)/.085)),glow=smooth((v-.55)/.08),spread=smooth((v-.66)/.33)
        flame.style.opacity=String(ignition); ember.style.opacity=String(glow)
        backgrounds[1].style.opacity=String(smooth((v-.21)/.12))
        backgrounds[2].style.opacity=String(smooth((v-.47)/.12))
        backgrounds[3].style.opacity=String(smooth((v-.72)/.15))
        const weights=[1-smooth((v-.20)/.07),smooth((v-.25)/.08)*(1-smooth((v-.47)/.06)),smooth((v-.51)/.07)*(1-smooth((v-.72)/.06)),smooth((v-.76)/.08)]
        copies.forEach((n,i)=>{n.style.opacity=String(weights[i]);n.style.transform=`translateY(${(1-weights[i])*17}px)`})
        const chapter=v<.25?0:v<.51?1:v<.76?2:3
        stage.dataset.chapter=String(chapter+1)
        stage.dataset.progress=v.toFixed(3)
        label.textContent=chapters[chapter].label
        steps.forEach((n,i)=>n.classList.toggle('active',i===chapter))
        const start=Math.max(0,v-.28)
        const points=Array.from({length:25},(_,i)=>point(start+(v-start)*i/24))
        threads.forEach((el,i)=>{
          const k=i===0?0:i===1?-1:1
          el.setAttribute('d',points.map((q,j)=>(j?'L':'M')+q.x.toFixed(2)+' '+(q.y+k*Math.sin(j/24*Math.PI)).toFixed(2)).join(' '))
          el.style.opacity=String((1-spread)*[.24,.72,.55][i])
        })
        petals.forEach((el,i)=>{
          const t=v-(i+1)*.025, q=point(t)
          el.style.opacity=String(t<0?0:(1-smooth((v-.23)/.20))*(.86-i*.065))
          el.style.transform=`translate3d(${q.x*W/100+Math.sin(v*17+i)*9}px,${q.y*H/100+Math.cos(v*13+i)*12}px,0) rotate(${i*62+v*240}deg) scale(${.5+i%4*.1})`
        })
        const matrix=stick.getScreenCTM()
        if(matrix){
          const tip=stick.createSVGPoint();tip.x=150;tip.y=64
          const tp=tip.matrixTransform(matrix),sx=(tp.x-sr.left)*1000/W,sy=(tp.y-sr.top)*600/H
          smokePaths.forEach((el,i)=>{
            const k=(i-1.5)*11,ex=sx+(mobile?-350:-520),ey=sy-160
            el.setAttribute('d',`M ${sx} ${sy} C ${sx+28+k} ${sy-35} ${sx-72+k} ${sy-56} ${sx-20+k} ${sy-93} S ${sx+90+k} ${sy-155} ${sx-50+k} ${sy-190} S ${ex+120+k} ${ey-115} ${ex+k} ${ey-15} S ${ex-70+k} ${ey+115} ${ex-240+k} ${ey+80}`)
            el.style.strokeDashoffset=(1-spread).toFixed(4)
            el.style.opacity=String((i===0?.20:i===1?.62:.31)*glow)
          })
        }
      }
      // Aroma flows beyond the pinned sequence along the remaining homepage.
      const top=journey.offsetTop+journey.offsetHeight-Math.min(110,H*.12)
      const remain=Math.max(0,main.scrollHeight-top)
      if (remain>0) {
        beyond.style.display='block'; beyond.style.top=top+'px'; beyond.style.height=remain+'px'
        const global=clamp((window.scrollY+innerHeight*.75-(main.getBoundingClientRect().top+scrollY+top))/Math.max(1,remain*.94))
        trailPaths.forEach(e=>e.style.strokeDashoffset=String(1-global))
        beyond.style.opacity=String(smooth((global+.005)/.04))
        beyond.dataset.progress=global.toFixed(3)
      } else beyond.style.display='none'
    }
    const schedule = () => { if (!frame) frame=requestAnimationFrame(render) }
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',schedule)
    motion.addEventListener('change',schedule)
    const resize = new ResizeObserver(schedule); resize.observe(stage); resize.observe(main)
    schedule()
    return () => {
      cancelAnimationFrame(frame); resize.disconnect()
      window.removeEventListener('scroll',schedule); window.removeEventListener('resize',schedule)
      motion.removeEventListener('change',schedule)
    }
  },[])
  return (
    <>
      <section ref={journeyRef} className="scent-journey" id="scent-journey" aria-label="A journey through fragrance">
        <div ref={stageRef} className="scent-stage" aria-hidden="true">
          <div className="scent-bg one"/><div className="scent-bg two"/><div className="scent-bg three"/><div className="scent-bg four"/>
          <div className="scent-number">THE SCENT JOURNEY / 01–04</div><div className="scent-instruction">SCROLL TO FOLLOW THE FRAGRANCE</div>
          {chapters.map((c,i)=><div className={`scent-copy s${i+1}`} key={c.label}><div className="bloom-eyebrow">{c.label}</div><h2>{c.title} <em>{c.accent}</em></h2><p>{c.description}</p></div>)}
          <svg className="scent-track" viewBox="0 0 100 100" preserveAspectRatio="none"><path className="scent-guide" d={DESKTOP_PATH}/><path className="scent-ribbon"/><path className="scent-thread"/><path className="scent-thread2"/></svg>
          <div className="scent-halo"/><svg className="scent-smoke" viewBox="0 0 1000 600" preserveAspectRatio="none"><path className="veil" pathLength="1"/><path className="wisp" pathLength="1"/><path className="wisp-alt" pathLength="1"/><path className="wisp-alt" pathLength="1"/></svg>
          <div className="scent-float">
<svg className="flower-art" viewBox="0 0 300 300" aria-hidden="true">
<defs><radialGradient id="petalShade" cx=".47" cy=".8" r=".8"><stop stopColor="#e1c79c"/><stop offset=".40" stopColor="#fff5d9"/><stop offset=".78" stopColor="#fffbee"/><stop offset="1" stopColor="#e9ddc0"/></radialGradient><linearGradient id="leafShade" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#91a46b"/><stop offset="1" stopColor="#314f38"/></linearGradient><radialGradient id="centerShade"><stop stopColor="#ffd67b"/><stop offset="1" stopColor="#b68832"/></radialGradient></defs>
<path d="M145 167 Q136 220 94 267" stroke="#708050" strokeWidth="5" fill="none" strokeLinecap="round"/>
<path d="M137 213 Q55 191 42 225 Q72 257 137 213Z" fill="url(#leafShade)"/><path d="M127 231 Q184 187 214 207 Q194 250 127 231Z" fill="url(#leafShade)"/>
<path d="M46 225Q92 228 137 213 M133 231Q178 218 206 208" fill="none" stroke="#d4d5a4" strokeWidth="1.5" opacity=".65"/>
<g transform="translate(150 138)"><path transform="rotate(0)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#e7d4ad" strokeWidth="1.2"/><path transform="rotate(72)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#e7d4ad" strokeWidth="1.2"/><path transform="rotate(144)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#e7d4ad" strokeWidth="1.2"/><path transform="rotate(216)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#e7d4ad" strokeWidth="1.2"/><path transform="rotate(288)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#e7d4ad" strokeWidth="1.2"/><path transform="rotate(36) scale(.53)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#f6e9cc" strokeWidth="1.3"/><path transform="rotate(108) scale(.53)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#f6e9cc" strokeWidth="1.3"/><path transform="rotate(180) scale(.53)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#f6e9cc" strokeWidth="1.3"/><path transform="rotate(252) scale(.53)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#f6e9cc" strokeWidth="1.3"/><path transform="rotate(324) scale(.53)" d="M-8 12 C-39 -4 -72 -40 -60 -75 C-53 -104 -24 -122 5 -103 C39 -80 42 -40 14 5 Q1 19 -8 12Z" fill="url(#petalShade)" stroke="#f6e9cc" strokeWidth="1.3"/><circle r="12" fill="url(#centerShade)"/><circle cx="-2" cy="-3" r="4" fill="#ffe8a1"/></g></svg>
            <div className="pack-shape"><Image src="/images/products/jasmine-02-photoshoot.jpg" alt="" width={1600} height={1600} sizes="300px"/></div>
<svg className="stick-art" viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="bathiBody" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#30231d"/><stop offset=".47" stopColor="#705141"/><stop offset=".78" stopColor="#3e2c24"/><stop offset="1" stopColor="#201816"/></linearGradient><radialGradient id="emberGlow"><stop stopColor="#fff5a4"/><stop offset=".32" stopColor="#f9b13d"/><stop offset="1" stopColor="#e27731" stopOpacity="0"/></radialGradient><linearGradient id="flameShade" x1="0" y1="1" x2="0" y2="0"><stop stopColor="#f8bb51"/><stop offset=".55" stopColor="#ed7f33"/><stop offset="1" stopColor="#fff4bc"/></linearGradient></defs><ellipse cx="150" cy="259" rx="77" ry="10" fill="#24130d" opacity=".3"/><g id="bathi-holder"><ellipse cx="150" cy="248" rx="57" ry="12" fill="#8d633c"/><ellipse cx="150" cy="244" rx="57" ry="12" fill="#d1a869" stroke="#f0d6a1" strokeWidth="1"/><path d="M116 244 Q150 252 183 244" fill="none" stroke="#9a744b" strokeWidth="1.5"/><ellipse cx="150" cy="243" rx="8" ry="3" fill="#5d452d"/></g><rect x="147" y="63" width="6" height="158" rx="3" fill="url(#bathiBody)"/><path d="M150 219V244" stroke="#c5a476" strokeWidth="4" strokeLinecap="round"/><g id="spark-ember" opacity="0"><circle cx="150" cy="64" r="23" fill="url(#emberGlow)" opacity=".72"/><circle cx="150" cy="64" r="4" fill="#ffbf58"/><circle cx="150" cy="63" r="1.8" fill="#fff7be"/></g><g id="spark-flame" opacity="0"><path d="M150 65 C132 58 136 46 148 22 C148 38 162 39 164 49 C167 59 159 65 150 65Z" fill="url(#flameShade)"/><path d="M150 63 C144 59 144 54 152 44 C151 51 158 56 154 61Z" fill="#fff7d0"/></g></svg>
          </div>
          <div className="scent-petals">{Array.from({length:9},(_,i)=><i key={i} className="petal"/>)}</div>
          <div className="scent-caption"><span className="scent-label">01 / The first note</span><div className="scent-steps">{chapters.map((c,i)=><i key={c.label} className={i===0?'active':''}/>)}</div><span className="scent-scroll">↓</span></div>
        </div>
        <ol className="scent-summary">
          {chapters.map(c=><li key={c.label}><b>{c.label}</b><h3>{c.title} {c.accent}</h3><p>{c.description}</p></li>)}
        </ol>
      </section>
      <svg className="bloom-fragrance-trail" ref={trailRef} viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true"><path className="ribbon" pathLength="1" d="M76 0 C95 45 99 82 69 111 S8 176 7 235 S95 334 93 402 S2 480 9 555 S91 650 95 729 S29 832 14 905 S70 980 78 1000"/><path className="fine" pathLength="1" d="M76 0 C95 45 99 82 69 111 S8 176 7 235 S95 334 93 402 S2 480 9 555 S91 650 95 729 S29 832 14 905 S70 980 78 1000"/><path className="fine2" pathLength="1" d="M78 0 C96 50 95 94 73 130 S11 182 10 250 S98 338 91 410 S5 492 12 570 S98 655 92 749 S29 843 18 911 S75 982 81 1000"/></svg>
    </>
  )
}
