# Design

## Context

Véase `proposal.md` para la motivación. Actualmente la aplicación dispone de resúmenes semanales básicos pero carece de análisis histórico y visualizaciones con Recharts.

## Goals / Non-Goals

**Goals:**
- Integrar `recharts` de forma compatible con React 19 y Next.js 16.
- Implementar la ruta `src/app/athletes/[athleteId]/analytics/`.
- Consultas agregadas en servidor (Server Components / Actions) para evitar sobrecarga en cliente.
- Componentes cliente específicos para renderizar gráficos de lanzamientos, fuerza/1RM y carga/readiness.

**Non-Goals:**
- Predicciones o recomendaciones automáticas por IA.
- Exportación avanzada a PDF o CSV.
- Comparativas entre múltiples atletas simultáneamente.

## Decisions

1. **Biblioteca de gráficos (`recharts`):** Se selecciona `recharts` por su amplia adopción y flexibilidad en React. Se validará la compatibilidad con React 19 en el entorno de build.
2. **Arquitectura de datos:** Las consultas SQL se agrupan por semana (lunes a domingo) o por sesión, ejecutándose en el servidor y pasando props serializables a componentes de cliente de Recharts.
3. **Ubicación de rutas y componentes:** Nueva página `src/app/athletes/[athleteId]/analytics/page.tsx` y componentes bajo `src/components/analytics/`.

## Risks / Trade-offs

- [Incompatibilidad potencial de Recharts con React 19] → Mitigación: Probar mediante `npm run build` durante la implementación con el hook post-edición. Si hubiese warnings estrictos de tipos o versiones, utilizar directivas o wrappers adecuados de cliente (`'use client'`).
- [Rendimiento en históricos largos] → Mitigación: Limitar por defecto a 8-12 semanas y ofrecer filtros de rango acotados.
