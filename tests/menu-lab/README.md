# Laboratorio de cartas Velox

Ejecutar desde la raíz, con dependencias instaladas: `node tests/menu-lab/run.cjs`.

30 casos sintéticos iniciales (no son fotografías ni transcripciones reales), seis tipos de negocio, límites de uno a cinco. El runner verifica conservación al publicar, selectores y combinaciones de WhatsApp. No llama APIs ni escribe en la base de datos.

Añadir cada fallo reproducible como caso permanente. No almacenar datos de clientes, credenciales ni fotografías privadas en este repositorio público.

Fase futura: colección privada de imágenes/PDF autorizados con transcripción humana esperada, evaluación OCR aislada, medición de tokens y autorización previa de presupuesto. No ejecutar lecturas pagadas automáticamente hasta implementar el control de gasto. No se ha configurado un límite monetario efectivo.

Pendientes: pruebas de navegador, pedidos web, múltiples grupos y reglas opcionales, recargos y extracción entre páginas.
