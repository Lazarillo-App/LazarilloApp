// src/paginas/Manual.jsx — /manual y /manual/:capitulo: el Manual de Lazarillo como un libro
// (Diego 16/11/2026: «el manual más que llevarte al paso a paso debería ser tipo un libro con imágenes
// y textos, con una barra de navegación lateral»). Índice a la izquierda (módulo › capítulo › secciones)
// con buscador, el capítulo en el centro y «En esta página» a la derecha. El paso a paso de Anthony
// queda como complemento («Mostrámelo en la app»). Los capítulos viven en la base (GET /api/manual);
// las guías que todavía no tienen capítulo escrito aparecen igual, con su paso a paso.
// /guia/:id(/:sector) es el link que abre una guía de Anthony directo en su pantalla.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, Navigate, Link } from 'react-router-dom';
import { useAccess } from '@/context/AccessContext';
import { api, BASE } from '@/servicios/apiBase';
import { GUIAS, GRUPOS_GUIAS, NOMBRE_SECTOR, pedirGuia } from '@/componentes/asistente/guias';
import { T, FT, FB, cargarFuentes } from '@/componentes/ui/temaDiego';
import imgBrotherQL800 from '@/assets/brother-ql800-preferencias.png';
import { iaHabilitadaEnEntorno } from '@/utils/iaDisponible';

// /guia/:id(/:sector): el link que se comparte. Abre la pantalla de la guía y la arranca.
export function AbrirGuia() {
  const { id, sector } = useParams();
  const navigate = useNavigate();
  const g = GUIAS.find((x) => x.id === id);
  useEffect(() => {
    if (g) pedirGuia(g, (ruta) => navigate(ruta, { replace: true }), g.sectores?.includes(sector) ? sector : null);
  }, [g, sector, navigate]);
  if (!g) return <Navigate to="/manual" replace />;
  return <div style={{ padding: 32, fontFamily: FB, color: T.text2 }}>Abriendo la guía…</div>;
}

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* sin permiso */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = texto; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

// Sin acentos: el rango de diacríticos se arma con fromCharCode (el conector de GitHub convierte los escapes).
const DIACRITICOS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(DIACRITICOS, '');
// Las imágenes propias del manual vienen como /api/manual/imagen/:id (del back de cada entorno).
const urlImagen = (u) => (String(u || '').startsWith('/api/') ? String(BASE).replace(/\/api\/?$/, '') + u : u);
const slugGuia = (id) => id.replace(/_/g, '-');

// Capítulos incorporados en el código para que siempre estén disponibles en el Manual y su buscador
// (si además existen en la tabla manual_capitulos del servidor, prevalece la versión de la base).
// Secciones extra que se anexan a un capítulo existente del servidor (si todavía no las tiene).
const SECCION_WAITRY = {
  id: 'waitry',
  titulo: 'Waitry (POS y pedidos, solo lectura)',
  texto: `Conectá tu local de **Waitry** con Lazarillo para traer tus ventas y tu carta sin cargar nada a mano. La integración trabaja estrictamente en modo **solo lectura** (nunca modifica órdenes, mesas ni carta en Waitry).

- **Qué trae:** ventas diarias agrupadas por canal/sector (Salón, Take Away, Delivery…) para el Panel de Resultados, artículos del menú con sus ventas diarias por producto, y resumen de órdenes y comensales.
- **Cómo se conecta:** entrá a **Configuración › Conexiones**, elegí **Waitry** en el selector de POS, ingresá tu **usuario con perfil «interface»** y contraseña de Waitry, tocá **Buscar locales** para elegir tu local y la sucursal de Lazarillo, y confirmá **Conectar**.
- **Cada cuánto se actualiza:** se sincroniza automáticamente **todos los días a las 05:30 hs (hora Argentina)** repasando los últimos días para tomar órdenes cerradas tarde. También podés tocar **Sincronizar ahora** en Conexiones cuando quieras.
- **Qué hacer si da error:** si te avisa que las credenciales fueron rechazadas, revisá en Waitry que el usuario siga activo con perfil «interface» y volvé a guardar la conexión. Si Waitry tuvo una demora o corte temporal, el conector reintenta automáticamente en tramos más cortos y podés disparar **Sincronizar ahora** unos minutos después.`,
};

const CAPITULOS_PROPIOS = [
  {
    id: 'produccion',
    grupo: 'Operación',
    titulo: 'Producción',
    resumen: 'Programación semanal de elaborados y mise en place por sucursal, ejecución con cronómetro, cambios de ingredientes, avisos en pantalla, mermas, etiquetas y sugerencias según ventas.',
    guia_id: 'produccion',
    orden: 20,
    secciones: [
      {
        id: 'quien-ve-que',
        titulo: 'Para qué sirve y quién ve qué',
        texto: `El módulo de **Producción** organiza el trabajo diario de la cocina por sucursal: qué elaborados y mise en place hay que preparar cada día, en qué turno y plaza, quién los hace y cuánto rinden.

Cada rol ve lo que necesita para su trabajo:

- **Cocinero (staff):** entra directo a **Mis tareas** con las producciones asignadas para hoy (o sin responsable en su plaza o sector), puede consultar su **Semana** y registrar **Mermas y desperdicios**. Nunca ve costos ni precios.
- **Jefe de cocina:** además de ejecutar tareas, programa la **Semana** (por turno, por persona o por plaza), consulta **Según ventas**, sigue los tiempos en **Panel** y configura **Mise en place**, **Estimados** y **Equipo**.
- **Dueño y administrador:** tienen acceso completo a todas las pestañas, incluyendo **Cambios** y **Consumos**, y aprueban o rechazan las propuestas de cambio permanente de receta en **Configuración › Aprobaciones**.`,
      },
      {
        id: 'programar-semana',
        titulo: 'Cómo se programa la semana y Según ventas',
        texto: `En las vistas **Semana**, **Por persona** o **Por plaza** podés armar la producción día por día:

- **+ Programar:** elegís un **Elaborado**, un **🎉 Artículo / Evento** (cualquier artículo de carta con receta, ideal para eventos o producciones grandes sin crear elaborados extra), **Mise en place** de una plaza o una tarea libre; indicás la cantidad de **tandas / porciones**, el día, el turno, la plaza y el responsable. El rinde esperado y los minutos estimados se calculan solos a partir de la receta.
- **Reorganizar:** podés arrastrar cualquier tarea pendiente a otro día, turno, persona o plaza.
- **⟳ Repetir semana anterior:** copia todas las tareas habituales no canceladas de la semana pasada como pendientes en la semana actual (omite automáticamente las marcadas como **Evento / puntual**), para que solo ajustes lo que cambie.
- **Según ventas:** cruza las ventas reales del POS con las recetas y lo ya producido en la semana para mostrarte qué elaborados faltan y programar las tandas sugeridas con un clic.`,
        tip: 'En **Estimados** podés definir para cada elaborado cuántos minutos lleva una tanda, su plaza, su responsable habitual y los **días de vida útil**; esos valores se usan solos al programar y al imprimir etiquetas.',
      },
      {
        id: 'articulos-y-eventos',
        titulo: 'Producción de artículos y tareas para eventos',
        texto: `Cuando tenés un evento o una producción puntual grande de un plato que normalmente se arma directo al momento (por ejemplo *Pan Bao × 80*), no hace falta crear un elaborado nuevo ni modificar la receta del artículo:

- Tocá **+ Programar** y elegí la pestaña **🎉 Artículo / Evento**.
- Buscá el artículo con receta, indicá cuántas **tandas / porciones** necesitan producir y sumá opcionalmente el **nombre del evento** (por ejemplo *Evento sábado · 80 pax*).
- Lazarillo escala automáticamente todos los ingredientes de la receta del artículo para que el cocinero los tilde con cronómetro, cargue el rinde real, imprima etiquetas y la tarea llegue igual a **Estación Cocina (En vivo)** con su insignia **🎉 Evento**.
- **Sin ensuciar la rutina ni la carta:** queda marcada como producción puntual (no se repite sola al usar **⟳ Repetir semana anterior**) y cualquier cambio de ingrediente durante el evento se registra como **Solo esta producción**, sin alterar la receta de carta. También podés tildar **Evento / puntual** en cualquier elaborado o tarea libre hecha específicamente para un evento.`,
      },
      {
        id: 'ejecucion-y-cambios',
        titulo: 'Cronómetro y cambios de ingrediente',
        texto: `Cuando el cocinero toca una tarea en **Mis tareas** (o desde la grilla semanal), se abre la ficha con los ingredientes de la receta **escalados a las tandas** programadas y los pasos de preparación.

- **Cronómetro:** con **▶ Iniciar**, **⏸ Pausar** y **✓ Terminar** se mide el tiempo real de elaboración. Al terminar, el cocinero indica cuánto rindió realmente y puede dejar notas u observaciones.
- **Cambio de ingrediente:** si faltó un insumo, se reemplazó por otro, se agregó uno o se usó otra cantidad, se registra ahí mismo eligiendo el alcance:
- **Solo esta producción:** el cambio se aplica únicamente a esa tanda para que los consumos reales queden bien registrados y aparece en la pestaña **Cambios** para control del dueño o administrador, sin modificar la receta maestra.
- **Cambio de receta:** si la receta cambió de forma permanente, genera automáticamente una propuesta en **Configuración › Aprobaciones** (escalada a 1 tanda, con el antes, el después y el impacto en costo) para que el dueño o administrador la apruebe o la rechace.`,
      },
      {
        id: 'avisos-en-pantalla',
        titulo: 'Avisos de cocina en pantalla',
        texto: `Los eventos operativos de la cocina generan avisos que suben por la cadena de responsabilidad y quedan visibles en pantalla hasta que se descartan:

- Lo que registra un **cocinero** (cambios de ingrediente, observaciones al terminar, mermas o desperdicios y fallas de equipos) le avisa al **jefe de cocina** y al **dueño / administrador**.
- Lo que programa o registra el **jefe de cocina** le avisa al **dueño / administrador** (y al cocinero cuando se le asignan tareas de la semana).
- Al tocar un aviso en pantalla (o desde la campana de notificaciones), Lazarillo te lleva directo a la tarea o registro correspondiente.`,
      },
      {
        id: 'mermas-y-etiquetas',
        titulo: 'Mermas, desperdicios y etiquetas',
        texto: `El control de lo producido se completa con las etiquetas de trazabilidad y el registro de pérdidas:

- **🏷 Etiquetas:** dentro de cualquier tarea en curso o terminada, el botón de etiquetas arma e imprime desde el navegador etiquetas de **60 × 40 mm** con el nombre del elaborado, contenido opcional por envase, fecha de **Elaboración**, fecha de **Vencimiento** (calculada sola sumando los días de vida útil del elaborado), número de **lote** automático (**L** + fecha + número de tarea), responsable y conservación en heladera o freezer.
- **Mermas de limpieza:** en **Mermas y desperdicios** podés pesar un insumo antes y después de limpiarlo. El sistema calcula el porcentaje de merma real y lo compara con la merma configurada del insumo.
- **Desperdicios:** permite anotar mercadería o elaborados que hubo que descartar indicando el motivo; todo queda reflejado en la pestaña **Consumos**.`,
      },
      {
        id: 'novedades-de-cocina',
        titulo: 'Novedades de cocina',
        texto: `En la pestaña **Novedades** cualquier integrante de la cocina puede dejar avisos operativos para el resto del equipo con una foto opcional (que en el celular se puede sacar directo con la cámara):

- **Tipos de novedad:** **Algo dañado**, **Algo sucio**, **Se hizo limpieza**, **Cómo quedó algo** u **Otro**.
- **Aviso al equipo:** al publicar una novedad les llega una notificación en pantalla y en la campana a todo el equipo de cocina de la sucursal (cocineros y jefes) y al dueño y administrador; al tocarla abre directo la pestaña **Novedades**.
- **Filtros y control:** la lista se ordena de la más nueva a la más vieja y se puede filtrar por **tipo** y por **persona**. Solo el **dueño** y el **administrador** pueden marcar una novedad como **✓ Vista** o **Eliminarla**.`,
      },
    ],
  },
  {
    id: 'estacion-cocina',
    grupo: 'Operación',
    titulo: 'Estación Cocina (En vivo)',
    resumen: 'Cuenta fija en la compu de cocina con tablero en tiempo real de todas las plazas, marcha de tareas terminadas y cola de impresión de etiquetas enviada desde los celulares de los cocineros.',
    guia_id: 'estacion_cocina',
    orden: 22,
    secciones: [
      {
        id: 'como-crear-cuenta-cocina',
        titulo: 'Crear el usuario fijo de la compu de cocina',
        texto: `Para tener una pantalla central en la cocina sin exponer precios, costos ni permitir cambios accidentales en la planificación:

- Invitá un usuario para la compu de la sucursal (por ejemplo \`cocina@tunegocio.com\`) desde **Perfil › Equipo**.
- Asignale rol **Staff** y el puesto **Estación Cocina** (también podés habilitar el permiso **Es estación de cocina** en cualquier puesto de Staff desde **Equipo › Roles**).
- Al iniciar sesión en la compu de cocina, entra directo a **Producción › 🟢 En vivo** viendo **todas las plazas y todo el equipo** de esa sucursal, sin precios ni costos.
- **Seguridad:** la Estación Cocina **no puede crear, modificar, mover ni eliminar tareas**; para cambiar la planificación se necesita iniciar sesión como **Jefe de cocina**, **Administración** o **Dueño**.`,
      },
      {
        id: 'tablero-en-vivo',
        titulo: 'Tablero En vivo y marcha de terminadas',
        texto: `Los cocineros siguen trabajando desde su propio celular con su usuario habitual: arrancan el cronómetro, cargan observaciones o cambios de ingredientes y tocan **✓ Terminé** indicando cuánto rindió.

- La compu de cocina se **actualiza sola cada 15 segundos** (sin apretar F5) mostrando 3 columnas filtrables por **Día**, **Turno** y **Plaza**: **Pendientes**, **En curso ahora** (con el reloj vivo) y **Terminadas · para marchar**.
- Cada producción terminada llega arriba con **quién la hizo**, **rinde real vs esperado**, tiempo real, observaciones y cambios de ingrediente.
- Tocando **✓ Marchar** se valida y pasa al bloque colapsable **Ya marchadas** (con opción **Deshacer** si se tocó por error). El **Jefe de cocina**, **Admin** y **Dueño** también tienen esta pestaña **🟢 En vivo**.`,
      },
      {
        id: 'cola-impresion-etiquetas',
        titulo: 'Cola de impresión de etiquetas (celular → compu)',
        texto: `Como la impresora térmica (por ejemplo Brother QL-800) suele estar conectada a la compu de cocina, los cocineros pueden pedir etiquetas desde el celular sin interrumpir a nadie:

- Desde cualquier ventana de **🏷 Etiquetas** (en una tarea, etiquetas sueltas o mantenimiento), el cocinero toca **📤 Enviar a cola de Cocina**.
- En la compu de cocina aparece un contador discreto **🖨 Cola de impresión (N)** sin popups que corten el trabajo.
- Al abrir la cola, se ve cada pedido en orden (producto, cantidad, quién lo pidió y hora) con **🖨 Imprimir ahora** (abre la impresión lista para la Brother y la marca como impresa) o **✕** para descartar.`,
      },
    ],
  },
  {
    id: 'impresora-etiquetas',
    grupo: 'Operación',
    titulo: 'Impresora de etiquetas',
    resumen: 'Cómo configurar una sola vez el formato en Lazarillo, las preferencias de Windows para impresoras térmicas (como Brother QL-800 con rollo continuo 62 mm) y Chrome para que cada etiqueta salga compacta y sin desperdiciar papel.',
    orden: 25,
    secciones: [
      {
        id: 'elegir-formato-lazarillo',
        titulo: 'Elegir el formato en Lazarillo',
        texto: `Lazarillo imprime etiquetas de **Producción** (elaborados con vencimiento y lote), **etiquetas sueltas** (fechas o texto libre) y **Mantenimiento** directo desde el navegador, sin instalar programas extra.

- Abrí cualquier botón **🏷 Etiquetas** y tocá **⚙ Formato** (arriba a la derecha de la vista previa).
- Elegí tu impresora o rollo: **Brother 62 mm continuo (DK-22205)**, **Brother troquelada** (\`29 × 62 mm\` o \`29 × 90 mm\`), **Térmica** (\`50 × 25 mm\` o \`60 × 40 mm\`), **A medida** o **Hoja A4 · impresora común** (si no tienen impresora térmica).
- Si usás rollo continuo **Brother 62 mm**, dejá **Ancho: 62 mm** y **Largo: 35 mm** (o **40 mm** si preferís un poco más de aire) y apretá **Guardar formato**.
- El formato queda guardado para toda la sucursal; lo puede cambiar el **dueño**, el **administrador** o el **jefe de cocina**.`,
        tip: 'Cuando imprimís desde una producción medida en unidades, porciones o bolsas, **Cuántas** se precarga sola con lo que rindió la tanda (siempre podés cambiar el número antes de imprimir).',
      },
      {
        id: 'configurar-brother-windows',
        titulo: 'Configurar Brother QL-800 (rollo 62 mm) en Windows',
        texto: `En impresoras con rollo continuo (como la **Brother QL-800** con cinta **DK-22205**), Windows trae de fábrica un largo de casi 9 cm por etiqueta. Configurándolo **una sola vez** en la compu que tiene conectada la impresora, cada etiqueta sale compacta y sin espacio en blanco de más:

- En Windows, entrá a **Configuración › Impresoras y escáneres › Brother QL-800 › Preferencias de impresión** (pestaña **Básico**).
- **Tamaño de papel:** elegí **62mm** (y **Tipo de papel:** **Monocromo**).
- **Longitud:** cambiala a **35,0 mm** (o **40,0 mm**, que coincida con el **Largo** que guardaste en Lazarillo).
- **Alimentar:** dejalo en **3,0 mm**.
- **Orientación:** **Vertical** (así los 62 mm son el ancho del texto y el rollo solo avanza 35–40 mm).
- **Opciones:** dejá tildados **Cortar cada 1 Etiquetas**, **Cortar al final** y **Cortar cinta tras datos** (recorta el rollo justo donde termina el texto para no desperdiciar cinta).
- Tocá **Aplicar** y **Aceptar**.`,
        imagen: imgBrotherQL800,
        imagenEscala1: true,
        pie: 'Configuración recomendada en Preferencias de impresión de Brother QL-800 (pestaña Básico): 62mm, Longitud 35,0 mm, Vertical y Cortar cinta tras datos activado.',
      },
      {
        id: 'ajustes-chrome-problemas',
        titulo: 'Al imprimir desde Chrome y solución rápida',
        texto: `La primera vez que imprimís desde el navegador (Chrome o Edge), desplegá **Más opciones de configuración** en la ventana de impresión y dejá estos tres valores (Chrome los recuerda después):

- **Tamaño del papel:** **62mm** (o la medida exacta de tu rollo).
- **Márgenes:** **Ninguno**.
- **Escala:** **100%** (o **Predeterminado**).

Si algo no sale bien al probar:

- **Sale una tira larga con mucho blanco afuera:** revisá que en **⚙ Formato** de Lazarillo esté elegido **Brother 62 mm continuo** (no *Térmica 60 × 40*) y que en las preferencias de Windows **Longitud** esté en **35–40 mm** con **Cortar cinta tras datos** tildado.
- **Salen varias etiquetas chiquitas en la misma tira:** en **⚙ Formato** de Lazarillo todavía estaba guardado **Hoja A4**; elegí tu impresora térmica y tocá **Guardar formato**.
- **Se muerde el borde izquierdo o superior:** verificá que en Chrome esté **Márgenes: Ninguno** y **Escala: 100%**.`,
      },
    ],
  },
  {
    id: 'mantenimiento',
    grupo: 'Operación',
    titulo: 'Mantenimiento',
    resumen: 'Inventario de equipos por sucursal, planes de mantenimiento preventivo que generan órdenes solas, reporte de fallas urgentes y registros rápidos de temperatura, limpieza y aceite.',
    guia_id: 'mantenimiento',
    orden: 21,
    secciones: [
      {
        id: 'para-que-sirve',
        titulo: 'Para qué sirve y quién ve qué',
        texto: `El módulo de **Mantenimiento** reúne en un solo lugar las máquinas e instalaciones de cada sucursal (heladeras, freidoras, hornos, máquinas y otros equipos), sus mantenimientos preventivos, los arreglos por fallas y los controles diarios de cocina.

- **Cualquiera del equipo (staff):** ve **Mis órdenes** (los mantenimientos asignados a él o sin responsable), puede tocar **⚠ Reportar falla** cuando algo se rompe y cargar **Registros** diarios de aceite, limpieza o temperatura. No ve precios de compra ni costos de reparación.
- **Jefe de cocina:** además de lo anterior, ve la **Agenda** completa de la sucursal, da de alta y edita **Equipos**, configura los planes preventivos que se repiten y crea órdenes con **+ Orden**.
- **Dueño y administrador:** tienen acceso completo y son los únicos que ven y cargan los importes de plata (**Precio de compra** en la ficha del equipo y **Costo** al cerrar una orden).`,
      },
      {
        id: 'equipos-y-planes',
        titulo: 'Equipos y planes preventivos',
        texto: `En la pestaña **Equipos** (o con el botón **+ Equipo**) armás el padrón de máquinas de la sucursal:

- **Ficha del equipo:** nombre, rubro (heladera, freidora, horno, máquina u otro), marca, modelo, ubicación, área, responsable, proveedor o service, código interno, fechas de compra e instalación, estado (**Activo**, **En reparación** o **De baja**) y notas.
- **Mantenimientos que se repiten (planes):** dentro de cada equipo podés cargar tareas preventivas (por ejemplo *Limpieza de radiador* o *Service de quemadores*) indicando cada cuántos **días, semanas o meses** se hacen, en qué días de la semana se permiten y si exigen nota obligatoria al marcarlas como hechas.
- **Generación automática:** las órdenes preventivas aparecen solas en la **Agenda** cuando falta una semana o menos para su próxima fecha. Al marcar la orden como hecha (o al saltearla), el plan calcula automáticamente el próximo vencimiento.`,
      },
      {
        id: 'fallas-y-agenda',
        titulo: 'Fallas y órdenes en la Agenda',
        texto: `La pestaña **Agenda** agrupa todo por prioridad: **🔴 Fallas abiertas**, **Vencidas**, **Hoy**, **Próximos días** y **Hechas (últimos 14 días)**.

- **⚠ Reportar falla:** cualquier persona del equipo elige el equipo, escribe qué le pasa y puede marcar **No funciona** (cambia el equipo a estado *En reparación*) y **Es urgente**.
- **Aviso inmediato:** al reportar una falla se crea la orden correctiva y les llega un aviso en pantalla y en Notificaciones al jefe de cocina, al dueño y al administrador.
- **Resolver o reprogramar:** al abrir una orden pendiente podés anotar qué se hizo y tocar **✓ Hecho** (sumando costo y técnico/proveedor si sos dueño o admin), o cambiar la fecha en **Pasarlo a** y tocar **Reprogramar**. Cuando se resuelve la última falla de un equipo que estaba *En reparación*, vuelve solo a **Activo** y le avisa a quien la había reportado.`,
      },
      {
        id: 'registros-diarios',
        titulo: 'Registros rápidos (aceite, limpieza y temperatura)',
        texto: `Para las tareas rutinarias del día a día que no requieren abrir una orden de mantenimiento:

- **Desde la tarjeta del equipo:** en la pestaña **Equipos**, cada heladera o freidora activa tiene botones rápidos de un toque para registrar **Temperatura (°C)**, **Limpieza** y **Filtrado, cambio o carga de aceite (litros)**.
- **Pestaña Registros:** permite cargar esos mismos controles para cualquier equipo activo agregando una nota opcional, y muestra el listado de todos los registros de los últimos 30 días con la persona, la fecha y la hora.`,
        tip: 'Si te equivocaste al cargar un registro rápido, podés borrarlo con **✕** durante el mismo día (el jefe de cocina, el dueño y el administrador pueden borrarlo en cualquier momento).',
      },
    ],
  },
  {
    id: 'movimientos-bancarios',
    grupo: 'Administración',
    titulo: 'Movimientos bancarios',
    resumen: 'Cobros, salidas, devoluciones, comisiones e impuestos de Mercado Pago por sucursal, con filtros tipo Excel, Gasto personal, exportación a Excel y envío de descuentos al Panel de Resultados.',
    guia_id: 'movimientos_bancarios',
    orden: 31,
    secciones: [
      {
        id: 'cuentas-y-pestanas',
        titulo: 'Para qué sirve y sus dos pestañas',
        texto: `**Movimientos bancarios** reúne automáticamente todo lo que entra y sale de las cuentas bancarias conectadas de cada sucursal (hoy **Mercado Pago**, con una o varias cuentas por sucursal; próximamente Galicia, BBVA y Comafi).

Arriba tiene dos pestañas:

- **Movimientos:** el detalle completo de entradas (cobros), salidas (pagos, transferencias, retiros, comisiones e impuestos) y devoluciones o contracargos.
- **Lo que descuenta MP:** muestra las comisiones, costos de cuotas e impuestos que descontó Mercado Pago y permite configurarlos para que pasen solos al **Panel de Resultados** sin cargarlos a mano.`,
        tip: 'Los movimientos se actualizan solos todos los días (y al vincular una cuenta nueva Lazarillo trae el historial hacia atrás automáticamente). También podés forzar una lectura del período elegido con **↻ Actualizar**.',
      },
      {
        id: 'periodo-y-kpis',
        titulo: 'Período, tarjetas de totales (KPI) y desglose',
        texto: `Elegí el rango arriba (**Todo lo traído**, **Este mes**, **Mes anterior** o **Elegir fechas**) y vas a ver siete tarjetas con el resumen del período:

- **Entró**, **Comisiones MP**, **Impuestos y retenc.**, **Salió**, **Gastos personales**, **Devoluciones** y **Neto del período**.
- **Tocando cualquier KPI filtrás la lista al instante:** por ejemplo, tocar **Comisiones MP** filtra los cobros con comisión y abre el desglose por medio de pago; tocar **Salió** o **Gastos personales** muestra solo esos movimientos. Tocarlo de nuevo vuelve a **Todos**.
- Debajo de los KPI podés desplegar **Ver detalle** para comparar entradas por medio de cobro y salidas por tipo.`,
      },
      {
        id: 'tabla-columnas-y-excel',
        titulo: 'Tabla, columnas, búsqueda y Exportar a Excel',
        texto: `La lista funciona como una planilla para controlar cobros y salidas rápido:

- **Encabezados tipo Excel:** tocando el título de cualquier columna podés ordenar de menor a mayor / mayor a menor o filtrar valores específicos (por tipo, medio, cuenta, texto o rango de importes).
- **Columnas ▾:** elegí qué columnas querés ver además de las fijas (como Email, Descripción, Referencia externa, Cuotas, Tarjeta, Caja/QR o Cuenta cuando tenés varias cuentas conectadas).
- **Buscador:** encuentra al vuelo por pagador, destinatario, CBU/CVU, importe, Nº de operación de Mercado Pago o **cupón del POS** (los 10 dígitos del informe de ventas).
- **Exportar a Excel:** descarga un archivo **.xlsx** con todos los movimientos del período y los filtros activos (no solo los primeros de la pantalla), con todos los importes como números listos para sumar.`,
      },
      {
        id: 'salidas-y-gasto-personal',
        titulo: 'Salidas, destinatario y Gasto personal',
        texto: `Al filtrar por **Salidas**, la columna pasa a mostrar el **Destinatario** (o el detalle legible del retiro, transferencia o pago) y el **CBU/CVU de destino** cuando el reporte de Mercado Pago lo informa.

- **Gasto personal:** en cada salida tenés el botón **Gasto personal** para marcar pagos o retiros que no pertenecen a la operación del negocio. Quedan sumados aparte en el KPI **Gastos personales** y marcados en la exportación a Excel.
- **Vista celular:** en teléfonos la tabla se transforma en tarjetas compactas por movimiento para consultar y marcar gastos personales sin tener que desplazarte hacia los costados.`,
      },
    ],
  },
  {
    id: 'conexiones',
    grupo: 'Equipo y ajustes',
    titulo: 'Configuración › Conexiones',
    resumen: 'Cómo conectar tu POS (MaxiRest, Fudo, Wona, Cucina, Waitry), billeteras y servicios externos con Lazarillo.',
    orden: 50,
    secciones: [SECCION_WAITRY],
  },
  ...(iaHabilitadaEnEntorno() ? [{
    id: 'inteligencia-artificial',
    grupo: 'Equipo y ajustes',
    titulo: 'Inteligencia Artificial (Google Gemini)',
    resumen: 'Conectá tu propia clave de Google Gemini para mejorar fotos de recetas, leer fotos/PDF de facturas y buscar precios en internet en Compras con topes diarios por negocio y sucursal, sin abono fijo mensual.',
    guia_id: 'ia_cliente',
    orden: 55,
    secciones: [
      {
        id: 'como-cargar-clave-gemini',
        titulo: 'Cómo cargar tu clave de Google Gemini',
        texto: `Cada negocio paga su consumo de IA directamente en su cuenta de Google (ajeno al abono de Lazarillo), en modalidad **pago por uso** y sin suscripción fija mensual (si un mes no la usás, pagás USD 0; no hace falta contratar Gemini Advanced).

- Entrá a **Google AI Studio** (aistudio.google.com/apikey) con tu cuenta de Gmail, creá una **API Key** y asociá tu tarjeta en la facturación de Google (recomendamos además poner una alerta de presupuesto mensual en Google Cloud).
- En Lazarillo, abrí **Configuración › Conexiones** y bajá hasta la tarjeta **Inteligencia Artificial (Google Gemini)**.
- Elegí si la clave aplica a **toda la organización** (la comparten todos tus negocios) o **solo a este negocio** (si un local factura aparte), pegá la API Key y tocá **Probar conexión** y **Guardar configuración de IA**.`,
      },
      {
        id: 'mejorar-fotos-recetas-ia',
        titulo: 'Mejorar fotos de artículos en Recetas',
        texto: `Desde cualquier **Modal de Receta** (al tocar la foto del artículo › **✨ Mejorar con IA**):

- Elegí entre **3 estilos gastronómicos** (*Carta / Menú profesional*, *Fondo limpio para delivery* o *Editorial / Nocturno*) y sumá una indicación opcional si querés ajustar encuadre o fondo.
- Lazarillo conserva fielmente tu plato real sin inventar ingredientes ni texto, te muestra el comparador **Antes / Después** y te deja **Reemplazar foto** o **Agregar como foto adicional** en Cloudinary.`,
        tip: 'Si todavía no cargaste tu clave de Google Gemini, tenés hasta **2 vistas previas gratis** para ver el Antes / Después real antes de conectar tu cuenta.',
      },
      {
        id: 'leer-facturas-ia',
        titulo: 'Leer foto o PDF de factura para precargar gastos',
        texto: `En el **Panel de Gestión**, al abrir **+ Cargar factura** tenés arriba el botón **✨ Leer foto / PDF (IA)** (disponible para **Dueño** y **Administración**):

- Subí un **PDF** o una **foto** de la factura o ticket (también podés sacarla directo con la cámara desde el celular) y tocá **Leer datos de la factura**.
- Google Gemini extrae **proveedor y CUIT**, **tipo** (FcA, FcB, FcC, Ticket o NC-A), **punto de venta y número**, **fecha**, **renglones** (con cantidad, unitario, neto e IVA), **percepciones** e **impuestos internos**.
- El servidor recalcula las sumas de forma determinística, te avisa si el total leído difiere del desglose y sugiere coincidencias con tus **proveedores** e **insumos** existentes.
- Al tocar **Precargar en la factura**, el formulario queda completo para que solo revises cada renglón y aprietes **Guardar** como siempre.`,
      },
      {
        id: 'buscar-precios-web-ia',
        titulo: 'Buscar precios en la web en Compras',
        texto: `Dentro de **Compras**, al abrir la ficha de cualquier insumo encontrás **🔎 Buscar precios en internet (IA)** (para **Dueño** y **Administración**):

- Podés buscar directo con la localidad y envase habitual de tu negocio, o desplegar **Ajustar zona, presentación o marca** para afinar la búsqueda antes de consultar.
- Google Gemini busca proveedores mayoristas y distribuidoras reales en Argentina con **Google Search**, y el servidor de Lazarillo calcula de forma determinística el **precio neto por envase**, el **% de diferencia** contra tu última compra, el **ahorro estimado** y el resumen de mercado (**mínimo** y **promedio web**).
- Los resultados con clave propia quedan en **caché 24 horas** (reabrir el mismo insumo no vuelve a consumir cupo ni tokens) y traen enlaces directos a **WhatsApp**, teléfono y **fuentes web** para pedir lista de precios.`,
      },
      {
        id: 'topes-diarios-y-sucursales',
        titulo: 'Topes diarios por negocio y por sucursal',
        texto: `Aunque la cuenta sea paga, Lazarillo controla **topes diarios** en el servidor para evitar un mal uso y asegurar que tu presupuesto rinda todo el mes:

- **Perfiles rápidos o a medida:** elegí entre **Básico (~USD 5/mes)**, **Estándar (~USD 10/mes)**, **Intensivo (~USD 20/mes)** o **Personalizado** para fijar el **tope diario de tokens** y el máximo diario de cada herramienta (web, fotos de recetas y facturas).
- **Por sucursal:** dentro de la tarjeta podés abrir **Topes individuales por sucursal** para pausar la IA en un local puntual o asignarle un tope más chico que el del negocio.
- **Qué pasa cuando se llega al tope:** Lazarillo frena automáticamente las nuevas consultas con un aviso claro indicando cuál tope se alcanzó. Todos los contadores se **reinician solos a las 00:00 hs (Argentina)**, o un dueño/administrador puede ampliarlos en el momento desde **Configuración › Conexiones**.`,
      },
      {
        id: 'seguridad-clave-cifrada',
        titulo: 'Seguridad de tu clave y permisos',
        texto: `Tu clave se guarda **cifrada en el servidor** (AES-256-GCM) y nunca vuelve a enviarse al navegador: una vez guardada, en pantalla solo se muestran los **últimos 4 caracteres** (por ejemplo, ••••A9F2) para confirmar que está conectada.

- **Quién puede configurarla:** únicamente **Dueño** y **Administración** ven la tarjeta de IA, el consumo estimado en USD, los topes diarios, la lectura de facturas y la búsqueda web de precios (cada cambio deja aviso en **Notificaciones**).
- **Staff:** nunca ve la clave, montos en USD, facturas ni precios de compra; solo ve cuántas mejoras de foto le quedan disponibles hoy cuando edita una receta habilitada.`,
      },
    ],
  }] : []),
  {
    id: 'conectar-tu-ia',
    grupo: 'Equipo y ajustes',
    titulo: 'Conectá tu IA (Claude · MCP)',
    resumen: 'Cómo conectar tu propia IA (Claude primero; luego ChatGPT y Gemini) en modo solo lectura para preguntarle sobre ventas, food cost, márgenes, compras y gastos con los mismos números de Lazarillo.',
    guia_id: 'conector_ia',
    orden: 57,
    secciones: [
      {
        id: 'que-es-conector-ia',
        titulo: 'Qué es y qué le podés preguntar',
        texto: `El **Conector de IA de Lazarillo** usa el estándar oficial **MCP (Model Context Protocol)** para que puedas conectar tu propia IA (**Claude** primero; luego ChatGPT y Gemini) directo a tu negocio en modo **solo lectura**.

- **Mismos números que en la app:** reutiliza los cálculos del servidor (ventas del POS por período y sucursal, proyección única de cierre del mes, ranking de artículos más vendidos, food cost y receta de cada artículo, margen bruto por rubro, compras por proveedor y gastos por concepto del Panel de Gestión).
- **Solo lectura garantizada:** la IA puede consultar y ayudarte a analizar o tomar decisiones, pero **nunca crea, modifica ni borra datos** en Lazarillo ni en tu punto de venta.
- **Ejemplos de preguntas:** *"¿Cuánto vendimos este mes y cuál es la proyección de cierre?"*, *"¿Cuáles son los 10 artículos más vendidos y qué food cost tiene cada uno?"*, *"¿Qué rubro deja más margen bruto?"* o *"¿A qué proveedor le compramos más este mes?"*.`,
        tip: 'No hace falta instalar nada en tu computadora ni exportar planillas: conectás Lazarillo una sola vez desde tu cuenta de Claude y ya podés consultar en lenguaje natural.',
      },
      {
        id: 'quien-puede-conectar-permisos',
        titulo: 'Quién puede conectar su IA y qué datos ve',
        texto: `La seguridad sigue exactamente las mismas reglas que la aplicación web: cada IA ve **solo los negocios y áreas que ese usuario ya puede ver en Lazarillo**, nunca datos de otros clientes.

- **Permiso «Conectar IA»:** en **Mi equipo** (menú del avatar › *Mi equipo*), el **dueño** tiene este permiso activo por defecto y decide con un interruptor a qué integrantes del equipo se lo habilita.
- **Respeta tu rol y permisos a medida:** un usuario sin permiso de **RRHH** nunca puede consultar sueldos ni gastos en personal (se filtran automáticamente antes de responder); un usuario **Staff** nunca ve montos de ventas, costos, compras ni gastos; los módulos ocultos del negocio también quedan bloqueados.
- **Avisos al equipo:** cada vez que alguien conecta una IA, se desconecta una sesión o el dueño cambia un permiso, queda registrado en **Notificaciones**.`,
      },
      {
        id: 'como-conectar-claude',
        titulo: 'Cómo conectarlo en Claude paso a paso (OAuth 2.0 o clave)',
        texto: `Si tenés el permiso **Conectar IA** habilitado en tu negocio, tenés dos formas de conectar Claude:

- **Forma recomendada (login OAuth 2.0, sin copiar claves):** entrá a **Mi equipo › Conector de IA › Conectar mi IA** y copiá la **Dirección del conector MCP (URL)**. En **Claude**, abrí **Configuración › Conectores › Agregar conector personalizado**, poné nombre **Lazarillo** y pegá esa URL. Claude abre una pantalla segura de Lazarillo donde iniciás sesión, elegís el negocio y tocás **Autorizar acceso (solo lectura)**. La sesión se renueva sola con *refresh token* sin pedirte login seguido.
- **Forma alternativa (clave personal manual):** si usás un cliente MCP que no soporta OAuth, dentro de **Conectar mi IA** generá una **clave personal** (se muestra una sola vez) y pegala como **Authorization: Bearer TU_CLAVE**.
- ¡Listo! Abrí un chat nuevo en Claude, activá el conector **Lazarillo** y hacé tu primera pregunta sobre tu negocio.`,
      },
      {
        id: 'consultas-libres-vistas-seguras',
        titulo: 'Consultas libres de solo lectura sobre vistas seguras',
        texto: `Además de las funciones listas (ventas, proyección, ranking de artículos, food cost, margen por rubro, compras y gastos), el conector incluye **consulta libre en SQL** para preguntas a medida (por ejemplo, cruzar ventas por día de la semana contra recetas o comparar proveedores en un período específico):

- **Nunca toca tablas crudas:** la IA solo puede leer **vistas seguras dedicadas** (\`mcp_ro\`) filtradas automáticamente en el servidor por tu negocio y tus permisos.
- **Protección de la base y privacidad:** cada consulta corre con usuario de base de datos de **solo lectura**, transacción de solo lectura, tiempo máximo de **5 segundos** y tope de filas, para nunca trabar la aplicación. Si tu usuario no tiene permiso de RRHH, los sueldos quedan filtrados automáticamente también en las vistas.`,
      },
      {
        id: 'desconectar-y-revocar',
        titulo: 'Ver IAs conectadas y desconectar en el acto',
        texto: `En la misma tarjeta de **Mi equipo** ves la tabla **IAs conectadas** con quién conectó cada IA, qué cliente usa, desde qué fecha está activa y cuál fue su último uso.

- **Desconectar al instante:** cualquier usuario puede desconectar sus propias IAs y el **dueño** puede desconectar la de cualquier integrante tocando **Desconectar**. Esa clave deja de funcionar en el mismo segundo.
- **Quitar el permiso:** si el dueño apaga el interruptor **Conectar IA** de una persona, todas sus IAs activas se desconectan automáticamente.`,
      },
      {
        id: 'directorio-y-privacidad',
        titulo: 'Directorio de conectores, ejemplos y privacidad',
        texto: `Una vez publicado en el **Directorio oficial de conectores de Claude** (y luego en ChatGPT y Gemini), cualquier usuario autorizado podrá buscar **Lazarillo** directo en el directorio y conectar su negocio en dos clics por **OAuth 2.0**, sin pegar URLs ni claves.

- **Documentación pública y ejemplos:** podés compartir la guía pública con ejemplos de preguntas cruzando áreas en **www.lazarillo.com.ar/integraciones/conector-ia**.
- **Privacidad y seguridad:** todos los detalles sobre modo solo lectura, aislamiento por negocio y revocación están publicados en **www.lazarillo.com.ar/privacidad**.`,
      },
    ],
  },
];

// Texto del capítulo: párrafos separados por línea en blanco, **negrita** y renglones «- » como lista.
function Negritas({ t }) {
  const partes = String(t).split(/(\*\*[^*]+\*\*)/g);
  return partes.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i} style={{ color: T.text }}>{p.slice(2, -2)}</b> : <React.Fragment key={i}>{p}</React.Fragment>));
}
function Texto({ texto }) {
  const bloques = String(texto || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return bloques.map((b, i) => {
    const renglones = b.split('\n');
    if (renglones.every((r) => /^\s*-\s+/.test(r))) {
      return <ul key={i} style={{ margin: '0 0 12px', paddingLeft: 22, color: T.text2, fontSize: 15, lineHeight: 1.6 }}>{renglones.map((r, j) => <li key={j}><Negritas t={r.replace(/^\s*-\s+/, '')} /></li>)}</ul>;
    }
    return <p key={i} style={{ margin: '0 0 12px', color: T.text2, fontSize: 15, lineHeight: 1.65 }}><Negritas t={b} /></p>;
  });
}

const btn = (principal, alto = 38) => ({
  fontFamily: FB, fontWeight: 700, fontSize: 13.5, height: alto, padding: '0 16px', borderRadius: 10, cursor: 'pointer',
  whiteSpace: 'nowrap', boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  border: `1px solid ${principal ? T.accent : T.border2}`, background: principal ? T.accent : T.band, color: principal ? T.ink : T.text2,
});

function useAncho() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => { const f = () => setW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return w;
}

export default function Manual() {
  useEffect(() => { cargarFuentes(); }, []);
  const { capitulo: capId } = useParams();
  const navigate = useNavigate();
  const { isStaff } = useAccess() || {};
  const ancho = useAncho();
  const cel = ancho < 1000;
  const conToc = ancho >= 1280;
  const [datos, setDatos] = useState(null);
  const [q, setQ] = useState('');
  const [indiceAbierto, setIndiceAbierto] = useState(false);
  const [aviso, setAviso] = useState('');
  const [activa, setActiva] = useState(null);
  // La app tiene zoom (0.9): el índice lateral ocupa el alto real de la ventana (100vh no alcanza).
  const asideRef = useRef(null);
  const [altoLat, setAltoLat] = useState(null);
  useEffect(() => {
    const medir = () => { const el = asideRef.current; if (!el || !el.offsetHeight) return; const z = el.getBoundingClientRect().height / el.offsetHeight || 1; setAltoLat(Math.round(window.innerHeight / z)); };
    medir(); window.addEventListener('resize', medir); return () => window.removeEventListener('resize', medir);
  }, [cel]);

  useEffect(() => {
    let vivo = true;
    api('/manual').then((r) => { if (vivo) setDatos(r?.capitulos || []); }).catch(() => { if (vivo) setDatos([]); });
    return () => { vivo = false; };
  }, []);

  // Capítulos escritos + las guías que todavía no tienen capítulo (con su paso a paso).
  const capitulos = useMemo(() => {
    const servidor = (datos || []).map((c) => {
      const esConex = c.id === 'conexiones' || c.id === 'configuracion' || c.guia_id === 'configuracion';
      if (!esConex) return c;
      const secs = Array.isArray(c.secciones) ? c.secciones : [];
      if (secs.some((s) => s?.id === 'waitry' || /waitry/i.test(String(s?.titulo || '')))) return c;
      return { ...c, secciones: [...secs, SECCION_WAITRY] };
    });
    const hayConexEnServidor = servidor.some((c) => c.id === 'conexiones' || c.id === 'configuracion' || c.guia_id === 'configuracion');
    const base = [
      ...servidor,
      ...CAPITULOS_PROPIOS.filter((p) => {
        if (p.id === 'conexiones' && hayConexEnServidor) return false;
        return !servidor.some((d) => d.id === p.id || (p.guia_id && d.guia_id === p.guia_id));
      }),
    ];
    const escritos = base.filter((c) => !(isStaff && GUIAS.find((g) => g.id === c.guia_id)?.soloGestion));
    const conCap = new Set(escritos.map((c) => c.guia_id).filter(Boolean));
    const faltan = GUIAS.filter((g) => !conCap.has(g.id) && !(g.soloGestion && isStaff)).map((g, i) => ({
      id: slugGuia(g.id), grupo: g.grupo, titulo: g.titulo, resumen: g.detalle, guia_id: g.id, orden: 100 + i, secciones: [], pendiente: true,
    }));
    const todos = [...escritos, ...faltan];
    const grupos = [...GRUPOS_GUIAS, ...new Set(todos.map((c) => c.grupo).filter((x) => !GRUPOS_GUIAS.includes(x)))];
    const pos = (g) => { const i = grupos.indexOf(g); return i < 0 ? 99 : i; };
    return todos.sort((a, b) => pos(a.grupo) - pos(b.grupo) || a.orden - b.orden || a.titulo.localeCompare(b.titulo));
  }, [datos, isStaff]);
  const grupos = useMemo(() => [...new Set(capitulos.map((c) => c.grupo))], [capitulos]);
  const actual = capitulos.find((c) => c.id === capId) || (!capId ? capitulos.find((c) => !c.pendiente) || capitulos[0] : null);
  const idx = actual ? capitulos.indexOf(actual) : -1;
  const guia = actual?.guia_id ? GUIAS.find((g) => g.id === actual.guia_id) : null;

  // Buscador: título, resumen y texto de cada sección (todas las palabras, sin acentos).
  const resultados = useMemo(() => {
    const palabras = norm(q).split(/\s+/).filter(Boolean);
    if (!palabras.length) return null;
    const out = [];
    capitulos.forEach((c) => {
      const g = GUIAS.find((x) => x.id === c.guia_id);
      const base = norm([c.titulo, c.resumen, c.grupo, g?.claves].join(' '));
      if (palabras.every((w) => base.includes(w))) out.push({ c, s: null });
      (c.secciones || []).forEach((s) => {
        const t = norm([c.titulo, s.titulo, s.texto, s.tip].join(' '));
        if (palabras.every((w) => t.includes(w))) out.push({ c, s });
      });
    });
    return out.slice(0, 40);
  }, [q, capitulos]);

  // «En esta página»: la sección que se está leyendo.
  const refs = useRef({});
  useEffect(() => {
    setActiva(actual?.secciones?.[0]?.id || null);
    const els = (actual?.secciones || []).map((s) => refs.current[s.id]).filter(Boolean);
    if (!els.length) return undefined;
    const obs = new IntersectionObserver((ents) => {
      const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setActiva(vis[0].target.dataset.sec);
    }, { rootMargin: '-80px 0px -60% 0px' });
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [actual]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [actual?.id]);

  const irA = (cId, sId = null) => {
    setIndiceAbierto(false); setQ('');
    if (cId !== actual?.id) navigate(`/manual/${cId}${sId ? `#${sId}` : ''}`);
    if (sId) setTimeout(() => refs.current[sId]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), cId !== actual?.id ? 350 : 0);
  };
  useEffect(() => { // link a una sección (#id)
    const h = decodeURIComponent(window.location.hash.slice(1));
    if (h && actual) setTimeout(() => refs.current[h]?.scrollIntoView({ block: 'start' }), 300);
  }, [actual?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const avisar = (t) => { setAviso(t); setTimeout(() => setAviso((a) => (a === t ? '' : a)), 2500); };
  const copiarLink = async (sId = null) => {
    const ok = await copiar(`${window.location.origin}/manual/${actual.id}${sId ? `#${sId}` : ''}`);
    avisar(ok ? 'Link copiado' : 'No se pudo copiar el link');
  };

  if (capId && datos && !actual) return <Navigate to="/manual" replace />;

  /* ── índice (barra lateral o cajón en el celular) ── */
  const indice = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en el manual…"
        style={{ height: 40, boxSizing: 'border-box', padding: '0 12px', borderRadius: 10, border: `1px solid ${T.border2}`, background: T.band,
          fontFamily: FB, fontSize: 13.5, color: T.text, outline: 'none', marginBottom: 10 }} />
      {resultados ? (
        resultados.length ? resultados.map(({ c, s }, i) => (
          <button key={i} type="button" onClick={() => irA(c.id, s?.id)} style={{ all: 'unset', cursor: 'pointer', padding: '8px 10px', borderRadius: 8, background: T.band, marginBottom: 4, border: `1px solid ${T.border}` }}>
            <div style={{ fontSize: 11, color: T.text3 }}>{c.grupo} › {c.titulo}</div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: T.text }}>{s ? s.titulo : c.titulo}</div>
          </button>
        )) : <div style={{ fontSize: 13, color: T.text2, padding: '6px 4px' }}>No encontré nada con «{q}». Probá con otra palabra o preguntale a Anthony.</div>
      ) : grupos.map((g) => (
        <div key={g}>
          <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', color: T.text3, margin: '12px 10px 4px' }}>{g}</div>
          {capitulos.filter((c) => c.grupo === g).map((c) => {
            const on = c.id === actual?.id;
            return (
              <div key={c.id}>
                <button type="button" onClick={() => irA(c.id)} style={{
                  all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer', padding: cel ? '11px 10px' : '7px 10px', borderRadius: 8, fontSize: 13.5,
                  color: on ? T.text : c.pendiente ? T.text3 : T.text2, fontWeight: on ? 700 : 500,
                  background: on ? T.band : 'transparent', boxShadow: on ? `inset 3px 0 0 ${T.accent}` : 'none',
                }}>{c.titulo}</button>
                {on && c.secciones?.length > 0 && (
                  <div style={{ margin: '2px 0 6px 14px', borderLeft: `1px solid ${T.border2}` }}>
                    {c.secciones.map((s) => (
                      <button key={s.id} type="button" onClick={() => irA(c.id, s.id)} style={{
                        all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', cursor: 'pointer', padding: cel ? '9px 10px' : '5px 10px', fontSize: 12.5,
                        color: activa === s.id ? T.accentTxt : T.text2, fontWeight: activa === s.id ? 700 : 500,
                      }}>{s.titulo}</button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ background: T.band, minHeight: 'calc(100vh - 64px)', fontFamily: FB, color: T.text }}>
      <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr' : conToc ? '280px minmax(0,1fr) 220px' : '280px minmax(0,1fr)', alignItems: 'start' }}>
        {!cel && (
          <aside ref={asideRef} style={{ position: 'sticky', top: 0, height: altoLat || 'calc(100vh - 64px)', overflowY: 'auto', background: T.bg, borderRight: `1px solid ${T.border}`, padding: '16px 12px 30px', boxSizing: 'border-box' }}>
            {indice}
          </aside>
        )}

        <main style={{ padding: cel ? '14px 16px 60px' : '26px 48px 80px', maxWidth: 880, boxSizing: 'border-box', minWidth: 0 }}>
          {cel && (
            <button type="button" onClick={() => setIndiceAbierto(true)} style={{ ...btn(false, 44), width: '100%', justifyContent: 'flex-start', marginBottom: 14 }}>☰ Índice del manual</button>
          )}
          {!datos && <div style={{ color: T.text2, padding: 20 }}>Cargando el manual…</div>}
          {datos && actual && (
            <>
              <div style={{ fontSize: 12, color: T.text3, marginBottom: 6 }}>Manual › {actual.grupo} › {actual.titulo}</div>
              <h1 style={{ fontFamily: FT, fontWeight: 800, fontSize: cel ? 24 : 30, margin: '0 0 8px', lineHeight: 1.2 }}>{actual.titulo}</h1>
              {actual.resumen && <p style={{ fontSize: 16, lineHeight: 1.6, color: T.text2, margin: '0 0 16px' }}>{actual.resumen}</p>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 26 }}>
                {guia && <button type="button" onClick={() => pedirGuia(guia, navigate)} style={{ ...btn(true, cel ? 44 : 38), flex: cel ? 1 : 'none' }}>▶ Mostrámelo en la app</button>}
                <button type="button" onClick={() => copiarLink()} style={{ ...btn(false, cel ? 44 : 38), flex: cel ? 1 : 'none' }}>🔗 Copiar link</button>
              </div>

              {actual.pendiente && (
                <div style={{ background: T.bg, border: `1px solid ${T.border}`, borderRadius: 14, padding: 20, color: T.text2, fontSize: 14.5, lineHeight: 1.6 }}>
                  Este capítulo se está escribiendo. Mientras tanto, Anthony te lo muestra paso a paso en la pantalla real.
                  {guia?.sectores?.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: T.text3 }}>Por partes:</span>
                      {guia.sectores.map((s) => (
                        <button key={s} type="button" onClick={() => pedirGuia(guia, navigate, s)} style={{ ...btn(false, cel ? 40 : 30), fontSize: 12.5, padding: '0 12px', color: T.accentTxt }}>{NOMBRE_SECTOR[s] || s}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(actual.secciones || []).map((s, i) => (
                <section key={s.id} id={s.id} data-sec={s.id} ref={(el) => { refs.current[s.id] = el; }} style={{ scrollMarginTop: 80, marginTop: i ? 34 : 0 }}>
                  <h2 style={{ fontFamily: FT, fontWeight: 700, fontSize: cel ? 18 : 20, margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ flexShrink: 0, width: 28, height: 28, borderRadius: 14, background: T.accent, color: T.ink, fontSize: 13, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                    {s.titulo}
                  </h2>
                  <Texto texto={s.texto} />
                  {s.imagen && (
                    <figure style={{ margin: '6px 0 4px' }}>
                      <a href={urlImagen(s.imagen)} target="_blank" rel="noreferrer" title="Ver la imagen grande"><img src={urlImagen(s.imagen)} alt={s.pie || s.titulo} loading="lazy"
                        // Las capturas son al doble de resolución: se muestran a la mitad de su ancho (un modal
                        // chico no se agranda a todo el ancho), nunca más anchas que la columna.
                        onLoad={(e) => { e.currentTarget.style.maxWidth = `${s.imagenEscala1 ? e.currentTarget.naturalWidth : Math.round(e.currentTarget.naturalWidth / 2)}px`; }}
                        style={{ display: 'block', width: '100%', borderRadius: 12, border: `1px solid ${T.border}`, boxShadow: T.sombraSuave }} /></a>
                      {s.pie && <figcaption style={{ fontSize: 12.5, color: T.text3, marginTop: 6 }}>{s.pie}</figcaption>}
                    </figure>
                  )}
                  {s.tip && <div style={{ background: '#EEF8FD', border: '1px solid #bfdcef', borderRadius: 10, padding: '10px 14px', fontSize: 14, color: T.accentTxt, marginTop: 12, lineHeight: 1.55 }}>💡 <Negritas t={s.tip} /></div>}
                </section>
              ))}

              {/* anterior / siguiente, como en un libro */}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 44, paddingTop: 18, borderTop: `1px solid ${T.border}` }}>
                {idx > 0 ? <Link to={`/manual/${capitulos[idx - 1].id}`} style={{ textDecoration: 'none', color: T.accentTxt, fontSize: 13.5, fontWeight: 600 }}>‹ {capitulos[idx - 1].titulo}</Link> : <span />}
                {idx < capitulos.length - 1 ? <Link to={`/manual/${capitulos[idx + 1].id}`} style={{ textDecoration: 'none', color: T.accentTxt, fontSize: 13.5, fontWeight: 600, textAlign: 'right' }}>{capitulos[idx + 1].titulo} ›</Link> : <span />}
              </div>
            </>
          )}
        </main>

        {conToc && (
          <nav style={{ position: 'sticky', top: 0, padding: '28px 16px', fontSize: 13 }}>
            {actual?.secciones?.length > 0 && (<>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', color: T.text3, marginBottom: 8 }}>En esta página</div>
              {actual.secciones.map((s) => (
                <button key={s.id} type="button" onClick={() => irA(actual.id, s.id)} style={{
                  all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', cursor: 'pointer', padding: '4px 0 4px 10px', lineHeight: 1.4,
                  borderLeft: `2px solid ${activa === s.id ? T.accent : T.border}`, color: activa === s.id ? T.text : T.text2, fontWeight: activa === s.id ? 600 : 400,
                }}>{s.titulo}</button>
              ))}
            </>)}
          </nav>
        )}
      </div>

      {/* celular: el índice a pantalla completa */}
      {cel && indiceAbierto && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1300, background: T.bg, display: 'flex', flexDirection: 'column' }}>
          <div style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', borderBottom: `1px solid ${T.border}`, background: T.band }}>
            <span style={{ fontFamily: FT, fontWeight: 800, fontSize: 17 }}>Índice del manual</span>
            <button type="button" onClick={() => setIndiceAbierto(false)} aria-label="Cerrar" style={{ all: 'unset', cursor: 'pointer', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: T.text2 }}>✕</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>{indice}</div>
        </div>
      )}
      {aviso && (
        <div role="status" style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: T.ink, color: '#fff', fontFamily: FB,
          fontSize: 13.5, fontWeight: 600, padding: '10px 16px', borderRadius: 12, boxShadow: T.sombra, zIndex: 1400 }}>{aviso}</div>
      )}
    </div>
  );
}
