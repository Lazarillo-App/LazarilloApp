// Estilos compartidos de las páginas públicas de Recursos e Integraciones (sin MUI, para que carguen livianas).
export const CSS = `
.rec{background:var(--paper);padding:56px 0 80px;}
.rec h2.rt{font-family:'Sora',system-ui,sans-serif;font-size:26px;color:var(--ink);margin:0 0 18px;letter-spacing:-.3px;}
.rgrid3{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:56px;}
.rcard{display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:24px;text-decoration:none;color:var(--body);transition:transform .15s,box-shadow .15s;}
.rcard:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(21,33,62,.10);}
.rcard .ric{font-size:30px;}
.rcard b{font-family:'Sora',system-ui,sans-serif;font-size:19px;color:var(--ink);}
.rcard p{margin:0;font-size:15px;line-height:1.5;}
.rcard .rir{margin-top:auto;font-weight:700;color:var(--skydeep);font-size:15px;}
.rguias{list-style:none;margin:0;padding:0;background:#fff;border:1px solid var(--line);border-radius:18px;}
.rguias li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 22px;border-top:1px solid var(--line);font-size:16px;color:var(--ink);font-weight:600;}
.rguias li:first-child{border-top:none;}
.rguias a{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;color:var(--ink);text-decoration:none;}
.rguias a:hover{color:var(--skydeep);}
.rguias a span{font-weight:700;color:var(--skydeep);white-space:nowrap;font-size:15px;}
.rguias li.prox{color:#8a93a6;}
.rart{max-width:760px;}
.rart h2{font-family:'Sora',system-ui,sans-serif;font-size:24px;color:var(--ink);margin:36px 0 12px;letter-spacing:-.2px;}
.rart h2:first-child{margin-top:0;}
.rart p{font-size:17px;line-height:1.65;color:var(--body);margin:0 0 14px;}
.rcalcl{display:flex;align-items:center;gap:16px;margin:30px 0 0;background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;text-decoration:none;color:var(--ink);}
.rcalcl:hover{box-shadow:0 10px 24px rgba(21,33,62,.08);}
.rcalcl .ric{font-size:28px;}
.rcalcl b{font-family:'Sora',system-ui,sans-serif;font-size:17px;display:block;}
.rcalcl small{font-size:14px;color:var(--body);}
.rcalcl span.rir{margin-left:auto;font-weight:700;color:var(--skydeep);white-space:nowrap;}
@media(max-width:600px){.rcalcl{flex-wrap:wrap;} .rcalcl span.rir{margin-left:0;} .rart p{font-size:16px;}}
.rguias em{font-style:normal;font-size:11.5px;letter-spacing:.5px;text-transform:uppercase;font-weight:700;color:#8a93a6;background:var(--paper);border-radius:99px;padding:4px 10px;white-space:nowrap;}
.rcalc{background:#fff;border:1px solid var(--line);border-radius:20px;padding:28px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:28px;box-shadow:0 10px 30px rgba(21,33,62,.06);}
.rcalc.una{grid-template-columns:minmax(0,1fr) minmax(0,1fr);}
.rcalc > *,.rfila > *,.rcampos > *{min-width:0;}
.rlbl{display:block;font-size:12.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#6b7386;margin-bottom:6px;}
.rin{display:flex;align-items:center;min-width:0;height:44px;border:1px solid rgba(21,33,62,.2);border-radius:10px;background:#fff;padding:0 12px;gap:6px;}
.rin:focus-within{border-color:var(--sky);box-shadow:0 0 0 3px rgba(91,194,234,.2);}
.rin span{color:#6b7386;font-weight:600;font-size:15px;white-space:nowrap;}
.rin input{flex:1;min-width:0;width:100%;border:none;outline:none;font:600 16px 'Archivo',system-ui,sans-serif;color:var(--ink);text-align:right;background:transparent;font-variant-numeric:tabular-nums;}
.rin input.izq{text-align:left;}
.rin select{border:none;background:transparent;font:600 13px 'Archivo',system-ui,sans-serif;color:var(--skydeep);cursor:pointer;outline:none;}
.rcampos{display:grid;gap:16px;}
.rcampos.dos{grid-template-columns:1fr 1fr;}
.rcampos.dos .rlbl,[data-tres] .rlbl{text-align:center;}
.rfila{display:grid;grid-template-columns:1.3fr 1.6fr .9fr .8fr .9fr 32px;gap:10px;align-items:end;margin-bottom:10px;}
.rfila .rcosto{height:44px;display:flex;align-items:center;justify-content:flex-end;font-weight:700;color:var(--ink);font-variant-numeric:tabular-nums;}
.rfila .rx{height:44px;width:32px;border:none;background:transparent;color:#9aa2b3;font-size:20px;cursor:pointer;border-radius:8px;}
.rfila .rx:hover{background:var(--paper);color:#c23b3b;}
.rfila .rlbl{text-align:center;}
.rfila .rlbl.izq{text-align:left;}
.rcel{display:none;}
.rin select{max-width:74px;}
.rmas{border:1.5px dashed rgba(21,33,62,.25);background:transparent;border-radius:10px;height:44px;padding:0 16px;font:600 14px 'Sora',system-ui,sans-serif;color:var(--skydeep);cursor:pointer;}
.rres{background:var(--navy);color:#fff;border-radius:16px;padding:24px;display:flex;flex-direction:column;gap:14px;}
.rres .rk{font-size:12.5px;letter-spacing:.4px;text-transform:uppercase;font-weight:700;color:rgba(255,255,255,.6);}
.rres .rv{font-family:'Sora',system-ui,sans-serif;font-size:34px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;}
.rres .rv.bien{color:#3DBE8B;} .rres .rv.mal{color:#E5484D;} .rres .rv.sky{color:var(--sky);}
.rres .rs{font-size:14.5px;color:rgba(255,255,255,.75);line-height:1.45;}
.rres hr{border:none;border-top:1px solid rgba(255,255,255,.14);margin:2px 0;width:100%;}
.rgauge{position:relative;height:10px;border-radius:5px;background:rgba(255,255,255,.12);margin-top:4px;}
.rgauge i{position:absolute;top:0;bottom:0;}
.rgauge .f{left:40%;width:20%;background:#3DBE8B;border-radius:2px;}
.rgauge .m{top:-5px;bottom:-5px;width:4px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 0 0 2px var(--navy);}
.rejes{display:flex;justify-content:space-between;font-size:11.5px;color:rgba(255,255,255,.5);}
.rmodo{display:inline-flex;background:var(--paper);border-radius:99px;padding:4px;gap:4px;margin-bottom:18px;}
.rmodo button{border:none;background:transparent;border-radius:99px;height:36px;padding:0 16px;font:600 14px 'Sora',system-ui,sans-serif;color:#6b7386;cursor:pointer;}
.rmodo button.on{background:#fff;color:var(--ink);box-shadow:0 2px 8px rgba(21,33,62,.12);}
.rnota{font-size:13.5px;color:#6b7386;margin:14px 0 0;line-height:1.45;}
.rexp{max-width:760px;margin:44px 0 0;}
.rexp h2{font-family:'Sora',system-ui,sans-serif;font-size:24px;color:var(--ink);margin:0 0 12px;}
.rexp p{font-size:16.5px;line-height:1.6;color:var(--body);margin:0 0 14px;}
.rcierre{margin-top:28px;background:#fff;border:1px solid var(--line);border-left:4px solid var(--sky);border-radius:14px;padding:20px 22px;display:flex;align-items:center;justify-content:space-between;gap:18px;}
.rcierre p{margin:0;font-size:16px;line-height:1.5;color:var(--ink);font-weight:600;}
.rotras{margin-top:40px;}
.rotras .rgrid3{grid-template-columns:repeat(2,1fr);margin-bottom:0;}
[data-tres]{grid-template-columns:repeat(3,minmax(0,1fr));}
@media(max-width:900px){
  .rgrid3,.rotras .rgrid3{grid-template-columns:1fr;}
  .rcalc,.rcalc.una{grid-template-columns:1fr;padding:20px;}
  .rfila{grid-template-columns:1fr 1fr;background:var(--paper);border-radius:12px;padding:12px;gap:10px;position:relative;}
  .rfila .rnom{grid-column:1 / -1;padding-right:36px;}
  .rfila .rprecio{grid-column:1 / -1;}
  .rfila .rx{position:absolute;top:8px;right:8px;}
  .rfila .rlbl{text-align:left;}
  .rfila .rcosto{justify-content:flex-start;}
  .rcab{display:none;}
  .rcel{display:inline;} span.rlbl.rcel{display:block;}
  .rfila .rcosto{grid-column:1 / -1;height:auto;}
  .rres{order:-1;}
  .rcierre{flex-direction:column;align-items:flex-start;}
}
@media(max-width:420px){.rres .rv{font-size:30px;} [data-tres]{gap:8px;} .rlbl{font-size:11.5px;}}
`;
