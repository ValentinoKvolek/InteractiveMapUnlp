import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import dagre from '@dagrejs/dagre'
import { ESTADOS } from '../hooks/useCarrera'
import { useTheme } from '../context/ThemeContext'
import { PickerContext } from '../context/pickerContext'
import { HighlightContext } from '../context/highlightContext'
import { useIsMobile } from '../hooks/useIsMobile'
import { MateriaNode } from './MateriaNode'
import { CorrelativaEdge } from './CorrelativaEdge'

const NODE_W = 200
const NODE_H = 95

function buildLayout(materias) {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'TB', nodesep: 50, ranksep: 80 })
  for (const m of materias) g.setNode(m.id, { width: NODE_W, height: NODE_H })
  for (const m of materias)
    for (const corrId of m.correlativasCursar) g.setEdge(corrId, m.id)
  dagre.layout(g)
  const positions = {}
  for (const m of materias) {
    const pos = g.node(m.id)
    positions[m.id] = { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 }
  }
  return positions
}

const EDGE_COLOR = {
  [ESTADOS.APROBADA]: '#2d5a2d',
  [ESTADOS.REGULAR]: '#8b1a1a',
  [ESTADOS.CURSANDO]: '#7a4a1a',
  [ESTADOS.DISPONIBLE]: '#5c2020',
  [ESTADOS.BLOQUEADA]: '#2a1515',
  [ESTADOS.FINAL_PENDIENTE]: '#b22222',
}

const nodeTypes = { materia: MateriaNode }
const edgeTypes = { correlativa: CorrelativaEdge }

function computeHighlightPath(materias, fromId, targetId) {
  const edgeIds = new Set()
  const nodeIds = new Set([fromId, targetId])

  const fromMateria = materias.find(m => m.id === fromId)
  if (fromMateria?.correlativasCursar.includes(targetId)) {
    edgeIds.add(`${targetId}->${fromId}`)
    return { edgeIds, nodeIds }
  }

  // Fallback para correlativas indirectas: ilumina todos los caminos dirigidos de targetId a fromId
  const forward = new Map()
  const backward = new Map()
  for (const m of materias) {
    for (const corrId of m.correlativasCursar) {
      if (!forward.has(corrId)) forward.set(corrId, [])
      forward.get(corrId).push(m.id)
      if (!backward.has(m.id)) backward.set(m.id, [])
      backward.get(m.id).push(corrId)
    }
  }

  const reachableFromTarget = new Set([targetId])
  const q1 = [targetId]
  while (q1.length) {
    const cur = q1.shift()
    for (const nxt of forward.get(cur) || []) {
      if (!reachableFromTarget.has(nxt)) {
        reachableFromTarget.add(nxt)
        q1.push(nxt)
      }
    }
  }

  const canReachFrom = new Set([fromId])
  const q2 = [fromId]
  while (q2.length) {
    const cur = q2.shift()
    for (const prev of backward.get(cur) || []) {
      if (!canReachFrom.has(prev)) {
        canReachFrom.add(prev)
        q2.push(prev)
      }
    }
  }

  for (const m of materias) {
    if (!reachableFromTarget.has(m.id) || !canReachFrom.has(m.id)) continue
    nodeIds.add(m.id)
    for (const corrId of m.correlativasCursar) {
      if (reachableFromTarget.has(corrId) && canReachFrom.has(corrId)) {
        edgeIds.add(`${corrId}->${m.id}`)
      }
    }
  }

  return { edgeIds, nodeIds }
}

const PRIORIDAD_FOCO = [ESTADOS.CURSANDO, ESTADOS.FINAL_PENDIENTE, ESTADOS.REGULAR, ESTADOS.DISPONIBLE, ESTADOS.APROBADA]

function getIdsParaFoco(progreso, materias) {
  for (const estado of PRIORIDAD_FOCO) {
    const ids = materias.filter(m => progreso[m.id] === estado).map(m => m.id)
    if (ids.length > 0) return ids
  }
  return materias.map(m => m.id)
}

function FlowInner({ materias, progreso, fijarEstado, puedeAprobar, puedeRendirFinal, correlativasFinalFaltantes, theme: t }) {
  const { fitView, setViewport, setCenter, getNode, getViewport } = useReactFlow()
  const isMobile = useIsMobile()
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [modalState, setModalState] = useState({ id: null, listo: false })
  const [hoveredCorrelativa, setHoveredCorrelativa] = useState(null)
  const initialFitDone = useRef(false)
  const wrapperRef = useRef(null)
  const openSeqRef = useRef(0)

  // Layout se recalcula solo cuando cambia la carrera (materias)
  const positions = useMemo(() => buildLayout(materias), [materias])

  const abiertoActivoId = useMemo(() => {
    const id = modalState.id
    if (!id) return null
    if (!materias.some(m => m.id === id)) return null
    const est = progreso[id]
    if (!est || est === ESTADOS.BLOQUEADA) return null
    return id
  }, [modalState.id, materias, progreso])

  const modalAbierto = abiertoActivoId !== null
  const pickerVisibleId = modalState.listo ? abiertoActivoId : null

  const cerrar = useCallback(() => {
    openSeqRef.current += 1
    setModalState({ id: null, listo: false })
  }, [])

  const abrir = useCallback(async (id) => {
    const seq = ++openSeqRef.current
    const node = getNode(id)
    const pos = node?.position ?? positions[id]
    if (!pos) {
      setModalState({ id, listo: false })
      return { ok: true, animo: false }
    }

    const width = node?.measured?.width ?? NODE_W
    const height = node?.measured?.height ?? NODE_H
    const cx = pos.x + width / 2
    const cy = pos.y + height / 2
    const vp = getViewport()
    const wrapper = wrapperRef.current
    const targetX = wrapper ? wrapper.clientWidth / 2 - cx * vp.zoom : null
    const targetY = wrapper ? wrapper.clientHeight / 2 - cy * vp.zoom : null
    const yaCentrado =
      targetX !== null &&
      targetY !== null &&
      Math.hypot(targetX - vp.x, targetY - vp.y) < 2

    setModalState({ id, listo: false })

    if (yaCentrado) {
      return { ok: true, animo: false }
    }

    const duration = 260
    await Promise.race([
      setCenter(cx, cy, { zoom: vp.zoom, duration }),
      new Promise(resolve => setTimeout(resolve, duration + 80)),
    ])

    if (openSeqRef.current !== seq) {
      return { ok: false, animo: true }
    }
    return { ok: true, animo: true }
  }, [getNode, getViewport, positions, setCenter])

  const confirmarApertura = useCallback((id) => {
    setModalState(prev => (prev.id === id ? { id, listo: true } : prev))
  }, [])

  const pickerContextValue = useMemo(
    () => ({ abiertoId: abiertoActivoId, pickerVisibleId, abrir, confirmarApertura, cerrar }),
    [abiertoActivoId, pickerVisibleId, abrir, confirmarApertura, cerrar]
  )

  const onHoverCorrelativa = useCallback((fromId, targetId) => {
    setHoveredCorrelativa({ fromId, targetId })
  }, [])

  const onLeaveCorrelativa = useCallback((fromId, targetId) => {
    setHoveredCorrelativa(prev =>
      prev && prev.fromId === fromId && prev.targetId === targetId ? null : prev
    )
  }, [])

  const activeHover = useMemo(() => {
    if (!hoveredCorrelativa || modalAbierto) return null
    const { fromId, targetId } = hoveredCorrelativa
    if (!materias.some(m => m.id === fromId) || !materias.some(m => m.id === targetId)) return null
    const faltantes = correlativasFinalFaltantes(fromId)
    if (!faltantes.some(m => m.id === targetId)) return null
    return hoveredCorrelativa
  }, [hoveredCorrelativa, modalAbierto, materias, correlativasFinalFaltantes])

  const highlightPath = useMemo(() => {
    if (!activeHover) return null
    return computeHighlightPath(materias, activeHover.fromId, activeHover.targetId)
  }, [activeHover, materias])

  const highlightContextValue = useMemo(
    () => ({
      activeHover,
      highlightedNodes: highlightPath?.nodeIds ?? null,
      onHoverCorrelativa,
      onLeaveCorrelativa,
    }),
    [activeHover, highlightPath, onHoverCorrelativa, onLeaveCorrelativa]
  )

  useEffect(() => {
    if (!modalAbierto) return

    function preventWheel(e) {
      e.preventDefault()
    }
    function preventMultiTouch(e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault()
      }
    }
    function preventGesture(e) {
      e.preventDefault()
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        cerrar()
        return
      }
      if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) {
        e.preventDefault()
      }
    }

    window.addEventListener('wheel', preventWheel, { passive: false })
    window.addEventListener('touchmove', preventMultiTouch, { passive: false })
    window.addEventListener('gesturestart', preventGesture, { passive: false })
    window.addEventListener('gesturechange', preventGesture, { passive: false })
    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('wheel', preventWheel)
      window.removeEventListener('touchmove', preventMultiTouch)
      window.removeEventListener('gesturestart', preventGesture)
      window.removeEventListener('gesturechange', preventGesture)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [modalAbierto, cerrar])

  useEffect(() => {
    // Reset fit cuando cambia la carrera
    initialFitDone.current = false
  }, [materias])

  useEffect(() => {
    const newNodes = materias.map(m => ({
      id: m.id,
      type: 'materia',
      position: positions[m.id],
      data: {
        materia: m,
        estado: progreso[m.id],
        onFijar: (estado) => fijarEstado(m.id, estado),
        puedeAprobar: puedeAprobar(m.id),
        puedeRendirFinal: puedeRendirFinal(m.id),
        correlativasFaltantes: correlativasFinalFaltantes(m.id),
      },
    }))


    const newEdges = []
    for (const m of materias) {
      for (const corrId of m.correlativasCursar) {
        const sourceEstado = progreso[corrId] || ESTADOS.BLOQUEADA
        const color = t.edges[sourceEstado] || t.border
        newEdges.push({
          id: `${corrId}->${m.id}`,
          source: corrId,
          target: m.id,
          type: 'correlativa',
          animated: sourceEstado === ESTADOS.CURSANDO || sourceEstado === ESTADOS.REGULAR,
          style: {
            stroke: color,
            strokeWidth: sourceEstado === ESTADOS.APROBADA ? 2.5 : 1.5,
            opacity: sourceEstado === ESTADOS.BLOQUEADA ? 0.25 : 0.75,
          },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 10, height: 10 },
        })
      }
    }

    setNodes(newNodes)
    setEdges(newEdges)

    if (!initialFitDone.current) {
      initialFitDone.current = true
      const idsFoco = getIdsParaFoco(progreso, materias)

      setTimeout(() => {
        // Leer window.innerWidth en el momento exacto de ejecutar, no en la closure
        if (window.innerWidth < 640 && idsFoco.length > 0) {
          const pos = positions[idsFoco[0]]
          if (pos) {
            const zoom = 1.4
            setViewport({
              x: window.innerWidth  / 2 - (pos.x + NODE_W / 2) * zoom,
              y: window.innerHeight / 2 - (pos.y + NODE_H / 2) * zoom,
              zoom,
            }, { duration: 600 })
          }
        } else {
          fitView({ nodes: idsFoco.map(id => ({ id })), duration: 600, padding: 0.35, maxZoom: 1.1 })
        }
      }, 80)
    }
  }, [materias, progreso, fijarEstado, puedeAprobar, puedeRendirFinal, correlativasFinalFaltantes, positions, setNodes, setEdges, fitView, setViewport, t])

  const renderedNodes = useMemo(() => {
    if (!highlightPath || !activeHover) return nodes
    return nodes.map(node => {
      if (!highlightPath.nodeIds.has(node.id)) return node
      return {
        ...node,
        zIndex: node.id === activeHover.targetId ? 1002 : 1001,
      }
    })
  }, [nodes, highlightPath, activeHover])

  const renderedEdges = useMemo(() => {
    if (!highlightPath) return edges
    const isDark = t.name === 'dark'
    const yellow = isDark ? '#FACC15' : '#EAB308'
    return edges.map(edge => {
      if (highlightPath.edgeIds.has(edge.id)) {
        return {
          ...edge,
          animated: false,
          zIndex: 1000,
          data: { isHighlighted: true, isDark },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: yellow,
            width: 11,
            height: 11,
          },
        }
      }
      return {
        ...edge,
        zIndex: 0,
        data: { isHighlighted: false, isDark },
        style: {
          ...edge.style,
          opacity: 0.14,
        },
      }
    })
  }, [edges, highlightPath, t.name])

  return (
    <PickerContext.Provider value={pickerContextValue}>
      <HighlightContext.Provider value={highlightContextValue}>
        <ReactFlow
          ref={wrapperRef}
          nodes={renderedNodes}
          edges={renderedEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodesDraggable={false}
          panOnDrag={!modalAbierto}
          zoomOnScroll={!modalAbierto}
          zoomOnPinch={!modalAbierto}
          zoomOnDoubleClick={!modalAbierto}
          panActivationKeyCode={modalAbierto ? null : undefined}
          zoomActivationKeyCode={modalAbierto ? null : undefined}
          autoPanOnNodeFocus={!modalAbierto}
          minZoom={0.15}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant="dots" color={t.diagramaDots} gap={28} size={1} style={{ background: t.diagramaBg }} />
          <Controls style={{ background: t.controlsBg, border: `1px solid ${t.border}`, borderRadius: 6, overflow: 'hidden' }} />
          {!isMobile && (
            <MiniMap
              nodeColor={node => {
                if (activeHover?.targetId === node.id) {
                  return t.name === 'dark' ? '#FACC15' : '#EAB308'
                }
                const est = node.data?.estado
                return t.estados[est]?.border || t.border
              }}
              style={{ background: t.minimapBg, border: `1px solid ${t.border}`, borderRadius: 6 }}
              maskColor={t.name === 'dark' ? 'rgba(0,0,0,0.6)' : 'rgba(200,180,180,0.4)'}
              pannable={!modalAbierto}
              zoomable={!modalAbierto}
            />
          )}
        </ReactFlow>
      </HighlightContext.Provider>
    </PickerContext.Provider>
  )
}

export function DiagramaCarrera({ materias, progreso, fijarEstado, puedeAprobar, puedeRendirFinal, correlativasFinalFaltantes }) {
  const { theme } = useTheme()
  return (
    <div style={{ width: '100%', height: '100%' }}>
      <ReactFlowProvider>
        <FlowInner
          materias={materias}
          progreso={progreso}
          fijarEstado={fijarEstado}
          puedeAprobar={puedeAprobar}
          puedeRendirFinal={puedeRendirFinal}
          correlativasFinalFaltantes={correlativasFinalFaltantes}
          theme={theme}
        />
      </ReactFlowProvider>
    </div>
  )
}

