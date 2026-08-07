import { forwardRef } from 'react'
import logo from '../assets/logo.png'

const CARD_W = 600

export const RankCard = forwardRef(function RankCard(
  { carreraInfo, stats, porcentaje, rango, theme: t },
  ref
) {
  const items = [
    { label: 'Aprobadas',       value: stats.aprobadas },
    { label: 'Regularizadas',   value: stats.regulares },
    { label: 'Cursando',        value: stats.cursando },
    { label: 'Final pendiente', value: stats.pendientes },
  ]

  return (
    <div
      ref={ref}
      style={{
        width: CARD_W,
        background: t.name === 'dark'
          ? `radial-gradient(ellipse 100% 60% at 50% 0%, ${rango.glow} 0%, ${t.root} 55%)`
          : `radial-gradient(ellipse 100% 60% at 50% 0%, ${rango.glow} 0%, ${t.root} 60%)`,
        fontFamily: "'Outfit', system-ui, sans-serif",
        padding: '44px 44px 36px',
        display: 'flex',
        flexDirection: 'column',
        border: `1px solid ${t.border}`,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src={logo} alt="" style={{ width: 26, height: 26, borderRadius: '50%' }} />
          <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, fontWeight: 500, color: t.textMuted, letterSpacing: '2px', textTransform: 'uppercase' }}>
            Facultad de Informática · UNLP
          </span>
        </div>
        <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: t.textFaint, letterSpacing: '0.5px' }}>
          {new Date().toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
      </div>

      {/* Carrera */}
      <div style={{ marginBottom: 8, fontFamily: "'DM Mono', monospace", fontSize: 11, fontWeight: 500, color: t.accent, letterSpacing: '2px', textTransform: 'uppercase' }}>
        {carreraInfo.id} · Plan 2021
      </div>
      <h1 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 26, fontWeight: 700, color: t.textPrimary, margin: '0 0 36px', lineHeight: 1.2, letterSpacing: '-0.3px' }}>
        {carreraInfo.nombre}
      </h1>

      {/* Rango */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '38px 20px',
        marginBottom: 32,
        borderRadius: 16,
        background: t.card,
        border: `1px solid ${rango.color}`,
        boxShadow: `0 0 60px -10px ${rango.glow}`,
      }}>
        <RangoIcon color={rango.color} />
        <span style={{
          marginTop: 18,
          fontFamily: "'DM Mono', monospace",
          fontSize: 12,
          fontWeight: 500,
          color: rango.color,
          letterSpacing: '4px',
          textTransform: 'uppercase',
        }}>
          Rango
        </span>
        <span style={{
          fontFamily: "'Playfair Display', Georgia, serif",
          fontSize: 44,
          fontWeight: 700,
          color: t.textPrimary,
          letterSpacing: '-0.5px',
          lineHeight: 1.15,
          marginTop: 4,
        }}>
          {rango.label}
        </span>
      </div>

      {/* Porcentaje + barra */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 300, color: t.textMuted, letterSpacing: '0.3px' }}>
            Progreso de la carrera
          </span>
          <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 20, fontWeight: 600, color: t.textPrimary, letterSpacing: '-0.5px' }}>
            {porcentaje}%
          </span>
        </div>
        <div style={{ width: '100%', height: 8, background: t.border, borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ width: `${porcentaje}%`, height: '100%', background: rango.color, borderRadius: 4 }} />
        </div>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 36 }}>
        {items.map(it => (
          <div key={it.label} style={{
            background: t.card,
            border: `1px solid ${t.border}`,
            borderRadius: 10,
            padding: '16px 18px',
          }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 26, fontWeight: 600, color: t.textPrimary, lineHeight: 1, letterSpacing: '-0.5px' }}>
              {it.value}
            </div>
            <div style={{ fontSize: 10, fontWeight: 300, color: t.textMuted, marginTop: 6, letterSpacing: '0.6px', textTransform: 'uppercase' }}>
              {it.label}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div style={{ textAlign: 'center', paddingTop: 20, borderTop: `1px solid ${t.border}` }}>
        <span style={{ fontSize: 11, color: t.textFaint, letterSpacing: '0.2px' }}>
          Mapa de correlativas · Compartí y comparate con tus amigos
        </span>
      </div>
    </div>
  )
})

function RangoIcon({ color }) {
  return (
    <svg width="52" height="52" viewBox="0 0 24 24" fill="none">
      <path d="M12 2 L21 9 L18 21 L6 21 L3 9 Z" fill={color} opacity="0.18" stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 2 L21 9 L12 13 L3 9 Z" fill={color} opacity="0.5" stroke={color} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  )
}
