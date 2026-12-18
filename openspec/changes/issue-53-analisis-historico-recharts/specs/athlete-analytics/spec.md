# Spec Delta

## Purpose

Definir la capacidad de análisis histórico por atleta de throwers-app: ruta accesible desde la ficha del atleta, gráficos de progresión de lanzamientos, tonelaje semanal y 1RM estimado por ejercicio, evolución semanal de carga y readiness, filtros persistentes en URL, estados vacíos y tablas alternativas, con consultas y agregaciones en servidor y Recharts solo en cliente.

## ADDED Requirements

### Requirement: Ruta de análisis accesible por atleta

El sistema SHALL ofrecer una ruta `/athletes/[athleteId]/analytics` que muestre el análisis histórico del atleta indicado, con navegación de vuelta a `/athletes/[athleteId]` y un enlace de acceso desde la cabecera de la ficha del atleta. La ruta MUST validar que el atleta existe y devolver 404 si no existe, sin romper las rutas existentes de la aplicación.

#### Scenario: Acceso desde la ficha del atleta
- **WHEN** el usuario abre la ficha de un atleta existente
- **THEN** ve un enlace «Análisis» que le lleva a `/athletes/[athleteId]/analytics` y la página muestra un enlace de vuelta al atleta

#### Scenario: Atleta inexistente o ID inválido
- **WHEN** se solicita `/athletes/abc/analytics` o el análisis de un atleta que no existe
- **THEN** la respuesta es 404 y no se muestran datos de ningún otro atleta

#### Scenario: Rutas existentes intactas
- **WHEN** se navega por `/`, la ficha del atleta, sesiones, marcas o check-in
- **THEN** esas rutas siguen funcionando sin cambios y el enlace de análisis no interfiere con ellas

### Requirement: Filtros de periodo, implemento, técnica y ejercicio

La página SHALL ofrecer filtros de periodo (`4`, `8`, `12` semanas o `all`, con `8` por defecto), implemento y técnica para lanzamientos, y ejercicio para fuerza, persistidos en query params (`period`, `implement`, `technique`, `exercise`). Los filtros MUST validarse y normalizarse en servidor sin lanzar errores, conservando los filtros válidos restantes y sin mezclar datos de otro atleta.

#### Scenario: Cambio de filtro conserva el estado
- **WHEN** el usuario selecciona un periodo y un ejercicio y pulsa «Aplicar filtros»
- **THEN** la URL contiene los parámetros seleccionados, la página muestra los datos filtrados y los demás filtros conservan su valor

#### Scenario: Parámetros inválidos en URL
- **WHEN** se solicita la página con `period=foo`, `implement=abc`, `technique=invalida` o `exercise=999999`
- **THEN** los valores inválidos se normalizan a sus valores por defecto o se ignoran, la página renderiza sin error y los filtros válidos restantes se aplican

#### Scenario: Navegación atrás y recarga
- **WHEN** el usuario cambia filtros, navega a otra página y usa el botón atrás o recarga
- **THEN** la URL y los filtros aplicados se restauran de forma coherente

#### Scenario: Alcance de filtros
- **WHEN** el usuario aplica un filtro de implemento, técnica o ejercicio
- **THEN** ese filtro afecta solo a la sección correspondiente (lanzamientos o fuerza) y el periodo afecta a todas; los gráficos de carga total y readiness siguen mostrando toda la carga completada del atleta en el periodo

#### Scenario: Aislamiento entre atletas
- **WHEN** se navega al análisis de un atleta con filtros de catálogo o parámetros manipulados
- **THEN** todas las series y opciones mostradas pertenecen exclusivamente a ese atleta y nunca incluyen sesiones, bloques, marcas o check-ins de otro atleta

### Requirement: Progresión de lanzamientos

El sistema SHALL mostrar un gráfico de progresión con las mejores marcas (`bestMarkM`) de bloques de lanzamiento de sesiones completadas del atleta dentro del periodo, filtrables por implemento y/o técnica. Cada bloque con `bestMarkM` no nula SHALL representarse como un punto en metros, con fechas en español y tooltip con intentos, nulos, RPE y notas cuando existan.

#### Scenario: Puntos de lanzamiento filtrados
- **WHEN** el atleta tiene bloques con `bestMarkM` en sesiones completadas de varios implementos y técnicas dentro del periodo
- **THEN** el gráfico muestra un punto por bloque con su marca en metros y, al filtrar por implemento y/o técnica, solo permanecen los puntos que cumplen ambos filtros

#### Scenario: Tooltip con detalle del bloque
- **WHEN** el usuario pasa el puntero o interactúa con un punto del gráfico
- **THEN** el tooltip muestra fecha en español, implemento, técnica, marca en metros y los valores de intentos, nulos, RPE y notas que no sean nulos, sin mostrar «null»

#### Scenario: Exclusión de sesiones no completadas y fechas futuras
- **WHEN** existen bloques de lanzamiento con marca en sesiones `planificada`, `cancelada`, fuera del periodo o con fecha posterior a hoy
- **THEN** esos bloques no aparecen en el gráfico ni en las tablas de lanzamientos

#### Scenario: Eje y formato
- **WHEN** se muestra el gráfico de lanzamientos
- **THEN** el eje de marcas está expresado en metros, las fechas de los ejes y tooltips están en español y los valores numéricos usan formato es-ES

### Requirement: Tonelaje semanal de fuerza

El sistema SHALL mostrar la evolución semanal del tonelaje de bloques de fuerza de sesiones completadas, filtrable por ejercicio y expresada en kilogramos. El cálculo SHALL usar `sets * reps * weightKg` (con `weightKg` resuelto al guardar, incluidos los bloques en modo porcentaje) y MUST tratar los bloques sin peso válido como cero sin inventar carga.

#### Scenario: Tonelaje semanal de sesiones completadas
- **WHEN** el atleta tiene bloques de fuerza en sesiones completadas de varias semanas dentro del periodo
- **THEN** el gráfico muestra un valor de tonelaje en kg por semana natural lunes-domingo, y al filtrar por ejercicio muestra solo el tonelaje de ese ejercicio

#### Scenario: Exclusión de sesiones planificadas, canceladas y futuras
- **WHEN** existen bloques de fuerza en sesiones `planificada`, `cancelada` o con fecha posterior a hoy
- **THEN** no contribuyen al tonelaje semanal mostrado

#### Scenario: Semanas sin fuerza completada
- **WHEN** una semana del periodo no tiene bloques de fuerza de sesiones completadas
- **THEN** la serie muestra tonelaje cero para esa semana sin romper la continuidad temporal

### Requirement: 1RM estimado por ejercicio

El sistema SHALL mostrar la evolución del 1RM estimado por ejercicio a partir de bloques de fuerza de sesiones completadas dentro del periodo, filtrable por ejercicio y expresado en kilogramos. La estimación MUST calcularse en servidor reutilizando la función existente `estimateOneRepMax(weightKg, reps)` de `src/lib/metrics.ts`.

#### Scenario: Estimación con fórmula existente
- **WHEN** existen bloques de fuerza con `weightKg > 0` y `reps > 0` en sesiones completadas del atleta
- **THEN** cada punto muestra el 1RM estimado en kg calculado con `estimateOneRepMax`, tomando el máximo por ejercicio y sesión cuando hay varios bloques del mismo ejercicio en la misma sesión

#### Scenario: Filtro por ejercicio
- **WHEN** el usuario selecciona un ejercicio en el filtro de fuerza
- **THEN** el gráfico y la tabla de 1RM muestran únicamente la serie y los valores de ese ejercicio; sin filtro se muestran series por cada ejercicio con datos

#### Scenario: Bloques sin datos suficientes
- **WHEN** existen bloques de fuerza pero ninguno tiene peso y repeticiones válidos para estimar 1RM
- **THEN** el gráfico de 1RM muestra un estado vacío en español y no inventa valores

### Requirement: Semanas naturales y exclusión de fechas futuras

Todas las series semanales SHALL agrupar por semana natural de lunes a domingo usando las utilidades de fecha locales de la aplicación (`todayISO`, `startOfWeekISO`, `endOfWeekISO`), con el cálculo de zona horaria configurable de la aplicación. Ninguna serie MUST incluir fechas futuras, y cada semana MUST representar el intervalo cerrado de su lunes a su domingo.

#### Scenario: Límites de semana lunes-domingo
- **WHEN** una sesión completada tiene fecha en la semana seleccionada
- **THEN** se agrega en el cubo de esa semana, cuyo inicio es el lunes y cuyo fin es el domingo, sin mezclarse con la semana anterior ni con la siguiente

#### Scenario: Fecha futura excluida
- **WHEN** existe una sesión completada o un check-in con fecha posterior al día local actual
- **THEN** no aparece en ningún gráfico, tabla, total ni media del análisis

#### Scenario: Periodo con semanas continuas
- **WHEN** se selecciona un periodo de 4, 8, 12 semanas o `all`
- **THEN** las series semanales cubren todas las semanas del periodo/ancho histórico con cubos continuos: carga y tonelaje en cero cuando no hay datos y medias de readiness en `null` cuando no hay check-ins

#### Scenario: Semana actual acotada a hoy
- **WHEN** la semana actual está en curso y tiene sesiones completadas hasta hoy
- **THEN** se incluye en el cubo semanal de lunes a domingo con los datos hasta hoy, se identifica como semana en curso cuando corresponde y no incorpora sesiones futuras

### Requirement: Carga semanal y readiness

El sistema SHALL mostrar por semana natural los intentos de lanzamiento y el tonelaje de sesiones completadas, y las medias de energía, sueño y agujetas de check-ins elegibles. La carga MUST usar solo sesiones `completada`; las medias MUST seguir la semántica de check-ins de [#44](https://github.com/tmmachine/throwers-app/issues/44) y la unicidad de [#45](https://github.com/tmmachine/throwers-app/issues/45).

#### Scenario: Carga completada frente a planificada o cancelada
- **WHEN** en una misma semana el atleta tiene una sesión completada, una planificada y una cancelada con bloques de lanzamiento y fuerza
- **THEN** los intentos y el tonelaje semanales solo incluyen la sesión completada; las planificadas y canceladas no suman carga

#### Scenario: Medias de readiness con check-ins elegibles
- **WHEN** en una semana hay un check-in rápido sin sesión y check-ins vinculados a sesiones completada, planificada y cancelada
- **THEN** las medias de energía, sueño y agujetas incluyen el check-in rápido y el de la sesión completada, y excluyen los de sesiones planificada y cancelada

#### Scenario: Semana sin check-ins
- **WHEN** una semana del periodo no tiene check-ins elegibles
- **THEN** las medias de energía, sueño y agujetas son `null` y se representan como hueco/«—», nunca como cero

#### Scenario: Valores y unidades
- **WHEN** el usuario consulta los gráficos de carga y readiness
- **THEN** los intentos se muestran como recuento, el tonelaje en kg, las medias de readiness en escala 1-5, y los tooltips/tablas indican las unidades y el rango semanal en español

### Requirement: Estados vacíos, resúmenes y tablas accesibles

La página SHALL mostrar estados vacíos claros en español cuando no haya datos suficientes para una sección o filtro, y SHALL ofrecer junto a cada gráfico un resumen textual o tabla alternativa accesible con los valores clave del periodo.

#### Scenario: Sin datos en el periodo
- **WHEN** el atleta no tiene lanzamientos, fuerza, sesiones completadas ni check-ins elegibles en el periodo seleccionado
- **THEN** cada sección muestra un mensaje claro en español indicando que no hay datos disponibles, sin gráficos rotos ni errores

#### Scenario: Filtro sin resultados
- **WHEN** el usuario aplica un filtro de implemento, técnica o ejercicio que no tiene datos en el periodo
- **THEN** la sección afectada muestra un estado vacío específico en español y las demás secciones siguen funcionando

#### Scenario: Resúmenes y tablas alternativas
- **WHEN** hay datos para un gráfico
- **THEN** junto a él se muestran valores clave (mejor/última marca, tonelaje total o por semana, 1RM por ejercicio, etc.) y una tabla accesible con encabezados, unidades y valores, incluyendo «—» para nulos, como alternativa textual al gráfico

### Requirement: Separación servidor/cliente y seguridad de datos

Las consultas y agregaciones SHALL ejecutarse en servidor con SQLite/Drizzle, y la página MUST pasar a los componentes cliente únicamente props serializables. Recharts SHALL usarse solo en componentes cliente (`"use client"`), y ningún componente cliente MUST importar `better-sqlite3` ni módulos de acceso a base de datos.

#### Scenario: Consultas en servidor
- **WHEN** se renderiza la página de análisis
- **THEN** las series, agregados y medias se calculan en el servidor y los componentes cliente reciben arrays/objetos planos con strings, numbers, booleans y nulls, sin instancias de base de datos, `Date`, funciones ni filas Drizzle

#### Scenario: Cliente sin SQLite
- **WHEN** se inspeccionan los componentes de `src/components/analytics` y el bundle cliente de la ruta
- **THEN** no existe ninguna importación de `better-sqlite3`, `src/db` ni código de servidor, y Recharts solo aparece en componentes marcados `"use client"`

#### Scenario: Consultas acotadas y sin N+1
- **WHEN** la página calcula las series de un atleta para un periodo con muchas semanas o ejercicios
- **THEN** el número de consultas es constante (no crece por semana, ejercicio o punto), todas filtran por el atleta y el periodo solicitado, y no se cargan datos de otros atletas

#### Scenario: Compatibilidad con autenticación
- **WHEN** la aplicación tiene la autenticación de [#48](https://github.com/tmmachine/throwers-app/issues/48) activa
- **THEN** la ruta de análisis queda protegida como el resto de rutas bajo `/athletes/[athleteId]` y no se añade ninguna exclusión pública ni acceso directo a datos sin sesión

### Requirement: Integración de Recharts compatible y sin regresiones

La aplicación SHALL añadir Recharts como dependencia con una versión estable compatible con React 19, Next.js 16 y TypeScript estricto, justificada en `design.md`. El código MUST evitar `any` injustificado y el build MUST completarse sin errores de tipos, lint ni hidratación.

#### Scenario: Dependencia declarada
- **WHEN** se revisan `package.json` y `package-lock.json`
- **THEN** Recharts está declarado en `dependencies` con versión fijada compatible con React 19/Next 16 y no se añadieron otras librerías de gráficos o dependencias innecesarias

#### Scenario: Build y checks
- **WHEN** se ejecutan `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh`
- **THEN** lint, typecheck, build, validación OpenSpec y hook pasan correctamente sin regresiones en rutas existentes

### Requirement: Diseño responsive, modo oscuro y accesibilidad

La página SHALL mantener el diseño mobile-first y el tema oscuro, con gráficos, ejes, leyendas y tooltips legibles en pantallas pequeñas y grandes y con colores accesibles que no dependan exclusivamente del color.

#### Scenario: Visualización en móvil
- **WHEN** se abre la página de análisis en un viewport móvil
- **THEN** los filtros, secciones, gráficos y tablas se adaptan sin desbordamiento horizontal, las leyendas se envuelven y los ejes/tooltips son legibles

#### Scenario: Accesibilidad más allá del color
- **WHEN** un usuario con daltonismo o lector de pantalla revisa un gráfico
- **THEN** cada serie tiene leyenda y patrón/marcador diferenciado además del color, el gráfico tiene etiqueta accesible y existe una tabla textual con los mismos valores

### Requirement: Documentación y verificación reproducible

El change SHALL actualizar `README.md` y la documentación de la capability `athlete-analytics`, e incluir una verificación reproducible que cubra datos de dos atletas, estados de sesión, filtros, periodos, fechas futuras, readiness y checks del repositorio.

#### Scenario: Documentación de la nueva capacidad
- **WHEN** se consulta `README.md`
- **THEN** se describe la ruta `/athletes/[athleteId]/analytics`, los gráficos y filtros disponibles, la semántica de semanas lunes-domingo y exclusión de futuro, el tratamiento de readiness, los estados vacíos/tablas y la dependencia Recharts solo en cliente

#### Scenario: Verificación funcional reproducible
- **WHEN** se siguen los pasos documentados con dos atletas que incluyen sesiones completadas, planificadas, canceladas y futuras, bloques con marcas y nulos, fuerza en kg/porcentaje, check-ins y filtros
- **THEN** solo las sesiones completadas del atleta y periodo seleccionados contribuyen a los gráficos/tablas, no aparecen datos de otro atleta, las fechas futuras se excluyen, los estados vacíos y tablas se muestran correctamente y los checks `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh` finalizan en verde
