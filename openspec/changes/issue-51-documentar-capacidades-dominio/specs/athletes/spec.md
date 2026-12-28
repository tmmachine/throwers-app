# Spec Delta

## Purpose

Definir la gestión de atletas de la instalación: listado y selección multi-atleta, alta con validaciones, perfil mínimo y estado activo.

## ADDED Requirements

### Requirement: Listado y selección multi-atleta
La página principal protegida SHALL listar todos los atletas de la instalación ordenados con los activos primero y, dentro de cada grupo, por nombre ascendente. Cada tarjeta SHALL enlazar a `/athletes/<id>` y mostrar nombre, perfil disponible, estado activo/inactivo y fecha de alta.

#### Scenario: Varios atletas en la instalación
- **WHEN** existen atletas activos e inactivos
- **THEN** la página principal los muestra todos, primero los activos por nombre y después los inactivos por nombre, cada uno con enlace a su ficha

#### Scenario: Instalación sin atletas
- **WHEN** no existe ningún atleta
- **THEN** la página principal muestra un estado vacío con acceso al formulario de alta y el contador indica cero atletas

### Requirement: Alta de atleta con validación
El formulario «Nuevo atleta» SHALL permitir crear un atleta con nombre obligatorio de 2 a 120 caracteres, sexo opcional del catálogo `SEXES`, peso corporal opcional entre 20 y 250 kg, categoría opcional de hasta 80 caracteres y notas opcionales de hasta 1000 caracteres. La Server Action `createAthlete` MUST exigir sesión válida, validar con Zod y crear el atleta como activo.

#### Scenario: Alta válida
- **WHEN** el usuario envía nombre, sexo, peso, categoría y notas válidos
- **THEN** se crea el atleta activo con esos datos y la acción redirige a la ficha `/athletes/<id>`

#### Scenario: Nombre o peso inválidos
- **WHEN** se envía un nombre de menos de 2 caracteres o un peso fuera de 20-250 kg
- **THEN** no se crea el atleta y la página principal muestra el primer error de validación en español

#### Scenario: Sexo fuera de catálogo
- **WHEN** se envía un valor de sexo que no pertenece a `SEXES`
- **THEN** la validación rechaza el alta sin escribir en la base de datos

#### Scenario: Alta sin sesión
- **WHEN** se invoca `createAthlete` sin cookie de sesión válida
- **THEN** la acción redirige a `/login` sin crear el atleta

### Requirement: Ficha y pertenencia por atleta
La ficha `/athletes/<athleteId>` SHALL mostrar el perfil del atleta, su resumen semanal, sus sesiones, check-in rápido y molestias activas, con enlaces a marcas 1RM y a nueva sesión. Un identificador no entero o inexistente MUST responder con `notFound()`.

#### Scenario: Ficha de atleta existente
- **WHEN** el usuario abre la ficha de un atleta existente
- **THEN** ve su nombre, perfil, enlaces a marcas y nueva sesión, resumen de la semana, entrenamientos y paneles de check-in y molestias

#### Scenario: Atleta inexistente o id inválido
- **WHEN** se solicita `/athletes/abc` o el id de un atleta que no existe
- **THEN** la respuesta es 404

### Requirement: Estado activo del atleta
Todo atleta SHALL tener un estado `isActive` que por defecto es verdadero al crearse. La interfaz SHALL mostrar una insignia «Activo» o «Inactivo» y el listado SHALL priorizar a los activos. La desactivación no forma parte de esta capacidad cuando no exista una acción dedicada.

#### Scenario: Atleta recién creado
- **WHEN** se crea un atleta y se vuelve a la página principal
- **THEN** aparece entre los activos con la insignia «Activo»

#### Scenario: Atleta inactivo en la base
- **WHEN** un atleta tiene `isActive` falso en la base de datos
- **THEN** aparece después de los activos con la insignia «Inactivo»
