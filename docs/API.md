# Contrato de `/api/admin`

La consola consume estas rutas. El backend las implementa en `micopay-protocol`. Los tipos exactos están en [`src/api/types.ts`](../src/api/types.ts); si cambia una respuesta, cambian los dos lados en el mismo PR.

Los datos sintéticos de [`src/api/mock.ts`](../src/api/mock.ts) son ejemplos válidos de cada respuesta.

## Reglas comunes

- **Autorización:** cada petición se autoriza en el servidor con la identidad del operador. Sin identidad válida: `401`. Sin permiso: `403`. La consola no envía llaves ni tokens propios.
- **Red:** las rutas de operaciones, casos y agentes reciben `network=public|testnet`. Sin el parámetro se usa `public`. Una respuesta nunca mezcla redes ni suma cifras de redes distintas.
- **Paginación:** `?cursor=` y respuesta `{ items, nextCursor }`. `nextCursor` es `null` en la última página. Máximo 50 por página.
- **Montos:** cadenas decimales (`"25.00"`), nunca números.
- **Fechas:** ISO 8601 en UTC.
- **Errores:** `{ "message": "texto para el operador" }` con el código HTTP correcto. Un fallo de Stellar no es un `500` de toda la respuesta: el campo afectado vuelve con `null` y la vista dice «No verificable».
- **Sin caché:** `Cache-Control: no-store` en todas las respuestas.
- **Escrituras:** los `POST` solo se aceptan con el `Origin` exacto de la consola (`https://admin.micopay.com.mx`); si no, `403`. El Worker reenvía esa cabecera.
- **Lecturas registradas:** abrir una ficha, abrir una operación y buscar dejan un evento en Actividad. De una búsqueda se guarda el tipo y el número de resultados, nunca el texto.

## Rutas

| Método y ruta | Respuesta | Notas |
|---|---|---|
| `GET /me` | `Me` | Nombre y permisos del operador |
| `GET /search?q=` | `SearchResult` | Busca por ID de usuario, username, nombre del negocio, nombre real, teléfono, dirección Stellar o ID exacto de operación. Personas y operaciones por separado. Teléfono: el servidor normaliza el número, prueba las variantes con y sin lada (`+52`, `52`, 10 dígitos), las convierte en huella con el mismo SHA-256 de la app y las compara con `phone_hash`; así encuentra también a quien solo tiene huella |
| `GET /users?q=&cursor=` | `Page<UserSummary>` | Directorio |
| `GET /users/:id` | `UserDetail` | `tradeCount` y `attention` cuentan por red: todas las operaciones y las que piden atención |
| `GET /users/:id/trades?network=&filter=&cursor=` | `Page<TradeSummary>` | `filter`: `all`, `open` (pending, locked, revealing) o `attention` |
| `GET /trades?network=&filter=&cursor=` | `Page<TradeSummary>` | `network=unverified` devuelve las operaciones sin red acreditada |
| `GET /trades/:id` | `TradeDetail` | Estado en MicoPay y en Stellar, fuente y fecha de la lectura, funciones del contrato, constancia y reclamo |
| `GET /cases?network=&kind=&status=` | `Page<CaseItem>` | Discrepancias, disputas, reclamos y constancias. `status`: `open` (sin tomar), `in_progress` o `closed`; sin el parámetro, los que no están cerrados. Hasta 50, en una sola página (`nextCursor` siempre `null`) |
| `POST /cases/:id/take` | `CaseItem` | El operador toma el caso. `409` si ya está cerrado |
| `POST /cases/:id/close` | `CaseItem` | Cuerpo `{ "reason": "resolved_with_person" \| "resolved_on_chain" \| "not_applicable", "note": "..." }`, nota obligatoria. `409` si `canClose` es `false` (p. ej. MicoPay y Stellar siguen sin coincidir) |
| `GET /agents?network=&cursor=` | `Page<AgentSummary>` | Agentes con su veredicto |
| `GET /agents/map?network=` | `AgentMapPoint[]` | Coordenadas redondeadas a 3 decimales; `null` si no tiene ubicación |
| `GET /agents/:id/readiness?network=` | `AgentReadiness` | Veredicto por flujo, revisiones, XLM y acción del agente |
| `GET /users/:id/notes` | `Note[]` | Más recientes primero |
| `POST /users/:id/notes` | `Note` | Cuerpo `{ "text": "..." }`, hasta 2000 caracteres. Se guarda con su evento de actividad en la misma transacción |
| `GET /activity?userId=&cursor=` | `Page<ActivityEntry>` | Acciones del equipo y del sistema |

## Seguimiento de casos

Tomar o cerrar un caso **solo cambia el registro de soporte**. Nunca modifica la operación, su estado ni los fondos. Cada cambio se guarda con su evento de actividad en la misma transacción.

## Datos personales en la ficha

`UserSummary` incluye `legalName`, `phone`, `phoneOnFile` y `stellarAddress`; `UserDetail` añade `email`.

- `legalName`: nombre verificado por Didit. Solo lo devuelve `/api/admin`; la app y la web nunca lo muestran. `null` si la persona no ha verificado.
- `phone`: teléfono en claro, solo si MicoPay lo guarda así. `phoneOnFile: true` con `phone: null` significa que la persona dio su número pero solo existe su huella; la consola muestra «Solo huella».
- Abrir una ficha con estos datos queda registrado en la actividad.

## Desarrollo contra un backend local

```bash
cp .env.example .env.local
# VITE_API_MODE=http
# VITE_API_TARGET=http://localhost:3000
npm run dev
```

Vite reenvía `/api/admin` al backend. En producción lo hace el proxy del mismo origen.
