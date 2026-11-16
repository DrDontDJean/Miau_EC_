# La corrida diaria se corta por presupuesto de tiempo y las tiendas con fallas persistentes se pausan solas

Del 19 de noviembre al 9 de diciembre de 2026 la corrida diaria se canceló todos los días al llegar a los 90 minutos del workflow. Un corte del workflow deja corridas `en_curso`, no actualiza la fecha de ninguna tienda que no haya terminado y no avisa de nada. Además, Artefacta (403) y Fybeca (cambió su formato) fallaban cada día sin que nadie las pausara, y sus ofertas viejas seguían contando para el precio desde.

Decidimos:

- **Presupuesto de tiempo.** El plan de corrida (`packages/ingesta/src/plan.ts`) da a todas las tiendas el mismo fin: el arranque más `PRESUPUESTO_MINUTOS` (80 en el workflow, con 90 de límite). Al pasarlo, cada tienda carga la página que ya leyó y cierra `parcial`. No se sube el límite del workflow.
- **Orden.** Primero las tiendas sin lectura correcta y luego la más vieja. Todas corren a la vez, cada una a su ritmo (una petición por segundo como máximo): una tienda lenta no retrasa a las demás.
- **Reanudación sin estado nuevo.** Las fuentes sitemap ya leen primero lo nuevo, lo modificado y lo visto hace más tiempo (`ultimasVisitas`). Eso es la posición guardada: una tienda cortada sigue la próxima vez por lo que no leyó. Las fuentes de API leen su catálogo entero en menos de 25 minutos, así que no guardan página.
- **Falla persistente.** El worker distingue un bloqueo (401/403) o un cambio de formato (`FallaPersistente`) de un error pasajero. `cerrar_corrida` pausa la tienda cuando sus últimas `corridas_para_pausar` corridas (3) tuvieron una. Deja el motivo en `motivo_estado` y una incidencia `tienda_pausada`. Volver a activarla es decisión humana.
- **Oferta vigente.** Una oferta cuenta para el precio desde si se vio en los últimos `dias_oferta_vigente` días (7) o, solo en tiendas sitemap, si su tienda tuvo una lectura correcta en ese plazo. Las fuentes sitemap no visitan cada oferta a diario y retiran ofertas por el sitemap; una tienda de API que se corta todos los días no salva así lo que no volvió a ver. Las no vigentes se muestran en la ficha como "sin actualizar".
- **Recalcular por lotes.** `caducar_ofertas` repasa todos los productos por lotes al terminar la corrida y solo escribe los que cambian. El disparador de la migración 1100, que recalculaba en una sola sentencia todos los productos de una tienda al cambiar su estado, se retira: con la pausa automática ocurría dentro de `cerrar_corrida`.
- **Corte dentro de la fuente.** Las fuentes sitemap consultan `sinTiempo()` antes de cada petición: con pocas páginas con datos casi no entregan lotes y la corrida no tenía dónde cortar.
- **Umbrales en los datos.** Los dos umbrales viven en `ingesta.parametro` (migración 2900), no en el código.

## Consequences

- Una corrida cortada por tiempo es una lectura correcta: actualiza `ultima_lectura_ok`, la fecha que ve el comprador, pero no `ultima_corrida_ok` ni desactiva ofertas que no leyó. Una caída de volumen no cuenta como lectura correcta.
- Pausar o reactivar una tienda a mano se refleja en el precio desde con la corrida siguiente; la ficha y la búsqueda ocultan sus ofertas desde el momento del cambio.
- Orden de despliegue: la migración 2900 se aplica antes de fusionar el worker y la web que la usan (el workflow de migraciones puede esperar aprobación).
- Una tienda pausada sola sigue fuera de la corrida hasta que alguien la reactive (hoy con SQL; después, desde el panel).
- Separar las tiendas en varios jobs con `strategy.matrix` queda pendiente: primero hay que ver en el registro de la corrida cuánto tarda cada tienda con el plan. Desde ahora el resumen imprime la duración de cada una. El 11 de diciembre las fuentes sitemap tardaron hasta 78 minutos, casi el doble de lo que tardarían solas (2.500 páginas en unos 42 minutos). La sospecha es que esperan su turno en el pool de 6 conexiones a la base que comparten las 25 tiendas.
