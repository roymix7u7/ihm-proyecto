-- Borra TODAS las tablas de Ceniza y sus datos. Después se vuelve a ejecutar esquema.sql.
-- Uso: npm run bd:reiniciar
DROP TABLE IF EXISTS comprobantes, pagos, reservas, usuarios, horarios_atencion, parametros, metodos_pago, ambientes CASCADE;
DROP SEQUENCE IF EXISTS secuencia_codigos;
