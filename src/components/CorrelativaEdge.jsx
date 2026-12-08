import { BaseEdge, getSmoothStepPath } from '@xyflow/react'

export function CorrelativaEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}) {
  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  if (!data?.isHighlighted) {
    return <BaseEdge id={id} path={edgePath} style={style} markerEnd={markerEnd} />
  }

  const isDark = data.isDark
  const coreColor = isDark ? '#FACC15' : '#EAB308'
  const glowColor = '#FACC15'
  const shimmerColor = isDark ? '#FEF9C3' : '#FEF08A'

  return (
    <g style={{ pointerEvents: 'none' }}>
      {/* Halo exterior amplio */}
      <path
        d={edgePath}
        fill="none"
        stroke={glowColor}
        strokeWidth={12}
        strokeOpacity={isDark ? 0.16 : 0.22}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Halo medio */}
      <path
        d={edgePath}
        fill="none"
        stroke={glowColor}
        strokeWidth={6.5}
        strokeOpacity={isDark ? 0.34 : 0.42}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Núcleo iluminado continuo + flecha */}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: coreColor,
          strokeWidth: 3,
          opacity: 1,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }}
      />
      {/* Pulso de luz viajando hacia la materia faltante */}
      <path
        d={edgePath}
        fill="none"
        stroke={shimmerColor}
        strokeWidth={2}
        strokeOpacity={0.95}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="12 24"
        className="correlativa-edge-shimmer"
      />
    </g>
  )
}
