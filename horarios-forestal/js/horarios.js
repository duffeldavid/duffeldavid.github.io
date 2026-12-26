// Horarios Forestal — estructura de la plantilla de tiendas (domingo a sábado, tienda → barista, entrada / salida),
// con conteo de horas, guardado explícito y envío al grupo. Todo se guarda en el navegador de quien la usa.
// Celda: {t:"desc"} | {t:"vac"} | {t:"w", sede, tramos:[{ini,fin},{ini,fin}?], nota?}
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_L = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const COLORES = ["#F2CB55", "#F0A06C", "#86A9DA", "#BF9CD8", "#9FCB84", "#E59393", "#8FCBC7", "#D6C29C"];
const CREMA = "#FFF8DC", VINO = "#440303";
const ROT = "rot";
const uid = p => p + Math.random().toString(36).slice(2, 8);
const SEMANA = [0, 1, 2, 3, 4, 5, 6];

// ── Fechas (la semana va de domingo a sábado) ──
const p2 = n => String(n).padStart(2, "0");
const claveDe = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const deClave = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const domingoDe = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - x.getDay()); return x; };
const masDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fechaDe = i => masDias(deClave(S.key), i);
const fCorta = f => `${p2(f.getDate())}/${p2(f.getMonth() + 1)}/${f.getFullYear()}`;
function rangoTxt(k, largo) {
  const a = deClave(k), b = masDias(a, 6);
  if (largo) return a.getMonth() === b.getMonth() ? `del ${a.getDate()} al ${b.getDate()} de ${MESES_L[b.getMonth()]}` : `del ${a.getDate()} de ${MESES_L[a.getMonth()]} al ${b.getDate()} de ${MESES_L[b.getMonth()]}`;
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MESES[b.getMonth()]}` : `${a.getDate()} ${MESES[a.getMonth()]} – ${b.getDate()} ${MESES[b.getMonth()]}`;
}
const mesTxt = k => { const a = deClave(k), b = masDias(a, 6), m = MESES_L[b.getMonth()]; return `${m[0].toUpperCase() + m.slice(1)} ${b.getFullYear()}`; };

// ── Horas ──
const minutos = h => { const [a, b] = String(h || "0:0").split(":").map(Number); return (a || 0) * 60 + (b || 0); };
const hh = h => { if (!h) return ""; const m = minutos(h); return `${Math.floor(m / 60)}:${p2(m % 60)}`; };
const duracion = (i, f) => { if (!i || !f) return 0; let d = minutos(f) - minutos(i); if (d <= 0) d += 1440; return d / 60; };
const fmtHoras = h => (Math.round(h * 10) / 10).toString().replace(".", ",");
const horasCelda = c => c?.t === "w" ? (c.tramos || []).reduce((n, t) => n + duracion(t.ini, t.fin), 0) : 0;

// ── Estado ──
const MOVIL = matchMedia("(max-width: 899px)");
const S = { dia: new Date().getDay(), cfg: null, bars: [], sem: {}, key: claveDe(domingoDe(new Date())), filtro: "todas", vista: "semana", envSede: "todas" };
try { const f = localStorage.getItem("hf2-filtro"); if (f) S.filtro = f; } catch (e) {}
// La semana elegida se recuerda en esta pestaña: recargar o volver de Enviar no la cambia a la actual
try { const k = sessionStorage.getItem("hf-semana"); if (k && /^\d{4}-\d{2}-\d{2}$/.test(k)) S.key = k; } catch (e) {}
const fijarSemana = k => { S.key = k; try { sessionStorage.setItem("hf-semana", k); } catch (e) {} };
const sedes = () => S.cfg?.sedes || [];
const sede = id => sedes().find(s => s.id === id);
const plantillas = () => S.cfg?.plantillas || [];
const barista = id => S.bars.find(b => b.id === id);
const celda = (bid, d) => S.sem[bid]?.dias?.[d] || null;
const limite = () => Number(S.cfg?.limite) || 42;
const ordenados = () => [...S.bars].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || String(a.nombre).localeCompare(b.nombre));
function horasDe(bid) { let h = 0, d = 0, desc = 0; for (const i of SEMANA) { const c = celda(bid, i); if (c?.t === "w") { h += horasCelda(c); d++; } else if (c?.t === "desc" || c?.t === "vac") desc++; } return { h, d, desc }; }

// Grupos como en la plantilla: cada tienda con sus baristas y al final los rotantes
function grupos(f = S.filtro) {
  const bs = ordenados();
  const gs = sedes().map(s => ({ id: s.id, nombre: s.nombre, color: s.color, bars: bs.filter(b => b.grupo === s.id) }));
  gs.push({ id: ROT, nombre: "Rotantes", color: null, bars: bs.filter(b => b.grupo === ROT || !sede(b.grupo)) });
  if (f === "todas") return gs.filter(g => g.bars.length);
  return gs.map(g => ({ ...g, bars: g.bars.filter(b => b.grupo === f || SEMANA.some(i => { const c = celda(b.id, i); return c?.t === "w" && c.sede === f; })) })).filter(g => g.bars.length);
}

// ── Almacén local con guardado explícito ──
const LS = "hf-local-v2", LSB = "hf-borrador-v2";
let local = null, pend = false, recuperado = false, baseV = null, baseBorrador = null;
const API = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ? "http://localhost:8787/api/estado"
  : "https://horarios-forestal.duff-music.workers.dev/api/estado";
const cab = () => ({ "x-clave": sessionStorage.getItem("hf-clave") || "" });
const sinClave = () => { sessionStorage.removeItem("hf-clave"); location.reload(); };
let V = 0, nube = false, guardando = false;
function porDefecto() {
  const sedes = [
    { id: "qu", nombre: "LA QUINTA", corto: "QU", color: COLORES[0] },
    { id: "ak", nombre: "Alkosto", corto: "AK", color: COLORES[2] },
    { id: "cc", nombre: "Club del Comercio", corto: "CC", color: COLORES[1] },
    { id: "al", nombre: "Aldea", corto: "AL", color: COLORES[4] },
    { id: "ba", nombre: "Barichara", corto: "BA", color: COLORES[3] },
    { id: "ro", nombre: "Rotantes", corto: "RO", color: COLORES[5] }];
  const lista = [["Jeimeth Tatiana", "qu"], ["José Fernando", "qu", "lider"],
    ["Nayla Suárez", "ak", "lider"], ["Elohim Rondón", "ak"],
    ["Juan Pablo", "cc", "lider"], ["María Alejandra", "cc"], ["Valentina Bautista", "cc"],
    ["Isabel Restrepo", "al", "lider"],
    ["Marta Sarmiento", "ba", "lider"], ["Ana García", "ba"],
    ["Alixon Cavas", "ro"], ["Natalia Rojas", "ro"], ["Diego Díaz", "ro"], ["William Duarte", "ro"]];
  return {
    cfg: {
      sedes,
      plantillas: [
        { id: "p1", nombre: "Apertura", tramos: [{ ini: "07:00", fin: "11:00" }, { ini: "11:30", fin: "14:30" }] },
        { id: "p4", nombre: "Cierre", tramos: [{ ini: "14:30", fin: "20:30" }] }],
      limite: 42
    },
    bars: lista.map(([n, gr, rol], i) => ({ id: "b" + i, nombre: n, grupo: gr, rol: rol || "", orden: i })),
    sem: {}
  };
}
function cargarLocal() { try { local = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) { local = null; } if (!local?.cfg) local = porDefecto(); }
function leerBorrador() { try { const b = JSON.parse(localStorage.getItem(LSB) || "null"); if (b?.cfg && Array.isArray(b.bars)) { baseBorrador = b._base ?? null; delete b._base; local = b; pend = true; recuperado = true; } } catch (e) {} }
function migrarPlantillas() { if (!S.cfg?.plantillas) return; S.cfg.plantillas = S.cfg.plantillas.filter(p => !/^(media|tarde)$/i.test(p.nombre.trim())).map(p => /^mañana$/i.test(p.nombre.trim()) ? { ...p, nombre: "Apertura" } : p); }
function enlazar() { S.cfg = local.cfg; S.bars = local.bars; local.vac = local.vac || []; migrarPlantillas(); local.sem[S.key] = local.sem[S.key] || {}; S.sem = local.sem[S.key]; }
function cambio() { if (!pend) baseV = V; pend = true; try { localStorage.setItem(LSB, JSON.stringify({ ...local, _base: baseV })); } catch (e) {} pintarGuardar(); }
async function cargarNube() {
  try {
    const r = await fetch(API, { cache: "no-store", headers: cab() });
    if (r.status === 401) return sinClave();
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(); V = j.v || 0; nube = true;
    // Con conexión, lo guardado en la nube manda. Un borrador de este dispositivo (p. ej. con horas en 0) se respalda, no tapa la nube
    if (pend) {
      try { localStorage.setItem("hf-borrador-anterior", localStorage.getItem(LSB) || ""); localStorage.removeItem(LSB); } catch (e) {}
      pend = false; baseBorrador = null; recuperado = false;
      aviso("Se cargó lo guardado en la nube. Los cambios sin guardar de este dispositivo quedaron respaldados");
    }
    if (!pend) {
      if (j.d?.cfg) local = j.d;
      else { local = porDefecto(); cambio(); guardarFirme(); }
      // La copia de este dispositivo sigue a la nube: si luego no hay conexión, muestra lo último guardado
      try { localStorage.setItem(LS, JSON.stringify(local)); } catch (e) {}
    }
  } catch (e) { nube = false; aviso("Sin conexión con la nube: se muestra la última copia de este dispositivo"); }
  enlazar(); pintarEquipo(); pintar(); pintarGuardar();
}
async function guardarFirme() {
  if (!pend || guardando) return;
  try { localStorage.setItem(LS, JSON.stringify(local)); } catch (e) {}
  guardando = true; pintarGuardar();
  try {
    const r = await fetch(API, { method: "PUT", headers: { "content-type": "application/json", ...cab() }, body: JSON.stringify({ v: V, d: local }) });
    if (r.status === 409) return conflicto();
    if (r.status === 401) return sinClave();
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(); V = j.v; nube = true; pend = false;
    try { localStorage.removeItem(LSB); } catch (e) {}
    aviso("Cambios guardados en la nube");
  } catch (e) {
    nube = false; aviso("Sin conexión: quedó guardado en este navegador. Toca Guardar cambios cuando vuelva.");
  } finally { guardando = false; pintarGuardar(); }
}
async function conflicto() {
  // Alguien guardó antes: se carga la versión de la nube y la tuya queda en este navegador
  const mia = local;
  try { localStorage.setItem(LSB, JSON.stringify(mia)); } catch (e) {}
  try {
    const r = await fetch(API, { cache: "no-store", headers: cab() }); const j = await r.json();
    V = j.v; local = j.d?.cfg ? j.d : porDefecto(); pend = false; nube = true;
    enlazar(); pintarEquipo(); pintar();
    aviso("Alguien guardó antes: se cargó la versión nueva. Tus cambios quedaron en este navegador");
  } catch (e) { aviso("No se pudo cargar la versión nueva"); }
  finally { pintarGuardar(); }
}
function descartarCambios() {
  confirmar("¿Descartar los cambios?", "Vuelve a como estaba la última vez que guardaste.", "Descartar", () => {
    try { localStorage.removeItem(LSB); } catch (e) {}
    cargarLocal(); pend = false; enlazar(); cargarNube(); aviso("Cambios descartados");
  });
}
function pintarGuardar() {
  const b = $("#btnGuardar");
  b.classList.toggle("sucio", pend); b.disabled = !pend && !!nube;
  b.querySelector("span").textContent = pend || !nube ? "Guardar cambios" : "Guardado";
  $("#btnDescartar").hidden = !pend;
  const e = $("#estado"); e.classList.toggle("on", !pend && nube); e.classList.toggle("err", !nube);
  e.lastElementChild.textContent = !nube ? "Sin conexión · guardado en este navegador" : pend ? "Hay cambios sin guardar" : "Guardado en la nube";
}

// ── Cambiar celdas ──
function poner(bid, d, c) { S.sem[bid] = S.sem[bid] || { dias: {} }; if (c) S.sem[bid].dias[d] = c; else delete S.sem[bid].dias[d]; if (!Object.keys(S.sem[bid].dias).length) delete S.sem[bid]; }
function asignarVarias(lista, msg) {
  const antes = lista.map(([bid, d]) => [bid, d, structuredClone(celda(bid, d))]);
  lista.forEach(([bid, d, c]) => poner(bid, d, c ? structuredClone(c) : null));
  cambio(); pintar();
  if (msg) aviso(msg, () => { antes.forEach(([bid, d, c]) => poner(bid, d, c)); cambio(); pintar(); });
}
function sedePara(b, d) {
  if (b && sede(b.grupo)) return b.grupo;
  if (S.filtro !== "todas" && sede(S.filtro)) return S.filtro;
  for (const i of [d - 1, d + 1, d - 2, d + 2]) { const c = celda(b?.id, i); if (c?.t === "w" && c.sede) return c.sede; }
  return sedes()[0]?.id || "";
}

const liderHTML = g => { const l = g.bars.find(b => b.rol === "lider"); return l ? `<span class="lidr">★ Líder · ${esc(l.nombre)}</span>` : ""; };
const rolHTML = b => b?.rol ? `<em class="rolt ${b.rol}">${b.rol === "lider" ? "Líder" : "Auxiliar"}</em>` : "";
const iniciales = n => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const colorDe = b => sede(b?.grupo)?.color || "#D6C29C";
const enTurnoDia = (i, f = "todas") => S.bars.filter(b => { const c = celda(b.id, i); return c?.t === "w" && (f === "todas" || c.sede === f); });
// Línea de tiempo de 5:00 a 23:00
const T0 = 300, T1 = 1380;
function lineaTiempo(c) {
  const segs = (c?.t === "w" ? c.tramos : []).map(t => { let a = minutos(t.ini), z = minutos(t.fin); if (z <= a) z += 1440; const l = Math.max(0, (a - T0) / (T1 - T0) * 100), w = Math.min(100 - l, (z - a) / (T1 - T0) * 100); return `<u style="left:${l}%;width:${w}%"></u>`; }).join("");
  return `<span class="tl" style="--c:${esc(sede(c?.sede)?.color || "#D6C29C")}">${segs}<span class="tk" style="left:${(720 - T0) / 10.8}%"></span><span class="tk" style="left:${(1020 - T0) / 10.8}%"></span></span>`;
}

// ── Pintado ──
let rafP = 0;
const cortado = nn => nn.scrollWidth > nn.clientWidth + 1;
function ajustarLideres() {
  const cajas = $$("th.nom, .mn").filter(c => c.querySelector(".nn") && c.clientWidth > 0);
  cajas.forEach(c => { c.classList.remove("largo"); c.querySelector(".nn").style.fontSize = ""; });
  // 1) si el nombre se corta junto a la píldora, la píldora va encima en la esquina superior derecha
  cajas.forEach(c => { if (c.querySelector(".rolt") && cortado(c.querySelector(".nn"))) c.classList.add("largo"); });
  // 2) un solo tamaño para todos: el mayor que deja cada nombre completo en una línea
  let menor = Infinity;
  cajas.forEach(c => {
    const nn = c.querySelector(".nn");
    let s = parseFloat(getComputedStyle(nn).fontSize);
    while (cortado(nn) && s > 11) { s -= 0.5; nn.style.fontSize = s + "px"; }
    menor = Math.min(menor, s);
  });
  if (isFinite(menor)) cajas.forEach(c => { c.querySelector(".nn").style.fontSize = menor + "px"; });
}
function pintar() { cancelAnimationFrame(rafP); rafP = requestAnimationFrame(() => { pintarYa(); ajustarLideres(); }); }
window.addEventListener("resize", () => { clearTimeout(window._ajL); window._ajL = setTimeout(ajustarLideres, 120); });
function pintarYa() {
  $("#rango").textContent = rangoTxt(S.key);
  const esta = S.key === claveDe(domingoDe(new Date()));
  const dif = Math.round((deClave(S.key) - domingoDe(new Date())) / 864e5 / 7);
  $("#notaSem").innerHTML = `<span>${mesTxt(S.key)}</span>${esta ? `<span class="chip-sem">Esta semana</span>` : `<span class="chip-sem otra">${dif > 0 ? "En " + dif : "Hace " + -dif} semana${Math.abs(dif) > 1 ? "s" : ""}</span><button type="button" id="irHoy">Volver a hoy</button>`}`;
  pintarFiltro(); pintarVista();
  if (S.vista === "equipo" && !$("#vEquipo").contains(document.activeElement)) pintarEquipo();
  if (S.vista === "enviar") programarImagen();
}
function pintarFiltro() {
  if (S.filtro !== "todas" && !sede(S.filtro)) S.filtro = "todas";
  const d = S.dia, dia = DIAS_L[d].toLowerCase();
  const card = (id, nombre, color, bs, n) => `<button type="button" class="tcard" data-f="${esc(id)}" aria-pressed="${id === S.filtro}" style="--c:${esc(color)}"><b class="tc-nom">${esc(nombre)}</b><span class="tc-sub"><strong>${n}</strong> en turno</span><span class="avs">${bs.slice(0, 5).map(b => `<i style="--c:${esc(colorDe(b))}">${esc(iniciales(b.nombre))}</i>`).join("")}${bs.length > 5 ? `<i class="mas">+${bs.length - 5}</i>` : ""}</span></button>`;
  $("#filtro").innerHTML = card("todas", "Todas", "#440303", S.bars, enTurnoDia(d).length) +
    sedes().map(s => card(s.id, s.nombre, s.color, S.bars.filter(b => b.grupo === s.id), enTurnoDia(d, s.id).length)).join("");
}
function htmlDia(b, d) {
  const c = celda(b.id, d), lbl = `${esc(b.nombre)}, ${DIAS_L[d]}`;
  if (!c) return `<td colspan="2" class="dia"><div class="vac"><button type="button" class="bloque vacio" data-b="${esc(b.id)}" data-d="${d}" aria-label="${lbl}: poner horario"><span>+ Horario</span></button><button type="button" class="qdesc" data-qd="${esc(b.id)}" data-d="${d}" aria-label="${lbl}: descanso">Descanso</button></div></td>`;
  if (c.t === "desc" || c.t === "vac") { const ta = c.t === "vac" ? "Vacaciones" : "Descanso"; return `<td colspan="2" class="dia"><button type="button" class="bloque desc" data-b="${esc(b.id)}" data-d="${d}" aria-label="${lbl}: ${ta.toLowerCase()}"><span>${ta}</span></button></td>`; }
  const s = sede(c.sede), otra = c.sede && c.sede !== b.grupo;
  const fuera = S.filtro !== "todas" && c.sede !== S.filtro;
  const tr = c.tramos || [];
  const filas = [0, 1].map(i => `<span>${hh(tr[i]?.ini)}</span><span>${hh(tr[i]?.fin)}</span>`).join("");
  return `<td colspan="2" class="dia"><button type="button" class="bloque w${fuera ? " fuera" : ""}" style="--c:${esc(s?.color || "#D6C29C")}" data-b="${esc(b.id)}" data-d="${d}" aria-label="${lbl}: ${tr.map(t => `de ${hh(t.ini)} a ${hh(t.fin)}`).join(" y ")}${s ? " en " + esc(s.nombre) : ""}">${filas}${otra || c.nota ? `<em>${otra ? esc(s?.corto || "") : ""}${otra && c.nota ? " · " : ""}${c.nota ? esc(c.nota) : ""}</em>` : ""}</button></td>`;
}
function htmlHoras(b) {
  const h = horasDe(b.id), L = limite(), dif = Math.round((L - h.h) * 10) / 10, est = dif < 0 ? "pasa" : dif === 0 ? "ok" : "";
  return `<td class="hrs ${est}"><b>${fmtHoras(h.h)}</b><small>/${L} h</small><i><u style="width:${Math.min(100, h.h / L * 100)}%"></u></i><em>${dif > 0 ? `faltan ${fmtHoras(dif)}` : dif === 0 ? "completo" : `sobran ${fmtHoras(-dif)}`}${h.d === 7 ? " · sin descanso" : ""}</em></td>`;
}
function pintarVista() { MOVIL.matches ? pintarMovil() : pintarTabla(); }
function htmlFila(b, d) {
  const c = celda(b.id, d), h = horasDe(b.id), L = limite(), est = h.h > L + .05 ? "pasa" : Math.abs(h.h - L) < .05 ? "ok" : "";
  let der;
  if (!c) der = `<span class="qacc"><span class="masm">+ Horario</span><span class="qdesc" data-qd="${esc(b.id)}" data-d="${d}" role="button">Descanso</span></span>`;
  else if (c.t === "desc" || c.t === "vac") der = `<span class="descm">${c.t === "vac" ? "Vacaciones" : "Descanso"}</span>`;
  else { const s = sede(c.sede); der = `<span class="tr" style="--c:${esc(s?.color || "#D6C29C")}">${(c.tramos || []).map(t => `<b>${hh(t.ini)} – ${hh(t.fin)}</b>`).join("")}${c.sede !== b.grupo && s ? `<small>en ${esc(s.nombre)}</small>` : ""}</span>`; }
  return `<div class="mrow${S.filtro !== "todas" && c?.t === "w" && c.sede !== S.filtro ? " fuera" : ""}">
    <button type="button" class="av" data-sem="${esc(b.id)}" style="--c:${esc(colorDe(b))}" aria-label="Ver la semana de ${esc(b.nombre)}">${esc(iniciales(b.nombre))}</button>
    <button type="button" class="mdia" data-b="${esc(b.id)}" data-d="${d}" aria-label="Editar ${esc(b.nombre)}, ${DIAS_L[d]}">
      <span class="mn"><b><span class="nn">${esc(b.nombre)}</span>${rolHTML(b)}</b><small class="${est}"><span class="mb"><u style="width:${Math.min(100, h.h / L * 100)}%"></u></span>${fmtHoras(h.h)} de ${L} h</small></span>${der}
      ${c?.t === "w" ? lineaTiempo(c) : ""}</button></div>`;
}
function pintarMovil() {
  const v = $("#vista"), hoy = claveDe(new Date()), d = S.dia;
  if (!S.bars.length) { v.innerHTML = `<div class="vacio"><b>Empecemos</b>Agrega a los baristas en Equipo.<div style="margin-top:14px"><button type="button" class="btn pri" data-ir="equipo">Ir a Equipo</button></div></div>`; return; }
  const gs = grupos();
  const enTurno = i => S.bars.filter(b => { const c = celda(b.id, i); return c?.t === "w" && (S.filtro === "todas" || c.sede === S.filtro); }).length;
  v.innerHTML = `<div class="mdias" id="mdias">${SEMANA.map(i => { const f = fechaDe(i); return `<button type="button" data-dia="${i}" aria-pressed="${i === d}" class="${claveDe(f) === hoy ? "hoy" : ""}"><small>${DIAS[i]}</small><b>${f.getDate()}</b><i>${enTurno(i) || ""}</i></button>`; }).join("")}</div>
    <div class="mtit"><h2>${DIAS_L[d]} ${fechaDe(d).getDate()}</h2><span>${enTurno(d)} en turno</span></div>
    <div class="mlista" id="mlista">${gs.length ? gs.map(g => { const n = g.bars.filter(b => { const c = celda(b.id, d); return c?.t === "w"; }).length; return `<section class="mg" style="--c:${esc(g.color || "#D6C29C")}"><header class="mgcab"><b>${esc(g.nombre)}</b><span><strong>${n}</strong> de ${g.bars.length} en turno</span>${liderHTML(g)}<button type="button" class="link chico" data-addb="${esc(g.id)}">+ Barista</button></header><div class="mcard">${g.bars.map(b => htmlFila(b, d)).join("")}</div>${n ? `<div class="escala"><span>5:00</span><span>12:00</span><span>17:00</span><span>23:00</span></div>` : ""}</section>`; }).join("") : `<div class="vacio"><b>Nadie en esta tienda</b>Ningún barista trabaja en ella esta semana.</div>`}</div>`;
}
function pintarTabla() {
  const gs = grupos(), v = $("#vista"), hoy = claveDe(new Date());
  if (!S.bars.length) { v.innerHTML = `<div class="vacio"><b>Empecemos</b>Agrega a los baristas en Equipo.<div style="margin-top:14px"><button type="button" class="btn pri" data-ir="equipo">Ir a Equipo</button></div></div>`; return; }
  if (!gs.length) { v.innerHTML = `<div class="vacio"><b>Nadie en esta tienda</b>Ningún barista la tiene como tienda ni trabaja en ella esta semana.</div>`; return; }
  const sc = $("#tablaWrap")?.scrollLeft;
  v.innerHTML = `<div class="tabla-wrap" id="tablaWrap"><table class="malla">
    <colgroup><col class="c-b">${SEMANA.map(() => `<col class="c-h"><col class="c-h">`).join("")}<col class="c-x"></colgroup>
    <thead><tr><th rowspan="2" class="st st2">Barista</th>${SEMANA.map(i => { const f = fechaDe(i); return `<th colspan="2" class="dcab${claveDe(f) === hoy ? " hoy" : ""}">${DIAS_L[i]}<small>${fCorta(f)}</small></th>`; }).join("")}<th rowspan="2" class="hcab">Horas</th></tr>
    <tr class="es">${SEMANA.map(() => `<th>Entrada</th><th>Salida</th>`).join("")}</tr></thead>
    <tbody>${gs.map(g => `<tr class="gcab" data-gid="${esc(g.id)}" style="--c:${esc(g.color || "#D6C29C")}"><th colspan="16"><div><b>${esc(g.nombre)}</b><span>${g.bars.length} barista${g.bars.length === 1 ? "" : "s"}</span>${liderHTML(g)}<button type="button" class="link chico" data-addb="${esc(g.id)}">+ Barista</button></div></th></tr>` + g.bars.map((b, j) => `<tr data-fila="${esc(b.id)}" style="--c:${esc(g.color || "#D6C29C")}"><th class="st st2 nom"><button type="button" class="nomb" draggable="true" data-drag="${esc(b.id)}" data-sem="${esc(b.id)}"><i class="av" style="--c:${esc(colorDe(b))}">${esc(iniciales(b.nombre))}</i><span><span class="nn">${esc(b.nombre)}</span>${rolHTML(b)}</span></button></th>${SEMANA.map(i => htmlDia(b, i)).join("")}${htmlHoras(b)}</tr>`).join("")).join("")}</tbody></table></div>`;
  const w = $("#tablaWrap");
  if (sc != null) w.scrollLeft = sc;
  else if (!pintarTabla.hecho) { pintarTabla.hecho = true; const i = new Date().getDay(), th = $$(".dcab", w)[i]; if (th && S.key === claveDe(domingoDe(new Date())) && w.scrollWidth > w.clientWidth + 20) w.scrollLeft = Math.max(0, th.offsetLeft - 210); }
}

// ── Editor de un día ──
let hojaCb = null;
function abrir(html, cb) { $("#hoja").innerHTML = html; hojaCb = cb; $("#capa").classList.add("on"); }
function cerrar() { $("#capa").classList.remove("on"); hojaCb = null; }
function confirmar(tit, txt, si, cb) {
  abrir(`<h2 id="hojaTit">${esc(tit)}</h2><p class="sub">${esc(txt)}</p><div class="pie"><button type="button" class="btn" data-acc="no">Cancelar</button><button type="button" class="btn pri" data-acc="si">${esc(si)}</button></div>`, e => {
    const a = e.target.closest("[data-acc]")?.dataset.acc; if (a === "no") cerrar(); if (a === "si") { cerrar(); cb(); }
  });
}
function abrirDia(bid, d) {
  const b = barista(bid), c0 = celda(bid, d), f = fechaDe(d), rot = !sede(b.grupo), habit = turnoHabitual(bid);
  const st = { dias: new Set([d]), sede: c0?.t === "w" ? c0.sede : sedePara(b, d), otro: false, verTienda: rot, mas: false,
    tramos: structuredClone(c0?.t === "w" && c0.tramos?.length ? c0.tramos : [{ ini: "", fin: "" }]), nota: c0?.nota || "" };
  const actual = p => c0?.t === "w" && JSON.stringify(c0.tramos) === JSON.stringify(p.tramos);
  const leer = () => { $$("#hoja [data-ti]").forEach(inp => { const [i, k] = inp.dataset.ti.split("."); if (st.tramos[i]) st.tramos[i][k] = inp.value; }); const n = $("#hNota"); if (n) st.nota = n.value.trim(); };
  const aplicar = c => {
    if (c?.t === "w" && st.nota) c.nota = st.nota;
    const dias = [...st.dias].sort(); cerrar();
    asignarVarias(dias.map(i => [bid, i, c]), `${c?.t === "desc" ? "Descanso" : c?.t === "vac" ? "Vacaciones" : "Horario"} de ${b.nombre.split(" ")[0]} ${dias.length > 1 ? `listo para ${dias.length} días` : `listo para el ${DIAS_L[d].toLowerCase()}`}`);
  };
  const s0 = () => sede(st.sede);
  const dibujar = () => {
    const y = $("#hoja").scrollTop;
    abrir(`<div class="fcab"><span class="av grande" style="--c:${esc(colorDe(b))}">${esc(iniciales(b.nombre))}</span><div><h2 id="hojaTit">${esc(b.nombre)}</h2><p class="sub" style="margin:0">${DIAS_L[d]} ${f.getDate()} de ${MESES_L[f.getMonth()]}</p></div><button type="button" class="cerrarx" data-acc="cerrar" aria-label="Cerrar">✕</button></div>

      <div class="paso1"><span class="lbl2">Días</span><div class="diasr">${SEMANA.map(i => `<button type="button" data-c="${i}" aria-pressed="${st.dias.has(i)}"><small>${DIAS[i].slice(0, 1)}</small>${fechaDe(i).getDate()}</button>`).join("")}</div>
        <button type="button" class="link chico" data-acc="todos">${st.dias.size === 7 ? "Solo este día" : "Toda la semana"}</button></div>

      <div class="tienda1" style="--c:${esc(s0()?.color || "#D6C29C")}">${st.verTienda ? `<span class="lbl2">Tienda</span><div class="tiendasg">${sedes().map(s => `<button type="button" data-s="${esc(s.id)}" aria-pressed="${st.sede === s.id}" style="--c:${esc(s.color)}">${esc(s.nombre)}</button>`).join("")}</div>`
        : `<span class="tlinea"><i></i>${esc(s0()?.nombre || "Sin tienda")}</span><button type="button" class="link chico" data-acc="tienda">Cambiar tienda</button>`}</div>

      ${st.otro ? `<div class="otro"><span class="lbl2">Otro horario</span>
          ${st.tramos.map((t, i) => `<div class="tramo"><input class="campo" type="time" data-ti="${i}.ini" value="${esc(t.ini)}" aria-label="Entrada ${i + 1}"><span class="flechita">→</span><input class="campo" type="time" data-ti="${i}.fin" value="${esc(t.fin)}" aria-label="Salida ${i + 1}">${i ? `<button type="button" class="x" data-acc="sinT2" aria-label="Quitar">✕</button>` : `<span></span>`}</div>`).join("")}
          ${st.tramos.length < 2 ? `<button type="button" class="link chico" data-acc="t2">+ Partir el turno</button>` : ""}
          <p class="total" id="hTotal">${fmtHoras(st.tramos.reduce((n, t) => n + duracion(t.ini, t.fin), 0))} h</p>
          <div class="pie" style="margin-top:12px"><button type="button" class="btn" data-acc="volver">Volver</button><button type="button" class="btn pri" data-acc="ok">Guardar</button></div></div>`
      : `<span class="lbl2">Horario</span><div class="fichas">${habit ? `<button type="button" class="ficha" data-p="__habit" style="--c:${esc(s0()?.color || "#D6C29C")}"><b>Su turno</b>${habit.map(t => `<span>${hh(t.ini)} – ${hh(t.fin)}</span>`).join("")}</button>` : ""}${plantillas().map(p => `<button type="button" class="ficha${actual(p) ? " act" : ""}" data-p="${esc(p.id)}" style="--c:${esc(s0()?.color || "#D6C29C")}"><b>${esc(p.nombre)}</b>${p.tramos.map(t => `<span>${hh(t.ini)} – ${hh(t.fin)}</span>`).join("")}</button>`).join("")}
          <button type="button" class="ficha descf${c0?.t === "desc" ? " act" : ""}" data-acc="desc"><b>Descanso</b><span>Día libre</span></button>
          <button type="button" class="ficha vacf${c0?.t === "vac" ? " act" : ""}" data-acc="vac"><b>Vacaciones</b><span>Días fuera</span></button>
          <button type="button" class="ficha otrof" data-acc="otro"><b>Otro horario</b><span>Escribir horas</span></button></div>`}

      ${c0 && !st.otro ? `<button type="button" class="link chico" data-acc="vaciar">Dejar libre este día</button>` : ""}
      <button type="button" class="link chico mas-op" data-acc="mas">${st.mas ? "Menos opciones" : "Más opciones"}</button>
      ${st.mas ? `<div class="masop"><span class="lbl2">Nota</span><input class="campo" id="hNota" maxlength="40" placeholder="Ej.: abre caja" value="${esc(st.nota)}">
        ${c0 ? `<span class="lbl2">Mover este día a</span><div class="diasr chicos">${SEMANA.map(i => `<button type="button" data-mv="${i}"${i === d ? " disabled" : ""}><small>${DIAS[i].slice(0, 1)}</small>${fechaDe(i).getDate()}</button>`).join("")}</div>
        <button type="button" class="btn vaciarb" data-acc="vaciar">Vaciar ${DIAS_L[d].toLowerCase()}</button>` : ""}
        <button type="button" class="link chico" data-acc="semana">Ver la semana de ${esc(b.nombre.split(" ")[0])}</button></div>` : ""}`, e => {
      const q = e.target.closest("button"); if (!q) return;
      leer();
      if (q.dataset.c) { const i = Number(q.dataset.c); if (i === d) return; st.dias.has(i) ? st.dias.delete(i) : st.dias.add(i); return dibujar(); }
      if (q.dataset.s) { st.sede = q.dataset.s; st.verTienda = rot; return dibujar(); }
      if (q.dataset.p) { const p = q.dataset.p === "__habit" ? { tramos: habit } : plantillas().find(x => x.id === q.dataset.p); st.tramos = structuredClone(p.tramos); st.otro = true; dibujar(); return MOVIL.matches || $("#hoja [data-ti='0.ini']")?.focus(); }
      if (q.dataset.mv) { const d1 = Number(q.dataset.mv); cerrar(); return asignarVarias([[bid, d, celda(bid, d1)], [bid, d1, celda(bid, d)]], `${DIAS_L[d]} pasó al ${DIAS_L[d1].toLowerCase()}`); }
      const a = q.dataset.acc;
      if (a === "cerrar") return cerrar();
      if (a === "todos") { st.dias = st.dias.size === 7 ? new Set([d]) : new Set(SEMANA); return dibujar(); }
      if (a === "tienda") { st.verTienda = true; return dibujar(); }
      if (a === "desc") return aplicar({ t: "desc" });
      if (a === "vac") return aplicar({ t: "vac" });
      if (a === "otro") { st.otro = true; dibujar(); return MOVIL.matches || $("#hoja [data-ti='0.ini']")?.focus(); }
      if (a === "volver") { st.otro = false; return dibujar(); }
      if (a === "t2") { st.tramos.push({ ini: "", fin: "" }); return dibujar(); }
      if (a === "sinT2") { st.tramos = st.tramos.slice(0, 1); return dibujar(); }
      if (a === "mas") { st.mas = !st.mas; return dibujar(); }
      if (a === "semana") { cerrar(); return setTimeout(() => abrirSemana(bid), 60); }
      if (a === "vaciar") { cerrar(); return asignarVarias([[bid, d, null]], `${DIAS_L[d]} vacío`); }
      if (a === "ok") {
        const tr = st.tramos.filter(t => t.ini && t.fin);
        if (!tr.length) { $("#hTotal").textContent = "Escribe la entrada y la salida"; $("#hTotal").classList.add("mal"); return; }
        return aplicar({ t: "w", sede: st.sede, tramos: tr });
      }
    });
    $("#hoja").scrollTop = y;
  };
  dibujar();
}
let hy0 = null;
$("#hoja").addEventListener("touchstart", e => { const h = $("#hoja"); if (h.scrollTop > 0 || e.target.closest("input,textarea")) return; hy0 = e.touches[0].clientY; }, { passive: true });
$("#hoja").addEventListener("touchmove", e => { if (hy0 == null) return; const dy = e.touches[0].clientY - hy0; if (dy > 0) $("#hoja").style.transform = `translateY(${dy}px)`; }, { passive: true });
$("#hoja").addEventListener("touchend", e => { if (hy0 == null) return; const dy = e.changedTouches[0].clientY - hy0; hy0 = null; $("#hoja").style.transform = ""; if (dy > 110) cerrar(); }, { passive: true });
$("#capa").addEventListener("click", e => { if (e.target.id === "capa") return cerrar(); hojaCb?.(e); });
$("#capa").addEventListener("input", e => {
  if (!e.target.dataset.ti) return;
  let n = 0; $$("#hoja .tramo").forEach(r => { const [a, b] = $$("input", r).map(x => x.value); n += duracion(a, b); });
  const t = $("#hTotal"); if (t) { t.textContent = `${fmtHoras(n)} h`; t.classList.remove("mal"); }
});
$("#capa").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); $("#hoja [data-acc=ok], #hoja [data-acc=si], #hoja [data-acc=crear]")?.click(); } });
addEventListener("keydown", e => { if (e.key === "Escape") cerrar(); });

function opcionesGrupo(sel) {
  return sedes().map(s => `<option value="${esc(s.id)}"${s.id === sel ? " selected" : ""}>${esc(s.nombre)}</option>`).join("") + `<option value="${ROT}"${!sede(sel) ? " selected" : ""}>Rotante</option>`;
}
function abrirAlta(gid) {
  const todos = [...local.bars].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const opts = todos.map(b => `<option value="${esc(b.id)}">${esc(b.nombre)} · ${esc(sede(b.grupo)?.nombre || "sin tienda")}</option>`).join("");
  abrir(`<h2 id="hojaTit">Nuevo barista</h2><p class="sub">Elige uno de tu lista para moverlo a otra tienda, o escribe alguien nuevo.</p>
    <span class="lbl2">Barista</span><select class="campo" id="aPick"><option value="">+ Nuevo barista</option>${opts}</select>
    <div id="aNuevo"><span class="lbl2">Nombre</span><input class="campo" id="aNom" placeholder="Nombre y apellido" autocomplete="off"></div>
    <span class="lbl2">Tienda</span><select class="campo" id="aGrp">${opcionesGrupo(gid)}</select>
    <span class="lbl2">Rol</span><select class="campo" id="aRol"><option value="">Sin rol</option><option value="lider">Líder</option><option value="auxiliar">Auxiliar</option></select>
    <div class="pie"><button type="button" class="btn" data-acc="no">Cancelar</button><button type="button" class="btn pri" data-acc="si">Agregar</button></div>`, e => {
    const a = e.target.closest("[data-acc]")?.dataset.acc;
    if (a === "no") return cerrar();
    if (a === "si") {
      const pick = $("#aPick").value, grp = $("#aGrp").value, rol = $("#aRol").value;
      if (pick) {
        const b = local.bars.find(x => x.id === pick); if (!b) return;
        b.grupo = grp; b.rol = rol;
        cerrar(); cambio(); pintarEquipo(); pintar(); aviso(`${b.nombre} ahora está en ${sede(grp)?.nombre || "su tienda"}`); return;
      }
      const n = $("#aNom").value.trim(); if (!n) return $("#aNom").focus();
      local.bars.push({ id: uid("b"), nombre: n, grupo: grp, rol, orden: Math.max(-1, ...S.bars.map(b => b.orden ?? 0)) + 1 });
      cerrar(); cambio(); pintarEquipo(); pintar(); aviso(`${n} agregado`);
    }
  });
  setTimeout(() => {
    const sel = $("#aPick"); if (!sel) return;
    sel.onchange = () => { const nuevo = !sel.value; $("#aNuevo").style.display = nuevo ? "" : "none"; if (nuevo) $("#aNom").focus(); };
    $("#aNom")?.focus();
  }, 80);
}

// ── La semana de un barista ──
function textoBarista(b) {
  return `*Tu horario Forestal · ${b.nombre}*\nSemana ${rangoTxt(S.key, true)}\n` + SEMANA.map(i => { const c = celda(b.id, i), f = fechaDe(i); return `\n*${DIAS_L[i]} ${f.getDate()}:* ${!c ? "sin asignar" : c.t === "desc" ? "Descanso" : c.t === "vac" ? "Vacaciones" : `${(c.tramos || []).map(t => `${hh(t.ini)}–${hh(t.fin)}`).join(" y ")} · ${sede(c.sede)?.nombre || ""}`}`; }).join("") + `\n\nTotal: ${fmtHoras(horasDe(b.id).h)} h`;
}
function abrirSemana(bid) {
  const b = barista(bid), h = horasDe(bid), L = limite(), pct = Math.min(1, h.h / L), est = h.h > L + .05 ? "pasa" : Math.abs(h.h - L) < .05 ? "ok" : "";
  const R0 = 26, C = 2 * Math.PI * R0;
  abrir(`<div class="semcab" style="--c:${esc(colorDe(b))}"><span class="av grande">${esc(iniciales(b.nombre))}</span><div><h2 id="hojaTit">${esc(b.nombre)}</h2><p class="sub" style="margin:0">${sede(b.grupo)?.nombre || "Rotante"}, semana del ${rangoTxt(S.key)}</p></div>
      <svg class="anillo ${est}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R0}"/><circle cx="32" cy="32" r="${R0}" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - pct)}"/><text x="32" y="31">${fmtHoras(h.h)}</text><text x="32" y="44" class="t2">de ${L} h</text></svg></div>
    <div class="semlista">${SEMANA.map(i => { const c = celda(bid, i), f = fechaDe(i), s = sede(c?.sede); return `<button type="button" class="semd" data-b="${esc(bid)}" data-d="${i}" style="--c:${esc(s?.color || "#D6C29C")}"><span class="sd"><small>${DIAS[i]}</small><b>${f.getDate()}</b></span><span class="sx">${!c ? `<em>Sin asignar</em>` : (c.t === "desc" || c.t === "vac") ? `<span class="descm">${c.t === "vac" ? "Vacaciones" : "Descanso"}</span>` : `<b>${(c.tramos || []).map(t => `${hh(t.ini)} – ${hh(t.fin)}`).join("<br>")}</b><small><i></i>${esc(s?.nombre || "")}, ${fmtHoras(horasCelda(c))} h</small>`}</span>${c?.t === "w" ? lineaTiempo(c) : ""}</button>`; }).join("")}</div>
    <div class="masop" style="margin-top:14px"><span class="lbl2">Datos del barista</span>
      <input class="campo" id="eNom" value="${esc(b.nombre)}" aria-label="Nombre">
      <select class="campo" id="eGrp" aria-label="Tienda">${opcionesGrupo(b.grupo)}</select>
      <select class="campo" id="eRol" aria-label="Rol"><option value="">Sin rol</option><option value="lider"${b.rol === "lider" ? " selected" : ""}>Líder</option><option value="auxiliar"${b.rol === "auxiliar" ? " selected" : ""}>Auxiliar</option></select>
      <div class="dos"><button type="button" class="btn" data-acc="datos">Guardar datos</button><button type="button" class="btn vaciarb" data-acc="quitar">Quitar de la lista</button></div></div>
    <div class="pie"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(textoBarista(b))}" target="_blank" rel="noopener">Enviarle su horario</a><button type="button" class="btn pri" data-acc="cerrar">Listo</button></div>`, e => {
    const q = e.target.closest("button"); if (!q) return;
    if (q.dataset.acc === "cerrar") return cerrar();
    if (q.dataset.acc === "datos") {
      const n = $("#eNom").value.trim(); if (!n) return $("#eNom").focus();
      b.nombre = n; b.grupo = $("#eGrp").value; b.rol = $("#eRol").value;
      cambio(); pintarEquipo(); pintar(); return aviso(`Datos de ${n} guardados`);
    }
    if (q.dataset.acc === "quitar") return confirmar(`¿Quitar a ${b.nombre}?`, "Deja de aparecer en el horario. Sus horarios de esta semana también se quitan.", "Quitar", () => {
      local.bars.splice(local.bars.indexOf(b), 1); cambio(); pintarEquipo(); pintar(); aviso(`${b.nombre.split(" ")[0]} quitado de la lista`);
    });
    if (q.dataset.d) { cerrar(); setTimeout(() => abrirDia(q.dataset.b, Number(q.dataset.d)), 60); }
  });
}

// ── Arrastrar: mover un día a otro día o a otro barista (intercambia) ──
const DR = { on: false, el: null, b: null, d: 0, x: 0, y: 0, t: 0, ghost: null, sobre: null, tactil: false, hecho: false };
function empezar() {
  DR.on = DR.hecho = true;
  const r = DR.el.getBoundingClientRect();
  DR.ghost = DR.el.cloneNode(true); DR.ghost.classList.add("fantasma");
  Object.assign(DR.ghost.style, { width: r.width + "px", height: r.height + "px", left: (DR.x - r.width / 2) + "px", top: (DR.y - r.height / 2) + "px" });
  document.body.appendChild(DR.ghost); DR.el.classList.add("arrastrando"); document.body.classList.add("moviendo"); navigator.vibrate?.(15);
}
function terminar(soltar) {
  clearTimeout(DR.t);
  if (DR.on && soltar && DR.sobre) {
    const b1 = DR.sobre.dataset.b, d1 = Number(DR.sobre.dataset.d);
    if (b1 !== DR.b || d1 !== DR.d) {
      const a = celda(DR.b, DR.d), z = celda(b1, d1);
      const n0 = barista(DR.b)?.nombre.split(" ")[0], n1 = barista(b1)?.nombre.split(" ")[0];
      asignarVarias([[DR.b, DR.d, z], [b1, d1, a]], b1 === DR.b ? `${n0}: ${DIAS[DR.d]} pasó al ${DIAS[d1]}` : `${n0} y ${n1} intercambiados`);
    }
  }
  DR.ghost?.remove(); DR.el?.classList.remove("arrastrando"); DR.sobre?.classList.remove("destino"); document.body.classList.remove("moviendo");
  Object.assign(DR, { on: false, el: null, ghost: null, sobre: null });
}
$("#vista").addEventListener("pointerdown", e => {
  const el = e.target.closest(".bloque"); if (!el || el.classList.contains("vacio") || e.button > 0) return;
  Object.assign(DR, { el, b: el.dataset.b, d: Number(el.dataset.d), x: e.clientX, y: e.clientY, tactil: e.pointerType !== "mouse", hecho: false });
  if (DR.tactil) DR.t = setTimeout(empezar, 300);
});
addEventListener("pointermove", e => {
  if (!DR.el) return;
  if (!DR.on) { if (Math.hypot(e.clientX - DR.x, e.clientY - DR.y) > 8) { if (DR.tactil) { clearTimeout(DR.t); DR.el = null; return; } DR.x = e.clientX; DR.y = e.clientY; empezar(); } else return; }
  DR.ghost.style.left = (e.clientX - DR.ghost.offsetWidth / 2) + "px"; DR.ghost.style.top = (e.clientY - DR.ghost.offsetHeight / 2) + "px";
  const bajo = document.elementFromPoint(e.clientX, e.clientY)?.closest(".bloque");
  if (bajo !== DR.sobre) { DR.sobre?.classList.remove("destino"); DR.sobre = bajo; bajo?.classList.add("destino"); }
  const w = $("#tablaWrap"); if (w) { const r = w.getBoundingClientRect(); if (e.clientX > r.right - 50) w.scrollLeft += 14; else if (e.clientX < r.left + 260) w.scrollLeft -= 14; }
});
addEventListener("pointerup", () => { if (DR.el) terminar(true); });
addEventListener("pointercancel", () => { if (DR.el) terminar(false); });
addEventListener("touchmove", e => { if (DR.on) e.preventDefault(); }, { passive: false });
$("#vista").addEventListener("dragstart", e => {
  const n = e.target.closest?.("[data-drag]"); if (!n) return;
  e.dataTransfer.setData("text/plain", n.dataset.drag); e.dataTransfer.effectAllowed = "move";
  document.body.classList.add("arrastrando");
});
$("#vista").addEventListener("dragend", () => { document.body.classList.remove("arrastrando"); $$(".gcab.soltar").forEach(r => r.classList.remove("soltar")); });
$("#vista").addEventListener("dragover", e => {
  const t = e.target.closest?.(".gcab[data-gid]"); if (!t || !document.body.classList.contains("arrastrando")) return;
  e.preventDefault(); $$(".gcab.soltar").forEach(r => { if (r !== t) r.classList.remove("soltar"); }); t.classList.add("soltar");
});
$("#vista").addEventListener("dragleave", e => { const t = e.target.closest?.(".gcab[data-gid]"); if (t && !t.contains(e.relatedTarget)) t.classList.remove("soltar"); });
$("#vista").addEventListener("drop", e => {
  const t = e.target.closest?.(".gcab[data-gid]"); if (!t) return;
  e.preventDefault(); t.classList.remove("soltar"); document.body.classList.remove("arrastrando");
  const id = e.dataTransfer.getData("text/plain"), b = barista(id), gid = t.dataset.gid;
  if (!b || !gid || b.grupo === gid) return;
  const nombreTienda = sede(gid)?.nombre || "Rotantes";
  b.grupo = gid; cambio(); pintar(); aviso(`${b.nombre} ahora está en ${nombreTienda}`);
});
$("#vista").addEventListener("click", e => {
  if (DR.hecho) { DR.hecho = false; return; }
  const ab = e.target.closest("[data-addb]"); if (ab) return abrirAlta(ab.dataset.addb);
  const qd = e.target.closest("[data-qd]"); if (qd) { e.stopPropagation(); return asignarVarias([[qd.dataset.qd, Number(qd.dataset.d), { t: "desc" }]], `${barista(qd.dataset.qd)?.nombre.split(" ")[0]} descansa el ${DIAS_L[Number(qd.dataset.d)].toLowerCase()}`); }
  const sm = e.target.closest("[data-sem]"); if (sm) return abrirSemana(sm.dataset.sem);
  const bl = e.target.closest(".bloque, .mdia"); if (bl) return abrirDia(bl.dataset.b, Number(bl.dataset.d));
  const dd = e.target.closest("[data-dia]"); if (dd) { cambiarDia(Number(dd.dataset.dia) - S.dia); return; }
  const g = e.target.closest("[data-ir]"); if (g) ir(g.dataset.ir);
});
$("#vista").addEventListener("contextmenu", e => { if (e.target.closest(".bloque")) e.preventDefault(); });

// Cambiar de día en el celular (con deslizamiento lateral); pasa de semana en los extremos
function cambiarDia(n) {
  if (!n) return;
  let d = S.dia + n;
  if (d < 0 || d > 6) { fijarSemana(claveDe(masDias(deClave(S.key), d < 0 ? -7 : 7))); enlazar(); d = (d + 7) % 7; }
  S.dia = d; pintar();
  requestAnimationFrame(() => requestAnimationFrame(() => { const l = $("#mlista"); if (l) { l.classList.add(n > 0 ? "entra-der" : "entra-izq"); } const b = $(`#mdias [data-dia="${S.dia}"]`); b?.scrollIntoView({ inline: "center", block: "nearest" }); }));
}
let tx0 = 0, ty0 = 0, tz = false;
$("#vista").addEventListener("touchstart", e => { if (!e.target.closest("#mlista")) return; const t = e.touches[0]; tx0 = t.clientX; ty0 = t.clientY; tz = true; }, { passive: true });
$("#vista").addEventListener("touchend", e => {
  if (!tz) return; tz = false; const t = e.changedTouches[0], dx = t.clientX - tx0, dy = t.clientY - ty0;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) cambiarDia(dx < 0 ? 1 : -1);
}, { passive: true });
MOVIL.addEventListener?.("change", () => pintar());

// Turno habitual: el horario que más veces tuvo este barista en las semanas guardadas
function turnoHabitual(bid) {
  const cuenta = new Map();
  Object.values(local.sem || {}).forEach(sem => Object.values(sem?.[bid]?.dias || {}).forEach(c => {
    if (c?.t === "w" && c.tramos?.length) { const k = JSON.stringify((c.tramos || []).map(t => ({ ini: t.ini, fin: t.fin }))); cuenta.set(k, (cuenta.get(k) || 0) + 1); }
  }));
  if (!cuenta.size) return null;
  return JSON.parse([...cuenta.entries()].sort((a, b) => b[1] - a[1])[0][0]);
}

// ── Semana: copiar / vaciar ──
function copiarAnterior() {
  const prev = local.sem[claveDe(masDias(deClave(S.key), -7))];
  if (!prev || !Object.keys(prev).length) return aviso("La semana anterior está vacía");
  const hacer = () => { const lista = []; S.bars.forEach(b => SEMANA.forEach(i => lista.push([b.id, i, prev[b.id]?.dias?.[i] || null]))); asignarVarias(lista, "Semana anterior copiada"); };
  Object.keys(S.sem).length ? confirmar("¿Reemplazar esta semana?", "Los horarios de la semana anterior reemplazan los de esta.", "Copiar", hacer) : hacer();
}
function vaciar() {
  if (!Object.keys(S.sem).length) return aviso("La semana ya está vacía");
  confirmar("¿Vaciar la semana?", `Se borran todos los horarios ${rangoTxt(S.key, true)}.`, "Vaciar", () => { const lista = []; Object.keys(S.sem).forEach(bid => SEMANA.forEach(i => lista.push([bid, i, null]))); asignarVarias(lista, "Semana vacía"); });
}

// ── Equipo ──
function pintarEquipo() {
  const opsG = id => [...sedes().map(s => `<option value="${esc(s.id)}"${s.id === id ? " selected" : ""}>${esc(s.nombre)}</option>`), `<option value="${ROT}"${id === ROT || !sede(id) ? " selected" : ""}>Rotante</option>`].join("");
  const bs = ordenados();
  $("#listaB").innerHTML = bs.map((b, i) => `<div class="reng b" data-b="${esc(b.id)}"><span class="orden"><button type="button" data-up aria-label="Subir"${i ? "" : " disabled"}>▲</button><button type="button" data-down aria-label="Bajar"${i < bs.length - 1 ? "" : " disabled"}>▼</button></span><input class="campo" data-k="nombre" value="${esc(b.nombre)}" aria-label="Nombre"><select class="campo" data-k="grupo" aria-label="Tienda">${opsG(b.grupo)}</select><select class="campo" data-k="rol" aria-label="Rol"><option value="">Sin rol</option><option value="lider"${b.rol === "lider" ? " selected" : ""}>Líder</option><option value="auxiliar"${b.rol === "auxiliar" ? " selected" : ""}>Auxiliar</option></select><button type="button" class="x" data-del aria-label="Quitar a ${esc(b.nombre)}">✕</button></div>`).join("") || `<p class="ayuda">Aún no hay baristas.</p>`;
  $("#listaS").innerHTML = sedes().map(s => `<div class="reng s" data-s="${esc(s.id)}"><input class="campo" data-k="nombre" value="${esc(s.nombre)}" aria-label="Nombre de la tienda"><input class="campo" data-k="corto" maxlength="3" value="${esc(s.corto)}" aria-label="Sigla"><button type="button" class="x" data-del aria-label="Quitar ${esc(s.nombre)}">✕</button><div class="colores">${COLORES.map(c => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="Color" aria-pressed="${s.color === c}"></button>`).join("")}</div></div>`).join("");
  $("#listaP").innerHTML = plantillas().map(p => `<div class="reng p" data-p="${esc(p.id)}"><input class="campo" data-k="nombre" value="${esc(p.nombre)}" aria-label="Nombre"><button type="button" class="x" data-del aria-label="Quitar ${esc(p.nombre)}">✕</button>
      ${[0, 1].map(i => `<div class="tr2"><span class="tn">${i + 1}</span><input class="campo" type="time" data-t="${i}.ini" value="${esc(p.tramos[i]?.ini || "")}" aria-label="Entrada ${i + 1}"><input class="campo" type="time" data-t="${i}.fin" value="${esc(p.tramos[i]?.fin || "")}" aria-label="Salida ${i + 1}"></div>`).join("")}</div>`).join("") || `<p class="ayuda">Sin horarios rápidos.</p>`;
  $("#limite").value = limite();
}
$("#vEquipo").addEventListener("change", e => {
  const el = e.target;
  if (el.id === "limite") { S.cfg.limite = Math.max(1, Math.min(80, Number(el.value) || 42)); cambio(); return pintar(); }
  if (el.id === "miWa" || el.id === "cargaCopia") return;
  const rb = el.closest("[data-b]"), rs = el.closest("[data-s]"), rp = el.closest("[data-p]"), k = el.dataset.k, v = el.value.trim();
  if (rb) { const b = barista(rb.dataset.b); if (k === "nombre" && !v) return pintarEquipo(); b[k] = v; }
  else if (rs) { const s = sede(rs.dataset.s); if (!v) return pintarEquipo(); s[k] = k === "corto" ? v.toUpperCase() : v; }
  else if (rp) {
    const p = plantillas().find(x => x.id === rp.dataset.p);
    if (k === "nombre") { if (!v) return pintarEquipo(); p.nombre = v; }
    if (el.dataset.t) { const [i, kk] = el.dataset.t.split("."); p.tramos[i] = p.tramos[i] || { ini: "", fin: "" }; p.tramos[i][kk] = v; p.tramos = p.tramos.filter((t, j) => j === 0 || t.ini || t.fin); }
  } else return;
  cambio(); pintar();
});
$("#vEquipo").addEventListener("click", e => {
  const q = e.target.closest("button"); if (!q) return;
  const rb = q.closest("[data-b]"), rs = q.closest("[data-s]"), rp = q.closest("[data-p]");
  if (rb && (q.hasAttribute("data-up") || q.hasAttribute("data-down"))) {
    const bs = ordenados(), i = bs.findIndex(b => b.id === rb.dataset.b), j = i + (q.hasAttribute("data-up") ? -1 : 1);
    if (j < 0 || j >= bs.length) return; [bs[i], bs[j]] = [bs[j], bs[i]]; bs.forEach((b, n) => b.orden = n); cambio(); pintarEquipo(); return pintar();
  }
  if (rs && q.dataset.c) { sede(rs.dataset.s).color = q.dataset.c; cambio(); pintarEquipo(); return pintar(); }
  if (!q.hasAttribute("data-del")) return;
  if (rb) { const b = barista(rb.dataset.b); confirmar(`¿Quitar a ${b.nombre}?`, "Deja de aparecer en el horario.", "Quitar", () => { local.bars.splice(local.bars.indexOf(b), 1); cambio(); pintarEquipo(); pintar(); }); }
  if (rs) { const s = sede(rs.dataset.s); confirmar(`¿Quitar la tienda ${s.nombre}?`, "Sus baristas pasan a Rotantes.", "Quitar", () => { S.cfg.sedes = S.cfg.sedes.filter(x => x !== s); S.bars.forEach(b => { if (b.grupo === s.id) b.grupo = ROT; }); cambio(); pintarEquipo(); pintar(); }); }
  if (rp) { S.cfg.plantillas = plantillas().filter(x => x.id !== rp.dataset.p); cambio(); pintarEquipo(); }
});
$("#formB").addEventListener("submit", e => { e.preventDefault(); const n = $("#nuevoB").value.trim(); if (!n) return; local.bars.push({ id: uid("b"), nombre: n, grupo: S.filtro !== "todas" ? S.filtro : (sedes()[0]?.id || ROT), orden: Math.max(-1, ...S.bars.map(b => b.orden ?? 0)) + 1 }); $("#nuevoB").value = ""; cambio(); pintarEquipo(); pintar(); $("#nuevoB").focus(); });
$("#formS").addEventListener("submit", e => { e.preventDefault(); const n = $("#nuevoS").value.trim(); if (!n) return; S.cfg.sedes.push({ id: uid("s"), nombre: n, corto: n.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, "").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || n.slice(0, 2).toUpperCase(), color: COLORES[S.cfg.sedes.length % COLORES.length] }); $("#nuevoS").value = ""; cambio(); pintarEquipo(); pintar(); });
$("#formP").addEventListener("submit", e => { e.preventDefault(); const n = $("#nuevoP").value.trim(); if (!n) return; S.cfg.plantillas = plantillas(); S.cfg.plantillas.push({ id: uid("p"), nombre: n, tramos: [{ ini: "08:00", fin: "12:00" }, { ini: "12:30", fin: "16:00" }] }); $("#nuevoP").value = ""; cambio(); pintarEquipo(); });

// ── Logo ──
const LOGO = () => (typeof LOGO_FORESTAL !== "undefined" ? LOGO_FORESTAL : null)?.script;
function logoSVG(svg, color) { const L = LOGO(); if (!L || !svg) return; const [x, y, w, h] = L.vb; svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`); svg.innerHTML = L.paths.map(([m, d]) => `<path fill="${color}" transform="matrix(${m.join(" ")})" d="${d}"/>`).join(""); }
function logoCanvas(ctx, left, top, ancho, color) { const L = LOGO(); if (!L) return 0; const [x, y, w, h] = L.vb, k = ancho / w; ctx.save(); ctx.fillStyle = color; ctx.translate(left, top); ctx.scale(k, k); ctx.translate(-x, -y); for (const [m, d] of L.paths) { ctx.save(); ctx.transform(...m); ctx.fill(new Path2D(d)); ctx.restore(); } ctx.restore(); return h * k; }

// ── Imagen para el grupo (misma estructura que la plantilla) ──
const LATO = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';
const mezcla = (a, b, t) => { const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = n(a), B = n(b); return `rgb(${A.map((v, i) => Math.round(v * t + B[i] * (1 - t))).join(",")})`; };
const ajustar = (c, txt, max, px, peso) => { let s = px; do { c.font = `${peso} ${s}px ${LATO}`; s--; } while (c.measureText(txt).width > max && s > 9); };
const vidrio = (c, x, y, w, h, r, tono) => { c.save(); rr(c, x, y, w, h, r); c.clip(); const g = c.createLinearGradient(0, y, 0, y + h); if (tono === "cafe") { g.addColorStop(0, "rgba(110,80,52,.8)"); g.addColorStop(1, "rgba(110,80,52,.78)"); } else { g.addColorStop(0, "rgba(74,77,84,.78)"); g.addColorStop(1, "rgba(34,36,41,.86)"); } c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = "rgba(255,255,255,.035)"; for (let k = 0; k < w * h / 9; k++) c.fillRect(x + Math.random() * w, y + Math.random() * h, 1, 1); const hl = c.createLinearGradient(0, y, 0, y + h * .5); hl.addColorStop(0, "rgba(255,255,255,.14)"); hl.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = hl; c.fillRect(x, y, w, h); c.restore(); rr(c, x + .5, y + .5, w - 1, h - 1, r); c.strokeStyle = "rgba(255,255,255,.16)"; c.lineWidth = 1; c.stroke(); };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
let fuentesOk = null;
const cargarFuentes = () => fuentesOk ||= Promise.all([`900 30px ${LATO}`, `700 30px ${LATO}`, `400 30px ${LATO}`].map(f => document.fonts.load(f).catch(() => {})));
async function dibujarImagen(fs, clave = S.key) {
  await cargarFuentes();
  if (clave !== S.key) return null; // cambió la semana mientras se preparaba: no dibujar una semana distinta
  const LH = ((LOGO()?.vb?.[3] / LOGO()?.vb?.[2]) || 0.4) * 180;
  const gs = grupos(fs), filas = gs.reduce((n, g) => n + g.bars.length, 0);
  const W = 2000, pad = 50, bW = 330, colW = (W - pad * 2 - bW) / 14, filaH = 88, bandH = 84, HDR = 112;
  const TB = 40 + LH + 140, SB = TB + 50, RULE = SB + 36, top = RULE + 40;
  const x0 = pad + bW;
  const H = top + HDR + gs.length * bandH + Math.max(1, filas) * filaH + 130;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d");
  c.fillStyle = "#FFFEF8"; c.fillRect(0, 0, W, H);
  logoCanvas(c, pad, 40, 180, VINO);
  c.textBaseline = "alphabetic";
  c.textAlign = "left"; c.fillStyle = VINO; c.font = `900 110px ${LATO}`; c.fillText("Horarios", pad - 4, TB);
  c.font = `700 30px ${LATO}`; c.fillStyle = "rgba(68,3,3,.78)"; c.fillText(("Semana " + rangoTxt(S.key, true)).toUpperCase(), pad, SB);
  const tienda = fs === "todas" ? "Todas las tiendas" : sede(fs)?.nombre || "";
  c.font = `700 24px ${LATO}`; const tw = c.measureText(tienda).width, pw = tw + 48;
  vidrio(c, W - pad - pw, 40, pw, 54, 27);
  c.fillStyle = "#FFFFFF"; c.textAlign = "center"; c.fillText(tienda, W - pad - pw / 2, 75);
  c.textAlign = "right"; c.font = `600 22px ${LATO}`; c.fillStyle = "rgba(68,3,3,.9)"; c.fillText("Los horarios están sujetos a cambios según las necesidades.", W - pad, 122);
  c.fillStyle = "rgba(68,3,3,.15)"; c.fillRect(pad, RULE, W - pad * 2, 2);
  // cabecera de la semana
  let y = top;
  c.fillStyle = "rgba(255,255,255,.55)"; rr(c, pad, y, W - pad * 2, HDR, 18); c.fill();
  c.fillStyle = VINO; c.textAlign = "left"; c.font = `900 26px ${LATO}`; c.fillText("Barista", pad + 28, y + 64);
  SEMANA.forEach(i => {
    const f = fechaDe(i), cx = x0 + colW * (2 * i + 1);
    c.fillStyle = VINO; c.font = `900 24px ${LATO}`; c.fillText(DIAS_L[i].toUpperCase(), cx, y + 40);
    c.font = `700 18px ${LATO}`; c.fillStyle = "rgba(68,3,3,.7)"; c.fillText(fCorta(f), cx, y + 64);
    c.font = `700 15px ${LATO}`; c.fillText("Entrada", cx - colW / 2, y + 98); c.fillText("Salida", cx + colW / 2, y + 98);
  });
  c.fillStyle = "rgba(68,3,3,.12)"; for (let i = 0; i <= 7; i++) c.fillRect(x0 + colW * 2 * i, y + 14, 1, HDR - 28);
  y += HDR;
  // bandas por tienda y filas de baristas
  gs.forEach(g => {
    const col = g.color || "#D6C29C", gh = g.bars.length * filaH;
    c.fillStyle = mezcla(col, CREMA, .5); c.fillRect(pad, y, W - pad * 2, bandH);
    c.textAlign = "left"; c.fillStyle = VINO; c.font = `900 46px ${LATO}`;
    const nom = (g.nombre || "").toUpperCase(); c.fillText(nom, pad + 28, y + 56);
    let bx = pad + 28 + c.measureText(nom).width + 22;
    c.font = `400 22px ${LATO}`; c.fillStyle = "rgba(68,3,3,.6)";
    const cnt = `${g.bars.length} barista${g.bars.length === 1 ? "" : "s"}`; c.fillText(cnt, bx, y + 56); bx += c.measureText(cnt).width + 22;
    const lider = g.bars.find(b => b.rol === "lider");
    if (lider) { const txt = `★ Líder · ${lider.nombre}`; c.font = `700 20px ${LATO}`; const tw = c.measureText(txt).width; vidrio(c, bx, y + 28, tw + 34, 40, 20, "cafe"); c.fillStyle = "#FFFFFF"; c.fillText(txt, bx + 17, y + 55); }
    y += bandH;
    g.bars.forEach((b, r) => {
      const yy = y + r * filaH, cy = yy + filaH / 2;
      c.fillStyle = r % 2 ? "rgba(251,241,220,.9)" : "rgba(255,252,240,.9)"; c.fillRect(pad, yy, W - pad * 2, filaH);
      c.fillStyle = col; c.fillRect(pad, yy, 6, filaH);
      const ini = b.nombre.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();
      c.fillStyle = mezcla(col, CREMA, .6); c.beginPath(); c.arc(pad + 56, cy, 26, 0, 7); c.fill();
      c.fillStyle = VINO; c.textAlign = "center"; c.font = `900 19px ${LATO}`; c.fillText(ini, pad + 56, cy + 7);
      c.textAlign = "left"; c.fillStyle = VINO; c.font = `900 22px ${LATO}`;
      const anchoFull = c.measureText(b.nombre).width, lider = b.rol === "lider";
      c.font = `800 15px ${LATO}`; const ltw = c.measureText("Líder").width, pw = ltw + 22;
      c.font = `900 22px ${LATO}`;
      const enLinea = lider && anchoFull + 12 + pw <= bW - 106;
      let nom = b.nombre, trunc = false;
      while (c.measureText(nom).width > bW - 106 && nom.length > 1) { nom = nom.slice(0, -1); trunc = true; }
      if (trunc) nom = nom.trimEnd() + "…";
      c.fillText(nom, pad + 96, cy + 9);
      if (lider) {
        const lx = enLinea ? pad + 96 + anchoFull + 12 : pad + bW - 12 - pw, ly = enLinea ? cy - 13 : yy + 10;
        vidrio(c, lx, ly, pw, 26, 13, "cafe"); c.font = `800 15px ${LATO}`; c.fillStyle = "#FFFFFF"; c.fillText("Líder", lx + 11, ly + 18);
      }
      SEMANA.forEach(i => {
        const cel = celda(b.id, i), x = x0 + colW * 2 * i;
        if (!cel) return;
        if (cel.t === "desc" || cel.t === "vac") { c.fillStyle = "rgba(68,3,3,.14)"; rr(c, x + 4, yy + 6, colW * 2 - 8, filaH - 12, 12); c.fill(); c.fillStyle = "rgba(68,3,3,.75)"; c.textAlign = "center"; c.font = `900 22px ${LATO}`; c.fillText(cel.t === "vac" ? "VACACIONES" : "DESCANSO", x + colW, cy + 8); return; }
        const fuera = fs !== "todas" && cel.sede !== fs, s = sede(cel.sede);
        c.globalAlpha = fuera ? .35 : 1;
        c.fillStyle = mezcla(s?.color || "#D6C29C", CREMA, .55); rr(c, x + 4, yy + 6, colW * 2 - 8, filaH - 12, 12); c.fill();
        c.fillStyle = VINO; c.textAlign = "center"; c.font = `700 21px ${LATO}`;
        const tr = cel.tramos || [];
        const ys = tr.length > 1 ? [yy + 30, yy + 60] : [cy + 8];
        tr.slice(0, 2).forEach((t, k) => { c.fillText(hh(t.ini), x + colW / 2, ys[k]); c.fillText(hh(t.fin), x + colW * 1.5, ys[k]); });
        if (b.grupo !== cel.sede && s) { c.font = `900 12px ${LATO}`; c.fillStyle = "rgba(68,3,3,.6)"; c.textAlign = "right"; c.fillText(s.corto, x + colW * 2 - 10, yy + 18); }
        c.globalAlpha = 1;
      });
      c.fillStyle = "rgba(68,3,3,.1)"; c.fillRect(pad, yy + filaH - 1, W - pad * 2, 1);
    });
    y += gh;
  });
  if (!filas) { c.textAlign = "center"; c.fillStyle = VINO; c.font = `italic 400 26px ${LATO}`; c.fillText("Sin baristas en este horario", W / 2, y + 50); y += filaH; }
  // leyenda de tiendas
  c.textAlign = "left"; let lx = pad; const ly = H - 52;
  sedes().forEach(s => { c.font = `700 20px ${LATO}`; const tw = c.measureText(s.nombre).width; c.fillStyle = mezcla(s.color, CREMA, .7); c.beginPath(); c.arc(lx + 10, ly - 7, 10, 0, 7); c.fill(); c.fillStyle = VINO; c.fillText(s.nombre, lx + 28, ly); lx += tw + 62; });
  c.textAlign = "right"; c.font = `900 28px ${LATO}`; c.fillText("CAFÉ FORESTAL · CAFÉ DE ORIGEN", W - pad, ly + 2);
  return cv;
}
function textoWA(fs) {
  let out = `*Horarios Forestal${fs !== "todas" ? " · " + (sede(fs)?.nombre || "") : ""}*\nSemana ${rangoTxt(S.key, true)}\n_Los horarios están sujetos a cambios según las necesidades._\n`;
  const bs = grupos(fs).flatMap(g => g.bars);
  SEMANA.forEach(i => {
    const f = fechaDe(i), lin = [], desc = [], vac = [];
    bs.forEach(b => { const c = celda(b.id, i); if (!c) return; if (c.t === "desc") return desc.push(b.nombre.split(" ")[0]); if (c.t === "vac") return vac.push(b.nombre.split(" ")[0]); if (fs !== "todas" && c.sede !== fs) return; lin.push(`${b.nombre} · ${(c.tramos || []).map(t => `${hh(t.ini)}–${hh(t.fin)}`).join(" y ")}${fs === "todas" && c.sede !== b.grupo ? ` (${sede(c.sede)?.nombre || ""})` : ""}${c.nota ? ` · ${c.nota}` : ""}`); });
    if (!lin.length && !desc.length && !vac.length) return;
    out += `\n*${DIAS_L[i]} ${f.getDate()}*\n${lin.join("\n")}${desc.length ? `${lin.length ? "\n" : ""}_Descanso: ${desc.join(", ")}_` : ""}${vac.length ? `${lin.length || desc.length ? "\n" : ""}_Vacaciones: ${vac.join(", ")}_` : ""}\n`;
  });
  return out.trim();
}
const CAB_SIS = ["Tienda", "Barista", "Fecha", "Día", "Entrada", "Salida", "Horas"];
function filasSistema(fs) {
  const out = [];
  grupos(fs).forEach(g => g.bars.forEach(b => SEMANA.forEach(i => {
    const c = celda(b.id, i), f = fCorta(fechaDe(i));
    if (!c) return;
    if (c.t === "desc") return out.push([g.id === ROT ? "Rotante" : g.nombre, b.nombre, f, DIAS_L[i], c.t === "vac" ? "Vacaciones" : "Descanso", "", ""]);
    if (fs !== "todas" && c.sede !== fs) return;
    (c.tramos || []).forEach(t => out.push([sede(c.sede)?.nombre || "", b.nombre, f, DIAS_L[i], hh(t.ini), hh(t.fin), fmtHoras(duracion(t.ini, t.fin))]));
  })));
  return out;
}
function pintarSistema() {
  const f = filasSistema(S.envSede);
  $("#tablaSis").innerHTML = f.length ? `<table class="sis"><thead><tr>${CAB_SIS.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${f.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="ayuda" style="padding:10px">Aún no hay horarios esta semana.</p>`;
}
function bajar(blob, nombre) { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
let urlImg = null, tImg = 0, genImg = 0;
function programarImagen() { clearTimeout(tImg); tImg = setTimeout(hacerImagen, 250); }
// Siempre dibuja con la semana y la tienda que se ven en pantalla en ese momento (nunca reutiliza una imagen vieja)
async function imagenDe(sedeSel, clave = S.key) {
  const cv = await dibujarImagen(sedeSel, clave);
  if (!cv) return null;
  const b = await new Promise(r => cv.toBlob(r, "image/png"));
  if (b) return b;
  // Algunos navegadores no logran exportar un lienzo tan alto (p. ej. «Todas las tiendas»): se reduce a la mitad
  const chico = document.createElement("canvas");
  chico.width = Math.round(cv.width / 2); chico.height = Math.round(cv.height / 2);
  chico.getContext("2d").drawImage(cv, 0, 0, chico.width, chico.height);
  return new Promise(r => chico.toBlob(r, "image/png"));
}
async function hacerImagen() {
  const ops = [{ id: "todas", nombre: "Todas las tiendas" }, ...sedes()];
  if (!ops.some(o => o.id === S.envSede)) S.envSede = "todas";
  $("#envSede").innerHTML = ops.map(o => `<button type="button" class="pill" data-es="${esc(o.id)}" aria-pressed="${o.id === S.envSede}">${o.color ? `<i style="background:${esc(o.color)}"></i>` : ""}${esc(o.nombre)}</button>`).join("");
  $("#envRango").textContent = `Semana ${rangoTxt(S.key, true)}.`;
  try { $("#texto").value = textoWA(S.envSede); pintarWa(); pintarSistema(); } catch (e) { console.error(e); } // un dato raro no debe impedir dibujar la imagen
  const clave = S.key, id = ++genImg, img = $("#imgHorario");
  img.removeAttribute("src"); img.alt = "Generando la imagen…"; // nunca dejar a la vista una semana anterior
  $("#okImg").textContent = "";
  let b = null;
  try { b = await imagenDe(S.envSede, clave); } catch (e) { b = null; }
  if (id !== genImg || clave !== S.key) return; // ya hay una generación más nueva o cambió la semana
  if (!b) { $("#okImg").textContent = "No se pudo generar la imagen. Toca la tienda otra vez."; return; }
  if (urlImg) URL.revokeObjectURL(urlImg); urlImg = URL.createObjectURL(b); img.src = urlImg; img.alt = "Imagen del horario de la semana";
}
async function enviarImagen() {
  const sem = S.key, sedeSel = S.envSede;
  let b = null;
  try { b = await imagenDe(sedeSel, sem); } catch (e) { b = null; }
  if (!b) { $("#okImg").textContent = "No se pudo generar la imagen. Toca de nuevo."; return; }
  const nombre = `Horario Forestal ${rangoTxt(sem).replace(/[^\p{L}\p{N} -]/gu, "")}${sedeSel !== "todas" ? " " + (sede(sedeSel)?.nombre || "") : ""}.png`.replace(/\s+/g, " ");
  const file = new File([b], nombre, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Horario Forestal" }); $("#okImg").textContent = "Listo, enviada."; return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  bajar(b, nombre); $("#okImg").textContent = "Imagen descargada. Adjúntala en el grupo de WhatsApp.";
}
const miWa = () => { try { return (localStorage.getItem("hf-wa") || "").replace(/\D/g, ""); } catch (e) { return ""; } };
function pintarWa() {
  const n = miWa(), a = $("#btnWa");
  if (n.length >= 10) { a.href = `https://wa.me/57${n.slice(-10)}?text=${encodeURIComponent($("#texto").value)}`; a.removeAttribute("data-off"); a.textContent = "Enviar a mi WhatsApp"; }
  else { a.href = "#equipo"; a.setAttribute("data-off", ""); a.textContent = "Poner mi WhatsApp"; }
}

// ── Aviso ──
let tAviso = 0;
function aviso(txt, deshacer) {
  const t = $("#toast"); t.innerHTML = `<span>${esc(txt)}</span>${deshacer ? `<button type="button">Deshacer</button>` : ""}`;
  if (deshacer) t.querySelector("button").onclick = () => { t.classList.remove("on"); deshacer(); };
  t.classList.add("on"); clearTimeout(tAviso); tAviso = setTimeout(() => t.classList.remove("on"), deshacer ? 4500 : 2600);
}

// ── Vistas y eventos ──
// ── Vacaciones: registro por barista y conteo (se guarda con el resto de los datos) ──
const fechaISO = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const deISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const largoFecha = s => { const d = deISO(s); return `${d.getDate()} de ${MESES_L[d.getMonth()]} de ${d.getFullYear()}`; };
const diasEntre = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5) + 1;
// Horas que vale un día de vacaciones: su turno habitual × 6 días laborales ÷ 7; sin turno, el límite semanal ÷ 7
const horasDiaVac = bid => { const h = turnoHabitual(bid); return (h ? h.reduce((n, t) => n + duracion(t.ini, t.fin), 0) * 6 : limite()) / 7; };
function estadoVac(v) {
  const hoy = deISO(fechaISO(new Date())), ini = deISO(v.ini), fin = deISO(v.fin);
  if (fin < hoy) return { k: "hecha", t: "Terminada" };
  if (ini <= hoy) return { k: "ahora", t: "De vacaciones" };
  const dias = Math.round((ini - hoy) / 864e5);
  return { k: "", t: dias === 0 ? "Sale hoy" : dias === 1 ? "Sale mañana" : `Sale en ${dias} días` };
}
let vacFiltro = "todas", vacCerradas = new Set();
const movReducido = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Cuenta de 0 al valor final con desaceleración (horas con un decimal)
function contar(el, fin, horas) {
  const t0 = performance.now(), dur = 1000;
  const fmt = v => horas ? fmtHoras(Math.round(v * 10) / 10) : Math.round(v).toLocaleString("es-CO");
  el.textContent = fmt(0);
  const frame = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(fin * e); if (p < 1) requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
function pintarVac(anim = false) {
  if (!$("#vacBar")) return;
  const sel = $("#vacBar").value, bs = ordenados();
  $("#vacBar").innerHTML = bs.map(b => `<option value="${esc(b.id)}">${esc(b.nombre)} · ${esc(sede(b.grupo)?.nombre || "Rotantes")}</option>`).join("");
  if (sel && barista(sel)) $("#vacBar").value = sel;
  const regs = local.vac || [], grupos = new Map();
  regs.forEach(v => { if (!grupos.has(v.bid)) grupos.set(v.bid, []); grupos.get(v.bid).push(v); });
  const pos = bid => { const i = bs.findIndex(b => b.id === bid); return i < 0 ? 999 : i; };
  const orden = [...grupos.keys()].sort((a, b) => pos(a) - pos(b));
  const totDias = regs.reduce((n, v) => n + diasEntre(v.ini, v.fin), 0);
  const totHoras = regs.reduce((n, v) => n + diasEntre(v.ini, v.fin) * horasDiaVac(v.bid), 0);
  const cuenta = { todas: regs.length, prox: 0, ahora: 0, hecha: 0 };
  regs.forEach(v => { const k = estadoVac(v).k; if (k === "") cuenta.prox++; else cuenta[k]++; });
  const cumple = v => vacFiltro === "todas" || (vacFiltro === "prox" ? estadoVac(v).k === "" : estadoVac(v).k === vacFiltro);
  const maxDias = Math.max(1, ...[...grupos.values()].map(l => l.reduce((n, v) => n + diasEntre(v.ini, v.fin), 0)));
  const chips = [["todas", "Todas"], ["prox", "Por venir"], ["ahora", "De vacaciones"], ["hecha", "Terminadas"]]
    .map(([k, tx]) => `<button type="button" class="vchip" data-vf="${k}" aria-pressed="${vacFiltro === k}">${tx} <i>${cuenta[k]}</i></button>`).join("");
  const kpi = `<div class="vkpi"><div><b data-n="${grupos.size}">${grupos.size}</b><small>baristas con vacaciones</small></div><div><b data-n="${totDias}">${totDias}</b><small>días de vacaciones</small></div><div><b data-n="${totHoras.toFixed(1)}" data-h="1">${fmtHoras(totHoras)}</b><small>horas de descanso</small></div><div><b data-n="${cuenta.prox}">${cuenta.prox}</b><small>salidas por venir</small></div></div>`;
  let i = 0;
  const tarjetas = orden.map(bid => {
    const todas = grupos.get(bid).sort((a, b) => a.ini.localeCompare(b.ini));
    const lista = todas.filter(cumple);
    if (!lista.length) return "";
    const b = barista(bid), nombre = b?.nombre || todas[0].nombre, tienda = b ? (sede(b.grupo)?.nombre || "Rotantes") : (todas[0].tienda || "");
    const color = b ? colorDe(b) : "#D6C29C";
    const dias = todas.reduce((n, v) => n + diasEntre(v.ini, v.fin), 0), horas = dias * horasDiaVac(bid), pct = Math.round(dias / maxDias * 100);
    const cerrada = vacCerradas.has(bid), idx = i++;
    return `<article class="vcard" style="--c:${esc(color)};--i:${idx}"><button type="button" class="vhead" data-vtog="${esc(bid)}" aria-expanded="${!cerrada}"><span class="av" style="--c:${esc(color)}">${esc(iniciales(nombre))}</span><div class="vnom"><b>${esc(nombre)}</b><small>${esc(tienda)}</small></div><div class="vtot"><b>${dias} ${dias === 1 ? "día" : "días"}</b><small>${fmtHoras(horas)} h</small></div><i class="vchev" aria-hidden="true"></i></button>
      <div class="vbar" title="${dias} de ${maxDias} días (el que más tiene)"><span style="width:${pct}%"></span></div>
      <div class="vbody${cerrada ? " cerr" : ""}"><ol class="vper">${lista.map(v => { const e = estadoVac(v), d = diasEntre(v.ini, v.fin); return `<li class="${e.k === "hecha" ? "hecha" : ""}"><div><b>${largoFecha(v.ini)} → ${largoFecha(v.fin)}</b><small>${d} ${d === 1 ? "día" : "días"} · ${fmtHoras(d * horasDiaVac(bid))} h${v.nota ? ` · ${esc(v.nota)}` : ""}</small></div><span class="vest ${e.k}">${e.t}</span><button type="button" class="x" data-vdel="${esc(v.id)}" aria-label="Quitar vacaciones de ${esc(nombre)}">✕</button></li>`; }).join("")}</ol></div></article>`;
  }).join("");
  const vacio = regs.length && !tarjetas ? `<div class="vacio"><b>Nada en esta vista</b>Cambia el filtro para ver otras vacaciones.</div>` : "";
  $("#vacDash").innerHTML = regs.length
    ? `<div class="vchips" role="group" aria-label="Filtrar vacaciones">${chips}</div>` + kpi + `<div class="vcards">${tarjetas}</div>${vacio}<p class="vnota">Horas = días de vacaciones × horas por día. Cada día vale su turno habitual × 6 días laborales ÷ 7; si el barista no tiene turno guardado, se usa el límite semanal de ${limite()} h ÷ 7.</p>`
    : `<div class="vacio"><b>Sin vacaciones registradas</b>Agrega la primera con el formulario de arriba.</div>`;
  const dash = $("#vacDash"), animar = anim && !movReducido();
  dash.classList.toggle("go", animar);
  if (animar) dash.querySelectorAll("[data-n]").forEach(el => contar(el, +el.dataset.n, el.dataset.h === "1"));
}
$("#formVac").addEventListener("submit", e => {
  e.preventDefault();
  const b = barista($("#vacBar").value), ini = $("#vacIni").value, fin = $("#vacFin").value, ok = $("#okVac");
  if (!b) { ok.textContent = "Elige un barista."; return; }
  if (!ini || !fin) { ok.textContent = "Pon la fecha de salida y la de regreso."; return; }
  if (fin < ini) { ok.textContent = "La fecha de regreso no puede ser antes de la salida."; return; }
  local.vac = local.vac || [];
  local.vac.push({ id: uid("v"), bid: b.id, nombre: b.nombre, tienda: sede(b.grupo)?.nombre || "Rotantes", ini, fin, nota: $("#vacNota").value.trim() });
  cambio(); pintarVac(true); e.target.reset(); ok.textContent = `Vacaciones de ${b.nombre.split(" ")[0]} registradas.`;
});
$("#vacDash").addEventListener("click", e => {
  const f = e.target.closest("[data-vf]");
  if (f) { vacFiltro = f.dataset.vf; pintarVac(true); return; }
  const tg = e.target.closest("[data-vtog]");
  if (tg) {
    const bid = tg.dataset.vtog, abierta = tg.getAttribute("aria-expanded") === "true";
    abierta ? vacCerradas.add(bid) : vacCerradas.delete(bid);
    tg.setAttribute("aria-expanded", String(!abierta));
    tg.closest(".vcard").querySelector(".vbody").classList.toggle("cerr", abierta);
    return;
  }
  const q = e.target.closest("[data-vdel]"); if (!q) return;
  const v = (local.vac || []).find(x => x.id === q.dataset.vdel); if (!v) return;
  confirmar("¿Quitar estas vacaciones?", `${v.nombre}: del ${largoFecha(v.ini)} al ${largoFecha(v.fin)}.`, "Quitar", () => { local.vac = local.vac.filter(x => x.id !== v.id); cambio(); pintarVac(); });
});

function ir(v) {
  S.vista = ["semana", "equipo", "vac", "enviar"].includes(v) ? v : "semana";
  $$(".tabs button, .tabbar button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === S.vista));
  $("#vSemana").hidden = S.vista !== "semana"; $("#vEquipo").hidden = S.vista !== "equipo"; $("#vEnviar").hidden = S.vista !== "enviar"; $("#vVac").hidden = S.vista !== "vac";
  if (location.hash.slice(1) !== S.vista) history.replaceState(null, "", "#" + S.vista);
  if (S.vista === "equipo") pintarEquipo();
  if (S.vista === "vac") pintarVac(true);
  pintar(); scrollTo({ top: 0 });
}
const cambiarSemana = n => { fijarSemana(claveDe(masDias(deClave(S.key), n * 7))); enlazar(); pintar(); };
$$(".tabs, .tabbar").forEach(t => t.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) ir(b.dataset.v); }));
addEventListener("hashchange", () => ir(location.hash.slice(1)));
$("#antes").onclick = () => cambiarSemana(-1);
$("#despues").onclick = () => cambiarSemana(1);
$("#notaSem").addEventListener("click", e => { if (e.target.id === "irHoy") { fijarSemana(claveDe(domingoDe(new Date()))); S.dia = new Date().getDay(); enlazar(); pintarTabla.hecho = false; pintar(); } });
$("#filtro").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.filtro = b.dataset.f; try { localStorage.setItem("hf2-filtro", S.filtro); } catch (x) {} pintar(); });
$("#copiarAnt").onclick = copiarAnterior;
$("#limpiar").onclick = vaciar;
$("#dockEnviar").onclick = () => ir("enviar");
$("#envSede").addEventListener("click", e => { const b = e.target.closest("[data-es]"); if (b) { S.envSede = b.dataset.es; hacerImagen(); } });
$("#btnImagen").onclick = enviarImagen;
$("#btnGuardar").onclick = guardarFirme;
$("#btnDescartar").onclick = descartarCambios;
addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); guardarFirme(); } });
addEventListener("beforeunload", e => { if (pend) { e.preventDefault(); e.returnValue = ""; } });
$("#btnWa").addEventListener("click", e => { if (miWa().length < 10) { e.preventDefault(); ir("equipo"); setTimeout(() => $("#miWa").focus(), 200); aviso("Escribe tu número de WhatsApp una vez"); } });
$("#miWa").addEventListener("input", e => { try { localStorage.setItem("hf-wa", e.target.value.replace(/\D/g, "")); } catch (x) {} });
$("#btnTexto").onclick = async () => { const t = $("#texto"); try { await navigator.clipboard.writeText(t.value); $("#okTxt").textContent = "Texto copiado."; } catch (e) { t.focus(); t.select(); $("#okTxt").textContent = "Selecciónalo y cópialo."; } };
$("#btnSis").onclick = async () => {
  const tsv = [CAB_SIS, ...filasSistema(S.envSede)].map(r => r.join("\t")).join("\n");
  try { await navigator.clipboard.writeText(tsv); $("#okSis").textContent = "Copiada. Pégala en Excel o en el sistema."; }
  catch (e) { const r = document.createRange(); r.selectNodeContents($("#tablaSis")); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); $("#okSis").textContent = "Tabla seleccionada: cópiala."; }
};
$("#btnCsv").onclick = () => {
  const q = v => /[",;\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v;
  bajar(new Blob(["\ufeff" + [CAB_SIS, ...filasSistema(S.envSede)].map(r => r.map(q).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `Horarios Forestal ${rangoTxt(S.key)}.csv`);
  $("#okSis").textContent = "Archivo descargado. Ábrelo con Excel.";
};
$("#btnCopia").onclick = () => {
  if (pend) aviso("Ojo: la copia incluye cambios que aún no guardaste");
  const nombre = `Copia Horarios Forestal ${claveDe(new Date())}.json`, blob = new Blob([JSON.stringify({ app: "horarios-forestal", version: 2, guardado: new Date().toISOString(), ...local }, null, 1)], { type: "application/json" });
  const file = new File([blob], nombre, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], title: nombre }).then(() => $("#okCopia").textContent = "Copia enviada. Guárdala en tu chat.").catch(() => {}); return; }
  bajar(blob, nombre); $("#okCopia").textContent = "Copia descargada. Envíatela a tu WhatsApp para tenerla a salvo.";
};
$("#cargaCopia").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch (x) { $("#okCopia").textContent = "Ese archivo no es una copia válida."; return; }
  if (d?.app !== "horarios-forestal" || d.version !== 2 || !d.cfg || !Array.isArray(d.bars)) { $("#okCopia").textContent = "Ese archivo no es una copia de esta versión de Horarios."; return; }
  confirmar("¿Cargar esta copia?", "Reemplaza baristas, tiendas y horarios de este navegador.", "Cargar", () => {
    local = { cfg: d.cfg, bars: d.bars, sem: d.sem || {}, vac: d.vac || [] }; enlazar(); cambio(); guardarFirme(); pintarEquipo(); pintar(); $("#okCopia").textContent = "Copia cargada.";
  });
};

$("#agregarB").onclick = () => abrirAlta(S.filtro !== "todas" ? S.filtro : (sedes()[0]?.id || ROT));

// ── Arranque ──
cargarLocal(); leerBorrador(); enlazar(); if (sessionStorage.getItem("hf-clave")) cargarNube();
logoSVG($("#logoBarra"), VINO);
$("#miWa").value = miWa();
pintarGuardar();
ir(location.hash.slice(1) || "semana");
if (recuperado) aviso("Tienes cambios sin guardar de la última vez: revísalos y toca Guardar cambios");
}
