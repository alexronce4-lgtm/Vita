import { useState, useEffect, useRef, useCallback } from 'react'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts'

// ─── Constants ───────────────────────────────────────────────────────────────
const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY
const MAX_POINTS = 30
const CLAUDE_COOLDOWN_MS = 5 * 60 * 1000

const STATES = {
  HAPPY:      { label: 'HAPPY',      emoji: '😊', color: '#00F5A0', aura: '#00F5A0' },
  STRESSED:   { label: 'STRESSED',   emoji: '😰', color: '#FFD60A', aura: '#FFD60A' },
  SLEEPY:     { label: 'SLEEPY',     emoji: '😴', color: '#5AC8FA', aura: '#5AC8FA' },
  OVERWORKED: { label: 'OVERWORKED', emoji: '🔥', color: '#FF9F0A', aura: '#FF9F0A' },
  BURNOUT:    { label: 'BURNOUT',    emoji: '🆘', color: '#FF375F', aura: '#FF375F' },
}

// ─── Simulation ───────────────────────────────────────────────────────────────
let simTime = 0
function generateSimData(prev) {
  simTime += 1
  const hrBase = 75 + Math.sin(simTime * 0.08) * 20
  const hr = Math.round(hrBase + (Math.random() - 0.5) * 8)
  const temp = prev
    ? Math.max(35, Math.min(38, prev.temp + (Math.random() - 0.5) * 0.15))
    : 36.5
  const humidity = prev
    ? Math.max(40, Math.min(80, prev.humidity + (Math.random() - 0.5) * 1.5))
    : 60
  const movement = Math.max(0, Math.min(10, (Math.random() * 3)))
  const light = Math.max(0, Math.min(100, 50 + Math.sin(simTime * 0.05) * 30 + (Math.random() - 0.5) * 10))
  const stress = Math.round(
    Math.min(100, Math.max(0,
      ((hr - 60) / 60) * 40 +
      (Math.abs(temp - 36.5) / 1.5) * 20 +
      (1 - movement / 10) * 20 +
      (Math.random() - 0.5) * 10
    ))
  )
  return { hr, temp: parseFloat(temp.toFixed(1)), humidity: Math.round(humidity), movement: parseFloat(movement.toFixed(1)), light: Math.round(light), stress }
}

// ─── Claude API ───────────────────────────────────────────────────────────────
async function fetchClaudeMessage(score, hr, inactiveMinutes) {
  const prompt = `You are Vitagotchi, a caring wellness companion. The user's stress score just hit ${score}/100. Heart rate: ${hr} BPM. They haven't moved in ${inactiveMinutes} minutes. Generate a short, warm, first-person message (max 20 words) to help them pause and breathe.`
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 80,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  const data = await response.json()
  return data.content?.[0]?.text ?? "Take a deep breath. You've got this. 💚"
}

// ─── Tiger SVG Character ──────────────────────────────────────────────────────
function TigerCharacter({ state }) {
  const isHappy    = state === 'HAPPY'
  const isStressed = state === 'STRESSED'
  const isSleepy   = state === 'SLEEPY'
  const isOverwork = state === 'OVERWORKED'
  const isBurnout  = state === 'BURNOUT'
  const stateColor = STATES[state]?.color ?? '#00F5A0'

  const animClass = isBurnout   ? 'state-burnout'
    : isOverwork  ? 'state-overworked'
    : isStressed  ? 'state-stressed'
    : isSleepy    ? 'state-sleepy'
    : 'state-happy'

  // Eyes per state
  const renderEyes = () => {
    if (isSleepy) return (
      <g>
        {/* Droopy half-closed eyes */}
        <ellipse cx="112" cy="118" rx="16" ry="10" fill="#fff"/>
        <ellipse cx="168" cy="118" rx="16" ry="10" fill="#fff"/>
        {/* Half-lid */}
        <rect x="96" y="108" width="32" height="10" rx="4" fill="#E8845A"/>
        <rect x="152" y="108" width="32" height="10" rx="4" fill="#E8845A"/>
        <ellipse cx="112" cy="120" rx="8" ry="5" fill="#2a1a0a"/>
        <ellipse cx="168" cy="120" rx="8" ry="5" fill="#2a1a0a"/>
      </g>
    )
    if (isBurnout) return (
      <g>
        {/* Crying teary eyes */}
        <ellipse cx="112" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="168" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="112" cy="118" rx="10" ry="10" fill="#FF375F"/>
        <ellipse cx="168" cy="118" rx="10" ry="10" fill="#FF375F"/>
        <circle cx="109" cy="114" r="4" fill="#fff"/>
        <circle cx="165" cy="114" r="4" fill="#fff"/>
        {/* Tear streams */}
        <ellipse cx="106" cy="134" rx="4" ry="7" fill="#5AC8FA" opacity="0.9" className="tear" style={{ animationDelay: '0s' }}/>
        <ellipse cx="174" cy="134" rx="4" ry="7" fill="#5AC8FA" opacity="0.9" className="tear" style={{ animationDelay: '0.3s' }}/>
      </g>
    )
    if (isOverwork) return (
      <g>
        {/* Strained eyes with steam/heat */}
        <ellipse cx="112" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="168" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="114" cy="118" rx="10" ry="10" fill="#FF9F0A"/>
        <ellipse cx="170" cy="118" rx="10" ry="10" fill="#FF9F0A"/>
        <circle cx="111" cy="114" r="3.5" fill="#fff"/>
        <circle cx="167" cy="114" r="3.5" fill="#fff"/>
        {/* Furrowed brow lines */}
        <line x1="96" y1="98" x2="128" y2="105" stroke="#CC5500" strokeWidth="4" strokeLinecap="round"/>
        <line x1="152" y1="105" x2="184" y2="98" stroke="#CC5500" strokeWidth="4" strokeLinecap="round"/>
        {/* Red cheeks */}
        <ellipse cx="88" cy="138" rx="14" ry="9" fill="#FF375F" opacity="0.55"/>
        <ellipse cx="192" cy="138" rx="14" ry="9" fill="#FF375F" opacity="0.55"/>
      </g>
    )
    if (isStressed) return (
      <g>
        {/* Worried wide eyes */}
        <ellipse cx="112" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="168" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="112" cy="119" rx="10" ry="10" fill="#2a1a0a"/>
        <ellipse cx="168" cy="119" rx="10" ry="10" fill="#2a1a0a"/>
        <circle cx="109" cy="114" r="3.5" fill="#fff"/>
        <circle cx="165" cy="114" r="3.5" fill="#fff"/>
        {/* Worried brow */}
        <line x1="96" y1="100" x2="128" y2="106" stroke="#7a4a1a" strokeWidth="3.5" strokeLinecap="round"/>
        <line x1="152" y1="106" x2="184" y2="100" stroke="#7a4a1a" strokeWidth="3.5" strokeLinecap="round"/>
      </g>
    )
    // HAPPY — curved upward eyes with sparkle
    return (
      <g>
        <ellipse cx="112" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="168" cy="116" rx="17" ry="17" fill="#fff"/>
        <ellipse cx="113" cy="118" rx="10" ry="10" fill="#1a0d00"/>
        <ellipse cx="169" cy="118" rx="10" ry="10" fill="#1a0d00"/>
        <circle cx="110" cy="113" r="4" fill="#fff"/>
        <circle cx="166" cy="113" r="4" fill="#fff"/>
        {/* Happy curved top lash */}
        <path d="M 95 112 Q 112 103 129 112" stroke="#1a0d00" strokeWidth="3" fill="none" strokeLinecap="round"/>
        <path d="M 151 112 Q 168 103 185 112" stroke="#1a0d00" strokeWidth="3" fill="none" strokeLinecap="round"/>
        {/* Rosy cheeks */}
        <ellipse cx="88" cy="140" rx="15" ry="9" fill="#FF6B9D" opacity="0.5"/>
        <ellipse cx="192" cy="140" rx="15" ry="9" fill="#FF6B9D" opacity="0.5"/>
      </g>
    )
  }

  // Mouth per state
  const renderMouth = () => {
    if (isSleepy) return <path d="M 122 158 Q 140 164 158 158" stroke="#5AC8FA" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    if (isBurnout) return <path d="M 118 165 Q 140 152 162 165" stroke="#FF375F" strokeWidth="4" fill="none" strokeLinecap="round"/>
    if (isOverwork) return <path d="M 120 162 Q 140 154 160 162" stroke="#FF9F0A" strokeWidth="4" fill="none" strokeLinecap="round"/>
    if (isStressed) return <path d="M 122 162 Q 140 156 158 162" stroke="#FFD60A" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
    return <path d="M 115 158 Q 140 176 165 158" stroke="#00F5A0" strokeWidth="4" fill="none" strokeLinecap="round"/>
  }

  return (
    <div className="relative flex items-center justify-center" style={{ width: 300, height: 320 }}>
      {/* Outer aura glow */}
      <div className="aura absolute rounded-full" style={{
        width: 280, height: 280,
        background: `radial-gradient(circle, ${stateColor}30 0%, transparent 70%)`,
        top: 20, left: 10,
      }}/>
      <div className="absolute rounded-full" style={{
        width: 200, height: 200,
        background: `radial-gradient(circle, ${stateColor}18 0%, transparent 70%)`,
        top: 60, left: 50,
        animation: 'aura-pulse 1.8s ease-in-out infinite 0.4s',
      }}/>

      <div className={animClass} style={{ position: 'absolute', top: 10 }}>
        <svg width="280" height="300" viewBox="0 0 280 300" xmlns="http://www.w3.org/2000/svg">

          {/* ── Shadow ── */}
          <ellipse cx="140" cy="288" rx="55" ry="10" fill={stateColor} opacity="0.18"/>

          {/* ── Tail (behind body) ── */}
          <path d="M 195 210 Q 240 200 255 230 Q 268 258 240 265 Q 218 270 210 250" stroke="#E8845A" strokeWidth="18" fill="none" strokeLinecap="round"/>
          {/* Tail stripes */}
          <path d="M 220 208 Q 238 204 248 218" stroke="#1a0d00" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.6"/>
          <path d="M 235 230 Q 252 230 252 244" stroke="#1a0d00" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.6"/>
          {/* Tail tip fluffy */}
          <ellipse cx="228" cy="262" rx="18" ry="14" fill="#fff" opacity="0.9"/>
          <ellipse cx="228" cy="262" rx="12" ry="9" fill="#F5A06A" opacity="0.7"/>

          {/* ── Legs ── */}
          <ellipse cx="108" cy="262" rx="26" ry="20" fill="#E8845A"/>
          <ellipse cx="172" cy="262" rx="26" ry="20" fill="#E8845A"/>
          {/* Paws */}
          <ellipse cx="108" cy="276" rx="22" ry="12" fill="#F5A06A"/>
          <ellipse cx="172" cy="276" rx="22" ry="12" fill="#F5A06A"/>
          {/* Toe lines */}
          <line x1="100" y1="280" x2="100" y2="286" stroke="#cc7744" strokeWidth="2" strokeLinecap="round"/>
          <line x1="108" y1="282" x2="108" y2="288" stroke="#cc7744" strokeWidth="2" strokeLinecap="round"/>
          <line x1="116" y1="280" x2="116" y2="286" stroke="#cc7744" strokeWidth="2" strokeLinecap="round"/>
          <line x1="164" y1="280" x2="164" y2="286" stroke="#cc7744" strokeWidth="2" strokeLinecap="round"/>
          <line x1="172" y1="282" x2="172" y2="288" stroke="#cc7744" strokeWidth="2" strokeLinecap="round"/>
          <line x1="180" y1="280" x2="180" y2="286" stroke="#cc7744" strokeWidth="2" strokeLinecap="round"/>
          {/* Leg stripes */}
          <line x1="96" y1="256" x2="120" y2="252" stroke="#1a0d00" strokeWidth="4" strokeLinecap="round" opacity="0.45"/>
          <line x1="160" y1="252" x2="184" y2="256" stroke="#1a0d00" strokeWidth="4" strokeLinecap="round" opacity="0.45"/>

          {/* ── Body ── */}
          <ellipse cx="140" cy="210" rx="70" ry="62" fill="#E8845A"/>
          {/* Body stripes */}
          <path d="M 100 178 Q 110 210 98 240" stroke="#1a0d00" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.3"/>
          <path d="M 180 178 Q 170 210 182 240" stroke="#1a0d00" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.3"/>
          <path d="M 120 172 Q 128 210 118 245" stroke="#1a0d00" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.2"/>
          <path d="M 160 172 Q 152 210 162 245" stroke="#1a0d00" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.2"/>
          {/* Belly white */}
          <ellipse cx="140" cy="218" rx="40" ry="38" fill="#FFF0E0" opacity="0.85"/>
          {/* Body shine */}
          <ellipse cx="116" cy="192" rx="18" ry="12" fill="rgba(255,255,255,0.2)" transform="rotate(-20 116 192)"/>

          {/* ── Arms ── */}
          <ellipse cx="74" cy="200" rx="20" ry="32" fill="#E8845A" transform="rotate(-20 74 200)"/>
          <ellipse cx="206" cy="200" rx="20" ry="32" fill="#E8845A" transform="rotate(20 206 200)"/>
          {/* Arm paws */}
          <ellipse cx="62" cy="228" rx="16" ry="12" fill="#F5A06A"/>
          <ellipse cx="218" cy="228" rx="16" ry="12" fill="#F5A06A"/>

          {/* ── Head ── */}
          <ellipse cx="140" cy="112" rx="76" ry="72" fill="#E8845A"/>

          {/* ── Ears ── */}
          {/* Left ear */}
          <polygon points="76,58 56,22 100,46" fill="#E8845A"/>
          <polygon points="80,56 66,30 97,48" fill="#FF9B9B" opacity="0.8"/>
          {/* Right ear */}
          <polygon points="204,58 224,22 180,46" fill="#E8845A"/>
          <polygon points="200,56 214,30 183,48" fill="#FF9B9B" opacity="0.8"/>

          {/* ── Head stripes ── */}
          <path d="M 100 50 Q 118 80 108 110" stroke="#1a0d00" strokeWidth="8" fill="none" strokeLinecap="round" opacity="0.28"/>
          <path d="M 180 50 Q 162 80 172 110" stroke="#1a0d00" strokeWidth="8" fill="none" strokeLinecap="round" opacity="0.28"/>
          <path d="M 130 44 Q 136 75 130 106" stroke="#1a0d00" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.18"/>
          <path d="M 150 44 Q 144 75 150 106" stroke="#1a0d00" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.18"/>
          {/* Forehead stripe */}
          <path d="M 128 50 Q 140 42 152 50" stroke="#1a0d00" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.22"/>

          {/* ── Face white muzzle ── */}
          <ellipse cx="140" cy="148" rx="32" ry="24" fill="#FFF0E0" opacity="0.95"/>

          {/* ── Eyes ── */}
          {renderEyes()}

          {/* ── Nose ── */}
          <ellipse cx="140" cy="145" rx="8" ry="5" fill="#cc5522"/>
          <ellipse cx="140" cy="143" rx="5" ry="3" fill="#FF7755" opacity="0.6"/>

          {/* ── Mouth ── */}
          {renderMouth()}

          {/* ── Whiskers ── */}
          <line x1="70"  y1="148" x2="112" y2="146" stroke="#fff" strokeWidth="1.8" opacity="0.7" strokeLinecap="round"/>
          <line x1="70"  y1="155" x2="112" y2="153" stroke="#fff" strokeWidth="1.8" opacity="0.5" strokeLinecap="round"/>
          <line x1="168" y1="146" x2="210" y2="148" stroke="#fff" strokeWidth="1.8" opacity="0.7" strokeLinecap="round"/>
          <line x1="168" y1="153" x2="210" y2="155" stroke="#fff" strokeWidth="1.8" opacity="0.5" strokeLinecap="round"/>

          {/* ── Head shine ── */}
          <ellipse cx="118" cy="88" rx="20" ry="14" fill="rgba(255,255,255,0.18)" transform="rotate(-25 118 88)"/>
        </svg>

        {/* ── Sparkles (HAPPY) ── */}
        {isHappy && [
          { x: -20, y: 20, delay: '0s', size: 22 },
          { x: 290, y: 30, delay: '0.4s', size: 18 },
          { x: 10, y: 90, delay: '0.8s', size: 14 },
          { x: 270, y: 100, delay: '0.2s', size: 20 },
          { x: 50, y: -10, delay: '0.6s', size: 16 },
        ].map((s, i) => (
          <span key={i} className="sparkle absolute" style={{
            left: s.x, top: s.y, fontSize: s.size,
            animationDelay: s.delay,
          }}>✦</span>
        ))}

        {/* ── Sweat drops (STRESSED) ── */}
        {isStressed && [
          { x: 14, y: 60, delay: '0s' },
          { x: 250, y: 70, delay: '0.5s' },
          { x: 40, y: 30, delay: '1s' },
        ].map((d, i) => (
          <div key={i} className="sweat absolute" style={{
            left: d.x, top: d.y, animationDelay: d.delay,
            width: 10, height: 16,
            background: 'linear-gradient(180deg, #5AC8FA, #3aabff)',
            borderRadius: '50% 50% 50% 50% / 30% 30% 70% 70%',
            boxShadow: '0 0 8px #5AC8FA80',
          }}/>
        ))}

        {/* ── ZZZ bubbles (SLEEPY) ── */}
        {isSleepy && [0, 1, 2].map(i => (
          <span key={i} className="zzz absolute font-black" style={{
            fontSize: 14 + i * 6,
            animationDelay: `${i * 0.9}s`,
            right: -5 - i * 12,
            top: 20 - i * 22,
            color: '#5AC8FA',
            textShadow: '0 0 12px #5AC8FA',
            fontStyle: 'italic',
          }}>Z</span>
        ))}

        {/* ── Steam puffs (OVERWORKED / BURNOUT) ── */}
        {(isOverwork || isBurnout) && [0, 1, 2].map(i => (
          <div key={i} className="steam absolute" style={{
            animationDelay: `${i * 0.6}s`,
            left: 85 + (i - 1) * 40,
            top: -10,
            width: 22,
            height: 22,
            borderRadius: '50%',
            background: isBurnout
              ? 'radial-gradient(circle, #FF375F, #FF375F00)'
              : 'radial-gradient(circle, #FF9F0Aaa, #FF9F0A00)',
            boxShadow: isBurnout ? '0 0 16px #FF375F' : '0 0 16px #FF9F0A',
          }}/>
        ))}

        {/* ── Burnout alarm ── */}
        {isBurnout && (
          <span className="alarm-anim absolute" style={{
            top: -28, left: '50%', transform: 'translateX(-50%)',
            fontSize: 28, filter: 'drop-shadow(0 0 10px #FF375F)',
          }}>🚨</span>
        )}
      </div>
    </div>
  )
}

// ─── Speech Bubble ────────────────────────────────────────────────────────────
function SpeechBubble({ message, visible }) {
  if (!visible || !message) return null
  return (
    <div className="speech-enter relative mx-2" style={{ maxWidth: 320, zIndex: 10 }}>
      <div style={{
        background: 'rgba(13,13,26,0.92)',
        backdropFilter: 'blur(20px)',
        border: '1.5px solid transparent',
        backgroundClip: 'padding-box',
        borderRadius: 18,
        padding: '14px 18px',
        fontSize: 13,
        fontWeight: 500,
        lineHeight: 1.6,
        color: '#f0f0ff',
        boxShadow: '0 0 30px rgba(0,245,160,0.25), 0 8px 32px rgba(0,0,0,0.5)',
        position: 'relative',
      }}>
        {/* Gradient border via pseudo-overlay */}
        <div style={{
          position: 'absolute', inset: 0, borderRadius: 18, padding: 1.5,
          background: 'linear-gradient(135deg, #00F5A0, #BF5AF2)',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          pointerEvents: 'none',
        }}/>
        {message}
      </div>
      {/* Tail */}
      <div style={{
        position: 'absolute', bottom: -12, left: '50%', transform: 'translateX(-50%)',
        width: 0, height: 0,
        borderLeft: '12px solid transparent',
        borderRight: '12px solid transparent',
        borderTop: '12px solid rgba(13,13,26,0.92)',
        filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.4))',
      }}/>
    </div>
  )
}

// ─── Metric Card ──────────────────────────────────────────────────────────────
function MetricCard({ icon, label, value, unit, severity }) {
  const colors = { green: '#00F5A0', yellow: '#FFD60A', red: '#FF375F' }
  const c = colors[severity] || '#00F5A0'
  return (
    <div className="glass-card flex flex-col items-center gap-1.5 px-3 py-3 flex-1" style={{
      boxShadow: `0 0 20px ${c}20, inset 0 1px 0 rgba(255,255,255,0.08)`,
      borderColor: `${c}28`,
      minWidth: 82,
    }}>
      <span style={{ fontSize: 22 }}>{icon}</span>
      <span style={{
        fontSize: 10, fontWeight: 600, letterSpacing: 2,
        textTransform: 'uppercase', color: '#888',
      }}>{label}</span>
      <span style={{ fontSize: 20, fontWeight: 800, color: c, textShadow: `0 0 12px ${c}80` }}>
        {value}
        <span style={{ fontSize: 11, fontWeight: 400, color: '#555', marginLeft: 2 }}>{unit}</span>
      </span>
    </div>
  )
}

// ─── Mini Chart ───────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'rgba(13,13,26,0.95)', border: '1px solid #333',
      borderRadius: 8, padding: '4px 10px', fontSize: 12, color: '#fff',
    }}>
      {payload[0].value}
    </div>
  )
}

function MiniChart({ data, dataKey, color, label, domain, unit }) {
  const latest = data.length ? data[data.length - 1]?.[dataKey] : '--'
  return (
    <div className="glass-card flex flex-col p-4" style={{
      boxShadow: `0 0 24px ${color}15, inset 0 1px 0 rgba(255,255,255,0.06)`,
      borderColor: `${color}25`,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{
          fontSize: 11, fontWeight: 700, letterSpacing: 2,
          textTransform: 'uppercase', color,
          textShadow: `0 0 10px ${color}60`,
        }}>{label}</span>
        <span style={{ fontSize: 22, fontWeight: 900, color, textShadow: `0 0 15px ${color}80` }}>
          {latest}
          <span style={{ fontSize: 11, fontWeight: 400, color: '#555', marginLeft: 2 }}>{unit}</span>
        </span>
      </div>
      <ResponsiveContainer width="100%" height={80}>
        <LineChart data={data} margin={{ top: 2, right: 4, bottom: 0, left: -30 }}>
          <CartesianGrid stroke="#ffffff05" vertical={false}/>
          <XAxis dataKey="t" hide />
          <YAxis domain={domain} tick={{ fill: '#444', fontSize: 9 }} tickCount={3}/>
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone" dataKey={dataKey} stroke={color}
            strokeWidth={2.5} dot={false} isAnimationActive={false}
            style={{ filter: `drop-shadow(0 0 6px ${color})` }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// ─── Connection Badge ─────────────────────────────────────────────────────────
function ConnectionBadge({ connected }) {
  const c = connected ? '#00F5A0' : '#5AC8FA'
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 7,
      padding: '6px 14px', borderRadius: 50,
      background: `${c}14`, border: `1px solid ${c}40`,
      fontSize: 11, fontWeight: 600, color: c, letterSpacing: 0.5,
    }}>
      <span style={{
        width: 7, height: 7, borderRadius: '50%',
        background: c, boxShadow: `0 0 8px ${c}`,
        animation: 'aura-pulse 1.5s infinite',
      }}/>
      {connected ? 'ESP32 Connected' : 'Simulated Data'}
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData]               = useState(generateSimData(null))
  const [history, setHistory]         = useState([])
  const [wsConnected, setWsConnected] = useState(false)
  const [claudeMsg, setClaudeMsg]     = useState('')
  const [showBubble, setShowBubble]   = useState(false)
  const [stateTimer, setStateTimer]   = useState(0)
  const [currentState, setCurrentState] = useState('HAPPY')

  const lastClaudeRef = useRef(0)
  const lastMovement  = useRef(Date.now())
  const stateStartRef = useRef(Date.now())
  const prevDataRef   = useRef(null)

  const resolveState = useCallback((d, inactiveMin) => {
    if (inactiveMin >= 5) return 'SLEEPY'
    if (d.stress >= 85)   return 'BURNOUT'
    if (d.stress >= 70)   return 'OVERWORKED'
    if (d.stress >= 40)   return 'STRESSED'
    return 'HAPPY'
  }, [])

  const ingestData = useCallback((d) => {
    const t = new Date().toLocaleTimeString('en', { hour12: false })
    if (d.movement > 0.5) lastMovement.current = Date.now()
    const inactiveMin = Math.floor((Date.now() - lastMovement.current) / 60000)
    const state = resolveState(d, inactiveMin)

    setCurrentState(prev => {
      if (prev !== state) stateStartRef.current = Date.now()
      return state
    })
    setData(d)
    setHistory(h => [...h.slice(-(MAX_POINTS - 1)), { ...d, t }])

    const now = Date.now()
    if (state === 'BURNOUT' && now - lastClaudeRef.current > CLAUDE_COOLDOWN_MS) {
      lastClaudeRef.current = now
      const inactive = Math.floor((Date.now() - lastMovement.current) / 60000)
      fetchClaudeMessage(d.stress, d.hr, inactive)
        .then(msg => { setClaudeMsg(msg); setShowBubble(true); setTimeout(() => setShowBubble(false), 14000) })
        .catch(() => { setClaudeMsg("Hey, take a breath. Step away for just a moment. 💚"); setShowBubble(true); setTimeout(() => setShowBubble(false), 14000) })
    }
  }, [resolveState])

  useEffect(() => {
    let ws
    try {
      ws = new WebSocket('ws://localhost:8080')
      ws.onopen    = () => setWsConnected(true)
      ws.onclose   = () => setWsConnected(false)
      ws.onerror   = () => { try { ws.close() } catch {} setWsConnected(false) }
      ws.onmessage = (e) => { try { const d = JSON.parse(e.data); if (d.hr) ingestData(d) } catch {} }
    } catch {}
    return () => { try { ws?.close() } catch {} }
  }, [ingestData])

  useEffect(() => {
    const id = setInterval(() => {
      if (!wsConnected) {
        const next = generateSimData(prevDataRef.current)
        prevDataRef.current = next
        ingestData(next)
      }
    }, 2000)
    return () => clearInterval(id)
  }, [wsConnected, ingestData])

  useEffect(() => {
    const id = setInterval(() => setStateTimer(Math.floor((Date.now() - stateStartRef.current) / 1000)), 1000)
    return () => clearInterval(id)
  }, [])

  const forceBurnout = () => {
    lastClaudeRef.current = 0
    const d = { hr: 118, temp: 37.8, humidity: 72, movement: 0.1, light: 45, stress: 92 }
    prevDataRef.current = d
    ingestData(d)
  }

  const stateInfo   = STATES[currentState] ?? STATES.HAPPY
  const sc          = stateInfo.color
  const stressColor = data.stress >= 85 ? '#FF375F' : data.stress >= 70 ? '#FF9F0A' : data.stress >= 40 ? '#FFD60A' : '#00F5A0'
  const hrSev       = data.hr > 100 ? 'red' : data.hr > 85 ? 'yellow' : 'green'
  const tmpSev      = data.temp > 37.5 ? 'red' : data.temp > 37 ? 'yellow' : 'green'
  const humSev      = (data.humidity > 70 || data.humidity < 45) ? 'yellow' : 'green'
  const movSev      = data.movement < 1 ? 'yellow' : 'green'
  const stressSev   = data.stress >= 85 ? 'red' : data.stress >= 40 ? 'yellow' : 'green'
  const m = Math.floor(stateTimer / 60), s = stateTimer % 60

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', width: '100vw',
      background: 'linear-gradient(135deg, #0D0D1A 0%, #0A0A2E 50%, #0D0D1A 100%)',
      fontFamily: "'Space Grotesk', sans-serif",
      overflow: 'hidden',
      position: 'relative',
    }}>
      {/* Ambient background orbs */}
      <div style={{
        position: 'absolute', top: -120, left: -120, width: 400, height: 400,
        borderRadius: '50%',
        background: 'radial-gradient(circle, #BF5AF215 0%, transparent 70%)',
        pointerEvents: 'none',
      }}/>
      <div style={{
        position: 'absolute', bottom: -80, right: -80, width: 350, height: 350,
        borderRadius: '50%',
        background: 'radial-gradient(circle, #00F5A010 0%, transparent 70%)',
        pointerEvents: 'none',
      }}/>
      <div style={{
        position: 'absolute', top: '40%', right: '30%', width: 250, height: 250,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${sc}08 0%, transparent 70%)`,
        pointerEvents: 'none',
        transition: 'background 1s ease',
      }}/>

      {/* ── Header ── */}
      <div className="glass" style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 28px', borderBottom: '1px solid rgba(255,255,255,0.07)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="logo-glow" style={{
            fontSize: 22, fontWeight: 900, letterSpacing: 1,
            background: 'linear-gradient(90deg, #BF5AF2, #00F5A0)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            🐯 VITAGOTCHI
          </span>
          <span style={{
            fontSize: 10, color: '#444', fontWeight: 600,
            letterSpacing: 3, textTransform: 'uppercase',
          }}>
            Wellness Monitor
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ConnectionBadge connected={wsConnected} />
          <button
            onClick={forceBurnout}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.06)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
            style={{
              padding: '8px 20px', borderRadius: 50, fontSize: 11, fontWeight: 800,
              background: 'linear-gradient(135deg, #FF375F, #FF0A47)',
              boxShadow: '0 0 20px #FF375F60, inset 0 1px 0 rgba(255,255,255,0.2)',
              color: '#fff', border: 'none', cursor: 'pointer',
              letterSpacing: 1.5, textTransform: 'uppercase',
              transition: 'transform 0.15s cubic-bezier(0.34,1.56,0.64,1)',
            }}
          >
            🆘 Force Burnout
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Left Panel */}
        <div style={{
          width: '40%', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          gap: 10, padding: '12px 24px', flexShrink: 0,
          borderRight: '1px solid rgba(255,255,255,0.05)',
        }}>

          {/* Speech bubble */}
          <div style={{ minHeight: 80, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: '100%' }}>
            <SpeechBubble message={claudeMsg} visible={showBubble} />
          </div>

          {/* Tiger character */}
          <TigerCharacter state={currentState} />

          {/* State badge */}
          <div style={{
            fontSize: 13, fontWeight: 800, letterSpacing: 3,
            color: sc,
            background: `linear-gradient(135deg, ${sc}18, ${sc}08)`,
            border: `1.5px solid ${sc}50`,
            borderRadius: 50,
            padding: '7px 22px',
            textShadow: `0 0 16px ${sc}`,
            textTransform: 'uppercase',
            boxShadow: `0 0 20px ${sc}20`,
            transition: 'all 0.5s ease',
          }}>
            {stateInfo.emoji} {stateInfo.label}
          </div>

          {/* Timer */}
          <div style={{ fontSize: 11, color: sc, opacity: 0.55, fontFamily: 'monospace', letterSpacing: 2 }}>
            {m}:{String(s).padStart(2, '0')} in state
          </div>

          {/* Stress score */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%' }}>
            <div className="score-pulse" style={{
              fontSize: 76, fontWeight: 900, color: stressColor, lineHeight: 1,
              textShadow: `0 0 40px ${stressColor}`,
              transition: 'color 0.5s ease',
            }}>
              {data.stress}
            </div>
            <div style={{ fontSize: 10, color: '#555', letterSpacing: 3, textTransform: 'uppercase' }}>
              Stress Score
            </div>
            <div style={{
              width: '80%', height: 7, borderRadius: 50,
              background: 'rgba(255,255,255,0.06)',
              overflow: 'hidden',
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5)',
            }}>
              <div style={{
                height: '100%', borderRadius: 50,
                width: `${data.stress}%`,
                background: `linear-gradient(90deg, #00F5A0 0%, ${stressColor} 100%)`,
                boxShadow: `0 0 10px ${stressColor}`,
                transition: 'width 0.7s cubic-bezier(0.34,1.1,0.64,1)',
              }}/>
            </div>
          </div>
        </div>

        {/* Right Panel — charts */}
        <div style={{
          flex: 1, display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: '1fr 1fr',
          gap: 12, padding: 14, overflow: 'hidden',
        }}>
          <MiniChart data={history} dataKey="hr"       color="#FF375F" label="Heart Rate"   domain={[50,  130]} unit=" BPM"/>
          <MiniChart data={history} dataKey="temp"     color="#FF9F0A" label="Temperature"  domain={[34.5,38.5]} unit="°C"/>
          <MiniChart data={history} dataKey="humidity" color="#5AC8FA" label="Humidity"     domain={[35,  85]}  unit="%"/>
          <MiniChart data={history} dataKey="stress"   color="#BF5AF2" label="Stress Score" domain={[0,   100]} unit=""/>
        </div>
      </div>

      {/* ── Bottom Metric Bar ── */}
      <div style={{
        display: 'flex', gap: 8, padding: '10px 16px',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(13,13,26,0.6)',
        backdropFilter: 'blur(20px)',
        flexShrink: 0,
      }}>
        <MetricCard icon="❤️" label="Heart Rate"   value={data.hr}       unit=" BPM" severity={hrSev}    />
        <MetricCard icon="🌡️" label="Temperature"  value={data.temp}     unit="°C"  severity={tmpSev}   />
        <MetricCard icon="💧" label="Humidity"     value={data.humidity} unit="%"   severity={humSev}   />
        <MetricCard icon="⚡" label="Activity"     value={data.movement} unit=""    severity={movSev}   />
        <MetricCard icon="☀️" label="Light Level"  value={data.light}    unit=" lx" severity="green"    />
        <MetricCard icon="🧠" label="Stress Score" value={data.stress}   unit=""    severity={stressSev}/>
      </div>
    </div>
  )
}
