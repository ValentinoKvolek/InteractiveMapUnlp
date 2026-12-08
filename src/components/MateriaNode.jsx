import { useState, useEffect, useRef, useContext } from 'react'
import { createPortal } from 'react-dom'
import { Handle, Position } from '@xyflow/react'
import { ESTADOS } from '../hooks/useCarrera'
import { useTheme } from '../context/ThemeContext'
import { PickerContext } from '../context/pickerContext'
import { HighlightContext } from '../context/highlightContext'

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

function calcularPickerPos(rect, extraHeight = 0) {
  const pickerWidth = 200
  const estimatedHeight = 206 + extraHeight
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
  const { activeHover, highlightedNodes, onHoverCorrelativa, onLeaveCorrelativa } = useContext(HighlightContext)
  const { materia, estado, onFijar, puedeAprobar, puedeRendirFinal, correlativasFaltantes } = data
  const habilitadaParaAprobar = puedeAprobar ?? puedeRendirFinal
  const cfg           = t.estados[estado] || t.estados[ESTADOS.BLOQUEADA]
  const bloqueada     = estado === ESTADOS.BLOQUEADA
  const abierto       = !bloqueada && abiertoId === materia.id
  const pickerVisible = abierto && pickerVisibleId === materia.id

  const isDark              = t.name === 'dark'
  const isTargetHighlighted = activeHover?.targetId === materia.id
  const isOriginHighlighted = activeHover?.fromId === materia.id
  const isOnHighlightPath   = Boolean(highlightedNodes?.has(materia.id))
  const isDimmedByHover     = Boolean(activeHover) && !isOnHighlightPath

  const yellowBorder = isDark ? '#FACC15' : '#EAB308'
  const nodeBorderColor = isTargetHighlighted
    ? yellowBorder
    : (isOnHighlightPath && !isOriginHighlighted)
      ? (isDark ? 'rgba(250, 204, 21, 0.7)' : 'rgba(234, 179, 8, 0.8)')
      : (abierto ? t.borderActive : cfg.border)
  const nodeBoxShadow = isTargetHighlighted
    ? (isDark
        ? '0 0 0 2px #FACC15, 0 0 18px rgba(250, 204, 21, 0.55), 0 0 34px rgba(250, 204, 21, 0.25)'
        : '0 0 0 2.5px #FACC15, 0 0 16px rgba(234, 179, 8, 0.55), 0 0 28px rgba(250, 204, 21, 0.3)')
    : 'none'
  const nodeOpacity = isTargetHighlighted || isOnHighlightPath
    ? 1
    : isDimmedByHover
      ? (bloqueada ? 0.18 : 0.38)
      : (bloqueada ? 0.4 : 1)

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
      const extraHeight = !habilitadaParaAprobar
        ? 28 + Math.ceil((correlativasFaltantes?.length || 1) / 3) * 14
        : 0
      setPickerPos(calcularPickerPos(rect, extraHeight))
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
    if (nuevoEstado === ESTADOS.APROBADA && !habilitadaParaAprobar) return
    onFijar(nuevoEstado)
    cerrar()
  }

  function renderCorrelativaChip(m) {
    const isChipHovered = activeHover?.fromId === materia.id && activeHover?.targetId === m.id
    return (
      <span
        key={m.id}
        title={m.nombre}
        onMouseEnter={() => onHoverCorrelativa(materia.id, m.id)}
        onMouseLeave={() => onLeaveCorrelativa(materia.id, m.id)}
        style={{
          fontSize: 8.5,
          fontFamily: "'DM Mono', monospace",
          fontWeight: 600,
          letterSpacing: '0.4px',
          color: isChipHovered ? (isDark ? '#FEF08A' : '#854D0E') : cfg.text,
          background: isChipHovered ? (isDark ? 'rgba(250, 204, 21, 0.18)' : '#FEF9C3') : cfg.badgeBg,
          border: `1px solid ${isChipHovered ? yellowBorder : cfg.border}`,
          boxShadow: isChipHovered
            ? (isDark ? '0 0 8px rgba(250, 204, 21, 0.45)' : '0 0 6px rgba(234, 179, 8, 0.35)')
            : 'none',
          borderRadius: 3,
          padding: '0.5px 4px',
          lineHeight: 1.35,
          cursor: 'pointer',
          transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        {m.id}
      </span>
    )
  }

  return (
    <>
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />

      <div ref={nodeRef}>
        <div
          onClick={handleClick}
          style={{
            background: cfg.bg,
            border: `1px solid ${nodeBorderColor}`,
            boxShadow: nodeBoxShadow,
            cursor: bloqueada ? 'default' : 'pointer',
            width: 200,
            borderRadius: 8,
            padding: '10px 12px',
            transition: 'border-color 0.18s ease, box-shadow 0.2s ease, opacity 0.2s ease',
            opacity: nodeOpacity,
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
              <p style={{ fontSize: 9, color: puedeRendirFinal ? '#6a9a6a' : (isDark ? '#e07a7a' : '#8b3030'), margin: 0 }}>
                {puedeRendirFinal
                  ? 'Habilitado para rendir final'
                  : (correlativasFaltantes?.length > 0 ? 'Faltan correlativas para rendir:' : 'Faltan correlativas para rendir')}
              </p>
              {!puedeRendirFinal && correlativasFaltantes?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 4 }}>
                  {correlativasFaltantes.map(renderCorrelativaChip)}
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
                  {correlativasFaltantes.map(renderCorrelativaChip)}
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
                const opCfg         = t.estados[op]
                const activo        = estado === op
                const deshabilitada = op === ESTADOS.APROBADA && !habilitadaParaAprobar
                return (
                  <button
                    key={op}
                    type="button"
                    disabled={deshabilitada}
                    aria-disabled={deshabilitada}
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
                      opacity: deshabilitada ? 0.45 : 1,
                      fontSize: 11,
                      fontFamily: "'Outfit', system-ui, sans-serif",
                      cursor: deshabilitada ? 'not-allowed' : 'pointer',
                      marginBottom: 2,
                      transition: 'background 0.1s, color 0.1s',
                      userSelect: 'none',
                    }}
                    onMouseEnter={e => {
                      if (!activo && !deshabilitada) {
                        e.currentTarget.style.background = opCfg.bg
                        e.currentTarget.style.color = opCfg.text
                      }
                    }}
                    onMouseLeave={e => {
                      if (!activo && !deshabilitada) {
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
                    {deshabilitada && !activo && (
                      <svg
                        aria-hidden="true"
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ marginLeft: 'auto', flexShrink: 0, opacity: 0.75 }}
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    )}
                  </button>
                )
              })}
              {!habilitadaParaAprobar && (
                <div
                  title={correlativasFaltantes?.length > 0
                    ? `Debés aprobar: ${correlativasFaltantes.map(m => `${m.id} (${m.nombre})`).join(', ')}`
                    : 'Debe correlativas sin aprobar'}
                  style={{
                    margin: '3px 2px 2px',
                    padding: '5px 7px',
                    borderRadius: 5,
                    background: isDark ? 'rgba(184, 37, 67, 0.10)' : 'rgba(128, 0, 32, 0.05)',
                    border: `1px solid ${t.border}`,
                    fontSize: 9.5,
                    lineHeight: 1.4,
                    color: t.textMuted,
                    userSelect: 'none',
                  }}
                >
                  {correlativasFaltantes?.length > 0 ? (
                    <>
                      <span>{correlativasFaltantes.length === 1 ? 'Para aprobar falta: ' : 'Para aprobar faltan: '}</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontWeight: 600, color: t.textSecondary }}>
                        {correlativasFaltantes.map(m => m.id).join(', ')}
                      </span>
                    </>
                  ) : (
                    'Debe correlativas sin aprobar'
                  )}
                </div>
              )}
            </div>
          )}
        </>,
        document.body
      )}

      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </>
  )
}
