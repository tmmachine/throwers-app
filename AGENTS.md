# Contexto del Proyecto: throwers-app

Aplicación web progresiva (PWA) para la planificación, registro y análisis de entrenamientos de atletismo (lanzamientos: martillo, disco, peso, jabalina) y acondicionamiento de fuerza/potencia.

## Dominio de Entrenamiento
- **Lanzamientos (Técnica y Específico):** Registro por sesión de implemento (peso en kg: ej. martillo 7.26 kg, 6 kg, 8 kg, pesado/ligero), tipo de lanzamiento (completo, giros, boleos, parado), número de lanzamientos, distancia máxima y sensaciones/notas técnicas.
- **Fuerza y Potencia:** Ejercicios de levantamiento olímpico (arrancada, cargada), fuerza básica (sentadilla, media sentadilla, press banca), lanzamientos medicinales, saltos/pliometría y trabajo específico de tronco/rotación. Registro de series, repeticiones, carga (kg), RPE y cálculo automático de 1RM estimado y tonelaje.
- **Control de Carga y Molestias:** Seguimiento de volumen semanal (número total de lanzamientos + tonelaje de fuerza) y registro de molestias articulares o tendinosas para adaptar cargas.

## Stack Tecnológico
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Base de datos:** SQLite con Drizzle ORM (autocontenida, fácil de respaldar y desplegar en servidor propio o local)
- **Gráficos:** Recharts (evolución de marcas por implemento, 1RM y volumen semanal)
- **Interfaz:** Diseño limpio, responsive (mobile-first para usar en pista y gimnasio) con modo oscuro.

## Reglas de Desarrollo y Git
1. Mantén el código modular y estrictamente tipado en TypeScript.
2. Verifica siempre que el proyecto compila (`npm run build` o `npm run typecheck`) antes de finalizar una tarea.
3. Nunca incluyas archivos `.env` ni bases de datos locales (`.db`, `.sqlite`) en los commits.
4. Usa Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`) con mensajes claros en español o inglés.
