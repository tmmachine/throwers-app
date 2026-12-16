# Spec Delta

## Purpose

Permite a los usuarios visualizar la progresión histórica y analítica de los atletas mediante gráficos interactivos y resúmenes estructurados de lanzamientos, fuerza, carga de entrenamiento y estado físico.

## ADDED Requirements

### Requirement: Vista de análisis histórico por atleta
El sistema SHALL proporcionar una sección de análisis accesible desde la ficha de cada atleta que muestre gráficos y resúmenes de su evolución histórica.

#### Scenario: Acceso a la página de análisis
- **WHEN** el usuario hace clic en el enlace de analítica en la ficha de un atleta
- **THEN** el sistema muestra la página de análisis con el selector de periodo y filtros inicializados por defecto (por ejemplo, últimas 8 semanas).

### Requirement: Gráfico de progresión de lanzamientos
El sistema SHALL mostrar un gráfico de líneas o puntos con la evolución de las mejores marcas (`bestMarkM`) por fecha de sesión y tipo de implemento o técnica de lanzamiento.

#### Scenario: Filtrar lanzamientos por implemento
- **WHEN** el usuario selecciona un implemento específico en el filtro de lanzamientos
- **THEN** el gráfico actualiza los puntos y líneas mostrando solo los lanzamientos correspondientes a dicho implemento con sus respectivas marcas en metros.

### Requirement: Gráfico de evolución de fuerza y 1RM
El sistema SHALL mostrar la evolución del tonelaje semanal y del 1RM estimado por ejercicio de fuerza utilizando las fórmulas de la aplicación.

#### Scenario: Visualizar tonelaje y 1RM estimado
- **WHEN** el usuario selecciona un ejercicio de fuerza en el filtro correspondiente
- **THEN** el sistema grafica el tonelaje acumulado por semana y el 1RM estimado en kilogramos.

### Requirement: Gráfico de carga de entrenamiento y readiness
El sistema SHALL mostrar la relación semanal entre la carga total de entrenamiento (lanzamientos + tonelaje) y las medias de readiness (sueño, energía, estrés, agujetas).

#### Scenario: Visualizar carga frente a bienestar
- **WHEN** el usuario consulta la sección de carga y readiness en la página de analítica
- **THEN** el sistema presenta gráficos con las semanas cerradas de lunes a domingo sin fechas futuras y valores agregados consistentes.

### Requirement: Estados vacíos y resúmenes tabulares
El sistema SHALL mostrar estados vacíos claros en español cuando no existan datos suficientes para un periodo o filtro, así como una tabla o resumen textual complementario de los valores clave.

#### Scenario: Visualizar estado vacío sin datos
- **WHEN** el atleta no registra sesiones ni entrenamientos en el periodo seleccionado
- **THEN** el sistema muestra un mensaje claro en español indicando que no hay datos disponibles y ofrece una tabla resumen vacía.
