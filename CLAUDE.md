# CLAUDE.md — InteractiveMapUnlp

Mapa interactivo de correlativas para las carreras de la Facultad de Informática de la UNLP (Plan 2021). Permite seguir el progreso académico materia por materia. El progreso se guarda en `localStorage` por separado para cada carrera.

## Stack

- **React 19** + **Vite 8**
- **React Flow 12** (`@xyflow/react`) — diagrama de nodos/aristas
- **Dagre** (`@dagrejs/dagre`) — layout automático del grafo (top-bottom)
- **Tailwind CSS 4** — usado solo en `MateriaCard.jsx` (componente no activo en el flujo principal)
- Sin backend, sin base de datos, sin autenticación

## Estructura de archivos

```
src/
├── App.jsx                        # Raíz: elige entre SelectorCarrera o MapaCarrera
├── index.css                      # Reset global, animaciones, .hide-scrollbar
├── App.css                        # Estilos legacy del template de Vite (no usados activamente)
│
├── components/
│   ├── SelectorCarrera.jsx        # Pantalla de inicio: cards para elegir carrera
│   ├── DiagramaCarrera.jsx        # Wrapper de React Flow con layout dagre
│   ├── MateriaNode.jsx            # Nodo individual en el diagrama (clickeable)
│   └── MateriaCard.jsx            # Componente Tailwind-heavy (no usado en el flujo principal)
│
├── context/
│   └── ThemeContext.jsx           # Proveedor de tema claro/oscuro, 40+ tokens de color
│
├── hooks/
│   ├── useCarrera.js              # Estado de progreso, lógica de correlativas, stats
│   └── useIsMobile.js             # Detecta pantalla < 640px, actualiza en resize
│
└── data/
    ├── licenciaturaInformatica.js  # Carrera LI
    ├── licenciaturaSistemas.js     # Carrera LS
    ├── ingenieriaComputacion.js    # Carrera IC
    ├── cienciaDatosOrganizaciones.js # Carrera CDO
    ├── analistaProgramador.js      # Carrera APU
    ├── analistaTIC.js              # Carrera ATIC
    └── materias.js                 # Definiciones compartidas entre carreras (si existen)
```

## Módulos clave

### `data/*.js` — Definición de carreras

Cada archivo exporta dos constantes:

```js
export const CARRERA_INFO = {
  id: 'LI',               // clave única usada en localStorage y URLs
  nombre: 'Licenciatura en Informática',
  titulo: 'Licenciado/a en Informática',
  color: '#6366f1',       // color de acento (no usado en UI actual)
  plan: 'Plan 2021',
}

export const MATERIAS = [
  {
    id: 'SI106',                          // código único de la materia
    nombre: 'Conceptos de Algoritmos...', // nombre completo
    año: 1,                               // año de la carrera (1–5)
    semestre: 1,                          // semestre (0=ingreso, 1–10)
    correlativasCursar: ['CNE'],          // IDs que se deben regularizar para cursar
    correlativasFinal: ['CNE'],           // IDs que se deben aprobar para rendir final
    esTesina: false,                      // opcional, true para trabajo final
    esOptativa: false,                    // opcional, true para materias optativas
    nota: 'Requiere completar el plan',   // opcional, texto extra en el nodo
  },
]
```

Las materias sin `correlativasCursar` son de ingreso/primer año y arrancan como `DISPONIBLE`.

### `hooks/useCarrera.js` — Máquina de estados de progreso

Estados posibles (enum `ESTADOS`):

| Estado | Descripción |
|--------|-------------|
| `bloqueada` | No cumple correlativas para cursar |
| `disponible` | Puede cursarse (correlativas OK) |
| `cursando` | El alumno la está cursando ahora |
| `regular` | Regularizada, puede rendir final si cumple correlativasFinal |
| `final_pendiente` | Final rendido, pendiente de acreditación |
| `aprobada` | Aprobada definitivamente |

Reglas de la máquina:
- Al aprobar/regularizar una materia se recalcula automáticamente el estado del resto
- No se puede marcar como `aprobada` si tiene alguna `correlativasFinal` sin aprobar (sí se permite `disponible`, `cursando`, `regular` y `final_pendiente`)
- Si una materia `aprobada` pierde alguna correlativa aprobada, pasa automáticamente a `final_pendiente` (y vuelve a `aprobada` al recuperarla si no fue modificada explícitamente)
- `final_pendiente` nunca se revierte a `bloqueada` automáticamente
- El hook guarda en `localStorage` con claves `unlp-progreso-{carreraId}` y `unlp-saved-{carreraId}`

Exports del hook: `{ progreso, fijarEstado, resetear, puedeAprobar, puedeRendirFinal, correlativasFinalFaltantes, stats }`

### `context/ThemeContext.jsx` — Sistema de temas

- Dos temas: `DARK` (fondo `#0F0A0A`, acento `#B82543`) y `LIGHT` (fondo `#FAFAFA`, acento `#800020`)
- **Por defecto: modo claro**. Si `localStorage['unlp-tema'] === 'dark'` usa oscuro
- El objeto `theme` (alias `t`) expone todos los tokens: `root`, `header`, `border`, `borderActive`, `accent`, `textPrimary/Secondary/Muted/Dim/Faint`, `card`, `cardHover`, `edges`, `estados`, `diagramaBg`, `diagramaDots`, `minimapBg`, `controlsBg`
- `t.estados[estadoKey]` devuelve `{ bg, border, text, badgeBg, badgeText }` para cada estado

### `components/DiagramaCarrera.jsx` — Diagrama React Flow

- `buildLayout(materias)` corre dagre con `rankdir: 'TB'`, `nodesep: 50`, `ranksep: 80`
- Nodos fijos de `200×95px` (`NODE_W`, `NODE_H`)
- **Los nodos NO son arrastrables** (`nodesDraggable={false}`)
- Al abrir, hace `fitView` centrado en el nodo de mayor prioridad:
  - Prioridad: `cursando > final_pendiente > regular > disponible > aprobada`
  - En mobile: centra en **1 solo nodo** con zoom ~1.5
  - En desktop: centra en todos los nodos del estado prioritario
- MiniMap oculto en mobile (`< 640px`)
- `isMobile` se detecta con `useIsMobile()`

### `components/MateriaNode.jsx` — Nodo del diagrama

- Click/tap abre un picker de estado (portal en `document.body`)
- El picker se clampea horizontalmente para no salirse de la pantalla en mobile
- Cierra al hacer `mousedown` o `touchstart` fuera del nodo y el picker
- Nodos `bloqueada` tienen `opacity: 0.4` y no responden a clicks

### `hooks/useIsMobile.js`

```js
useIsMobile(breakpoint = 640) // devuelve boolean, se actualiza en resize
```

## Patrones y convenciones

- **Estilos**: casi 100% inline (`style={{ ... }}`), con tokens de `ThemeContext`. No usar clases CSS para lógica de tema.
- **Responsive**: usar `useIsMobile()` en cada componente que necesite adaptarse. El breakpoint es 640px.
- **localStorage**: claves con prefijo `unlp-`. No usar otras claves.
- **Agregar una carrera nueva**: crear `src/data/nuevaCarrera.js` con `CARRERA_INFO` y `MATERIAS`, importar en `App.jsx` como `* as XX`, agregarlo a `DATOS_CARRERA` y al array `CARRERAS` en `SelectorCarrera.jsx`.
- **Viewport mobile**: usar `100svh` (no `100vh`) para evitar el bug del address bar en Safari iOS.
- **Touch events**: siempre agregar listeners con `{ passive: true }` en mobile.

## localStorage — claves usadas

| Clave | Valor |
|-------|-------|
| `unlp-carrera-seleccionada` | ID de la carrera activa (`'LI'`, `'LS'`, etc.) |
| `unlp-tema` | `'dark'` o `'light'` (por defecto claro si no existe) |
| `unlp-progreso-{carreraId}` | JSON con mapa `{ [materiaId]: estadoString }` |
| `unlp-saved-{carreraId}` | JSON con último estado asignado por el usuario por materia |
