# automated-spec-review Specification

## Purpose

Definir el comportamiento observable del agente revisor automático de propuestas OpenSpec: disparo controlado por actores confiables, validación previa del change, revisión advisory con salida estructurada, aislamiento de permisos y secretos, configuración de modelo/proveedor y manejo seguro de fallos.

## Requirements

### Requirement: Disparo controlado de la revisión
El workflow de revisión SHALL iniciarse únicamente al añadirse la etiqueta `status:awaiting-approval` a una issue, mediante un comentario `/review` de un actor con asociación `OWNER`, `MEMBER` o `COLLABORATOR`, o mediante `workflow_dispatch` con una issue numérica.

#### Scenario: Etiqueta de propuesta pendiente
- **WHEN** se añade la etiqueta `status:awaiting-approval` a una issue abierta
- **THEN** el workflow de revisión se inicia para el número de esa issue

#### Scenario: Comentario de actor confiable
- **WHEN** un actor `OWNER`, `MEMBER` o `COLLABORATOR` comenta `/review` en una issue abierta
- **THEN** el workflow de revisión se inicia para esa issue

### Requirement: Validación de actores y de la issue
El workflow MUST validar que la issue está abierta y que su número es estrictamente numérico antes de usarlo en comandos o llamadas a la API. Un comentario `/review` de un usuario no confiable o de un bot MUST NOT iniciar el job ni recibir secretos.

#### Scenario: Comentario de actor no confiable
- **WHEN** un usuario sin asociación `OWNER`, `MEMBER` o `COLLABORATOR` comenta `/review`
- **THEN** no se inicia el job de revisión, no se ejecuta OpenCode y no se exponen secretos

#### Scenario: Disparo manual
- **WHEN** un mantenedor lanza el workflow con `workflow_dispatch` indicando una issue numérica
- **THEN** el workflow se ejecuta para esa issue y rechaza valores no numéricos o issues cerradas

### Requirement: Localización y validación previa del change
El workflow SHALL localizar la rama `feature/issue-<n>-*` o `fix/issue-<n>-*` y el change activo `openspec/changes/issue-<n>-*`, y SHALL ejecutar `openspec validate <change> --strict` antes de invocar al modelo. Si no existe rama o change, o la validación falla, el workflow MUST publicar un comentario `BLOQUEADA` con el motivo o la salida de validación y MUST NOT invocar al modelo.

#### Scenario: Change válido
- **WHEN** existe la rama de la issue, el change y `openspec validate <change> --strict` termina correctamente
- **THEN** el workflow prepara el contexto de la issue y del change y continúa con la revisión del modelo

#### Scenario: Validación OpenSpec fallida
- **WHEN** `openspec validate <change> --strict` falla
- **THEN** el workflow publica un comentario con veredicto `BLOQUEADA` y la salida de validación, no llama al modelo y no modifica etiquetas `status:*`

#### Scenario: Sin rama o sin change
- **WHEN** la issue no tiene rama `feature/issue-<n>-*` o `fix/issue-<n>-*`, o no tiene change activo en `openspec/changes/issue-<n>-*`
- **THEN** el workflow publica un comentario indicando que la propuesta no está lista para revisión y no llama al modelo

### Requirement: Revisión advisory con salida estructurada
La revisión SHALL ser advisory y SHALL publicar un comentario en la issue con aviso de revisión automática, SHA revisado, modelo usado y texto en español con veredicto estructurado `LISTA`, `CAMBIOS` o `BLOQUEADA`, secciones de bloqueantes, avisos y sugerencias, y referencias a los artefactos y código contrastados. El workflow MUST NOT aprobar la propuesta, publicar `/approve`, cambiar `status:approved` o `status:in-progress`, hacer push ni modificar archivos del repositorio.

#### Scenario: Revisión completada
- **WHEN** el modelo devuelve una revisión con el formato esperado
- **THEN** el workflow publica un comentario en la issue con el aviso de revisión automática, el SHA revisado, el modelo, el veredicto y las secciones de bloqueantes, avisos y sugerencias

#### Scenario: Veredicto y etiquetas informativas
- **WHEN** el veredicto es `LISTA`
- **THEN** el workflow elimina las demás etiquetas `review:*` y aplica `review:listed` de forma best-effort
- **WHEN** el veredicto es `CAMBIOS` o `BLOQUEADA`
- **THEN** el workflow elimina las demás etiquetas `review:*` y aplica `review:changes-requested` de forma best-effort

#### Scenario: La revisión nunca aprueba ni escribe código
- **WHEN** finaliza cualquier ejecución del workflow, con éxito o con error
- **THEN** no se ha publicado `/approve`, no se ha modificado ninguna etiqueta `status:*`, no se ha hecho push de commits y no se ha modificado código de la aplicación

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

### Requirement: Perfil de solo lectura del agente revisor
El agente revisor SHALL usar un perfil propio con permisos de solo lectura (`read`, `glob`, `grep`) y denegación explícita de edición, shell, red, subagentes y directorios externos. Antes de ejecutar el modelo, la configuración de OpenCode de la rama revisada MUST reemplazarse por la de la rama base confiable.

#### Scenario: Agente sin capacidad de escritura o red
- **WHEN** el modelo intenta editar archivos, ejecutar comandos shell, hacer peticiones web o leer fuera del workspace
- **THEN** la operación es denegada por la política del perfil `spec-reviewer`

#### Scenario: Configuración OpenCode manipulada en la rama
- **WHEN** la rama revisada contiene cambios en `.opencode/` o `opencode.json*`
- **THEN** el workflow restaura la configuración de OpenCode desde `origin/develop` antes de ejecutar el perfil de revisión

### Requirement: Configuración de modelo y proveedor
El modelo revisor SHALL configurarse mediante la variable de repositorio `REVIEW_MODEL`, con valor por defecto `openrouter/z-ai/glm-5.3:free`, y la clave mediante el secret `REVIEW_API_KEY`, mapeado únicamente a `OPENROUTER_API_KEY` cuando el modelo usa el proveedor OpenRouter. Los modelos con prefijo `opencode/*` SHALL poder usarse sin clave.

#### Scenario: Modelo OpenRouter configurado
- **WHEN** `REVIEW_MODEL` empieza por `openrouter/` y `REVIEW_API_KEY` está definido
- **THEN** el paso de OpenCode recibe `OPENROUTER_API_KEY` y ejecuta el modelo indicado sin recibir otros secretos

#### Scenario: Modelo OpenCode gratuito sin clave
- **WHEN** `REVIEW_MODEL` empieza por `opencode/`
- **THEN** el workflow ejecuta el modelo gratuito sin requerir `REVIEW_API_KEY` ni exponer claves de otros proveedores

### Requirement: Manejo de fallos del proveedor
Si faltan modelo o clave, el proveedor falla, hay rate limit o timeout, o la salida no contiene un veredicto válido, el workflow MUST publicar un comentario `Revisión no disponible` sin aprobar ni modificar etiquetas `status:*`, y SHALL aplicar `review:unavailable` de forma best-effort.

#### Scenario: Falta de configuración o fallo del proveedor
- **WHEN** falta la clave necesaria, el proveedor devuelve error o rate limit, se agota el timeout o la salida no contiene un veredicto `LISTA`, `CAMBIOS` o `BLOQUEADA`
- **THEN** el workflow publica un comentario `Revisión no disponible` con un extracto breve sin secretos, aplica `review:unavailable` de forma best-effort y no cambia el estado de aprobación de la issue

#### Scenario: El fallo no bloquea la aprobación humana
- **WHEN** la revisión automática no está disponible
- **THEN** un actor confiable puede seguir usando `/approve` o `status:approved` según el flujo SDD existente

### Requirement: Documentación operativa
La documentación del repositorio SHALL describir los disparadores, la configuración de `REVIEW_MODEL` y `REVIEW_API_KEY`, las etiquetas `review:*`, la naturaleza advisory, los límites del tier gratuito y la necesidad de que el workflow esté en la rama por defecto para activarse.

#### Scenario: Guía de configuración y operación
- **WHEN** un mantenedor consulta `AGENTS.md` o `README.md`
- **THEN** encuentra los disparadores, cómo configurar el proveedor, qué significan las etiquetas `review:*`, cómo se interpreta el veredicto y la advertencia de que la revisión no sustituye la aprobación humana

#### Scenario: Activación tras release
- **WHEN** el change se integra en `develop` pero aún no se ha promovido a `main`
- **THEN** la documentación indica que los disparadores por issue/comentario se activarán con el release a `main` y que hasta entonces puede validarse la configuración por CI e invocación manual cuando el workflow esté disponible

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
