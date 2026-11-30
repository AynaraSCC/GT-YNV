// Página de confirmación: consulta el pago en Wompi y muestra el resultado.
// El ticket animado (GIF) llega al correo del comprador; aquí no se muestra.
(() => {
  const cfg = window.GT_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const card = $("thanks");
  const pad = (n) => String(n).padStart(3, "0");

  const show = (eyebrow, title, text, state) => {
    $("t-eyebrow").textContent = eyebrow;
    $("t-title").innerHTML = title;
    $("t-text").textContent = text;
    card.dataset.state = state;
  };
  const setNumber = (num) => {
    if (num === undefined) return;
    $("t-number").innerHTML = `Tu número <b>${pad(num)}</b>`;
    $("t-number").hidden = false;
  };

  async function run() {
    const id = new URLSearchParams(location.search).get("id");
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem("gt-compra") || "{}"); } catch (_) {}
    if (!id) {
      setNumber(saved.numero);
      return show("SIN INFORMACIÓN", "No encontramos <em>tu pago.</em>", "Si ya pagaste, revisa tu correo o escríbenos.", "error");
    }
    const base = cfg.wompiAmbiente === "produccion" ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1";
    for (let intento = 0; intento < 10; intento++) {
      try {
        const r = await fetch(`${base}/transactions/${encodeURIComponent(id)}`);
        const tx = (await r.json()).data;
        const ref = tx.reference || "";
        const m = ref.match(/^GT-(\d{3})-/);
        const num = m ? Number(m[1]) : saved.numero;
        setNumber(num);
        $("t-ref").textContent = ref ? `Referencia: ${ref}` : "";
        if (cfg.whatsappContacto) {
          const msg = `¡Hola! Compré el Golden Ticket #${num !== undefined ? pad(num) : ""}. Referencia: ${ref}`;
          $("t-wa").href = `https://wa.me/${cfg.whatsappContacto}?text=${encodeURIComponent(msg)}`;
          $("t-wa").hidden = false;
        }
        if (tx.status === "APPROVED") {
          return show("¡PAGO APROBADO!", "Tu número ya es <em>tuyo.</em>", "Te enviamos tu Golden Ticket a tu correo. Si no lo ves, revisa la carpeta de spam o promociones. ¡Mucha suerte en el sorteo!", "ok");
        }
        if (["DECLINED", "VOIDED", "ERROR"].includes(tx.status)) {
          return show("PAGO NO APROBADO", "Tu pago <em>no se completó.</em>", "No se hizo ningún cobro y el número quedó libre de nuevo. Puedes intentarlo otra vez.", "error");
        }
      } catch (_) {}
      await new Promise((res) => setTimeout(res, 3000));
    }
    setNumber(saved.numero);
    show("PAGO EN PROCESO", "Tu pago está <em>en revisión.</em>", "Algunos pagos (como PSE) tardan unos minutos. Cuando se apruebe te llegará tu ticket al correo y tu número se verá en gris en la cuadrícula.", "pending");
  }
  run();
})();
