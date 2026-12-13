# OpenSpec en este repositorio

Este archivo es un puente para herramientas que buscan instrucciones dentro de `openspec/`. La fuente de verdad es:

- `openspec/config.yaml`: esquema, idioma y reglas del proyecto.
- `openspec/specs/`: comportamiento actual del sistema.
- `openspec/changes/`: cambios planificados y su archivo histórico.

Las reglas globales de desarrollo, gitflow y aprobación están en `/AGENTS.md`.

Las skills generadas por OpenSpec están en `.agents/skills/openspec-*`. La orquestación desde GitHub Issues está en `.agents/skills/openspec-github-workflow/SKILL.md`.

No edites `openspec/specs/` a mano para cerrar un cambio: usa `openspec archive <change> --yes`.
