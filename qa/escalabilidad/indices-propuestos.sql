-- Propuesta para entorno aislado. No ejecutar automáticamente en producción.
CREATE INDEX IF NOT EXISTS pedidos_restaurante_created_idx ON public.pedidos (restaurante_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ofertas_rechazo_pendiente_idx ON public.pedido_domiciliario_ofertas (rechazo_hasta) WHERE estado = 'pendiente' AND rechazo_hasta IS NOT NULL;
CREATE INDEX IF NOT EXISTS domiciliarios_usuario_activo_idx ON public.restaurante_domiciliarios (usuario_id) WHERE estado = 'activo';
-- Comparar EXPLAIN (ANALYZE, BUFFERS) con datos sintéticos antes y después.
