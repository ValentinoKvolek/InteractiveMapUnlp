import { createContext } from 'react'

export const HighlightContext = createContext({
  activeHover: null,
  highlightedNodes: null,
  onHoverCorrelativa: () => {},
  onLeaveCorrelativa: () => {},
})
