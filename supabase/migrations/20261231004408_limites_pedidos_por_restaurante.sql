-- Límites comerciales editables por cada restaurante. No cambia pedidos existentes.
alter table public.restaurantes
  add column max_unidades_producto integer not null default 500,
  add column max_unidades_pedido integer not null default 1000,
  add column max_valor_pedido bigint,
  add constraint restaurantes_limite_producto_check check (max_unidades_producto between 1 and 100000),
  add constraint restaurantes_limite_pedido_check check (max_unidades_pedido between max_unidades_producto and 100000),
  add constraint restaurantes_limite_valor_check check (max_valor_pedido is null or max_valor_pedido between 1 and 9999999999);
comment on column public.restaurantes.max_valor_pedido is 'Monto máximo comercial en pesos colombianos enteros; NULL significa sin límite comercial.';
