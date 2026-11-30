// Página de confirmación: consulta el pago en Wompi y anima el Golden Ticket.
// Vista previa sin pagar: gracias.html?demo=777
(() => {
  const cfg = window.GT_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const card = $("thanks");
  const digits = [...document.querySelectorAll(".gt-digit i")];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pad = (n) => String(n).padStart(3, "0");

  // Cada columna tiene 0-9 repetido 4 veces para poder girar varias vueltas.
  digits.forEach((col) => { col.innerHTML = Array.from({ length: 40 }, (_, k) => `<span>${k % 10}</span>`).join(""); });

  const show = (eyebrow, title, text, state) => {
    $("t-eyebrow").textContent = eyebrow;
    $("t-title").innerHTML = title;
    $("t-text").textContent = text;
    card.dataset.state = state;
  };

  function landOn(num) {
    const s = pad(num);
    $("t-number-text").textContent = `Tu número es el ${s}`;
    digits.forEach((col, i) => {
      const d = Number(s[i]);
      // congelar la posición actual del giro para que frene sin saltos
      const current = getComputedStyle(col).transform;
      col.classList.remove("is-spinning");
      col.style.transition = "none";
      col.style.transform = current === "none" ? "translateY(0)" : current;
      void col.offsetHeight;
      col.style.transition = reduce ? "none" : `transform ${1.3 + i * 0.45}s cubic-bezier(.15,.85,.25,1.04)`;
      col.style.transform = `translateY(-${30 + d}em)`; // aterriza en la 4ª vuelta
    });
    return new Promise((r) => setTimeout(r, reduce ? 0 : 2300));
  }

  function celebrate(num) {
    card.classList.add("is-celebrating");
    const burst = $("gt-burst");
    if (!reduce) {
      for (let i = 0; i < 46; i++) {
        const p = document.createElement("i");
        const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 220;
        p.style.setProperty("--x", `${Math.cos(a) * r}px`);
        p.style.setProperty("--y", `${Math.sin(a) * r * 0.7 - 40}px`);
        p.style.setProperty("--d", `${Math.random() * 0.25}s`);
        p.style.setProperty("--s", `${0.5 + Math.random()}`);
        p.textContent = Math.random() < 0.35 ? "✦" : "";
        burst.appendChild(p);
      }
    }
    const gif = `assets/tickets/${pad(num)}.gif`;
    const dl = $("t-download");
    dl.href = gif; dl.setAttribute("download", `golden-ticket-${pad(num)}.gif`); dl.hidden = false;
    // Compartir el GIF (celulares que lo permiten: WhatsApp, Instagram…)
    if (navigator.canShare) {
      fetch(gif).then((r) => r.blob()).then((blob) => {
        const file = new File([blob], `golden-ticket-${pad(num)}.gif`, { type: "image/gif" });
        if (!navigator.canShare({ files: [file] })) return;
        const btn = $("t-share");
        btn.hidden = false;
        btn.onclick = () => navigator.share({ files: [file], text: `¡Ya tengo mi Golden Ticket #${pad(num)} de YeNoVa Cupcakes! ✨` }).catch(() => {});
      }).catch(() => {});
    }
  }

  const spin = () => digits.forEach((col) => { col.style.transition = "none"; col.style.transform = ""; col.classList.add("is-spinning"); });

  async function run() {
    const params = new URLSearchParams(location.search);
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem("gt-compra") || "{}"); } catch (_) {}

    // Vista previa
    const demo = params.get("demo");
    if (demo !== null && /^\d{1,3}$/.test(demo)) {
      spin();
      await new Promise((r) => setTimeout(r, reduce ? 0 : 900));
      await landOn(Number(demo));
      show("VISTA PREVIA", "¡Tu número ya es <em>tuyo!</em>", "Así se verá la confirmación cuando alguien compre su ticket.", "ok");
      return celebrate(Number(demo));
    }

    const id = params.get("id");
    if (!id) {
      if (saved.numero !== undefined) landOn(saved.numero);
      return show("SIN INFORMACIÓN", "No encontramos <em>tu pago.</em>", "Si ya pagaste, revisa tu correo o escríbenos.", "error");
    }

    spin();
    const base = cfg.wompiAmbiente === "produccion" ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1";
    for (let intento = 0; intento < 10; intento++) {
      try {
        const r = await fetch(`${base}/transactions/${encodeURIComponent(id)}`);
        const tx = (await r.json()).data;
        const ref = tx.reference || "";
        const m = ref.match(/^GT-(\d{3})-/);
        const num = m ? Number(m[1]) : saved.numero;
        $("t-ref").textContent = ref ? `Referencia: ${ref}` : "";
        if (cfg.whatsappContacto) {
          const msg = `¡Hola! Compré el Golden Ticket #${num !== undefined ? pad(num) : ""}. Referencia: ${ref}`;
          $("t-wa").href = `https://wa.me/${cfg.whatsappContacto}?text=${encodeURIComponent(msg)}`;
          $("t-wa").hidden = false;
        }
        if (tx.status === "APPROVED") {
          show("¡PAGO APROBADO!", "Tu número ya es <em>tuyo.</em>", "Te enviamos la confirmación a tu correo. ¡Mucha suerte en el sorteo!", "ok");
          if (num !== undefined) { await landOn(num); celebrate(num); }
          return;
        }
        if (["DECLINED", "VOIDED", "ERROR"].includes(tx.status)) {
          if (num !== undefined) landOn(num);
          return show("PAGO NO APROBADO", "Tu pago <em>no se completó.</em>", "No se hizo ningún cobro y el número quedó libre de nuevo. Puedes intentarlo otra vez.", "error");
        }
      } catch (_) {}
      await new Promise((res) => setTimeout(res, 3000));
    }
    if (saved.numero !== undefined) landOn(saved.numero);
    show("PAGO EN PROCESO", "Tu pago está <em>en revisión.</em>", "Algunos pagos (como PSE) tardan unos minutos. Cuando se apruebe te llegará un correo y tu número se verá en gris en la cuadrícula.", "pending");
  }
  run();
})();
