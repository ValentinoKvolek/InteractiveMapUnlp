export const RANGOS = [
  { id: 'bronce',   label: 'Bronce',   min: 0,  color: '#B08D57', colorDim: '#8A6D42', glow: 'rgba(176,141,87,0.35)' },
  { id: 'plata',    label: 'Plata',    min: 25, color: '#B9C2CC', colorDim: '#8D96A0', glow: 'rgba(185,194,204,0.35)' },
  { id: 'oro',      label: 'Oro',      min: 50, color: '#E8B923', colorDim: '#B8930F', glow: 'rgba(232,185,35,0.4)' },
  { id: 'diamante', label: 'Diamante', min: 75, color: '#5ED4E0', colorDim: '#2FAEC0', glow: 'rgba(94,212,224,0.45)' },
]

// Rangos especiales: no se calculan por porcentaje, sino por cercanía al recibido
export const OBSIDIANA = { id: 'obsidiana', label: 'Obsidiana', color: '#9D4EDD', colorDim: '#7B2CBF', glow: 'rgba(157,78,221,0.45)' }
export const ZAFIRO    = { id: 'zafiro',    label: 'Zafiro',    color: '#4C8DFF', colorDim: '#2F5FCC', glow: 'rgba(76,141,255,0.45)' }

export function getRango({ porcentaje, faltantes, recibido }) {
  if (recibido) return ZAFIRO
  if (faltantes <= 2) return OBSIDIANA

  let actual = RANGOS[0]
  for (const r of RANGOS) {
    if (porcentaje >= r.min) actual = r
  }
  return actual
}
