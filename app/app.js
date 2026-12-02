"use strict";

const URL_COMPLEMENTOS = "https://raw.githubusercontent.com/jomagomez/Actualiza_CalenData/main/complementos.json";
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto",
  "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];

// "pagados": la empresa muestra los festivos pagados (complementos)
const EMPRESAS = {
  Tipo1: { nombre: "FCC", turnos: 7, pagados: true },
  Tipo2: { nombre: "URBASER", turnos: 7, pagados: true },
  Tipo3: { nombre: "MIXTO", turnos: 4, pagados: false },
  Tipo4: { nombre: "CLD", turnos: 7, pagados: true },
  Tipo5: { nombre: "VALORIZA", turnos: 7, pagados: true },
  Tipo6: { nombre: "LUN-SAB", turnos: 1, pagados: false, rotulo: "6-0" },
};

const TEMAS = [ // fondo, acento
  ["#3a274c", "#c174e8"], ["#460c15", "#d66f7e"], ["#014466", "#48aed6"],
  ["#7a287c", "#d56ed6"], ["#2a2118", "#cda26f"], ["#090c65", "#7894eb"],
];

// Colores 1 a 12 del día, con sus abreviaturas
const COLORES = ["#908ef9", "#f98ef6", "#8ef9f3", "#98ff78", "#ffc679", "#fffc89",
  "#939a2b", "#a76ef9", "#ff946a", "#50c3fe", "#06fa73", "#f8fa04"];
const ABREVIATURAS = ["AA", "BB", "CC", "DD", "EE", "FF", "GG", "HH", "JJ", "KK", "LL", "MM"];
const ICONOS = ["Sombrilla", "Camión rojo", "Camión verde", "Manguera", "Carácter chino", "Fiesta",
  "Símbolo naranja", "Médico", "Regalo", "Paga", "Volante", "Sin icono"];

// Listas del menú: [título, descripción, imagen, página]
const WEB = "https://jomagomez.github.io/Calendata/";
const PERMISOS = [
  ["Matrimonio o Pareja de Hecho", "Permiso por Matrimonio o Pareja de Hecho", "matrimonio", "permiso-matrimonio-pareja-hecho"],
  ["Maternidad / Paternidad", "Permiso por Nacimiento o Adopción", "nacimiento", "permiso-maternidad-paternidad"],
  ["Lactancia", "Permiso por Lactancia", "lactancia", "permiso-lactancia"],
  ["Hospitalización / Operación", "Hospitalización u operación de un familiar", "hospitalizacion", "permiso-hospitalizacion-intervencion"],
  ["Fallecimiento de un Familiar", "Permiso por Fallecimiento de familiar", "fallecimiento", "permiso-fallecimiento-familiar"],
  ["Fuerza Mayor", "Permiso por Accidente", "urgencia", "ausencia-causa-mayor"],
  ["Traslado del domicilio habitual", "Permiso por traslado de domicilio", "traslado", "permiso-cambio-domicilio"],
  ["Asistencia a Juicios", "Permiso por asistencia a Juicios", "juicio", "asistencia-juicios"],
  ["Exámenes", "Permiso por exámenes oficiales", "examen", "permiso-examenes"],
];
const FONDO_SOCIAL = [
  ["Ayuda por Lentes Oculares", "", "gafas", "ayuda-lentes-oculares"],
  ["Ayuda por Permisos de Conducir", "", "conducir", "ayuda-permiso-conducir"],
  ["Ayuda por Gastos de Guardería", "", "guarderia", "ayuda-gastos-guarderia"],
  ["Ayuda por Enfermedad", "", "ss", "ayuda-por-enfermedad"],
  ["Ayuda por hijos Estudiantes", "", "estudiante", "ayuda-por-estudios"],
  ["Ayuda por Hijos discapacitados", "", "discapacidad", "ayuda-discapacidad"],
  ["Préstamo", "", "prestamo", "prestamo"],
];

const $ = id => document.getElementById(id);
const leer = clave => { try { return JSON.parse(localStorage.getItem("calendata." + clave)); } catch { return null; } };
const guardar = (clave, valor) => { try { localStorage.setItem("calendata." + clave, JSON.stringify(valor)); return true; } catch { return false; } };

// Años descargados desde Gestión anual; si datos.js es más reciente, manda datos.js
const descargados = leer("descargados") || {};
for (const [a, d] of Object.entries(descargados)) {
  if (!FIESTAS[a] || d.fecha > GENERADO) FIESTAS[a] = d.datos;
}
let anios;
const ordenarAnios = () => { anios = Object.keys(FIESTAS).map(Number).sort((a, b) => a - b); };
ordenarAnios();
let complementos = leer("complementos") || COMPLEMENTOS;
let empresa = EMPRESAS[leer("empresa")] ? leer("empresa") : "Tipo1";
let turno = Math.min(Math.max(Number(leer("turno")) || 1, 1), EMPRESAS[empresa].turnos);
let tema = TEMAS[leer("tema")] ? leer("tema") : 0;
let anio, mes; // mes: 0-11
// Datos del usuario: { "Tipo1|1|2026-11-06": { color: 1-12 (0 si es fiesta), texto, icono: 0-11 } }
let notas = leer("notas") || {};

// Abreviaturas cambiadas por el usuario: { Tipo1: { 3: "VA" } }
let abreviaturas = leer("abreviaturas") || {};
const abreviatura = n => abreviaturas[empresa]?.[n] || ABREVIATURAS[n - 1];

function claveDia(fecha) {
  const dos = n => String(n).padStart(2, "0");
  return `${empresa}|${turno}|${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function esFiesta(fecha) {
  return Boolean(FIESTAS[fecha.getFullYear()]?.[empresa]?.[turno]?.[fecha.getMonth()]?.includes(fecha.getDate()));
}

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function irAHoy() {
  const hoy = new Date();
  mes = hoy.getMonth();
  // Si el año actual no tiene datos, se abre el más cercano que sí los tenga
  anio = Math.min(Math.max(hoy.getFullYear(), anios[0]), anios[anios.length - 1]);
  pintar();
}

function desplazado(paso) {
  const f = new Date(anio, mes + paso, 1);
  return anios.includes(f.getFullYear()) ? f : null;
}

function cambiarMes(paso) {
  const f = desplazado(paso);
  if (!f) return;
  anio = f.getFullYear();
  mes = f.getMonth();
  pintar();
}

function pintar() {
  const e = EMPRESAS[empresa];
  $("titulo").replaceChildren(crear("span", "", e.nombre), crear("span", "", e.rotulo || "Turno " + turno));
  $("btnMes").textContent = `${MESES[mes]}  ${anio}`;
  for (const [id, paso] of [["btnAnterior", -1], ["btnSiguiente", 1]]) {
    const f = desplazado(paso);
    $(id).disabled = !f;
    $(id).textContent = f ? MESES[f.getMonth()].slice(0, 3) : "";
  }

  const fiestas = FIESTAS[anio]?.[empresa]?.[turno]?.[mes];
  const pagados = e.pagados ? complementos[anio]?.[mes + 1] || [] : [];
  const total = new Date(anio, mes + 1, 0).getDate();
  // Como en Android: si el mes empieza en lunes se muestra antes una semana completa del anterior
  const hueco = (new Date(anio, mes, 1).getDay() + 6) % 7 || 7;
  const hoy = new Date().toDateString();

  const celdas = [];
  for (let i = 0; i < 42; i++) {
    const fecha = new Date(anio, mes, i - hueco + 1);
    const d = fecha.getDate();
    const celda = crear("button", "dia", d);
    if (anios.includes(fecha.getFullYear())) celda.addEventListener("click", () => abrirDia(fecha));
    else celda.disabled = true;
    if (fecha.getMonth() !== mes) {
      celda.classList.add("otro");
    } else {
      const detalles = [];
      if (fiestas?.includes(d)) { celda.classList.add("fiesta"); detalles.push("fiesta"); }
      if (pagados.includes(d)) { celda.classList.add("pagado"); detalles.push("festivo pagado"); }
      if (fecha.toDateString() === hoy) { celda.classList.add("hoy"); celda.setAttribute("aria-current", "date"); }
      const nota = notas[claveDia(fecha)];
      if (nota) pintarNota(celda, nota, esFiesta(fecha), detalles);
      if (detalles.length) celda.setAttribute("aria-label", `${d}, ${detalles.join(", ")}`);
    }
    celdas.push(celda);
  }
  $("dias").replaceChildren(...celdas);

  if (!fiestas) {
    $("resumen").replaceChildren(crear("span", "", "Sin datos para este turno"));
    return;
  }
  const n = fiestas.length;
  const textos = [`🟢 ${total - n} laborables`, `🔴 ${n} fiestas`];
  if (e.pagados) textos.push(`🎉 ${pagados.length} ${pagados.length === 1 ? "festivo pagado" : "festivos pagados"}`);
  $("resumen").replaceChildren(...textos.map(t => crear("span", "", t)));
}

function pintarNota(celda, nota, fiesta, detalles) {
  // La fiesta manda sobre el color, por si cambia el calendario de la empresa
  if (!fiesta && nota.color) {
    celda.classList.add("coloreado");
    celda.style.setProperty("--barra", COLORES[nota.color - 1]);
    const marca = crear("span", "marca", abreviatura(nota.color));
    if (nota.texto) marca.append(crear("span", "con-nota", "..."));
    celda.append(marca);
    detalles.push("color " + abreviatura(nota.color));
  } else if (nota.texto) {
    celda.append(crear("span", "marca puntos", "..."));
  }
  if (nota.texto) detalles.push("con nota");
  if (nota.icono) {
    const img = crear("img", "icono");
    img.src = `iconos/dia-${nota.icono}.png`;
    img.alt = "";
    celda.append(img);
    detalles.push(ICONOS[nota.icono - 1]);
  }
}

// --- Ventana del día ---
const dia = { fecha: null, fiesta: false, color: 0, icono: 0 };

function abrirDia(fecha) {
  const nota = notas[claveDia(fecha)] || {};
  dia.fecha = fecha;
  dia.fiesta = esFiesta(fecha);
  dia.color = dia.fiesta ? 0 : nota.color || 0;
  dia.icono = nota.icono || 0;
  $("diaTitulo").textContent = `${fecha.getDate()} ${MESES[fecha.getMonth()]} ${fecha.getFullYear()}`;
  $("diaNota").value = nota.texto || "";
  marcarDia();
  abrir($("dlgDia"));
}

function marcarDia() {
  [...$("diaColores").children].forEach((b, i) => {
    b.setAttribute("aria-pressed", dia.color === i + 1);
    b.textContent = abreviatura(i + 1);
    b.disabled = dia.fiesta; // como en Android, una fiesta no admite color
  });
  [...$("diaIconos").children].forEach((b, i) => b.setAttribute("aria-pressed", (dia.icono || 12) === i + 1));
  $("diaTitulo").style.setProperty("--raya", dia.fiesta ? "#ff6347" : dia.color ? COLORES[dia.color - 1] : "transparent");
}

// Guarda (o borra, con null) la nota del día abierto
function guardarDia(nota) {
  // Se relee por si hay otra pestaña abierta
  const nuevas = { ...(leer("notas") || notas) };
  if (nota) nuevas[claveDia(dia.fecha)] = nota;
  else delete nuevas[claveDia(dia.fecha)];
  if (!guardar("notas", nuevas)) {
    avisar("No se ha podido guardar: el navegador no permite almacenar datos (¿navegación privada?).");
    return;
  }
  notas = nuevas;
  $("dlgDia").close();
}

function aceptarDia() {
  const texto = $("diaNota").value.trim();
  if (!dia.fiesta && !dia.color) {
    avisar("Tienes que seleccionar antes un color.");
    return;
  }
  guardarDia(dia.fiesta && !texto && !dia.icono ? null : { color: dia.color, texto, icono: dia.icono });
}

// Aviso simple, o pregunta Sí/No si se indica qué hacer al confirmar
let alConfirmar = null;
function avisar(texto, confirmar = null, { titulo = "Aviso", si = "Sí", no = "No" } = {}) {
  $("avisoTitulo").textContent = titulo;
  $("avisoNo").textContent = no;
  alConfirmar = confirmar;
  $("avisoTexto").textContent = texto;
  $("avisoNo").hidden = !confirmar;
  $("avisoSi").textContent = confirmar ? si : "Aceptar";
  abrir($("dlgAviso"));
}

function aplicarTema() {
  const [fondo, acento] = TEMAS[tema];
  document.documentElement.style.setProperty("--fondo", fondo);
  document.documentElement.style.setProperty("--acento", acento);
  document.querySelector('meta[name="theme-color"]').content = fondo;
}

function opcion(texto, activa, alPulsar) {
  const b = crear("button", "", texto);
  b.setAttribute("aria-pressed", activa);
  b.addEventListener("click", alPulsar);
  return b;
}

function abrir(dlg) {
  if (!dlg.open) dlg.showModal();
}

// La empresa se elige en Ajustes; aquí solo el turno
function abrirTurno() {
  const n = EMPRESAS[empresa].turnos;
  if (n === 1) {
    avisar("Este servicio solo tiene un turno. Cambia de servicio en Ajustes.");
    return;
  }
  $("tituloTurnos").textContent = "Turno · " + EMPRESAS[empresa].nombre;
  $("listaTurnos").replaceChildren(...Array.from({ length: n }, (_, i) =>
    opcion("Turno " + (i + 1), turno === i + 1, () => {
      turno = i + 1;
      guardar("turno", turno);
      pintar();
      $("dlgTurno").close();
    })));
  abrir($("dlgTurno"));
}

function abrirAnio() {
  $("listaAnios").replaceChildren(...anios.map(a => opcion(a, a === anio, () => {
    anio = a;
    pintar();
    $("dlgAnio").close();
  })));
  abrir($("dlgAnio"));
}

// --- Páginas informativas: se guardan para poder verlas sin conexión ---
// Son páginas autónomas (sin imágenes ni estilos externos): basta con guardar su HTML.
const UN_DIA = 86400000;
let paginaAbierta = null;

function mostrarPagina(html) {
  $("marcoWeb").srcdoc = html;
}

function mensajePagina(texto) {
  mostrarPagina(`<!doctype html><meta charset="utf-8"><body style="margin:0;display:grid;place-items:center;min-height:90vh;`
    + `font:17px system-ui,sans-serif;color:#9dafc1;background:#06101d;text-align:center;padding:24px">${texto}`);
}

async function descargarPagina(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error();
  return r.text();
}

function guardarPaginas(nuevas) {
  guardar("paginas", { ...(leer("paginas") || {}), ...nuevas });
}

async function abrirWeb(url) {
  paginaAbierta = url;
  const guardada = (leer("paginas") || {})[url];
  if (guardada) mostrarPagina(guardada);
  else mensajePagina("Cargando...");
  abrir($("dlgWeb"));
  // Se pide la versión al día; si ya se estaba viendo la guardada, se cambia solo si es distinta
  try {
    const html = await descargarPagina(url);
    if (html !== guardada) {
      guardarPaginas({ [url]: html });
      if (paginaAbierta === url) mostrarPagina(html);
    }
  } catch {
    if (!guardada && paginaAbierta === url) {
      mensajePagina("Sin conexión.<br><br>Esta página todavía no se ha guardado en el móvil.<br>Ábrela una vez con conexión y después podrás verla sin ella.");
    }
  }
}

// Al arrancar, como mucho una vez al día, se guardan todas para tenerlas sin conexión
async function guardarTodasLasPaginas() {
  if (Date.now() - (leer("paginasHora") || 0) < UN_DIA) return;
  const urls = [...PERMISOS, ...FONDO_SOCIAL].map(x => `${WEB}${x[3]}.html`)
    .concat([...document.querySelectorAll("#menu a")].map(a => a.href));
  const nuevas = {};
  let fallos = 0;
  await Promise.all(urls.map(async url => {
    try { nuevas[url] = await descargarPagina(url); } catch { fallos++; }
  }));
  guardarPaginas(nuevas);
  if (!fallos) guardar("paginasHora", Date.now());
}

function abrirLista(titulo, items) {
  $("listaTitulo").textContent = titulo;
  $("listaItems").replaceChildren(...items.map(([nombre, detalle, imagen, pagina]) => {
    const b = crear("button");
    const img = crear("img");
    img.src = `iconos/lista-${imagen}.png`;
    img.alt = "";
    const textos = crear("span");
    textos.append(crear("strong", "", nombre));
    if (detalle) textos.append(crear("small", "", detalle));
    b.append(img, textos);
    b.addEventListener("click", () => abrirWeb(`${WEB}${pagina}.html`));
    return b;
  }));
  abrir($("dlgLista"));
  $("dlgLista").scrollTop = 0;
}

function salir() {
  avisar("¿Salir del Calendario?", () => {
    window.close();
    // Los navegadores solo dejan cerrar ventanas abiertas como aplicación
    setTimeout(() => avisar("El navegador no permite cerrar desde aquí. Ciérralo como cualquier otra aplicación."), 400);
  });
}

const ACCIONES = {
  hoy: irAHoy,
  turno: abrirTurno,
  permisos: () => abrirLista("Permisos y Licencias", PERMISOS),
  fondo: () => abrirLista("Fondo Social", FONDO_SOCIAL),
  ajustes: abrirAjustes,
  anual: abrirAnual,
  gestion: abrirGestion,
  instalar: () => instalar(),
  salir,
};

// --- Ajustes ---
function elegirEmpresa(id) {
  empresa = id;
  if (turno > EMPRESAS[id].turnos) turno = 1;
  guardar("empresa", empresa);
  guardar("turno", turno);
  pintar();
}

function abrirAjustes() {
  const nombre = e => e.rotulo ? `${e.nombre} ${e.rotulo}` : e.nombre;
  $("ajustesServicio").textContent = "Servicio actual: " + nombre(EMPRESAS[empresa]);
  $("listaServicios").replaceChildren(...Object.entries(EMPRESAS).map(([id, e]) =>
    opcion(nombre(e), id === empresa, () => { elegirEmpresa(id); abrirAjustes(); })));
  $("listaTemas").replaceChildren(...TEMAS.map(([fondo], i) => {
    const b = opcion("", i === tema, () => {
      tema = i;
      guardar("tema", tema);
      aplicarTema();
      abrirAjustes();
    });
    b.style.background = fondo;
    b.setAttribute("aria-label", "Color " + (i + 1));
    return b;
  }));
  $("listaAbreviaturas").replaceChildren(...COLORES.map((color, i) => {
    const b = crear("button", "", abreviatura(i + 1));
    b.style.background = color;
    b.setAttribute("aria-label", `Color ${i + 1}: ${abreviatura(i + 1)}. Cambiar`);
    b.addEventListener("click", () => editarAbreviatura(i + 1));
    return b;
  }));
  abrir($("dlgAjustes"));
}

let colorEditado = 0;
function editarAbreviatura(n) {
  colorEditado = n;
  $("abreviaturaTitulo").textContent = "Color " + n;
  $("abreviaturaAyuda").textContent = `Escribe la abreviatura para Color ${n}.`;
  $("abreviaturaTexto").value = abreviatura(n);
  abrir($("dlgAbreviatura"));
  $("abreviaturaTexto").focus();
  $("abreviaturaTexto").select();
}

function guardarAbreviatura() {
  const texto = $("abreviaturaTexto").value.trim();
  if (!texto) return; // como en Android, no puede quedar vacía
  const nuevas = { ...abreviaturas, [empresa]: { ...abreviaturas[empresa], [colorEditado]: texto } };
  if (!guardar("abreviaturas", nuevas)) {
    avisar("No se ha podido guardar: el navegador no permite almacenar datos (¿navegación privada?).");
    return;
  }
  abreviaturas = nuevas;
  $("dlgAbreviatura").close();
  abrirAjustes();
  pintar();
}

// --- Calendario anual ---
function abrirAnual() {
  const e = EMPRESAS[empresa];
  $("anualTitulo").textContent = `${e.nombre} ${e.rotulo || "Turno " + turno} · ${anio}`;
  $("anualMeses").replaceChildren(...MESES.map((nombre, m) => {
    const bloque = crear("section");
    const rejilla = crear("div", "anual-dias");
    rejilla.append(...SEMANA.map(d => crear("b", "", d)));
    const total = new Date(anio, m + 1, 0).getDate();
    for (let d = 1; d <= total; d++) {
      const fecha = new Date(anio, m, d);
      const celda = crear("span", "", d);
      if (d === 1) celda.style.gridColumnStart = (fecha.getDay() + 6) % 7 + 1;
      const color = notas[claveDia(fecha)]?.color;
      if (esFiesta(fecha)) {
        celda.className = "fiesta";
      } else if (color) {
        celda.className = "coloreado";
        celda.style.background = COLORES[color - 1];
      }
      rejilla.append(celda);
    }
    bloque.append(crear("h2", "", nombre), rejilla);
    return bloque;
  }));
  abrir($("dlgAnual"));
  $("dlgAnual").scrollTop = 0;
}

// --- Gestión anual ---
const URL_REPO = "https://api.github.com/repos/jomagomez/Actualiza_CalenData/contents?ref=main";
const URL_PAQUETES = "https://raw.githubusercontent.com/jomagomez/Actualiza_CalenData/main/";
let remotos = null, remotosHora = 0; // años publicados (null = sin conexión)
let descargando = false;

async function consultarRemotos() {
  // GitHub limita las consultas sin token: se repite como mucho cada 5 minutos
  if (remotos && Date.now() - remotosHora < 300000) return remotos;
  remotos = null;
  try {
    const r = await fetch(URL_REPO, { cache: "no-cache" });
    if (r.ok) {
      const archivos = await r.json();
      remotos = archivos.map(x => /^(20\d\d)\.zip$/.exec(x.name)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
      remotosHora = Date.now();
    }
  } catch { /* sin conexión */ }
  return remotos;
}

const ultimo = lista => lista[lista.length - 1];

function estadoAnual() {
  if (!remotos?.length) return ["sin conexión", "Actualización remota: no disponible ahora."];
  return ultimo(remotos) > ultimo(anios)
    ? ["actualización disponible", "Estado: hay actualización disponible."]
    : ["al día", "Estado: estás al día."];
}

async function abrirGestion() {
  $("gestionEstado").textContent = "Estado anual · comprobando...";
  abrir($("dlgGestion"));
  await consultarRemotos();
  $("gestionEstado").textContent = "Estado anual · " + estadoAnual()[0];
}

async function verEstadoAnual() {
  await consultarRemotos();
  const lineas = [`Año activo: ${anio}`, `Instalados: ${anios.join(", ")}`, ""];
  if (remotos?.length) lineas.push(`Último año remoto: ${ultimo(remotos)}`, `Años remotos disponibles: ${remotos.join(", ")}`);
  avisar([...lineas, estadoAnual()[1]].join("\n"), null, { titulo: "Estado anual" });
}

async function actualizarAnio() {
  const titulo = "Descargar / actualizar";
  await consultarRemotos();
  if (!remotos?.length) {
    avisar("No hay ningún año nuevo disponible para descargar en este momento.\nCuando se publique uno nuevo, aparecerá aquí.", null, { titulo });
  } else if (ultimo(remotos) <= ultimo(anios)) {
    avisar(`No hay años nuevos para actualizar.\nÚltimo instalado: ${ultimo(anios)}\nÚltimo remoto: ${ultimo(remotos)}\n\n¿Quieres descargar manualmente otro año?`,
      pedirAnio, { titulo });
  } else {
    avisar(`Hay una actualización disponible.\nAño remoto: ${ultimo(remotos)}\nÚltimo instalado: ${ultimo(anios)}\n\n¿Quieres descargarla ahora?`,
      () => descargarAnio(ultimo(remotos)), { titulo, si: "Descargar", no: "Cancelar" });
  }
}

function pedirAnio() {
  $("manualAnio").value = new Date().getFullYear();
  abrir($("dlgManual"));
  $("manualAnio").focus();
  $("manualAnio").select();
}

async function descargarAnio(a) {
  if (descargando) return;
  descargando = true;
  $("gestionEstado").textContent = `Descargando paquete anual ${a}...`;
  try {
    let bytes;
    try {
      const r = await fetch(`${URL_PAQUETES}${a}.zip`, { cache: "no-cache" });
      if (!r.ok) throw new Error();
      bytes = new Uint8Array(await r.arrayBuffer());
    } catch {
      throw new Error(`No se pudo descargar el paquete anual ${a}.\nEl paquete anual ${a} no está disponible.`);
    }
    const datos = await leerPaquete(bytes, a);
    if (FIESTAS[a]) {
      avisar(`El año ${a} ya existe.\n\nSe actualizarán sus fiestas. Tus notas, colores e iconos se conservan.\n\n¿Quieres actualizarlo?`,
        () => instalarAnio(a, datos), { titulo: "Actualizar año", si: "Actualizar", no: "Cancelar" });
    } else {
      avisar(`Se va a instalar el paquete anual ${a}.\nEl año quedará disponible en el selector.`,
        () => instalarAnio(a, datos), { titulo: "Confirmar importación", si: "Instalar", no: "Cancelar" });
    }
  } catch (e) {
    // Los mensajes propios se lanzan con Error; cualquier otro (RangeError, TypeError...) es un paquete dañado
    avisar(e.constructor === Error && e.message ? e.message : "El paquete está dañado.", null, { titulo: "Descarga" });
  } finally {
    descargando = false;
    $("gestionEstado").textContent = "Estado anual · " + estadoAnual()[0];
  }
}

function instalarAnio(a, datos) {
  const existia = Boolean(FIESTAS[a]);
  const nuevos = { ...descargados, [a]: { fecha: Date.now(), datos } };
  if (!guardar("descargados", nuevos)) {
    avisar("No se ha podido guardar: el navegador no permite almacenar datos (¿navegación privada?).");
    return;
  }
  descargados[a] = nuevos[a];
  FIESTAS[a] = datos;
  ordenarAnios();
  pintar();
  $("gestionEstado").textContent = "Estado anual · " + estadoAnual()[0];
  avisar(existia ? `El año ${a} se ha actualizado correctamente.`
    : `Se ha instalado correctamente el año ${a}.\nYa está disponible en el selector y en la navegación del calendario.`,
  null, { titulo: "Importación completada" });
}

async function actualizarComplementos() {
  try {
    const r = await fetch(URL_COMPLEMENTOS, { cache: "no-cache" });
    if (!r.ok) return;
    const datos = JSON.parse((await r.text()).replace(/^﻿/, ""));
    if (!datos || typeof datos !== "object") return;
    complementos = datos;
    guardar("complementos", datos);
    pintar();
  } catch { /* sin conexión: se usan los guardados */ }
}

// --- Eventos ---
$("semana").append(...SEMANA.map(d => crear("div", "", d)));
$("btnAnterior").addEventListener("click", () => cambiarMes(-1));
$("btnSiguiente").addEventListener("click", () => cambiarMes(1));
$("btnMes").addEventListener("click", abrirAnio);
$("titulo").addEventListener("click", abrirTurno);
$("btnMenu").addEventListener("click", () => abrir($("menu")));

$("menu").addEventListener("click", ev => {
  const enlace = ev.target.closest("a");
  if (enlace) { // dentro de la app: si se navegara fuera aparecería la barra del navegador
    ev.preventDefault();
    $("menu").close();
    abrirWeb(enlace.href);
    return;
  }
  const accion = ev.target.closest("[data-accion]")?.dataset.accion;
  if (!accion) return;
  $("menu").close();
  ACCIONES[accion]();
});

$("dlgWeb").addEventListener("close", () => {
  paginaAbierta = null;
  $("marcoWeb").srcdoc = "";
});

// --- Instalación: abierta como aplicación no hay barra de direcciones ni botones ---
const instalada = navigator.standalone === true || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let peticionInstalar = null;

$("btnInstalar").hidden = instalada;
addEventListener("beforeinstallprompt", ev => {
  ev.preventDefault();
  peticionInstalar = ev;
});
addEventListener("appinstalled", () => { $("btnInstalar").hidden = true; });

function instalar() {
  if (peticionInstalar) {
    peticionInstalar.prompt();
    peticionInstalar = null;
  } else if (!location.protocol.startsWith("http")) {
    avisar("Para instalarla hay que abrirla desde su dirección web.");
  } else if (esIOS) {
    avisar("Pulsa el botón Compartir de Safari y elige «Añadir a pantalla de inicio». Después ábrela desde su icono.");
  } else {
    avisar("Abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Después ábrela desde su icono.");
  }
}

for (const dlg of document.querySelectorAll("dialog")) {
  dlg.addEventListener("click", ev => {
    // Con el dialog como target, el toque puede ser en el fondo o en su relleno
    const r = dlg.getBoundingClientRect();
    const fuera = ev.target === dlg && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom);
    // Un aviso no se cierra tocando fuera, para que no se pierda sin leerlo
    if ((fuera && dlg.id !== "dlgNoti") || ev.target.closest(".cerrar, .cerrar-claro")) dlg.close();
  });
}

$("diaColores").append(...COLORES.map((color, i) => {
  const b = opcion(ABREVIATURAS[i], false, () => { dia.color = i + 1; marcarDia(); });
  b.type = "button";
  b.style.background = color;
  return b;
}));
$("diaIconos").append(...ICONOS.map((nombre, i) => {
  const b = opcion("", false, () => { dia.icono = i === 11 ? 0 : i + 1; marcarDia(); });
  b.type = "button";
  b.setAttribute("aria-label", nombre);
  const img = crear("img");
  img.src = `iconos/dia-${i + 1}.png`;
  img.alt = "";
  b.append(img);
  return b;
}));
$("gestionEstado").addEventListener("click", verEstadoAnual);
$("gestionActualizar").addEventListener("click", actualizarAnio);
$("gestionManual").addEventListener("click", pedirAnio);
$("formManual").addEventListener("submit", ev => {
  ev.preventDefault();
  const a = $("manualAnio").value.trim();
  if (!/^20\d\d$/.test(a)) {
    avisar("Escribe un año válido de 4 cifras.", null, { titulo: "Descarga" });
    return;
  }
  $("dlgManual").close();
  descargarAnio(Number(a));
});
$("formAbreviatura").addEventListener("submit", ev => { ev.preventDefault(); guardarAbreviatura(); });
$("btnAceptar").addEventListener("click", aceptarDia);
$("btnVolver").addEventListener("click", () => $("dlgDia").close());
$("btnEliminar").addEventListener("click", () =>
  avisar("¿Quieres eliminar los datos del día?", () => guardarDia(null)));
$("avisoNo").addEventListener("click", () => $("dlgAviso").close());
$("avisoSi").addEventListener("click", () => {
  $("dlgAviso").close();
  alConfirmar?.();
});
// Al salir del día se muestra su mes (puede ser el anterior o el siguiente)
$("dlgDia").addEventListener("close", () => {
  anio = dia.fecha.getFullYear();
  mes = dia.fecha.getMonth();
  pintar();
});

let toque = null;
$("dias").addEventListener("touchstart", ev => {
  toque = ev.touches.length === 1 ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null;
}, { passive: true });
$("dias").addEventListener("touchend", ev => {
  if (!toque) return;
  const dx = ev.changedTouches[0].clientX - toque.x;
  const dy = ev.changedTouches[0].clientY - toque.y;
  toque = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) cambiarMes(dx < 0 ? 1 : -1);
});

document.addEventListener("keydown", ev => {
  if (document.querySelector("dialog[open]")) return;
  if (ev.key === "ArrowLeft") cambiarMes(-1);
  if (ev.key === "ArrowRight") cambiarMes(1);
});

// Al volver a la app otro día, se actualiza la marca de hoy
document.addEventListener("visibilitychange", () => { if (!document.hidden) pintar(); });

aplicarTema();
irAHoy();
actualizarComplementos();
guardarTodasLasPaginas();

// Pantalla de inicio: 4 segundos, como en Android; al tocarla se salta
function cerrarInicio() {
  if (!$("inicio")) return;
  $("inicio").remove();
  aplicarTema();
  // En iOS no hay instalación automática: se explica una sola vez
  if (esIOS && !instalada && location.protocol.startsWith("http") && !leer("avisoInstalar")) {
    guardar("avisoInstalar", true);
    instalar();
  }
  mostrarAviso();
}
document.querySelector('meta[name="theme-color"]').content = "#ffffff";
$("inicio").addEventListener("click", cerrarInicio);
setTimeout(cerrarInicio, 4000);

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
