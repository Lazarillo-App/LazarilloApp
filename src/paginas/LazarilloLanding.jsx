// LazarilloLanding.jsx — Adaptado para React Router
// Botón "Ingresar" navega a /login
// Botones de contacto abren un modal funcional

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';

import LOGO from '@/assets/brand/logo.png';
import { BASE } from '@/servicios/apiBase';
import DOG from '@/assets/brand/anthony.png';
import { LOGO_CB, LOGO_FC, LOGO_CO, LOGO_MG, LOGO_LL, COLOR_CB, COLOR_CO, COLOR_FC, COLOR_MG, TABLERO_EJEMPLO } from '@/componentes/landing-logos';
import { LOGO_RE } from '@/componentes/landing-demos/logo-renato';
import { IDS_LOGOS_FIJOS } from '@/componentes/landing-demos/logos-fijos';
import { funcionalidades, integraciones, servicios, preguntas, COMANDAS, MARCA, SEO, INTEGRACIONES_PAG, CONECTOR_IA_HOME } from '@/componentes/landing-demos/textos';
import Recursos from '@/paginas/landing/Recursos';
import Integraciones from '@/paginas/landing/Integraciones';
import Privacidad from '@/paginas/landing/Privacidad';

// Capturas de «Mirá cómo funciona»: pesan ~420 KB en base64, así que se piden
// recién cuando la sección se acerca a la pantalla y solo la pestaña que se ve.
// [cargar, ancho, alto] — el ancho/alto reserva el lugar mientras carga.
const DEMOS_IMG = {
  costos: [() => import('@/componentes/landing-demos/costos').then((m) => m.DEMO_COSTOS), 1000, 515],
  movil: [() => import('@/componentes/landing-demos/movil').then((m) => m.DEMO_MOVIL), 480, 972],
  clientes: [() => import('@/componentes/landing-demos/clientes').then((m) => m.DEMO_CLIENTES), 900, 446],
  cobros: [() => import('@/componentes/landing-demos/cobros').then((m) => m.DEMO_COBROS), 900, 480],
  cocina: [() => import('@/componentes/landing-demos/cocina').then((m) => m.DEMO_COCINA), 900, 296],
  conciliacion: [() => import('@/componentes/landing-demos/conciliacion').then((m) => m.DEMO_CONCILIACION), 900, 587],
  equipo: [() => import('@/componentes/landing-demos/equipo').then((m) => m.DEMO_EQUIPO), 1000, 443],
  resultados: [() => import('@/componentes/landing-demos/resultados').then((m) => m.DEMO_RESULTADOS), 900, 431],
  receta: [() => import('@/componentes/landing-demos/receta').then((m) => m.DEMO_RECETA), 1100, 716],
  movilmes: [() => import('@/componentes/landing-demos/movilmes').then((m) => m.DEMO_MOVIL_MES), 480, 652],
  movilnov: [() => import('@/componentes/landing-demos/movilnov').then((m) => m.DEMO_MOVIL_NOV), 480, 738],
  movilanual: [() => import('@/componentes/landing-demos/movilanual').then((m) => m.DEMO_MOVIL_ANUAL), 480, 652],
};

const css = `@import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Archivo:wght@300;400;500;600;700;900&display=swap');
*{margin:0;padding:0;box-sizing:border-box;}
:root{--navy:#12111F;--navy2:#1B1A2E;--ink:#15213E;--sky:#5BC2EA;--skydeep:#2492C8;--paper:#F2F4F7;--body:#3C4150;--line:rgba(21,33,62,.12);}
html{scroll-behavior:smooth;}
body{font-family:'Archivo',system-ui,-apple-system,sans-serif;color:var(--body);background:#fff;-webkit-font-smoothing:antialiased;line-height:1.5;}
.wrap{max-width:1120px;margin:0 auto;padding:0 28px;}
h1,h2,h3,.kick,.btn{font-family:'Sora',system-ui,sans-serif;}
.kick{font-size:13px;letter-spacing:3px;text-transform:uppercase;font-weight:600;color:var(--skydeep);}
.btn{display:inline-block;font-weight:600;font-size:16px;text-decoration:none;border-radius:50px;padding:14px 28px;transition:transform .15s ease, box-shadow .15s ease;cursor:pointer;border:none;font-family:'Sora',system-ui,sans-serif;}
.btn-sky{background:var(--sky);color:var(--ink);box-shadow:0 8px 24px rgba(91,194,234,.35);}
.btn-sky:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(91,194,234,.5);}
.btn-ghost{border:1.5px solid rgba(255,255,255,.4);color:#fff;background:transparent;}
.btn-ghost:hover{background:rgba(255,255,255,.08);}
nav{position:sticky;top:0;z-index:50;background:var(--navy);border-bottom:1px solid rgba(255,255,255,.08);box-shadow:0 6px 20px rgba(0,0,0,.18);}
nav .wrap{display:flex;align-items:center;justify-content:space-between;height:74px;}
nav img{height:40px;}
nav .btn-sky{padding:11px 22px;font-size:15px;}
.hero{background:var(--navy);color:#fff;padding:74px 0 90px;position:relative;overflow:hidden;}
.hero .wrap{display:grid;grid-template-columns:1.35fr .65fr;gap:30px;align-items:center;}
.hero h1{font-size:60px;line-height:1.07;letter-spacing:-1px;font-weight:700;margin:18px 0;}
.hero h1 span{color:var(--sky);}
.hero p{font-size:20px;color:rgba(255,255,255,.74);max-width:560px;font-weight:350;}
.hero .actions{margin-top:34px;display:flex;gap:14px;flex-wrap:wrap;}
.hero .dogwrap{display:flex;justify-content:center;}
.hero .dogwrap img{width:300px;filter:drop-shadow(0 20px 40px rgba(0,0,0,.4));}
.insight{background:var(--sky);color:var(--ink);}
.insight .wrap{padding:40px 28px;display:flex;gap:24px;align-items:center;}
.insight .q{font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:80px;line-height:.6;}
.insight p{font-size:22px;font-weight:450;}
.insight p b{font-weight:800;}
.palanca{background:var(--navy);color:#fff;}
/* Precio = Rentabilidad: verde del área (manual de marca, Diego 14/12/2026); rojo de alerta, que no es de ningún área. */
.palanca .wrap{padding:64px 28px;max-width:1040px;}
.palanca h2{font-family:'Sora',system-ui,sans-serif;font-size:36px;line-height:1.2;font-weight:800;margin:6px 0 12px;color:#fff;}
.palanca h2 span{color:#3DBE8B;}
.palanca .psub{color:rgba(255,255,255,.75);font-size:17px;line-height:1.5;margin:0 0 22px;max-width:760px;}
.pej{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;}
.pcol{border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;}
.pcol.bien{border-color:#3DBE8B;background:rgba(61,190,139,.07);}
.ptit{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:14px;color:rgba(255,255,255,.7);margin-bottom:8px;min-height:36px;}
.pcol.bien .ptit{color:#3DBE8B;}
.prow{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:4px 0;font-size:15px;color:rgba(255,255,255,.75);}
.prow b{font-family:'Sora',system-ui,sans-serif;font-weight:700;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap;}
.pcosto{display:flex;align-items:center;gap:10px;min-height:64px;border-top:1px solid rgba(255,255,255,.14);margin-top:8px;padding-top:12px;}
.pcosto b{font-family:'Sora',system-ui,sans-serif;font-size:30px;font-weight:800;color:#E5484D;white-space:nowrap;}
.pcol.bien .pcosto b{color:#3DBE8B;}
.pcosto span{font-size:13.5px;color:rgba(255,255,255,.7);line-height:1.3;}
.pgauge{position:relative;height:10px;border-radius:5px;background:rgba(255,255,255,.1);margin-top:12px;}
.pfranja{position:absolute;left:40%;width:20%;top:0;bottom:0;background:#3DBE8B;border-radius:2px;}
.pmarca{position:absolute;top:-5px;width:4px;height:20px;margin-left:-2px;border-radius:2px;background:#E5484D;}
.pcol.bien .pmarca{background:#3DBE8B;box-shadow:0 0 0 2px var(--navy);}
.pejes{display:flex;justify-content:space-between;font-size:11.5px;color:rgba(255,255,255,.45);margin-top:6px;}
.palanca .pnota{font-size:15.5px;line-height:1.5;color:rgba(255,255,255,.7);margin:22px 0 0;max-width:760px;}
.palanca .pcierre{font-size:19px;line-height:1.5;font-weight:600;margin:14px 0 0;color:#fff;max-width:760px;}
@media(max-width:900px){.pej{grid-template-columns:1fr;}.ptit{min-height:0;}}
@media(max-width:700px){.palanca .wrap{padding:44px 16px;}.palanca h2{font-size:26px;}.palanca .pcierre{font-size:17px;}}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:28px;}
.card .n{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:32px;color:var(--sky);}
.card h3{font-size:20px;color:var(--ink);margin:10px 0 8px;font-weight:650;line-height:1.2;}
.card p{font-size:15.5px;color:var(--body);}
.card .soon{color:var(--skydeep);font-weight:700;}
.diff{background:var(--navy);color:#fff;padding:72px 0;}
.diff .wrap{display:grid;grid-template-columns:1fr auto;gap:40px;align-items:center;}
.diff p{font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:38px;line-height:1.25;}
.diff p b{color:var(--sky);}
.diff .circle{width:230px;height:230px;border-radius:50%;background:#fff;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;}
.diff .circle img{width:215px;margin-bottom:-6px;}
.vision{padding:72px 0;background:var(--paper);text-align:center;}
.vision h2{font-size:34px;color:var(--ink);font-weight:700;margin:10px 0 14px;}
.vision p{font-size:18px;max-width:620px;margin:0 auto;}
.chips{margin-top:26px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;}
.chip{font-size:15px;font-weight:600;color:var(--ink);border:1px solid var(--line);border-radius:50px;padding:10px 22px;background:#fff;}
.ia{background:var(--navy);border-top:1px solid rgba(255,255,255,.08);padding:36px 0;}
.ia .wrap{display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;}
.ia h3{font-size:20px;font-weight:700;color:#fff;letter-spacing:-.2px;}
.ia h3 small{display:block;font-family:'Archivo',system-ui,sans-serif;font-size:14px;font-weight:400;color:rgba(255,255,255,.6);letter-spacing:0;margin-top:4px;}
.ia-l{display:flex;gap:10px;flex-wrap:wrap;}
.ia-l a{display:inline-flex;align-items:center;justify-content:center;height:44px;min-width:104px;padding:0 18px;border-radius:50px;background:transparent;border:1.5px solid rgba(255,255,255,.3);color:#fff;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:14px;text-decoration:none;transition:border-color .15s ease, transform .15s ease;}
.ia-l a:hover{border-color:var(--sky);color:var(--sky);transform:translateY(-2px);}
@media(max-width:700px){.ia .wrap{flex-direction:column;align-items:flex-start;}.ia-l{display:grid;grid-template-columns:repeat(3,1fr);width:100%;}.ia-l a{min-width:0;height:49px;padding:0 8px;}}
.cta{background:var(--navy);color:#fff;padding:80px 0;text-align:center;border-top:1px solid rgba(255,255,255,.08);}
.cta h2{font-size:42px;font-weight:700;letter-spacing:-.5px;margin-bottom:10px;}
.cta .tag{font-family:'Sora',system-ui,sans-serif;letter-spacing:3px;text-transform:uppercase;font-size:14px;color:var(--sky);font-weight:600;margin-top:18px;}
.cta .actions{margin-top:28px;display:flex;gap:14px;justify-content:center;flex-wrap:wrap;}
footer{background:#0C0B16;color:rgba(255,255,255,.6);padding:34px 0;}
footer .wrap{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;}
footer img{height:34px;}
footer .c span{color:var(--sky);font-weight:600;}
footer .c span.reg{color:rgba(255,255,255,.45);font-weight:400;font-size:12.5px;}
footer .c{font-size:14px;line-height:1.8;text-align:right;}
.navactions{display:flex;gap:10px;align-items:center;}
.marquee{background:var(--navy);overflow:hidden;padding:15px 0;border-top:1px solid rgba(255,255,255,.07);}
.marquee .track{display:flex;gap:14px;width:max-content;animation:mqx 36s linear infinite;}
.marquee:hover .track{animation-play-state:paused;}
@keyframes mqx{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.mchip{flex:none;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:14.5px;color:#fff;border:1px solid rgba(91,194,234,.5);border-radius:50px;padding:9px 20px;white-space:nowrap;}
.wa-float{position:fixed;right:24px;bottom:24px;width:62px;height:62px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 28px rgba(37,211,102,.45);z-index:999;transition:transform .15s ease;text-decoration:none;}
.wa-float:hover{transform:scale(1.08);}
.wa-float svg{width:34px;height:34px;}
/* Modal */
.modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:1000;padding:20px;}
.modal-box{background:#fff;border-radius:20px;padding:40px;max-width:480px;width:100%;position:relative;}
.modal-box h3{font-family:'Sora',system-ui,sans-serif;font-size:24px;font-weight:700;color:var(--ink);margin-bottom:8px;}
.modal-box p{font-size:15px;color:var(--body);margin-bottom:24px;}
.modal-close{position:absolute;top:16px;right:20px;background:none;border:none;font-size:22px;cursor:pointer;color:var(--body);line-height:1;}
.modal-field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px;}
.modal-field label{font-size:13px;font-weight:600;color:var(--ink);}
.modal-field input,.modal-field textarea{padding:12px 16px;border:1.5px solid var(--line);border-radius:10px;font-size:15px;font-family:'Archivo',system-ui,sans-serif;outline:none;transition:border-color .15s;}
.modal-field input:focus,.modal-field textarea:focus{border-color:var(--sky);}
.modal-field textarea{resize:vertical;min-height:90px;}
.modal-ok{background:var(--sky);color:var(--ink);border:none;border-radius:50px;padding:14px 32px;font-size:16px;font-weight:700;font-family:'Sora',system-ui,sans-serif;cursor:pointer;width:100%;margin-top:4px;transition:box-shadow .15s,transform .15s;}
.modal-ok:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(91,194,234,.5);}
.modal-ok:disabled{opacity:.6;cursor:not-allowed;transform:none;}
.prio{display:flex;flex-wrap:wrap;gap:8px;}
.prio button{font-family:'Archivo',system-ui,sans-serif;font-size:14px;font-weight:600;color:var(--ink);background:#fff;border:1.5px solid var(--line);border-radius:50px;padding:8px 14px;cursor:pointer;transition:border-color .15s,background .15s;}
.prio button:hover{border-color:var(--sky);}
.prio button.on{background:var(--sky);border-color:var(--sky);}
.modal-err{background:#fdecec;color:#b42318;border-radius:10px;padding:10px 14px;font-size:14px;margin-bottom:12px;}
.modal-box{max-height:92vh;overflow-y:auto;}
.modal-success{text-align:center;padding:20px 0;}
.modal-success .modal-check{font-size:48px;margin-bottom:12px;}
.modal-success h4{font-family:'Sora',system-ui,sans-serif;font-size:20px;font-weight:700;color:var(--ink);margin-bottom:8px;}
.modal-success p{font-size:15px;color:var(--body);}
.clientes{padding:80px 0;background:#fff;}
.clientes h2,.integra h2{font-size:38px;color:var(--ink);font-weight:700;letter-spacing:-.5px;margin:10px 0 12px;}
.clientes .sub,.integra .sub{font-size:18px;max-width:640px;margin-bottom:40px;}
.ccard{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;display:flex;flex-direction:column;gap:14px;box-shadow:0 10px 30px rgba(21,33,62,.06);}
.ccard .who{display:flex;align-items:center;gap:12px;}
.ccard .logo{width:46px;height:46px;border-radius:12px;background:var(--navy);color:#fff;display:flex;align-items:center;justify-content:center;font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:15px;flex:none;}
.ccard .nm{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:17px;color:var(--ink);line-height:1.2;}
.ccard .rb{font-size:13.5px;color:#7a8396;}
.ccard .big.txt{font-size:34px;letter-spacing:-.5px;line-height:1.1;}
.ccard .ck{font-family:'Sora',system-ui,sans-serif;font-size:12px;font-weight:700;letter-spacing:2px;color:var(--skydeep);text-transform:uppercase;margin-top:6px;}
.ccard .big{font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:46px;line-height:1;color:var(--skydeep);letter-spacing:-1px;margin-top:-4px;}
.ccard .lbl{font-size:16px;color:var(--body);}
.ccard q{display:block;font-size:15px;font-style:italic;color:var(--ink);border-top:1px solid var(--line);padding-top:14px;quotes:"“" "”";}
.ccard .by{font-size:13px;color:#7a8396;margin-top:-6px;}
.cgrid{grid-template-columns:repeat(4,1fr);gap:18px;}
.cgrid .ccard{padding:22px;}
.cgrid .who{flex-direction:column;align-items:flex-start;gap:10px;}
.cgrid .logo{height:40px!important;}
.cgrid .big{font-size:36px;min-height:58px;display:flex;align-items:flex-end;}
.cgrid .big.txt{font-size:24px;line-height:1.15;}
.cgrid .lbl{font-size:15px;}
.integra{padding:80px 0;background:var(--paper);}
.igrid{display:grid;grid-template-columns:1fr;gap:26px;}
.igrupo{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;}
.igrupo .fhead{grid-column:1/-1;}
.igrupo .icard{padding:14px 16px;gap:12px;}
.igrupo .icard .mk{width:42px;height:42px;border-radius:12px;font-size:14px;}
.icard .itx{flex:1;min-width:0;}
.igrupo .icard{min-height:96px;}
.igrupo .icard .st{margin-top:6px;}
.iotro{display:flex;width:100%;margin:26px 0 0;}
.integra .fhead{background:transparent;padding:0 2px 2px;margin-bottom:0;color:var(--skydeep);letter-spacing:1.5px;font-size:12px;}
.iotro{border-style:dashed;cursor:pointer;text-align:left;font:inherit;}
.iotro:hover{border-color:var(--sky);}
.icard.ilink{text-decoration:none;transition:box-shadow .15s,border-color .15s;}
.icard.ilink:hover{border-color:var(--sky);box-shadow:0 10px 24px rgba(21,33,62,.08);}
.icomanda{margin:22px 0 0;max-width:760px;font-size:16px;line-height:1.55;color:var(--body);}
.icomanda b{color:var(--ink);font-family:'Sora',system-ui,sans-serif;}
.iotro .mk{color:var(--skydeep);}
@media(max-width:1100px){.igrupo{grid-template-columns:repeat(2,1fr);}}
.icard{background:#fff;border:1px solid var(--line);border-radius:16px;padding:22px 24px;display:flex;align-items:center;gap:16px;}
.icard .mk{width:52px;height:52px;border-radius:14px;background:var(--paper);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-family:'Sora',system-ui,sans-serif;font-weight:800;color:var(--ink);font-size:16px;flex:none;}
.icard .t{font-family:'Sora',system-ui,sans-serif;font-weight:700;color:var(--ink);font-size:17px;line-height:1.2;}
.icard .d{font-size:14px;color:#7a8396;}
.icard .st{display:inline-block;margin-top:8px;flex:none;font-family:'Sora',system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;border-radius:50px;padding:4px 10px;white-space:nowrap;}
.st.on{background:rgba(52,211,153,.14);color:#12805a;}
.st.soon{background:rgba(91,194,234,.15);color:var(--skydeep);}
.integra .note{margin-top:22px;font-size:15px;color:var(--body);text-align:center;}
.integra .note a{color:var(--skydeep);font-weight:600;cursor:pointer;}
@media(max-width:1000px){.cgrid{grid-template-columns:repeat(2,1fr);}}
@media(max-width:820px){.cgrid{grid-template-columns:1fr;}.cgrid .big{min-height:0;}.igrupo{grid-template-columns:1fr;}.clientes h2,.integra h2{font-size:30px;}}
.relato{padding:90px 0;background:var(--paper);}
.relato h2{font-size:42px;color:var(--ink);font-weight:800;letter-spacing:-.8px;margin:10px 0 12px;line-height:1.1;}
.relato h2 span{color:var(--skydeep);}
.relato .sub{font-size:18px;margin-bottom:44px;}
.rgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;}
.rcard{background:#fff;border:1px solid var(--line);border-radius:20px;overflow:hidden;display:flex;flex-direction:column;transition:transform .2s,box-shadow .2s;}
.rcard:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(21,33,62,.12);}
.rvis{height:150px;background:var(--navy);position:relative;display:flex;align-items:center;justify-content:center;padding:18px 22px;color:#fff;font-family:'Sora',system-ui,sans-serif;}
.rtxt{padding:20px 22px 24px;}
.rtxt .k{font-family:'Sora',system-ui,sans-serif;font-size:12px;font-weight:700;letter-spacing:2px;color:var(--skydeep);text-transform:uppercase;}
.rtxt h3{font-family:'Sora',system-ui,sans-serif;font-size:19px;line-height:1.3;color:var(--ink);font-weight:700;margin-top:8px;}
.rtab{width:100%;height:100%;object-fit:cover;object-position:top center;border-radius:10px;background:#fff;display:block;}
.cal{display:flex;flex-direction:column;gap:4px;font-size:12px;}
.cal-h,.cal-r{display:grid;grid-template-columns:64px repeat(7,1fr);gap:4px;align-items:center;}
.cal-h span{text-align:center;color:rgba(255,255,255,.55);font-size:11px;}
.cal-t{color:rgba(255,255,255,.75);}
.cal-c{height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;}
.asesores{background:var(--navy);color:#fff;padding:90px 0;}
.asesores h2,.asesores h1{font-size:38px;font-weight:800;letter-spacing:-.8px;line-height:1.15;margin:10px 0 14px;max-width:1000px;}
.asesores h2 span,.asesores h1 span{color:var(--sky);}
.asesores .sub{font-size:18px;color:rgba(255,255,255,.72);max-width:760px;}
.pasos{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin:40px 0 44px;}
.paso{display:flex;gap:14px;align-items:flex-start;border-top:2px solid rgba(91,194,234,.35);padding-top:16px;}
.paso-n{font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:28px;color:var(--sky);line-height:1;}
.paso b{font-family:'Sora',system-ui,sans-serif;font-size:17px;}
.paso p{font-size:15px;color:rgba(255,255,255,.65);margin-top:4px;}
.agrid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;}
.acard{background:var(--navy2);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:28px;display:flex;flex-direction:column;align-items:flex-start;gap:4px;transition:border-color .2s,transform .2s;}
.acard:hover{border-color:rgba(91,194,234,.6);transform:translateY(-4px);}
.aini{width:64px;height:64px;border-radius:50%;background:var(--sky);color:var(--navy);display:flex;align-items:center;justify-content:center;font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:22px;margin-bottom:12px;}
.anm{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:20px;}
.arol{font-size:15px;color:rgba(255,255,255,.8);}
.aexp{font-size:14px;color:rgba(255,255,255,.55);margin-bottom:16px;}
.aesp{margin-top:auto;font-family:'Sora',system-ui,sans-serif;font-size:12.5px;font-weight:700;color:var(--sky);border:1px solid rgba(91,194,234,.45);border-radius:50px;padding:6px 14px;}
.navtabs{display:flex;gap:30px;margin-left:44px;margin-right:auto;}
.navtabs a{font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:15.5px;color:#c8d2e0;text-decoration:none;padding:8px 0;transition:color .15s,box-shadow .15s;}
.navtabs a:hover{color:#fff;}
.navtabs a.on{color:#fff;box-shadow:inset 0 -2px 0 var(--sky);}
.btn-link{background:none;border:0;color:#c8d2e0;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:15px;padding:10px 6px;cursor:pointer;}
.btn-link:hover{color:#fff;}
.ases-top{padding:74px 0 56px;}
.ases-top h2,.ases-top h1{font-size:60px;line-height:1.07;letter-spacing:-1px;font-weight:700;margin:18px 0;}
.ases-top .sub{font-size:20px;font-weight:350;color:rgba(255,255,255,.74);}
.d-corta{display:none;}
.demo{padding:80px 0;background:var(--paper);}
.demo h2,.funcs h2{font-size:38px;color:var(--ink);font-weight:800;letter-spacing:-.8px;margin:10px 0 24px;}
.dtabs{display:flex;gap:8px;margin-bottom:22px;flex-wrap:wrap;}
.dtabs button{height:44px;padding:0 20px;border-radius:50px;border:1px solid var(--line);background:#fff;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:15px;color:var(--ink);cursor:pointer;}
.dtabs button.on{background:var(--ink);color:#fff;border-color:var(--ink);}
.dbody{display:grid;grid-template-columns:1fr 330px;gap:28px;align-items:start;}
.dshot{position:relative;border-radius:14px;overflow:hidden;box-shadow:0 18px 50px rgba(21,33,62,.18);border:1px solid var(--line);background:#fff;}
.dshot img{display:block;width:100%;height:auto;}
.dshot .dcarga{width:100%;background:linear-gradient(100deg,#f3f6f9 30%,#e9eff4 50%,#f3f6f9 70%);background-size:200% 100%;animation:dcarga 1.2s linear infinite;}
@keyframes dcarga{to{background-position:-200% 0;}}
.dshot img.dfoto{position:absolute;object-fit:cover;border-radius:6%;box-shadow:0 2px 8px rgba(21,33,62,.18);}
.ncaja{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;box-shadow:0 18px 50px rgba(21,33,62,.12);}
.ntit{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;margin-bottom:10px;}
.ntit b{font-family:'Sora',system-ui,sans-serif;font-size:18px;color:var(--ink);}
.ntit span{font-size:13px;color:#8a93a3;}
.nchips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;}
.nchips button{height:34px;padding:0 12px;border-radius:50px;border:1px solid var(--line);background:#fff;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:13px;color:var(--ink);cursor:pointer;}
.nchips button em{font-style:normal;color:#8a93a3;margin-left:4px;}
.nchips button.on{background:var(--paper);border-color:var(--ink);}
.ngrid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;}
.npag{margin-left:auto;display:flex;align-items:center;gap:6px;}
.npag span{font-size:12.5px;color:#8a93a3;margin-right:4px;white-space:nowrap;}
.npag button{width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:#fff;font-size:18px;line-height:1;color:var(--ink);cursor:pointer;}
.npag button:disabled{opacity:.35;cursor:default;}
.nlz{height:120px;background:var(--navy);display:flex;align-items:center;justify-content:center;}
.ncard .nlz img{height:96px;width:auto;object-fit:contain;background:none;}
.ncard{border:1px solid var(--line);border-top:4px solid;border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column;}
.ncard img{width:100%;height:120px;object-fit:cover;display:block;background:var(--paper);}
.nbody{padding:12px 14px 14px;display:flex;flex-direction:column;flex:1;}
.ntag{font-family:'Sora',system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;margin-bottom:4px;}
.ncard h4{font-family:'Sora',system-ui,sans-serif;font-size:16px;line-height:1.25;color:var(--ink);margin:0 0 6px;}
.ncard p{font-size:13px;line-height:1.4;margin:0 0 4px;color:#5a6476;}
.ncard p.l1{color:var(--ink);font-weight:600;}
.nacc{margin-top:auto;align-self:flex-start;margin-top:10px;background:var(--ink);color:#fff;border-radius:8px;padding:8px 14px;font-family:'Sora',system-ui,sans-serif;font-size:13px;font-weight:600;}
@media(max-width:560px){.ngrid{grid-template-columns:1fr;}}
.antes{margin-top:56px;}
.agrid2{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:18px;}
.acol{border-radius:18px;padding:30px 32px;}
.acol p{font-family:'Sora',system-ui,sans-serif;font-size:21px;line-height:1.45;font-weight:500;margin:0;}
.a0{background:#fff;border:1px solid var(--line);}
.a0 p{color:#7a8396;}
.a1{background:var(--navy);}
.a1 p{color:#fff;}
.a1 p b{color:var(--sky);}
.alab{font-family:'Sora',system-ui,sans-serif;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:12px;color:#8a93a3;}
.a1 .alab{color:var(--sky);}
.afirma{margin-top:18px;font-size:15px;font-weight:600;color:var(--skydeep);}
@media(max-width:820px){.agrid2{grid-template-columns:1fr;}.acol{padding:22px;}.acol p{font-size:17px;}.antes{margin-top:40px;}}
.dsubs{display:flex;gap:6px;margin:-8px 0 20px;flex-wrap:wrap;}
.dsubs button{height:36px;padding:0 14px;border-radius:10px;border:0;background:transparent;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:14px;color:#7a8396;cursor:pointer;}
.dsubs button.on{background:rgba(91,194,234,.16);color:var(--skydeep);}
.dsubs button:hover{color:var(--ink);}
.dshot.movil .dpin{width:22px;height:22px;font-size:11px;}
.dshot.movil{max-width:300px;margin:0 auto;border:10px solid var(--navy);border-radius:34px;box-shadow:0 22px 50px rgba(21,33,62,.28);}
.dpin{position:absolute;width:26px;height:26px;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #fff;background:var(--sky);color:var(--ink);font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);transition:transform .15s;}
.dpin.on{background:var(--ink);color:#fff;transform:translate(-50%,-50%) scale(1.18);box-shadow:0 0 0 6px rgba(91,194,234,.45);}
.dpasos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.dpasos li{display:flex;gap:12px;padding:12px 14px;border-radius:12px;cursor:pointer;border:1px solid transparent;transition:background .15s;}
.dpasos li.on{background:#fff;border-color:var(--line);box-shadow:0 6px 18px rgba(21,33,62,.08);}
.dpasos .n{flex:none;width:26px;height:26px;border-radius:50%;background:var(--sky);color:var(--ink);font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;font-family:'Sora',system-ui,sans-serif;}
.dpasos li.on .n{background:var(--ink);color:#fff;}
.dpasos b{font-family:'Sora',system-ui,sans-serif;font-size:15.5px;color:var(--ink);display:block;margin-bottom:3px;}
.dpasos p{font-size:14px;line-height:1.45;margin:0;}
.dpasos .dnota{cursor:default;align-items:center;font-size:12.5px;color:#8a93a3;padding-top:4px;}
.dpasos .dnota img{width:30px;height:auto;}
.funcs{padding:80px 0;background:#fff;}
.fgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;align-items:stretch;}
.fcol{padding:18px 18px 20px;border:1px solid var(--line);border-radius:16px;background:#fff;}
.funcs-top{padding-bottom:64px;}
.dpasos .dmas{cursor:default;padding-top:0;}
.dpasos .dmas a{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:15px;color:var(--skydeep);text-decoration:none;}
.navsel{display:none;position:relative;margin-right:auto;}
.navsel>button{height:44px;display:flex;align-items:center;gap:8px;background:none;border:0;color:#fff;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:14px;cursor:pointer;padding:0 4px;white-space:nowrap;}
.navsel .ham{font-size:18px;color:var(--sky);}
.navsel-menu{position:absolute;top:50px;left:0;min-width:200px;background:var(--navy2);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:6px;box-shadow:0 14px 34px rgba(0,0,0,.35);display:flex;flex-direction:column;}
.navsel-menu a{display:flex;align-items:center;min-height:44px;padding:0 14px;border-radius:8px;color:#c8d2e0;text-decoration:none;font-family:'Sora',system-ui,sans-serif;font-weight:600;font-size:15px;}
.navsel-menu a.on{color:#fff;background:rgba(91,194,234,.16);}
.fhead{background:var(--paper);border-radius:12px;padding:12px 16px;font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:13px;letter-spacing:.5px;text-transform:uppercase;color:var(--ink);margin-bottom:12px;}
.fcol ul{list-style:none;margin:0;padding:0;}
.fcol li{display:grid;grid-template-columns:26px 1fr;column-gap:10px;align-items:center;min-height:44px;font-size:15px;color:var(--ink);padding:4px 0;}
.fcol li .fic{width:26px;text-align:center;font-size:18px;}
.fcol li{align-items:start;padding:8px 0;border-top:1px solid var(--line);} .fcol li:first-child{border-top:none;}
.fcol li .ft{font-weight:600;line-height:1.35;padding-top:2px;}
.fcol li .fd{grid-column:2;font-size:13.5px;line-height:1.45;color:var(--body);margin-top:3px;}
.fcol li.pronto .fd{color:#9aa2b3;}
.fcol li.pronto{color:#8a93a3;}
.fcol li.pronto .fic{filter:grayscale(1);opacity:.6;}
.fcol li em{font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--skydeep);background:rgba(91,194,234,.15);border-radius:20px;padding:2px 8px;grid-column:2;justify-self:start;margin-top:2px;}
.ases-top .sub .solo{display:block;margin-top:14px;font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:24px;color:var(--sky);letter-spacing:-.3px;}
.ases-top .pasos{margin-bottom:0;}
.equipo{padding-top:70px;border-top:1px solid rgba(255,255,255,.06);}
.equipo h2{margin-bottom:30px!important;}
.servicios{padding:60px 0 72px;background:var(--paper);}
.servicios h2,.faq h2{font-size:38px;color:var(--ink);font-weight:700;letter-spacing:-.5px;margin:10px 0 36px;}
.sgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;}
.scard{background:#fff;border:1px solid var(--line);border-radius:18px;padding:26px;}
.sic{font-size:28px;width:52px;height:52px;border-radius:14px;background:rgba(91,194,234,.15);display:flex;align-items:center;justify-content:center;}
.scard h3{font-family:'Sora',system-ui,sans-serif;font-size:19px;color:var(--ink);margin:16px 0 6px;}
.scard p{font-size:15.5px;}
.faq{padding:80px 0;background:#fff;}
.faq-l{max-width:820px;}
.faq details{border-bottom:1px solid var(--line);padding:18px 0;}
.faq summary{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:18px;color:var(--ink);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;}
.faq summary::-webkit-details-marker{display:none;}
.faq summary::after{content:'+';color:var(--skydeep);font-size:24px;line-height:1;}
.faq details[open] summary::after{content:'–';}
.faq details p{margin-top:10px;font-size:16px;max-width:720px;}
.puente{background:var(--navy2);color:#fff;padding:56px 0;}
.cia-sec{background:linear-gradient(180deg,#101a32 0%,#15213e 100%);color:#fff;padding:84px 0;}
.cia-sec h2{font-size:38px;font-weight:800;letter-spacing:-.8px;line-height:1.15;margin:10px 0 14px;max-width:860px;color:#fff;}
.cia-sec h2 span{color:var(--sky);}
.cia-sec .sub{font-size:18px;color:rgba(255,255,255,.78);max-width:760px;margin:0 0 22px;}
.cia-badges{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:28px;}
.cia-badges span{font-family:'Sora',system-ui,sans-serif;font-size:12.5px;font-weight:700;padding:6px 14px;border-radius:50px;background:rgba(91,194,234,.14);color:var(--sky);border:1px solid rgba(91,194,234,.35);}
.cia-badges span.ok{background:rgba(61,190,139,.16);color:#6ee7b7;border-color:rgba(61,190,139,.4);}
.cia-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:22px;align-items:stretch;}
.cia-areas{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
.cia-area{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:18px;}
.cia-area b{display:block;font-family:'Sora',system-ui,sans-serif;font-size:15.5px;color:#fff;margin-bottom:6px;}
.cia-area p{margin:0;font-size:14.5px;line-height:1.45;color:rgba(255,255,255,.72);}
.cia-box{background:rgba(255,255,255,.06);border:1px solid rgba(91,194,234,.3);border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:12px;}
.cia-box .ck{font-family:'Sora',system-ui,sans-serif;font-size:11.5px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--sky);}
.cia-q{background:rgba(16,26,50,.75);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:12px 14px;font-size:14.5px;line-height:1.45;color:rgba(255,255,255,.92);}
.cia-acts{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:26px;}
@media(max-width:900px){.cia-grid,.cia-areas{grid-template-columns:1fr;}.cia-sec h2{font-size:30px;}}
.puente .wrap{display:flex;align-items:center;justify-content:space-between;gap:30px;}
.puente h3{font-family:'Sora',system-ui,sans-serif;font-size:30px;margin:8px 0 6px;}
.puente p{color:rgba(255,255,255,.7);font-size:17px;max-width:620px;}
.puente .btn{white-space:nowrap;text-decoration:none;}
.principios{padding:64px 0 72px;background:#fff;}
.principios h2{font-size:34px;color:var(--ink);font-weight:700;letter-spacing:-.5px;margin:10px 0 30px;max-width:820px;}
.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;}
.pcard{border-left:3px solid var(--sky);padding:6px 0 6px 18px;}
.pcard h3{font-family:'Sora',system-ui,sans-serif;font-size:17px;color:var(--ink);margin-bottom:6px;}
.pcard p{font-size:15px;}
.pcita{margin:36px 0 0;font-family:'Sora',system-ui,sans-serif;font-size:22px;font-weight:600;color:var(--ink);line-height:1.4;max-width:820px;}
.pcita span{display:block;margin-top:8px;font-size:14px;font-weight:600;color:var(--skydeep);}
.vlbl{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:rgba(255,255,255,.55);font-weight:600;}
.vchip{display:inline-flex;align-items:center;gap:6px;border-radius:50px;padding:7px 13px;font-size:13.5px;font-weight:700;}
.vrow{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;font-size:13.5px;}
.vbar{height:9px;border-radius:5px;background:var(--sky);}
.marca{background:var(--navy);padding:46px 0 50px;overflow:hidden;}
.marca .t{text-align:center;font-family:'Sora',system-ui,sans-serif;font-size:13px;letter-spacing:4px;text-transform:uppercase;color:var(--sky);font-weight:600;margin-bottom:26px;}
.marca .track{display:flex;gap:80px;width:max-content;animation:mqx 28s linear infinite;align-items:center;}
.marca:hover .track{animation-play-state:paused;}
.marca .lgm{display:flex;flex-direction:column;align-items:center;gap:10px;flex:none;transition:transform .2s;}
.marca .lgm:hover{transform:translateY(-4px) scale(1.04);}
.marca .lgm img{height:56px;width:auto;display:block;opacity:.7;transition:opacity .2s;}
.marca .lgm:hover img{opacity:1;}
.marca .lgm span{font-family:'Sora',system-ui,sans-serif;font-size:12.5px;font-weight:600;color:rgba(255,255,255,.6);letter-spacing:.5px;white-space:nowrap;}
@media(max-width:1000px){.sgrid,.pgrid{grid-template-columns:repeat(2,1fr);}}
@media(max-width:820px){.brd{display:none;}nav .wrap{height:56px;gap:12px;}nav img{height:28px;}.navtabs{margin:0 auto 0 4px;gap:14px;align-self:stretch;}.navtabs a{font-size:13.5px;display:flex;align-items:center;padding:0;white-space:nowrap;}.navactions{gap:8px;}.btn-link{font-size:13.5px;padding:6px 2px;min-height:44px;}.d-larga{display:none;}.d-corta{display:inline;}.navactions .btn-sky{position:relative;}.navactions .btn-sky::after{content:'';position:absolute;inset:-6px 0;}.sgrid,.pgrid{grid-template-columns:1fr;}.servicios h2,.faq h2,.principios h2{font-size:28px;}.pcita{font-size:18px;}.puente .wrap{flex-direction:column;align-items:flex-start;}.puente h3{font-size:24px;}.pasos,.agrid{grid-template-columns:1fr;}.asesores h2{font-size:30px;}.rgrid{grid-template-columns:1fr;}.relato h2{font-size:32px;}}
@media(max-width:820px){
  .hero .wrap{grid-template-columns:1fr;} .hero .dogwrap{display:none;}
  .hero h1{font-size:42px;} .grid{grid-template-columns:1fr;} .navactions .btn{padding:8px 14px;font-size:13px;white-space:nowrap;}
  .diff .wrap{grid-template-columns:1fr;} .diff .circle{display:none;}
  .insight .wrap{flex-direction:column;align-items:flex-start;gap:10px;}
  .diff p{font-size:28px;} .cta h2{font-size:30px;} .hero h1,.ases-top h2,.ases-top h1{font-size:32px;} .dbody{grid-template-columns:1fr;} .fgrid{grid-template-columns:1fr 1fr;} .navtabs{display:none!important;} .navsel{display:block;} .demo h2,.funcs h2{font-size:28px;} .dpin{width:24px;height:24px;font-size:11px;border-width:1.5px;} .dtabs{flex-wrap:nowrap;overflow-x:auto;margin-right:-16px;padding-right:16px;scrollbar-width:none;} .dtabs button{flex:none;padding:0 16px;font-size:14px;} .ases-top .sub{font-size:17px;} .ases-top .sub .solo{font-size:20px;}
}
@media(max-width:560px){.fgrid{grid-template-columns:1fr;}}
/* Revisión general (07/12/2026): mismo título y mismo aire en todas las secciones. */
.relato h2,.demo h2,.clientes h2,.integra h2,.funcs h2,.servicios h2,.faq h2,.principios h2,.vision h2{font-size:38px;font-weight:800;letter-spacing:-.8px;line-height:1.12;}
.relato,.demo,.clientes,.integra,.vision,.faq,.servicios,.principios{padding-top:88px;padding-bottom:88px;}
.demo{background:#fff;}
section[id]{scroll-margin-top:84px;}
footer .flinks{display:flex;gap:22px;flex-wrap:wrap;}
footer .flinks a{color:rgba(255,255,255,.75);text-decoration:none;font-size:14px;font-weight:600;}
footer .flinks a:hover{color:var(--sky);}
.rail{display:none;}
@media(min-width:1600px){.lz,.rail{zoom:1.1;} nav .wrap{max-width:1232px;height:80px;} nav img{height:44px;} .navtabs a,.btn-link{font-size:17px;} nav .btn-sky{font-size:16px;padding:12px 24px;}
 .rail{display:flex;flex-direction:column;gap:2px;position:fixed;left:20px;top:50%;transform:translateY(-50%);z-index:40;width:130px;border-left:2px solid var(--line);}
 .rail a{font-family:'Sora',system-ui,sans-serif;font-size:13px;font-weight:600;color:#8a93a3;text-decoration:none;padding:7px 0 7px 14px;margin-left:-2px;border-left:2px solid transparent;transition:color .15s,border-color .15s;}
 .rail a:hover{color:var(--ink);}
 .rail a.on{color:var(--skydeep);border-left-color:var(--sky);}}
@media(min-width:1880px){.lz,.rail{zoom:1.22;} nav .wrap{max-width:1366px;height:88px;} nav img{height:48px;} .navtabs{gap:36px;} .navtabs a,.btn-link{font-size:18px;} nav .btn-sky{font-size:17px;padding:13px 26px;}}
@media(max-width:820px){.relato h2,.demo h2,.clientes h2,.integra h2,.funcs h2,.servicios h2,.faq h2,.principios h2,.vision h2{font-size:30px;}.relato,.demo,.clientes,.integra,.vision,.faq,.servicios,.principios{padding-top:60px;padding-bottom:60px;}footer .wrap{flex-direction:column;align-items:flex-start;}footer .c{text-align:left;}}
@media(max-width:380px){.hero h1,.ases-top h2,.ases-top h1{font-size:30px;} nav .wrap{gap:8px;} .navsel>button{font-size:13px;gap:6px;} .btn-link{font-size:13px;}}`;

const marqueeChips = [
  "Costos reales por plato", "Política de precios que se sostiene", "Ingeniería de menú",
  "Tableros para cada equipo", "Precios claros para el cliente", "Lanzamientos sin caos",
  "Decisiones con datos", "Un equipo interdependiente", "Trazabilidad", "Digitaliza tu gestión",
];



// Clientes: un número real por cliente (verificar y pedir permiso antes de publicar).
// En las tarjetas, el logo a color.
const logosColor = { 'Container Bar': COLOR_CB, 'Comercio': COLOR_CO, 'MigaGO': COLOR_MG, 'Container FC': COLOR_FC };
const clientes = [
  { ini: 'CB', nm: 'Container Bar', rb: 'Bar · Ramos Mejía', k: 'Precios', big: '+6,6 pts', lbl: 'Su último aumento quedó por encima de lo que subió su canasta de costos, no del IPC.', q: '', by: '' },
  { ini: 'CO', nm: 'Comercio', rb: 'Buffet · Núñez', k: 'Menú', big: '49 de 199', lbl: 'productos hacen el 80% de sus ventas. Sabe en cuáles enfocarse y cuáles revisar.', q: '', by: '' },
  { ini: 'MG', nm: 'MigaGO', rb: 'Gastronomía', k: 'Costos', big: 'El alquiler, medido', txt: true, lbl: 'Le subió mucho el alquiler y sabe cuánto impacta en su canasta de costos.', q: '', by: '' },
  { ini: 'FC', nm: 'Container FC', rb: 'Canchas de fútbol · San Justo', k: 'Recetas', big: 'Cada plato, costeado', txt: true, lbl: 'Decidió empezar a vender comida y sabe cuánto le cuesta cada plato antes de ponerle precio.', q: '', by: '' },
]
// Logos de clientes en un solo tono (gris), sacados del perfil de cada negocio.
const logosClientes = [
  { nm: 'Container Bar', src: LOGO_CB },
  { nm: 'Container FC', src: LOGO_FC },
  { nm: 'Comercio', src: LOGO_CO },
  { nm: 'MigaGO', src: LOGO_MG },
  { nm: 'Llévalo Listo', src: LOGO_LL },
  { nm: 'Renato', src: LOGO_RE },
];

// «Ya lo usan» (Diego 07/12/2026): a los fijos se suman los negocios con logo aprobados en
// Panel super › Logos de la home (en testing, todos). Un fijo sale si su negocio quedó pausado u
// oculto. Mientras llega la lista (o si falla) se ven los fijos.
function BandaClientes() {
  const [extra, setExtra] = useState({ logos: [], ocultos: [] });
  useEffect(() => {
    let vivo = true;
    fetch(`${BASE}/public/landing/logos`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo && d?.ok) setExtra({ logos: d.logos || [], ocultos: d.ocultos || [] }); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  const ocultos = new Set(extra.ocultos);
  const fijos = new Set(Object.values(IDS_LOGOS_FIJOS).flat());
  const lista = [
    ...logosClientes.filter((l) => {
      const ids = IDS_LOGOS_FIJOS[l.nm] || [];
      return !ids.length || !ids.every((id) => ocultos.has(id));
    }),
    ...extra.logos.filter((l) => !fijos.has(l.id)).map((l) => ({ nm: l.nombre, src: l.logo })),
  ];
  return (
    <section className="marca">
      <div className="t">Ya lo usan</div>
      <div className="track" style={{ animationDuration: `${Math.max(28, lista.length * 5)}s` }}>
        {[...lista, ...lista, ...lista].map((l, i) => (
          <div className="lgm" key={i}><img src={l.src} alt={l.nm} loading="lazy" /><span>{l.nm}</span></div>
        ))}
      </div>
    </section>
  );
}

// «Mirá cómo funciona» (Diego 15/11/2026): las guías de Anthony de la app, contadas como beneficio,
// sobre capturas reales con números y nombres cambiados (no son datos de ningún cliente).
// x / y = dónde va cada punto, en % de la imagen.
// Sección «Ninguna eficiencia compensa un precio mal puesto».
// Espacio duro entre $ y el número (para que no se corte en dos renglones).
const NB = String.fromCharCode(160);
const PALANCA = [
  { t: 'Hoy', precio: '$' + NB + '15.000', merca: '$' + NB + '5.250', pct: 35, txt: 'Pasado del límite', tono: 'mal' },
  { t: 'Conseguís la carne 10 % más barata', precio: '$' + NB + '15.000', merca: '$' + NB + '4.725', pct: 31.5, txt: 'Mejora, pero sigue arriba', tono: 'mal' },
  { t: 'Ponés bien el precio', precio: '$' + NB + '19.500', merca: '$' + NB + '5.250', pct: 26.9, txt: 'Adentro, con aire', tono: 'bien' },
];
// «Las noticias de tu negocio» (Diego 07/12/2026): las del Inicio de la app, con fotos de ejemplo.
// Números cambiados; fotos de platos de un negocio cliente, sin su nombre.
// «Las noticias de tu negocio» (Diego 07–08/12/2026): Compras primero (lo que más le importa a un
// dueño), con foto; y las novedades de Lazarillo como en la app. De a 4, con flechas, como en el Inicio.
const CL = 'https://res.cloudinary.com/dswq8sjxr/image/upload/w_480,h_280,c_fill,q_auto,f_auto/';
const NOTICIAS = [
  { area: 'Compras', tag: 'Subió', color: '#2492C8', foto: 'https://images.unsplash.com/photo-1582284540020-8acbe03f4924?w=480&h=280&fit=crop&auto=format&q=70',
    t: 'Tomate subió 38 %', l1: '$ 2.310 → $ 3.190 el kilo', l2: 'Lo usan 12 recetas, entre ellas Festival de milanesas (#1 en ventas).', acc: 'Ver sus compras' },
  { area: 'Compras', tag: 'Subió', color: '#2492C8', foto: CL + 'v1796313770/lazarillo/recetas/3546/receta_1176_1796313770432_0.jpg',
    t: 'Ojo de bife subió 14 %', l1: '$ 14.900 → $ 16.990 el kilo', l2: 'Está en 3 de tus 20 platos que más venden. El costo del Ojo de bife al plato pasó del 31 % al 35 %.', acc: 'Ver sus compras' },
  { area: 'Compras', tag: 'Bajó', color: '#12805a', foto: CL + 'v1796313821/lazarillo/recetas/3125/receta_2838_1796313821668_0.jpg',
    t: 'Papa bajó 22 %', l1: '$ 1.150 → $ 900 el kilo', l2: 'Lo usan 9 recetas. Buen momento para sostener el precio de las papas y ganar margen.', acc: 'Ver sus compras' },
  { area: 'Compras', tag: 'Para revisar', color: '#d9a400', foto: CL + 'v1796313644/lazarillo/recetas/858/receta_5174_1796313644174_0.jpg',
    t: '¿El cheddar está bien cargado?', l1: 'Dos compras de $ 86.400: una de 12 kg y otra de 24 kg.', l2: 'Misma plata, el doble de cantidad. Si una está mal, el costo de tus recetas también.', acc: 'Ver las compras' },
  { area: 'Ventas', tag: '#2 en ventas', color: '#12805a', foto: CL + 'v1796313623/lazarillo/recetas/73/receta_4818_1796313622987_0.jpg',
    t: 'Bastones de muzza vendió 380 % más', l1: '24 unidades esta semana, contra 5 la anterior.', l2: 'Es uno de tus 20 artículos que más facturan.', acc: 'Ver el artículo' },
  { area: 'Recetas', tag: 'Para revisar', color: '#d9a400', foto: CL + 'v1796313760/lazarillo/recetas/1345/receta_6009_1796313760667_0.jpg',
    t: '¿Al Combo kids le falta algo?', l1: 'Cuesta el 11 % del precio; las otras 10 promociones, el 24 %.', l2: 'Puede faltarle un ingrediente o tener una cantidad baja.', acc: 'Abrir la receta' },
  { area: 'Recetas', tag: 'Para revisar', color: '#d9a400', foto: CL + 'v1796313548/lazarillo/recetas/369/receta_1828_1796313548019_0.jpg',
    t: '¿A la H. veggie le falta algo?', l1: 'Cuesta el 7 % del precio; las otras 10 hamburguesas, el 15 %.', l2: '10 de 11 llevan medallón; esta no. Si va, cargalo.', acc: 'Abrir la receta' },
  { area: 'Lazarillo', tag: 'Novedad', color: '#5BC2EA', lz: true,
    t: 'Lazarillo en tu celular, como una app', l1: 'Agregalo a la pantalla de inicio en 4 toques.', l2: 'Lo abrís directo, sin bajar nada.', acc: 'Ver cómo' },
  { area: 'Lazarillo', tag: 'Novedad', color: '#5BC2EA', lz: true,
    t: 'Cada factura te dice cuánto ganás', l1: 'La guía de compras, paso a paso.', l2: 'Qué cambia en tus recetas y en tu estado de resultados cuando cargás tus compras.', acc: 'Ver la guía' },
];
const POR_PAGINA = 4;

function Noticias() {
  const [area, setArea] = useState('Todas');
  const [desde, setDesde] = useState(0);
  const areas = ['Todas', ...new Set(NOTICIAS.map((n) => n.area))];
  const lista = area === 'Todas' ? NOTICIAS : NOTICIAS.filter((n) => n.area === area);
  const pagina = lista.slice(desde, desde + POR_PAGINA);
  const elegir = (a) => { setArea(a); setDesde(0); };
  return (
    <div className="ncaja">
      <div className="ntit">
        <b>Las noticias de tu negocio</b><span>esta semana</span>
        {lista.length > POR_PAGINA && (
          <div className="npag">
            <span>{desde + 1}–{Math.min(desde + POR_PAGINA, lista.length)} de {lista.length}</span>
            <button type="button" aria-label="Anteriores" disabled={desde === 0} onClick={() => setDesde(Math.max(0, desde - POR_PAGINA))}>‹</button>
            <button type="button" aria-label="Siguientes" disabled={desde + POR_PAGINA >= lista.length} onClick={() => setDesde(desde + POR_PAGINA)}>›</button>
          </div>
        )}
      </div>
      <div className="nchips">
        {areas.map((a) => (
          <button key={a} type="button" className={a === area ? 'on' : ''} onClick={() => elegir(a)}>
            {a} <em>{a === 'Todas' ? NOTICIAS.length : NOTICIAS.filter((n) => n.area === a).length}</em>
          </button>
        ))}
      </div>
      <div className="ngrid">
        {pagina.map((n) => (
          <article className="ncard" key={n.t} style={{ borderTopColor: n.color }}>
            {n.lz ? <div className="nlz"><img src={DOG} alt="" /></div> : <img src={n.foto} alt="" loading="lazy" />}
            <div className="nbody">
              <div className="ntag" style={{ color: n.lz ? '#2492C8' : n.color }}>{n.area} · {n.tag}</div>
              <h4>{n.t}</h4>
              <p className="l1">{n.l1}</p>
              <p>{n.l2}</p>
              <span className="nacc">{n.acc}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

const demos = [
  { id: 'noticias', tab: 'Noticias', noticias: true, nota: 'Salen solas de tus compras, ventas y recetas: nada se carga a mano.',
    pasos: [
      { t: 'Lo que cambió esta semana', d: 'Cada vez que entrás, Lazarillo mira tus compras, tus ventas y tus recetas y te avisa lo que se movió.' },
      { t: 'Solo con datos reales', d: 'Una suba sale de la mediana de tus compras, no de una sola factura. Sin historia suficiente, no avisa.' },
      { t: 'Por sector, con una acción', d: 'Compras, ventas, recetas: cada noticia te lleva directo a lo que tenés que mirar.' },
    ] },
  { id: 'costos', tab: 'Costos y precios', img: 'costos', alt: 'Tabla de artículos con costo, precio y costo % contra el objetivo',
    pasos: [
      { x: 48.5, y: 8, t: 'Cuánto te cuesta cada plato', d: 'Sale de su receta y se actualiza con cada compra. Debajo, el precio que necesitás para llegar a tu objetivo.' },
      { x: 70.0, y: 7, t: 'Qué parte del precio se va en mercadería', d: 'Contra tu objetivo, plato por plato. En rojo, lo que se pasó.' },
      { x: 85.5, y: 3.5, t: 'El precio nuevo, de un toque', d: 'Sugerencias de actualización de precios que podés tomar con un clic. También podés subir un % a todo un rubro, agrupación o menú.' },
    ] },
  { id: 'receta', tab: 'Recetas', img: 'receta', foto: { src: 'https://res.cloudinary.com/dswq8sjxr/image/upload/w_320,h_320,c_fill,q_auto,f_auto/v1796313561/lazarillo/recetas/475/receta_1839_1796313560796_0.jpg', left: 1.94, top: 1.73, width: 10.6, height: 16.29 }, alt: 'Modal de receta con foto, ingredientes, costo, % de costo y precio sugerido',
    pasos: [
      { x: 2, y: 37, t: 'Cada ingrediente con su costo', d: 'Se actualiza solo con la última compra de cada insumo, también los elaborados.' },
      { x: 2, y: 88, t: 'Cuánto te cuesta el plato', d: 'El costo total y qué parte del precio se va en mercadería, contra tu objetivo.' },
      { x: 41, y: 88, t: 'El precio que necesitás', d: 'El sugerido para llegar a tu objetivo, y lo que te queda por comensal.' },
      { x: 77, y: 19.5, t: 'Producto, promoción o servicio', d: 'Cada artículo con su receta, su ficha y su foto, en un solo lugar.' },
    ] },
  { id: 'resultados', tab: 'Resultados', img: 'resultados', alt: 'Estado de resultados con mix, canasta, proyección y gastos por rubro',
    pasos: [
      { x: 1.5, y: 9, t: 'Cómo cerraste el mes', d: 'Food cost, personal y el mix de los dos, contra el mes anterior.' },
      { x: 22, y: 9, t: 'Tu canasta, tu inflación', d: 'Cuánto subieron tus costos de verdad, no los del INDEC.' },
      { x: 38.5, y: 9, t: 'Cómo vas a cerrar', d: 'La proyección de ventas del mes, con lo real hasta hoy.' },
      { x: 1.5, y: 52, t: 'Cada gasto, contra lo de siempre', d: 'El estado de resultados por rubro y por mes: lo que se dispara se ve en color.' },
    ] },
  { id: 'movil', tab: 'En el celular', movil: true, nota: '100% web: lo abrís en el celular o en la compu, sin instalar nada.', vistas: [
      { sub: 'Inicio', img: 'movil', movil: true, alt: 'Tablero de resultados del dueño en el celular',
        nota: '100% web: lo abrís en el celular o en la compu, sin instalar nada.',
        pasos: [
          { x: 4, y: 22.5, t: 'Cómo vas a cerrar el mes', d: 'Ventas y gastos proyectados al cierre, con lo real hasta hoy.' },
          { x: 4, y: 42, t: 'Food cost, personal y mix', d: 'Contra el mes anterior, y cuánta plata es la diferencia.' },
          { x: 4, y: 80.5, t: 'Cada gasto, por rubro', d: 'Cuánto se lleva cada rubro de lo que vendés.' },
        ] },
    { sub: 'Mes a mes', img: 'movilmes', alt: 'Ventas de los últimos 6 meses en el celular, con el mes en curso proyectado',
      pasos: [
        { x: 4, y: 23, t: 'Tus ventas, mes a mes', d: 'En pesos, tickets o cubiertos; de 3 a 12 meses.' },
        { x: 88, y: 57, t: 'El mes en curso, proyectado', d: 'Lo rayado es lo que falta vender para el cierre, según cómo venís.' },
        { x: 4, y: 81, t: 'Contra tu promedio', d: 'La línea punteada es el promedio de los meses cerrados.' },
      ] },
    { sub: 'Noviembre año a año', img: 'movilnov', alt: 'Ventas de cada noviembre de los últimos 6 años en pesos de hoy',
      pasos: [
        { x: 4, y: 40, t: 'Elegís el mes', d: 'Por ejemplo noviembre: ves todos los noviembres de tu negocio.' },
        { x: 52, y: 57, t: 'Cada noviembre, año contra año', d: 'En pesos de hoy, ajustados por inflación: comparás de verdad.' },
        { x: 94, y: 69, t: 'Este año contra los anteriores', d: 'Y contra el promedio de los años cerrados.' },
      ] },
    { sub: 'Año contra año', img: 'movilanual', alt: 'Ventas acumuladas del año contra el mismo período de años anteriores',
      pasos: [
        { x: 4, y: 41, t: 'Lo que va del año', d: 'Del 1 de enero a hoy, contra el mismo período de cada año.' },
        { x: 94, y: 66, t: 'Cómo viene este año', d: 'Todo en pesos de hoy, para que la inflación no te engañe.' },
        { x: 4, y: 80, t: 'Contra el promedio', d: 'La línea punteada es el promedio de los años cerrados.' },
      ] },
  ] },
  { id: 'mp', tab: 'Mercado Pago', nota: 'Todo lo que pasa por Mercado Pago: quién te compra, cuánto te cuesta cobrar y si cada venta entró.', vistas: [
      { sub: 'Clientes', img: 'clientes', alt: 'Clientes que pagaron por Mercado Pago, con segmentos y días sin venir',
        pasos: [
          { x: 40.5, y: 12.8, t: 'Quién vuelve y quién no', d: 'Los que te pagan por Mercado Pago: cuántos repiten y su ticket promedio.' },
          { x: 20.5, y: 28.7, t: 'Clientes en riesgo', d: 'Frecuentes, nuevos, dormidos: sabés a quién llamar antes de perderlo.' },
          { x: 62.0, y: 35, t: 'Hace cuánto no vienen', d: 'Los días sin venir de cada uno. Exportás la lista para tus campañas.' },
        ] },
      { sub: 'Cobros', img: 'cobros', alt: 'Movimientos de Mercado Pago con comisiones, impuestos y neto',
        pasos: [
          { x: 16.5, y: 24.4, t: 'Lo que te cuesta cobrar', d: 'Las comisiones de Mercado Pago, por medio de cobro.' },
          { x: 31.5, y: 24.4, t: 'Impuestos y retenciones', d: 'Todo lo que te descuentan, sumado y en % de lo cobrado.' },
          { x: 74.3, y: 52.5, t: 'Cada cobro, chequeado', d: 'Importe, comisión, impuestos y neto de cada operación. Se trae solo todos los días.' },
        ] },
      { sub: 'Conciliación', img: 'conciliacion', alt: 'Conciliación de las ventas del POS con los cobros del banco',
        pasos: [
          { x: 2.5, y: 37.8, t: 'Tus ventas y tus cobros, lado a lado', d: 'Lo que vendiste en el POS de un lado y lo que entró al banco del otro.' },
          { x: 11, y: 43.3, t: 'Se concilian solos', d: 'Por cupón, por importe o por hora: Lazarillo cruza cada venta con su cobro.' },
          { x: 2.5, y: 22.9, t: 'Cuánto ya está chequeado', d: 'Los conciliados del período, con la diferencia de cada uno.' },
          { x: 81, y: 22.9, t: 'Lo que falta, a la vista', d: 'Lo pendiente de cada lado y la diferencia, para resolverlo a mano.' },
        ] },
  ] },
  { id: 'cocina', tab: 'Cocina', img: 'cocina', alt: 'Tablero de cocina en modo armar, con los platos y sus ingredientes por color',
    pasos: [
      { x: 83.0, y: 6.5, t: 'Elegís los platos', d: 'Con «+ Productos» armás la plaza: ensaladas, parrilla, postres.' },
      { x: 2.5, y: 37, t: 'Los ordenás arrastrando', d: 'Cada ingrediente con su cantidad, en el orden en que se arma el plato.' },
      { x: 18.0, y: 33, t: 'Colores que se ven de lejos', d: 'Tocás un color para cambiarlo: el equipo reconoce cada ingrediente de un vistazo.' },
      { x: 78.0, y: 6.5, t: 'Directo a la TV de la cocina', d: 'La vinculás a la TV y se actualiza sola.' },
    ] },
  { id: 'equipo', tab: 'Equipo', img: 'equipo', alt: 'Cronograma semanal del salón con turnos, horas y francos',
    pasos: [
      { x: 22.0, y: 26, t: 'La semana armada en minutos', d: 'Cada persona en su turno, con puesto, horario y feriados.' },
      { x: 72.5, y: 14.5, t: 'Días y horas de cada uno', d: 'En la semana y en el mes, para saber cuánto te cuesta abrir.' },
      { x: 88.0, y: 3, t: 'Directo al WhatsApp del equipo', d: 'Lo exportás como imagen y lo mandás. Sin planillas.' },
    ] },
];




// Cómo pensamos: del documento de valores que Diego usa con sus equipos.
const principios = [
  ['Tu cliente marca el rumbo', 'Hay dos formas de vender más: buscar clientes para tu producto o crear productos para tus clientes. Con Lazarillo ves cuál te conviene.'],
  ['Lo más importante es identificar el problema', 'Con Lazarillo miramos tus números reales: sin el diagnóstico correcto no hay solución adecuada.'],
  ['Lo primero que falla es la comunicación', 'Si quienes forman tu negocio, equipo o clientes, no están conectados a cada decisión, el resultado no va a ser el esperado. Lazarillo los conecta.'],
  ['Prevenir antes que curar', 'Ayudamos a que tu equipo cambie de a poco la mentalidad y esté preparado para lo peor, siempre.'],
  ['No afirmamos nada sin comprobarlo', 'Escuchamos todas las voces, validamos y decidimos en conjunto.'],
  ['Lo que no se mueve, se muere', 'Muchas propuestas se instalan y después nadie las supervisa ni las mantiene. Sin retroalimentación y sin gente involucrada en el objetivo, se apagan. Un sistema de trabajo que los una en el objetivo común es la solución.'],
];

// Asesores (Florencia se suma cuando confirme).
const asesores = [
  { ini: 'DA', nm: 'Diego Sebastián Albo', rol: 'Emprendedor desde la cuna', exp: 'Gastronómico hace una década', esp: 'Rentabilidad y manejo de equipos' },
  { ini: 'MG', nm: 'Martín Gil Herrera', rol: 'Empresario y chef ejecutivo', exp: 'Gastronómico hace más de tres décadas', esp: 'Finanzas y costos' },
  { ini: 'MV', nm: 'Mairene Villasmil', rol: 'Gastronómica operativa', exp: 'Programadora', esp: 'Implementaciones' },
];

const WA = "https://wa.me/5491163989934";

// «Preguntale a la IA qué es Lazarillo» (idea tomada de Yurest, 15/11/2026).
// Cada botón abre esa IA con la pregunta ya escrita. La pregunta nombra la web para que no
// lo confunda con el Lazarillo de Tormes; lo que contesta sale de lo que lee de lazarillo.com.ar
// (y de /llms.txt). Gemini no acepta la pregunta por link: va por el modo IA de Google.
const PREGUNTA_IA = 'Explicame qué es Lazarillo (www.lazarillo.com.ar), el ERP gastronómico argentino para restaurantes: qué hace, qué problemas le resuelve a un dueño de restaurante y para qué tipo de negocio sirve. Usá la información de www.lazarillo.com.ar y www.lazarillo.com.ar/llms.txt.';
const IAS = [
  ['ChatGPT', 'https://chatgpt.com/?q='],
  ['Claude', 'https://claude.ai/new?q='],
  ['Google IA', 'https://www.google.com/search?udm=50&q='],
  ['Perplexity', 'https://www.perplexity.ai/search?q='],
  ['Grok', 'https://grok.com/?q='],
].map(([nm, url]) => ({ nm, href: url + encodeURIComponent(PREGUNTA_IA) }));


// Prioridades para el pedido de demo (las mismas áreas del relato).
const PRIORIDADES = ['Costos y precios', 'Rentabilidad', 'Operación y equipo', 'Proveedores', 'Menú', 'Personal y turnos'];

// Modal de contacto: el pedido se guarda en el servidor y le llega por mail a los asesores.
function ComoFunciona() {
  const [tab, setTab] = useState(0);
  const [paso, setPaso] = useState(0);
  const [sub, setSub] = useState(0);
  const g = demos[tab];
  const d = g.vistas ? { ...g, ...g.vistas[sub] } : g;
  const secRef = useRef(null);
  const [cerca, setCerca] = useState(false);
  const [imgs, setImgs] = useState({});
  useEffect(() => {
    const el = secRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setCerca(true); return undefined; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setCerca(true); io.disconnect(); } }, { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const pedir = (k) => {
    if (!k || !DEMOS_IMG[k]) return;
    DEMOS_IMG[k][0]().then((src) => setImgs((p) => (p[k] ? p : { ...p, [k]: src }))).catch(() => {});
  };
  useEffect(() => { if (cerca) pedir(d.img); }, [cerca, d.img]);
  const previa = (x) => { if (cerca) { pedir(x.img); (x.vistas || []).forEach((v) => pedir(v.img)); } };
  const [anch, alto] = (DEMOS_IMG[d.img] || []).slice(1);
  return (
    <section className="demo" id="como-funciona" ref={secRef}>
      <div className="wrap">
        <div className="kick">Mirá cómo funciona</div>
        <h2>Lo que ves todos los días con Lazarillo.</h2>
        <div className="dtabs" role="tablist">
          {demos.map((x, i) => (
            <button key={x.id} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''} onMouseEnter={() => previa(x)} onFocus={() => previa(x)} onTouchStart={() => previa(x)} onClick={() => { setTab(i); setPaso(0); setSub(0); }}>{x.tab}</button>
          ))}
        </div>
        {g.vistas && (
          <div className="dsubs" role="tablist">
            {g.vistas.map((v, i) => (
              <button key={v.sub} role="tab" aria-selected={i === sub} className={i === sub ? 'on' : ''} onMouseEnter={() => previa(v)} onClick={() => { setSub(i); setPaso(0); }}>{v.sub}</button>
            ))}
          </div>
        )}
        <div className="dbody">
          {d.noticias ? <Noticias /> : (
          <div className={'dshot' + (d.movil ? ' movil' : '')}>
            {imgs[d.img]
              ? <img src={imgs[d.img]} alt={d.alt} width={anch} height={alto} />
              : <div className="dcarga" role="img" aria-label={d.alt} style={{ aspectRatio: anch + ' / ' + alto }} />}
            {d.foto && imgs[d.img] && <img className="dfoto" src={d.foto.src} alt="" loading="lazy" style={{ left: d.foto.left + '%', top: d.foto.top + '%', width: d.foto.width + '%', height: d.foto.height + '%' }} />}
            {d.pasos.map((p, i) => (
              <button key={i} className={'dpin' + (i === paso ? ' on' : '')} style={{ left: p.x + '%', top: p.y + '%' }} onClick={() => setPaso(i)} aria-label={p.t}>{i + 1}</button>
            ))}
          </div>
          )}
          <ol className="dpasos">
            {d.pasos.map((p, i) => (
              <li key={i} className={i === paso ? 'on' : ''} onMouseEnter={() => setPaso(i)} onClick={() => setPaso(i)}>
                <span className="n">{i + 1}</span><div><b>{p.t}</b><p>{p.d}</p></div>
              </li>
            ))}
            <li className="dnota"><img src={DOG} alt="" /> {d.nota ? <span>{d.nota}<br />Números y nombres de ejemplo.</span> : 'Números y nombres de ejemplo.'}</li>
            <li className="dmas"><Link to="/funcionalidades">Ver todas las funcionalidades →</Link></li>
          </ol>
        </div>
      </div>
    </section>
  );
}

function Funcionalidades() {
  return (
    <>
      <section className="asesores ases-top funcs-top">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>Funcionalidades</div>
          <h1>Todo tu restaurante,<br /><span>en un solo lugar.</span></h1>
          <p className="sub">De gastronómicos para gastronómicos: cada módulo nace de un problema que tuvimos en nuestro propio restaurante.</p>
        </div>
      </section>
      <section className="funcs" id="funcionalidades">
        <div className="wrap">
          <div className="fgrid">
            {funcionalidades.map((c) => (
              <div className="fcol" key={c.g}>
                <div className="fhead">{c.g}</div>
                <ul>
                  {c.it.map(([ic, t, pronto, d]) => (
                    <li key={t} className={pronto ? 'pronto' : ''}><span className="fic">{ic}</span><span className="ft">{t}</span>{pronto ? <em>Próximamente</em> : null}{d && <span className="fd">{d}</span>}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function ContactModal({ onClose }) {
  const [form, setForm] = useState({ nombre: '', restaurante: '', contacto: '', prioridad: '', mensaje: '', web: '' });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const r = await fetch(`${BASE}/public/demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) throw new Error(data.error || 'No pudimos enviar el pedido.');
      setSent(true);
    } catch (err) {
      setError(err.message || 'No pudimos enviar el pedido. Escribinos por WhatsApp.');
    } finally {
      setSending(false);
    }
  };

  const valid = form.nombre.trim().length >= 2 && form.restaurante.trim().length >= 2 && form.contacto.trim().length >= 6;

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <button className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
        {sent ? (
          <div className="modal-success">
            <div className="modal-check">✅</div>
            <h4>¡Listo! Te contactamos pronto.</h4>
            <p>Nos pondremos en contacto en menos de 24 h para mostrarte Lazarillo funcionando en tu restaurante.</p>
          </div>
        ) : (
          <>
            <h3>Pedí tu demo</h3>
            <p>Contanos de tu negocio y te mostramos Lazarillo funcionando sobre tu carta.</p>
            <form onSubmit={handleSubmit}>
              <div className="modal-field">
                <label htmlFor="nombre">Tu nombre</label>
                <input id="nombre" name="nombre" value={form.nombre} onChange={handleChange} placeholder="Ej: Ana López" required />
              </div>
              <div className="modal-field">
                <label htmlFor="restaurante">Nombre del restaurante</label>
                <input id="restaurante" name="restaurante" value={form.restaurante} onChange={handleChange} placeholder="Ej: La Parrilla del Centro" required />
              </div>
              <div className="modal-field">
                <label htmlFor="contacto">WhatsApp o mail</label>
                <input id="contacto" name="contacto" value={form.contacto} onChange={handleChange} placeholder="Ej: 11 5555-1234 o ana@laparrilla.com" required />
              </div>
              <div className="modal-field">
                <label>¿Cuál es tu prioridad a resolver?</label>
                <div className="prio">
                  {PRIORIDADES.map((p) => (
                    <button type="button" key={p} className={form.prioridad === p ? 'on' : ''}
                      onClick={() => setForm(f => ({ ...f, prioridad: f.prioridad === p ? '' : p }))}>{p}</button>
                  ))}
                </div>
              </div>
              <div className="modal-field">
                <label htmlFor="mensaje">Contanos más (opcional)</label>
                <textarea id="mensaje" name="mensaje" value={form.mensaje} onChange={handleChange} placeholder="Ej: quiero controlar mejor mis costos y precios." />
              </div>
              {/* Trampa para robots: una persona no ve este campo. */}
              <input name="web" value={form.web} onChange={handleChange} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />
              {error && <div className="modal-err">{error}</div>}
              <button className="modal-ok" type="submit" disabled={!valid || sending}>
                {sending ? 'Enviando…' : 'Quiero mi demo gratuita'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// Índice lateral (Diego 07/12/2026): en pantallas anchas, a la izquierda, con la sección donde estás.
const RAIL = {
  sistema: [['que-hace', 'Qué cambia'], ['como-funciona', 'Cómo funciona'], ['clientes', 'Clientes'], ['integraciones', 'Integraciones'], ['conector-ia', 'Conectá tu IA'], ['contacto', 'Empezá']],
  asesoria: [['asesores', 'Cómo trabajamos'], ['servicios', 'Qué hacemos'], ['principios', 'Principios'], ['equipo', 'Equipo'], ['faq', 'Preguntas'], ['contacto', 'Empezá']],
};
function IndiceLateral({ items }) {
  const [activo, setActivo] = useState(items[0][0]);
  React.useEffect(() => {
    const medir = () => {
      let a = items[0][0];
      for (const [id] of items) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) a = id; }
      setActivo(a);
    };
    medir(); window.addEventListener('scroll', medir, { passive: true });
    return () => window.removeEventListener('scroll', medir);
  }, [items]);
  return (
    <div className="rail" role="navigation" aria-label="Secciones">
      {items.map(([id, t]) => (
        <a key={id} href={'#' + id} className={id === activo ? 'on' : ''}
          onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }}>{t}</a>
      ))}
    </div>
  );
}

export default function LazarilloLanding() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Tres sectores: El sistema (/), Funcionalidades (/funcionalidades) y Asesoría (/asesoria).
  const enAsesoria = pathname.startsWith('/asesoria');
  const enFuncs = pathname.startsWith('/funcionalidades');
  // Recursos (Diego 15/12/2026, SEO): herramientas gratis y guías, cada una con su dirección.
  const enRecursos = pathname.startsWith('/recursos');
  // Integraciones (Diego 15/12/2026, SEO): una página por POS y Mercado Pago; en el menú cuelga de Funcionalidades.
  const enIntegraciones = pathname.startsWith('/integraciones');
  const enPrivacidad = pathname.startsWith('/privacidad');
  const enSistema = !enAsesoria && !enFuncs && !enRecursos && !enIntegraciones && !enPrivacidad;
  // Título de la pestaña (Diego 15/12/2026, SEO): el mismo que trae el HTML prerenderizado de cada página.
  useEffect(() => { if (!enRecursos && !enIntegraciones && !enPrivacidad) document.title = (enFuncs ? SEO.funcionalidades : enAsesoria ? SEO.asesoria : SEO.sistema).title; }, [enFuncs, enAsesoria, enRecursos, enIntegraciones, enPrivacidad]);
  const sectores = [['/', 'El sistema', enSistema], ['/funcionalidades', 'Funcionalidades', enFuncs || enIntegraciones], ['/recursos', 'Recursos', enRecursos], ['/asesoria', 'Asesoría', enAsesoria]];
  const [showModal, setShowModal] = useState(false);
  const [menu, setMenu] = useState(false);
  React.useEffect(() => { window.scrollTo(0, 0); setMenu(false); }, [pathname]);

  const openModal = (e) => { e.preventDefault(); setShowModal(true); };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {!enFuncs && !enRecursos && !enIntegraciones && !enPrivacidad && <IndiceLateral key={pathname} items={enAsesoria ? RAIL.asesoria : RAIL.sistema} />}

      {showModal && <ContactModal onClose={() => setShowModal(false)} />}

      {/* NAV */}
      <nav>
        <div className="wrap">
          <Link to="/" aria-label="Lazarillo"><img src={LOGO} alt="Lazarillo" /></Link>
          <div className="navtabs">
            {sectores.map(([to, t, on]) => <Link key={to} to={to} className={on ? 'on' : ''}>{t}</Link>)}
          </div>
          {/* Celular: ☰ con el sector actual para cambiar de sector (regla de la app). */}
          <div className="navsel">
            <button type="button" aria-expanded={menu} onClick={() => setMenu((m) => !m)}><span className="ham">☰</span>{sectores.find((x) => x[2])[1]}</button>
            {menu && (
              <div className="navsel-menu">
                {sectores.map(([to, t, on]) => <Link key={to} to={to} className={on ? 'on' : ''}>{t}</Link>)}
              </div>
            )}
          </div>
          <div className="navactions">
            <button className="btn-link" onClick={() => navigate('/login')}>Ingresar</button>
            <button className="btn btn-sky" onClick={openModal}><span className="d-larga">Pedí una demo</span><span className="d-corta">Demo</span></button>
          </div>
        </div>
      </nav>
      <div className="lz">

      {enSistema && (
        <>
      {/* HERO */}
      <header className="hero">
        <div className="wrap">
          <div>
            <div className="kick" style={{ color: "var(--sky)" }}>Gestión gastronómica · Para dueños de restaurantes</div>
            <h1>Tu POS te dice cuánto vendiste. <span>Lazarillo hace que te rinda.</span></h1>
            <p>Se apoya en el sistema que ya tenés y convierte los números de tu negocio en decisiones claras que todo tu equipo ve, entiende y ejecuta —todos los días.</p>
            <div className="actions">
              <button className="btn btn-sky" onClick={openModal}>Quiero verlo en mi restaurante</button>
              <a className="btn btn-ghost" href="#como-funciona">Cómo funciona</a>
            </div>
          </div>
          <div className="dogwrap"><img src={DOG} alt="Anthony" /></div>
        </div>
      </header>

      {/* MARQUEE */}
      <div className="marquee">
        <div className="track">
          {[...marqueeChips, ...marqueeChips].map((c, i) => (
            <span className="mchip" key={i}>{c}</span>
          ))}
        </div>
      </div>

      {/* INSIGHT */}
      <section className="insight">
        <div className="wrap">
          <span className="q">"</span>
          <p>Lo primero que falla en un equipo es la <b>comunicación</b>. Lazarillo
            convierte el corazón de tu restaurante —su menú y su ingeniería— en información clara para toda tu operación.</p>
        </div>
      </section>

      {/* PALANCA: por qué empezamos por el precio (Diego 11–14/12/2026). Se mide con lo que el dueño
          y Lazarillo sí conocen: el costo de mercadería del plato contra la franja sana del 20–30 %
          (sin costos de estructura, que hoy no están en las recetas). */}
      <section className="palanca">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>Por qué empezamos por el precio</div>
          <h2>Ninguna eficiencia compensa <span>un precio mal puesto.</span></h2>
          <p className="psub">Para saber si un plato es rentable, primero tenés que conocer su costo y tenerlo actualizado todos los días. Sin esa información, el precio lo ponés a ojo y, por más eficiente que seas, podés perder mucho.</p>
          <div className="pej">
            {PALANCA.map((c) => (
              <div className={'pcol ' + c.tono} key={c.t}>
                <div className="ptit">{c.t}</div>
                <div className="prow"><span>Lo cobrás</span><b>{c.precio}</b></div>
                <div className="prow"><span>Mercadería</span><b>{c.merca}</b></div>
                <div className="pcosto"><b>{String(c.pct).replace('.', ',')} %</b><span>{c.txt}</span></div>
                <div className="pgauge"><i className="pfranja" /><i className="pmarca" style={{ left: (c.pct / 50) * 100 + '%' }} /></div>
                <div className="pejes"><span>0 %</span><span>20–30 %</span><span>50 %</span></div>
              </div>
            ))}
          </div>
          <p className="pnota">El precio nunca se mira solo: un plato que se vende mucho puede dejar menos margen y estar bien para tu propuesta. Lo que no se negocia es saber su costo.</p>
          <p className="pcierre">Muchos no saben cuánto les cuesta cada plato, y el precio queda puesto por lo que cobra el mercado. Lazarillo te muestra el costo real de cada uno y a cuánto te conviene venderlo según tu realidad, no la del vecino.</p>
        </div>
      </section>

      {/* RELATO: cómo es un restaurante con Lazarillo */}
      <section className="relato" id="que-hace">
        <div className="wrap">
          <div className="kick">Qué cambia</div>
          <h2>Un negocio con Lazarillo <span>sabe dónde está parado.</span></h2>
          <p className="sub">No es más información: son procesos y áreas vinculadas que se ejecutan todos los días.</p>
          <div className="rgrid">
            {/* 1+2 canasta y precios: van de la mano */}
            <div className="rcard">
              <div className="rvis" style={{ padding: '14px 18px' }}>
                <svg viewBox="0 0 260 110" width="100%" height="100%">
                  <polyline points="0,100 50,94 100,86 150,80 200,72 260,66" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="3" strokeDasharray="6 6" />
                  <polyline points="0,102 50,92 100,86 150,70 200,60 260,46" fill="none" stroke="#5BC2EA" strokeWidth="4" strokeLinecap="round" />
                  <circle cx="254" cy="47" r="6" fill="#5BC2EA" />
                  <text x="0" y="12" fill="#5BC2EA" fontSize="13" fontWeight="700">Tu canasta</text>
                  <text x="214" y="88" fill="rgba(255,255,255,.55)" fontSize="12">IPC</text>
                </svg>
                <span className="vchip" style={{ position: 'absolute', top: 12, right: 14, background: '#5BC2EA', color: '#12111F', fontSize: 12.5 }}>Aumento sugerido +6,5% ✓</span>
              </div>
              <div className="rtxt"><div className="k">Costos y precios</div><h3>Conoce su propia canasta de costos y sus precios de venta la siguen —no el IPC.</h3></div>
            </div>
            {/* 3 operación: el tablero de ejemplo de la app (Tableros) */}
            <div className="rcard">
              <div className="rvis" style={{ padding: '12px 14px' }}>
                <img className="rtab" src={TABLERO_EJEMPLO} alt="Tablero de cocina: cada plato con sus ingredientes por color" />
              </div>
              <div className="rtxt"><div className="k">Operación</div><h3>Todo el equipo sabe elaborar y despachar cada producto —y colabora en eso.</h3></div>
            </div>
            {/* 4 fijos y variables */}
            <div className="rcard">
              <div className="rvis" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                <div className="vlbl">Ventas del mes</div>
                <div style={{ position: 'relative', display: 'flex', height: 26, borderRadius: 8, overflow: 'hidden' }}>
                  <div style={{ width: '38%', background: '#2492C8' }} /><div style={{ width: '34%', background: '#5BC2EA' }} /><div style={{ flex: 1, background: '#34d399' }} />
                  <div style={{ position: 'absolute', left: '72%', top: -4, bottom: -4, width: 2, background: '#fff' }} />
                </div>
                <div className="vrow" style={{ fontSize: 12 }}><span style={{ color: '#2492C8' }}>■ Fijos</span><span style={{ color: '#5BC2EA' }}>■ Variables</span><span style={{ color: '#34d399' }}>■ Ganancia</span></div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,.6)' }}>│ punto de equilibrio</div>
              </div>
              <div className="rtxt"><div className="k">Rentabilidad</div><h3>Ganó rentabilidad al ver sus costos fijos y variables.</h3></div>
            </div>
            {/* 5 insumos a negociar */}
            <div className="rcard">
              <div className="rvis" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 9 }}>
                <div className="vlbl">Lo que más pesa en tu gasto</div>
                {[['Queso', 92], ['Carne', 74], ['Aceite', 48]].map(([a, w]) => (
                  <div className="vrow" key={a} style={{ gap: 12 }}><span style={{ width: 52 }}>{a}</span><div style={{ flex: 1, height: 9, borderRadius: 5, background: 'rgba(255,255,255,.1)' }}><div className="vbar" style={{ width: `${w}%` }} /></div></div>
                ))}
              </div>
              <div className="rtxt"><div className="k">Proveedores</div><h3>Sabe qué insumos tiene que salir a negociar con sus proveedores.</h3></div>
            </div>
            {/* 6 menú foco */}
            <div className="rcard">
              <div className="rvis" style={{ alignItems: 'flex-end', gap: 7 }}>
                {[100, 82, 66, 52, 30, 22, 16, 12, 9, 7].map((h, i) => (
                  <div key={i} className="vbar" style={{ width: 16, height: `${h}%`, background: i < 4 ? '#5BC2EA' : 'rgba(255,255,255,.2)' }} />
                ))}
                <div style={{ position: 'absolute', top: 16, right: 20, fontSize: 13, fontWeight: 700, color: '#5BC2EA' }}>4 platos = 80%</div>
              </div>
              <div className="rtxt"><div className="k">Menú</div><h3>Sabe en qué productos del menú tiene que enfocarse.</h3></div>
            </div>
            {/* 7 personal: turnos a demanda y costo de abrir la jornada */}
            <div className="rcard">
              <div className="rvis" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '14px 18px' }}>
                <div className="cal">
                  <div className="cal-h"><span /> {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}</div>
                  {[['Mediodía', [2, 2, 2, 3, 3, 4, 4]], ['Noche', [2, 2, 3, 3, 5, 6, 4]]].map(([t, v]) => (
                    <div className="cal-r" key={t}><span className="cal-t">{t}</span>{v.map((n, i) => <span key={i} className="cal-c" style={{ background: `rgba(91,194,234,${0.12 + n * 0.12})` }}>{n}</span>)}</div>
                  ))}
                </div>
                <div className="vrow" style={{ borderTop: '1px solid rgba(255,255,255,.12)', paddingTop: 8 }}><span className="vlbl">Abrir el sábado te cuesta</span><b style={{ color: '#5BC2EA', fontSize: 18, whiteSpace: 'nowrap' }}>$ 1,2 M</b></div>
              </div>
              <div className="rtxt"><div className="k">Personal</div><h3>Arma sus turnos según la demanda y sabe cuánto le cuesta abrir cada jornada.</h3></div>
            </div>
          </div>
        </div>
      </section>

      <ComoFunciona />


      {/* MARCAS: clientes en banda oscura que se mueve */}
      <BandaClientes />

      {/* CLIENTES */}
      <section className="clientes" id="clientes">
        <div className="wrap">
          <div className="kick">Clientes</div>
          <h2>Negocios que ya ven lo que su POS no les muestra.</h2>
          <p className="sub">Lo mismo que leíste arriba, con sus números.</p>
          <div className="grid cgrid">
            {clientes.map((c) => (
              <div className="ccard" key={c.nm}>
                <div className="who">{logosColor[c.nm] ? <img className="logo" src={logosColor[c.nm]} alt={c.nm} style={{ objectFit: 'contain', background: 'transparent', width: 'auto', minWidth: 46, borderRadius: 8 }} /> : <div className="logo">{c.ini}</div>}<div><div className="nm">{c.nm}</div><div className="rb">{c.rb}</div></div></div>
                <div className="ck">{c.k}</div>
                <div className={c.txt ? 'big txt' : 'big'}>{c.big}</div>
                <div className="lbl">{c.lbl}</div>
                {c.q && <q>{c.q}</q>}
                {c.by && <div className="by">{c.by}</div>}
              </div>
            ))}
          </div>
          {/* ANTES / AHORA: el relato de un dueño, en primera persona (Diego 07/12/2026) */}
          <div className="antes">
            <div className="kick">Desde adentro</div>
            <div className="agrid2">
            <div className="acol a0">
              <div className="alab">Antes</div>
              <p>Para saber cuánto venía facturando o cómo iba a cerrar el mes tenía que bajar mil informes, cruzar planillas, chequear fórmulas y perder horas. A veces no llegaba a ningún lado, o los datos no me coincidían.</p>
            </div>
            <div className="acol a1">
              <div className="alab">Ahora, con Lazarillo</div>
              <p>Abro la app y en un segundo veo cómo vengo y cómo voy a cerrar el mes, cuánto les debo a los proveedores y si a este ritmo voy a ganar o perder plata. <b>Estoy fascinado.</b></p>
            </div>
          </div>
            <div className="afirma">— Diego Sebastián Albo, gastronómico y fundador de Lazarillo</div>
          </div>
        </div>
      </section>

      {/* INTEGRACIONES */}
      <section className="integra" id="integraciones">
        <div className="wrap">
          <div className="kick">Integraciones</div>
          <h2>Se apoya en el sistema que ya tenés.</h2>
          <p className="sub">No cambiás tu POS ni cargás dos veces: Lazarillo lee lo que ya registrás y lo convierte en decisiones.</p>
          <div className="igrid">
            {integraciones.map((grupo) => (
              <div className="igrupo" key={grupo.g}>
                <div className="fhead">{grupo.g}</div>
                {grupo.it.map((i) => {
                  const pag = INTEGRACIONES_PAG.paginas.find((x) => x.nombre === i.t);
                  const cuerpo = (<>
                    <div className="mk">{i.mk}</div>
                    <div className="itx"><div className="t">{i.t}</div><div className="d">{i.d}</div><span className={`st ${i.st}`}>{i.st === 'on' ? 'Conectado' : 'Próximamente'}</span></div>
                  </>);
                  return pag
                    ? <Link className="icard ilink" key={i.t} to={`/integraciones/${pag.slug}`}>{cuerpo}</Link>
                    : <div className="icard" key={i.t}>{cuerpo}</div>;
                })}
              </div>
            ))}
          </div>
          <button type="button" className="icard iotro" onClick={openModal}>
            <div className="mk">+</div>
            <div className="itx"><div className="t">¿Usás otro sistema?</div><div className="d">Contanos cuál y lo sumamos.</div></div>
          </button>
          <p className="icomanda"><b>{COMANDAS.t}</b> {COMANDAS.d}</p>
          <p className="icomanda"><Link to="/integraciones" style={{ color: 'var(--skydeep)', fontWeight: 700, textDecoration: 'none' }}>Ver cómo funciona cada integración →</Link></p>
        </div>
      </section>

      {/* CONECTÁ TU IA (Etapa 3 #245): la IA cruza todas las áreas en modo solo lectura */}
      <section className="cia-sec" id="conector-ia">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>{CONECTOR_IA_HOME.kick}</div>
          <h2>Conectá tu IA a los números reales de tu negocio.</h2>
          <p className="sub">Conectá Claude (y próximamente ChatGPT y Gemini) en modo solo lectura por OAuth 2.0: tu IA cruza ventas, food cost, compras, gastos y RRHH con los mismos números de Lazarillo.</p>
          <div className="cia-badges">
            {CONECTOR_IA_HOME.badges.map((b, i) => (
              <span key={b} className={i === 0 || i === 3 ? 'ok' : ''}>{b}</span>
            ))}
          </div>
          <div className="cia-grid">
            <div className="cia-areas">
              {CONECTOR_IA_HOME.areas.map(([t, d]) => (
                <div className="cia-area" key={t}><b>{t}</b><p>{d}</p></div>
              ))}
            </div>
            <div className="cia-box">
              <div className="ck">Ejemplos que podés preguntarle hoy</div>
              {CONECTOR_IA_HOME.ejemplos.map((q) => (
                <div className="cia-q" key={q}>{q}</div>
              ))}
            </div>
          </div>
          <div className="cia-acts">
            <Link className="btn btn-sky" to="/integraciones/conector-ia">Cómo funciona el Conector de IA →</Link>
            <Link className="btn btn-ghost" to="/privacidad">Seguridad y privacidad</Link>
          </div>
        </div>
      </section>

      {/* DIFF */}
      <section className="diff">
        <div className="wrap">
          <p>No es otro sistema que junta datos. Es el <b>traductor</b> entre tu negocio y la gente que lo hace funcionar.</p>
          <div className="circle"><img src={DOG} alt="Anthony" /></div>
        </div>
      </section>

      {/* PUENTE a la asesoría */}
      <section className="puente">
        <div className="wrap">
          <div><div className="kick" style={{ color: 'var(--sky)' }}>Asesoría</div>
            <h3>¿Querés que te acompañemos en el proceso?</h3>
            <p>Gastronómicos con oficio te ayudan a encontrar dónde está tu dolor y a resolverlo con tu Lazarillo.</p></div>
          <Link className="btn btn-sky" to="/asesoria">Conocé la asesoría →</Link>
        </div>
      </section>

      {/* VISION */}
      <section className="vision">
        <div className="wrap">
          <div className="kick">Visión</div>
          <h2>Empezás por el menú. Después, todo el negocio.</h2>
          <p>Desde el corazón del restaurante, Lazarillo se extiende a cada área que hoy no ves.</p>
          <div className="chips">
            <Link className="btn btn-sky" to="/funcionalidades">Ver todas las funcionalidades →</Link>
          </div>
        </div>
      </section>

        </>
      )}

      {enFuncs && <Funcionalidades />}

      {enRecursos && <Recursos pathname={pathname} onDemo={openModal} />}

      {enIntegraciones && <Integraciones pathname={pathname} onDemo={openModal} />}

      {enPrivacidad && <Privacidad onDemo={openModal} />}

      {enAsesoria && (
        <>
      {/* ASESORES: el valor humano */}
      <section className="asesores ases-top" id="asesores">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>Asesoría · de gastronómicos para gastronómicos</div>
          <h1>Software hay mucho.<br /><span>Lo que nos diferencia es<br className="brd" /> quién te acompaña.</span></h1>
          <p className="sub">Nos respalda un método, un software y años de oficio: te acompañamos en el proceso, encontramos juntos dónde está tu dolor y lo resolvemos.<span className="solo">Después seguís solo, con tu Lazarillo.</span></p>
          <div className="pasos">
            {[['1', 'Diagnóstico', 'Identificamos el problema: bien descripto, ya tenés la mitad resuelto.'], ['2', 'Lo resolvemos juntos', 'Método, software y tu equipo, en la misma dirección.'], ['3', 'Seguís solo', 'Con tu Lazarillo y el proceso funcionando.']].map(([n, t, d]) => (
              <div className="paso" key={n}><span className="paso-n">{n}</span><div><b>{t}</b><p>{d}</p></div></div>
            ))}
          </div>
        </div>
      </section>

      {/* SERVICIOS */}
      <section className="servicios" id="servicios">
        <div className="wrap">
          <div className="kick">Qué hacemos</div>
          <h2>Vamos a donde más se mueve tu resultado.</h2>
          <div className="sgrid">
            {servicios.map((x) => (
              <div className="scard" key={x.t}><div className="sic">{x.ic}</div><h3>{x.t}</h3><p>{x.d}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* CÓMO PENSAMOS */}
      <section className="principios" id="principios">
        <div className="wrap">
          <div className="kick">Nuestros principios</div>
          <h2>Así tomamos decisiones.</h2>
          <div className="pgrid">
            {principios.map(([t, d]) => (
              <div className="pcard" key={t}><h3>{t}</h3><p>{d}</p></div>
            ))}
          </div>
          <blockquote className="pcita">«Hay que dejar de luchar solos como dueños de negocio y crear equipos interdependientes. Para eso hace falta una herramienta y un sistema que los conecte.»<span>Diego Sebastián Albo</span></blockquote>
        </div>
      </section>

      {/* EQUIPO */}
      <section className="asesores equipo" id="equipo">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>Quiénes te acompañan</div>
          <h2 style={{ fontSize: 34 }}>El equipo</h2>
          <div className="agrid">
            {asesores.map((a) => (
              <div className="acard" key={a.nm}>
                <div className="aini">{a.ini}</div>
                <div className="anm">{a.nm}</div>
                <div className="arol">{a.rol}</div>
                <div className="aexp">{a.exp}</div>
                <div className="aesp">{a.esp}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PREGUNTAS FRECUENTES */}
      <section className="faq" id="faq">
        <div className="wrap">
          <div className="kick">Preguntas frecuentes</div>
          <h2>Lo que nos preguntan antes de empezar.</h2>
          <div className="faq-l">
            {preguntas.map(([q, r]) => (
              <details key={q}><summary>{q}</summary><p>{r}</p></details>
            ))}
          </div>
        </div>
      </section>

        </>
      )}

      {/* CTA */}
      <section className="cta" id="contacto">
        <div className="wrap">
          <h2>{enAsesoria ? 'Empecemos por el diagnóstico.' : 'Empezá a ver lo que tu negocio te esconde.'}</h2>
          <p style={{ color: "rgba(255,255,255,.7)", fontSize: "18px" }}>{enAsesoria ? 'Contanos tu prioridad y te contactamos para la primera charla.' : 'Escribinos y te mostramos Lazarillo funcionando sobre tu carta.'}</p>
          <div className="actions">
            <button className="btn btn-sky" onClick={openModal}>{enAsesoria ? 'Pedí tu diagnóstico' : 'Pedí tu demo gratuita'}</button>
            <a className="btn btn-ghost" href={WA} target="_blank" rel="noopener">WhatsApp directo</a>
          </div>
          <div className="tag">Conectamos con lo que no ves</div>
        </div>
      </section>

      {/* PREGUNTALE A LA IA */}
      <section className="ia">
        <div className="wrap">
          <h3>Preguntale a la IA qué es Lazarillo<small>Se abre con la pregunta ya escrita.</small></h3>
          <div className="ia-l">
            {IAS.map((ia) => (
              <a key={ia.nm} href={ia.href} target="_blank" rel="noopener noreferrer">{ia.nm}</a>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="wrap">
          <img src={LOGO} alt="Lazarillo" />
          <div className="flinks">
            <Link to="/">El sistema</Link><Link to="/funcionalidades">Funcionalidades</Link><Link to="/integraciones">Integraciones</Link><Link to="/recursos">Recursos</Link><Link to="/asesoria">Asesoría</Link><Link to="/privacidad">Privacidad</Link><a href={WA} target="_blank" rel="noopener">WhatsApp</a>
          </div>
          <div className="c"><span>web</span> <a href="https://www.lazarillo.com.ar/" style={{ color: 'inherit', textDecoration: 'none' }}>www.lazarillo.com.ar</a> · <span>ig</span> <a href="https://www.instagram.com/lazarillo.erp/" target="_blank" rel="noopener" style={{ color: 'var(--sky)', fontWeight: 600, textDecoration: 'none' }}>@lazarillo.erp</a> · <span style={{ whiteSpace: 'nowrap' }}><span>in</span>&nbsp;<a href="https://www.linkedin.com/company/lazarillo-erp/" target="_blank" rel="noopener" style={{ color: 'var(--sky)', fontWeight: 600, textDecoration: 'none' }}>lazarillo-erp</a></span><br />Conectamos con lo que no ves<br /><span className="reg">{MARCA.texto}</span></div>
        </div>
      </footer>

      {/* WA FLOAT */}
      <a className="wa-float" href={WA} target="_blank" rel="noopener" aria-label="WhatsApp">
        <svg viewBox="0 0 32 32" fill="#fff" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 .4C7.4.4.4 7.4.4 16c0 2.8.7 5.5 2.1 7.9L.3 31.7l8-2.1c2.3 1.3 4.9 1.9 7.6 1.9h.1c8.6 0 15.6-7 15.6-15.6 0-4.2-1.6-8.1-4.6-11C24.1 2 20.2.4 16 .4zm0 28.5h-.1c-2.4 0-4.7-.6-6.7-1.9l-.5-.3-5 1.3 1.3-4.9-.3-.5C3.3 21 2.7 18.5 2.7 16 2.7 8.7 8.7 2.8 16 2.8c3.5 0 6.8 1.4 9.3 3.9 2.5 2.5 3.9 5.8 3.9 9.3 0 7.3-6 13.2-13.2 13.2zm7.2-9.9c-.4-.2-2.3-1.1-2.7-1.3-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.2 1.5-.2.2-.4.3-.8.1-.4-.2-1.7-.6-3.2-2-1.2-1.1-2-2.4-2.2-2.8-.2-.4 0-.6.2-.8.2-.2.4-.4.5-.7.2-.2.2-.4.4-.6.1-.3.1-.5 0-.7-.1-.2-.9-2.2-1.3-3-.3-.8-.7-.7-.9-.7h-.8c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.2s1.4 3.7 1.5 3.9c.2.3 2.7 4.2 6.6 5.9.9.4 1.6.6 2.2.8.9.3 1.8.2 2.4.2.7-.1 2.3-.9 2.6-1.9.3-.9.3-1.7.2-1.9-.1-.1-.3-.2-.7-.4z" />
        </svg>
      </a>
      </div>
    </>
  );
}