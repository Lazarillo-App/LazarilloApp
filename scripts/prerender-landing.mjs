// Prerender de la página pública para buscadores e IA (Diego 14/12/2026: ChatGPT no podía leer
// lazarillo.com.ar porque la home se arma con JavaScript).
// Después de `vite build`, escribe en dist/ el texto principal de cada pestaña dentro de #root:
//   /                → dist/index.html
//   /funcionalidades → dist/funcionalidades.html
//   /asesoria        → dist/asesoria.html
// Un robot que no corre JavaScript lee ese texto; una persona no lo ve, porque apenas carga la
// página se oculta (clase .js) y React lo reemplaza por la página de siempre.
// Los textos salen de src/componentes/landing-demos/textos.js, los mismos que usa la página.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { funcionalidades, integraciones, servicios, preguntas, COMANDAS, SEO, RECURSOS, MARCA, INTEGRACIONES_PAG, PRIVACIDAD } from '../src/componentes/landing-demos/textos.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(raiz, 'dist');
const SITIO = 'https://www.lazarillo.com.ar';
const base = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const li = (arr) => `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

// Aviso si una frase del SEO ya no está en la página (así no queda desactualizado sin que nadie lo note).
const fuente = fs.readFileSync(path.join(raiz, 'src/paginas/LazarilloLanding.jsx'), 'utf8').replace(/\s+/g, ' ');
for (const [k, v] of Object.entries(SEO)) {
  const frases = [v.h1, ...v.p, ...(v.secciones || []).flat()].filter(Boolean);
  for (const f of frases) {
    const trozo = f.slice(0, 18);
    if (!fuente.includes(trozo)) console.warn(`[prerender] «${trozo}…» (${k}) ya no está en LazarilloLanding.jsx: revisá SEO en textos.js`);
  }
}

const nav = `<nav><a href="/">El sistema</a> · <a href="/funcionalidades">Funcionalidades</a> · <a href="/integraciones">Integraciones</a> · <a href="/recursos">Recursos</a> · <a href="/asesoria">Asesoría</a> · <a href="/privacidad">Privacidad</a> · <a href="/llms.txt">Resumen para IA</a></nav>`;
const contacto = `<p>Contacto: <a href="https://wa.me/5491163989934">WhatsApp</a> · <a href="https://www.instagram.com/lazarillo.erp/">Instagram</a> · <a href="https://www.linkedin.com/company/lazarillo-erp/">LinkedIn</a></p><p>${esc(MARCA.texto)}</p>`;

const cuerpo = {
  sistema: () => {
    const v = SEO.sistema;
    return `<h1>${esc(v.h1)}</h1>${v.p.map((x) => `<p>${esc(x)}</p>`).join('')}`
      + v.secciones.map(([h, p]) => `${h ? `<h2>${esc(h)}</h2>` : ''}<p>${esc(p)}</p>`).join('')
      + `<h3>Integraciones</h3>${li(integraciones.flatMap((g) => g.it.map((i) => `${i.t}: ${i.d}${i.st === 'on' ? '' : ' (próximamente)'}`)))}`
      + `<h2>${esc(COMANDAS.t)}</h2><p>${esc(COMANDAS.d)}</p>`
      + `<h2>Qué hace</h2>${li(funcionalidades.flatMap((c) => c.it.filter((x) => !x[2]).map((x) => `${c.g}: ${x[1]}`)))}`;
  },
  funcionalidades: () => {
    const v = SEO.funcionalidades;
    return `<h1>${esc(v.h1)}</h1>${v.p.map((x) => `<p>${esc(x)}</p>`).join('')}`
      + funcionalidades.map((c) => `<h2>${esc(c.g)}</h2>${li(c.it.map((x) => x[1] + (x[2] ? ' (próximamente)' : '') + (x[3] ? `: ${x[3]}` : '')))}`).join('');
  },
  asesoria: () => {
    const v = SEO.asesoria;
    return `<h1>${esc(v.h1)}</h1>${v.p.map((x) => `<p>${esc(x)}</p>`).join('')}`
      + `<h2>Qué hacemos</h2>${li(servicios.map((x) => `${x.t}: ${x.d}`))}`
      + `<h2>Preguntas frecuentes</h2>${preguntas.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join('')}`;
  },
};

// Datos estructurados (JSON-LD): le dicen a Google en su idioma qué es Lazarillo. Las preguntas
// frecuentes van solo en Asesoría, que es donde se ven.
const ORG = {
  '@type': 'Organization', '@id': `${SITIO}/#org`, name: 'Lazarillo', url: `${SITIO}/`,
  logo: `${SITIO}/og-lazarillo.png`, sameAs: ['https://www.instagram.com/lazarillo.erp/', 'https://www.linkedin.com/company/lazarillo-erp/'],
  brand: { '@type': 'Brand', name: 'Lazarillo', logo: `${SITIO}/og-lazarillo.png` },
  founder: { '@type': 'Person', name: MARCA.titular },
  telephone: '+54 9 11 6398-9934',
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: '+54 9 11 6398-9934', url: 'https://wa.me/5491163989934', areaServed: 'AR', availableLanguage: 'es' },
};
const SOFTWARE = {
  '@type': 'SoftwareApplication', name: 'Lazarillo', applicationCategory: 'BusinessApplication',
  applicationSubCategory: 'ERP gastronómico', operatingSystem: 'Web', inLanguage: 'es-AR', url: `${SITIO}/`,
  description: SEO.sistema.desc, publisher: { '@id': `${SITIO}/#org` },
  featureList: funcionalidades.flatMap((c) => c.it.filter((x) => !x[2]).map((x) => x[1])).join(', '),
};
const FAQ = {
  '@type': 'FAQPage',
  mainEntity: preguntas.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })),
};
const LD = { sistema: [ORG, SOFTWARE], funcionalidades: [ORG, SOFTWARE], asesoria: [ORG, FAQ] };
const ldScript = (k) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': LD[k] }).replace(/</g, String.fromCharCode(92) + 'u003c')}</script>`;

// Recursos (Diego 15/12/2026): la portada y una página por herramienta, con su texto y su ejemplo.
SEO.recursos = { title: `${RECURSOS.titulo} · Lazarillo`, desc: RECURSOS.bajada, h1: RECURSOS.titulo, p: [RECURSOS.bajada] };
cuerpo.recursos = () => `<h1>${esc(RECURSOS.titulo)}</h1><p>${esc(RECURSOS.bajada)}</p><h2>Herramientas gratis</h2><ul>`
  + RECURSOS.herramientas.map((h) => `<li><a href="/recursos/${h.slug}">${esc(h.t)}</a>: ${esc(h.d)}</li>`).join('')
  + `</ul><h2>Guías</h2><ul>${RECURSOS.guias.map((g) => (g.slug ? `<li><a href="/recursos/${g.slug}">${esc(g.t)}</a></li>` : `<li>${esc(g.t)} (próximamente)</li>`)).join('')}</ul>`;
LD.recursos = [ORG];
for (const h of RECURSOS.herramientas) {
  const k = `recursos/${h.slug}`;
  SEO[k] = { title: h.title, desc: h.desc, h1: h.t, p: [h.d] };
  cuerpo[k] = () => `<h1>${esc(h.t)}</h1><p>${esc(h.d)}</p><h2>Cómo se calcula</h2>${h.explica.map((x) => `<p>${esc(x)}</p>`).join('')}<p>${esc(h.cierre)}</p>`
    + `<h2>Otras herramientas</h2><ul>${RECURSOS.herramientas.filter((x) => x !== h).map((x) => `<li><a href="/recursos/${x.slug}">${esc(x.t)}</a></li>`).join('')}</ul>`;
  LD[k] = [ORG, { '@type': 'WebApplication', name: h.t, url: `${SITIO}/${k}`, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'es-AR', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' }, description: h.desc, publisher: { '@id': `${SITIO}/#org` } }];
}

for (const g of RECURSOS.guias.filter((x) => x.slug)) {
  const k = `recursos/${g.slug}`;
  SEO[k] = { title: g.title, desc: g.desc, h1: g.t, p: [g.intro] };
  cuerpo[k] = () => `<article><h1>${esc(g.t)}</h1><p>${esc(g.intro)}</p>${g.secciones.map(([t, ps]) => `<h2>${esc(t)}</h2>${ps.map((x) => `<p>${esc(x)}</p>`).join('')}`).join('')}<p>${esc(g.cierre)}</p>`
    + (g.calc ? `<p><a href="/recursos/${g.calc}">Calculadora gratis: ${esc(RECURSOS.herramientas.find((x) => x.slug === g.calc).t)}</a></p>` : '') + '</article>';
  LD[k] = [ORG, { '@type': 'Article', headline: g.t, description: g.desc, inLanguage: 'es-AR', mainEntityOfPage: `${SITIO}/${k}`, image: `${SITIO}/og-lazarillo.png`, author: { '@id': `${SITIO}/#org` }, publisher: { '@id': `${SITIO}/#org` } }];
}

// Integraciones (Diego 15/12/2026): la portada y una página por sistema.
const IP = INTEGRACIONES_PAG;
SEO.integraciones = { title: 'Integraciones: MaxiRest, Fudo, Cucina Go y Mercado Pago · Lazarillo', desc: IP.bajada, h1: 'Se apoya en el sistema que ya usás.', p: [IP.bajada] };
cuerpo.integraciones = () => `<h1>Se apoya en el sistema que ya usás.</h1><p>${esc(IP.bajada)}</p><ul>${IP.paginas.map((x) => `<li><a href="/integraciones/${x.slug}">${esc(x.nombre)}</a>: ${esc(x.desc)}</li>`).join('')}</ul>`
  + `<h2>Todas las integraciones</h2>${li(integraciones.flatMap((g) => g.it.map((i) => `${i.t}: ${i.d}${i.st === 'on' ? '' : ' (próximamente)'}`)))}<p>${esc(IP.cierre)}</p>`;
LD.integraciones = [ORG];
for (const x of IP.paginas) {
  const k = `integraciones/${x.slug}`;
  SEO[k] = { title: x.title, desc: x.desc, h1: x.h1, p: [x.bajada] };
  cuerpo[k] = () => `<h1>${esc(x.h1)}</h1><p>${esc(x.bajada)}</p><h2>${esc(x.esConectorIa ? 'Qué puede consultar tu IA' : `Qué trae Lazarillo de ${x.nombre}`)}</h2>${li(x.trae)}`
    + `<h2>Cómo se conecta</h2><p>${esc(x.conecta)}</p><p>${esc(x.esConectorIa ? 'Solo lectura: tu IA consulta únicamente los datos autorizados y nunca modifica ni borra nada en Lazarillo ni en tu POS.' : `Solo lee: nada sale de Lazarillo hacia ${x.nombre}.`)}</p><p>${esc(IP.impl)}</p>${x.nota ? `<p>${esc(x.nota)}</p>` : ''}`
    + (Array.isArray(x.ejemplos) && x.ejemplos.length ? `<h2>Ejemplos de uso</h2>${x.ejemplos.map(([a, pr, ds]) => `<h3>${esc(a)}</h3><p>${esc(pr)}</p><p>${esc(ds)}</p>`).join('')}` : '')
    + `<h2>Qué hacés con eso en Lazarillo</h2>${x.haces.map(([t, d]) => `<h3>${esc(t)}</h3><p>${esc(d)}</p>`).join('')}`
    + `<h2>Preguntas frecuentes</h2>${x.faq.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join('')}<p>${esc(IP.cierre)}</p>`;
  LD[k] = [ORG, { '@type': 'FAQPage', mainEntity: x.faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })) }];
}

// Política de Privacidad (/privacidad, requerida para el directorio de conectores MCP #245).
SEO.privacidad = { title: PRIVACIDAD.title, desc: PRIVACIDAD.desc, h1: PRIVACIDAD.h1, p: [PRIVACIDAD.bajada] };
cuerpo.privacidad = () => `<h1>${esc(PRIVACIDAD.h1)}</h1><p>${esc(PRIVACIDAD.bajada)}</p><p>${esc(PRIVACIDAD.actualizada)}</p>`
  + PRIVACIDAD.secciones.map(([t, items]) => `<h2>${esc(t)}</h2>${li(items)}`).join('');
LD.privacidad = [ORG];

const RUTAS = [['sistema', '/', 'index.html'], ['funcionalidades', '/funcionalidades', 'funcionalidades.html'], ['asesoria', '/asesoria', 'asesoria.html'], ['privacidad', '/privacidad', 'privacidad.html'],
  ['integraciones', '/integraciones', 'integraciones.html'], ...IP.paginas.map((x) => [`integraciones/${x.slug}`, `/integraciones/${x.slug}`, `integraciones/${x.slug}.html`]),
  ['recursos', '/recursos', 'recursos.html'], ...[...RECURSOS.herramientas, ...RECURSOS.guias.filter((g) => g.slug)].map((h) => [`recursos/${h.slug}`, `/recursos/${h.slug}`, `recursos/${h.slug}.html`])];
for (const [k, url, archivo] of RUTAS) {
  const v = SEO[k];
  let html = base;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(v.title)}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(v.desc)}" />`);
  html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${SITIO}${url}" />`);
  html = html.replace('</head>', `<link rel="canonical" href="${SITIO}${url}" />\n<script>document.documentElement.classList.add('js')</script>\n<style>.js #prerender{display:none}</style>\n${ldScript(k)}\n</head>`);
  const root = html.match(/<div id="root">[\s\S]*?<\/div>(?=\s*<\/body>)/);
  if (!root) throw new Error('[prerender] no encontré <div id="root"> en dist/index.html');
  html = html.replace(root[0], `<div id="root"><main id="prerender">${nav}${cuerpo[k]()}${contacto}</main></div>`);
  fs.mkdirSync(path.dirname(path.join(dist, archivo)), { recursive: true });
  fs.writeFileSync(path.join(dist, archivo), html);
  console.log(`[prerender] ${url} → dist/${archivo}`);
}
