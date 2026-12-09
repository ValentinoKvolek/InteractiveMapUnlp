import { useState, useCallback, useRef } from 'react'

export const ESTADOS = {
  BLOQUEADA:       'bloqueada',
  DISPONIBLE:      'disponible',
  CURSANDO:        'cursando',
  REGULAR:         'regular',
  FINAL_PENDIENTE: 'final_pendiente',
  APROBADA:        'aprobada',
}

function storageKey(carreraId)      { return `unlp-progreso-${carreraId}` }
function savedStatesKey(carreraId)  { return `unlp-saved-${carreraId}` }

function leerStorage(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function escribirStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return false
  }
  return true
}

function borrarStorage(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    return false
  }
  return true
}

export function cumpleCorrelativasCursar(materia, progreso) {
  return materia.correlativasCursar.every(
    id => progreso[id] === ESTADOS.REGULAR
      || progreso[id] === ESTADOS.FINAL_PENDIENTE
      || progreso[id] === ESTADOS.APROBADA
  )
}

export function cumpleCorrelativasAprobar(materia, progreso) {
  return materia.correlativasFinal.every(
    id => progreso[id] === ESTADOS.APROBADA
  )
}

function progresoBase(materias) {
  const initial = {}
  for (const m of materias)
    initial[m.id] = m.correlativasCursar.length === 0 ? ESTADOS.DISPONIBLE : ESTADOS.BLOQUEADA
  return initial
}

function savedStatesInicial(carreraId) {
  return leerStorage(savedStatesKey(carreraId)) || {}
}

// savedStates: mapa id → último estado que el usuario asignó explícitamente (nunca BLOQUEADA)
// Reglas:
// - Una materia no puede estar APROBADA si tiene alguna correlativaFinal sin aprobar
//   (si pierde una correlativa aprobada, pasa a FINAL_PENDIENTE; al recuperarla, vuelve a
//   APROBADA si el usuario no sobreescribió su estado explícitamente)
// - FINAL_PENDIENTE nunca se revierte a BLOQUEADA automáticamente
// - Cuando recalcular desbloquea una materia, la restaura a savedStates[id] en vez de DISPONIBLE
//   (si savedStates[id] era APROBADA pero aún debe correlativas, queda en FINAL_PENDIENTE)
export function recalcular(progreso, materias, savedStates = {}) {
  const nuevo = { ...progreso }
  let changed = true
  let iterations = 0
  const maxIterations = materias.length + 1

  while (changed && iterations < maxIterations) {
    changed = false
    iterations += 1

    for (const m of materias) {
      const estadoActual = nuevo[m.id]
      const cumpleCursar = cumpleCorrelativasCursar(m, nuevo)
      const cumpleAprobar = cumpleCorrelativasAprobar(m, nuevo)

      if (estadoActual === ESTADOS.APROBADA) {
        if (!cumpleAprobar) {
          nuevo[m.id] = ESTADOS.FINAL_PENDIENTE
          changed = true
        }
        continue
      }

      if (estadoActual === ESTADOS.FINAL_PENDIENTE) {
        if (savedStates[m.id] === ESTADOS.APROBADA && cumpleAprobar) {
          nuevo[m.id] = ESTADOS.APROBADA
          changed = true
        }
        continue
      }

      if (estadoActual === ESTADOS.BLOQUEADA && cumpleCursar) {
        const saved = savedStates[m.id]
        if (saved && saved !== ESTADOS.BLOQUEADA) {
          nuevo[m.id] = (saved === ESTADOS.APROBADA && !cumpleAprobar)
            ? ESTADOS.FINAL_PENDIENTE
            : saved
        } else {
          nuevo[m.id] = ESTADOS.DISPONIBLE
        }
        changed = true
        continue
      }

      if ([ESTADOS.DISPONIBLE, ESTADOS.CURSANDO, ESTADOS.REGULAR].includes(estadoActual) && !cumpleCursar) {
        nuevo[m.id] = ESTADOS.BLOQUEADA
        changed = true
      }
    }
  }

  return nuevo
}

function estadoInicial(materias, carreraId) {
  const parsed = leerStorage(storageKey(carreraId))
  if (parsed) {
    const base = { ...progresoBase(materias), ...parsed }
    const normalizado = recalcular(base, materias, savedStatesInicial(carreraId))
    const cambio = materias.some(m => parsed[m.id] !== normalizado[m.id])
    if (cambio) {
      escribirStorage(storageKey(carreraId), normalizado)
    }
    return normalizado
  }
  return progresoBase(materias)
}

export function useCarrera(materias, carreraId) {
  const [progreso, setProgreso] = useState(() => estadoInicial(materias, carreraId))
  const savedStatesRef = useRef({ carreraId: null, data: null })

  const fijarEstado = useCallback((id, nuevoEstado) => {
    setProgreso(prev => {
      if (prev[id] === ESTADOS.BLOQUEADA) return prev

      const materia = materias.find(x => x.id === id)
      if (!materia) return prev

      // Regla de negocio: no se puede aprobar si debe alguna correlativa
      if (nuevoEstado === ESTADOS.APROBADA && !cumpleCorrelativasAprobar(materia, prev)) {
        return prev
      }

      const baseSaved = savedStatesRef.current.carreraId === carreraId && savedStatesRef.current.data
        ? savedStatesRef.current.data
        : savedStatesInicial(carreraId)
      const nextSaved = { ...baseSaved, [id]: nuevoEstado }
      savedStatesRef.current = { carreraId, data: nextSaved }
      escribirStorage(savedStatesKey(carreraId), nextSaved)

      const nuevo = recalcular({ ...prev, [id]: nuevoEstado }, materias, nextSaved)
      escribirStorage(storageKey(carreraId), nuevo)
      return nuevo
    })
  }, [materias, carreraId])

  const resetear = useCallback(() => {
    borrarStorage(storageKey(carreraId))
    borrarStorage(savedStatesKey(carreraId))
    savedStatesRef.current = { carreraId, data: {} }
    setProgreso(progresoBase(materias))
  }, [materias, carreraId])

  const puedeAprobar = useCallback((id) => {
    const m = materias.find(x => x.id === id)
    if (!m) return false
    return cumpleCorrelativasAprobar(m, progreso)
  }, [progreso, materias])

  const puedeRendirFinal = puedeAprobar

  const correlativasFinalFaltantes = useCallback((id) => {
    const m = materias.find(x => x.id === id)
    if (!m) return []
    return m.correlativasFinal
      .filter(cid => progreso[cid] !== ESTADOS.APROBADA)
      .map(cid => materias.find(x => x.id === cid))
      .filter(Boolean)
  }, [progreso, materias])

  const stats = {
    total:     materias.length,
    aprobadas: Object.values(progreso).filter(e => e === ESTADOS.APROBADA).length,
    pendientes:Object.values(progreso).filter(e => e === ESTADOS.FINAL_PENDIENTE).length,
    regulares: Object.values(progreso).filter(e => e === ESTADOS.REGULAR).length,
    cursando:  Object.values(progreso).filter(e => e === ESTADOS.CURSANDO).length,
  }

  return { progreso, fijarEstado, resetear, puedeAprobar, puedeRendirFinal, correlativasFinalFaltantes, stats }
}
