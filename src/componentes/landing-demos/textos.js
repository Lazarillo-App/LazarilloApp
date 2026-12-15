// Textos de la página pública (home, Funcionalidades y Asesoría) que comparten la página y el
// prerender para buscadores e IA (scripts/prerender-landing.mjs). Solo datos: sin imports, así
// Node los lee al compilar. Si cambiás un texto acá, cambia en la web y en lo que leen los robots.

// Funcionalidades al estilo del menú de Yurest (Diego 15/11/2026). «pronto» = próximamente.
export const funcionalidades = [
  { g: 'Rentabilidad', it: [['📊', 'Food cost y costo mix'], ['🍽️', 'Ingeniería de menú'], ['🧾', 'Recetas y costos'], ['🏷️', 'Política de precios'], ['🧺', 'Tu canasta (inflación propia)'], ['📈', 'Resultados y proyección']] },
  { g: 'Administración', it: [['🛒', 'Compras y gastos'], ['📦', 'Proveedores y cuenta corriente'], ['📝', 'Notas de pedido', 1], ['🚚', 'Recepción de mercadería', 1], ['🏦', 'Conciliación bancaria'], ['🤖', 'Escáner IA de facturas', 1]] },
  { g: 'Operación y calidad', it: [['📺', 'Tableros de cocina'], ['📖', 'Menú y fichas de receta'], ['🍳', 'Carga de producción', 1], ['🏷', 'Trazabilidad y etiquetado', 1], ['🛠️', 'Bienes de uso y mantenimiento', 1]] },
  { g: 'RRHH', it: [['🗓️', 'Cronogramas y turnos'], ['💵', 'Liquidación de sueldos', 1], ['👥', 'Equipo y permisos'], ['⏱️', 'Fichajes', 1], ['🌴', 'Gestión de vacaciones', 1]] },
];

// Integraciones: con qué se conecta. Estados a confirmar.
export const integraciones = [
  { g: 'Sistemas gastronómicos', it: [
    { mk: 'MX', t: 'MaxiRest', d: 'POS · ventas, compras y stock', st: 'on' },
    { mk: 'FU', t: 'Fudo', d: 'POS · ventas', st: 'on' },
    { mk: 'CG', t: 'Cucina Go', d: 'POS · ventas', st: 'on' },
    { mk: 'WT', t: 'Waitry', d: 'POS y pedidos', st: 'soon' },
  ] },
  { g: 'Sistemas deportivos', it: [
    { mk: 'WS', t: 'Wona Sports', d: 'Canchas y buffet', st: 'on' },
    { mk: 'AT', t: 'ATC', d: 'Alquiler de canchas', st: 'soon' },
  ] },
  { g: 'Bancos, pagos y ARCA', it: [
    { mk: 'MP', t: 'Mercado Pago', d: 'Cobros y acreditaciones', st: 'on' },
    { mk: 'ML', t: 'Mercado Libre', d: 'Compras de insumos', st: 'on' },
    { mk: 'AR', t: 'ARCA', d: 'Comprobantes recibidos', st: 'on' },
    { mk: '$', t: 'Bancos', d: 'Extractos para conciliar', st: 'soon' },
  ] },
];

// Asesoría: qué hacemos (propuesta inspirada en Plus Asesoría, sin hotelería; Diego la ajusta).
export const servicios = [
  { ic: '📊', t: 'Rentabilidad y costos', d: 'Ordenamos costos fijos y variables, punto de equilibrio y food cost, para que sepas qué te queda.' },
  { ic: '🏷️', t: 'Precios y menú', d: 'Una política de precios atada a tu canasta de costos e ingeniería de menú: qué empujar y qué revisar.' },
  { ic: '🚀', t: 'Aperturas y productos nuevos', d: 'Abrís un local o sumás una línea: recetas, costos y precio antes de vender el primer plato.' },
  { ic: '👨‍🍳', t: 'Equipos y capacitación', d: 'Recetas estándar, tableros para cocina y barra, y un equipo que sabe qué hacer y por qué.' },
  { ic: '📅', t: 'Personal y turnos', d: 'Cronogramas según la demanda y cuánto te cuesta abrir cada jornada.' },
  { ic: '🔎', t: 'Auditoría de la operación', d: 'Recorremos tu negocio como un cliente más y te devolvemos qué mejorar, con prioridades.' },
];

// Preguntas frecuentes de la asesoría (borrador para que Diego ajuste).
export const preguntas = [
  ['¿Qué es el diagnóstico?', 'Una primera charla para entender tu dolor y definir un método de trabajo orientado a resultados: lo más importante es identificar el problema. Con un Lazarillo de respaldo miramos tus números y encontramos dónde se te va la rentabilidad. De ahí sale el plan de trabajo.'],
  ['¿Tengo que cambiar mi sistema de ventas?', 'No. Lazarillo se apoya en el sistema que ya tenés y trabajamos sobre tus datos reales.'],
  ['¿Cuánto dura el acompañamiento?', 'Depende de lo que haya que resolver: lo definimos juntos en el diagnóstico, con objetivos claros.'],
  ['¿Qué pasa cuando termina?', 'Seguís solo: el proceso queda funcionando con tu equipo y con tu Lazarillo.'],
  ['¿Con qué negocios trabajan?', 'Restaurantes, bares, cafeterías y buffets: cualquier negocio gastronómico que quiera saber dónde está parado.'],
];

// «¿Y el sistema de comandas?» (idea de una respuesta de ChatGPT, Diego 14/12/2026): la diferencia
// con lo que ya usa el dueño, y que Lazarillo conecta las áreas.
export const COMANDAS = {
  t: '¿Y el sistema de comandas?',
  d: 'Toma el pedido, lo manda a cocina y cobra. Lazarillo usa esas ventas y las conecta con tus costos, compras, personal y resultados: lo que vendiste se vuelve lo que te queda.',
};

// Lo principal de cada pestaña, para el HTML que leen buscadores e IA sin correr JavaScript.
// Mismas frases que la página (LazarilloLanding.jsx): el prerender avisa si alguna ya no está ahí.
export const SEO = {
  sistema: {
    title: 'Lazarillo · ERP gastronómico: costo real por plato y precios que rinden',
    desc: 'Lazarillo es un ERP gastronómico argentino, hecho por gastronómicos: se conecta con el POS que ya usás y te muestra el costo real de cada plato, a cuánto te conviene vender y qué te queda.',
    h1: 'Tu POS te dice cuánto vendiste. Lazarillo hace que te rinda.',
    p: [
      'Se apoya en el sistema que ya tenés y convierte los números de tu negocio en decisiones claras que todo tu equipo ve, entiende y ejecuta —todos los días.',
      'Lo primero que falla en un equipo es la comunicación. Lazarillo convierte el corazón de tu restaurante —su menú y su ingeniería— en información clara para toda tu operación.',
    ],
    secciones: [
      ['Ninguna eficiencia compensa un precio mal puesto.', 'Para saber si un plato es rentable, primero tenés que conocer su costo y tenerlo actualizado todos los días. Sin esa información, el precio lo ponés a ojo y, por más eficiente que seas, podés perder mucho.'],
      ['', 'Muchos no saben cuánto les cuesta cada plato, y el precio queda puesto por lo que cobra el mercado. Lazarillo te muestra el costo real de cada uno y a cuánto te conviene venderlo según tu realidad, no la del vecino.'],
      ['Se apoya en el sistema que ya tenés.', 'No cambiás tu POS ni cargás dos veces: Lazarillo lee lo que ya registrás y lo convierte en decisiones.'],
    ],
  },
  funcionalidades: {
    title: 'Funcionalidades · Lazarillo, ERP gastronómico',
    desc: 'Rentabilidad, administración, operación y RRHH en un solo lugar: food cost, recetas y costos, política de precios, compras, conciliación, tableros de cocina y cronogramas.',
    h1: 'Todo tu restaurante, en un solo lugar.',
    p: ['De gastronómicos para gastronómicos: cada módulo nace de un problema que tuvimos en nuestro propio restaurante.'],
  },
  asesoria: {
    title: 'Asesoría gastronómica · Lazarillo',
    desc: 'Asesores gastronómicos que te acompañan: diagnóstico, plan de trabajo orientado a resultados y, después, seguís solo con tu Lazarillo.',
    h1: 'Software hay mucho. Lo que nos diferencia es quién te acompaña.',
    p: ['Nos respalda un método, un software y años de oficio: te acompañamos en el proceso, encontramos juntos dónde está tu dolor y lo resolvemos.'],
  },
};
