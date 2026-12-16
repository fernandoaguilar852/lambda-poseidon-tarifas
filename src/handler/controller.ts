import { cotizarSchema, crearTarifaSchema, editarTarifaSchema, filtrosTarifaSchema, TarifaService } from '@poseidon/core';
import { body, creado, idParam, ok, paginado, query } from '../api/shared/controller.js';
import type { Route, RouteContext } from '../api/shared/handler.js';

const servicio = ({ repos }: RouteContext) => new TarifaService(repos);

export const routes: Route[] = [
  { method: 'GET', path: '/v1/tarifas', rol: 'consulta', handle: async (c) => paginado(await servicio(c).listar(query(c, filtrosTarifaSchema))) },
  { method: 'POST', path: '/v1/tarifas', rol: 'admin', idempotent: true, handle: async (c) => creado(await servicio(c).crear(body(c, crearTarifaSchema))) },
  { method: 'POST', path: '/v1/tarifas/cotizar', rol: 'despachador', handle: async (c) => ok(await servicio(c).cotizar(body(c, cotizarSchema))) },
  { method: 'GET', path: '/v1/tarifas/{id}', rol: 'consulta', handle: async (c) => ok(await servicio(c).obtener(idParam(c))) },
  { method: 'PUT', path: '/v1/tarifas/{id}', rol: 'admin', handle: async (c) => ok(await servicio(c).editar(idParam(c), body(c, editarTarifaSchema))) },
  { method: 'DELETE', path: '/v1/tarifas/{id}', rol: 'admin', handle: async (c) => ok(await servicio(c).cerrar(idParam(c))) },
];
