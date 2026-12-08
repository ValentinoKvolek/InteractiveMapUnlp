import { useState, useEffect, useRef, useContext } from 'react'
import { createPortal } from 'react-dom'
import { Handle, Position } from '@xyflow/react'
import { ESTADOS } from '../hooks/useCarrera'
import { useTheme } from '../context/ThemeContext'
import { PickerContext } from '../context/pickerContext'

const ESTADO_LABELS = {
  [ESTADOS.BLOQUEADA]:       'Bloqueada',
  [ESTADOS.DISPONIBLE]:      'Disponible',
  [ESTADOS.CURSANDO]:        'Cursando',
  [ESTADOS.REGULAR]:         'Regular',
  [ESTADOS.FINAL_PENDIENTE]: 'Final pendiente',
  [ESTADOS.APROBADA]:        'Aprobada',
}

const OPCIONES = [
  ESTADOS.DISPONIBLE,
  ESTADOS.CURSANDO,
  ESTADOS.REGULAR,
  ESTADOS.FINAL_PENDIENTE,
  ESTADOS.APROBADA,
]

function calcularPickerPos(rect) {
  const pickerWidth = 200
  const estimatedHeight = 206
  const margin = 8
  const centeredLeft = rect.left + rect.width / 2 - pickerWidth / 2
  const left = Math.max(margin, Math.min(centeredLeft, window.innerWidth - pickerWidth - margin))
  const fitsBelow = rect.bottom + 6 + estimatedHeight <= window.innerHeight - margin
  const fitsAbove = rect.top - 6 - estimatedHeight >= margin
  const openAbove = !fitsBelow && fitsAbove
  if (openAbove) {
    return {
      top: null,
      bottom: window.innerHeight - rect.top + 6,
      left,
      openAbove: true,
    }
  }
  const top = Math.max(margin, Math.min(rect.bottom + 6, window.innerHeight - estimatedHeight - margin))
  return {
    top,
    bottom: null,
    left,
    openAbove: false,
  }
}

export function MateriaNode({ data }) {
  const { theme: t } = useTheme()
  const { abiertoId, pickerVisibleId, abrir, confirmarApertura, cerrar } = useContext(PickerContext)
  const { materia, estado, onFijar, puedeRendirFinal, correlativasFaltantes } = data
  const cfg           = t.estados[estado] || t.estados[ESTADOS.BLOQUEADA]
  const bloqueada     = estado === ESTADOS.BLOQUEADA
  const abierto       = !bloqueada && abiertoId === materia.id
  const pickerVisible = abierto && pickerVisibleId === materia.id

  const [pickerPos, setPickerPos] = useState({ top: 0, bottom: null, left: 0, openAbove: false })
  const nodeRef       = useRef(null)
  const backdropRef   = useRef(null)
  const pickerRef     = useRef(null)
  const maxTouchesRef = useRef(0)

  // Captura gestos táctiles sobre el backdrop: bloquea pan/zoom y cierra al tocar fuera con un dedo
  useEffect(() => {
    if (!abierto) return
    const backdrop = backdropRef.current
    if (!backdrop) return

    maxTouchesRef.current = 0

    function onTouchStart(e) {
      e.preventDefault()
      e.stopPropagation()
      if (e.touches.length === 1) {
        maxTouchesRef.current = 1
      } else {
        maxTouchesRef.current = Math.max(maxTouchesRef.current, e.touches.length)
      }
    }

    function onTouchMove(e) {
      e.preventDefault()
      e.stopPropagation()
    }

    function onTouchEnd(e) {
      e.preventDefault()
      e.stopPropagation()
      if (e.touches.length === 0) {
        const wasSingleTouch = maxTouchesRef.current <= 1
        maxTouchesRef.current = 0
        if (wasSingleTouch) cerrar()
      }
    }

    function onTouchCancel() {
      maxTouchesRef.current = 0
    }

    backdrop.addEventListener('touchstart', onTouchStart, { passive: false })
    backdrop.addEventListener('touchmove', onTouchMove, { passive: false })
    backdrop.addEventListener('touchend', onTouchEnd, { passive: false })
    backdrop.addEventListener('touchcancel', onTouchCancel)

    return () => {
      backdrop.removeEventListener('touchstart', onTouchStart)
      backdrop.removeEventListener('touchmove', onTouchMove)
      backdrop.removeEventListener('touchend', onTouchEnd)
      backdrop.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [abierto, cerrar])

  async function handleClick(e) {
    if (bloqueada) return
    e.stopPropagation()
    if (abierto) {
      cerrar()
      return
    }
    const res = await abrir(materia.id)
    if (!res?.ok || !nodeRef.current) return
    const posicionarYAbrir = () => {
      if (!nodeRef.current) return
      const rect = nodeRef.current.getBoundingClientRect()
      setPickerPos(calcularPickerPos(rect))
      confirmarApertura(materia.id)
    }
    if (res.animo) {
      requestAnimationFrame(posicionarYAbrir)
    } else {
      posicionarYAbrir()
    }
  }

  function handleSelect(e, nuevoEstado) {
    e.stopPropagation()
    onFijar(nuevoEstado)
    cerrar()
  }

  return (
    <>
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />

      <div ref={nodeRef}>
        <div
          onClick={handleClick}
          style={{
            background: cfg.bg,
            border: `1px solid ${abierto ? t.borderActive : cfg.border}`,
            cursor: bloqueada ? 'default' : 'pointer',
            width: 200,
            borderRadius: 8,
            padding: '10px 12px',
            transition: 'border-color 0.15s ease, opacity 0.15s ease',
            opacity: bloqueada ? 0.4 : 1,
            userSelect: 'none',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6, gap: 6 }}>
            <span style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", color: cfg.badgeText, opacity: 0.6, fontWeight: 600, letterSpacing: '0.5px', marginTop: 1 }}>
              {materia.id}
            </span>
            <span style={{ fontSize: 9, background: cfg.badgeBg, color: cfg.badgeText, border: `1px solid ${cfg.border}`, borderRadius: 4, padding: '1px 5px', fontWeight: 600, letterSpacing: '0.3px', whiteSpace: 'nowrap' }}>
              {ESTADO_LABELS[estado]}
            </span>
          </div>

          <p style={{ fontSize: 11, fontWeight: 500, color: cfg.text, lineHeight: 1.4, margin: 0 }}>
            {materia.nombre}
          </p>

          {estado === ESTADOS.REGULAR && (
            <div style={{ marginTop: 6, borderTop: `1px solid ${cfg.border}`, paddingTop: 5 }}>
              <p style={{ fontSize: 9, color: puedeRendirFinal ? '#6a9a6a' : (t.name === 'dark' ? '#e07a7a' : '#8b3030'), margin: 0 }}>
                {puedeRendirFinal
                  ? 'Habilitado para rendir final'
                  : (correlativasFaltantes?.length > 0 ? 'Faltan correlativas para rendir:' : 'Faltan correlativas para rendir')}
              </p>
              {!puedeRendirFinal && correlativasFaltantes?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 4 }}>
                  {correlativasFaltantes.map(m => (
                    <span
                      key={m.id}
                      title={m.nombre}
                      style={{
                        fontSize: 8.5,
                        fontFamily: "'DM Mono', monospace",
                        fontWeight: 600,
                        letterSpacing: '0.4px',
                        color: cfg.text,
                        background: cfg.badgeBg,
                        border: `1px solid ${cfg.border}`,
                        borderRadius: 3,
                        padding: '0.5px 4px',
                        lineHeight: 1.35,
                      }}
                    >
                      {m.id}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {estado === ESTADOS.FINAL_PENDIENTE && (
            <div style={{ marginTop: 6, borderTop: `1px solid ${cfg.border}`, paddingTop: 5 }}>
              <p style={{ fontSize: 9, color: cfg.text, opacity: 0.7, margin: '0 0 4px' }}>
                Final rendido — pendiente de acreditación
              </p>
              {correlativasFaltantes?.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 3 }}>
                  <span style={{ fontSize: 9, color: cfg.badgeText, opacity: 0.75, marginRight: 1 }}>
                    Debe:
                  </span>
                  {correlativasFaltantes.map(m => (
                    <span
                      key={m.id}
                      title={m.nombre}
                      style={{
                        fontSize: 8.5,
                        fontFamily: "'DM Mono', monospace",
                        fontWeight: 600,
                        letterSpacing: '0.4px',
                        color: cfg.text,
                        background: cfg.badgeBg,
                        border: `1px solid ${cfg.border}`,
                        borderRadius: 3,
                        padding: '0.5px 4px',
                        lineHeight: 1.35,
                      }}
                    >
                      {m.id}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {materia.esTesina && (
            <p style={{ fontSize: 9, color: cfg.badgeText, opacity: 0.5, marginTop: 5, borderTop: `1px solid ${cfg.border}`, paddingTop: 4 }}>
              {materia.nota || 'Requiere completar el plan de estudios'}
            </p>
          )}
          {materia.esOptativa && (
            <p style={{ fontSize: 9, color: cfg.badgeText, opacity: 0.5, marginTop: 4 }}>Optativa</p>
          )}

          {/* Puntito indicador */}
          {!bloqueada && (
            <div style={{
              position: 'absolute',
              top: 8, right: 8,
              width: 5, height: 5,
              borderRadius: '50%',
              background: abierto ? t.accent : cfg.border,
              opacity: abierto ? 1 : 0.4,
              transition: 'background 0.15s, opacity 0.15s',
            }} />
          )}
        </div>
      </div>

      {/* Picker renderizado como portal en document.body — fuera del DOM de ReactFlow */}
      {abierto && createPortal(
        <>
          {/* Backdrop invisible: cierra el modal al tocar fuera y evita mover/zoomear el mapa */}
          <div
            ref={backdropRef}
            onMouseDown={e => {
              e.preventDefault()
              e.stopPropagation()
              cerrar()
            }}
            onClick={e => {
              e.stopPropagation()
              cerrar()
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 99998,
              background: 'transparent',
              touchAction: 'none',
            }}
          />
          {pickerVisible && (
            <div
              ref={pickerRef}
              onMouseDown={e => e.stopPropagation()}
              style={{
                position: 'fixed',
                top: pickerPos.openAbove ? undefined : pickerPos.top,
                bottom: pickerPos.openAbove ? pickerPos.bottom : undefined,
                left: pickerPos.left,
                zIndex: 99999,
                width: 200,
                background: t.header,
                border: `1px solid ${t.borderActive}`,
                borderRadius: 8,
                padding: 6,
                boxShadow: t.name === 'dark'
                  ? '0 8px 32px rgba(0,0,0,0.7)'
                  : '0 8px 24px rgba(0,0,0,0.18)',
                animation: 'scaleIn 0.12s cubic-bezier(0.22,1,0.36,1) both',
                transformOrigin: pickerPos.openAbove ? 'bottom center' : 'top center',
                touchAction: 'none',
              }}
            >
              <p style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", color: t.textMuted, letterSpacing: '1px', textTransform: 'uppercase', margin: '2px 6px 6px', userSelect: 'none' }}>
                Cambiar estado
              </p>
              {OPCIONES.map(op => {
                const opCfg  = t.estados[op]
                const activo = estado === op
                return (
                  <button
                    key={op}
                    onClick={e => handleSelect(e, op)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      width: '100%',
                      padding: '6px 8px',
                      textAlign: 'left',
                      background: activo ? opCfg.bg : 'transparent',
                      border: `1px solid ${activo ? opCfg.border : 'transparent'}`,
                      borderRadius: 5,
                      color: activo ? opCfg.text : t.textMuted,
                      fontSize: 11,
                      fontFamily: "'Outfit', system-ui, sans-serif",
                      cursor: 'pointer',
                      marginBottom: 2,
                      transition: 'background 0.1s, color 0.1s',
                      userSelect: 'none',
                    }}
                    onMouseEnter={e => {
                      if (!activo) {
                        e.currentTarget.style.background = opCfg.bg
                        e.currentTarget.style.color = opCfg.text
                      }
                    }}
                    onMouseLeave={e => {
                      if (!activo) {
                        e.currentTarget.style.background = 'transparent'
                        e.currentTarget.style.color = t.textMuted
                      }
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: opCfg.border, flexShrink: 0 }} />
                    {ESTADO_LABELS[op]}
                    {activo && (
                      <span style={{ marginLeft: 'auto', fontSize: 9, color: opCfg.badgeText, opacity: 0.6 }}>actual</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </>,
        document.body
      )}

      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </>
  )
}
