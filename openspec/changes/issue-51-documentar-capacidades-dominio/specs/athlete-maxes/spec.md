# Spec Delta

## Purpose

Definir las marcas de fuerza 1RM por atleta y ejercicio: alta, actualización, borrado, fecha de test y uso para convertir porcentajes de carga en kilogramos.

## ADDED Requirements

### Requirement: Una marca 1RM por atleta y ejercicio
La base de datos SHALL mantener como máximo una marca 1RM por combinación de atleta y ejercicio con un índice único. El valor `oneRepMaxKg` MUST ser estrictamente mayor que 0. Cada marca SHALL poder guardar fecha de test (`testedAt`) y notas opcionales.

#### Scenario: Segunda marca del mismo ejercicio
- **WHEN** ya existe una marca de sentadilla para un atleta y se guarda otro valor para el mismo ejercicio
- **THEN** se actualiza la marca existente en lugar de crear una fila duplicada

#### Scenario: Marca positiva de otro atleta
- **WHEN** dos atletas distintos registran su 1RM en el mismo ejercicio
- **THEN** cada uno conserva su propia marca independiente

### Requirement: Formulario de marcas 1RM
La página `/athletes/<athleteId>/maxes` SHALL listar los ejercicios activos agrupados por categoría con un campo numérico `max_<exerciseId>` por ejercicio, precargado con la marca existente o vacío, y un campo de fecha de test con la fecha local actual por defecto. La página MUST mostrar el número de marcas registradas y la última fecha de test.

#### Scenario: Carga del formulario
- **WHEN** el usuario abre marcas 1RM de un atleta con algunas marcas guardadas
- **THEN** los campos de esos ejercicios aparecen precargados con sus valores y el resto vacíos, agrupados por categoría

#### Scenario: Catálogo de ejercicios vacío
- **WHEN** no hay ejercicios activos en el catálogo
- **THEN** la página muestra un estado vacío indicando ejecutar el seed en lugar del formulario

### Requirement: Guardado, borrado y validación de marcas
`saveMaxes` SHALL exigir sesión válida y procesar en una transacción los campos `max_<exerciseId>` del atleta indicado. Un valor numérico positivo SHALL hacer upsert de la marca; un valor vacío SHALL borrar la marca existente. Los valores no numéricos o `<= 0` MUST rechazarse con un error controlado en español sin cambios parciales.

#### Scenario: Guardar varias marcas
- **WHEN** el usuario envía valores positivos válidos para varios ejercicios
- **THEN** todas las marcas se insertan o actualizan en una sola transacción para ese atleta

#### Scenario: Borrar una marca
- **WHEN** el usuario deja vacío el campo de un ejercicio que tenía marca
- **THEN** la marca de ese ejercicio se elimina y las demás se conservan

#### Scenario: Valor inválido
- **WHEN** se envía un valor no numérico o menor o igual que 0 en un campo de marca
- **THEN** la acción devuelve un error controlado y no modifica ninguna marca

#### Scenario: Aislamiento entre atletas
- **WHEN** se guardan marcas para un atleta
- **THEN** las marcas de los demás atletas no se modifican ni se eliminan

### Requirement: Conservación de la fecha de test
Al actualizar una marca existente, `saveMaxes` SHALL actualizar `testedAt` únicamente cuando el valor numérico cambia. Si el valor se mantiene igual, la fecha de test anterior MUST conservarse. En marcas nuevas o modificadas, la fecha SHALL ser la indicada en el formulario o la fecha local actual si está vacía.

#### Scenario: Actualizar solo una marca
- **WHEN** un atleta tiene dos marcas con fechas antiguas y el usuario cambia el valor de una sola
- **THEN** solo la marca modificada recibe la nueva fecha de test y la otra conserva su fecha anterior

#### Scenario: Guardar sin cambios de valor
- **WHEN** el usuario guarda el formulario sin cambiar ningún valor numérico
- **THEN** las fechas de test de las marcas existentes no cambian

### Requirement: Uso de marcas en bloques porcentuales
Al crear o actualizar una sesión, el servidor SHALL consultar las marcas 1RM del atleta para convertir cada bloque en modo `percent` a kg mediante `percentToKg`. Si el atleta no tiene marca para el ejercicio de un bloque porcentual, la acción MUST rechazar el guardado con un error controlado en lugar de persistir `weightKg = null`.

#### Scenario: Bloque porcentual con marca disponible
- **WHEN** el atleta tiene 1RM de 100 kg en sentadilla y se guarda un bloque al 80 %
- **THEN** el bloque se persiste con `targetPercent = 80` y `weightKg = 80`

#### Scenario: Bloque porcentual sin marca
- **WHEN** se intenta guardar un bloque porcentual de un ejercicio sin 1RM del atleta
- **THEN** la acción rechaza la sesión completa con un error controlado sin escribir datos parciales
