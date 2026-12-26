\timing on
CREATE TABLE pedidos(id bigint generated always as identity, restaurante_id integer not null, created_at timestamptz not null);
INSERT INTO pedidos(restaurante_id,created_at) SELECT r,now()- (p || ' hours')::interval FROM generate_series(1,100000) r CROSS JOIN generate_series(1,20) p;
CREATE INDEX pedidos_restaurant_idx ON pedidos(restaurante_id);
ANALYZE pedidos;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pedidos WHERE restaurante_id=50000 AND created_at>=now()-interval '12 hours' ORDER BY created_at DESC;
CREATE INDEX pedidos_restaurante_created_idx ON pedidos(restaurante_id,created_at DESC);
ANALYZE pedidos;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pedidos WHERE restaurante_id=50000 AND created_at>=now()-interval '12 hours' ORDER BY created_at DESC;
