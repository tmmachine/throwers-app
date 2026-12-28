# Spec Delta

## Purpose

Definir las fórmulas observables de cálculo y formato de cargas: 1RM estimado, conversión de porcentaje a kilogramos, tonelaje por bloque y presentación numérica en español.

## ADDED Requirements

### Requirement: 1RM estimado con fórmula de Epley
`estimateOneRepMax(weightKg, reps)` SHALL devolver 0 cuando `weightKg <= 0` o `reps <= 0`. Para repeticiones positivas SHALL aplicar Epley redondeando al múltiplo de 0,5 kg más cercano: con una repetición devuelve el peso redondeado a 0,5 kg; con más repeticiones devuelve `weightKg * (1 + reps / 30)` redondeado a 0,5 kg.

#### Scenario: Estimación con varias repeticiones
- **WHEN** se estima el 1RM de 100 kg para 5 repeticiones
- **THEN** el resultado es 116,5 kg tras redondear 116,666… al 0,5 kg más cercano

#### Scenario: Una sola repetición
- **WHEN** se estima el 1RM de 100,2 kg para 1 repetición
- **THEN** el resultado es 100 kg porque el 1RM real es el peso levantado redondeado a 0,5 kg

#### Scenario: Carga o repeticiones no positivas
- **WHEN** `weightKg` es 0 o negativo, o `reps` es 0 o negativo
- **THEN** `estimateOneRepMax` devuelve 0

### Requirement: Conversión de porcentaje de 1RM a kilogramos
`percentToKg(percent, oneRepMaxKg)` SHALL calcular `(percent / 100) * oneRepMaxKg` y redondear el resultado al múltiplo de 0,5 kg más cercano.

#### Scenario: Porcentaje de trabajo
- **WHEN** se convierte el 80 % de un 1RM de 100 kg
- **THEN** la carga calculada es 80 kg

#### Scenario: Redondeo a medio kilo
- **WHEN** se convierte el 75 % de un 1RM de 101 kg
- **THEN** la carga calculada es 76 kg tras redondear 75,75 al 0,5 kg más cercano

### Requirement: Tonelaje por bloque de fuerza
`blockTonnage(sets, reps, weightKg)` SHALL devolver 0 cuando `weightKg` es nulo, 0 o negativo. Con carga externa positiva SHALL devolver `sets * reps * weightKg` redondeado a 1 decimal.

#### Scenario: Bloque con carga externa
- **WHEN** un bloque tiene 3 series, 5 repeticiones y 80 kg
- **THEN** su tonelaje es 1200 kg

#### Scenario: Bloque sin carga externa
- **WHEN** un bloque tiene `weightKg` nulo o 0
- **THEN** su tonelaje es 0

#### Scenario: Tonelaje con decimales
- **WHEN** un bloque tiene 3 series, 4 repeticiones y 62,25 kg
- **THEN** el tonelaje es 747 kg tras redondear a 1 decimal

### Requirement: Formato numérico en español
El sistema SHALL formatear las cargas en kg y las distancias en metros con `Intl.NumberFormat("es-ES")` y hasta 2 decimales, añadiendo las unidades «kg» o «m». Un valor nulo o indefinido SHALL mostrarse como «—». Los contadores numéricos generales SHALL usar hasta 1 decimal.

#### Scenario: Carga con decimales
- **WHEN** se formatea el valor 82,5 con `formatKg`
- **THEN** se muestra «82,5 kg»

#### Scenario: Marca ausente
- **WHEN** se formatea `null` con `formatKg`, `formatMeters` o `formatNumber`
- **THEN** se muestra «—»
