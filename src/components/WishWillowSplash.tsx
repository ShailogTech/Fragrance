'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import * as THREE from 'three'

type WillowState = 'initial' | 'opened' | 'broken'
type BoxFit = 'fill' | 'cover' | 'contain'
type RenderMode = 'pending' | 'webgl' | 'fallback'

const ASSETS = {
  frontImg: '/wish-willow/front.png',
  backImg: '/wish-willow/back.png',
  bottomImg: '/wish-willow/bottom.png',
  capImg: '/wish-willow/cap.png',
  willowStl: '/wish-willow/willow.stl',
  willowLeft: '/wish-willow/willow-left.png',
  willowRight: '/wish-willow/willow-right.png',
  breakSound: '/wish-willow/break.mp3',
} as const

const TRI_HEIGHT = Math.sqrt(3) / 2

/** Probe WebGL availability before creating Three.js WebGLRenderer so disabled GPUs never log errors. */
function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl =
      canvas.getContext('webgl2', { alpha: true, antialias: true }) ||
      canvas.getContext('webgl', { alpha: true, antialias: true }) ||
      canvas.getContext('experimental-webgl', { alpha: true, antialias: true })
    return Boolean(gl)
  } catch {
    return false
  }
}

/** Parse binary or ASCII STL buffer into a Three.js BufferGeometry. */
function parseSTL(buffer: ArrayBuffer): THREE.BufferGeometry {
  const isBinary = (() => {
    if (buffer.byteLength < 84) return false
    const view = new DataView(buffer)
    const nFaces = view.getUint32(80, true)
    if (84 + nFaces * 50 === buffer.byteLength) return true
    const head = new TextDecoder()
      .decode(new Uint8Array(buffer, 0, Math.min(5, buffer.byteLength)))
      .toLowerCase()
    return head !== 'solid'
  })()

  const geo = new THREE.BufferGeometry()

  if (isBinary) {
    const view = new DataView(buffer)
    const nFaces = view.getUint32(80, true)
    const positions = new Float32Array(nFaces * 9)
    const normals = new Float32Array(nFaces * 9)
    for (let f = 0; f < nFaces; f++) {
      const off = 84 + f * 50
      const nx = view.getFloat32(off, true)
      const ny = view.getFloat32(off + 4, true)
      const nz = view.getFloat32(off + 8, true)
      for (let v = 0; v < 3; v++) {
        const vo = off + 12 + v * 12
        const i = f * 9 + v * 3
        positions[i] = view.getFloat32(vo, true)
        positions[i + 1] = view.getFloat32(vo + 4, true)
        positions[i + 2] = view.getFloat32(vo + 8, true)
        normals[i] = nx
        normals[i + 1] = ny
        normals[i + 2] = nz
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    return geo
  }

  const text = new TextDecoder().decode(buffer)
  const positions: number[] = []
  const vertexRe = /vertex\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)/g
  let m: RegExpExecArray | null
  while ((m = vertexRe.exec(text)) !== null) {
    positions.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]))
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
  geo.computeVertexNormals()
  return geo
}

async function loadSTL(url: string): Promise<THREE.BufferGeometry> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to load STL (${res.status})`)
  const buf = await res.arrayBuffer()
  return parseSTL(buf)
}

function applyFit(tex: THREE.Texture, geoAspect: number, fit: BoxFit) {
  const img = tex.image as { width: number; height: number } | undefined
  const imgAspect = img ? img.width / (img.height || 1) : 1
  tex.matrixAutoUpdate = false
  if (fit === 'cover') {
    if (imgAspect > geoAspect) {
      tex.repeat.set(geoAspect / imgAspect, 1)
      tex.offset.set((1 - geoAspect / imgAspect) / 2, 0)
    } else {
      tex.repeat.set(1, imgAspect / geoAspect)
      tex.offset.set(0, (1 - imgAspect / geoAspect) / 2)
    }
  } else if (fit === 'contain') {
    if (imgAspect > geoAspect) {
      tex.repeat.set(1, geoAspect / imgAspect)
      tex.offset.set(0, (1 - geoAspect / imgAspect) / 2)
    } else {
      tex.repeat.set(imgAspect / geoAspect, 1)
      tex.offset.set((1 - imgAspect / geoAspect) / 2, 0)
    }
  } else {
    tex.repeat.set(1, 1)
    tex.offset.set(0, 0)
  }
  tex.updateMatrix()
}

interface SceneProps {
  state: WillowState
  boxFit?: BoxFit
  boxScale?: number
  willowColor?: string
  onBoxClick: () => void
  onWillowClick: () => void
  onWebGLError?: () => void
}

function WillowScene({
  state,
  boxFit = 'contain',
  boxScale = 1,
  willowColor = '#5c4033',
  onBoxClick,
  onWillowClick,
  onWebGLError,
}: SceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<WillowState>(state)
  const handlersRef = useRef({ onBoxClick, onWillowClick, onWebGLError })

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    handlersRef.current = { onBoxClick, onWillowClick, onWebGLError }
  }, [onBoxClick, onWillowClick, onWebGLError])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    if (!hasWebGLSupport()) {
      handlersRef.current.onWebGLError?.()
      return
    }

    let dead = false
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      handlersRef.current.onWebGLError?.()
      return
    }

    const disposables: Array<{ dispose?: () => void }> = []
    renderer.localClippingEnabled = true
    renderer.toneMapping = THREE.NoToneMapping
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.touchAction = 'none'
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(2.1, 2.25, 3.9)

    scene.add(new THREE.AmbientLight(0xffffff, 2.3))
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1)
    dirLight.position.set(10, 10, 5)
    scene.add(dirLight)

    const texLoader = new THREE.TextureLoader()

    const boxGroup = new THREE.Group()
    scene.add(boxGroup)

    const addFace = (
      geo: THREE.BufferGeometry,
      pos: [number, number, number],
      rot: [number, number, number],
      src: string,
      geoAspect: number,
    ) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x6a151b,
        roughness: 0.6,
        side: THREE.DoubleSide,
        transparent: true,
        alphaTest: 0.05,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(pos[0], pos[1], pos[2])
      mesh.rotation.set(rot[0], rot[1], rot[2])
      boxGroup.add(mesh)
      disposables.push(geo, mat)

      texLoader.load(src, (tex) => {
        if (dead) {
          tex.dispose()
          return
        }
        tex.colorSpace = THREE.SRGBColorSpace
        applyFit(tex, geoAspect, boxFit)
        mat.map = tex
        mat.color.set(0xffffff)
        mat.needsUpdate = true
        disposables.push(tex)
      })
    }

    addFace(
      new THREE.PlaneGeometry(4, 1),
      [0, TRI_HEIGHT / 6, 0.25],
      [-Math.PI / 6, 0, 0],
      ASSETS.frontImg,
      4,
    )
    addFace(
      new THREE.PlaneGeometry(4, 1),
      [0, TRI_HEIGHT / 6, -0.25],
      [Math.PI / 6, Math.PI, 0],
      ASSETS.backImg,
      4,
    )
    addFace(
      new THREE.PlaneGeometry(4, 1),
      [0, -TRI_HEIGHT / 3, 0],
      [Math.PI / 2, 0, 0],
      ASSETS.bottomImg,
      4,
    )
    addFace(
      new THREE.CircleGeometry(1 / Math.sqrt(3), 3, Math.PI / 2),
      [-2, 0, 0],
      [0, -Math.PI / 2, 0],
      ASSETS.capImg,
      1,
    )
    addFace(
      new THREE.CircleGeometry(1 / Math.sqrt(3), 3, Math.PI / 2),
      [2, 0, 0],
      [0, Math.PI / 2, 0],
      ASSETS.capImg,
      1,
    )

    const willowGroup = new THREE.Group()
    willowGroup.rotation.z = Math.PI / 2
    scene.add(willowGroup)

    const baseMatProps: THREE.MeshStandardMaterialParameters = {
      color: new THREE.Color(willowColor),
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide,
    }
    const intactMat = new THREE.MeshStandardMaterial(baseMatProps)
    const topMat = new THREE.MeshStandardMaterial(baseMatProps)
    const botMat = new THREE.MeshStandardMaterial(baseMatProps)

    const localClipTop = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const localClipBottom = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const clipTop = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const clipBottom = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

    const intactMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(
      new THREE.CylinderGeometry(0.15, 0.15, 3.5, 16),
      intactMat,
    )
    const topHalf = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(
      new THREE.CylinderGeometry(0.15, 0.15, 1.75, 16),
      topMat,
    )
    const bottomHalf = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(
      new THREE.CylinderGeometry(0.15, 0.15, 1.75, 16),
      botMat,
    )
    topHalf.position.y = 0.875
    bottomHalf.position.y = -0.875
    willowGroup.add(intactMesh, topHalf, bottomHalf)
    disposables.push(
      intactMat,
      topMat,
      botMat,
      intactMesh.geometry,
      topHalf.geometry,
      bottomHalf.geometry,
    )

    let usingStl = false
    loadSTL(ASSETS.willowStl)
      .then((geometry) => {
        if (dead) {
          geometry.dispose()
          return
        }
        geometry.center()
        geometry.computeBoundingBox()
        const size = new THREE.Vector3()
        geometry.boundingBox?.getSize(size)
        if (size.x > size.y && size.x > size.z) {
          geometry.rotateZ(Math.PI / 2)
        } else if (size.z > size.x && size.z > size.y) {
          geometry.rotateX(Math.PI / 2)
        }
        geometry.computeBoundingBox()
        geometry.boundingBox?.getSize(size)
        const s = 3.5 / (size.y || 1)
        geometry.scale(s, s, s)

        usingStl = true
        intactMesh.geometry = geometry
        topHalf.geometry = geometry
        bottomHalf.geometry = geometry
        topHalf.position.set(0, 0, 0)
        bottomHalf.position.set(0, 0, 0)
        topMat.clippingPlanes = [clipTop]
        botMat.clippingPlanes = [clipBottom]
        intactMat.needsUpdate = true
        topMat.needsUpdate = true
        botMat.needsUpdate = true
        disposables.push(geometry)
      })
      .catch(() => {
        // Keep cylinder fallback if STL fails to load
      })

    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const pointer = { x: 0, y: 0 }
    let downPos: { x: number; y: number } | null = null

    const setNdc = (ev: PointerEvent | MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.x = ((ev.clientX - rect.left) / (rect.width || 1)) * 2 - 1
      ndc.y = -((ev.clientY - rect.top) / (rect.height || 1)) * 2 + 1
    }

    const pick = (ev: PointerEvent | MouseEvent, group: THREE.Object3D) => {
      setNdc(ev)
      raycaster.setFromCamera(ndc, camera)
      return raycaster.intersectObject(group, true).length > 0
    }

    const onPointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((ev.clientX - rect.left) / (rect.width || 1)) * 2 - 1
      pointer.y = -((ev.clientY - rect.top) / (rect.height || 1)) * 2 + 1
      const st = stateRef.current
      const active = st === 'opened' || st === 'broken' ? willowGroup : boxGroup
      container.style.cursor = st !== 'broken' && pick(ev, active) ? 'pointer' : 'auto'
    }

    const onPointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY }
    }

    const onClick = (ev: MouseEvent) => {
      if (downPos && Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 8) return
      const st = stateRef.current
      if (st === 'initial' && pick(ev, boxGroup)) {
        handlersRef.current.onBoxClick()
      } else if (st === 'opened' && pick(ev, willowGroup)) {
        handlersRef.current.onWillowClick()
      }
    }

    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('click', onClick)

    let responsiveScale = 1
    const resize = () => {
      const w = container.clientWidth || 1
      const ht = container.clientHeight || 1
      renderer.setSize(w, ht, false)
      camera.aspect = w / ht
      camera.updateProjectionMatrix()
      const dist = camera.position.length() || 5
      const viewH = 2 * Math.tan((45 * Math.PI) / 360) * dist
      const viewW = viewH * camera.aspect
      responsiveScale = Math.min(1, viewW / 4.5)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)

    let raf = 0
    const animate = () => {
      if (dead) return
      raf = requestAnimationFrame(animate)

      const st = stateRef.current
      const finalScale = boxScale * responsiveScale
      boxGroup.scale.setScalar(finalScale)
      willowGroup.scale.setScalar(finalScale)

      boxGroup.visible = st === 'initial'
      willowGroup.visible = st === 'opened' || st === 'broken'

      const broken = st === 'broken'
      intactMesh.visible = !broken
      topHalf.visible = broken
      bottomHalf.visible = broken

      if (broken) {
        const startYTop = usingStl ? 0 : 0.875
        const startYBottom = usingStl ? 0 : -0.875
        topHalf.position.y = THREE.MathUtils.lerp(topHalf.position.y, startYTop + 1.5, 0.05)
        topHalf.position.x = THREE.MathUtils.lerp(topHalf.position.x, 0.8, 0.05)
        topHalf.rotation.z = THREE.MathUtils.lerp(topHalf.rotation.z, 0.6, 0.05)
        bottomHalf.position.y = THREE.MathUtils.lerp(
          bottomHalf.position.y,
          startYBottom - 1.5,
          0.05,
        )
        bottomHalf.position.x = THREE.MathUtils.lerp(bottomHalf.position.x, -0.8, 0.05)
        bottomHalf.rotation.z = THREE.MathUtils.lerp(bottomHalf.rotation.z, -0.6, 0.05)
        if (usingStl) {
          topHalf.updateMatrixWorld(true)
          bottomHalf.updateMatrixWorld(true)
          clipTop.copy(localClipTop).applyMatrix4(topHalf.matrixWorld)
          clipBottom.copy(localClipBottom).applyMatrix4(bottomHalf.matrixWorld)
        }
      }

      const radius = 5
      const baseTheta = 0.5
      const basePhi = 1.1
      const theta = baseTheta + pointer.x * Math.PI * 0.7
      let phi = basePhi - pointer.y * Math.PI * 0.3
      phi = Math.max(0.1, Math.min(Math.PI - 0.1, phi))
      const tx = radius * Math.sin(phi) * Math.sin(theta)
      const ty = radius * Math.cos(phi)
      const tz = radius * Math.sin(phi) * Math.cos(theta)

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, tx, 0.05)
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, ty, 0.05)
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, tz, 0.05)
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('click', onClick)
      container.style.cursor = 'auto'
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement)
      }
      disposables.forEach((d) => d.dispose?.())
      renderer.dispose()
    }
  }, [boxFit, boxScale, willowColor])

  return <div ref={containerRef} className="absolute inset-0 overflow-hidden" />
}

/**
 * Interactive CSS 3D + pre-rendered STL fallback when WebGL is disabled/unavailable.
 * Preserves the triangular prism gift box, pointer-parallax tilt, and breaking willow animation.
 */
function FallbackWillowScene({ state, onBoxClick, onWillowClick }: SceneProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const prismRef = useRef<HTMLDivElement>(null)
  const willowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }

    const onPointerMove = (ev: PointerEvent) => {
      const rect = stage.getBoundingClientRect()
      target.x = ((ev.clientX - rect.left) / (rect.width || 1)) * 2 - 1
      target.y = ((ev.clientY - rect.top) / (rect.height || 1)) * 2 - 1
    }

    const onPointerLeave = () => {
      target.x = 0
      target.y = 0
    }

    stage.addEventListener('pointermove', onPointerMove)
    stage.addEventListener('pointerleave', onPointerLeave)

    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      current.x += (target.x - current.x) * 0.08
      current.y += (target.y - current.y) * 0.08

      if (prismRef.current) {
        const rx = -22 - current.y * 22
        const ry = -26 + current.x * 48
        prismRef.current.style.transform = `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
      }
      if (willowRef.current) {
        const rx = -current.y * 16
        const ry = current.x * 24
        willowRef.current.style.transform = `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
      }
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  // Equilateral triangular prism dimensions (aspect 4:1 matching front/back/bottom PNGs)
  const L = 360
  const S = 90
  const H = S * TRI_HEIGHT
  const midY = -H / 6
  const botY = H / 3
  const halfS = S / 4
  const halfL = L / 2

  return (
    <div
      ref={stageRef}
      className="absolute inset-0 flex items-center justify-center overflow-hidden px-4"
    >
      {/* State 1: 3D Triangular Prism Gift Box */}
      {state === 'initial' && (
        <button
          type="button"
          onClick={onBoxClick}
          aria-label="Open the One Wish Willow gift box"
          className="group relative flex items-center justify-center cursor-pointer focus:outline-none py-16 px-8"
        >
          <div
            ref={prismRef}
            className="relative transition-transform duration-200 ease-out group-hover:scale-105 scale-[0.78] sm:scale-100"
            style={{
              width: L,
              height: H,
              transformStyle: 'preserve-3d',
              transform: 'perspective(950px) rotateX(-22deg) rotateY(-26deg)',
            }}
          >
            {/* Front face */}
            <div
              className="absolute left-0 top-1/2 overflow-hidden"
              style={{
                width: L,
                height: S,
                marginTop: -S / 2,
                backgroundColor: '#f7d560',
                transform: `translate3d(0, ${midY}px, ${halfS}px) rotateX(30deg)`,
                backfaceVisibility: 'visible',
              }}
            >
              <img
                src={ASSETS.frontImg}
                alt="One Wish Willow box front"
                className="h-full w-full object-cover select-none pointer-events-none"
                draggable={false}
              />
            </div>

            {/* Back face */}
            <div
              className="absolute left-0 top-1/2 overflow-hidden"
              style={{
                width: L,
                height: S,
                marginTop: -S / 2,
                backgroundColor: '#f7d560',
                transform: `translate3d(0, ${midY}px, ${-halfS}px) rotateY(180deg) rotateX(30deg)`,
                backfaceVisibility: 'visible',
              }}
            >
              <img
                src={ASSETS.backImg}
                alt="One Wish Willow box back"
                className="h-full w-full object-cover select-none pointer-events-none"
                draggable={false}
              />
            </div>

            {/* Bottom face */}
            <div
              className="absolute left-0 top-1/2 overflow-hidden"
              style={{
                width: L,
                height: S,
                marginTop: -S / 2,
                backgroundColor: '#6a151b',
                transform: `translate3d(0, ${botY}px, 0) rotateX(-90deg)`,
                backfaceVisibility: 'visible',
              }}
            >
              <img
                src={ASSETS.bottomImg}
                alt="One Wish Willow box bottom"
                className="h-full w-full object-cover select-none pointer-events-none"
                draggable={false}
              />
            </div>

            {/* Right triangular cap */}
            <div
              className="absolute top-1/2 left-1/2 overflow-hidden"
              style={{
                width: S,
                height: H,
                marginLeft: -S / 2,
                marginTop: -H / 2,
                clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
                backgroundColor: '#6a151b',
                transform: `translate3d(${halfL}px, ${midY}px, 0) rotateY(90deg)`,
                backfaceVisibility: 'visible',
              }}
            >
              <img
                src={ASSETS.capImg}
                alt=""
                className="w-full h-[122%] object-cover object-top select-none pointer-events-none"
                draggable={false}
              />
            </div>

            {/* Left triangular cap */}
            <div
              className="absolute top-1/2 left-1/2 overflow-hidden"
              style={{
                width: S,
                height: H,
                marginLeft: -S / 2,
                marginTop: -H / 2,
                clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
                backgroundColor: '#6a151b',
                transform: `translate3d(${-halfL}px, ${midY}px, 0) rotateY(-90deg)`,
                backfaceVisibility: 'visible',
              }}
            >
              <img
                src={ASSETS.capImg}
                alt=""
                className="w-full h-[122%] object-cover object-top select-none pointer-events-none"
                draggable={false}
              />
            </div>
          </div>

          {/* Ground shadow */}
          <div
            className="pointer-events-none absolute -bottom-2 h-6 w-64 rounded-full bg-black/15 blur-xl transition-all duration-300 group-hover:w-72 group-hover:bg-black/20"
          />
        </button>
      )}

      {/* State 2 & 3: 3D-rendered Wish Willow (intact -> splits into two flying halves) */}
      {(state === 'opened' || state === 'broken') && (
        <button
          type="button"
          onClick={state === 'opened' ? onWillowClick : undefined}
          disabled={state === 'broken'}
          aria-label="Make a wish and break the willow"
          className={`group relative flex items-center justify-center focus:outline-none ${
            state === 'opened' ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          <div
            ref={willowRef}
            className="relative w-[min(86vw,560px)] aspect-[800/220] transition-transform duration-200 ease-out"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Left half */}
            <img
              src={ASSETS.willowLeft}
              alt="Wish Willow left half"
              draggable={false}
              className={`absolute inset-0 h-full w-full object-contain select-none transition-all duration-[1400ms] ease-out drop-shadow-[0_14px_18px_rgba(61,28,0,0.22)] ${
                state === 'broken'
                  ? '-translate-x-16 sm:-translate-x-24 translate-y-6 -rotate-[30deg] opacity-90'
                  : 'group-hover:scale-[1.03]'
              }`}
            />

            {/* Right half */}
            <img
              src={ASSETS.willowRight}
              alt="Wish Willow right half"
              draggable={false}
              className={`absolute inset-0 h-full w-full object-contain select-none transition-all duration-[1400ms] ease-out drop-shadow-[0_14px_18px_rgba(61,28,0,0.22)] ${
                state === 'broken'
                  ? 'translate-x-16 sm:translate-x-24 -translate-y-6 rotate-[30deg] opacity-90'
                  : 'group-hover:scale-[1.03]'
              }`}
            />

            {/* Subtle middle spark hint before breaking */}
            {state === 'opened' && (
              <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-amber-400/20 blur-md animate-pulse group-hover:bg-amber-400/40" />
            )}

            {/* Crack spark burst on break */}
            {state === 'broken' && (
              <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                <span className="h-20 w-20 rounded-full bg-amber-300/60 blur-lg animate-ping" />
                <span className="absolute text-xs font-extrabold tracking-widest text-[#6a151b] uppercase animate-bounce">
                  Crack!
                </span>
              </span>
            )}
          </div>
        </button>
      )}
    </div>
  )
}

const BYPASSED_PREFIXES = ['/admin', '/invoice']
const emptySubscribe = () => () => {}

export default function WishWillowSplash() {
  const pathname = usePathname()
  const isBypassedRoute = BYPASSED_PREFIXES.some((prefix) => pathname?.startsWith(prefix))

  const detectedMode = useSyncExternalStore<RenderMode>(
    emptySubscribe,
    () => (hasWebGLSupport() ? 'webgl' : 'fallback'),
    () => 'pending',
  )
  const [webglFailed, setWebglFailed] = useState(false)
  const renderMode: RenderMode = webglFailed ? 'fallback' : detectedMode

  const [willowState, setWillowState] = useState<WillowState>('initial')
  const [isClosing, setIsClosing] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const willowStateRef = useRef<WillowState>('initial')
  const timersRef = useRef<number[]>([])

  useEffect(() => {
    willowStateRef.current = willowState
  }, [willowState])

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  const openSite = useCallback(() => {
    clearTimers()
    setIsClosing(true)
    const doneTimer = window.setTimeout(() => {
      setIsDone(true)
    }, 650)
    timersRef.current.push(doneTimer)
  }, [clearTimers])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  // Lock page scroll while the splash screen is active.
  useEffect(() => {
    if (isBypassedRoute || isDone) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isBypassedRoute, isDone])

  const handleBoxClick = useCallback(() => {
    if (willowStateRef.current !== 'initial') return
    willowStateRef.current = 'opened'
    setWillowState('opened')
  }, [])

  const handleWillowClick = useCallback(() => {
    if (willowStateRef.current !== 'opened') return
    willowStateRef.current = 'broken'
    setWillowState('broken')
    if (audioRef.current) {
      audioRef.current.currentTime = 0
      audioRef.current.play().catch(() => {
        // Ignore autoplay restriction errors
      })
    }
    const closeTimer = window.setTimeout(() => {
      openSite()
    }, 2200)
    timersRef.current.push(closeTimer)
  }, [openSite])

  if (isBypassedRoute || isDone) {
    return null
  }

  const promptText =
    willowState === 'initial'
      ? 'Click the box to open ;)'
      : willowState === 'opened'
        ? 'Make a wish and break the willow'
        : 'May your wish come true...'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Make a wish to enter Shri Fragrance"
      className={`fixed inset-0 z-[100] select-none transition-opacity duration-700 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #FFFDF6 0%, #FFF8E7 55%, #F5E6C8 100%)',
      }}
    >
      <audio ref={audioRef} src={ASSETS.breakSound} preload="auto" />

      {renderMode === 'webgl' && (
        <WillowScene
          state={willowState}
          boxFit="contain"
          boxScale={1}
          willowColor="#5c4033"
          onBoxClick={handleBoxClick}
          onWillowClick={handleWillowClick}
          onWebGLError={() => setWebglFailed(true)}
        />
      )}

      {renderMode === 'fallback' && (
        <FallbackWillowScene
          state={willowState}
          onBoxClick={handleBoxClick}
          onWillowClick={handleWillowClick}
        />
      )}

      {/* Animated prompt header */}
      <div className="pointer-events-none absolute inset-x-0 top-[8%] z-20 flex flex-col items-center px-4 text-center">
        <p
          key={willowState}
          className="rounded-full bg-[#FFF8E7]/85 px-5 py-1.5 text-base sm:text-lg font-medium tracking-wide text-[#2b1810] backdrop-blur-sm transition-all duration-400 animate-in fade-in slide-in-from-top-3"
        >
          {promptText}
        </p>
      </div>

      {/* Subtle brand footer & skip option */}
      <div className="absolute inset-x-0 bottom-6 z-10 flex items-center justify-between px-6 sm:px-10">
        <div className="pointer-events-none flex items-center gap-2.5 opacity-80">
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-09-09_at_11.48.19_AM_02f77946.png"
            alt="Shri Fragrance"
            width={28}
            height={28}
            className="object-contain"
          />
          <span className="text-xs font-semibold tracking-[0.18em] text-[#5C1A1A] uppercase">
            Shri Fragrance
          </span>
        </div>

        <button
          type="button"
          onClick={openSite}
          className="rounded-full border border-[#C5972E]/35 bg-white/70 px-4 py-1.5 text-xs font-medium text-[#5C1A1A] backdrop-blur-sm transition hover:bg-[#C5972E]/15 hover:border-[#C5972E]/60 cursor-pointer"
        >
          Skip →
        </button>
      </div>
    </div>
  )
}
