import { createContext } from 'react'

export const PickerContext = createContext({
  abiertoId: null,
  pickerVisibleId: null,
  abrir: async () => ({ ok: false, animo: false }),
  confirmarApertura: () => {},
  cerrar: () => {},
})
