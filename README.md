# Sistema de matrícula | Colegio Fe y Alegría

Prototipo frontend con React, TypeScript, Zustand y Tailwind CSS. Requiere Node.js 20.19 o posterior.

```sh
npm ci
npm run dev
npm run build
```

**Acceso de demostración:** usuario `directivo`, contraseña `matricula123`.

- `src/types.ts` define las entidades. `src/mock.ts` construye los datos ficticios de 2025 a 2027.
- `src/store.ts` concentra las acciones y persiste los datos en `localStorage`. La sesión de demostración se guarda en `sessionStorage`.
- `src/App.tsx` y `src/navigation.ts` contienen el acceso y la navegación. `src/screens` contiene las pantallas del menú.

Para probar la recuperación, selecciona **2026**, abre **Registro familiar → Recuperar familia** y busca a **Carmen Julia Flores** en **2025**. Guarda la ficha con un padrón nuevo, por ejemplo `0088`. Su alumno aparecerá sin matrícula en 2026 y la ficha original de 2025 se conservará. **Configuración → Restaurar datos iniciales** restablece la demostración.

La aplicación utiliza datos ficticios y credenciales de demostración en el cliente.
