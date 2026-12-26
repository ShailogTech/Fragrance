'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FastForward,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'

const AUDIO_SRC = '/audio/founders-journey.mp3'
// Known up front so nobody downloads a 45 MB file just to read its length.
const AUDIO_SECONDS = 1133

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`

// 3D Raymarched Sacred Audio Orb + Volumetric Harmonic Waves in GLSL
const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_bass;
  uniform float u_mid;
  uniform float u_treble;
  uniform float u_energy;
  uniform float u_playing;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float mapScene(vec3 p) {
    vec3 q = p;
    q.xz *= rot2(u_time * 0.35 + u_bass * 0.45);
    q.xy *= rot2(u_time * 0.22);

    // 3D harmonic displacement driven by live audio frequencies
    float wave1 = sin(q.x * 4.2 + u_time * 2.4) * cos(q.y * 4.2 - u_time * 1.9) * sin(q.z * 4.2 + u_time * 1.5);
    float wave2 = sin(length(q.xy) * 8.0 - u_time * 3.8) * 0.5;
    float disp = wave1 * (0.06 + u_bass * 0.24) + wave2 * (0.02 + u_treble * 0.09);

    float coreRadius = 0.88 + u_bass * 0.18 + sin(u_time * 1.6) * 0.025;
    float core = length(q) - coreRadius + disp;

    // Orbiting sacred torus rings
    vec3 r1 = p;
    r1.xz *= rot2(u_time * 0.55);
    r1.yz *= rot2(0.55 + u_mid * 0.35);
    vec2 t1 = vec2(length(r1.xz) - (1.36 + u_mid * 0.16), r1.y);
    float ring1 = length(t1) - (0.032 + u_treble * 0.028);

    vec3 r2 = p;
    r2.xy *= rot2(-u_time * 0.42);
    r2.xz *= rot2(1.05 - u_bass * 0.25);
    vec2 t2 = vec2(length(r2.xz) - (1.54 + u_bass * 0.14), r2.y);
    float ring2 = length(t2) - (0.024 + u_mid * 0.022);

    float rings = min(ring1, ring2);
    return smin(core, rings, 0.16);
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.0025, 0.0);
    return normalize(vec3(
      mapScene(p + e.xyy) - mapScene(p - e.xyy),
      mapScene(p + e.yxy) - mapScene(p - e.yxy),
      mapScene(p + e.yyx) - mapScene(p - e.yyx)
    ));
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Deep maroon sanctuary backdrop with subtle animated aura
    vec3 bgDark = vec3(0.14, 0.02, 0.045);
    vec3 bgMaroon = vec3(0.37, 0.07, 0.11);
    float radial = length(uv);
    vec3 col = mix(bgMaroon, bgDark, smoothstep(0.1, 1.15, radial));

    // Subtle 3D radial frequency halo in background
    float halo = exp(-radial * (2.6 - u_energy * 0.9)) * (0.28 + u_energy * 0.65);
    col += vec3(0.84, 0.66, 0.30) * halo * 0.45;

    // Raymarching setup
    vec3 ro = vec3(0.0, 0.0, 3.35);
    vec3 rd = normalize(vec3(uv, -1.65));

    float t = 0.0;
    float d = 0.0;
    float glow = 0.0;
    bool hit = false;

    for (int i = 0; i < 64; i++) {
      vec3 p = ro + rd * t;
      d = mapScene(p);
      glow += exp(-max(d, 0.0) * 5.0) * (0.015 + u_energy * 0.032);
      if (d < 0.002) {
        hit = true;
        break;
      }
      if (t > 6.5) break;
      t += d * 0.78;
    }

    vec3 gold = vec3(0.92, 0.75, 0.36);
    vec3 saffron = vec3(0.86, 0.45, 0.16);
    vec3 ivory = vec3(0.99, 0.96, 0.90);

    if (hit) {
      vec3 p = ro + rd * t;
      vec3 n = calcNormal(p);
      vec3 viewDir = normalize(ro - p);

      vec3 light1 = normalize(vec3(1.6, 1.8, 2.2));
      vec3 light2 = normalize(vec3(-2.0, -1.2, 1.4));

      float diff1 = max(dot(n, light1), 0.0);
      float diff2 = max(dot(n, light2), 0.0);
      float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);

      vec3 halfVec = normalize(light1 + viewDir);
      float spec = pow(max(dot(n, halfVec), 0.0), 36.0);

      // Surface shading: rich maroon core + molten gold highlights
      float pulse = 0.5 + 0.5 * sin(length(p) * 8.0 - u_time * 3.0);
      vec3 baseTone = mix(vec3(0.32, 0.04, 0.08), saffron, pulse * (0.35 + u_mid * 0.55));
      vec3 surf = baseTone * (0.35 + diff1 * 0.85) + gold * diff2 * 0.35;
      surf += gold * fresnel * (0.85 + u_treble * 0.9);
      surf += ivory * spec * (0.65 + u_energy * 0.6);

      col = mix(col, surf, 0.96);
    }

    // Add volumetric golden glow
    col += mix(saffron, gold, 0.6 + 0.4 * u_playing) * glow;

    // Gentle vignette
    col *= smoothstep(1.45, 0.25, radial);
    gl_FragColor = vec4(col, 1.0);
  }
`

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function FoundersJourneyAudioPlayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceConnectedRef = useRef(false)
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(AUDIO_SECONDS)
  const [playbackRate, setPlaybackRate] = useState<number>(1)
  const [muted, setMuted] = useState(false)
  const [showVisual, setShowVisual] = useState(false)
  const [audioError, setAudioError] = useState<string | null>(null)

  const isPlayingRef = useRef(false)
  useEffect(() => {
    isPlayingRef.current = isPlaying
  }, [isPlaying])

  const ensureAudioGraph = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return
    if (typeof window === 'undefined') return
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextCtor) return

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContextCtor()
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => {})
    }
    if (!analyserRef.current) {
      const analyser = audioCtxRef.current.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.8
      analyserRef.current = analyser
      freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
    }
    if (!sourceConnectedRef.current && audioCtxRef.current && analyserRef.current) {
      try {
        const source = audioCtxRef.current.createMediaElementSource(audio)
        source.connect(analyserRef.current)
        analyserRef.current.connect(audioCtxRef.current.destination)
        sourceConnectedRef.current = true
      } catch {
        // Already connected or unsupported
      }
    }
  }, [])

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return
    setAudioError(null)
    if (audio.paused) {
      await ensureAudioGraph()
      try {
        await audio.play()
        setIsPlaying(true)
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setShowVisual(true)
      } catch {
        setAudioError('Unable to start audio playback. Please try again.')
        setIsPlaying(false)
      }
    } else {
      audio.pause()
      setIsPlaying(false)
    }
  }, [ensureAudioGraph])

  const seekBy = useCallback((deltaSeconds: number) => {
    const audio = audioRef.current
    if (!audio) return
    const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration
    const next = Math.max(0, Math.min(maxDur || Number.MAX_SAFE_INTEGER, audio.currentTime + deltaSeconds))
    audio.currentTime = next
    setCurrentTime(next)
  }, [duration])

  const handleSeek = useCallback((nextTime: number) => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = nextTime
    setCurrentTime(nextTime)
  }, [])

  const cycleSpeed = useCallback(() => {
    const speeds = [1, 1.25, 1.5, 2]
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length]
    setPlaybackRate(next)
    if (audioRef.current) audioRef.current.playbackRate = next
  }, [playbackRate])

  const toggleMute = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    const nextMuted = !muted
    audio.muted = nextMuted
    setMuted(nextMuted)
  }, [muted])

  // The moving visual starts with the first play and stops drawing on pause.
  useEffect(() => {
    if (!showVisual || !isPlaying) return
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl', { antialias: true, powerPreference: 'high-performance' })
    let rafId = 0
    let disposed = false

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
    }

    const startTime = performance.now()
    let smoothBass = 0
    let smoothMid = 0
    let smoothTreble = 0
    let smoothPlaying = 0

    const sampleAudio = (elapsed: number) => {
      const analyser = analyserRef.current
      const buf = freqDataRef.current
      let rawBass = 0
      let rawMid = 0
      let rawTreble = 0

      if (analyser && buf && isPlayingRef.current) {
        analyser.getByteFrequencyData(buf)
        const len = buf.length
        const bassEnd = Math.max(1, Math.floor(len * 0.12))
        const midEnd = Math.max(bassEnd + 1, Math.floor(len * 0.45))

        let bSum = 0
        for (let i = 0; i < bassEnd; i++) bSum += buf[i]
        rawBass = bSum / (bassEnd * 255)

        let mSum = 0
        for (let i = bassEnd; i < midEnd; i++) mSum += buf[i]
        rawMid = mSum / ((midEnd - bassEnd) * 255)

        let tSum = 0
        for (let i = midEnd; i < len; i++) tSum += buf[i]
        rawTreble = tSum / (Math.max(1, len - midEnd) * 255)

        // Subtle fallback pulse if browser CORS/codec returns zeroed analyser bins
        if (rawBass + rawMid + rawTreble < 0.005) {
          rawBass = 0.28 + 0.18 * Math.sin(elapsed * 4.2)
          rawMid = 0.22 + 0.14 * Math.cos(elapsed * 3.1)
          rawTreble = 0.18 + 0.12 * Math.sin(elapsed * 6.3)
        }
      } else {
        rawBass = 0.06 + 0.03 * Math.sin(elapsed * 1.4)
        rawMid = 0.05 + 0.02 * Math.cos(elapsed * 1.1)
        rawTreble = 0.04 + 0.02 * Math.sin(elapsed * 1.9)
      }

      smoothBass += (rawBass - smoothBass) * 0.18
      smoothMid += (rawMid - smoothMid) * 0.18
      smoothTreble += (rawTreble - smoothTreble) * 0.18
      const targetPlay = isPlayingRef.current ? 1 : 0
      smoothPlaying += (targetPlay - smoothPlaying) * 0.1
    }

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
      const program = gl.createProgram()

      if (vs && fs && program) {
        gl.attachShader(program, vs)
        gl.attachShader(program, fs)
        gl.linkProgram(program)

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.useProgram(program)
          const posLoc = gl.getAttribLocation(program, 'a_position')
          const buffer = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW,
          )
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          const uRes = gl.getUniformLocation(program, 'u_resolution')
          const uTime = gl.getUniformLocation(program, 'u_time')
          const uBass = gl.getUniformLocation(program, 'u_bass')
          const uMid = gl.getUniformLocation(program, 'u_mid')
          const uTreble = gl.getUniformLocation(program, 'u_treble')
          const uEnergy = gl.getUniformLocation(program, 'u_energy')
          const uPlaying = gl.getUniformLocation(program, 'u_playing')

          const render = () => {
            if (disposed) return
            resize()
            const elapsed = (performance.now() - startTime) * 0.001
            sampleAudio(elapsed)
            const energy = smoothBass * 0.5 + smoothMid * 0.3 + smoothTreble * 0.2

            gl.viewport(0, 0, canvas.width, canvas.height)
            gl.uniform2f(uRes, canvas.width, canvas.height)
            gl.uniform1f(uTime, elapsed)
            gl.uniform1f(uBass, smoothBass)
            gl.uniform1f(uMid, smoothMid)
            gl.uniform1f(uTreble, smoothTreble)
            gl.uniform1f(uEnergy, energy)
            gl.uniform1f(uPlaying, smoothPlaying)
            gl.drawArrays(gl.TRIANGLES, 0, 6)

            rafId = requestAnimationFrame(render)
          }

          rafId = requestAnimationFrame(render)
          return () => {
            disposed = true
            cancelAnimationFrame(rafId)
            gl.deleteProgram(program)
            gl.deleteShader(vs)
            gl.deleteShader(fs)
            gl.deleteBuffer(buffer)
          }
        }
      }
    }

    // 2D Canvas fallback if WebGL is unavailable
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) return
    const renderFallback = () => {
      if (disposed) return
      resize()
      const elapsed = (performance.now() - startTime) * 0.001
      sampleAudio(elapsed)
      const w = canvas.width
      const h = canvas.height
      const cx = w / 2
      const cy = h / 2
      const baseR = Math.min(w, h) * (0.24 + smoothBass * 0.1)

      ctx2d.fillStyle = '#2B060D'
      ctx2d.fillRect(0, 0, w, h)
      const grad = ctx2d.createRadialGradient(cx, cy, baseR * 0.15, cx, cy, baseR * 1.9)
      grad.addColorStop(0, 'rgba(229, 193, 108, 0.9)')
      grad.addColorStop(0.5, 'rgba(138, 36, 48, 0.65)')
      grad.addColorStop(1, 'rgba(43, 6, 13, 0)')
      ctx2d.fillStyle = grad
      ctx2d.beginPath()
      ctx2d.arc(cx, cy, baseR * 1.9, 0, Math.PI * 2)
      ctx2d.fill()
      rafId = requestAnimationFrame(renderFallback)
    }
    rafId = requestAnimationFrame(renderFallback)
    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
    }
  }, [showVisual, isPlaying])

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0

  return (
    <section
      aria-label="Founder's Journey Audio Story"
      className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-6 lg:px-10 lg:pb-14"
    >
      <div className="relative overflow-hidden rounded-[1.75rem] border border-[#D4A853]/35 bg-gradient-to-br from-[#3D0A13] via-[#5E121B] to-[#2B060D] text-[#FAF6EE] shadow-[0_24px_65px_-30px_rgba(54,16,19,0.75)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* 3D WebGL Shader Visualizer Canvas */}
          <div className="relative lg:col-span-6 min-h-[180px] sm:min-h-[260px] lg:min-h-[320px] bg-[#24040A] overflow-hidden border-b lg:border-b-0 lg:border-r border-[#D4A853]/25">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle,rgba(229,193,108,0.45)_0%,rgba(94,18,27,0.9)_34%,#24040A_72%)]"
            />
            {showVisual ? (
              <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
            ) : (
              <Headphones
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-[#F2D99A]"
              />
            )}
          </div>

          {/* Story Details & Functional Audio Controls */}
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FFF9EE]">
                Founder&apos;s Journey
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#F8EEDD]/85">
                Listen to the story behind Shri Fragrance — from our roots in South Indian temple
                traditions to devotional aromas for every home. 18 minutes 53 seconds. The recording is 45 MB and
                streams only when you press play.
              </p>
            </div>

            {/* Audio Element */}
            <audio
              ref={audioRef}
              src={AUDIO_SRC}
              preload="none"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration
                if (Number.isFinite(dur) && dur > 0) setDuration(dur)
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onEnded={() => setIsPlaying(false)}
              onPause={() => setIsPlaying(false)}
              onPlay={() => setIsPlaying(true)}
              onError={() => {
                setAudioError('Could not load the audio file. Please refresh and try again.')
                setIsPlaying(false)
              }}
            />

            {/* Progress Scrubber + Controls */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  aria-label="Seek Founder's Journey audio"
                  aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
                  className="w-full h-6 rounded appearance-none cursor-pointer accent-[#E5C16C]"
                  style={{
                    background: `linear-gradient(to right, #E5C16C ${progressPct}%, rgba(250,246,238,0.3) ${progressPct}%) center / 100% 8px no-repeat`,
                  }}
                />
                <div className="flex items-center justify-between text-xs font-medium text-[#E5C16C] tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {audioError && (
                <p role="alert" className="text-sm text-red-100 bg-red-950/50 border border-red-400/30 rounded-lg px-3 py-2">
                  {audioError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => void togglePlay()}
                  aria-label={isPlaying ? "Pause Founder's Journey" : "Play Founder's Journey"}
                  className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-[#E5C16C] hover:bg-[#F2D589] text-[#3D0D14] text-sm font-bold shadow-lg transition-all cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => seekBy(-15)}
                  aria-label="Rewind 15 seconds"
                  title="Rewind 15s"
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full border border-[#E5C16C]/40 bg-[#2B060D]/60 hover:bg-[#FAF6EE]/10 text-[#FAF6EE] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#E5C16C]" />
                  <span>-15s</span>
                </button>

                <button
                  type="button"
                  onClick={() => seekBy(15)}
                  aria-label="Fast forward 15 seconds"
                  title="Fast forward 15s"
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full border border-[#E5C16C]/40 bg-[#2B060D]/60 hover:bg-[#FAF6EE]/10 text-[#FAF6EE] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FastForward className="w-4 h-4 text-[#E5C16C]" />
                  <span>+15s</span>
                </button>

                <button
                  type="button"
                  onClick={cycleSpeed}
                  aria-label={`Playback speed ${playbackRate}x`}
                  title="Change playback speed"
                  className="h-11 px-3.5 rounded-full border border-[#E5C16C]/35 bg-[#2B060D]/60 hover:bg-[#FAF6EE]/10 text-[#E5C16C] text-xs font-bold tabular-nums transition-colors cursor-pointer"
                >
                  {playbackRate}x
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  title={muted ? 'Unmute' : 'Mute'}
                  className="ml-auto h-11 w-11 rounded-full border border-[#E5C16C]/35 bg-[#2B060D]/60 hover:bg-[#FAF6EE]/10 text-[#FAF6EE] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4 text-[#E5C16C]" /> : <Volume2 className="w-4 h-4 text-[#E5C16C]" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
