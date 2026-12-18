// Horarios Forestal — turnos de baristas por semana, con el mundo visual del Estudio Forestal.
// Datos: config/general (sedes, turnos, tope), baristas/<id>, turnos/<lunes>_<barista> {semana, barista, dias:{0..6: celda}}
// Celda: {t: idTurno | "desc", sede, ini, fin, p (horario propio), nota}
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DIAS_L = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const COLORES = ["#D7B06B", "#A3C48A", "#E57F63", "#8FB3D9", "#C9A2D6", "#E8D9B0"];
const CREMA = "#FFF8DC", VINO = "#440303";
const uid = p => p + Math.random().toString(36).slice(2, 8);

// ── Fechas ──
const p2 = n => String(n).padStart(2, "0");
const claveDe = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const deClave = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const lunesDe = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const masDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hoyClave = () => claveDe(new Date());
function rangoTxt(k, largo) {
  const a = deClave(k), b = masDias(a, 6);
  if (largo) return a.getMonth() === b.getMonth() ? `del ${a.getDate()} al ${b.getDate()} de ${MESES_L[b.getMonth()]}` : `del ${a.getDate()} de ${MESES_L[a.getMonth()]} al ${b.getDate()} de ${MESES_L[b.getMonth()]}`;
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MESES[b.getMonth()]}` : `${a.getDate()} ${MESES[a.getMonth()]} – ${b.getDate()} ${MESES[b.getMonth()]}`;
}

// ── Horas ──
const minutos = h => { const [a, b] = String(h || "0:0").split(":").map(Number); return (a || 0) * 60 + (b || 0); };
const hora12 = h => { let m = minutos(h), H = Math.floor(m / 60) % 24, M = m % 60; const s = H < 12 ? "a" : "p"; H = H % 12 || 12; return `${H}${M ? ":" + p2(M) : ""}${s}`; };
const duracion = (i, f) => { let d = minutos(f) - minutos(i); if (d <= 0) d += 1440; return d / 60; };
const fmtHoras = h => (Math.round(h * 10) / 10).toString().replace(".", ",");

// ── Estado ──
const S = {
  cfg: null, cfgOk: false, bars: [], barsOk: false, sem: {}, semOk: false,
  key: claveDe(lunesDe(new Date())), filtro: "todas",
  modo: "cal", dia: (new Date().getDay() + 6) % 7,
  pincel: null, vista: "semana", envSede: "todas"
};
try { const f = localStorage.getItem("hf-filtro"); if (f) S.filtro = f; } catch (e) {}

const sedes = () => S.cfg?.sedes || [];
const turnos = () => S.cfg?.turnos || [];
const sede = id => sedes().find(s => s.id === id);
const turno = id => turnos().find(t => t.id === id);
const barista = id => S.bars.find(b => b.id === id);
const celda = (bid, d) => S.sem[bid]?.dias?.[d] || null;

function info(c) {
  if (!c) return null;
  if (c.t === "desc") return { tipo: "desc" };
  const t = turno(c.t);
  const ini = (!c.p && t) ? t.ini : c.ini, fin = (!c.p && t) ? t.fin : c.fin;
  return { tipo: "t", nombre: t ? t.nombre : (c.p ? "Horario propio" : "Turno"), ini, fin, horas: duracion(ini, fin), color: t?.color || "#E8D9B0", sede: c.sede, nota: c.nota || "" };
}
function horasDe(bid) { let h = 0, d = 0, desc = 0; for (let i = 0; i < 7; i++) { const x = info(celda(bid, i)); if (x?.tipo === "t") { h += x.horas; d++; } else if (x?.tipo === "desc") desc++; } return { h, d, desc }; }
const limite = () => Number(S.cfg?.limite) || 42;

// Quién aparece con el filtro de sede
function visibles(f = S.filtro) {
  const bs = [...S.bars].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || String(a.nombre).localeCompare(b.nombre));
  if (f === "todas") return bs;
  return bs.filter(b => b.sede === f || [0, 1, 2, 3, 4, 5, 6].some(i => celda(b.id, i)?.sede === f));
}

// ── Almacén: db compartida o, si no hay, este navegador ──
let db = null, modoAlm = "cargando", unSem = null, unCfg = null, unBars = null, timer = null;
const LS = "hf-local-v1";
let local = null;
function cargarLocal() {
  try { local = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) {}
  if (!local) local = {
    cfg: { sedes: [{ id: "lq", nombre: "La Quinta", corto: "LQ" }, { id: "ak", nombre: "Alkosto Floridablanca", corto: "AK" }, { id: "ru", nombre: "La Aldea Ruitoque", corto: "RU" }], turnos: [{ id: "ap", nombre: "Apertura", ini: "06:30", fin: "14:30", color: COLORES[0] }, { id: "in", nombre: "Intermedio", ini: "10:00", fin: "18:00", color: COLORES[1] }, { id: "ci", nombre: "Cierre", ini: "14:00", fin: "22:00", color: COLORES[2] }], limite: 42 },
    bars: [{ id: "b-tatiana", nombre: "Tatiana", sede: "lq", orden: 0 }, { id: "b-jose", nombre: "José", sede: "lq", orden: 1 }, { id: "b-juanpablo", nombre: "Juan Pablo", sede: "lq", orden: 2 }], sem: {}
  };
}
// Guardado explícito: cada cambio queda como borrador (por si se cierra la página) y solo pasa a guardado con «Guardar cambios».
const LSB = "hf-borrador-v1";
let pend = false, recuperado = false;
function leerBorrador() { try { const b = JSON.parse(localStorage.getItem(LSB) || "null"); if (b?.cfg && Array.isArray(b.bars)) { local = b; pend = true; recuperado = true; } } catch (e) {} }
function guardarLocal() { pend = true; try { localStorage.setItem(LSB, JSON.stringify(local)); } catch (e) {} pintarGuardar(); }
function guardarFirme() {
  if (!pend) return;
  try { localStorage.setItem(LS, JSON.stringify(local)); localStorage.removeItem(LSB); } catch (e) { aviso("No se pudo guardar en este navegador. Descarga una copia en Equipo."); return; }
  pend = false; pintarGuardar(); aviso("Cambios guardados");
}
function descartarCambios() {
  confirmar("¿Descartar los cambios?", "Vuelve a como estaba la última vez que guardaste.", "Descartar", () => {
    try { localStorage.removeItem(LSB); } catch (e) {}
    local = null; cargarLocal(); pend = false;
    S.cfg = local.cfg; S.bars = local.bars; S.sem = structuredClone(local.sem[S.key] || {});
    pintarGuardar(); pintarEquipo(); pintar(); aviso("Cambios descartados");
  });
}
function pintarGuardar() {
  const b = $("#btnGuardar"); if (!b) return;
  b.classList.toggle("sucio", pend); b.disabled = !pend;
  b.querySelector("span").textContent = pend ? "Guardar cambios" : "Guardado";
  $("#btnDescartar").hidden = !pend;
  estado(pend ? "Hay cambios sin guardar" : "Todo guardado en este navegador", !pend);
}

const colas = {};
function enCola(path, fn) {
  const p = (colas[path] || Promise.resolve()).then(() => modoAlm === "db" ? fn() : null).catch(e => { console.warn(e); if (e?.code === "invalid_argument" && modoAlm === "db") return pasarALocal(); aviso("No se pudo guardar. Revisa la conexión."); });
  colas[path] = p; return p;
}

function estado(txt, on) { const e = $("#estado"); e.classList.toggle("on", !!on); e.lastElementChild.textContent = txt; }

async function iniciar() {
  try { db = await (window.claude?.use?.("db") ?? null); } catch (e) { db = null; }
  if (!db) { modoAlm = "local"; cargarLocal(); leerBorrador(); S.cfg = local.cfg; S.cfgOk = S.barsOk = S.semOk = true; S.bars = local.bars; S.sem = local.sem[S.key] || {}; pintarGuardar(); pintar(); if (recuperado) aviso("Tienes cambios sin guardar de la última vez: revísalos y toca Guardar cambios"); return; }
  modoAlm = "db";
  timer = setTimeout(() => estado("No se alcanza el horario guardado todavía…", false), 10000);
  unCfg = db.doc("config/general").onSnapshot(s => {
    S.cfg = s.exists ? structuredClone(s.data()) : { sedes: [], turnos: [], limite: 42 };
    if (!s.metadata.fromCache) S.cfgOk = true;
    pintar();
  }, err);
  unBars = db.collection("baristas").onSnapshot(q => {
    S.bars = q.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!q.metadata.fromCache) S.barsOk = true;
    pintar();
  }, err);
  suscribirSemana();
}
function err(e) { clearTimeout(timer); estado(e?.code === "revoked" ? "Sin conexión al horario" : "No se pudo leer el horario", false); }
function suscribirSemana() {
  if (modoAlm === "local") { S.sem = structuredClone(local.sem[S.key] || {}); pintar(); return; }
  unSem?.(); S.sem = {}; S.semOk = false;
  const k = S.key;
  unSem = db.collection("turnos").where("semana", "==", k).onSnapshot(q => {
    if (k !== S.key) return;
    const m = {}; q.docs.forEach(d => { const x = d.data(); m[x.barista] = { dias: structuredClone(x.dias || {}) }; });
    S.sem = m;
    if (!q.metadata.fromCache) { S.semOk = true; clearTimeout(timer); estado("Guardado · en vivo para todo el equipo", true); }
    pintar();
  }, err);
}

// Sin permiso de escritura (cuenta invitada solo a ver): sigue trabajando en este dispositivo, sin bloquearse.
function pasarALocal() {
  if (modoAlm !== "db") return;
  cargarLocal();
  let tiene = false; try { tiene = !!localStorage.getItem(LS); } catch (e) {}
  if (!tiene) { local.cfg = structuredClone(S.cfg || local.cfg); local.bars = structuredClone(S.bars.length ? S.bars : local.bars); }
  local.sem[S.key] = structuredClone(S.sem);
  unCfg?.(); unBars?.(); unSem?.(); clearTimeout(timer);
  modoAlm = "local"; S.cfg = local.cfg; S.bars = local.bars; S.cfgOk = S.barsOk = S.semOk = true;
  guardarLocal(); estado("Guardado en este celular · envía la imagen al grupo", false); pintar();
}
function guardarDias(bid) {
  const dias = S.sem[bid]?.dias || {};
  const vacio = !Object.keys(dias).length;
  if (modoAlm === "local") { local.sem[S.key] = local.sem[S.key] || {}; if (vacio) delete local.sem[S.key][bid]; else local.sem[S.key][bid] = { dias }; guardarLocal(); return; }
  const k = S.key, path = `turnos/${k}_${bid}`, copia = structuredClone(dias);
  enCola(path, () => vacio ? db.doc(path).delete() : db.doc(path).set({ semana: k, barista: bid, dias: copia }));
}
function guardarCfg() {
  if (modoAlm === "local") { local.cfg = S.cfg; guardarLocal(); return; }
  if (!S.cfgOk) { aviso("Espera a que cargue el horario"); return; }
  const c = structuredClone(S.cfg);
  enCola("config/general", () => db.doc("config/general").set(c));
}
function guardarBarista(b) {
  if (modoAlm === "local") { const i = local.bars.findIndex(x => x.id === b.id); if (i < 0) local.bars.push(b); else local.bars[i] = b; guardarLocal(); return; }
  const { id, ...resto } = b; enCola("baristas/" + id, () => db.doc("baristas/" + id).set(resto));
}
function borrarBarista(id) {
  S.bars = S.bars.filter(b => b.id !== id);
  if (modoAlm === "local") { local.bars = local.bars.filter(b => b.id !== id); guardarLocal(); return; }
  enCola("baristas/" + id, () => db.doc("baristas/" + id).delete());
}

// ── Asignar ──
function asignar(bid, d, nueva, conDeshacer = true) {
  const antes = celda(bid, d);
  S.sem[bid] = S.sem[bid] || { dias: {} };
  if (nueva) S.sem[bid].dias[d] = nueva; else delete S.sem[bid].dias[d];
  guardarDias(bid); pintar();
  if (conDeshacer) aviso(nueva ? "Turno asignado" : "Casilla vacía", () => asignar(bid, d, antes, false));
}
function sedePara(b) { return S.filtro !== "todas" ? S.filtro : (b?.sede || sedes()[0]?.id || ""); }
function tocar(bid, d) {
  const b = barista(bid);
  if (S.pincel) {
    const act = celda(bid, d);
    if (S.pincel === "borrar") return asignar(bid, d, null);
    if (act && act.t === S.pincel && !act.p) return asignar(bid, d, null);
    if (S.pincel === "desc") return asignar(bid, d, { t: "desc" });
    const t = turno(S.pincel); if (!t) return;
    return asignar(bid, d, { t: t.id, sede: sedePara(b), ini: t.ini, fin: t.fin });
  }
  abrirHoja(bid, d);
}

// ── Pintado ──
let tPintar = 0;
function pintar() { cancelAnimationFrame(tPintar); tPintar = requestAnimationFrame(pintarYa); }
function pintarYa() {
  $("#rango").textContent = rangoTxt(S.key);
  const esta = S.key === claveDe(lunesDe(new Date()));
  const dif = Math.round((deClave(S.key) - lunesDe(new Date())) / 864e5 / 7);
  $("#notaSem").innerHTML = esta ? "Esta semana" : `${dif > 0 ? "En " + dif : "Hace " + -dif} semana${Math.abs(dif) > 1 ? "s" : ""} · <button type="button" id="irHoy">volver a hoy</button>`;
  pintarFiltro(); pintarCifras(); pintarModo(); pintarVista(); pintarDock();
  if (S.vista === "equipo" && !$("#vEquipo").contains(document.activeElement)) pintarEquipo();
  if (S.vista === "enviar") programarImagen();
}
function pintarFiltro() {
  if (S.modo === "cal" && sedes().length && !sede(S.filtro)) S.filtro = sedes()[0].id;
  const ops = S.modo === "cal" ? sedes() : [{ id: "todas", nombre: "Todas las sedes" }, ...sedes()];
  if (!ops.some(o => o.id === S.filtro)) S.filtro = "todas";
  $("#filtro").classList.toggle("tiendas", S.modo === "cal");
  $("#filtro").innerHTML = sedes().length > 1 || S.filtro !== "todas" || S.modo === "cal" ? ops.map(o => `<button type="button" class="pill" data-f="${esc(o.id)}" aria-pressed="${o.id === S.filtro}">${esc(o.nombre)}</button>`).join("") : "";
}
function pintarCifras() { if (!$("#cifras")) return;
  const bs = visibles(); let tot = 0, alertas = 0, asign = 0;
  bs.forEach(b => { const h = horasDe(b.id); tot += h.h; asign += h.d; if (h.h > limite() || (h.d === 7)) alertas++; });
  const huecos = bs.length * 7 - bs.reduce((n, b) => n + horasDe(b.id).d + horasDe(b.id).desc, 0);
  $("#cifras").innerHTML = `
    <div class="cifra"><b>${asign}</b><span>turnos</span></div>
    <div class="cifra"><b>${bs.filter(b => Math.abs(horasDe(b.id).h - limite()) < .05).length}/${bs.length}</b><span>con ${limite()} h exactas</span></div>
    <div class="cifra${huecos ? "" : ""}"><b>${Math.max(0, huecos)}</b><span>casillas sin llenar</span></div>
    <div class="cifra${alertas ? " alerta" : ""}"><b>${alertas}</b><span>${alertas === 1 ? "alerta" : "alertas"}</span></div>`;
}
function pintarModo() { $$("#modo button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === S.modo)); }

function htmlCelda(bid, d) {
  const c = celda(bid, d), x = info(c);
  const lbl = `${esc(barista(bid)?.nombre)}, ${DIAS_L[d]}`;
  if (!x) return `<button type="button" class="celda vacia" data-b="${esc(bid)}" data-d="${d}" aria-label="${lbl}: sin turno"></button>`;
  if (x.tipo === "desc") return `<button type="button" class="celda desc" data-b="${esc(bid)}" data-d="${d}" aria-label="${lbl}: descanso"><b>Descanso</b></button>`;
  const otra = S.filtro !== "todas" && x.sede && x.sede !== S.filtro;
  const sd = (S.filtro === "todas" && sedes().length > 1) || otra ? `<span class="sd">${esc(sede(x.sede)?.corto || "")}</span>` : "";
  return `<button type="button" class="celda t${otra ? " otra" : ""}" style="--c:${esc(x.color)}" data-b="${esc(bid)}" data-d="${d}" aria-label="${lbl}: ${esc(x.nombre)} de ${hora12(x.ini)} a ${hora12(x.fin)}"><b>${esc(x.nombre)}</b><span>${hora12(x.ini)} – ${hora12(x.fin)}</span>${sd}${x.nota ? `<span class="nt">${esc(x.nota)}</span>` : ""}</button>`;
}
function htmlNombre(b) {
  const h = horasDe(b.id), L = limite(), dif = Math.round((L - h.h) * 10) / 10;
  const est = dif > 0 ? "falta" : dif === 0 ? "ok" : "pasa";
  const txt = dif > 0 ? `faltan ${fmtHoras(dif)} h` : dif === 0 ? "completo" : `sobran ${fmtHoras(-dif)} h`;
  const sinDesc = h.d === 7 ? ` · sin descanso` : "";
  return `<b>${esc(b.nombre)}</b><span class="cont ${est}"><span class="num"><strong>${fmtHoras(h.h)}</strong> / ${L} h</span><span class="barra-h"><i style="width:${Math.min(100, h.h / L * 100)}%"></i></span><small class="${est === "pasa" || sinDesc ? "mal" : ""}">${txt}${sinDesc}</small></span>`;
}
function vacioHTML() {
  if (!S.cfgOk || !S.barsOk) return `<div class="vacio"><b class="t">Un momento</b>Cargando el horario…</div>`;
  if (!S.bars.length) return `<div class="vacio"><b class="t">Empecemos</b>Agrega a los baristas en <b>Equipo</b> para armar el horario.<div style="margin-top:14px"><button type="button" class="btn pri" data-ir="equipo">Ir a Equipo</button></div></div>`;
  return `<div class="vacio"><b class="t">Nadie aquí</b>Ningún barista tiene esta sede como habitual ni turnos en ella esta semana.</div>`;
}
function pintarVista() {
  const bs = visibles(), v = $("#vista"), hoy = hoyClave();
  if (!bs.length) { v.innerHTML = vacioHTML(); return; }
  const fechas = [0, 1, 2, 3, 4, 5, 6].map(i => masDias(deClave(S.key), i));
  const trabajan = i => bs.filter(b => { const x = info(celda(b.id, i)); return x?.tipo === "t" && (S.filtro === "todas" || x.sede === S.filtro); });
  if (S.modo === "cal") return pintarCal(fechas, hoy);
  if (S.modo === "semana") {
    v.innerHTML = `<div class="malla-wrap"><table class="malla"><thead><tr><th class="nom">Barista</th>${fechas.map((f, i) => `<th class="${claveDe(f) === hoy ? "hoy" : ""}">${DIAS[i]}<b>${f.getDate()}</b><small>${trabajan(i).length} en turno</small></th>`).join("")}</tr></thead>
      <tbody>${bs.map(b => `<tr data-fila="${esc(b.id)}"><td class="nom">${htmlNombre(b)}</td>${fechas.map((f, i) => `<td>${htmlCelda(b.id, i)}</td>`).join("")}</tr>`).join("")}
      ${turnos().length > 1 ? turnos().map(t => `<tr class="cob"><td class="nom">${esc(t.nombre)}</td>${fechas.map((f, i) => { const n = trabajan(i).filter(b => celda(b.id, i).t === t.id).length; return `<td style="${n ? "" : "color:var(--warn)"}">${n || "—"}</td>`; }).join("")}</tr>`).join("") : ""}</tbody></table></div>`;
  } else {
    const d = S.dia, tr = trabajan(d);
    const porT = turnos().map(t => [t, tr.filter(b => celda(b.id, d).t === t.id).length]);
    v.innerHTML = `<div class="dias" id="dias">${fechas.map((f, i) => `<button type="button" data-dia="${i}" aria-pressed="${i === d}" class="${claveDe(f) === hoy ? "hoy" : ""}"><small>${DIAS[i]}</small><b>${f.getDate()}</b><em>${trabajan(i).length} en turno</em></button>`).join("")}</div>
      <div class="resumen-dia"><span><b>${DIAS_L[d]} ${fechas[d].getDate()}</b></span>${porT.map(([t, n]) => `<span>${esc(t.nombre)}: <b>${n}</b></span>`).join("")}</div>
      <div class="lista">${bs.map(b => `<div class="item"><div class="nom">${htmlNombre(b)}</div>${htmlCelda(b.id, d)}</div>`).join("")}</div>`;
  }
}
function enSlot(sd, d, tid) { return S.bars.filter(b => { const c = celda(b.id, d); return c && c.t === tid && (tid === "desc" || c.sede === sd); }); }
function deLaTienda(sd) { return visibles(sd); }
function pintarCal(fechas, hoy) {
  const sd = S.filtro, v = $("#vista");
  if (!sede(sd)) { v.innerHTML = S.cfgOk ? `<div class="vacio"><b class="t">Sin tiendas</b>Agrega las tiendas en <b>Equipo</b>.<div style="margin-top:14px"><button type="button" class="btn pri" data-ir="equipo">Ir a Equipo</button></div></div>` : vacioHTML(); return; }
  if (!S.bars.length) { v.innerHTML = vacioHTML(); return; }
  const chip = (b, d) => { const x = info(celda(b.id, d)); const propio = x?.tipo === "t" && celda(b.id, d).p; return `<button type="button" class="per" data-b="${esc(b.id)}" data-d="${d}" aria-label="${esc(b.nombre)}: cambiar horas o quitar">${esc(b.nombre)}${propio ? `<small>${hora12(x.ini)}–${hora12(x.fin)}</small>` : ""}</button>`; };
  const deTienda = new Set(deLaTienda(sd).map(b => b.id));
  v.innerHTML = `<div class="cal" id="cal">${fechas.map((f, d) => {
    const n = S.bars.filter(b => { const c = celda(b.id, d); return c && c.t !== "desc" && c.sede === sd; }).length;
    const desc = enSlot(sd, d, "desc").filter(b => deTienda.has(b.id));
    return `<div class="dcol${claveDe(f) === hoy ? " hoy" : ""}"><div class="dcab"><span><small>${DIAS[d]}</small><b>${f.getDate()}</b></span><em>${n ? n + " en turno" : ""}</em></div>
      ${turnos().map(t => { const g = enSlot(sd, d, t.id); return `<div class="slot${g.length ? "" : " solo"}" data-dt="${esc(t.id)}" data-dd="${d}" style="--c:${esc(t.color)}"><div class="shead"><i></i><b>${esc(t.nombre)}</b><span>${hora12(t.ini)} – ${hora12(t.fin)}</span></div>${g.length ? `<div class="gente">${g.map(b => chip(b, d)).join("")}</div>` : ""}<button type="button" class="mas" data-slot="${esc(t.id)}" data-d="${d}">${g.length ? "+ Agregar" : "+ Asignar barista"}</button></div>`; }).join("")}
      <div class="slot dsc" data-dt="desc" data-dd="${d}"><div class="shead"><b>Descansan</b></div>${desc.length ? `<div class="gente">${desc.map(b => chip(b, d)).join("")}</div>` : ""}<button type="button" class="mas" data-slot="desc" data-d="${d}">+ Descanso</button></div>
    </div>`; }).join("")}</div>`;
  const hoyI = fechas.findIndex(f => claveDe(f) === hoy);
  if (hoyI > 0 && !pintarCal.hecho) { pintarCal.hecho = true; requestAnimationFrame(() => { const c = $("#cal"); if (c && c.scrollWidth > c.clientWidth + 20) c.scrollLeft = c.children[hoyI].offsetLeft - c.offsetLeft - 4; }); }
}
$("#capa").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "nuevoNom") { e.preventDefault(); $("#hoja [data-acc=crear]")?.click(); } });
function abrirSlot(sd, d, tid) {
  const t = turno(tid), fecha = masDias(deClave(S.key), d), esDesc = tid === "desc";
  const antes = new Set(enSlot(sd, d, tid).map(b => b.id)), sel = new Set(antes); let nuevoAbierto = false;
  const lista = () => [...S.bars].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || String(a.nombre).localeCompare(b.nombre));
  const sub = b => { if (antes.has(b.id)) return esDesc ? "Descansa" : "En este turno"; const x = info(celda(b.id, d)); if (!x) return "Libre este día"; if (x.tipo === "desc") return "Descansa · se cambia"; return `En ${x.nombre} · ${sede(x.sede)?.corto || ""} · se cambia`; };
  const dibujar = () => abrir(`<h2 id="hojaTit">${esDesc ? "Descanso" : esc(t.nombre)}<span class="kitten">${DIAS_L[d]}</span></h2>
    <p class="sub">${fecha.getDate()} de ${MESES_L[fecha.getMonth()]} · ${esDesc ? "quiénes descansan" : `${esc(sede(sd)?.nombre)} · ${hora12(t.ini)} – ${hora12(t.fin)} · ${fmtHoras(duracion(t.ini, t.fin))} h`}</p>
    <div class="elegir">${lista().map(b => { const h = horasDe(b.id).h, L = limite(); const suma = !esDesc && sel.has(b.id) && !antes.has(b.id) ? duracion(t.ini, t.fin) - (info(celda(b.id, d))?.horas || 0) : (!sel.has(b.id) && antes.has(b.id) && !esDesc ? -duracion(t.ini, t.fin) : 0); const hh = h + suma; return `<button type="button" class="opt" data-o="${esc(b.id)}" aria-pressed="${sel.has(b.id)}"><span><b>${esc(b.nombre)}</b><small>${sub(b)}</small></span><span class="oh ${hh > L ? "pasa" : Math.abs(hh - L) < .05 ? "ok" : ""}">${fmtHoras(hh)}/${L} h</span></button>`; }).join("")}
      <div class="nuevo"${nuevoAbierto ? "" : " hidden"}><input class="campo" id="nuevoNom" placeholder="Nombre del barista" autocomplete="off" maxlength="40"><button type="button" class="btn pri" data-acc="crear">Agregar</button></div>
      <button type="button" class="opt mas-b" data-acc="nuevo"${nuevoAbierto ? " hidden" : ""}><span><b>Nuevo barista</b><small>Agrégalo y queda en la lista</small></span></button></div>
    <div class="pie"><button type="button" class="btn" data-acc="cerrar">Cancelar</button><button type="button" class="btn pri" data-acc="ok">Listo</button></div>`, e => {
    const o = e.target.closest("[data-o]"), a = e.target.closest("[data-acc]")?.dataset.acc;
    if (a === "nuevo") { nuevoAbierto = true; const y = $("#hoja").scrollTop; dibujar(); $("#hoja").scrollTop = y; $("#nuevoNom").focus(); return; }
    if (a === "crear") { const n = $("#nuevoNom").value.trim(); if (!n) return $("#nuevoNom").focus(); const b = { id: uid("b"), nombre: n, sede: sd, orden: Math.max(-1, ...S.bars.map(x => x.orden ?? 0)) + 1 }; S.bars.push(b); guardarBarista(b); sel.add(b.id); nuevoAbierto = false; dibujar(); pintar(); aviso(`${n} agregado`); return; }
    if (o) { sel.has(o.dataset.o) ? sel.delete(o.dataset.o) : sel.add(o.dataset.o); const y = $("#hoja").scrollTop; dibujar(); $("#hoja").scrollTop = y; }
    if (a === "cerrar") cerrar();
    if (a === "ok") {
      cerrar(); const deshacer = [];
      S.bars.forEach(b => {
        const dentro = sel.has(b.id), estaba = antes.has(b.id); if (dentro === estaba) return;
        deshacer.push([b.id, celda(b.id, d)]);
        asignar(b.id, d, dentro ? (esDesc ? { t: "desc" } : { t: tid, sede: sd, ini: t.ini, fin: t.fin }) : null, false);
      });
      if (deshacer.length) aviso(`${esDesc ? "Descanso" : t.nombre} actualizado`, () => { deshacer.forEach(([bid, c]) => asignar(bid, d, c, false)); });
    }
  });
  dibujar();
}
function pintarDock() {
  const L = limite(), bs = deLaTienda(S.filtro);
  $("#horasSub").textContent = `Meta: ${L} h por barista`;
  $("#pinceles").innerHTML = bs.map(b => { const h = horasDe(b.id).h, dif = Math.round((L - h) * 10) / 10, est = dif < 0 ? "pasa" : dif === 0 ? "ok" : "";
    return `<div class="hrs ${est}"><b>${esc(b.nombre)}</b><small><strong>${fmtHoras(h)}</strong> / ${L} h</small><i><u style="width:${Math.min(100, h / L * 100)}%"></u></i><em>${dif > 0 ? `Faltan ${fmtHoras(dif)} h` : dif === 0 ? "Completo" : `Sobran ${fmtHoras(-dif)} h`}${horasDe(b.id).d === 7 ? " · sin descanso" : ""}</em></div>`; }).join("") || `<p class="ayuda">Nadie tiene esta tienda como habitual.</p>`;
}

// ── Arrastrar nombres entre turnos y días ──
// Mouse: arrastrar. Celular: mantener presionado un momento y arrastrar.
const DR = { on: false, b: null, d: 0, el: null, ghost: null, x: 0, y: 0, t: 0, sobre: null, tactil: false, hecho: false };
function moverCelda(bid, d0, tid, d1) {
  const c0 = celda(bid, d0), c1 = celda(bid, d1);
  if (!c0) return;
  if (d0 === d1 && (c0.t === tid) && (tid === "desc" || c0.sede === S.filtro)) return;
  let nueva;
  if (tid === "desc") nueva = { t: "desc" };
  else { const t = turno(tid); nueva = c0.t === tid && c0.p ? { ...c0, sede: S.filtro } : { t: tid, sede: S.filtro, ini: t.ini, fin: t.fin }; if (c0.nota && c0.t !== "desc") nueva.nota = c0.nota; }
  S.sem[bid] = S.sem[bid] || { dias: {} };
  const dias = S.sem[bid].dias;
  if (d0 !== d1) { if (c1) dias[d0] = c1; else delete dias[d0]; }
  dias[d1] = nueva;
  guardarDias(bid); pintar();
  const n = barista(bid)?.nombre || "";
  aviso(d0 !== d1 ? (c1 ? `${n}: ${DIAS[d0]} y ${DIAS[d1]} intercambiados` : `${n} movido al ${DIAS_L[d1].toLowerCase()}`) : `${n} cambiado de turno`, () => {
    S.sem[bid] = S.sem[bid] || { dias: {} }; const x = S.sem[bid].dias;
    if (c0) x[d0] = c0; else delete x[d0];
    if (d0 !== d1) { if (c1) x[d1] = c1; else delete x[d1]; }
    guardarDias(bid); pintar();
  });
}
function empezarArrastre() {
  DR.on = true; DR.hecho = true;
  const r = DR.el.getBoundingClientRect();
  DR.ghost = DR.el.cloneNode(true); DR.ghost.classList.add("fantasma");
  Object.assign(DR.ghost.style, { width: r.width + "px", left: (DR.x - r.width / 2) + "px", top: (DR.y - r.height / 2) + "px" });
  document.body.appendChild(DR.ghost); DR.el.classList.add("arrastrando"); document.body.classList.add("moviendo");
  navigator.vibrate?.(15);
}
function finArrastre(soltar) {
  clearTimeout(DR.t);
  if (DR.on && soltar && DR.sobre) moverCelda(DR.b, DR.d, DR.sobre.dataset.dt, Number(DR.sobre.dataset.dd));
  DR.ghost?.remove(); DR.el?.classList.remove("arrastrando"); DR.sobre?.classList.remove("destino"); document.body.classList.remove("moviendo");
  Object.assign(DR, { on: false, el: null, ghost: null, sobre: null });
}
$("#vista").addEventListener("pointerdown", e => {
  const el = e.target.closest(".per"); if (!el || e.button > 0) return;
  Object.assign(DR, { el, b: el.dataset.b, d: Number(el.dataset.d), x: e.clientX, y: e.clientY, tactil: e.pointerType !== "mouse", hecho: false });
  if (DR.tactil) DR.t = setTimeout(empezarArrastre, 280);
});
addEventListener("pointermove", e => {
  if (!DR.el) return;
  const dx = e.clientX - DR.x, dy = e.clientY - DR.y;
  if (!DR.on) { if (Math.hypot(dx, dy) > 8) { if (DR.tactil) { clearTimeout(DR.t); DR.el = null; return; } DR.x = e.clientX; DR.y = e.clientY; empezarArrastre(); } else return; }
  const w = DR.ghost.offsetWidth, h = DR.ghost.offsetHeight;
  DR.ghost.style.left = (e.clientX - w / 2) + "px"; DR.ghost.style.top = (e.clientY - h / 2) + "px";
  const bajo = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-dt]");
  if (bajo !== DR.sobre) { DR.sobre?.classList.remove("destino"); DR.sobre = bajo; bajo?.classList.add("destino"); }
  const cal = $("#cal"); if (cal) { const r = cal.getBoundingClientRect(); if (e.clientX > r.right - 40) cal.scrollLeft += 12; else if (e.clientX < r.left + 40) cal.scrollLeft -= 12; }
});
addEventListener("pointerup", () => { if (DR.el) finArrastre(true); });
addEventListener("pointercancel", () => { if (DR.el) finArrastre(false); });
addEventListener("touchmove", e => { if (DR.on) e.preventDefault(); }, { passive: false });
$("#vista").addEventListener("click", e => { if (DR.hecho && e.target.closest(".per")) { e.stopImmediatePropagation(); DR.hecho = false; } }, true);
$("#vista").addEventListener("contextmenu", e => { if (e.target.closest(".per")) e.preventDefault(); });

// ── Hoja de edición ──
let hojaCb = null;
function abrir(html, cb) { $("#hoja").innerHTML = html; hojaCb = cb; $("#capa").classList.add("on"); setTimeout(() => $("#hoja button,#hoja input")?.focus({ preventScroll: true }), 50); }
function cerrar() { $("#capa").classList.remove("on"); hojaCb = null; }
function abrirHoja(bid, d) {
  const b = barista(bid), c = celda(bid, d) || {};
  const fecha = masDias(deClave(S.key), d);
  let sel = { t: c.t || turnos()[0]?.id || "desc", sede: c.sede || sedePara(b), ini: c.ini, fin: c.fin, p: c.p, nota: c.nota || "" };
  const fijar = id => { sel.t = id; const t = turno(id); if (t) { sel.ini = t.ini; sel.fin = t.fin; sel.p = false; } };
  if (!c.t || (!c.p && turno(c.t))) fijar(sel.t);
  const dibujar = () => {
    const t = turno(sel.t), esT = sel.t !== "desc";
    abrir(`<h2 id="hojaTit">${esc(b?.nombre)}<span class="kitten">${DIAS_L[d]}</span></h2><p class="sub">${fecha.getDate()} de ${MESES_L[fecha.getMonth()]}</p>
      <span class="lbl">Turno</span><div class="opciones">${turnos().map(t => `<button type="button" class="pincel" data-t="${esc(t.id)}" style="--c:${esc(t.color)}" aria-pressed="${sel.t === t.id && !sel.p}"><b><i></i>${esc(t.nombre)}</b><small>${hora12(t.ini)} – ${hora12(t.fin)}</small></button>`).join("")}
        <button type="button" class="pincel" data-t="desc" aria-pressed="${sel.t === "desc"}"><b>Descanso</b><small>día libre</small></button></div>
      ${esT ? `<span class="lbl">Horario${sel.p ? " propio" : ""}</span><div class="horas"><input class="campo" type="time" id="hIni" value="${esc(sel.ini || "")}" aria-label="Entrada"><input class="campo" type="time" id="hFin" value="${esc(sel.fin || "")}" aria-label="Salida"></div>
        ${sedes().length ? `<span class="lbl">Sede</span><div class="pills">${sedes().map(s => `<button type="button" class="pill" data-s="${esc(s.id)}" aria-pressed="${sel.sede === s.id}">${esc(s.nombre)}</button>`).join("")}</div>` : ""}
        <span class="lbl">Nota <span style="font-weight:400">(opcional)</span></span><input class="campo" id="hNota" maxlength="60" placeholder="Ej.: abre caja, capacitación" value="${esc(sel.nota)}">` : ""}
      <div class="pie">${celda(bid, d) ? `<button type="button" class="btn" data-acc="quitar">Vaciar</button>` : `<button type="button" class="btn" data-acc="cerrar">Cancelar</button>`}<button type="button" class="btn pri" data-acc="ok">Guardar</button></div>`, e => {
      const q = e.target.closest("button,input"); if (!q) return;
      if (q.dataset.t) { fijar(q.dataset.t); dibujar(); }
      else if (q.dataset.s) { sel.sede = q.dataset.s; $$("#hoja [data-s]").forEach(x => x.setAttribute("aria-pressed", x === q)); }
      else if (q.dataset.acc === "cerrar") cerrar();
      else if (q.dataset.acc === "quitar") { cerrar(); asignar(bid, d, null); }
      else if (q.dataset.acc === "ok") {
        let n;
        if (sel.t === "desc") n = { t: "desc" };
        else {
          const ini = $("#hIni").value || sel.ini, fin = $("#hFin").value || sel.fin, tt = turno(sel.t);
          n = { t: sel.t, sede: sel.sede, ini, fin };
          if (tt && (ini !== tt.ini || fin !== tt.fin)) n.p = true;
          const nota = $("#hNota").value.trim(); if (nota) n.nota = nota;
        }
        cerrar(); asignar(bid, d, n);
      }
    });
    void t;
  };
  dibujar();
}
function confirmar(tit, txt, si, cb) {
  abrir(`<h2 id="hojaTit">${esc(tit)}</h2><p class="sub">${esc(txt)}</p><div class="pie"><button type="button" class="btn" data-acc="no">Cancelar</button><button type="button" class="btn pri" data-acc="si">${esc(si)}</button></div>`, e => {
    const a = e.target.closest("button")?.dataset.acc; if (a === "no") cerrar(); if (a === "si") { cerrar(); cb(); }
  });
}

// ── Semana: copiar / vaciar ──
async function copiarAnterior() {
  const prev = claveDe(masDias(deClave(S.key), -7));
  let datos = {};
  if (modoAlm === "local") datos = structuredClone(local.sem[prev] || {});
  else { try { const q = await db.collection("turnos").where("semana", "==", prev).get(); q.docs.forEach(d => { const x = d.data(); datos[x.barista] = { dias: structuredClone(x.dias || {}) }; }); } catch (e) { return aviso("No se pudo leer la semana anterior"); } }
  if (!Object.keys(datos).length) return aviso("La semana anterior está vacía");
  const hacer = () => { const antes = structuredClone(S.sem); for (const bid in datos) { S.sem[bid] = datos[bid]; guardarDias(bid); } pintar(); aviso("Semana copiada", () => { for (const bid of new Set([...Object.keys(S.sem), ...Object.keys(antes)])) { S.sem[bid] = antes[bid] || { dias: {} }; guardarDias(bid); } pintar(); }); };
  const llenos = Object.values(S.sem).some(x => Object.keys(x.dias || {}).length);
  llenos ? confirmar("¿Reemplazar esta semana?", "Los turnos de la semana anterior van a reemplazar los de estos baristas.", "Copiar", hacer) : hacer();
}
function vaciar() {
  if (!Object.values(S.sem).some(x => Object.keys(x.dias || {}).length)) return aviso("La semana ya está vacía");
  confirmar("¿Vaciar la semana?", `Se borran todos los turnos del ${rangoTxt(S.key, true)}.`, "Vaciar", () => {
    const antes = structuredClone(S.sem);
    for (const bid in S.sem) { S.sem[bid] = { dias: {} }; guardarDias(bid); }
    pintar(); aviso("Semana vacía", () => { for (const bid in antes) { S.sem[bid] = antes[bid]; guardarDias(bid); } pintar(); });
  });
}

// ── Equipo ──
function pintarEquipo() {
  const ops = id => sedes().map(s => `<option value="${esc(s.id)}"${s.id === id ? " selected" : ""}>${esc(s.nombre)}</option>`).join("");
  const bs = [...S.bars].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || String(a.nombre).localeCompare(b.nombre));
  $("#listaB").innerHTML = bs.map(b => `<div class="reng b" data-b="${esc(b.id)}"><input class="campo" data-k="nombre" value="${esc(b.nombre)}" aria-label="Nombre"><select class="campo" data-k="sede" aria-label="Sede habitual"><option value="">Sin sede fija</option>${ops(b.sede)}</select><button type="button" class="x" data-del aria-label="Quitar a ${esc(b.nombre)}">✕</button></div>`).join("") || `<p class="ayuda">Aún no hay baristas.</p>`;
  $("#listaT").innerHTML = turnos().map(t => `<div class="reng t" data-t="${esc(t.id)}"><input class="campo" data-k="nombre" value="${esc(t.nombre)}" aria-label="Nombre del turno"><input class="campo" type="time" data-k="ini" value="${esc(t.ini)}" aria-label="Entrada"><input class="campo" type="time" data-k="fin" value="${esc(t.fin)}" aria-label="Salida"><button type="button" class="x" data-del aria-label="Quitar turno ${esc(t.nombre)}">✕</button>
      <div class="colores">${COLORES.map(c => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="Color" aria-pressed="${t.color === c}"></button>`).join("")}<span class="ayuda" style="margin:0 0 0 6px;align-self:center">${fmtHoras(duracion(t.ini, t.fin))} h</span></div></div>`).join("") || `<p class="ayuda">Aún no hay turnos.</p>`;
  $("#listaS").innerHTML = sedes().map(s => `<div class="reng s" data-s="${esc(s.id)}"><input class="campo" data-k="nombre" value="${esc(s.nombre)}" aria-label="Nombre de la sede"><input class="campo" data-k="corto" maxlength="3" value="${esc(s.corto)}" aria-label="Sigla"><button type="button" class="x" data-del aria-label="Quitar sede ${esc(s.nombre)}">✕</button></div>`).join("") || `<p class="ayuda">Aún no hay sedes.</p>`;
  $("#limite").value = limite();
}
function cfgEditable() { if (modoAlm === "db" && !S.cfgOk) { aviso("Espera a que cargue el horario"); return false; } S.cfg = S.cfg || { sedes: [], turnos: [], limite: 42 }; S.cfg.sedes = S.cfg.sedes || []; S.cfg.turnos = S.cfg.turnos || []; return true; }

$("#vEquipo").addEventListener("change", e => {
  const el = e.target, k = el.dataset.k;
  if (el.id === "limite") { if (!cfgEditable()) return; S.cfg.limite = Math.max(1, Math.min(80, Number(el.value) || 42)); guardarCfg(); pintar(); return; }
  if (!k) return;
  const rb = el.closest("[data-b]"), rt = el.closest("[data-t]"), rs = el.closest("[data-s]");
  if (rb) { const b = barista(rb.dataset.b); if (!b) return; b[k] = el.value.trim(); if (k === "nombre" && !b.nombre) return pintarEquipo(); guardarBarista({ ...b }); }
  else if (rt) { if (!cfgEditable()) return; const t = turno(rt.dataset.t); if (!t || !el.value.trim()) return pintarEquipo(); t[k] = el.value.trim(); guardarCfg(); pintarEquipo(); }
  else if (rs) { if (!cfgEditable()) return; const s = sede(rs.dataset.s); if (!s || !el.value.trim()) return pintarEquipo(); s[k] = k === "corto" ? el.value.trim().toUpperCase() : el.value.trim(); guardarCfg(); }
  pintar();
});
$("#vEquipo").addEventListener("click", e => {
  const c = e.target.closest("[data-c]"), del = e.target.closest("[data-del]");
  if (c) { if (!cfgEditable()) return; const t = turno(c.closest("[data-t]").dataset.t); t.color = c.dataset.c; guardarCfg(); pintarEquipo(); pintar(); }
  if (del) {
    const rb = del.closest("[data-b]"), rt = del.closest("[data-t]"), rs = del.closest("[data-s]");
    if (rb) { const b = barista(rb.dataset.b); confirmar(`¿Quitar a ${b.nombre}?`, "Deja de aparecer en el horario. Sus turnos ya guardados no se muestran.", "Quitar", () => { borrarBarista(b.id); pintarEquipo(); pintar(); }); }
    if (rt) { if (!cfgEditable()) return; const t = turno(rt.dataset.t); confirmar(`¿Quitar el turno ${t.nombre}?`, "Las casillas que ya lo tienen conservan sus horas.", "Quitar", () => { S.cfg.turnos = S.cfg.turnos.filter(x => x.id !== t.id); guardarCfg(); pintarEquipo(); pintar(); }); }
    if (rs) { if (!cfgEditable()) return; const s = sede(rs.dataset.s); confirmar(`¿Quitar la sede ${s.nombre}?`, "Los turnos ya asignados en ella quedan sin sede.", "Quitar", () => { S.cfg.sedes = S.cfg.sedes.filter(x => x.id !== s.id); guardarCfg(); pintarEquipo(); pintar(); }); }
  }
});
$("#formB").addEventListener("submit", e => { e.preventDefault(); const n = $("#nuevoB").value.trim(); if (!n) return; const b = { id: uid("b"), nombre: n, sede: S.filtro !== "todas" ? S.filtro : (sedes()[0]?.id || ""), orden: S.bars.length }; S.bars.push(b); guardarBarista(b); $("#nuevoB").value = ""; pintarEquipo(); pintar(); $("#nuevoB").focus(); });
$("#formT").addEventListener("submit", e => { e.preventDefault(); const n = $("#nuevoT").value.trim(); if (!n || !cfgEditable()) return; S.cfg.turnos.push({ id: uid("t"), nombre: n, ini: "08:00", fin: "16:00", color: COLORES[S.cfg.turnos.length % COLORES.length] }); guardarCfg(); $("#nuevoT").value = ""; pintarEquipo(); pintar(); });
$("#formS").addEventListener("submit", e => { e.preventDefault(); const n = $("#nuevoS").value.trim(); if (!n || !cfgEditable()) return; S.cfg.sedes.push({ id: uid("s"), nombre: n, corto: n.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, "").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || n.slice(0, 2).toUpperCase() }); guardarCfg(); $("#nuevoS").value = ""; pintarEquipo(); pintar(); });

// ── Logo ──
function logoSVG(svg, color) {
  const L = (typeof LOGO_FORESTAL !== "undefined" ? LOGO_FORESTAL : null)?.script; if (!L || !svg) return;
  const [x, y, w, h] = L.vb;
  svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  svg.innerHTML = L.paths.map(([m, d]) => `<path fill="${color}" transform="matrix(${m.join(" ")})" d="${d}"/>`).join("");
}
function logoCanvas(ctx, cx, top, ancho, color) {
  const L = (typeof LOGO_FORESTAL !== "undefined" ? LOGO_FORESTAL : null)?.script; if (!L) return 0;
  const [x, y, w, h] = L.vb, k = ancho / w;
  ctx.save(); ctx.fillStyle = color; ctx.translate(cx - ancho / 2, top); ctx.scale(k, k); ctx.translate(-x, -y);
  for (const [m, d] of L.paths) { ctx.save(); ctx.transform(...m); ctx.fill(new Path2D(d)); ctx.restore(); }
  ctx.restore(); return h * k;
}

// ── Imagen para el grupo ──
function mezcla(a, b, t) { const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = n(a), B = n(b); return `rgb(${A.map((v, i) => Math.round(v * t + B[i] * (1 - t))).join(",")})`; }
function ajustar(ctx, txt, max, px, peso, fam) { let s = px; do { ctx.font = `${peso} ${s}px ${fam}`; s--; } while (ctx.measureText(txt).width > max && s > 9); return txt; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
let fuentesOk = null;
function cargarFuentes() { return fuentesOk ||= Promise.all(["900 30px Lato, Arial, sans-serif", "700 30px Lato, Arial, sans-serif", "400 30px Lato, Arial, sans-serif", "30px Yellowtail", "30px BigNoodle"].map(f => document.fonts.load(f).catch(() => {}))); }

async function dibujarImagen(fs) {
  await cargarFuentes();
  const bs = visibles(fs);
  const W = 1080, pad = 48, nomW = 200, colW = (W - pad * 2 - nomW) / 7, filaH = 98, top0 = 530;
  const usados = turnos().filter(t => bs.some(b => [0, 1, 2, 3, 4, 5, 6].some(i => celda(b.id, i)?.t === t.id)));
  const H = top0 + 64 + Math.max(1, bs.length) * filaH + 60 + (usados.length ? 70 : 0) + 120;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  c.fillStyle = CREMA; c.fillRect(0, 0, W, H);
  // marco fino
  c.strokeStyle = "rgba(68,3,3,.25)"; c.lineWidth = 2; rr(c, 22, 22, W - 44, H - 44, 28); c.stroke();
  logoCanvas(c, W / 2, 64, 250, VINO);
  c.fillStyle = VINO; c.textAlign = "center"; c.textBaseline = "alphabetic";
  c.save(); c.translate(W / 2, 372); c.rotate(-4 * Math.PI / 180); c.font = "150px Yellowtail"; c.fillText("Horarios", 0, 0); c.restore();
  c.font = "54px BigNoodle"; c.fillText(("Semana " + rangoTxt(S.key, true)).toUpperCase(), W / 2, 452);
  const sub = fs === "todas" ? (sedes().length > 1 ? "Todas las sedes" : sedes()[0]?.nombre || "") : sede(fs)?.nombre || "";
  if (sub) { c.font = "700 26px Lato, Arial, sans-serif"; c.fillStyle = "rgba(68,3,3,.7)"; c.fillText(sub, W / 2, 494); }
  // cabecera días
  const fechas = [0, 1, 2, 3, 4, 5, 6].map(i => masDias(deClave(S.key), i));
  let y = top0;
  c.fillStyle = VINO; c.font = "34px BigNoodle";
  fechas.forEach((f, i) => { const cx = pad + nomW + colW * i + colW / 2; c.fillText(`${DIAS[i].toUpperCase()} ${f.getDate()}`, cx, y + 40); });
  y += 60;
  c.fillStyle = "rgba(68,3,3,.25)"; c.fillRect(pad, y - 4, W - pad * 2, 2);
  if (!bs.length) { c.font = "italic 400 26px Lato, Arial, sans-serif"; c.fillStyle = VINO; c.fillText("Sin baristas en este horario", W / 2, y + 60); y += filaH; }
  bs.forEach((b, r) => {
    const yy = y + r * filaH;
    if (r % 2) { c.fillStyle = "rgba(68,3,3,.04)"; c.fillRect(pad, yy, W - pad * 2, filaH); }
    c.textAlign = "left"; c.fillStyle = VINO;
    ajustar(c, b.nombre, nomW - 16, 28, 900, "Lato, Arial, sans-serif"); c.fillText(b.nombre, pad + 12, yy + filaH / 2 + 2);
    const h = horasDe(b.id); c.font = "400 17px Lato, Arial, sans-serif"; c.fillStyle = "rgba(68,3,3,.6)"; c.fillText(`${fmtHoras(h.h)} de ${limite()} h`, pad + 12, yy + filaH / 2 + 26);
    for (let i = 0; i < 7; i++) {
      const x = info(celda(b.id, i)), cx = pad + nomW + colW * i, ix = cx + 4, iy = yy + 8, iw = colW - 8, ih = filaH - 16;
      c.textAlign = "center";
      if (!x) continue;
      if (x.tipo === "desc") { c.fillStyle = "rgba(68,3,3,.5)"; c.font = "26px Yellowtail"; c.fillText("Descanso", cx + colW / 2, yy + filaH / 2 + 8); continue; }
      const fuera = fs !== "todas" && x.sede && x.sede !== fs;
      c.globalAlpha = fuera ? .35 : 1;
      c.fillStyle = mezcla(x.color, CREMA, .42); rr(c, ix, iy, iw, ih, 14); c.fill();
      c.fillStyle = VINO;
      const nom = x.nombre; ajustar(c, nom, iw - 10, 19, 900, "Lato, Arial, sans-serif"); c.fillText(nom, cx + colW / 2, iy + 30);
      const hh = `${hora12(x.ini)}–${hora12(x.fin)}`; ajustar(c, hh, iw - 8, 17, 700, "Lato, Arial, sans-serif"); c.fillText(hh, cx + colW / 2, iy + 53);
      const tag = (fs === "todas" && sedes().length > 1) || fuera ? (sede(x.sede)?.corto || "") : (x.nota || "");
      if (tag) { ajustar(c, tag, iw - 8, 14, 700, "Lato, Arial, sans-serif"); c.fillStyle = "rgba(68,3,3,.65)"; c.fillText(tag, cx + colW / 2, iy + 73); }
      c.globalAlpha = 1;
    }
  });
  y += Math.max(1, bs.length) * filaH + 10;
  c.fillStyle = "rgba(68,3,3,.25)"; c.fillRect(pad, y, W - pad * 2, 2); y += 30;
  // leyenda
  if (usados.length) {
    c.textAlign = "left"; let lx = pad; const ly = y + 22;
    usados.forEach(t => {
      const tx = `${t.nombre} ${hora12(t.ini)} – ${hora12(t.fin)}`; c.font = "700 20px Lato, Arial, sans-serif"; const tw = c.measureText(tx).width;
      if (lx + tw + 40 > W - pad) return;
      c.fillStyle = mezcla(t.color, CREMA, .7); c.beginPath(); c.arc(lx + 10, ly - 7, 10, 0, 7); c.fill();
      c.fillStyle = VINO; c.fillText(tx, lx + 28, ly); lx += tw + 60;
    });
    if (fs === "todas" && sedes().length > 1) { y += 40; c.font = "400 17px Lato, Arial, sans-serif"; c.fillStyle = "rgba(68,3,3,.65)"; c.fillText(sedes().map(s => `${s.corto} = ${s.nombre}`).join("   ·   "), pad, y + 22); }
    y += 60;
  }
  c.textAlign = "center"; c.fillStyle = VINO; c.font = "30px BigNoodle"; c.fillText("CAFÉ FORESTAL · CAFÉ DE ORIGEN", W / 2, H - 58);
  return cv;
}

function filasSistema(fs) {
  const out = [];
  [...S.bars].sort((a, b) => String(a.nombre).localeCompare(b.nombre)).forEach(b => {
    for (let i = 0; i < 7; i++) {
      const x = info(celda(b.id, i)); if (!x) continue;
      const f = masDias(deClave(S.key), i);
      if (x.tipo === "t" && fs !== "todas" && x.sede !== fs) continue;
      if (x.tipo === "desc" && fs !== "todas" && !visibles(fs).some(v => v.id === b.id)) continue;
      out.push(x.tipo === "desc" ? [b.nombre, `${p2(f.getDate())}/${p2(f.getMonth() + 1)}/${f.getFullYear()}`, DIAS_L[i], "", "Descanso", "", "", ""]
        : [b.nombre, `${p2(f.getDate())}/${p2(f.getMonth() + 1)}/${f.getFullYear()}`, DIAS_L[i], sede(x.sede)?.nombre || "", x.nombre, x.ini, x.fin, fmtHoras(x.horas)]);
    }
  });
  return out;
}
const CAB_SIS = ["Barista", "Fecha", "Día", "Tienda", "Turno", "Entrada", "Salida", "Horas"];
function pintarSistema() {
  const f = filasSistema(S.envSede);
  const tot = {}; f.forEach(r => { if (r[7]) tot[r[0]] = (tot[r[0]] || 0) + Number(r[7].replace(",", ".")); });
  $("#tablaSis").innerHTML = f.length ? `<table class="sis"><thead><tr>${CAB_SIS.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${f.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="ayuda">Aún no hay turnos esta semana.</p>`;
  $("#totSis").innerHTML = Object.entries(tot).map(([n, h]) => `<span class="${Math.abs(h - limite()) < .05 ? "ok" : h > limite() ? "pasa" : ""}">${esc(n)}: <b>${fmtHoras(h)}/${limite()} h</b></span>`).join("");
}
function marcarSinBoton() { $("#ayudaImg").innerHTML = "<b>Mantén presionada la imagen</b> y elige <b>Compartir → WhatsApp</b> (o Guardar imagen). En computador: clic derecho → Guardar imagen."; $("#ayudaImg").style.color = "var(--fg)"; }
function textoWA(fs) {
  const bs = visibles(fs), fechas = [0, 1, 2, 3, 4, 5, 6].map(i => masDias(deClave(S.key), i));
  const tit = fs === "todas" ? "" : ` · ${sede(fs)?.nombre || ""}`;
  let out = `*Horarios Forestal${tit}*\nSemana ${rangoTxt(S.key, true)}\n`;
  fechas.forEach((f, i) => {
    const lin = [], desc = [];
    bs.forEach(b => { const x = info(celda(b.id, i)); if (!x) return; if (x.tipo === "desc") return desc.push(b.nombre); if (fs !== "todas" && x.sede !== fs) return; lin.push([x.ini, `${b.nombre} · ${x.nombre} ${hora12(x.ini)}–${hora12(x.fin)}${fs === "todas" && sedes().length > 1 && x.sede ? ` (${sede(x.sede)?.nombre || ""})` : ""}${x.nota ? ` · ${x.nota}` : ""}`]); });
    if (!lin.length && !desc.length) return;
    out += `\n*${DIAS_L[i]} ${f.getDate()}*\n` + lin.sort((a, b) => minutos(a[0]) - minutos(b[0])).map(l => l[1]).join("\n") + (desc.length ? `${lin.length ? "\n" : ""}_Descansa: ${desc.join(", ")}_` : "") + "\n";
  });
  return out.trim();
}

let blobImg = null, urlImg = null, tImg = 0;
function programarImagen() { clearTimeout(tImg); tImg = setTimeout(hacerImagen, 250); }
async function hacerImagen() {
  const ops = [{ id: "todas", nombre: sedes().length > 1 ? "Todas las sedes" : "Todo el equipo" }, ...(sedes().length > 1 ? sedes() : [])];
  if (!ops.some(o => o.id === S.envSede)) S.envSede = "todas";
  $("#envSede").innerHTML = ops.map(o => `<button type="button" class="pill" data-es="${esc(o.id)}" aria-pressed="${o.id === S.envSede}">${esc(o.nombre)}</button>`).join("");
  $("#envRango").textContent = `Semana ${rangoTxt(S.key, true)} — para tu WhatsApp.`;
  $("#texto").value = textoWA(S.envSede); pintarWa();
  pintarSistema();
  const cv = await dibujarImagen(S.envSede);
  cv.toBlob(b => { if (!b) return; blobImg = b; if (urlImg) URL.revokeObjectURL(urlImg); urlImg = URL.createObjectURL(b); $("#imgHorario").src = urlImg; }, "image/png");
}
function bajar(blob, nombre) { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
async function enviarImagen() {
  if (!blobImg) await hacerImagen().then(() => new Promise(r => setTimeout(r, 300)));
  const nombre = `Horario Forestal ${rangoTxt(S.key).replace(/[^\p{L}\p{N} -]/gu, "")}${S.envSede !== "todas" ? " " + (sede(S.envSede)?.nombre || "") : ""}.png`.replace(/\s+/g, " ");
  const file = new File([blobImg], nombre, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Horario Forestal", text: `Horario Forestal · semana ${rangoTxt(S.key, true)}` }); $("#okImg").textContent = "Listo, enviada al grupo."; return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  bajar(blobImg, nombre); $("#okImg").textContent = "Imagen descargada. Adjúntala en el grupo de WhatsApp.";
}

// ── Aviso ──
let tAviso = 0;
function aviso(txt, deshacer) {
  const t = $("#toast"); t.innerHTML = `<span>${esc(txt)}</span>${deshacer ? `<button type="button">Deshacer</button>` : ""}`;
  if (deshacer) t.querySelector("button").onclick = () => { t.classList.remove("on"); deshacer(); };
  t.classList.add("on"); clearTimeout(tAviso); tAviso = setTimeout(() => t.classList.remove("on"), deshacer ? 4200 : 2400);
}

// ── Vistas y eventos ──
function ir(v) {
  S.vista = ["semana", "equipo", "enviar"].includes(v) ? v : "semana";
  $$(".tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === S.vista));
  $("#vSemana").hidden = S.vista !== "semana"; $("#vEquipo").hidden = S.vista !== "equipo"; $("#vEnviar").hidden = S.vista !== "enviar";
  if (location.hash.slice(1) !== S.vista) history.replaceState(null, "", "#" + S.vista);
  if (S.vista === "equipo") pintarEquipo();
  pintar(); scrollTo({ top: 0 });
}
$(".tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ir(b.dataset.v); });
addEventListener("hashchange", () => ir(location.hash.slice(1)));
const cambiarSemana = n => { S.key = claveDe(masDias(deClave(S.key), n * 7)); suscribirSemana(); pintar(); };
$("#antes").onclick = () => cambiarSemana(-1);
$("#despues").onclick = () => cambiarSemana(1);
$("#notaSem").addEventListener("click", e => { if (e.target.id === "irHoy") { S.key = claveDe(lunesDe(new Date())); S.dia = (new Date().getDay() + 6) % 7; suscribirSemana(); pintar(); } });
$("#filtro").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.filtro = b.dataset.f; try { localStorage.setItem("hf-filtro", S.filtro); } catch (x) {} pintar(); });
$("#modo")?.addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { S.modo = b.dataset.m; try { localStorage.setItem("hf-modo", S.modo); } catch (x) {} pintar(); } });
$("#vista").addEventListener("click", e => {
  const c = e.target.closest(".celda"); if (c) return tocar(c.dataset.b, Number(c.dataset.d));
  const sl = e.target.closest("[data-slot]"); if (sl) return abrirSlot(S.filtro, Number(sl.dataset.d), sl.dataset.slot);
  const pe = e.target.closest(".per"); if (pe) return abrirHoja(pe.dataset.b, Number(pe.dataset.d));
  const d = e.target.closest("[data-dia]"); if (d) { S.dia = Number(d.dataset.dia); pintar(); }
  const g = e.target.closest("[data-ir]"); if (g) ir(g.dataset.ir);
});
$("#pinceles").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; S.pincel = S.pincel === b.dataset.p ? null : b.dataset.p; pintarDock(); });
$("#dockEnviar").onclick = () => ir("enviar");
$("#copiarAnt").onclick = copiarAnterior;
$("#limpiar").onclick = vaciar;
$("#capa").addEventListener("click", e => { if (e.target.id === "capa") return cerrar(); hojaCb?.(e); });
addEventListener("keydown", e => { if (e.key === "Escape") cerrar(); });
$("#envSede").addEventListener("click", e => { const b = e.target.closest("[data-es]"); if (b) { S.envSede = b.dataset.es; hacerImagen(); } });
$("#btnImagen").onclick = enviarImagen;
// WhatsApp propio: guardado solo en este navegador, nunca en el código público
const miWa = () => { try { return (localStorage.getItem("hf-wa") || "").replace(/\D/g, ""); } catch (e) { return ""; } };
function pintarWa() {
  const n = miWa(), a = $("#btnWa");
  if (n.length >= 10) { a.href = `https://wa.me/57${n.slice(-10)}?text=${encodeURIComponent($("#texto").value)}`; a.removeAttribute("data-off"); a.textContent = "Enviar a mi WhatsApp"; }
  else { a.href = "#equipo"; a.setAttribute("data-off", ""); a.textContent = "Poner mi WhatsApp"; }
}
$("#btnWa").addEventListener("click", e => { if (miWa().length < 10) { e.preventDefault(); ir("equipo"); setTimeout(() => $("#miWa").focus(), 200); aviso("Escribe tu número de WhatsApp una vez"); } });
$("#miWa").value = miWa();
$("#miWa").addEventListener("input", e => { try { localStorage.setItem("hf-wa", e.target.value.replace(/\D/g, "")); } catch (x) {} pintarWa(); });
$("#btnGuardar").onclick = guardarFirme;
$("#btnDescartar").onclick = descartarCambios;
addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); guardarFirme(); } });
addEventListener("beforeunload", e => { if (pend) { e.preventDefault(); e.returnValue = ""; } });
$("#btnCopia").onclick = () => {
  if (pend) aviso("Ojo: la copia incluye cambios que aún no guardaste");
  const datos = { app: "horarios-forestal", version: 1, guardado: new Date().toISOString(), ...local };
  const nombre = `Copia Horarios Forestal ${claveDe(new Date())}.json`, blob = new Blob([JSON.stringify(datos, null, 1)], { type: "application/json" });
  const file = new File([blob], nombre, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], title: nombre }).then(() => $("#okCopia").textContent = "Copia enviada. Guárdala en tu chat de WhatsApp.").catch(() => {}); return; }
  bajar(blob, nombre); $("#okCopia").textContent = "Copia descargada. Envíatela a tu WhatsApp para tenerla a salvo.";
};
$("#cargaCopia").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch (x) { $("#okCopia").textContent = "Ese archivo no es una copia válida."; return; }
  if (d?.app !== "horarios-forestal" || !d.cfg || !Array.isArray(d.bars)) { $("#okCopia").textContent = "Ese archivo no es una copia de Horarios Forestal."; return; }
  confirmar("¿Cargar esta copia?", "Reemplaza los baristas, turnos y horarios que hay ahora en este navegador.", "Cargar", () => {
    local = { cfg: d.cfg, bars: d.bars, sem: d.sem || {} }; guardarLocal();
    S.cfg = local.cfg; S.bars = local.bars; S.sem = structuredClone(local.sem[S.key] || {});
    pintarEquipo(); pintar(); $("#okCopia").textContent = "Copia cargada.";
  });
};
$("#btnSis").onclick = async () => {
  const tsv = [CAB_SIS, ...filasSistema(S.envSede)].map(r => r.join("\t")).join("\n");
  try { await navigator.clipboard.writeText(tsv); $("#okSis").textContent = "Copiada. Pégala en Excel o en el sistema."; }
  catch (e) { const r = document.createRange(); r.selectNodeContents($("#tablaSis")); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); $("#okSis").textContent = "Tabla seleccionada: cópiala con Copiar del menú."; }
};
$("#btnCsv").onclick = async () => {
  const q = v => /[",;\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = "\ufeff" + [CAB_SIS, ...filasSistema(S.envSede)].map(r => r.map(q).join(";")).join("\r\n");
  bajar(new Blob([csv], { type: "text/csv;charset=utf-8" }), `Horarios Forestal ${rangoTxt(S.key)}.csv`); $("#okSis").textContent = "Archivo descargado. Ábrelo con Excel.";
};
$("#btnTexto").onclick = async () => { const t = $("#texto"); try { await navigator.clipboard.writeText(t.value); $("#okTxt").textContent = "Texto copiado. Pégalo en el grupo."; } catch (e) { t.focus(); t.select(); $("#okTxt").textContent = "Selecciónalo y cópialo manualmente."; } };

logoSVG($("#logoBarra"), VINO);

ir(location.hash.slice(1) || "semana");
pintar();
iniciar();
}
