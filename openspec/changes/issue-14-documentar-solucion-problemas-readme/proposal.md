# Proposal

## Why

El repositorio tiene un flujo OpenSpec/GitHub perfectamente integrado con scripts, workflows y hooks, pero los problemas frecuentes que pueden surgir durante el desarrollo (fallos en validación de OpenSpec, errores del hook post-edición, problemas de permisos con `gh` y el comportamiento del GITHUB_TOKEN con los workflows) solo están documentados en `AGENTS.md`. Queremos trasladar y estructurar esta sección de solución de problemas al `README.md` principal para que los desarrolladores nuevos o externos tengan visibilidad inmediata de estas incidencias y sus soluciones.

## What Changes

- Se añade una sección de **Solución de problemas** al `README.md` que detalla los problemas más comunes y su resolución práctica.

## Capabilities

### New Capabilities
- `readme-troubleshooting`: Documentación de solución de problemas comunes en el flujo OpenSpec y desarrollo dentro del README del proyecto.

### Modified Capabilities
- (Ninguna)

## Impact

- Documentación en el `README.md`. Sin impacto en código de producción, dependencias ni base de datos.
