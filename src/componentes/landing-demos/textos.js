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

// Recursos (Diego 15/12/2026): herramientas gratis y guías para el dueño gastronómico. Lo usan la
// página (src/paginas/landing/Recursos.jsx), el prerender y el sitemap. Cada herramienta y guía
// tiene su propia dirección: /recursos/<slug>.
export const RECURSOS = {
  titulo: 'Recursos para dueños gastronómicos',
  bajada: 'Herramientas gratis para saber cuánto te cuesta cada plato, a cuánto venderlo y cuánto aumentar, y guías cortas para entender las cuentas.',
  herramientas: [
    {
      slug: 'precio-de-un-plato', ic: '🍽️',
      t: '¿A cuánto vendo este plato?',
      d: 'Cargá los ingredientes y te dice cuánto te cuesta el plato y a cuánto venderlo para quedar entre el 20 y el 30 % de food cost.',
      title: 'Calculadora de costo y precio de un plato · Lazarillo',
      desc: 'Calculá gratis cuánto te cuesta un plato y a cuánto venderlo para quedar entre el 20 y el 30 % de food cost, con la merma de cada ingrediente.',
      explica: [
        'El food cost de un plato es lo que te cuesta la mercadería dividido el precio al que lo vendés. En gastronomía, un plato sano queda entre el 20 y el 30 %: por debajo del 20 % es un plato estrella si se vende; por arriba del 30 %, el precio quedó corto o la receta se encareció.',
        'Para cada ingrediente necesitás el precio al que lo comprás (por kilo, litro o unidad), cuánto usás en el plato y la merma: lo que se pierde al limpiarlo o cocinarlo. Sin la merma, el costo te da más bajo de lo que es.',
        'Ejemplo: una hamburguesa con 180 g de carne a $ 14.000 el kilo, pan de $ 600, 40 g de cheddar a $ 16.000 el kilo y 250 g de papas a $ 1.500 el kilo con 20 % de merma cuesta $ 4.229. Vendida a $ 15.000, el food cost es 28,2 %: adentro de la franja.',
        'Usá precios con IVA en las compras y en la venta, o sin IVA en los dos: lo importante es que sea igual.',
      ],
      cierre: 'Esto es un plato y con los precios que cargaste hoy. Lazarillo lo hace con todo tu menú, toma el último precio de cada compra y te avisa qué platos se salieron de la franja.',
    },
    {
      slug: 'costo-con-merma', ic: '🔪',
      t: '¿Cuánto me sale con merma?',
      d: 'Con el peso antes y después de limpiar (o el % de merma), te dice cuánto te cuesta de verdad cada kilo que usás.',
      title: 'Calculadora de merma: costo real de un insumo · Lazarillo',
      desc: 'Calculá gratis la merma de un insumo con el peso antes y después de limpiarlo, y cuánto te cuesta de verdad el kilo que llega al plato.',
      explica: [
        'La merma es lo que se pierde de un insumo entre que lo comprás y lo usás: grasa, huesos, cáscaras, recortes, lo que se reduce al cocinar. Lo pagás igual, así que el kilo que llega al plato te sale más caro que el de la factura.',
        'Se calcula pesando antes y después: merma % = (peso inicial − peso final) ÷ peso inicial. El costo real del kilo aprovechable es el precio de compra dividido lo que rinde: precio ÷ (1 − merma).',
        'Ejemplo: comprás 10 kg de vacío a $ 12.000 el kilo y después de limpiarlo te quedan 7,5 kg. La merma es 25 % y el kilo que usás te sale $ 16.000: un 33 % más de lo que dice la factura.',
        'Si en tus recetas cargás el precio de la factura sin la merma, todos tus costos dan bajos y el precio queda mal puesto.',
      ],
      cierre: 'En Lazarillo la merma queda guardada en cada insumo: cada vez que comprás, el costo de las recetas que lo usan se recalcula solo.',
    },
    {
      slug: 'cuanto-aumentar', ic: '📈',
      t: '¿Cuánto tengo que aumentar?',
      d: 'Contá cuánto subieron tu mercadería, tus sueldos y tus gastos fijos, y te dice cuánto subir la carta para que te siga quedando lo mismo.',
      title: 'Calculadora: cuánto aumentar los precios de tu restaurante · Lazarillo',
      desc: 'Calculá gratis cuánto subir la carta para mantener tu margen, según cuánto subieron tu mercadería, tus sueldos y tus gastos fijos.',
      explica: [
        'Cada peso que vendés se reparte entre mercadería, sueldos, gastos fijos (alquiler, servicios, impuestos) y lo que te queda. Cuando suben los costos, cada parte sube distinto, y el aumento que necesitás depende de cuánto pesa cada una en tu negocio.',
        'La cuenta: el aumento de la carta es el promedio de los aumentos de cada costo, pesado por cuánto representa en tus ventas, y llevado a que te siga quedando el mismo porcentaje.',
        'Ejemplo: si de cada $ 100 que vendés se van $ 30 en mercadería, $ 30 en sueldos y $ 25 en gastos fijos, te quedan $ 15. Si la mercadería subió 8 %, los sueldos 5 % y los gastos fijos 3 %, para que te sigan quedando $ 15 de cada $ 100 tenés que subir la carta 5,5 %. Si no aumentás, te quedan $ 10,35.',
        'No es la inflación del INDEC: es la de tu negocio, con tus pesos.',
      ],
      cierre: 'Lazarillo mide tu propia canasta de costos todos los meses con tus compras, tus sueldos y tus gastos, y te muestra cuánto subir y qué platos ajustar primero.',
    },
  ],
  // Guías: se escriben en una tanda aparte. Hasta entonces se listan como próximamente.
  guias: [
    ['¿Cómo ser más rentable en mi restaurante?'],
    ['¿Cómo bajar mis costos?'],
    ['¿Cómo aumentar mis ventas?'],
    ['Cómo calcular el costo de un plato', 'precio-de-un-plato'],
    ['Qué es el food cost y cuánto debería dar', 'precio-de-un-plato'],
    ['Merma: qué es y cómo medirla', 'costo-con-merma'],
    ['Ingeniería de menú: qué platos empujar y cuáles revisar'],
  ],
};

// Marca registrada (Diego 15/12/2026): título del INPI, marca mixta LAZARILLO, clase 9 de Niza,
// concedida el 01/04/2025, vence el 01/04/2035. Va en el pie de la web, en los datos para Google y en llms.txt.
export const MARCA = {
  titular: 'Diego Sebastián Albo',
  registro: '3.667.919',
  texto: 'Lazarillo® es marca registrada de Diego Sebastián Albo (INPI, registro N.º 3.667.919).',
};
