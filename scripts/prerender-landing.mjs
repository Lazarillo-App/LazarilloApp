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
import { funcionalidades, integraciones, servicios, preguntas, COMANDAS, SEO } from '../src/componentes/landing-demos/textos.js';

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

const nav = `<nav><a href="/">El sistema</a> · <a href="/funcionalidades">Funcionalidades</a> · <a href="/asesoria">Asesoría</a> · <a href="/llms.txt">Resumen para IA</a></nav>`;
const contacto = `<p>Contacto: <a href="https://wa.me/5491163989934">WhatsApp</a> · <a href="https://www.instagram.com/lazarillo.erp/">Instagram</a></p>`;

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
      + funcionalidades.map((c) => `<h2>${esc(c.g)}</h2>${li(c.it.map((x) => x[1] + (x[2] ? ' (próximamente)' : '')))}`).join('');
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
  logo: `${SITIO}/og-lazarillo.png`, sameAs: ['https://www.instagram.com/lazarillo.erp/'],
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', url: 'https://wa.me/5491163989934', areaServed: 'AR', availableLanguage: 'es' },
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

const RUTAS = [['sistema', '/', 'index.html'], ['funcionalidades', '/funcionalidades', 'funcionalidades.html'], ['asesoria', '/asesoria', 'asesoria.html']];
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
  fs.writeFileSync(path.join(dist, archivo), html);
  console.log(`[prerender] ${url} → dist/${archivo}`);
}
