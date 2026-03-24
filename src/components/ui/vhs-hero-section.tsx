"use client"

import { gsap } from "gsap"
import { useFrame, Canvas } from "@react-three/fiber"
import type { Points } from "three"
import type { ShaderMaterial } from "three"
import type * as THREE from "three"
import { useEffect, useRef, useState, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { GradientDots } from "@/components/ui/gradient-dots"

interface DistortionBackgroundProps {
  mousePosition: { x: number; y: number }
}

function DistortionBackground({ mousePosition }: DistortionBackgroundProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  const materialRef = useRef<ShaderMaterial>(null)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: [0, 0] },
      uResolution: { value: [window.innerWidth, window.innerHeight] },
      uNoiseScale: { value: 8.0 },
      uDistortionStrength: { value: 0.3 },
    }),
    [],
  )

  const vertexShader = `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uDistortionStrength;

    // Noise function
    float noise(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
    }

    void main() {
      vUv = uv;

      vec3 pos = position;

      // Add vertex distortion
      float n1 = noise(uv * 10.0 + uTime * 0.5);
      float n2 = noise(uv * 20.0 - uTime * 0.3);

      pos.z += sin(pos.x * 5.0 + uTime * 2.0) * uDistortionStrength * n1;
      pos.z += cos(pos.y * 8.0 + uTime * 1.5) * uDistortionStrength * n2;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `

  const fragmentShader = `
    uniform float uTime;
    uniform vec2 uMouse;
    uniform vec2 uResolution;
    uniform float uNoiseScale;
    uniform float uDistortionStrength;
    varying vec2 vUv;

    // Enhanced noise functions
    float random(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
    }

    float noise(vec2 st) {
      vec2 i = floor(st);
      vec2 f = fract(st);

      float a = random(i);
      float b = random(i + vec2(1.0, 0.0));
      float c = random(i + vec2(0.0, 1.0));
      float d = random(i + vec2(1.0, 1.0));

      vec2 u = f * f * (3.0 - 2.0 * f);

      return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
    }

    float fbm(vec2 st) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 0.0;

      for (int i = 0; i < 6; i++) {
        value += amplitude * noise(st);
        st *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }

    vec3 distortedNoise(vec2 uv) {
      vec2 st = uv * uNoiseScale;

      // Create complex distortion
      float time = uTime * 0.5;
      vec2 q = vec2(fbm(st + vec2(0.0, 0.0)),
                    fbm(st + vec2(5.2, 1.3)));

      vec2 r = vec2(fbm(st + 4.0 * q + vec2(1.7 - time * 0.15, 9.2)),
                    fbm(st + 4.0 * q + vec2(8.3 - time * 0.126, 2.8)));

      float f = fbm(st + r);

      // Mouse interaction distortion
      vec2 mouseInfluence = (uMouse - 0.5) * 2.0;
      float mouseDistance = length(uv - (uMouse * 0.5 + 0.5));
      float mouseEffect = 1.0 - smoothstep(0.0, 0.6, mouseDistance);

      // Add glitch effect
      float glitch = step(0.98, random(vec2(floor(uTime * 10.0), floor(uv.y * 50.0))));
      f += glitch * 0.5;

      // Color mapping with distortion - Dark graphite palette
      vec3 color = vec3(0.0);

      color.r = f * f * 0.15 + f * 0.08;
      color.g = f * f * 0.15 + f * 0.08;
      color.b = f * f * 0.17 + f * 0.09;

      // Add noise texture
      float noiseTexture = random(uv * 100.0 + time);
      color += noiseTexture * 0.04;

      // Mouse interaction color shift - subtle graphite highlight
      color += mouseEffect * vec3(0.05, 0.05, 0.06);

      // Scanline effect
      float scanline = sin(uv.y * 800.0) * 0.04;
      color += scanline;

      return color;
    }

    void main() {
      vec2 uv = vUv;

      // Add chromatic aberration
      float aberration = 0.005;
      vec3 color;
      color.r = distortedNoise(uv + vec2(aberration, 0.0)).r;
      color.g = distortedNoise(uv).g;
      color.b = distortedNoise(uv - vec2(aberration, 0.0)).b;

      // Add film grain
      float grain = random(uv + uTime) * 0.06;
      color += grain;

      // Vignette effect - darker edges for depth
      float vignette = 1.0 - length(uv - 0.5) * 1.0;
      color *= vignette;

      // Subtle contrast for depth
      color = pow(color, vec3(1.1));
      color *= 1.1;

      gl_FragColor = vec4(color, 0.95);
    }
  `

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime
      materialRef.current.uniforms.uMouse.value = [mousePosition.x, mousePosition.y]

      const distortion = 0.2 + Math.sin(state.clock.elapsedTime * 0.5) * 0.1
      materialRef.current.uniforms.uDistortionStrength.value = distortion
    }
  })

  return (
    <mesh ref={meshRef} position={[0, 0, -1]}>
      <planeGeometry args={[100, 100, 100, 100]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
      />
    </mesh>
  )
}


interface NoiseParticlesProps {
  count: number
  mousePosition: { x: number; y: number }
}

function NoiseParticles({ count, mousePosition }: NoiseParticlesProps) {
  const pointsRef = useRef<Points>(null)

  const particles = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      const i3 = i * 3

      positions[i3] = (Math.random() - 0.5) * 80
      positions[i3 + 1] = (Math.random() - 0.5) * 80
      positions[i3 + 2] = (Math.random() - 0.5) * 40

      const colorChoice = Math.random()
      if (colorChoice < 0.33) {
        colors[i3] = 0.11
        colors[i3 + 1] = 0.11
        colors[i3 + 2] = 0.12
      } else if (colorChoice < 0.66) {
        colors[i3] = 0.14
        colors[i3 + 1] = 0.14
        colors[i3 + 2] = 0.15
      } else {
        colors[i3] = 0.165
        colors[i3 + 1] = 0.165
        colors[i3 + 2] = 0.176
      }

      sizes[i] = Math.random() * 0.03 + 0.01
    }

    return { positions, colors, sizes }
  }, [count])

  useFrame((state) => {
    if (pointsRef.current) {
      const positions = pointsRef.current.geometry.attributes.position.array as Float32Array

      for (let i = 0; i < count; i++) {
        const i3 = i * 3

        positions[i3] += (Math.random() - 0.5) * 0.02
        positions[i3 + 1] += (Math.random() - 0.5) * 0.02
        positions[i3 + 2] += Math.sin(state.clock.elapsedTime * 3 + i * 0.1) * 0.01

        const mouseInfluence =
          1 / (1 + Math.abs(positions[i3] - mousePosition.x * 10) + Math.abs(positions[i3 + 1] - mousePosition.y * 10))
        if (mouseInfluence > 0.1) {
          positions[i3] += (Math.random() - 0.5) * 0.1
          positions[i3 + 1] += (Math.random() - 0.5) * 0.1
        }

        if (Math.abs(positions[i3]) > 40) positions[i3] *= -0.8
        if (Math.abs(positions[i3 + 1]) > 40) positions[i3 + 1] *= -0.8
      }

      pointsRef.current.geometry.attributes.position.needsUpdate = true
    }
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={particles.positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={particles.colors} itemSize={3} />
        <bufferAttribute attach="attributes-size" count={count} array={particles.sizes} itemSize={1} />
      </bufferGeometry>
      <pointsMaterial size={0.02} vertexColors transparent opacity={0.9} sizeAttenuation blending={2} />
    </points>
  )
}


interface GlitchTextProps {
  text: string
  className?: string
  fontSize?: string
  fontFamily?: string
  fontWeight?: string
  color?: string
  glitchIntensity?: number
  glitchFrequency?: number
  style?: React.CSSProperties
}

export function GlitchText({
  text,
  className = "",
  fontSize = "4rem",
  fontFamily = "inherit",
  fontWeight = "900",
  color = "#ffffff",
  glitchIntensity = 0.8,
  glitchFrequency = 100,
  style,
}: GlitchTextProps) {
  const textRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!textRef.current) return

    const element = textRef.current
    const originalText = text

    const glitchChars = "!@#$%^&*()_+-=[]{}|;:,.<>?"

    const glitchAnimation = () => {
      if (Math.random() > 1 - glitchIntensity * 0.05) {
        const glitchedText = originalText
          .split("")
          .map((char) => {
            if (Math.random() > 1 - glitchIntensity * 0.2) {
              return glitchChars[Math.floor(Math.random() * glitchChars.length)]
            }
            return char
          })
          .join("")

        element.textContent = glitchedText

        setTimeout(
          () => {
            element.textContent = originalText
          },
          50 + Math.random() * (100 * glitchIntensity),
        )
      }
    }

    const interval = setInterval(glitchAnimation, glitchFrequency)

    gsap.to(element, {
      textShadow: `${2 * glitchIntensity}px 0 #ff0000, ${-2 * glitchIntensity}px 0 #00ffff`,
      duration: 0.1,
      repeat: -1,
      yoyo: true,
      ease: "power2.inOut",
    })

    return () => {
      clearInterval(interval)
    }
  }, [text, glitchIntensity, glitchFrequency])

  return (
    <h1
      ref={textRef}
      className={`${className} relative`}
      style={{
        fontSize,
        fontFamily,
        fontWeight,
        color,
        textShadow: `2px 0 #ff0000, -2px 0 #00ffff, 0 0 20px rgba(255, 255, 255, 0.5)`,
        ...style,
      }}
    >
      {text}
    </h1>
  )
}

interface DistortHeroProps {
  onEnterExperiment: () => void
}

export default function DistortHero({ onEnterExperiment }: DistortHeroProps) {
  const heroRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLDivElement>(null)
  const subtitleRef = useRef<HTMLParagraphElement>(null)
  const buttonRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)

  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })
  const [isLoaded, setIsLoaded] = useState(false)

  const handleMouseMove = useCallback((event: MouseEvent) => {
    const x = (event.clientX / window.innerWidth - 0.5) * 2
    const y = (event.clientY / window.innerHeight - 0.5) * 2
    setMousePosition({ x, y })
  }, [])

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove)
    return () => window.removeEventListener("mousemove", handleMouseMove)
  }, [handleMouseMove])

  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 1000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!isLoaded) return

    const ctx = gsap.context(() => {
      gsap.set([titleRef.current, subtitleRef.current, buttonRef.current], {
        opacity: 0,
        y: 100,
        scale: 0.8,
        filter: "blur(10px)",
      })

      gsap.set(canvasRef.current, {
        opacity: 0,
        scale: 1.2,
      })

      const tl = gsap.timeline({ delay: 0.2 })

      tl.to(canvasRef.current, {
        opacity: 1,
        scale: 1,
        duration: 2,
        ease: "power4.out",
      })

      tl.to(
        titleRef.current,
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration: 1.5,
          ease: "back.out(2)",
        },
        "-=1.5",
      )
        .to(
          subtitleRef.current,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 1.2,
            ease: "power3.out",
          },
          "-=1",
        )
        .to(
          buttonRef.current,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            duration: 1,
            ease: "power3.out",
          },
          "-=0.6",
        )

      const glitchTl = gsap.timeline({ repeat: -1, repeatDelay: 2 })
      glitchTl
        .to(heroRef.current, {
          filter: "hue-rotate(180deg) saturate(2)",
          duration: 0.1,
        })
        .to(heroRef.current, {
          filter: "none",
          duration: 0.1,
        })
        .to(heroRef.current, {
          x: 5,
          duration: 0.05,
        })
        .to(heroRef.current, {
          x: -5,
          duration: 0.05,
        })
        .to(heroRef.current, {
          x: 0,
          duration: 0.05,
        })

      const handleMouseMove = (e: MouseEvent) => {
        const x = (e.clientX / window.innerWidth - 0.5) * 30
        const y = (e.clientY / window.innerHeight - 0.5) * 30

        gsap.to(titleRef.current, {
          x: x * 0.1,
          y: y * 0.05,
          rotationX: y * 0.02,
          rotationY: x * 0.02,
          duration: 0.3,
          ease: "power2.out",
        })
      }

      window.addEventListener("mousemove", handleMouseMove)

      return () => {
        window.removeEventListener("mousemove", handleMouseMove)
      }
    }, heroRef)

    return () => ctx.revert()
  }, [isLoaded])

  return (
    <div id="top" className="fixed inset-0 w-screen h-screen overflow-hidden bg-black">
      <div ref={canvasRef} className="absolute inset-0 z-0 w-full h-full">
        <Canvas
          camera={{ position: [0, 0, 5], fov: 90 }}
          style={{ width: '100%', height: '100%', background: "linear-gradient(135deg, #121214 0%, #1c1c1e 50%, #121214 100%)" }}
          gl={{ alpha: false }}
        >
          <DistortionBackground mousePosition={mousePosition} />
          <NoiseParticles count={800} mousePosition={mousePosition} />
        </Canvas>
      </div>

      <div
        className="absolute inset-0 z-10 opacity-20"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />

      <div ref={heroRef} className="absolute inset-0 z-20 flex items-center justify-center px-6">
        <div className="text-center max-w-5xl mx-auto">
          <div ref={titleRef} style={{ marginTop: '-24px' }}>
            <GlitchText
              text="RUN PRODUCTIONS"
              fontSize="clamp(3.3rem, 9.8vw, 9.8rem)"
              fontFamily="'Courier New', monospace"
              fontWeight="400"
              color="#ffffff"
              glitchIntensity={0.9}
              glitchFrequency={80}
              className="leading-none tracking-wider font-mono"
            />
          </div>

          <div style={{ marginTop: '-2px' }}>
            <GlitchText
              text="ESCAPE ROOMS"
              fontSize="clamp(2.2rem, 5.8vw, 4.4rem)"
              fontFamily="'Courier New', monospace"
              fontWeight="400"
              color="#ff0000"
              glitchIntensity={0.6}
              glitchFrequency={150}
              className="opacity-80"
              style={{ letterSpacing: '0.35em' }}
            />
          </div>

          <p
            ref={subtitleRef}
            className="text-xl md:text-2xl lg:text-3xl text-red-400 mb-12 max-w-3xl mx-auto leading-relaxed font-mono tracking-wider uppercase"
            style={{
              textShadow: "0 0 10px rgba(255, 0, 0, 0.5), 2px 0 #00ffff, -2px 0 #ff0000",
            }}
          >
            {">"} REALITY.CORRUPTED {"<"}
            <br />
            {">"} NOISE.AMPLIFIED {"<"}
          </p>

          <div ref={buttonRef}>
            <Button
              size="lg"
              onClick={onEnterExperiment}
              className="group relative overflow-hidden bg-red-600/20 backdrop-blur-sm border-2 border-red-500 text-red-400 hover:bg-red-600/40 hover:text-white px-10 py-4 text-lg font-mono uppercase tracking-wider transition-all duration-300 transform hover:scale-105"
            >
              <span className="relative z-10">
                {">"} ENTER_CHAOS {"<"}
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-red-500/20 to-transparent transform -translate-x-full group-hover:translate-x-full transition-transform duration-500" />
            </Button>
          </div>
        </div>
      </div>

      <div className="absolute top-8 left-8 z-30">
        <div className="text-red-400 font-mono text-xs tracking-wider">{">"} SYSTEM.CORRUPTED</div>
      </div>

      <div className="absolute top-8 right-8 z-30">
        <div className="text-cyan-400 font-mono text-xs tracking-wider">ERROR_404 {"<"}</div>
      </div>

      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-30">
        <div className="w-px h-16 bg-gradient-to-b from-red-500/60 to-transparent animate-pulse" />
      </div>

      <div
        className="absolute inset-0 z-15 pointer-events-none opacity-10"
        style={{
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255, 255, 255, 0.1) 2px, rgba(255, 255, 255, 0.1) 4px)",
        }}
      />
    </div>
  )
}

interface ComponentProps {
  activeView: 'home' | 'experiment';
  setActiveView: (view: 'home' | 'experiment') => void;
  goHome: () => void;
}

export const Component = ({ activeView, setActiveView, goHome }: ComponentProps) => {
  return (
    <>
      {activeView === 'home' && (
        <DistortHero onEnterExperiment={() => setActiveView('experiment')} />
      )}
      {activeView === 'experiment' && (
        <ExperimentSection activeView={activeView} goHome={goHome} />
      )}
      <div className="fixed bottom-4 left-4 z-[9999] bg-black/80 backdrop-blur-sm border border-gray-700 px-3 py-1 rounded text-xs font-mono text-gray-400">
        VIEW: {activeView}
      </div>
    </>
  )
}

interface ExperimentSectionProps {
  activeView: 'home' | 'experiment';
  goHome: () => void;
}

function ExperimentSection({ activeView, goHome }: ExperimentSectionProps) {
  const [unlockState, setUnlockState] = useState<'idle' | 'unlocking' | 'granted' | 'complete'>('idle')
  const timeoutRefs = useRef<NodeJS.Timeout[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ambienceAudioRef = useRef<HTMLAudioElement | null>(null)
  const [displayedSentences, setDisplayedSentences] = useState<string[]>([])
  const [isTyping, setIsTyping] = useState(false)

  const scrollToSection = useCallback((id: string) => {
    const element = document.getElementById(id)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const storySentences = [
    "For years, there were only rumors.",
    "",
    "Rumors about a government laboratory that very few people knew about… and even fewer had ever seen.",
    "",
    "A place where elite scientists were working on an experiment so extreme…",
    "that it might have had the power to change the course of humanity itself.",
    "",
    "No one knew what was really happening inside those walls.",
    "",
    "Until suddenly…",
    "the facility was sealed by the government.",
    "",
    "Without any explanation.",
    "Without any official statement.",
    "",
    "The place was erased from memory… as if it had never existed.",
    "",
    "But the rumors never stopped.",
    "",
    "Some claim that during the night",
    "the sound of machines can still be heard operating inside the building.",
    "",
    "Others believe the experiment never truly ended.",
    "",
    "That it continued…",
    "far away from the eyes of the world.",
    "",
    "The first real clue appeared when one of the most renowned chemical scientists of the project disappeared.",
    "",
    "He was the man closest to uncovering",
    "the truth behind the experiment.",
    "",
    "He was never found.",
    "",
    "The only thing he left behind was a single name.",
    "",
    "CRYOGENESIS",
    "",
    "And one final note…",
    "",
    "\"If the experiment is completed…",
    "no one will be able to stop it.\"",
    "",
    "Now, you are a team of investigators",
    "who have decided to enter the abandoned laboratory.",
    "",
    "Your mission is to discover what truly happened inside.",
    "",
    "But there is one problem.",
    "",
    "The laboratory may be sealed…",
    "",
    "yet something inside it",
    "is still operating.",
    "",
    "And some say that those who entered the facility…",
    "",
    "never came back.",
    "",
    "And one last warning…",
    "",
    "If you hear a voice coming from the loudspeakers…",
    "",
    "it means you have already become",
    "the experiment."
  ]

  useEffect(() => {
    if (unlockState === 'complete' && !isTyping) {
      setIsTyping(true)
      setDisplayedSentences([])

      let currentIndex = 0
      const typingInterval = setInterval(() => {
        if (currentIndex < storySentences.length) {
          setDisplayedSentences(prev => [...prev, storySentences[currentIndex]])
          currentIndex++
        } else {
          clearInterval(typingInterval)
          setIsTyping(false)
        }
      }, 800)

      return () => clearInterval(typingInterval)
    }
  }, [unlockState, isTyping])

  useEffect(() => {
    return () => {
      timeoutRefs.current.forEach(timeout => clearTimeout(timeout))
      timeoutRefs.current = []
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.currentTime = 0
      }
      if (ambienceAudioRef.current) {
        ambienceAudioRef.current.pause()
        ambienceAudioRef.current.currentTime = 0
      }
    }
  }, [])

  const handleEnterFile = useCallback(() => {
    timeoutRefs.current.forEach(timeout => clearTimeout(timeout))
    timeoutRefs.current = []

    if (ambienceAudioRef.current) {
      ambienceAudioRef.current.volume = 0.25
      ambienceAudioRef.current.play().catch(err => console.error('Audio playback failed:', err))
    }

    setUnlockState('unlocking')

    const timeout1 = setTimeout(() => {
      setUnlockState('granted')
      const timeout2 = setTimeout(() => {
        setUnlockState('complete')
        const timeout3 = setTimeout(() => {
          scrollToSection('details-content')
        }, 100)
        timeoutRefs.current.push(timeout3)
      }, 800)
      timeoutRefs.current.push(timeout2)
    }, 1200)
    timeoutRefs.current.push(timeout1)
  }, [scrollToSection])

  const handleBack = useCallback(() => {
    timeoutRefs.current.forEach(timeout => clearTimeout(timeout))
    timeoutRefs.current = []

    if (ambienceAudioRef.current) {
      ambienceAudioRef.current.pause()
      ambienceAudioRef.current.currentTime = 0
    }

    setUnlockState('idle')
    goHome()
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }, 0)
  }, [goHome])

  if (activeView !== 'experiment') {
    return null
  }

  return (
    <>
      <audio
        ref={ambienceAudioRef}
        src="/IMG_3753.mp3"
        loop
      />
      <div
        id="experiment"
        className="fixed inset-0 w-screen h-screen bg-black overflow-y-auto"
        style={{
          zIndex: 100,
        }}
      >
        <GradientDots
          duration={20}
          backgroundColor="#000000"
          className="opacity-30"
        />

        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
          }}
        />

        <div
          className="absolute inset-0 pointer-events-none opacity-10"
          style={{
            background: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255, 255, 255, 0.1) 2px, rgba(255, 255, 255, 0.1) 4px)",
          }}
        />

        <div className="relative z-10">
          {unlockState === 'idle' ? (
            <section
              className="min-h-screen flex flex-col relative"
              style={{
                background: 'radial-gradient(ellipse at center, #1a1a1c 0%, #0a0a0b 100%)',
              }}
            >
              <div
                className="absolute inset-0 opacity-[0.015] pointer-events-none"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.2' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
                  animation: 'grain 8s steps(10) infinite',
                }}
              />

              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: 'radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.6) 100%)',
                  animation: 'breathing 12s ease-in-out infinite',
                }}
              />

              <style dangerouslySetInnerHTML={{
                __html: `
                  @keyframes grain {
                    0%, 100% { transform: translate(0, 0); }
                    10% { transform: translate(-5%, -10%); }
                    20% { transform: translate(-15%, 5%); }
                    30% { transform: translate(7%, -25%); }
                    40% { transform: translate(-5%, 25%); }
                    50% { transform: translate(-15%, 10%); }
                    60% { transform: translate(15%, 0%); }
                    70% { transform: translate(0%, 15%); }
                    80% { transform: translate(3%, 35%); }
                    90% { transform: translate(-10%, 10%); }
                  }
                  @keyframes pulse-subtle {
                    0%, 100% { opacity: 0.6; }
                    50% { opacity: 1; }
                  }
                  @keyframes blink-indicator {
                    0%, 49%, 100% { opacity: 0.3; }
                    50%, 99% { opacity: 1; }
                  }
                  @keyframes breathing {
                    0%, 100% {
                      background: radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.6) 100%);
                    }
                    50% {
                      background: radial-gradient(ellipse at center, rgba(10,10,12,0.05) 0%, rgba(0,0,0,0.65) 100%);
                    }
                  }
                `
              }} />

              <div
                className="w-full border-b border-gray-800/50 bg-black/90 backdrop-blur-sm relative z-10 shadow-lg"
                style={{
                  fontFamily: "'Courier New', monospace",
                }}
              >
                <div
                  className="absolute inset-0 opacity-[0.03] pointer-events-none"
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='hudNoise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23hudNoise)'/%3E%3C/svg%3E")`,
                    animation: 'hud-shimmer 4s linear infinite',
                  }}
                />

                <div className="max-w-7xl mx-auto px-4 py-3 relative">
                  <div className="hidden md:flex items-center justify-between text-xs">
                    <div className="text-cyan-400 flex items-center gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]"
                        style={{ animation: 'blink-indicator 2s infinite' }}
                      />
                      <span className="tracking-wide" style={{ textShadow: '0 0 8px rgba(34,211,238,0.3)' }}>
                        FACILITY: RUN-PROD <span className="text-gray-600">//</span> NODE: ATH-01
                      </span>
                    </div>
                    <div className="text-green-500 flex items-center gap-2">
                      STATUS: <span className="text-green-400 tracking-wide" style={{ textShadow: '0 0 6px rgba(74,222,128,0.3)' }}>ONLINE</span>
                    </div>
                    <div className="text-gray-400">
                      <span className="tracking-wide">CLEARANCE: LEVEL 0</span> <span className="text-gray-600">|</span> <span className="text-amber-500 tracking-wide" style={{ textShadow: '0 0 6px rgba(245,158,11,0.3)' }}>TIME LEFT: 120:00</span>
                    </div>
                  </div>

                  <div className="md:hidden space-y-2 text-[10px]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-cyan-400 flex items-start gap-1.5 flex-col">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]"
                            style={{ animation: 'blink-indicator 2s infinite' }}
                          />
                          <span className="tracking-wide" style={{ textShadow: '0 0 8px rgba(34,211,238,0.3)' }}>
                            FACILITY: RUN-PROD
                          </span>
                        </div>
                        <span className="tracking-wide ml-3" style={{ textShadow: '0 0 8px rgba(34,211,238,0.3)' }}>
                          NODE: ATH-01
                        </span>
                      </div>
                      <div className="text-gray-400 text-right flex-shrink-0">
                        <div className="tracking-wide">CLEARANCE: LEVEL 0</div>
                        <div className="text-amber-500 tracking-wide mt-1" style={{ textShadow: '0 0 6px rgba(245,158,11,0.3)' }}>
                          TIME LEFT: 120:00
                        </div>
                      </div>
                    </div>

                    <div className="text-green-500 flex items-center gap-2 pt-1">
                      STATUS: <span className="text-green-400 tracking-wide" style={{ textShadow: '0 0 6px rgba(74,222,128,0.3)' }}>ONLINE</span>
                    </div>

                    <div className="text-gray-600 tracking-wide pt-1">
                      LOG: <span className="text-amber-600">2 new entries detected...</span>
                    </div>
                  </div>

                  <div className="hidden md:block text-[10px] text-gray-600 mt-1 tracking-wide">
                    LOG: <span className="text-amber-600">2 new entries detected...</span>
                  </div>
                </div>

                <div
                  className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"
                />

                <style dangerouslySetInnerHTML={{
                  __html: `
                    @keyframes hud-shimmer {
                      0% { transform: translate(0, 0); opacity: 0.03; }
                      50% { transform: translate(2%, -2%); opacity: 0.05; }
                      100% { transform: translate(0, 0); opacity: 0.03; }
                    }
                  `
                }} />
              </div>

              <div className="w-full md:h-20 flex flex-col md:flex-row items-stretch md:items-center md:justify-between px-4 md:px-6 py-4 md:py-0 relative z-50 gap-4 md:gap-0">
                <button
                  onClick={handleBack}
                  className="bg-black/80 backdrop-blur-sm border border-gray-600 hover:border-red-500 text-gray-300 hover:text-white font-mono text-sm tracking-wider transition-all duration-200 flex items-center justify-center gap-2 px-6 py-3 cursor-pointer w-full md:w-auto"
                >
                  ← BACK
                </button>

                <div className="md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 text-center py-3 md:py-0">
                  <div className="flex items-center justify-center gap-2 md:gap-4">
                    <div className="hidden md:block w-16 h-px bg-gradient-to-r from-transparent to-gray-700/50" />
                    <p className="text-gray-400 font-mono text-xs md:text-sm uppercase tracking-widest flex items-center gap-2 whitespace-nowrap">
                      <span className="text-gray-700">[</span>
                      CHOOSE YOUR PROTOCOL
                      <span className="text-gray-700">]</span>
                      <span
                        className="inline-block w-1.5 h-4 bg-gray-500 ml-1"
                        style={{ animation: 'cursor-blink 1.2s step-end infinite' }}
                      />
                    </p>
                    <div className="hidden md:block w-16 h-px bg-gradient-to-l from-transparent to-gray-700/50" />
                  </div>

                  <style dangerouslySetInnerHTML={{
                    __html: `
                      @keyframes cursor-blink {
                        0%, 50% { opacity: 1; }
                        51%, 100% { opacity: 0; }
                      }
                    `
                  }} />
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center px-6 pb-12">

                <div className="w-full max-w-7xl grid grid-cols-1 md:grid-cols-2 gap-0 relative" style={{ minHeight: '75vh' }}>
                  <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-red-900/30 to-transparent hidden md:block" style={{ transform: 'translateX(-0.5px)' }} />

                  <div
                    className="absolute left-0 top-0 bottom-0 w-1/2 pointer-events-none hidden md:block"
                    style={{
                      background: 'radial-gradient(ellipse at center, rgba(139, 0, 0, 0.08) 0%, transparent 70%)',
                      filter: 'blur(40px)',
                    }}
                  />

                  <div
                    className="absolute right-0 top-0 bottom-0 w-1/2 pointer-events-none hidden md:block"
                    style={{
                      background: 'radial-gradient(ellipse at center, rgba(60, 60, 70, 0.06) 0%, transparent 70%)',
                      filter: 'blur(40px)',
                    }}
                  />

                  <div
                    className="flex flex-col items-center justify-end bg-black border-r border-gray-800/50 relative group transition-all duration-500 hover:-translate-y-1"
                    style={{
                      backgroundImage: 'url(/2D931157-4307-46CD-8BEA-117126E19ED8.PNG)',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center center',
                      backgroundRepeat: 'no-repeat',
                      boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)',
                      minHeight: '75vh',
                      filter: 'brightness(1.35)',
                    }}
                  >
                    <div className="absolute inset-0 pointer-events-none border-2 border-red-900/20 group-hover:border-red-700/50 transition-all duration-500 z-10" />

                    <div
                      className="absolute inset-2 pointer-events-none border border-red-900/0 group-hover:border-red-800/30 transition-all duration-500 z-10"
                    />

                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-500 z-10"
                      style={{
                        background: 'radial-gradient(circle at center, rgba(139, 0, 0, 0.12) 0%, transparent 70%)',
                      }}
                    />

                    <div
                      className="absolute bottom-0 left-0 right-0 h-32 z-10 pointer-events-none"
                      style={{
                        background: 'linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0.3) 50%, transparent 100%)',
                      }}
                    />

                    <div className="w-full max-w-md relative z-20 px-12 pb-6">
                      <Button
                        size="lg"
                        onClick={handleEnterFile}
                        className="w-full bg-red-600 hover:bg-red-700 hover:shadow-[0_0_40px_rgba(239,68,68,0.8)] text-white px-10 py-7 text-xl font-mono uppercase tracking-wider transition-all duration-200 border-2 border-red-500 hover:scale-[1.02] hover:-translate-y-1 active:translate-y-0 active:scale-100 relative overflow-hidden"
                      >
                        <span
                          className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-red-300/40 to-transparent"
                        />
                        ENTER FILE
                      </Button>
                    </div>
                  </div>

                  <div
                    className="flex flex-col items-center justify-between px-12 py-16 relative group transition-all duration-500 hover:-translate-y-1"
                    style={{
                      background: 'linear-gradient(135deg, rgba(0, 0, 0, 0.8) 0%, rgba(10, 10, 15, 0.9) 100%)',
                      boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)',
                    }}
                  >
                    <div className="absolute inset-0 bg-black/40 pointer-events-none" />

                    <div className="absolute inset-0 pointer-events-none border-2 border-gray-900/20 group-hover:border-gray-700/40 transition-all duration-500" />

                    <div
                      className="absolute inset-2 pointer-events-none border border-gray-900/0 group-hover:border-gray-700/20 transition-all duration-500"
                    />

                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-500"
                      style={{
                        background: 'radial-gradient(circle at center, rgba(60, 60, 70, 0.05) 0%, transparent 70%)',
                      }}
                    />

                    <div className="flex-1 flex flex-col justify-center max-w-xl w-full text-center relative z-10">
                      <div className="mb-6 inline-block mx-auto">
                        <div
                          className="bg-red-950/30 border-2 border-red-900/60 px-6 py-2"
                          style={{
                            clipPath: 'polygon(5% 0%, 100% 0%, 95% 100%, 0% 100%)',
                          }}
                        >
                          <span className="text-red-500 font-mono text-base uppercase tracking-widest font-bold">COMING SOON</span>
                        </div>
                      </div>

                      <h2
                        className="font-black uppercase leading-none mb-6"
                        style={{
                          fontSize: "clamp(28px, 4vw, 48px)",
                          fontFamily: "'Ethnocentric', 'Oxanium', 'Orbitron', 'Rajdhani', sans-serif",
                          color: "#ffffff",
                          textShadow: "0 0 20px rgba(255, 0, 0, 0.3)",
                          letterSpacing: "0.1em",
                        }}
                      >
                        ROOM 02: [REDACTED]
                      </h2>

                      <p className="text-lg md:text-xl text-gray-400 mb-8 leading-relaxed" style={{ fontFamily: 'Georgia, serif' }}>
                        File sealed. Access will be granted after Phase 01.
                      </p>

                      <div className="mb-8">
                        <div className="text-8xl mb-6">🔒</div>

                        <div
                          className="bg-black/60 border border-gray-800/50 px-6 py-4 font-mono text-sm mb-6 transition-all duration-300"
                          style={{
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                          }}
                        >
                          <div className="text-gray-500 space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-gray-800/40">
                              <span>Subject count:</span>
                              <span className="text-red-900 relative">
                                ███
                                <span
                                  className="absolute inset-0 bg-red-900/20"
                                  style={{ animation: 'redacted-shimmer 2s ease-in-out infinite' }}
                                />
                              </span>
                            </div>
                            <div className="flex items-center justify-between pb-2 border-b border-gray-800/40">
                              <span>Incident:</span>
                              <span className="text-red-900 relative">
                                ██████
                                <span
                                  className="absolute inset-0 bg-red-900/20"
                                  style={{ animation: 'redacted-shimmer 2s ease-in-out infinite 0.5s' }}
                                />
                              </span>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span>Status:</span>
                              <span className="text-red-600 font-bold tracking-wider">SEALED</span>
                            </div>
                          </div>

                          <style dangerouslySetInnerHTML={{
                            __html: `
                              @keyframes redacted-shimmer {
                                0%, 100% { opacity: 0; }
                                50% { opacity: 0.3; }
                              }
                            `
                          }} />
                        </div>

                        <p className="text-gray-600 text-sm leading-relaxed italic mb-8" style={{ fontFamily: 'Georgia, serif' }}>
                          This room is not ready.<br />
                          You are not ready.
                        </p>

                        <p className="text-gray-500 text-xs leading-relaxed" style={{ fontFamily: "'Courier New', monospace" }}>
                          Drop your email. You'll be notified when the file unlocks.
                        </p>
                      </div>
                    </div>

                    <div className="w-full max-w-xl mt-auto">
                      <Button
                        size="lg"
                        className="w-full bg-transparent hover:bg-white/10 text-white px-8 py-6 text-lg font-mono uppercase tracking-wider transition-all duration-200 border-2 border-gray-600 hover:border-gray-400 hover:shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:-translate-y-0.5 active:translate-y-0.5 active:scale-100 hover:scale-[1.01] relative overflow-hidden"
                      >
                        <span
                          className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
                        />
                        NOTIFY ME
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          ) : unlockState === 'unlocking' ? (
            <section className="min-h-screen flex items-center justify-center px-6">
              <div className="text-center">
                <p className="text-red-500 font-mono text-2xl uppercase tracking-widest mb-8">
                  UNLOCKING FILE...
                </p>
                <div className="w-80 h-1 bg-gray-800 mx-auto relative overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-red-600"
                    style={{
                      animation: 'progress 1.2s ease-in-out forwards',
                    }}
                  />
                </div>
                <style dangerouslySetInnerHTML={{
                  __html: `
                    @keyframes progress {
                      from { width: 0%; }
                      to { width: 100%; }
                    }
                  `
                }} />
              </div>
            </section>
          ) : unlockState === 'granted' ? (
            <section className="min-h-screen flex items-center justify-center px-6">
              <div className="text-center">
                <p className="text-green-500 font-mono text-3xl uppercase tracking-widest">
                  ACCESS GRANTED
                </p>
              </div>
            </section>
          ) : unlockState === 'complete' ? (

            <>
              <section id="details-content" className="relative min-h-screen">
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage: 'url(/ECDF314F-0E5E-4FF3-8F7C-B81FB96D8D28.PNG)',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                  }}
                />

                <div
                  className="absolute inset-0 bg-black/50"
                  style={{
                    backdropFilter: 'brightness(1.4) contrast(1.15)',
                  }}
                />

                <div className="relative z-10 min-h-screen flex flex-col">
                  <div className="max-w-[1600px] w-full mx-auto pt-8 px-6 md:px-10">
                    <div className="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-mono uppercase">
                      <div className="flex items-center gap-4">
                        <span className="text-red-500 tracking-widest">CLASSIFIED FILE #017</span>
                        <div className="flex items-center gap-2">
                          <span className="text-red-600 tracking-wider">STATUS: FAILED</span>
                          <span className="inline-block w-1 h-1 bg-red-500 rounded-full animate-pulse" />
                        </div>
                      </div>
                      <span className="text-gray-500 tracking-wider">PROTOCOL TIMER: 120:00</span>
                    </div>

                    <div className="text-center mb-8">
                      <h1 className="text-3xl md:text-4xl font-bold text-white uppercase tracking-widest" style={{ fontFamily: "'Ethnocentric', 'Oxanium', 'Orbitron', 'Rajdhani', sans-serif" }}>
                        THE EXPERIMENT : CRYOGENESIS
                      </h1>
                    </div>

                    <div className="h-px bg-red-900/40 mb-10" />
                  </div>

                  <div className="flex-1 max-w-[1600px] w-full mx-auto px-6 md:px-10 pb-12">
                    <div className="grid grid-cols-1 lg:grid-cols-[60%_40%] gap-8 lg:gap-12">
                      <div className="flex items-start justify-center min-h-[400px] pt-4">
                        <div className="w-full max-w-3xl text-center space-y-6">
                          {displayedSentences.map((sentence, index) => {
                            if (sentence === '') {
                              return <div key={index} className="h-2" />
                            }

                            if (sentence === 'THE EXPERIMENT: CRYOGENESIS') {
                              return (
                                <h2
                                  key={index}
                                  className="text-3xl md:text-4xl font-bold text-white uppercase tracking-widest opacity-0 animate-fadeIn"
                                  style={{
                                    fontFamily: "'Ethnocentric', 'Oxanium', 'Orbitron', 'Rajdhani', sans-serif",
                                    textShadow: "0 0 25px rgba(255, 0, 0, 0.5), 0 2px 10px rgba(0, 0, 0, 0.8)",
                                    letterSpacing: "0.15em",
                                    animation: 'fadeIn 1s ease-in forwards'
                                  }}
                                >
                                  THE EXPERIMENT: <span className="text-red-500 font-black" style={{ textShadow: "0 0 30px rgba(255, 0, 0, 0.7), 0 2px 10px rgba(0, 0, 0, 0.8)" }}>CRYOGENESIS</span>
                                </h2>
                              )
                            }

                            if (sentence === 'CRYOGENESIS') {
                              return (
                                <p
                                  key={index}
                                  className="text-red-500 text-2xl md:text-3xl font-black uppercase tracking-wider opacity-0"
                                  style={{
                                    fontFamily: "'Ethnocentric', 'Oxanium', 'Orbitron', 'Rajdhani', sans-serif",
                                    textShadow: "0 0 25px rgba(255, 0, 0, 0.6), 0 2px 8px rgba(0, 0, 0, 0.8)",
                                    animation: 'fadeIn 1s ease-in forwards'
                                  }}
                                >
                                  CRYOGENESIS
                                </p>
                              )
                            }

                            return (
                              <p
                                key={index}
                                className="text-white text-lg md:text-xl leading-relaxed opacity-0"
                                style={{
                                  fontFamily: "'Courier New', monospace",
                                  textShadow: "0 2px 8px rgba(0, 0, 0, 0.9)",
                                  animation: 'fadeIn 1s ease-in forwards'
                                }}
                              >
                                {sentence}
                              </p>
                            )
                          })}
                        </div>
                      </div>

                      <style dangerouslySetInnerHTML={{
                        __html: `
                          @keyframes fadeIn {
                            from {
                              opacity: 0;
                              transform: translateY(10px);
                            }
                            to {
                              opacity: 1;
                              transform: translateY(0);
                            }
                          }
                        `
                      }} />

                      <div className="space-y-6">
                        <div className="border-2 border-red-900/40 bg-black/70 backdrop-blur-sm p-6">
                          <div className="mb-4">
                            <div className="text-red-600 font-mono text-xs uppercase tracking-widest">BOOKING ACCESS NODE</div>
                            <div className="text-gray-600 font-mono text-[10px] uppercase tracking-wider">CLEARANCE REQUIRED</div>
                          </div>

                          <div className="h-px bg-red-900/30 mb-5" />

                          <h2 className="text-base font-bold text-white mb-3 uppercase tracking-wide" style={{ fontFamily: "'Ethnocentric', 'Oxanium', 'Orbitron', 'Rajdhani', sans-serif" }}>
                            PROCEED TO SCHEDULING
                          </h2>

                          <p className="text-gray-400 text-sm font-mono mb-5 leading-relaxed">
                            The protocol allows limited subject entry per day.
                          </p>

                          <Button
                            size="lg"
                            className="w-full bg-red-600 hover:bg-red-700 text-white px-6 py-3 text-sm font-mono uppercase tracking-wider transition-all duration-300 border border-red-500/40 mb-4"
                          >
                            BOOK YOUR SLOT
                          </Button>

                          <p className="text-gray-600 text-xs font-mono mb-6 leading-relaxed">
                            Calendar integration coming soon.<br />
                            For now, contact us directly.
                          </p>

                          <div className="border-t border-red-900/30 pt-5">
                            <div className="mb-3">
                              <div className="text-red-500 font-mono text-xs uppercase tracking-wider">
                                CALENDAR MODULE
                              </div>
                              <div className="text-gray-700 font-mono text-[10px] uppercase tracking-wider">(COMING SOON)</div>
                            </div>
                            <div className="border border-red-900/30 bg-black/50 relative overflow-hidden" style={{ minHeight: '280px' }}>
                              <div className="absolute inset-0 grid grid-cols-7 gap-px p-3">
                                {[...Array(35)].map((_, i) => (
                                  <div key={i} className="border border-gray-900/40 bg-gray-950/30" />
                                ))}
                              </div>
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="text-gray-700 font-mono text-xs uppercase tracking-wider text-center">
                                  AWAITING<br />INTEGRATION
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="border border-red-900/30 bg-black/60 backdrop-blur-sm p-3">
                          <div className="mb-2">
                            <div className="text-red-600 font-mono text-[10px] uppercase tracking-widest">FILE INFORMATION</div>
                          </div>

                          <div className="h-px bg-red-900/30 mb-3" />

                          <div className="space-y-2.5 text-sm">
                            <div>
                              <div className="flex items-baseline gap-2 mb-0.5">
                                <span className="text-red-600 font-mono text-[10px] uppercase">01</span>
                                <h3 className="text-red-500 font-mono text-[10px] uppercase tracking-wider">SUBJECT</h3>
                              </div>
                              <p className="text-gray-300 leading-tight text-[11px]" style={{ fontFamily: 'Georgia, serif' }}>
                                The experiment began as a controlled clinical trial.
                                Volunteers. Promises. Consent forms.
                                Control was lost.
                                You are not patients anymore.
                              </p>
                            </div>

                            <div className="h-px bg-red-900/20" />

                            <div>
                              <div className="flex items-baseline gap-2 mb-0.5">
                                <span className="text-red-600 font-mono text-[10px] uppercase">02</span>
                                <h3 className="text-red-500 font-mono text-[10px] uppercase tracking-wider">INCIDENT</h3>
                              </div>
                              <p className="text-gray-300 leading-tight text-[11px]" style={{ fontFamily: 'Georgia, serif' }}>
                                The doctors disappeared.
                                Systems collapsed.
                                Emergency protocols failed.
                                The facility sealed itself.
                              </p>
                            </div>

                            <div className="h-px bg-red-900/20" />

                            <div>
                              <div className="flex items-baseline gap-2 mb-0.5">
                                <span className="text-red-600 font-mono text-[10px] uppercase">03</span>
                                <h3 className="text-red-500 font-mono text-[10px] uppercase tracking-wider">TIMER</h3>
                              </div>
                              <div className="text-center py-1">
                                <div className="text-red-400 text-xs font-bold font-mono tracking-wide">
                                  120 MINUTES REMAIN
                                </div>
                                <div className="text-gray-500 font-mono text-[9px] uppercase tracking-wider">
                                  NO PAUSE / NO RESET
                                </div>
                              </div>
                            </div>

                            <div className="h-px bg-red-900/20" />

                            <div>
                              <div className="flex items-baseline gap-2 mb-0.5">
                                <span className="text-red-600 font-mono text-[10px] uppercase">04</span>
                                <h3 className="text-red-500 font-mono text-[10px] uppercase tracking-wider">CONDITIONS</h3>
                              </div>
                              <div className="grid grid-cols-2 gap-x-3 gap-y-0 text-gray-300 text-[11px]" style={{ fontFamily: 'Georgia, serif' }}>
                                <div>• Scientific puzzles</div>
                                <div>• Psychological pressure</div>
                                <div>• Environmental manipulation</div>
                                <div>• Live interaction</div>
                              </div>
                            </div>

                            <div className="h-px bg-red-900/20" />

                            <div>
                              <div className="flex items-baseline gap-2 mb-0.5">
                                <span className="text-red-600 font-mono text-[10px] uppercase">05</span>
                                <h3 className="text-red-500 font-mono text-[10px] uppercase tracking-wider">SAFETY NOTICE</h3>
                              </div>
                              <div className="border border-red-900/30 bg-black/40 px-2 py-1.5">
                                <p className="text-gray-400 leading-tight text-[11px]" style={{ fontFamily: 'Georgia, serif' }}>
                                  The experiment is intense but physically safe.
                                  Not recommended for claustrophobia or heart conditions.
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="max-w-[1600px] w-full mx-auto px-6 md:px-10">
                    <div className="h-px bg-red-900/50 mt-16 mb-8" />

                    <footer className="pb-8">
                      <div className="flex flex-col md:flex-row justify-center items-center gap-6 text-sm font-mono mb-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            timeoutRefs.current.forEach(timeout => clearTimeout(timeout))
                            timeoutRefs.current = []
                            if (ambienceAudioRef.current) {
                              ambienceAudioRef.current.pause()
                              ambienceAudioRef.current.currentTime = 0
                            }
                            setUnlockState('idle')
                            goHome()
                            setTimeout(() => {
                              window.scrollTo({ top: 0, behavior: 'auto' })
                            }, 0)
                          }}
                          className="text-gray-400 hover:text-white transition-colors cursor-pointer"
                        >
                          BACK TO HOME
                        </button>
                        <span className="text-gray-700">|</span>
                        <a href="#contact" className="text-gray-400 hover:text-white transition-colors">
                          CONTACT
                        </a>
                        <span className="text-gray-700">|</span>
                        <a href="#instagram" className="text-gray-400 hover:text-white transition-colors">
                          INSTAGRAM
                        </a>
                      </div>
                      <div className="text-center text-xs text-gray-600 font-mono">
                        © 2026 RUN PRODUCTIONS – ESCAPE ROOMS
                      </div>
                    </footer>
                  </div>
                </div>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </>
  )
}
