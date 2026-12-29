export const ROLES = { dueno: 'Dueño', equipo: 'Equipo', ver: 'Solo ver' };
export const PERMISOS = [
  ['ver', 'Ver clientes, plan y resultados', ['dueno', 'equipo', 'ver']],
  ['ordenar', 'Dar órdenes a los agentes', ['dueno', 'equipo']],
  ['aprobar', 'Aprobar y rechazar mensajes y contenido', ['dueno', 'equipo']],
  ['administrar', 'Invitar usuarios y desconectar equipos', ['dueno']],
];
export const puede = (rol, permiso) => !!PERMISOS.find(([p]) => p === permiso)?.[2].includes(rol);
