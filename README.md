# Lambda tarifas (Poseidon)

API HTTP de **tarifas de flete pactadas por cliente y ruta** (municipio de origen y destino), **versionadas por
vigencia**, y de la **cotización** del valor aplicable. Función `poseidon-tarifas-prod`, handler `index.handler`, detrás
de la API existente `poseidon-api-prod` con el autorizador JWT de Cognito. **Autocontenida**. No publica en SQS.

## Endpoints
| Método y ruta | Rol | Notas |
|---|---|---|
| `GET /v1/tarifas` | consulta | `pageSize` y `pageNumber` obligatorios; filtros `clienteId`, `origenMunicipio`, `destinoMunicipio`, `vigenteEn`; no filtra por estado |
| `POST /v1/tarifas` | **admin** | exige `Idempotency-Key`; cliente activo; sin traslape de vigencias |
| `POST /v1/tarifas/cotizar` | despachador | tarifa vigente de una ruta en una fecha; **no escribe** |
| `GET /v1/tarifas/{id}` | consulta | |
| `PUT /v1/tarifas/{id}` | **admin** | solo `valorFlete`, `unidadCobro` y `vigenteHasta` |
| `DELETE /v1/tarifas/{id}` | **admin** | **no borra**: cierra la vigencia con la fecha de hoy (Colombia) |

Contrato completo en `swagger.yaml` (OpenAPI 3.0.3).

## Reglas a tener en cuenta
- **Sin traslape:** para un mismo cliente + origen + destino + configuración no puede haber vigencias solapadas
  (`vigenteHasta = null` es "sin fin"); si ocurre, 409. Crear una tarifa bloquea al cliente para serializar altas
  simultáneas.
- **Cotizar:** prefiere la tarifa de la `configuracion` pedida y, si no hay, la general (sin configuración). 404 si no hay
  ninguna vigente en la fecha.
- `valorFlete`: de 0 en adelante, hasta dos decimales. `unidadCobro`: `VIAJE`, `CAJA` o `KILOGRAMO`.
- **Catálogos:** `origenMunicipio` y `destinoMunicipio` se validan contra el catálogo de municipios y `configuracion`
  contra `configuracion_vehiculo`. **Mientras los catálogos estén vacíos, crear una tarifa da 400.**
- Un `PUT` con cuerpo vacío se acepta y no cambia nada (no exige "al menos un campo"). Los mensajes de 404 dicen
  "Tarifa no encontrado" tal cual vienen en el código entregado.

## Estructura
```
tarifas/
├── template.yaml        SAM: función, rol, logs, integración y 6 rutas en la API EXISTENTE
├── samconfig.toml       parámetros de despliegue
├── swagger.yaml         CONTRATO OpenAPI (mantener al día)
├── package.json  tsconfig.json
├── postman/             colección y environment de pruebas
└── src/
    ├── handler/         index.ts (entrada) y controller.ts (RUTAS: aquí se agregan endpoints)
    ├── core/            tarifas/service.ts (reglas), parametros/service.ts (fecha de hoy en Colombia), shared/
    ├── db/  aws/  api/shared/
```

## Despliegue
Requisitos: Node >= 20, **SAM CLI >= 1.175** (`nodejs22.x`), permisos de CloudFormation, Lambda, IAM, API Gateway,
Logs y S3.
```bash
cd lambdas-fuentes/tarifas
npm install
sam validate --lint
sam build          # compila src/ con esbuild en cada despliegue
sam deploy         # muestra el changeset y pide confirmación
```

## Agregar un endpoint
1. Regla en `src/core/tarifas/service.ts` (validaciones con zod).
2. Ruta en `routes` de `src/handler/controller.ts` (`{ method, path, rol, idempotent?, handle }`).
3. **Agregar la ruta en `template.yaml`** (recurso `AWS::ApiGatewayV2::Route`, explícita por método; no usar `ANY`:
   una ruta `ANY` con JWT atrapa el `OPTIONS` del preflight CORS y responde 401).
4. **Actualizar `swagger.yaml`**.
5. `npm run build`, luego `sam build && sam deploy`.

## Probar con Postman
Importar `postman/poseidon-tarifas.postman_collection.json` y `postman/poseidon.postman_environment.json`. El token
(ID token de Cognito) se obtiene con <https://github.com/fernandoaguilar852/toool-token-poseidon>
(`node token.mjs <email> --refresh`); pegar el *refresh token* en `refreshToken`. Crear, editar y cerrar exigen un
usuario con rol **admin**. Guardar en `clienteId` el id de un cliente activo y en `tarifaId` el de la tarifa creada.
**Los tokens son credenciales: no compartirlos ni subirlos al repositorio.**

## Notas
- **Código recuperado** del source map del bundle entregado. El bundle compilado desde `src/` responde igual que el
  original (27 casos contra la BD real, sin escrituras). No venían los archivos de **tipos** (`model.ts`, `schema.ts`):
  `src/db/schema.ts` es un reemplazo mínimo y no hay chequeo con `tsc`.
- Cada lambda lleva su copia de `api/ core/ db/ aws/`; considerar un paquete compartido más adelante.
