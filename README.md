# Sistema de matrícula | Colegio Fe y Alegría

Aplicación con React, TypeScript y un servidor Node.js. Requiere Node.js 20.19 o posterior.

```sh
npm ci
npm run dev
```

Para ejecutar la versión compilada, usa `npm run build` y `npm start`. Abre [http://localhost:4173](http://localhost:4173). Mantén una instancia del servidor por archivo de datos. El archivo se guarda en `.matricula/data.json`. Puedes indicar otra ruta persistente con `MATRICULA_DATA_FILE` y ajustar `HOST` y `PORT`. Si usas un proxy HTTPS, conserva el encabezado `Host` y establece `MATRICULA_SECURE_COOKIE=1`.

Las cuentas iniciales son `administrador` y `moderador`. En el primer arranque puedes asignar sus contraseñas mediante `MATRICULA_ADMIN_PASSWORD` y `MATRICULA_MODERATOR_PASSWORD`. El servidor conserva las cuentas y los datos entre reinicios. La sesión se inicia de nuevo tras reiniciar el servidor.

En **Configuración → Cuentas**, el administrador puede editar usuarios y contraseñas, consultar las contraseñas asignadas y eliminar otras cuentas. Las contraseñas consultables se guardan cifradas. Conserva el archivo `data.json.key` junto con el respaldo de los datos y protege el acceso a ambos. Las cuentas antiguas con solo un hash pueden mostrar su contraseña después de que se les asigne una nueva.

- El moderador registra y edita fichas, matricula alumnos, registra pagos y consulta vacantes y reportes.
- El administrador también gestiona **Configuración → Cuentas**, anula pagos por concepto y de rifa desde la ficha familiar, y puede eliminar alumnos o familias del año seleccionado.
- Si hay datos guardados por la versión anterior, abre la aplicación desde la misma dirección y el mismo navegador. Ingresa como administrador y ve a **Configuración → Años escolares → Importar datos del navegador**. Hazlo antes de realizar el primer cambio en los datos escolares del servidor.

Para probar la recuperación con los datos iniciales, selecciona **2027**, abre **Matrícula familiar → Recuperar familia de año anterior** y busca a **María Elena Quispe Rojas** en **2026**. Guarda la ficha con un padrón nuevo, por ejemplo `0088`. Sus alumnos aparecerán sin matrícula en 2027, con su historial disponible en **Alumnos y matrículas**. La ficha seguirá registrada en 2026 y dejará de aparecer como opción de recuperación para 2027. Si ya modificaste la demostración, puedes cargar los nuevos ejemplos desde **Configuración → Años escolares → Restaurar datos iniciales**. Esta acción reemplaza los datos escolares guardados.

Para demostrar la ratificación en 2027, hay tres fichas nuevas con matrícula previa en 2025 y otras tres en 2026. Después de recuperar una ficha, confirma la matrícula de cada alumno en la sección que le corresponda. El servidor agrega los ejemplos nuevos al iniciar si reconoce la base guardada como una demostración compuesta por fichas ficticias.

En **Reportes**, selecciona **Por alumnos** o **Por familias** y aplica los filtros de nivel, grado y sección. El Excel familiar agrupa las filas por padrón y muestra al apoderado junto a cada alumno matriculado que coincide con los filtros.

Para comprobar los permisos, las fichas y el Excel, ejecuta `npm run build` y `node --test server/api.test.mjs server/report.test.mjs`.
