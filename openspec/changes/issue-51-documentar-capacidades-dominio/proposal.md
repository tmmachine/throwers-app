# Proposal

## Why

El repositorio throwers-app utiliza OpenSpec como fuente de verdad de las especificaciones (`openspec/specs/`), pero actualmente solo contiene `development-workflow` y `readme-troubleshooting`. Para cumplir la regla de oro del proyecto y asegurar una línea base sólida antes de realizar cambios de dominio, es necesario documentar formalmente las capacidades actuales de la aplicación: atletas, sesiones y bloques de entrenamiento, cálculos de cargas/1RM, marcas, check-in diario y molestias, y resumen semanal.

## What Changes

- **New Capabilities**:
  - `athletes`: Gestión y selección multi-atleta por instalación.
  - `sessions`: Registro y gestión de sesiones de entrenamiento (técnica de lanzamientos y fuerza/potencia).
  - `training-metrics`: Cálculos de tonelaje, 1RM estimado, porcentajes de carga e intensidades.
  - `athlete-maxes`: Gestión de marcas personales y 1RM por atleta y ejercicio.
  - `readiness-and-nigglies`: Control de carga rápido (check-in de bienestar) y registro de molestias articulares/tendinosas.
  - `weekly-summary`: Resumen semanal de volumen (lanzamientos + tonelaje).

## Capabilities

### New Capabilities
- `athletes`: Gestión y selección multi-atleta por instalación.
- `sessions`: Registro y gestión de sesiones de entrenamiento (técnica de lanzamientos y fuerza/potencia).
- `training-metrics`: Cálculos de tonelaje, 1RM estimado, porcentajes de carga e intensidades.
- `athlete-maxes`: Gestión de marcas personales y 1RM por atleta y ejercicio.
- `readiness-and-nigglies`: Control de carga rápido (check-in de bienestar) y registro de molestias articulares/tendinosas.
- `weekly-summary`: Resumen semanal de volumen (lanzamientos + tonelaje).

### Modified Capabilities
- (Ninguna)

## Impact

- No se modifica código de producción (`src/**`, `drizzle/**`, etc.).
- Se añaden especificaciones en `openspec/specs/` mediante el flujo de OpenSpec.
- Se establece una fuente de verdad clara para futuras iteraciones y validaciones de código.
