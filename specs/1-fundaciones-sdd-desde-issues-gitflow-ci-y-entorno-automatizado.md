---
issue: 1
title: "[Spec] Fundaciones: SDD desde issues, gitflow, CI y entorno automatizado"
status: draft
created: 2026-12-13
source: https://github.com/tmmachine/throwers-app/issues/1
---

# [Spec] Fundaciones: SDD desde issues, gitflow, CI y entorno automatizado

> Fuente: https://github.com/tmmachine/throwers-app/issues/1
> Estado: draft · convertir en `ready` al aprobar la spec.

### Contexto / problema

El repositorio ya tiene la primera versión funcional de la app, pero el proceso de trabajo no está definido: no hay flujo de especificaciones, no hay gitflow formal, no hay CI que valide los cambios y el entorno local requiere pasos manuales para preparar SQLite.

### Resultado esperado

Cualquier persona con acceso al repositorio puede:

1. Partir de una issue de GitHub validada como spec.
2. Generar automáticamente el documento de spec y su PR a `develop`.
3. Implementar en una rama `feature/*` con PR que enlace la spec y pase CI.
4. Promover releases a `main` con tag y GitHub Release automáticos.
5. Arrancar el entorno con un único comando (`npm run dev`), sin pasos manuales de base de datos.

### Alcance

- Reescribir `AGENTS.md` con el flujo SDD, gitflow, convenciones y definition of done.
- Plantillas de issue (spec y bug) y plantilla de PR.
- Scripts: `spec:new`, `git:feature`, `git:fix`, `git:release`, `git:hotfix`, `setup`, `check`, `spec:validate`.
- Workflows: CI, Gitflow, Spec intake, Spec check, Release.
- Dependabot apuntando a `develop`.
- Etiquetas de GitHub y protección de ramas.
- Rama `develop`, configuración de merge y back-merge tras la primera release.

### Fuera de alcance

- Despliegue en producción o configuración de un servidor.
- PWA/manifest y dashboards con Recharts.
- Tests unitarios/E2E completos.

### Criterios de aceptación

- [ ] `AGENTS.md` documenta SDD, gitflow, scripts y workflows.
- [ ] Una issue con la plantilla de spec recibe `spec:ready` o `spec:invalid` automáticamente.
- [ ] `npm run spec:new -- <n>` crea `specs/<n>-<slug>.md`, rama `spec/*` y PR a `develop`.
- [ ] Las PR de `feature/*` a `develop` fallan si no incluyen `Spec: #N`.
- [ ] CI ejecuta lint, typecheck, migraciones, seed y build en cada PR.
- [ ] El merge a `main` crea tag `v<version>` y GitHub Release.
- [ ] `npm run setup` es idempotente y `npm run dev` lo ejecuta automáticamente.
- [ ] `main` y `develop` no aceptan pushes directos.

### Notas técnicas / diseño

- GitHub Actions con `GITHUB_TOKEN` y permisos mínimos por workflow.
- El script de spec usa `gh issue view` y `gh pr create`; no requiere secretos adicionales.
- La validación de specs es offline en CI para evitar dependencia de la API.
- Gitflow se apoya en ramas `feature/*`, `fix/*`, `spec/*`, `release/*` y `hotfix/*`.

### Riesgos y dependencias

- Dependencia de `gh` autenticado en local para las automatizaciones SDD.
- Las PR creadas por bots con `GITHUB_TOKEN` no disparan otros workflows; por eso `spec:new` se ejecuta en local con la identidad del desarrollador.
- Un mal formato de spec bloquea la PR, lo cual es intencionado.

### Área

Infraestructura / DevOps

### Definition of Ready

- [x] La issue describe un resultado verificable.
- [x] Los criterios de aceptación están claros.
- [x] Se ha identificado el alcance y lo que queda fuera.
