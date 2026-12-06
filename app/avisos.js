"use strict";
// Avisos remotos (avisos.json), generales y por empresa. Se publican desde la app Android.

const URL_AVISOS = "https://raw.githubusercontent.com/jomagomez/Actualiza_CalenData/main/avisos.json";
const MEDIA_HORA = 1800000;
const mostrados = new Set(); // ids ya enseñados en esta sesión
let avisoPermitido = true; // uno por comprobación, como en Android
let avisosHora = 0;
let avisoActual = null;

const textoDe = (m, clave, defecto = "") => m[clave] === undefined || m[clave] === null ? defecto : String(m[clave]).trim();
const siNo = (m, clave) => ["true", "1", "si", "sí"].includes(textoDe(m, clave).toLowerCase());

// "dd/mm/aaaa" (también con - o .) a aaaammdd; -1 si no es válida
function fechaAviso(texto) {
  const p = texto.replace(/[-.]/g, "/").split("/").map(Number);
  if (p.length !== 3 || !p.every(Number.isInteger)) return -1;
  const [d, m, a] = p;
  return a < 1900 || m < 1 || m > 12 || d < 1 || d > 31 ? -1 : a * 10000 + m * 100 + d;
}

function avisoVigente(m) {
  const h = new Date();
  const hoy = h.getFullYear() * 10000 + (h.getMonth() + 1) * 100 + h.getDate();
  const inicio = textoDe(m, "fecha_inicio") || textoDe(m, "fechaInicio");
  const fin = textoDe(m, "fecha_fin") || textoDe(m, "fechaFin");
  if (inicio && (fechaAviso(inicio) === -1 || hoy < fechaAviso(inicio))) return false;
  if (fin && (fechaAviso(fin) === -1 || hoy > fechaAviso(fin))) return false;
  return true;
}

function elegirAviso(raiz) {
  const vistos = leer("avisosVistos") || [];
  const buscar = (lista, prefijo) => {
    if (!Array.isArray(lista)) return null;
    for (const [i, m] of lista.entries()) {
      if (!m || typeof m !== "object" || !siNo(m, "activo") || !avisoVigente(m) || !textoDe(m, "texto")) continue;
      const id = textoDe(m, "id", prefijo + (i + 1));
      if (id && !vistos.includes(id) && !mostrados.has(id)) return { id, datos: m };
    }
    return null;
  };
  // Primero los de la empresa, luego los generales y por último el formato antiguo
  const antiguo = raiz.mensaje_general;
  return buscar(raiz.mensajes_por_empresa?.[empresa], `emp-${empresa}-`)
    || buscar(raiz.mensajes_globales, "global-")
    || buscar(antiguo ? [{ id: "msg-general", ...antiguo }] : [], "msg-");
}

async function comprobarAvisos() {
  avisosHora = Date.now();
  avisoPermitido = true;
  try {
    const r = await fetch(`${URL_AVISOS}?v=${avisosHora}`, { cache: "no-store" });
    if (r.ok) {
      const raiz = JSON.parse((await r.text()).replace(/^﻿/, ""));
      if (raiz && typeof raiz === "object") guardar("avisos", raiz);
    }
  } catch { /* sin conexión: se usan los últimos guardados */ }
  mostrarAviso();
}

// Espera a que no haya nada abierto, para no interrumpir (por ejemplo, al escribir una nota)
function mostrarAviso() {
  if (!avisoPermitido || $("inicio") || document.querySelector("dialog[open]")) return;
  const raiz = leer("avisos");
  const aviso = raiz && elegirAviso(raiz);
  if (!aviso) return;
  avisoPermitido = false;
  mostrados.add(aviso.id);
  avisoActual = aviso;
  const m = aviso.datos;
  $("notiIcono").textContent = textoDe(m, "icono") || "🔔";
  $("notiTitulo").textContent = textoDe(m, "titulo") || "Aviso";
  $("notiTexto").textContent = textoDe(m, "texto");
  $("notiAceptar").textContent = textoDe(m, "boton_aceptar") || "Aceptar";
  $("notiCancelar").textContent = textoDe(m, "boton_cancelar") || "Más tarde";
  $("notiCancelar").hidden = !siNo(m, "mostrar_cancelar");
  $("dlgNoti").returnValue = "";
  abrir($("dlgNoti"));
}

function cerrarAviso() {
  const { id, datos } = avisoActual;
  const aceptado = $("dlgNoti").returnValue === "aceptar";
  // Los obligatorios solo se dan por vistos al aceptar
  if (aceptado || !siNo(datos, "obligatorio")) {
    guardar("avisosVistos", [...new Set([...(leer("avisosVistos") || []), id])]);
  }
  const a = textoDe(datos, "ano");
  if (aceptado && textoDe(datos, "accion").toLowerCase() === "descargar" && /^20\d\d$/.test(a) && !FIESTAS[a]) {
    descargarAnio(Number(a));
  }
}

$("notiAceptar").addEventListener("click", () => $("dlgNoti").close("aceptar"));
$("notiCancelar").addEventListener("click", () => $("dlgNoti").close("cancelar"));
$("dlgNoti").addEventListener("close", cerrarAviso);
for (const dlg of document.querySelectorAll("dialog")) dlg.addEventListener("close", () => setTimeout(mostrarAviso, 300));

// Una app instalada puede pasar días abierta: se vuelve a mirar como mucho cada media hora
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - avisosHora > MEDIA_HORA) comprobarAvisos();
});
comprobarAvisos();
