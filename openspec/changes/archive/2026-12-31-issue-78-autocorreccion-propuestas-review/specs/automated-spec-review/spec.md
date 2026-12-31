# Spec Delta

## MODIFIED Requirements

### Requirement: Aislamiento de permisos y secretos

El paso que ejecuta OpenCode MUST NOT recibir `GH_TOKEN`, `GITHUB_TOKEN`, `AGENT_PAT` ni secretos de implementación. El comentario y las etiquetas SHALL publicarse en pasos separados con token mínimo (`contents: read`, `issues: write`). El job MAY añadir `actions: write` solo para `workflow_dispatch` de la fase `fix`, sin exponerlo al paso de OpenCode.

#### Scenario: Paso OpenCode sin tokens de GitHub
- **WHEN** se ejecuta el paso de OpenCode
- **THEN** su entorno no contiene `GH_TOKEN`, `GITHUB_TOKEN`, `AGENT_PAT` ni claves de proveedores distintos al de revisión

#### Scenario: Publicación separada del comentario
- **WHEN** el modelo termina y hay que publicar el comentario o actualizar etiquetas `review:*`
- **THEN** la publicación se realiza en un paso distinto del que ejecuta OpenCode usando un token con `contents: read` e `issues: write`

#### Scenario: Disparo de corrección con permiso acotado
- **WHEN** el veredicto es `CAMBIOS` y se cumplen las condiciones de autocorrección
- **THEN** el paso de publicación puede invocar `workflow_dispatch` de `Agent dispatch` con `actions: write` y el paso de OpenCode no recibe ese token

## ADDED Requirements

### Requirement: Condiciones para el disparo automático de corrección

Cuando `Spec Review` emite `CAMBIOS`, el sistema SHALL disparar la fase `fix` de `Agent dispatch` mediante `workflow_dispatch` solo si la issue está abierta, en `status:awaiting-approval`, sin `status:approved`, `status:in-progress` ni `status:done`, con rama y change válidos y menos de 2 intentos automáticos registrados.

#### Scenario: Disparo automático de corrección
- **WHEN** `Spec Review` publica un veredicto `CAMBIOS` en una issue abierta en `status:awaiting-approval` con rama y change válidos y menos de 2 intentos registrados
- **THEN** el workflow publica el comentario marcador del intento y dispara `Agent dispatch` en fase `fix`

#### Scenario: Límite de intentos alcanzado
- **WHEN** la issue ya tiene 2 comentarios con `<!-- spec-autofix-attempt -->` y `Spec Review` emite `CAMBIOS`
- **THEN** el workflow no invoca `workflow_dispatch` y publica un aviso de que se requiere intervención manual

#### Scenario: Veredicto no corregible automáticamente
- **WHEN** el veredicto es `BLOQUEADA` o `NO DISPONIBLE`, o la issue no está en `status:awaiting-approval`
- **THEN** el workflow no dispara la corrección automática y mantiene el comportamiento advisory existente

### Requirement: Registro del intento antes de corregir

Cada disparo automático de la fase `fix` SHALL registrar en la issue un comentario con el marcador `<!-- spec-autofix-attempt -->` y el número de intento antes de invocar `workflow_dispatch`. El contador SHALL basarse en el número de comentarios con ese marcador, de modo que el máximo sea de 2 intentos automáticos por issue.

#### Scenario: Marcador publicado antes del workflow
- **WHEN** `Spec Review` decide disparar la corrección automática
- **THEN** publica un comentario con `<!-- spec-autofix-attempt -->` y el intento correspondiente antes de llamar a `workflow_dispatch`

### Requirement: Resultado advisory intacto

La autocorrección automatizada MUST NOT modificar el carácter advisory de `Spec Review`, no SHALL aprobar la propuesta ni cambiar etiquetas `status:*` y no MUST ejecutarse cuando el veredicto no sea `CAMBIOS`.

#### Scenario: Revisión no aprobatoria
- **WHEN** `Spec Review` emite `CAMBIOS` y dispara la fase `fix`
- **THEN** no se publica `/approve`, no se añade `status:approved` y no se modifica `tasks.md` ni código de producción

#### Scenario: Fallo o indisponibilidad del proveedor
- **WHEN** `Spec Review` no puede completar la revisión por fallo del proveedor, rate limit o timeout
- **THEN** se mantiene el comportamiento `Revisión no disponible` con `review:unavailable` y no se dispara ninguna corrección automática
