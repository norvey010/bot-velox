'use strict';

// Límites comerciales por restaurante; nunca se confía en valores enviados por el cliente.
const MAX_UNIDADES_CONFIGURABLES = 100000;
// pedidos.total es numeric(12,2); los pedidos se registran en pesos enteros.
const MAX_VALOR_ALMACENABLE = 9999999999;
const MAX_LINEAS_PEDIDO = 30;
const PRED = Object.freeze({ max_unidades_producto: 500, max_unidades_pedido: 1000, max_valor_pedido: null });
const CAMPOS_LIMITES_PEDIDO = 'max_unidades_producto, max_unidades_pedido, max_valor_pedido';

function leerLimitesPedido(restaurante = {}) {
    const porProducto = Number(restaurante.max_unidades_producto ?? PRED.max_unidades_producto);
    const porPedido = Number(restaurante.max_unidades_pedido ?? PRED.max_unidades_pedido);
    const valor = restaurante.max_valor_pedido == null ? null : Number(restaurante.max_valor_pedido);
    if (!Number.isSafeInteger(porProducto) || porProducto < 1 || porProducto > MAX_UNIDADES_CONFIGURABLES
        || !Number.isSafeInteger(porPedido) || porPedido < porProducto || porPedido > MAX_UNIDADES_CONFIGURABLES
        || (valor !== null && (!Number.isSafeInteger(valor) || valor < 1 || valor > MAX_VALOR_ALMACENABLE))) {
        throw new Error('Configuración de límites del restaurante no válida.');
    }
    return { porProducto, porPedido, valor };
}

function validarLimitesPedido(items, total, restaurante) {
    const limites = leerLimitesPedido(restaurante);
    if (!Array.isArray(items) || !items.length || items.length > MAX_LINEAS_PEDIDO) {
        return 'El pedido admite hasta ' + MAX_LINEAS_PEDIDO + ' líneas de productos. Agrupa las unidades iguales.';
    }
    let unidades = 0;
    const cantidades = new Map();
    for (const item of items) {
        const id = String(item.productoId ?? '');
        const cantidad = item.cantidad;
        if (!id || !Number.isSafeInteger(cantidad) || cantidad < 1) return 'La cantidad de cada producto debe ser un número entero positivo.';
        const acumulada = (cantidades.get(id) || 0) + cantidad;
        if (!Number.isSafeInteger(acumulada) || acumulada > limites.porProducto) {
            return 'Este restaurante permite máximo ' + limites.porProducto.toLocaleString('es-CO') + ' unidades por producto.';
        }
        cantidades.set(id, acumulada);
        unidades += cantidad;
        if (unidades > limites.porPedido) {
            return 'Este restaurante permite máximo ' + limites.porPedido.toLocaleString('es-CO') + ' unidades por pedido.';
        }
    }
    if (!Number.isSafeInteger(total) || total < 0 || total > MAX_VALOR_ALMACENABLE) {
        return 'El valor del pedido supera la capacidad de registro. Consulta al restaurante.';
    }
    if (limites.valor !== null && total > limites.valor) {
        return 'El valor máximo por pedido de este restaurante es $' + limites.valor.toLocaleString('es-CO') + '.';
    }
    return null;
}

module.exports = { CAMPOS_LIMITES_PEDIDO, MAX_LINEAS_PEDIDO, leerLimitesPedido, validarLimitesPedido };
