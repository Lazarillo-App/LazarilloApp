// Textos de la página pública (home, Funcionalidades y Asesoría) que comparten la página y el
// prerender para buscadores e IA (scripts/prerender-landing.mjs). Solo datos: sin imports, así
// Node los lee al compilar. Si cambiás un texto acá, cambia en la web y en lo que leen los robots.

// Funcionalidades al estilo del menú de Yurest (Diego 15/11/2026). «pronto» = próximamente.
export const funcionalidades = [
  // [ícono, nombre, próximamente, qué resuelve] — la frase la lee el dueño y la leen los buscadores (Diego 15/12/2026).
  { g: 'Rentabilidad', it: [
    ['📊', 'Food cost y costo mix', 0, 'Cuánto se te va en mercadería sobre lo que vendés, con tus compras reales, por mes y por sucursal.'],
    ['🍽️', 'Ingeniería de menú', 0, 'Qué platos venden y dejan margen, cuáles empujar y cuáles revisar o sacar de la carta.'],
    ['🧾', 'Recetas y costos', 0, 'El costo de cada plato con el último precio de compra y la merma de cada insumo. Se actualiza solo.'],
    ['🏷️', 'Política de precios', 0, 'A cuánto vender cada plato para quedar en tu objetivo de food cost, con el redondeo de tu carta.'],
    ['🧺', 'Tu canasta (inflación propia)', 0, 'Cuánto subieron tus costos de verdad, con tus compras, tus sueldos y tus gastos, no con el IPC.'],
    ['📈', 'Resultados y proyección', 0, 'Ventas, gastos y lo que te queda cada mes, con la proyección del mes en curso y el punto de equilibrio.'],
  ] },
  { g: 'Administración', it: [
    ['🛒', 'Compras y gastos', 0, 'Cargás cada factura una vez y queda en tus costos, tus recetas y tus resultados.'],
    ['📦', 'Proveedores y cuenta corriente', 0, 'Cuánto le debés a cada proveedor, qué facturas están impagas y cuándo vencen.'],
    ['📝', 'Notas de pedido', 1, 'Pedidos a proveedores armados con lo que consumís.'],
    ['🚚', 'Recepción de mercadería', 1, 'Controlá que llegue lo que pediste, al precio acordado.'],
    ['🏦', 'Conciliación bancaria', 0, 'Las ventas del POS cruzadas con lo que entró al banco y a Mercado Pago, con comisiones y retenciones.'],
    ['🤖', 'Conector de IA (Claude · MCP)', 0, 'Conectá tu propia IA en modo solo lectura para cruzar ventas, food cost, compras, gastos y RRHH con los mismos números de tu negocio.'],
    ['🧾', 'Escáner IA de facturas', 1, 'Le sacás una foto a la factura y se carga sola.'],
  ] },
  { g: 'Operación y calidad', it: [
    ['📺', 'Tableros de cocina', 0, 'Cómo se arma cada plato, con ingredientes y cantidades, en la TV de la cocina y de la barra.'],
    ['📖', 'Menú y fichas de receta', 0, 'La carta con la foto y la receta estándar de cada plato, para que salga siempre igual.'],
    ['🍳', 'Carga de producción', 1, 'Qué se produjo en cada turno y cuánto rindió.'],
    ['🏷', 'Trazabilidad y etiquetado', 1, 'Etiquetas con fecha de elaboración y vencimiento de cada preparación.'],
    ['🛠️', 'Bienes de uso y mantenimiento', 1, 'Equipos, mantenimientos y fallas, para que la cocina no se pare.'],
  ] },
  { g: 'RRHH', it: [
    ['🗓️', 'Cronogramas y turnos', 0, 'La semana armada según la demanda, con lo que te cuesta abrir cada jornada, directo al WhatsApp del equipo.'],
    ['💵', 'Liquidación de sueldos', 1, 'Sueldos, jornales y adelantos calculados con las horas trabajadas.'],
    ['👥', 'Equipo y permisos', 0, 'Cada persona ve solo lo que necesita: dueño, encargado, cocina o salón.'],
    ['⏱️', 'Fichajes', 1, 'Entradas y salidas desde el celular, conectadas al cronograma.'],
    ['🌴', 'Gestión de vacaciones', 1, 'Pedidos y saldos de vacaciones de cada empleado.'],
  ] },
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
  { g: 'Asistentes de IA (MCP)', it: [
    { mk: 'IA', t: 'Conector de IA (Claude)', d: 'MCP solo lectura · OAuth 2.0', st: 'on' },
    { mk: 'GP', t: 'ChatGPT', d: 'Conector MCP oficial', st: 'soon' },
    { mk: 'GM', t: 'Gemini', d: 'Conector MCP oficial', st: 'soon' },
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
    title: 'Lazarillo | ERP gastronómico: costo por plato y precios',
    desc: 'ERP gastronómico argentino: se conecta con tu POS y te muestra el costo real de cada plato, a cuánto venderlo y qué te queda. Hecho por gastronómicos.',
    h1: 'Tu POS te dice cuánto vendiste. Lazarillo hace que te rinda.',
    p: [
      'Se apoya en el sistema que ya tenés y convierte los números de tu negocio en decisiones claras que todo tu equipo ve, entiende y ejecuta —todos los días.',
      'Lo primero que falla en un equipo es la comunicación. Lazarillo convierte el corazón de tu restaurante —su menú y su ingeniería— en información clara para toda tu operación.',
    ],
    secciones: [
      ['Ninguna eficiencia compensa un precio mal puesto.', 'Para saber si un plato es rentable, primero tenés que conocer su costo y tenerlo actualizado todos los días. Sin esa información, el precio lo ponés a ojo y, por más eficiente que seas, podés perder mucho.'],
      ['', 'Muchos no saben cuánto les cuesta cada plato, y el precio queda puesto por lo que cobra el mercado. Lazarillo te muestra el costo real de cada uno y a cuánto te conviene venderlo según tu realidad, no la del vecino.'],
      ['Se apoya en el sistema que ya tenés.', 'No cambiás tu POS ni cargás dos veces: Lazarillo lee lo que ya registrás y lo convierte en decisiones.'],
      ['Conectá tu IA a los números reales de tu negocio.', 'Conectá Claude (y próximamente ChatGPT y Gemini) en modo solo lectura por OAuth 2.0: tu IA cruza ventas, food cost, compras, gastos y RRHH con los mismos números de Lazarillo.'],
    ],
  },
  funcionalidades: {
    title: 'Funcionalidades: food cost, ingeniería de menú y recetas',
    desc: 'Food cost, ingeniería de menú, recetas con costo real, precios, compras, conciliación, tableros de cocina y turnos, conectados entre sí en Lazarillo.',
    h1: 'Todo tu restaurante, en un solo lugar.',
    p: ['De gastronómicos para gastronómicos: cada módulo nace de un problema que tuvimos en nuestro propio restaurante.'],
  },
  asesoria: {
    title: 'Asesoría gastronómica para restaurantes | Lazarillo',
    desc: 'Asesores gastronómicos que van a tu local: diagnóstico, plan de trabajo orientado a resultados y, después, seguís solo con tu Lazarillo.',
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
      title: 'Cuánto aumentar los precios de tu restaurante · Lazarillo',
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
  // Guías (Diego 15/12/2026): una por búsqueda real del dueño gastronómico. Las que todavía no tienen
  // slug se listan como «Próximamente». Cada una lleva a su calculadora y muestra con qué áreas conecta.
  guias: [
    {
      slug: 'como-ser-mas-rentable', t: '¿Cómo ser más rentable en mi restaurante?',
      title: 'Cómo ser más rentable en tu restaurante: 6 pasos · Lazarillo',
      desc: 'Seis pasos para que tu restaurante gane más sin vender más: costo real de cada plato, precio bien puesto, menú ordenado, personal y cobros bajo control.',
      intro: 'Ser rentable no es vender más: es que te quede más de lo que vendés. Estos son los seis pasos que más mueven el resultado de un restaurante, en el orden en que conviene hacerlos.',
      calc: 'precio-de-un-plato',
      secciones: [
        ['Primero, mirá qué te queda', [
          'De cada $ 100 que vendés, una parte se va en mercadería, otra en sueldos, otra en gastos fijos (alquiler, servicios, impuestos) y lo que sobra es tu resultado. Por ejemplo, si se van 30 en mercadería, 30 en sueldos y 25 en gastos fijos, te quedan 15. Si no sabés tus números, ese es el primer trabajo.',
        ]],
        ['1. Conocé el costo real de cada plato', [
          'Sin el costo de cada plato, el precio lo ponés a ojo. El costo sale de la receta: cuánto usás de cada ingrediente, a qué precio lo compraste la última vez y cuánto perdés en la limpieza o la cocción (la merma). Si cargás el precio de la factura sin la merma, el costo te da más bajo de lo que es.',
        ]],
        ['2. Poné bien el precio', [
          'Un plato sano deja la mercadería entre el 20 y el 30 % de su precio de venta (el food cost). Por arriba del 30 %, el precio quedó corto o la receta se encareció. El precio se calcula desde tu costo, no copiando lo que cobra el vecino: él tiene otros costos.',
          'Ninguna eficiencia compensa un precio mal puesto: podés ahorrar en todo lo demás y perderlo en cada plato que vendés.',
        ]],
        ['3. Ordená el menú', [
          'Cruzá lo que más se vende con lo que más margen deja (ingeniería de menú). Los platos que se venden y dejan margen se muestran primero; los que se venden mucho y dejan poco se revisan (precio, porción o receta); los que dejan margen y se venden poco se empujan; y los que no hacen ninguna de las dos cosas, se sacan.',
        ]],
        ['4. Medí tu inflación, no la del INDEC', [
          'Tus costos no suben como el índice general: suben según lo que vos comprás, tus sueldos y tus gastos. Medí cuánto subieron de verdad y ajustá la carta con ese número, no con el que sale en las noticias.',
        ]],
        ['5. Armá los turnos según la demanda', [
          'El personal es el otro gran costo. Armá los cronogramas mirando qué días y en qué horarios vendés más, y sabé cuánto te cuesta abrir cada jornada. Un turno de más un día flojo se come el margen de toda la noche.',
        ]],
        ['6. Controlá que lo vendido llegue', [
          'Entre las comisiones, las retenciones y los cobros que no se acreditan, una parte de lo que vendiste nunca llega a tu cuenta. Cruzá cada venta del POS con lo que entró al banco y a Mercado Pago, aunque sea una vez por semana.',
        ]],
      ],
      cierre: 'Cada uno de estos pasos se apoya en el otro: el costo del plato sale de tus compras, el precio de tu costo, los turnos de tus ventas. En Lazarillo están conectados, y cuando algo se mueve —sube un insumo, cae un día— lo ves en el plato y en el resultado.',
    },
    {
      slug: 'como-bajar-costos', t: '¿Cómo bajar mis costos?',
      title: 'Cómo bajar los costos de tu restaurante · Lazarillo',
      desc: 'Dónde se van los costos de un restaurante y cómo bajarlos sin tocar la calidad: compras, merma, porciones, turnos, abonos y comisiones de cobro.',
      intro: 'Bajar costos no es comprar lo más barato ni achicar las porciones: es dejar de perder plata donde no se ve. Primero se mide, después se corta.',
      calc: 'costo-con-merma',
      secciones: [
        ['No se baja lo que no se mide', [
          'Los tres grandes costos de un restaurante son la mercadería, el personal y los gastos fijos. Antes de cortar, sabé cuánto pesa cada uno sobre lo que vendés y cómo viene cambiando mes a mes. Así sabés por dónde empezar.',
        ]],
        ['Mercadería: compras, merma y porciones', [
          'Compará el precio de cada insumo entre proveedores y contra tu última compra: las subas chicas y seguidas son las que más se escapan.',
          'Medí la merma: pesá el insumo como llega y otra vez listo para usar. Si de 10 kg de carne te quedan 7,5, cada kilo que usás te cuesta un 33 % más que lo que dice la factura. Entrenar al equipo en la limpieza baja ese número.',
          'Estandarizá las porciones con fichas de receta: un plato que sale con 20 gramos de más todos los días es una fuga que nadie ve.',
        ]],
        ['Personal: turnos según la demanda', [
          'Armá los turnos mirando las ventas de cada día y horario. Las horas extra y los turnos de más los días flojos son el costo de personal más fácil de bajar, y no tocan la calidad del servicio.',
        ]],
        ['Gastos fijos: abonos y comisiones', [
          'Revisá uno por uno los abonos y servicios: sistemas, seguros, alarmas, mantenimientos. Muchos se renuevan solos con aumento.',
          'Mirá lo que te cuesta cobrar: las comisiones y retenciones de Mercado Pago, las tarjetas y las apps de delivery son un costo más, y cambian según el medio de cobro y el plazo de acreditación.',
        ]],
        ['Lo que no conviene tocar', [
          'Achicar porciones o cambiar a un insumo peor baja el costo un mes y las ventas para siempre. Lo que conviene bajar es el desperdicio, no lo que el cliente ve en el plato.',
        ]],
      ],
      cierre: 'En Lazarillo las compras actualizan solas el costo de cada receta, la merma queda guardada en cada insumo, los turnos se arman con las ventas y la conciliación te muestra lo que te cuesta cobrar. Cuando un costo se mueve, ves qué platos toca.',
    },
    {
      slug: 'como-aumentar-ventas', t: '¿Cómo aumentar mis ventas?',
      title: 'Cómo aumentar las ventas de tu restaurante · Lazarillo',
      desc: 'Más clientes, ticket promedio más alto y que vuelvan: cómo aumentar las ventas de tu restaurante sin regalar el margen en promociones.',
      intro: 'Las ventas de un restaurante son tres números multiplicados: cuántos clientes vienen, cuánto gasta cada uno y cada cuánto vuelven. Mover cualquiera de los tres sube la venta; mover los tres, mucho más.',
      calc: 'precio-de-un-plato',
      secciones: [
        ['Más clientes: llenar los días flojos', [
          'Mirá tus ventas por día y por horario: casi siempre hay franjas vacías. Ahí conviene una propuesta puntual (un menú del día, un evento, una promo de ese horario) antes que una promoción para todos los días.',
          'Que te encuentren: el perfil de Google con fotos y horarios al día, y redes con lo que de verdad más se vende. El delivery suma clientes, pero calculá la comisión de cada app antes de sumarte a sus promociones.',
        ]],
        ['Más por cliente: el ticket promedio', [
          'Un menú ordenado vende más: los platos que más margen dejan, primero y bien mostrados. Los combos con bebida o postre suben el ticket si están armados con platos de buen margen.',
          'El equipo vende: una sugerencia de bebida o de postre en el momento justo sube el ticket sin bajar ningún precio.',
        ]],
        ['Que vuelvan: la misma calidad siempre', [
          'El cliente vuelve cuando el plato sale igual que la vez anterior. Recetas estándar, fichas a la vista en la cocina y tiempos controlados hacen más por las ventas que cualquier promoción.',
        ]],
        ['Ojo con las promociones', [
          'Vender más no siempre es ganar más. Un 2x1 sobre un plato con 30 % de food cost lo lleva al 60 %: tenés que vender mucho más para quedarte con lo mismo. Antes de lanzar una promo, calculá el costo del plato y lo que te deja.',
        ]],
      ],
      cierre: 'En Lazarillo las ventas del POS se cruzan con el costo de cada plato: ves qué se vende, qué deja margen y qué días están flojos, y los turnos se arman con esa misma demanda. Vender más y ganar más pasan a ser lo mismo.',
    },
    { t: 'Cómo calcular el costo de un plato', calc: 'precio-de-un-plato' },
    { t: 'Qué es el food cost y cuánto debería dar', calc: 'precio-de-un-plato' },
    { t: 'Merma: qué es y cómo medirla', calc: 'costo-con-merma' },
    { t: 'Ingeniería de menú: qué platos empujar y cuáles revisar' },
  ],
};

// Marca registrada (Diego 15/12/2026): título del INPI, marca mixta LAZARILLO, clase 9 de Niza,
// concedida el 01/04/2025, vence el 01/04/2035. Va en el pie de la web, en los datos para Google y en llms.txt.
export const MARCA = {
  titular: 'Diego Sebastián Albo',
  registro: '3.667.919',
  texto: 'Lazarillo® es marca registrada de Diego Sebastián Albo (INPI, registro N.º 3.667.919).',
};

// Páginas por integración (Diego 15/12/2026, SEO): /integraciones/<slug>. Lo que dice cada una sale de lo
// que hace hoy el conector en el back (services/maxi*, fudoService, fudoMaestros, cucinaService,
// mercadopago*). Si cambia un conector, se actualiza acá.
const HACES_POS = [
  // La primera va destacada a todo el ancho (Diego 15/12/2026: «faltaría lo de resultados económicos»).
  ['Cuánto te quedó en el mes', 'Tus ventas del POS, la mercadería, los sueldos y los gastos en un solo resultado: conocés tus ganancias de verdad, mes a mes y por sucursal.'],
  ['El costo real de cada plato', 'Tus recetas con el último precio de compra y la merma de cada insumo: sabés cuánto te cuesta cada plato que vendiste.'],
  ['Tu food cost del mes', 'Lo que vendiste en el POS contra lo que compraste, por mes y por sucursal.'],
  ['Precios que rinden', 'A cuánto vender cada plato para quedar en tu objetivo de food cost, y qué platos se salieron de la franja.'],
  ['Ingeniería de menú', 'Qué se vende y qué deja margen, con tus ventas reales: qué empujar y qué revisar.'],
  ['Conciliación', 'Cada venta cruzada con lo que entró a Mercado Pago y al banco, con comisiones y retenciones.'],
  ['Turnos según la demanda', 'Los cronogramas del personal armados con las ventas de cada día.'],
];
const FAQ_POS = (pos) => [
  [`¿Tengo que dejar de usar ${pos}?`, `No. Seguís cobrando y vendiendo con ${pos} como siempre: Lazarillo se apoya en él.`],
  [`¿Lazarillo cambia algo en ${pos}?`, `No. La integración solo lee: nada sale de Lazarillo hacia ${pos}.`],
  ['¿Qué pasa con lo que edito en Lazarillo?', 'Lo que cambiás en Lazarillo (un nombre, un rubro, un precio) no se pisa con lo que viene del POS.'],
  ['¿Quién lo configura?', 'Nuestro equipo hace la implementación, sin costo, y te acompaña hasta que todo funciona.'],
];
export const INTEGRACIONES_PAG = {
  titulo: 'Integraciones',
  bajada: 'Lazarillo se apoya en el sistema que ya usás: lee tus ventas, tus cobros y tus compras, y los convierte en costos, precios y resultados.',
  impl: 'La implementación no es un problema: te la hacemos nosotros, sin costo.',
  cierre: 'La implementación la hace nuestro equipo, sin costo. Pedí una demo y probalo 90 días gratis.',
  paginas: [
    {
      slug: 'maxirest', nombre: 'MaxiRest', mk: 'MX',
      title: 'MaxiRest + Lazarillo: costo por plato y food cost · Lazarillo',
      desc: 'Conectá MaxiRest con Lazarillo: tus ventas, compras, recetas e insumos se traen solos y ves el costo real de cada plato, tu food cost y qué te queda.',
      h1: 'MaxiRest te dice cuánto vendiste. Con Lazarillo sabés cuánto te quedó.',
      bajada: 'Lazarillo trae solo lo que ya cargás en MaxiRest y le suma lo que el POS no te muestra: el costo de cada plato, tu food cost, tus precios y tu resultado.',
      conecta: 'Por la API de MaxiRest. Se actualiza solo, todos los días.',
      trae: ['Ventas por artículo y por día, de cada sucursal', 'Compras a proveedores', 'Artículos, insumos y recetas', 'Listas de precios', 'Salidas de stock sin venta (consumo interno y pases entre sucursales)', 'Cupones de tarjeta y Mercado Pago, para conciliar cada venta con su cobro'],
      haces: HACES_POS,
      faq: FAQ_POS('MaxiRest'),
    },
    {
      slug: 'fudo', nombre: 'Fudo', mk: 'FU',
      title: 'Fudo + Lazarillo: costo por plato y food cost · Lazarillo',
      desc: 'Conectá Fudo con Lazarillo por su API oficial: tus ventas llegan solas todas las noches y ves el costo real de cada plato, tu food cost y qué te queda.',
      h1: 'Fudo te dice cuánto vendiste. Con Lazarillo sabés cuánto te quedó.',
      bajada: 'Lazarillo se conecta con Fudo por su API oficial y le suma lo que el POS no te muestra: el costo de cada plato, tu food cost, tus precios y tu resultado.',
      conecta: 'Por la API oficial de Fudo: cargás las claves de la API una vez y listo. No hay que instalar nada ni dejar una compu prendida.',
      trae: ['Ventas por artículo y por día, con los descuentos repartidos entre los platos', 'Los últimos tres meses al conectar, y después todas las noches', 'Si seguís cargando en Fudo artículos, insumos, recetas o compras, también los trae (elegís qué)'],
      haces: HACES_POS,
      faq: FAQ_POS('Fudo'),
    },
    {
      slug: 'cucina-go', nombre: 'Cucina Go', mk: 'CG',
      title: 'Cucina Go + Lazarillo: costo por plato y food cost · Lazarillo',
      desc: 'Conectá Cucina Go con Lazarillo: tus ventas, cubiertos y carta llegan solos y ves el costo real de cada plato, tu food cost y qué te queda.',
      h1: 'Cucina Go te dice cuánto vendiste. Con Lazarillo sabés cuánto te quedó.',
      bajada: 'Lazarillo lee tus ventas de Cucina Go y les suma el costo de cada plato, tu food cost, tus precios y tu resultado.',
      conecta: 'Con la API Key de tu empresa o sucursal de Cucina Go (Servicios › Configuración › Empresas). No hay que instalar nada.',
      trae: ['Ventas por día y por medio de cobro, de las cajas cerradas', 'Cubiertos de cada día', 'La carta: artículos con su familia y subfamilia', 'Ventas por artículo'],
      nota: 'Cucina Go no comparte compras ni insumos: esos se cargan en Lazarillo una sola vez y desde ahí alimentan las recetas.',
      haces: HACES_POS,
      faq: FAQ_POS('Cucina Go'),
    },
    {
      slug: 'mercado-pago', nombre: 'Mercado Pago', mk: 'MP',
      title: 'Mercado Pago + Lazarillo: conciliación y comisiones · Lazarillo',
      desc: 'Conectá Mercado Pago con Lazarillo: cada cobro se cruza con tus ventas y ves cuánto te cuesta cobrar en comisiones e impuestos, todos los días.',
      h1: 'Cuánto te cuesta cobrar, y que cada venta tenga su cobro.',
      bajada: 'Lazarillo trae todos tus movimientos de Mercado Pago y los cruza con las ventas de tu POS: ves qué se acreditó, qué falta y cuánto se fue en comisiones e impuestos.',
      conecta: 'Con el botón «Conectar»: autorizás a Lazarillo desde Mercado Pago, sin claves ni planillas. Después se actualiza solo todos los días.',
      trae: ['Cobros, con su medio de pago y quién te pagó (transferencias y QR)', 'Comisiones, retenciones e impuestos de cada cobro', 'Devoluciones, contracargos y retiros', 'Pagos hechos desde la cuenta', 'Todo el historial hacia atrás, la primera vez'],
      haces: [
        ['Cuánto te quedó en el mes', 'Lo que de verdad cobraste, con las comisiones e impuestos ya descontados, entra solo en tu resultado: conocés tus ganancias reales.'],
        ['Lo que te cuesta cobrar', 'Comisiones e impuestos sumados y en % de lo cobrado, por medio de cobro.'],
        ['Conciliación con tus ventas', 'Cada venta del POS cruzada con su cobro (con MaxiRest, por número de cupón), y lo que falta acreditar a la vista.'],
        ['Cobros por cliente', 'Las transferencias con el nombre de quien pagó, para la cuenta corriente de tus clientes.'],
      ],
      faq: [
        ['¿Lazarillo puede mover mi plata?', 'No. Lazarillo solo lee los movimientos de tu cuenta.'],
        ['¿Tengo que bajar reportes a mano?', 'No. Los movimientos se traen solos todos los días.'],
        ['¿Sirve si no uso MaxiRest?', 'Sí: la conciliación cruza tus cobros con las ventas de cualquier POS integrado.'],
        ['¿Quién lo configura?', 'Nuestro equipo hace la implementación, sin costo, y te acompaña hasta que todo funciona.'],
      ],
    },
    {
      slug: 'conector-ia', nombre: 'Conector de IA (Claude)', mk: 'IA', esConectorIa: true,
      title: 'Conectá tu IA a Lazarillo (Claude · MCP solo lectura) · Lazarillo',
      desc: 'Conectá Claude (y próximamente ChatGPT y Gemini) a tu negocio en Lazarillo por MCP y OAuth 2.0: solo lectura, mismos números de la app, cruzando ventas, food cost, compras, gastos y RRHH.',
      h1: 'Conectá tu IA a los números reales de tu negocio.',
      bajada: 'Con el Conector de IA de Lazarillo (estándar MCP · OAuth 2.0), le preguntás a Claude en lenguaje natural y cruza tus ventas, food cost, compras, gastos y RRHH — siempre en modo solo lectura.',
      conecta: 'Con login seguro OAuth 2.0 desde Claude (Directorio de conectores o Conector personalizado). El dueño tiene el permiso «Conectar IA» por defecto y decide a quién del equipo habilitárselo desde Mi equipo.',
      trae: [
        'Ventas por período y sucursal, con la proyección única de cierre del mes en curso',
        'Ranking de artículos más vendidos con unidades, facturación, participación y food cost',
        'Food cost, precio de venta, margen bruto e ingredientes de cada plato',
        'Margen bruto y cobertura de recetas por rubro',
        'Compras a proveedores con impuestos incluidos e insumos principales',
        'Gastos por rubro y concepto del Panel de Gestión (respeta el permiso de RRHH)',
        'Consultas libres en SQL de solo lectura sobre vistas seguras filtradas por tu negocio (nunca tablas crudas)',
      ],
      nota: 'Seguridad garantizada: 100 % solo lectura, aislamiento estricto por negocio, cada IA ve exactamente lo que su usuario ve en la app (sin RRHH no ve sueldos; Staff no ve plata) y se desconecta en un clic desde Mi equipo.',
      haces: [
        ['Cruza todas las áreas en una sola respuesta', 'La gran ventaja de Lazarillo es que tus ventas, recetas, compras, gastos y personal ya viven conectados: cuando le preguntás a tu IA, cruza todo con los mismos números exactos de la app.'],
        ['Detectás desvíos antes de cerrar el mes', 'Pedile qué rubros se salieron de tu food cost objetivo y cuánto impactan en la proyección de cierre.'],
        ['Negociás mejor con proveedores', 'Cruzá a qué proveedores les comprás más con qué platos de tu carta usan esos insumos.'],
        ['Control total del dueño', 'Vos decidís quién puede conectar su IA en Mi equipo, ves cuándo se usó cada sesión y cortás cualquier acceso al instante.'],
      ],
      ejemplos: [
        [
          'Ventas + Rentabilidad',
          '«¿Cuánto vendimos en lo que va del mes, cuál es la proyección de cierre y qué rubros tienen el food cost más alto?»',
          'Cruza ventas por sucursal, la proyección única del servidor y el margen bruto por rubro.',
        ],
        [
          'Compras + Recetas',
          '«¿A qué 5 proveedores les compramos más en los últimos 30 días y cuál es el food cost de nuestros 10 artículos más vendidos?»',
          'Conecta tus facturas de compra con el costo actualizado de las recetas y el ranking de ventas.',
        ],
        [
          'Gastos + Sucursales',
          '«Mostrame los gastos por rubro de este mes y comparalos con las ventas del mismo período en cada sucursal.»',
          'Usa el Panel de Gestión (filtrando sueldos si el usuario no tiene permiso de RRHH) junto a las ventas diarias.',
        ],
      ],
      faq: [
        ['¿La IA puede modificar, crear o borrar algo en Lazarillo o en mi POS?', 'No. El Conector de IA es 100 % de solo lectura en todas sus herramientas y corre con sesiones de base de datos de solo lectura.'],
        ['¿Otra persona o cliente puede ver los datos de mi negocio?', 'Nunca. Cada consulta se autentica por OAuth 2.0, valida el permiso «Conectar IA» en vivo y filtra estrictamente por los negocios y áreas que ese usuario ya ve en Lazarillo.'],
        ['¿Un empleado sin permiso de RRHH puede preguntarle sueldos a la IA?', 'No. Si el usuario no tiene permiso de RRHH, el rubro de gastos en personal se excluye automáticamente tanto en las funciones listas como en las vistas SQL seguras.'],
        ['¿Con qué IAs funciona?', 'Hoy está listo para Claude (Anthropic) vía el estándar oficial MCP + OAuth 2.0. El mismo servidor queda preparado para ChatGPT (OpenAI) y Gemini (Google) a medida que habilitan sus directorios en la región.'],
        ['¿Dónde veo la política de privacidad y el soporte?', 'Podés consultar nuestra Política de Privacidad en /privacidad y escribirnos por WhatsApp al +54 9 11 6398-9934.'],
      ],
    },
  ],
};

// Sección destacada en la home de lazarillo.com.ar (Etapa 3 #245):
// destaca que la IA cruza todas las áreas (ventas, food cost, compras, gastos y RRHH).
export const CONECTOR_IA_HOME = {
  kick: 'Nuevo · Conector de IA (MCP)',
  titulo: 'Conectá tu IA a los números reales de tu negocio.',
  bajada: 'Conectá Claude (y próximamente ChatGPT y Gemini) en modo solo lectura por OAuth 2.0: tu IA cruza ventas, food cost, compras, gastos y RRHH con los mismos números de Lazarillo.',
  badges: ['Claude (MCP) · Disponible', 'ChatGPT · Próximamente', 'Gemini · Próximamente', '100 % Solo lectura'],
  areas: [
    ['Ventas y proyección', 'Cuánto vendiste hoy, por sucursal y cómo cerrás el mes.'],
    ['Food cost y recetas', 'El costo real y margen de cada plato con tus compras actuales.'],
    ['Compras y proveedores', 'A quién le comprás más y qué insumos empujan tus costos.'],
    ['Gastos y RRHH', 'Resultados del mes respetando los permisos de cada usuario.'],
  ],
  ejemplos: [
    '«¿Cuánto vendimos este mes, cómo cerramos y qué rubros tienen el food cost más alto?»',
    '«¿A qué 5 proveedores les compramos más y qué platos de la carta usan esos insumos?»',
    '«Compará los gastos por rubro del mes contra las ventas proyectadas por sucursal.»',
  ],
};

// Política de privacidad y seguridad (requerida por el directorio de conectores de Claude/ChatGPT/Gemini).
export const PRIVACIDAD = {
  title: 'Política de Privacidad y Seguridad · Lazarillo',
  desc: 'Cómo protegemos los datos de tu negocio en Lazarillo y en el Conector de IA (MCP solo lectura con OAuth 2.0).',
  h1: 'Política de Privacidad y Seguridad de Datos',
  actualizada: 'Última actualización: diciembre de 2026',
  bajada: 'En Lazarillo tratamos los datos de tu negocio gastronómico con estricta confidencialidad, aislamiento por cliente y control total de permisos por parte del dueño.',
  secciones: [
    [
      '1. Qué datos procesa Lazarillo',
      [
        'Datos de cuenta y equipo: nombre, correo electrónico, rol asignado y permisos configurados por el dueño del negocio.',
        'Datos operativos y de gestión cargados o sincronizados por tu negocio: ventas de tu POS, catálogo de artículos, recetas, insumos, compras a proveedores, gastos, conciliaciones y cronogramas de personal.',
        'Registros técnicos de seguridad: historial de accesos, notificaciones del equipo y fecha de último uso de conexiones autorizadas.',
      ],
    ],
    [
      '2. Conector de IA (MCP · Claude, ChatGPT y Gemini)',
      [
        'Acceso 100 % de solo lectura: todas las herramientas del servidor MCP están marcadas como solo lectura y se ejecutan sin capacidad de crear, modificar ni eliminar registros en Lazarillo ni en ningún POS.',
        'Autenticación OAuth 2.0 con PKCE y control del dueño: solo los usuarios con el permiso «Conectar IA» habilitado por el dueño en Mi equipo pueden conectar una IA. El dueño puede revocar el permiso o desconectar cualquier sesión en un clic y el acceso se corta en el acto.',
        'Aislamiento por negocio y por rol: la IA ve únicamente los negocios y áreas que ese usuario ya puede ver en la app (por ejemplo, sin permiso de RRHH nunca accede a sueldos; Staff nunca ve montos ni costos). Las consultas libres corren únicamente sobre vistas filtradas por negocio, con usuario de base de datos de solo lectura, timeout y tope de filas — nunca sobre tablas crudas.',
      ],
    ],
    [
      '3. Qué NO hacemos con tus datos',
      [
        'No vendemos, alquilamos ni compartimos los datos de tu negocio con terceros con fines comerciales o publicitarios.',
        'No entrenamos modelos de inteligencia artificial propios ni de terceros con la información privada de tu negocio.',
        'Cuando usás el Conector de IA desde tu cuenta de Claude, ChatGPT o Gemini, solo se envía la respuesta puntual a la consulta que vos hacés, regida además por los términos de privacidad de tu propia cuenta en esa plataforma.',
      ],
    ],
    [
      '4. Seguridad, retención y derechos',
      [
        'Las comunicaciones viajan cifradas por HTTPS/TLS. Las credenciales de integraciones se guardan cifradas en el servidor y las claves del Conector de IA se almacenan únicamente como huella irreversible (SHA-256).',
        'Conservamos los datos mientras tu cuenta permanezca activa o según lo requerido para prestar el servicio. Podés solicitar acceso, rectificación o eliminación de tus datos en cualquier momento.',
      ],
    ],
    [
      '5. Contacto y soporte oficial',
      [
        'Titular del servicio: Diego Sebastián Albo — Lazarillo® (marca registrada INPI N.º 3.667.919, Argentina).',
        'Soporte directo por WhatsApp: +54 9 11 6398-9934 (https://wa.me/5491163989934).',
        'Web y asesoría: https://www.lazarillo.com.ar — https://www.lazarillo.com.ar/asesoria.',
      ],
    ],
  ],
};
