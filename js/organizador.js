// Acceso de organizador: con el código correcto, al tocar un número vendido se ven los datos del comprador.
// El código lo revisa el servidor (función "organizador" de Supabase); no está escrito en la página.
(() => {
  const G = window.GT_GRID;
  const btn = document.getElementById("organizer-btn");
  const login = document.getElementById("org-login");
  const form = document.getElementById("org-login-form");
  const err = document.getElementById("org-login-error");
  const info = document.getElementById("org-info");
  const bar = document.getElementById("org-bar");
  const grid = document.getElementById("ticket-grid");
  if (!btn || !G) return;

  const NOMBRES = { quince: "Tus quince", boda: "Tu boda soñada", grado: "Tu grado universitario" };
  const ESTADOS = { APPROVED: "VENDIDO", CONFLICTO: "REVISAR PAGO", PENDIENTE: "EN PROCESO DE PAGO", PENDING: "EN PROCESO DE PAGO" };
  const money = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  const fecha = (iso) => new Date(iso).toLocaleString("es-CO", { dateStyle: "long", timeStyle: "short" });
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  let ventas = new Map();
  let codigo = null;
  let timer = null;

  const closeOn = (dlg) => dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
  closeOn(login); closeOn(info);

  async function fetchVentas(code) {
    const api = G.cfg.supabaseUrl.replace(/\/$/, "");
    const r = await fetch(`${api}/functions/v1/organizador`, {
      method: "POST",
      headers: { apikey: G.cfg.supabaseAnonKey, Authorization: `Bearer ${G.cfg.supabaseAnonKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ codigo: code }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || "No se pudo entrar.");
    return data.ventas || [];
  }

  function apply(list) {
    ventas = new Map(list.map((v) => [v.numero, v]));
    const vendidos = list.filter((v) => v.estado_pago === "APPROVED");
    document.getElementById("org-sold").textContent = vendidos.length;
    document.getElementById("org-total").textContent = money(vendidos.reduce((t, v) => t + v.valor_centavos / 100, 0));
  }

  function enter(list) {
    apply(list);
    grid.classList.add("is-admin");
    document.body.classList.add("org-mode");
    bar.hidden = false;
    btn.classList.add("is-on");
    G.refresh?.();
    clearInterval(timer);
    timer = setInterval(() => { if (!document.hidden) fetchVentas(codigo).then(apply).catch(() => {}); }, 30000);
  }

  function exit() {
    codigo = null; ventas = new Map(); clearInterval(timer);
    try { sessionStorage.removeItem("gt-org"); } catch (_) {}
    grid.classList.remove("is-admin");
    document.body.classList.remove("org-mode");
    bar.hidden = true;
    btn.classList.remove("is-on");
    G.refresh?.();
  }

  btn.addEventListener("click", () => {
    if (codigo) { bar.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    err.hidden = true; form.reset(); login.showModal();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.hidden = true;
    const code = new FormData(form).get("codigo").trim();
    if (!code) return;
    if (!G.live) {
      err.textContent = "La venta en línea todavía no está conectada. Cuando se configure Supabase, este acceso funcionará.";
      err.hidden = false; return;
    }
    const submit = form.querySelector(".buy-submit");
    submit.disabled = true;
    try {
      const list = await fetchVentas(code);
      codigo = code;
      try { sessionStorage.setItem("gt-org", code); } catch (_) {}
      login.close();
      enter(list);
      bar.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => searchInput.focus({ preventScroll: true }), 600);
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
    } finally { submit.disabled = false; }
  });

  document.getElementById("org-exit").addEventListener("click", exit);

  // Ficha del comprador
  document.addEventListener("gt-admin-ticket", (e) => {
    const n = e.detail;
    const v = ventas.get(n);
    document.getElementById("org-info-number").textContent = G.pad(n);
    const title = document.getElementById("org-info-title");
    const fields = document.getElementById("org-info-fields");
    const wa = document.getElementById("org-info-wa");
    const mail = document.getElementById("org-info-mail");
    if (!v) {
      document.getElementById("org-info-state").textContent = "SIN DATOS";
      title.textContent = "Sin información todavía";
      fields.innerHTML = "<div><dt>Nota</dt><dd>Este número está en proceso de pago. Actualiza en unos segundos.</dd></div>";
      wa.hidden = mail.hidden = true;
    } else {
      document.getElementById("org-info-state").textContent = ESTADOS[v.estado_pago] || v.estado_pago;
      title.textContent = v.nombre;
      const rows = [
        ["Cédula", v.cedula], ["Celular", v.telefono], ["Correo", v.email],
        ["Celebración", NOMBRES[v.celebracion] || v.celebracion],
        ["Fecha de compra", fecha(v.actualizado || v.creado)],
        ["Valor", money(v.valor_centavos / 100)], ["Referencia", v.referencia],
      ];
      if (v.wompi_id) rows.push(["Transacción Wompi", v.wompi_id]);
      if (v.estado_pago === "CONFLICTO") rows.push(["Atención", "Pagó un número que ya estaba vendido: hay que devolverle el dinero."]);
      fields.innerHTML = rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join("");
      const msg = `¡Hola ${v.nombre.split(" ")[0]}! Te escribimos de YeNoVa Cupcakes por tu Golden Ticket #${G.pad(n)} ✨`;
      wa.href = `https://wa.me/57${v.telefono}?text=${encodeURIComponent(msg)}`; wa.hidden = false;
      mail.href = `mailto:${v.email}?subject=${encodeURIComponent(`Tu Golden Ticket #${G.pad(n)}`)}`; mail.hidden = false;
    }
    info.showModal();
  });

  // Buscador del organizador: "¿Qué número cayó?"
  const searchForm = document.getElementById("org-search");
  const searchInput = document.getElementById("org-search-input");
  const searchMsg = document.getElementById("org-search-msg");
  searchInput.addEventListener("input", () => { searchInput.value = searchInput.value.replace(/\D/g, "").slice(0, 3); searchMsg.hidden = true; });
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = searchInput.value.trim();
    if (!/^\d{1,3}$/.test(raw)) { searchMsg.textContent = "Escribe un número del 000 al 999."; searchMsg.hidden = false; return; }
    const n = Number(raw);
    searchInput.value = G.pad(n);
    G.cells[n].classList.add("is-found");
    setTimeout(() => G.cells[n].classList.remove("is-found"), 4000);
    const v = ventas.get(n);
    if (v && v.estado_pago === "APPROVED" || v && v.estado_pago === "CONFLICTO") {
      searchMsg.hidden = true;
      document.dispatchEvent(new CustomEvent("gt-admin-ticket", { detail: n }));
    } else if (v) {
      searchMsg.textContent = `El ${G.pad(n)} está en proceso de pago (todavía no está pagado).`; searchMsg.hidden = false;
      document.dispatchEvent(new CustomEvent("gt-admin-ticket", { detail: n }));
    } else {
      searchMsg.textContent = `El ${G.pad(n)} no se vendió. Nadie tiene ese número.`; searchMsg.hidden = false;
    }
  });

  // Buscar un número en modo organizador abre su ficha
  document.getElementById("ticket-search")?.addEventListener("change", (e) => {
    const n = Number(e.target.value);
    if (codigo && ventas.has(n)) document.dispatchEvent(new CustomEvent("gt-admin-ticket", { detail: n }));
  });

  // Descargar todas las ventas (se abre en Excel)
  document.getElementById("org-export").addEventListener("click", () => {
    const head = ["Número", "Nombre", "Cédula", "Celular", "Correo", "Celebración", "Valor", "Estado", "Fecha", "Referencia", "Transacción Wompi"];
    const rows = [...ventas.values()].filter((v) => v.estado_pago === "APPROVED" || v.estado_pago === "CONFLICTO").map((v) => [
      G.pad(v.numero), v.nombre, v.cedula, v.telefono, v.email, NOMBRES[v.celebracion] || v.celebracion,
      v.valor_centavos / 100, ESTADOS[v.estado_pago] || v.estado_pago, fecha(v.actualizado || v.creado), v.referencia, v.wompi_id || "",
    ]);
    const csv = [head, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `ventas-golden-ticket-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  // Si recarga la página en la misma pestaña, sigue dentro
  try {
    const saved = sessionStorage.getItem("gt-org");
    if (saved && G.live) fetchVentas(saved).then((list) => { codigo = saved; enter(list); }).catch(() => sessionStorage.removeItem("gt-org"));
  } catch (_) {}
})();
