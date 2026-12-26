\timing on
CREATE TABLE pedidos(id bigint generated always as identity, restaurante_id integer not null, created_at timestamptz not null);
INSERT INTO pedidos(restaurante_id,created_at) SELECT r,now()- (p || ' hours')::interval FROM generate_series(1,100000) r CROSS JOIN generate_series(1,20) p;
CREATE INDEX pedidos_restaurant_idx ON pedidos(restaurante_id);
ANALYZE pedidos;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pedidos WHERE restaurante_id=50000 AND created_at>=now()-interval '12 hours' ORDER BY created_at DESC;
CREATE INDEX pedidos_restaurante_created_idx ON pedidos(restaurante_id,created_at DESC);
ANALYZE pedidos;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pedidos WHERE restaurante_id=50000 AND created_at>=now()-interval '12 hours' ORDER BY created_at DESC;

-- Domicilios: estructura reducida, distribución sintética.
CREATE TABLE pedido_domiciliario_ofertas(id bigint generated always as identity, pedido_id bigint, domiciliario_id bigint, estado text, vence_en timestamptz, rechazo_hasta timestamptz);
INSERT INTO pedido_domiciliario_ofertas(pedido_id,domiciliario_id,estado,vence_en,rechazo_hasta)
SELECT g, (g%400000)+1, CASE WHEN g%100=0 THEN 'pendiente' ELSE 'entregada' END, now()+interval '1 hour', CASE WHEN g%1000=0 THEN now()-interval '1 minute' END FROM generate_series(1,2000000) g;
CREATE INDEX ofertas_pendientes_idx ON pedido_domiciliario_ofertas(vence_en) WHERE estado='pendiente';
ANALYZE pedido_domiciliario_ofertas;
\echo DOMICILIOS_ANTES
EXPLAIN (ANALYZE,BUFFERS) SELECT id,pedido_id,rechazo_hasta FROM pedido_domiciliario_ofertas WHERE estado='pendiente' AND (vence_en<=now() OR rechazo_hasta<=now()) LIMIT 50;
CREATE INDEX ofertas_rechazo_pendiente_idx ON pedido_domiciliario_ofertas(rechazo_hasta) WHERE estado='pendiente' AND rechazo_hasta IS NOT NULL;
ANALYZE pedido_domiciliario_ofertas;
\echo DOMICILIOS_DESPUES
EXPLAIN (ANALYZE,BUFFERS) SELECT id,pedido_id,rechazo_hasta FROM pedido_domiciliario_ofertas WHERE estado='pendiente' AND (vence_en<=now() OR rechazo_hasta<=now()) LIMIT 50;
