# Sistema de matrícula | Colegio Fe y Alegría

Demostración frontend con React, TypeScript y Vite. Requiere Node.js 20.19 o posterior para compilar.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

Vercel usa el preset Vite, ejecuta `npm run build` y publica `dist` según `vercel.json`. La aplicación compilada se ejecuta en el navegador.

Los datos escolares y las cuentas se guardan por navegador y dirección del sitio. La sesión dura lo que dure la pestaña. Los roles y las contraseñas configuradas desde Cuentas son para la demostración. Usa datos ficticios y contraseñas de prueba, ya que el almacenamiento del navegador es accesible desde el dispositivo.

- Las cuentas iniciales son `administrador` y `moderador`. Usa las contraseñas de la demostración entregadas por separado.
- El administrador puede restaurar los datos de ejemplo e importar las fichas, pagos y configuración desde **Configuración → Años escolares → Importar respaldo JSON**. El archivo `.matricula/data.json` de la versión con servidor funciona como respaldo de datos escolares. Las cuentas creadas en aquella versión se vuelven a crear en **Cuentas**.
- Para ratificar en **2027**, abre **Matrícula familiar → Recuperar familia de año anterior** y elige **2025** o **2026**. Guarda con un padrón nuevo y confirma la matrícula de cada alumno en su sección.
- En **Reportes**, selecciona **Por alumnos** o **Por familias** y aplica los filtros de nivel, grado y sección. El Excel familiar muestra el apoderado junto a cada alumno que coincide con los filtros.

Ejecuta `node --test tests/store.test.mjs tests/report.test.mjs` para probar la aplicación local y el Excel.
