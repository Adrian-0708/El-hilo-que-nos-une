/* =========================================================
   El hilo que nos une — interacciones (solo interfaz).
   La lógica real (guardar candidaturas, votos) la hace Spring Boot.
   ========================================================= */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Calendario del concurso, en hora de Madrid ----------
     Las fechas buenas salen de GET /api/fase (las pone el admin) y «ahora» es la hora del servidor, no la del
     ordenador de quien visita: si su reloj va mal o está en otra zona horaria, la cuenta atrás no se desajusta.
     Todo se enseña en hora de Madrid (timeZone "Europe/Madrid").
     Mientras llega la respuesta, o si la API no contesta, se usan estas (calendario de las bases, 10:00 h
     peninsular; en diciembre, UTC+1). Ver sincronizarCalendario() más abajo. */
  const calendario = {
    inicioSubida: "2026-12-06T10:00:00+01:00",
    finSubida: "2026-12-10T10:00:00+01:00",
    inicioVotacion: "2026-12-10T10:00:00+01:00",
    finVotacion: "2026-12-13T10:00:00+01:00",
    finJurado: "2026-12-14T10:00:00+01:00",
    publicacionResultados: "2026-12-16T10:00:00+01:00"
  };
  let desfaseReloj = 0;   // ms que hay que sumar al reloj del navegador para tener la hora del servidor
  const ahora = () => new Date(Date.now() + desfaseReloj);
  const FIN = "¡Ya tenemos ganadores! Nos vemos en la entrega.";
  const fechaMadrid = (iso) => new Date(iso).toLocaleString("es-ES", {
    day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid"
  });
  // Los plazos en orden: la cuenta atrás va siempre al siguiente
  const plazos = () => [
    { hasta: calendario.inicioSubida, texto: "Las inscripciones abren" },
    { hasta: calendario.finSubida, texto: "Las inscripciones cierran" },
    // Solo si el admin deja un hueco entre la subida y la votación (fase ESPERA)
    ...(new Date(calendario.inicioVotacion) > new Date(calendario.finSubida)
      ? [{ hasta: calendario.inicioVotacion, texto: "La votación empieza" }] : []),
    { hasta: calendario.finVotacion, texto: "La votación popular cierra" },
    { hasta: calendario.finJurado, texto: "El jurado decide" },
    { hasta: calendario.publicacionResultados, texto: "Los ganadores se publican" }
  ];

  /* ---------- Cabecera: sombra al hacer scroll ---------- */
  const header = document.querySelector(".site-header");
  if (header) {
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Menú móvil ---------- */
  const nav = document.querySelector(".nav");
  const toggle = document.querySelector(".nav__toggle");
  if (nav && toggle) {
    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    };
    toggle.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    nav.querySelectorAll(".nav__menu a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  }

  /* ---------- Aparición al hacer scroll (y el hilo que se dibuja) ---------- */
  const animated = document.querySelectorAll(".reveal, .thread");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    animated.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    animated.forEach((el) => io.observe(el));
  }

  /* ---------- Cuenta atrás ----------
     [data-countdown] con [data-d] [data-h] [data-m] [data-s]. Junto a él (en el mismo contenedor):
       [data-cd-label] → qué se cuenta. Si además hay [data-cd-fecha], el texto va sin «en» y la fecha
       del plazo aparece ahí («Las inscripciones abren el 6 de diciembre, 10:00»); si no, «… abren en». */
  const pad = (n) => String(n).padStart(2, "0");

  const cuentasAtras = [...document.querySelectorAll("[data-countdown]")].map((cd) => {
    const zona = cd.parentElement;
    const label = zona.querySelector("[data-cd-label]");
    const fecha = zona.querySelector("[data-cd-fecha]");
    const els = { d: cd.querySelector("[data-d]"), h: cd.querySelector("[data-h]"),
                  m: cd.querySelector("[data-m]"), s: cd.querySelector("[data-s]") };
    let timer = 0;

    const tick = () => {
      const now = ahora();
      const plazo = plazos().find((p) => now < new Date(p.hasta));
      cd.classList.toggle("is-over", !plazo);
      if (!plazo) {
        if (label) label.textContent = FIN;
        if (fecha) fecha.parentElement.hidden = true;
        clearInterval(timer);
        return;
      }
      if (label) label.textContent = fecha ? plazo.texto : plazo.texto + " en";
      if (fecha) fecha.textContent = fechaMadrid(plazo.hasta);
      let diff = new Date(plazo.hasta) - now;
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5);  diff -= h * 36e5;
      const m = Math.floor(diff / 6e4);   diff -= m * 6e4;
      const s = Math.floor(diff / 1e3);
      els.d.textContent = pad(d);
      els.h.textContent = pad(h);
      els.m.textContent = pad(m);
      els.s.textContent = pad(s);
    };
    const arrancar = () => { clearInterval(timer); tick(); timer = setInterval(tick, 1000); };
    arrancar();
    return arrancar;
  });

  /* ---------- Línea de tiempo (fechas.html): marca lo pasado y lo que viene ----------
     Cada .tl lleva data-clave (inicioSubida, finSubida…) y data-date (ISO, por si la API no contesta).
     Con la API, la fecha y la hora de cada hito se ponen con las del calendario, en hora de Madrid. */
  const pintarLineaDeTiempo = () => {
    const hitos = document.querySelectorAll(".tl[data-date]");
    if (!hitos.length) return;
    const now = ahora();
    let marcado = false;
    hitos.forEach((tl) => {
      const clave = tl.dataset.clave;
      if (clave && calendario[clave]) {
        tl.dataset.date = calendario[clave];
        const partes = Object.fromEntries(new Intl.DateTimeFormat("es-ES", {
          day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Madrid"
        }).formatToParts(new Date(calendario[clave])).map((p) => [p.type, p.value]));
        const dia = tl.querySelector(".tl__day");
        const mes = tl.querySelector(".tl__month");
        if (dia) dia.textContent = partes.day;
        if (mes) mes.textContent = `${partes.month.replace(".", "")} · ${partes.hour}:${partes.minute}`;
      }
      const fecha = new Date(tl.dataset.date);
      tl.classList.remove("is-done", "is-now");
      if (isNaN(fecha)) return;
      if (fecha <= now) tl.classList.add("is-done");
      else if (!marcado) { tl.classList.add("is-now"); marcado = true; }
    });
  };
  pintarLineaDeTiempo();

  /* ---------- Formulario: foto con vista previa ---------- */
  document.querySelectorAll(".dropzone").forEach((dz) => {
    const input = dz.querySelector('input[type="file"]');
    const name = dz.querySelector(".dropzone__name");
    if (!input) return;

    ["dragenter", "dragover"].forEach((ev) =>
      dz.addEventListener(ev, () => { if (!input.disabled) dz.classList.add("is-drag"); }));
    ["dragleave", "drop"].forEach((ev) =>
      dz.addEventListener(ev, () => dz.classList.remove("is-drag")));

    input.addEventListener("change", () => {
      const file = input.files[0];
      dz.querySelector(".dropzone__preview")?.remove();
      if (name) name.textContent = file ? file.name : "";
      if (file && file.type.startsWith("image/")) {
        const img = document.createElement("img");
        img.className = "dropzone__preview";
        img.src = URL.createObjectURL(file);
        img.alt = "Vista previa de tu jersey";
        img.onload = () => URL.revokeObjectURL(img.src);
        dz.insertBefore(img, name);
      }
    });
  });

  /* ---------- Menor de edad: muestra los datos del tutor ----------
     Los campos ocultos se desactivan para que no bloqueen el envío. */
  document.querySelectorAll("[data-toggles]").forEach((check) => {
    const target = document.querySelector(check.dataset.toggles);
    if (!target) return;
    const sync = () => {
      const on = check.checked;
      target.hidden = !on;
      target.querySelectorAll("input, select, textarea").forEach((el) => { el.disabled = !on; });
    };
    sync();
    check.addEventListener("change", sync);
  });

  /* ---------- Botón votar (pequeño efecto) ---------- */
  document.querySelectorAll(".vote-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.classList.remove("is-pop");
      void btn.offsetWidth;
      btn.classList.add("is-pop");
    });
  });

  /* =========================================================
     VENTANA ENTRAR / CREAR CUENTA
     ========================================================= */
  const dlg = document.getElementById("auth");
  const authCopy = {
    login:    ["¡Hola de nuevo!", "Entra para presentar tu jersey y votar."],
    registro: ["Únete al concurso", "Crea tu cuenta en menos de un minuto."],
    google:   ["Un último paso", "Elige tu nombre de usuario y confirma estos datos para crear tu cuenta."]
  };
  const setTab = (name) => {
    if (!dlg) return;
    dlg.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    dlg.querySelectorAll('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== "panel-" + name; });
    dlg.querySelector(".auth__title").textContent = authCopy[name][0];
    dlg.querySelector(".auth__sub").textContent = authCopy[name][1];
  };
  const openAuth = (tab, msg) => {
    if (!dlg) return;
    setTab(tab);
    if (msg) dlg.querySelector(".auth__sub").textContent = msg;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('[role="tabpanel"]:not([hidden]) input')?.focus();
  };
  if (dlg) {
    document.addEventListener("click", (e) => {
      const opener = e.target.closest("[data-open-auth]");
      if (opener) { e.preventDefault(); openAuth(opener.dataset.openAuth); return; }
      const tabBtn = e.target.closest("[data-tab]");
      if (tabBtn && dlg.contains(tabBtn)) { e.preventDefault(); limpiarAvisos(); setTab(tabBtn.dataset.tab); }
      if (e.target.closest("[data-close-auth]")) dlg.close();
    });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });   // clic fuera
    if (dlg.dataset.autoOpen) openAuth(dlg.dataset.autoOpen);                        // /?error
  }

  /* Mostrar / ocultar contraseña */
  document.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = btn.parentElement.querySelector("input");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña");
    });
  });

  /* Acciones que piden sesión: formularios con data-requires-auth="mensaje".
     Sin sesión, al pulsar una zona de foto, soltar una foto o enviar,
     se abre la ventana de entrar / crear cuenta con ese mensaje. */
  const isLogged = () => document.body.dataset.logged === "true";
  const guard = (e) => {
    if (isLogged() || !e.target.closest) return;
    const form = e.target.closest("form[data-requires-auth]");
    if (!form) return;
    if (e.type === "click" && !e.target.closest('.dropzone, [type="submit"]')) return;
    e.preventDefault();
    e.stopPropagation();
    openAuth("login", form.dataset.requiresAuth);
  };
  ["click", "drop", "submit"].forEach((ev) => document.addEventListener(ev, guard, true));
  // Sin esto, soltar un archivo fuera de una zona activa haría que el navegador lo abriera
  document.addEventListener("dragover", (e) => {
    if (!isLogged() && e.target.closest && e.target.closest("form[data-requires-auth] .dropzone")) e.preventDefault();
  });

  /* Menú del usuario */
  const closeMenus = (except) => {
    document.querySelectorAll(".user-menu.is-open").forEach((m) => {
      if (m === except) return;
      m.classList.remove("is-open");
      m.querySelector(".user-menu__btn").setAttribute("aria-expanded", "false");
    });
  };
  document.querySelectorAll(".user-menu").forEach((m) => {
    const b = m.querySelector(".user-menu__btn");
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      closeMenus(m);
      b.setAttribute("aria-expanded", String(m.classList.toggle("is-open")));
    });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".user-menu")) closeMenus(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });

  /* ---------- Repetir contraseña: avisa si no coincide ---------- */
  document.querySelectorAll('input[name="password2"]').forEach((pw2) => {
    const pw = pw2.form && pw2.form.querySelector('input[name="password"]');
    if (!pw) return;
    const check = () => pw2.setCustomValidity(pw2.value && pw2.value !== pw.value ? "Las contraseñas no coinciden." : "");
    pw.addEventListener("input", check);
    pw2.addEventListener("input", check);
  });

  /* =========================================================
     SESIÓN CON LA API DEL BACKEND
     Entrar, crear cuenta y «Continuar con Google» llaman a la API (/api/auth/…) con fetch.
     El backend devuelve un JWT que se manda en cada petición protegida: Authorization: Bearer <token>.
     ========================================================= */

  // ID de cliente de Google Cloud (Google Auth Platform → Clientes). Es PÚBLICO y tiene que ser
  // el mismo que GOOGLE_CLIENT_ID del backend. Vacío = no se enseña el botón.
  const GOOGLE_CLIENT_ID = "859593160770-p0pfcnfdcrtg8mtmo0v559dk6ivsqmpm.apps.googleusercontent.com";
  // Clave PÚBLICA (sitekey) del widget de Cloudflare Turnstile para el CAPTCHA del registro.
  // Vacía = no se pinta el CAPTCHA (en local el backend lo tiene desactivado, perfil dev).
  // En producción es obligatoria. Para probarlo en local: "1x00000000000000000000AA" (siempre aprueba).
  const TURNSTILE_SITEKEY = "0x4AAAAAAGT2QHBrMNmbbN3_";
  // Con Live Server (puerto 5500) el backend está en el 8080; publicado, en el mismo dominio (/api/…).
  const API = location.port === "5500" ? "http://localhost:8080" : "";
  // En local las fotos las sirve el backend (8080): las URL relativas (/imagenes/…) llevan API delante
  const urlImagen = (u) => (u && u.startsWith("/") ? API + u : u);

  /* Sesión de la API: el JWT y los datos del usuario. Por defecto en sessionStorage (se borra al
     cerrar la pestaña). Con «Recordarme», en localStorage (sigue hasta que caduca el token: 12 horas). */
  const almacenes = () => ["sessionStorage", "localStorage"]
    .map((n) => { try { return window[n]; } catch (_) { return null; } })
    .filter(Boolean);
  const leerDeSesion = (clave) => {
    for (const s of almacenes()) {
      try { if (s.getItem("token")) return s.getItem(clave); } catch (_) {}
    }
    return null;
  };
  const leerToken = () => leerDeSesion("token");
  const leerSesion = () => {
    try { return JSON.parse(leerDeSesion("usuario")); } catch (_) { return null; }
  };
  const borrarSesion = () => {
    almacenes().forEach((s) => {
      try { ["token", "rol", "usuario"].forEach((k) => s.removeItem(k)); } catch (_) {}
    });
  };
  const guardarSesion = (datos, recordar) => {
    borrarSesion();
    try {
      const s = recordar ? localStorage : sessionStorage;
      s.setItem("token", datos.token);
      s.setItem("rol", datos.usuario.rol);   // USUARIO | ADMIN
      s.setItem("usuario", JSON.stringify(datos.usuario));
    } catch (_) {}
  };
  // Actualiza los datos del usuario sin tocar el token (p. ej. tras GET /api/auth/yo)
  const actualizarUsuario = (usuario) => {
    almacenes().forEach((s) => {
      try {
        if (!s.getItem("token")) return;
        s.setItem("rol", usuario.rol);
        s.setItem("usuario", JSON.stringify(usuario));
      } catch (_) {}
    });
  };

  /* Llama a la API y devuelve { ok, status, datos }, con el JSON de la respuesta.
     En los errores, datos = { codigo, mensaje, campos }. Sin conexión: status 0 y codigo SIN_CONEXION. */
  const llamarApi = async (ruta, { metodo = "GET", cuerpo, token } = {}) => {
    const headers = {};
    if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = "Bearer " + token;
    try {
      const r = await fetch(API + ruta, {
        method: metodo,
        headers,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
      });
      const datos = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, datos };
    } catch (_) {
      return { ok: false, status: 0, datos: { codigo: "SIN_CONEXION",
        mensaje: "No se ha podido conectar con el servidor. Inténtalo de nuevo." } };
    }
  };

  // Texto de un error para enseñarlo: si es de un formulario (DATOS_INVALIDOS), lo que falla en
  // cada casilla; si no, el mensaje del backend, que está pensado para enseñarlo tal cual.
  const textoError = (datos, porDefecto) => {
    const campos = datos.campos ? Object.values(datos.campos) : [];
    return campos.length ? campos.join(" ") : (datos.mensaje || porDefecto);
  };

  /* Avisos de la ventana (error u ok). «accion» añade un botón al aviso: { texto, alPulsar }. */
  const authError = dlg && dlg.querySelector("[data-auth-error]");
  const authOk = dlg && dlg.querySelector("[data-auth-ok]");
  const ponerAviso = (caja, texto, accion) => {
    if (!caja) return;
    const span = caja.querySelector("span");
    span.textContent = texto || "";
    if (texto && accion) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "link";
      b.textContent = accion.texto;
      b.addEventListener("click", accion.alPulsar, { once: true });
      span.append(" ", b);
    }
    caja.hidden = !texto;
  };
  const aviso = (texto, accion) => { ponerAviso(authOk, ""); ponerAviso(authError, texto, accion); };
  const avisoOk = (texto) => { ponerAviso(authError, ""); ponerAviso(authOk, texto); };
  function limpiarAvisos() { ponerAviso(authError, ""); ponerAviso(authOk, ""); }

  // Desactiva el botón mientras espera al servidor (evita enviar dos veces con un doble clic)
  const ocupado = (form, si) => {
    const b = form.querySelector('[type="submit"]');
    if (b) b.disabled = si;
    form.setAttribute("aria-busy", String(si));
  };

  /* El único acceso es «Entrar»: si entra la cuenta de administración, va directa al panel.
     Devuelve true si redirige (quien llama no tiene que hacer nada más). */
  const irAlPanelSiEsAdmin = (usuario) => {
    if (!usuario || usuario.rol !== "ADMIN") return false;
    location.href = "admin.html";
    return true;
  };

  /* Cabecera con o sin sesión: botón «Entrar» o menú del usuario con su nombre y su email */
  const pintarSesion = (usuario) => {
    const dentro = !!usuario;
    const admin = dentro && usuario.rol === "ADMIN";
    document.body.dataset.logged = String(dentro);
    document.body.dataset.rol = dentro ? usuario.rol : "";
    document.querySelectorAll('[data-auth="anon"]').forEach((el) => { el.hidden = dentro; });
    document.querySelectorAll('[data-auth="user"]').forEach((el) => { el.hidden = !dentro; });
    // La cuenta de administración no participa: botón «Panel admin» sí; presentar jersey, borrar cuenta… no
    document.querySelectorAll("[data-solo-admin]").forEach((el) => { el.hidden = !admin; });
    document.querySelectorAll("[data-no-admin]").forEach((el) => { el.hidden = admin; });
    // Aviso para las partes de la página que dependen de la sesión (p. ej. «Tu candidatura»)
    document.dispatchEvent(new CustomEvent("sesion-cambiada", { detail: usuario || null }));
    if (!usuario) return;
    document.querySelectorAll(".user-menu").forEach((m) => {
      const poner = (sel, texto) => { const el = m.querySelector(sel); if (el) el.textContent = texto; };
      poner(".avatar", usuario.nombre.charAt(0).toUpperCase());
      poner(".user-menu__name", usuario.nombre);
      poner(".dropdown__head strong", usuario.nombre);
      poner(".dropdown__head span", usuario.email);
    });
  };

  /* GET /api/fase una sola vez por página (la comparten la cuenta atrás, participar, votar, premios…).
     Al llegar, el calendario toma las fechas del admin y la hora del servidor (ver «Calendario del concurso»). */
  let promesaFase = null;
  const pedirFase = () => promesaFase || (promesaFase = llamarApi("/api/fase"));
  pedirFase().then(({ ok, datos }) => {
    if (!ok) return;
    if (datos.ahora) desfaseReloj = new Date(datos.ahora).getTime() - Date.now();
    Object.keys(calendario).forEach((k) => { if (datos[k]) calendario[k] = datos[k]; });
    cuentasAtras.forEach((arrancar) => arrancar());
    pintarLineaDeTiempo();
  });

  const sesionApi = leerSesion();
  pintarSesion(sesionApi);
  // ?entrar en la URL (p. ej. al volver del panel admin sin sesión): abre directamente la ventana de entrar
  if (dlg && !sesionApi && new URLSearchParams(location.search).has("entrar")) {
    openAuth("login", "Entra con tu cuenta para continuar.");
  }
  // Comprueba que el token sigue valiendo: caduca a las 12 horas, y también al cambiar la contraseña
  if (sesionApi) {
    llamarApi("/api/auth/yo", { token: leerToken() }).then(({ ok, status, datos }) => {
      if (ok) { actualizarUsuario(datos); pintarSesion(datos); }
      else if (status === 401) { borrarSesion(); pintarSesion(null); }
    });
  }

  // Cerrar sesión: con JWT basta con olvidar el token
  document.querySelectorAll("[data-logout]").forEach((f) => {
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      borrarSesion();
      pintarSesion(null);
      closeMenus();
    });
  });
  if (dlg) dlg.addEventListener("close", limpiarAvisos);

  /* ---------- Entrar: POST /api/auth/login { email, password } ---------- */
  const loginForm = dlg && dlg.querySelector("[data-login-form]");
  const recordarSesion = () => !!(loginForm && loginForm.elements.recordar && loginForm.elements.recordar.checked);

  const reenviarVerificacion = async (email) => {
    const { ok, datos } = await llamarApi("/api/auth/reenviar-verificacion", { metodo: "POST", cuerpo: { email } });
    if (ok) avisoOk(datos.mensaje || "Te hemos enviado otro correo para activar la cuenta.");
    else aviso(textoError(datos, "No se ha podido reenviar el correo. Inténtalo de nuevo."));
  };

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const c = loginForm.elements;
      const email = c.email.value.trim();
      limpiarAvisos();
      ocupado(loginForm, true);
      const { ok, datos } = await llamarApi("/api/auth/login", {
        metodo: "POST", cuerpo: { email, password: c.password.value }
      });
      ocupado(loginForm, false);
      if (ok) {
        guardarSesion(datos, recordarSesion());
        if (irAlPanelSiEsAdmin(datos.usuario)) return;
        pintarSesion(datos.usuario);
        loginForm.reset();
        dlg.close();
      } else if (datos.codigo === "CUENTA_NO_VERIFICADA") {
        // Aún no ha abierto el enlace del correo: se le deja pedir otro
        aviso(datos.mensaje, { texto: "Reenviar el correo", alPulsar: () => reenviarVerificacion(email) });
      } else {
        aviso(textoError(datos, "No se ha podido iniciar sesión. Inténtalo de nuevo."));
      }
    });
  }

  /* ---------- Crear cuenta: POST /api/auth/registro ----------
     La cuenta se crea sin activar y el backend manda un correo con el enlace para activarla.
     En producción hace falta el CAPTCHA (captchaToken); su token es de un solo uso. */
  const registroForm = dlg && dlg.querySelector("[data-registro-form]");
  const captchaBox = registroForm && registroForm.querySelector("[data-captcha]");
  let captchaId = null;   // id del widget de Turnstile; null = sin CAPTCHA

  if (registroForm) {
    const campoNombre = registroForm.elements.nombre;
    campoNombre.addEventListener("input", () => campoNombre.setCustomValidity(""));
    registroForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const c = registroForm.elements;
      const nombre = campoNombre.value.trim();
      if (nombre.length < 2) {   // «minlength» deja pasar un nombre hecho solo de espacios
        campoNombre.setCustomValidity("Escribe tu nombre (mínimo 2 caracteres).");
        campoNombre.reportValidity();
        return;
      }
      let captchaToken = null;
      if (captchaId !== null) {
        captchaToken = window.turnstile.getResponse(captchaId) || null;
        if (!captchaToken) { aviso("Completa la comprobación de seguridad antes de crear la cuenta."); return; }
      }
      const email = c.email.value.trim();
      limpiarAvisos();
      ocupado(registroForm, true);
      const { ok, datos } = await llamarApi("/api/auth/registro", {
        metodo: "POST",
        cuerpo: {
          nombre,
          email,
          password: c.password.value,
          mayorDe18: c.mayorDe18.checked,
          aceptaPrivacidad: c.aceptaPrivacidad.checked,
          aceptaConsentimiento: c.aceptaConsentimiento.checked,
          captchaToken
        }
      });
      ocupado(registroForm, false);
      if (captchaId !== null) window.turnstile.reset(captchaId);
      if (ok) {
        // Cuenta creada: a la pestaña de entrar, con su email puesto y el aviso de que mire el correo
        registroForm.reset();
        setTab("login");
        if (loginForm) loginForm.elements.email.value = email;
        avisoOk(datos.mensaje || "Cuenta creada. Revisa tu correo para activarla.");
      } else {
        aviso(textoError(datos, "No se ha podido crear la cuenta. Inténtalo de nuevo."));
      }
    });
  }

  // El script de Turnstile solo se carga si hay sitekey (y no desde file://)
  if (captchaBox && TURNSTILE_SITEKEY && location.protocol !== "file:") {
    const ts = document.createElement("script");
    ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    ts.async = true;
    ts.onload = () => {
      captchaBox.hidden = false;
      captchaId = window.turnstile.render(captchaBox, { sitekey: TURNSTILE_SITEKEY, language: "es" });
    };
    document.head.appendChild(ts);
  }

  /* =========================================================
     CONTINUAR CON GOOGLE (sirve para entrar y para crear cuenta)
     1. El botón de Google le da al navegador un "ID token" firmado por Google.
     2. Se manda al backend: POST /api/auth/google { credential }.
     3. El backend lo comprueba y devuelve su JWT, igual que el login con contraseña.
        La primera vez (cuenta nueva) responde 400 REGISTRO_GOOGLE_INCOMPLETO: se enseña #panel-google
        para que elija su nombre de usuario (no se usa el de Google) y marque las casillas, y se
        reenvía el mismo token con todo ello (dura 1 hora).
     ========================================================= */
  const googleBox = dlg && dlg.querySelector("[data-google]");
  const googleForm = dlg && dlg.querySelector("[data-google-form]");
  let credencialPendiente = null;   // token de Google de una cuenta nueva, mientras marca las casillas

  // Solo para enseñar con qué email va a crear la cuenta. El token lo comprueba el backend, no esto.
  const emailDelToken = (token) => {
    try { return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || ""; }
    catch (_) { return ""; }
  };

  const entrarConGoogle = async (credential, casillas) => {
    limpiarAvisos();
    const { ok, datos } = await llamarApi("/api/auth/google", {
      metodo: "POST", cuerpo: Object.assign({ credential }, casillas)
    });
    if (ok) {
      credencialPendiente = null;
      guardarSesion(datos, recordarSesion());
      if (irAlPanelSiEsAdmin(datos.usuario)) return;
      pintarSesion(datos.usuario);
      dlg.close();
    } else if (datos.codigo === "REGISTRO_GOOGLE_INCOMPLETO") {
      credencialPendiente = credential;
      setTab("google");
      const email = emailDelToken(credential);
      if (email) {
        dlg.querySelector(".auth__sub").textContent =
          `Vas a crear tu cuenta con ${email}. Elige tu nombre de usuario y confirma estos datos:`;
      }
      dlg.querySelector("#panel-google input")?.focus();
    } else {
      // Si el token ya no vale (caduca en 1 hora), hay que volver a pulsar el botón de Google.
      // Con otros errores (p. ej. NOMBRE_NO_VALIDO) se sigue en el mismo paso para corregirlo.
      if (credencialPendiente && datos.codigo === "GOOGLE_TOKEN_INVALIDO") { credencialPendiente = null; setTab("login"); }
      aviso(textoError(datos, "No se ha podido iniciar sesión con Google. Inténtalo de nuevo."));
    }
  };

  if (googleForm) {
    const campoNombre = googleForm.elements.nombre;
    campoNombre.addEventListener("input", () => campoNombre.setCustomValidity(""));
    googleForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!credencialPendiente) { setTab("login"); return; }
      const nombre = campoNombre.value.trim();
      if (nombre.length < 2) {   // «required» deja pasar un nombre hecho solo de espacios
        campoNombre.setCustomValidity("Escribe tu nombre de usuario (mínimo 2 caracteres).");
        campoNombre.reportValidity();
        return;
      }
      const c = googleForm.elements;
      entrarConGoogle(credencialPendiente, {
        nombre,
        mayorDe18: c.mayorDe18.checked,
        aceptaPrivacidad: c.aceptaPrivacidad.checked,
        aceptaConsentimiento: c.aceptaConsentimiento.checked
      });
    });
  }

  // El script de Google solo se carga si hay ID de cliente (y no desde file://, que Google no admite)
  if (googleBox && GOOGLE_CLIENT_ID && location.protocol !== "file:") {
    const gsi = document.createElement("script");
    gsi.src = "https://accounts.google.com/gsi/client";
    gsi.async = true;
    gsi.onload = () => {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (respuesta) => entrarConGoogle(respuesta.credential, {})
      });
      googleBox.hidden = false;
      window.google.accounts.id.renderButton(googleBox.querySelector("[data-google-btn]"), {
        type: "standard", theme: "outline", size: "large", shape: "pill",
        text: "continue_with", locale: "es", width: 300
      });
    };
    document.head.appendChild(gsi);
  }

  /* =========================================================
     VERIFICACIÓN DE LA CUENTA (verificacion.html)
     El backend ya ha activado la cuenta (o no) y redirige aquí con ?resultado=ok | caducado | invalido.
     Si el enlace no vale, se pide otro: POST /api/auth/reenviar-verificacion { email }.
     ========================================================= */
  const verificacion = document.querySelector("[data-verificacion]");
  if (verificacion) {
    const verBloque = (nombre) => verificacion.querySelectorAll("[data-resultado]")
      .forEach((b) => { b.hidden = b.dataset.resultado !== nombre; });
    const resultado = new URLSearchParams(location.search).get("resultado");
    if (resultado === "ok") verBloque("ok");
    else {
      verBloque("error");
      const motivo = resultado === "caducado" ? "caducado" : "invalido";
      verificacion.querySelectorAll("[data-motivo]").forEach((p) => { p.hidden = p.dataset.motivo !== motivo; });
    }

    const reenviarForm = verificacion.querySelector("[data-reenviar-form]");
    const reenviarError = verificacion.querySelector("[data-reenviar-error]");
    reenviarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      reenviarError.hidden = true;
      ocupado(reenviarForm, true);
      const { ok, datos } = await llamarApi("/api/auth/reenviar-verificacion", {
        metodo: "POST", cuerpo: { email: reenviarForm.elements.email.value.trim() }
      });
      ocupado(reenviarForm, false);
      if (ok) {
        if (datos.mensaje) verificacion.querySelector("[data-reenviar-ok]").textContent = datos.mensaje;
        verBloque("enviado");
      } else {
        reenviarError.querySelector("span").textContent =
          textoError(datos, "No se ha podido enviar el correo. Inténtalo de nuevo.");
        reenviarError.hidden = false;
      }
    });
  }

  /* =========================================================
     ¿HAS OLVIDADO LA CONTRASEÑA? (recuperar.html)
     POST /api/auth/olvide-password { email }. Responde lo mismo aunque la cuenta no exista.
     ========================================================= */
  const recuperar = document.querySelector("[data-recuperar]");
  if (recuperar) {
    const recuperarForm = recuperar.querySelector("[data-recuperar-form]");
    const recuperarError = recuperar.querySelector("[data-recuperar-error]");
    recuperarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      recuperarError.hidden = true;
      ocupado(recuperarForm, true);
      const { ok, datos } = await llamarApi("/api/auth/olvide-password", {
        metodo: "POST", cuerpo: { email: recuperarForm.elements.email.value.trim() }
      });
      ocupado(recuperarForm, false);
      if (ok) {
        if (datos.mensaje) recuperar.querySelector("[data-recuperar-ok]").textContent = datos.mensaje;
        recuperar.querySelectorAll("[data-resultado]").forEach((b) => { b.hidden = b.dataset.resultado !== "ok"; });
      } else {
        recuperarError.querySelector("span").textContent =
          textoError(datos, "No se ha podido enviar el correo. Inténtalo de nuevo.");
        recuperarError.hidden = false;
      }
    });
  }

  /* =========================================================
     CONTRASEÑA NUEVA (restablecer-password.html?token=…)
     POST /api/auth/restablecer-password { token, password }. Errores del enlace:
     ENLACE_NO_VALIDO (no existe o ya se usó) y ENLACE_CADUCADO (más de 1 hora).
     ========================================================= */
  const restablecer = document.querySelector("[data-restablecer]");
  if (restablecer) {
    const verBloque = (nombre) => restablecer.querySelectorAll("[data-resultado]")
      .forEach((b) => { b.hidden = b.dataset.resultado !== nombre; });
    const enlaceNoVale = (texto) => {
      if (texto) restablecer.querySelector("[data-restablecer-motivo]").textContent = texto;
      verBloque("error");
    };
    const token = new URLSearchParams(location.search).get("token");
    const restablecerForm = restablecer.querySelector("[data-restablecer-form]");
    const restablecerError = restablecer.querySelector("[data-restablecer-error]");

    if (!token) enlaceNoVale();
    restablecerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      restablecerError.hidden = true;
      ocupado(restablecerForm, true);
      const { ok, datos } = await llamarApi("/api/auth/restablecer-password", {
        metodo: "POST", cuerpo: { token, password: restablecerForm.elements.password.value }
      });
      ocupado(restablecerForm, false);
      if (ok) {
        // El backend cierra todas las sesiones de la cuenta: el token guardado aquí ya no vale
        borrarSesion();
        pintarSesion(null);
        restablecerForm.reset();
        verBloque("ok");
      } else if (datos.codigo === "ENLACE_NO_VALIDO" || datos.codigo === "ENLACE_CADUCADO") {
        enlaceNoVale(datos.mensaje);
      } else {
        restablecerError.querySelector("span").textContent =
          textoError(datos, "No se ha podido cambiar la contraseña. Inténtalo de nuevo.");
        restablecerError.hidden = false;
      }
    });
  }

  /* =========================================================
     CANDIDATURA (participar.html)
     POST /api/jerseys · multipart/form-data con «foto» (delante) y «fotoTrasera» (detrás).
     El formulario solo se activa en la fase SUBIDA (GET /api/fase). Errores del backend:
     FASE_INCORRECTA (403), LIMITE_DE_JERSEYS (409), FORMATO_NO_VALIDO, FOTO_CON_CARA,
     FOTO_INAPROPIADA… (400) y ARCHIVO_DEMASIADO_GRANDE (413). Su «mensaje» se enseña tal cual.
     «Tu candidatura»: GET /api/jerseys/mios → { maximo, activos, jerseys: [...] }, el más reciente
     primero. Con un jersey APROBADO se enseña y se oculta el formulario (un jersey por persona).
     Si el admin retiró el último (ELIMINADO), se avisa con el motivo y se puede subir otro.
     ========================================================= */
  const participarForm = document.querySelector("[data-participar-form]");
  if (participarForm) {
    const campos = participarForm.querySelector("fieldset");
    const boton = participarForm.querySelector("[data-participar-boton]");
    const cerrado = document.querySelector("[data-participar-cerrado]");
    const participarOk = document.querySelector("[data-participar-ok]");
    const participarError = document.querySelector("[data-participar-error]");
    const miJersey = document.querySelector("[data-mi-jersey]");
    const retirado = document.querySelector("[data-mi-jersey-retirado]");
    const MAX_FOTO = 10 * 1024 * 1024;   // spring.servlet.multipart.max-file-size del backend

    let fase = null;                              // de GET /api/fase (null = aún no se sabe)
    let mios = { activo: null, quitado: null };   // de GET /api/jerseys/mios

    const fechaLarga = (iso) => new Date(iso).toLocaleString("es-ES", {
      day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid"
    });

    // Pone la página según la fase y los jerseys del usuario
    const pintarCandidatura = () => {
      const abierta = fase === "SUBIDA";
      const terminada = fase !== null && fase !== "PREPARACION" && !abierta;
      const { activo, quitado } = mios;

      campos.disabled = !abierta;
      if (boton) boton.textContent = abierta ? "Enviar candidatura" : terminada ? "Envío cerrado" : "Envío aún no disponible";
      if (cerrado) {
        cerrado.hidden = abierta || !!activo;
        const p = cerrado.querySelector("p");
        if (terminada) {
          p.innerHTML = "<strong>La presentación de candidaturas ha terminado.</strong> Ya no se pueden enviar jerséis.";
        } else if (fase === "PREPARACION") {
          // Fechas del calendario (las del admin), en hora de Madrid
          p.replaceChildren(Object.assign(document.createElement("strong"), {
            textContent: "Las inscripciones todavía no están abiertas."
          }), ` Podrás presentar tu jersey del ${fechaMadrid(calendario.inicioSubida)} al ${fechaMadrid(calendario.finSubida)}.`);
        }
      }
      // La cuenta de administración no participa (el aviso [data-solo-admin] lo enseña pintarSesion)
      const esAdmin = document.body.dataset.rol === "ADMIN";
      participarForm.hidden = !!activo || esAdmin;
      if (cerrado && esAdmin) cerrado.hidden = true;

      if (miJersey) {
        miJersey.hidden = !activo;
        if (activo) {
          miJersey.querySelector("[data-mi-jersey-delante]").src = urlImagen(activo.imagenUrl);
          const detras = miJersey.querySelector("[data-mi-jersey-detras]");
          detras.closest("figure").hidden = !activo.imagenTraseraUrl;
          if (activo.imagenTraseraUrl) detras.src = urlImagen(activo.imagenTraseraUrl);
          miJersey.querySelector("[data-mi-jersey-id]").textContent = activo.id;
          miJersey.querySelector("[data-mi-jersey-fecha]").textContent = fechaLarga(activo.fechaSubida);
        }
      }
      if (retirado) {
        retirado.hidden = !!activo || !quitado;
        if (quitado) {
          retirado.querySelector("[data-mi-jersey-motivo]").textContent =
            quitado.motivoEliminacion || "no cumplía las bases del concurso";
        }
      }
    };

    const cargarMios = async () => {
      const token = leerToken();
      if (!token) { mios = { activo: null, quitado: null }; pintarCandidatura(); return; }
      const { ok, status, datos } = await llamarApi("/api/jerseys/mios", { token });
      if (ok) {
        const lista = datos.jerseys || [];
        mios = {
          activo: lista.find((j) => j.estado === "APROBADO") || null,
          quitado: lista.find((j) => j.estado === "ELIMINADO") || null
        };
        pintarCandidatura();
      } else if (status === 401) {
        borrarSesion();
        pintarSesion(null);   // avisa con «sesion-cambiada» y se vuelve a llamar sin token
      }
    };

    // Al entrar o salir desde esta misma página. El token evita repetir la carga cuando
    // solo se refrescan los datos del usuario (GET /api/auth/yo al cargar).
    let tokenVisto = leerToken();
    document.addEventListener("sesion-cambiada", () => {
      const t = leerToken();
      if (t === tokenVisto) return;
      tokenVisto = t;
      cargarMios();
    });
    cargarMios();

    // Enseña un aviso (ok o error) y oculta el otro. Sin caja: oculta los dos.
    const avisoParticipar = (caja, texto) => {
      [participarOk, participarError].forEach((c) => { if (c) c.hidden = true; });
      if (!caja) return;
      caja.querySelector("span").textContent = texto;
      caja.hidden = false;
      caja.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    };

    // Solo se puede presentar en la fase SUBIDA. Si la API no responde, se queda desactivado.
    pedirFase().then(({ ok, datos }) => {
      if (!ok) return;
      fase = datos.fase;
      pintarCandidatura();
    });

    participarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const delante = participarForm.elements.foto.files[0];
      const detras = participarForm.elements.fotoTrasera.files[0];
      if ([delante, detras].some((f) => f && f.size > MAX_FOTO)) {
        avisoParticipar(participarError, "Cada foto puede ocupar como mucho 10 MB.");
        return;
      }
      const fd = new FormData();
      fd.append("foto", delante);
      if (detras) fd.append("fotoTrasera", detras);

      avisoParticipar(null);
      ocupado(participarForm, true);
      // No se usa llamarApi porque manda JSON. Sin Content-Type: el navegador pone
      // multipart/form-data con su «boundary».
      let ok = false, status = 0, datos;
      try {
        const r = await fetch(API + "/api/jerseys", {
          method: "POST",
          headers: { Authorization: "Bearer " + leerToken() },
          body: fd
        });
        ok = r.ok;
        status = r.status;
        datos = await r.json().catch(() => ({}));
      } catch (_) {
        datos = { mensaje: "No se ha podido conectar con el servidor. Inténtalo de nuevo." };
      }
      ocupado(participarForm, false);

      if (ok) {
        participarForm.reset();
        participarForm.querySelectorAll(".dropzone__preview").forEach((img) => img.remove());
        participarForm.querySelectorAll(".dropzone__name").forEach((n) => { n.textContent = ""; });
        // La respuesta es el jersey recién subido: pasa a «Tu candidatura» y se oculta el formulario
        mios = { activo: datos, quitado: null };
        pintarCandidatura();
        avisoParticipar(participarOk, "¡Candidatura recibida! Tu jersey ya está en el concurso.");
      } else if (status === 401) {
        // Token caducado o anulado (p. ej. al cambiar la contraseña en otro sitio)
        borrarSesion();
        pintarSesion(null);
        openAuth("login", "Tu sesión ha caducado. Vuelve a entrar para presentar tu jersey.");
      } else {
        avisoParticipar(participarError,
          textoError(datos, "No se ha podido enviar la candidatura. Inténtalo de nuevo."));
      }
    });
  }

  /* =========================================================
     GALERÍA Y VOTO (votar.html) · un voto por persona
     GET /api/fase: los jerséis solo se ven desde VOTACION (antes el backend da FASE_INCORRECTA).
     GET /api/jerseys es PÚBLICO: sin sesión también se ve la galería (anónima: nº y fotos).
     Con sesión, además:
       GET /api/votos/pendientes → { puntos: [1] } si aún puede votar (o le anularon el voto), [] si ya votó
       GET /api/votos/mios       → su voto (anulado = ya no cuenta)
     Votar: POST /api/votos { votos: [{ jerseyId, puntos: 1 }] }. No se puede rectificar.
     No se puede votar el jersey propio ni uno ya votado (aunque se anulara ese voto).
     Sin sesión, el botón «Votar» abre la ventana de entrar.
     ========================================================= */
  const galeriaVotos = document.querySelector("[data-voto-galeria]");
  if (galeriaVotos) {
    const q = (sel) => document.querySelector(sel);
    const plantillaVoto = q("[data-voto-tpl]");
    const totalVotables = q("[data-voto-total]");
    const okVoto = q("[data-voto-ok]");
    const errorVoto = q("[data-voto-error]");
    const avisoCerrada = q("[data-voto-cerrada]");
    const avisoEntrar = q("[data-voto-entrar]");
    const avisoInstrucciones = q("[data-voto-instrucciones]");
    const avisoHecho = q("[data-voto-hecho]");
    const vacioVotos = q("[data-voto-vacio]");
    const FASES_SIN_GALERIA = ["PREPARACION", "SUBIDA", "ESPERA"];

    let faseVoto = null;          // de GET /api/fase
    let votables = [];            // GET /api/jerseys
    let puedeVotar = false;       // GET /api/votos/pendientes no vacío
    let misVotos = [];            // GET /api/votos/mios

    const avisoVoto = (caja, texto) => {
      [okVoto, errorVoto].forEach((c) => { if (c) c.hidden = true; });
      if (!caja) return;
      caja.querySelector("span").textContent = texto;
      caja.hidden = false;
      caja.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    };

    const tarjetaVoto = (j, abierta, dentro, votados) => {
      const card = plantillaVoto.content.firstElementChild.cloneNode(true);
      card.dataset.jersey = j.id;
      const img = card.querySelector("[data-voto-img]");
      img.src = urlImagen(j.imagenUrl);
      img.alt = `Jersey nº ${j.id} · delante`;
      card.querySelector("[data-voto-num]").textContent = j.id;

      // Foto de detrás: el botón cambia entre las dos
      const girar = card.querySelector("[data-voto-flip]");
      if (j.imagenTraseraUrl) {
        let detras = false;
        girar.hidden = false;
        girar.addEventListener("click", () => {
          detras = !detras;
          img.src = urlImagen(detras ? j.imagenTraseraUrl : j.imagenUrl);
          img.alt = `Jersey nº ${j.id} · ${detras ? "detrás" : "delante"}`;
          girar.textContent = detras ? "Ver delante" : "Ver detrás";
        });
      }

      const boton = card.querySelector("[data-voto-btn]");
      const estado = card.querySelector("[data-voto-estado]");
      const marca = card.querySelector("[data-voto-mark]");
      const previo = votados.get(j.id);
      if (previo) {
        marca.hidden = false;
        marca.textContent = previo.anulado ? "Voto anulado" : "Tu voto";
      }
      if (j.esPropio) {
        estado.hidden = false;
        estado.textContent = "Es tu jersey: no puedes votarlo.";
      } else if (abierta && !previo && (!dentro || puedeVotar)) {
        // Sin sesión también se enseña: al pulsarlo se pide entrar
        boton.hidden = false;
        boton.dataset.jersey = j.id;
      }
      return card;
    };

    const pintarVotacion = () => {
      const abierta = faseVoto === "VOTACION";
      const hayGaleria = faseVoto !== null && !FASES_SIN_GALERIA.includes(faseVoto);
      const dentro = !!leerToken();
      const cuenta = misVotos.find((v) => !v.anulado);
      const anulado = misVotos.find((v) => v.anulado);

      avisoCerrada.hidden = abierta;
      if (hayGaleria && !abierta) {
        avisoCerrada.querySelector("p").innerHTML = "<strong>La votación ha terminado.</strong> " +
          "Gracias a todos los que habéis votado. Los ganadores se publicarán en la página de premios.";
      } else if (faseVoto !== null && !abierta) {
        // Antes de la votación: cuándo empieza, con la fecha del calendario (hora de Madrid)
        avisoCerrada.querySelector("p").replaceChildren(Object.assign(document.createElement("strong"), {
          textContent: "La votación todavía no está abierta."
        }), ` Empieza el ${fechaMadrid(calendario.inicioVotacion)}. Los jerséis aparecerán aquí en ese momento.`);
      }
      avisoEntrar.hidden = !(abierta && !dentro && votables.length > 0);

      avisoInstrucciones.hidden = !(abierta && dentro && puedeVotar && votables.length > 0);
      // La cuenta de administración no vota: puede ver la galería, sin botones
      if (abierta && document.body.dataset.rol === "ADMIN") {
        avisoInstrucciones.hidden = false;
        avisoInstrucciones.querySelector("[data-voto-instrucciones-texto]").textContent =
          "Estás con la cuenta de administración: puedes ver la galería, pero no votar.";
      } else if (!avisoInstrucciones.hidden) {
        avisoInstrucciones.querySelector("[data-voto-instrucciones-texto]").textContent = anulado
          ? `Tu voto al jersey nº ${anulado.jerseyId} se ha anulado. Puedes votar a otro jersey.`
          : "Elige tu jersey favorito y pulsa «Votar». Solo tienes un voto y no se puede cambiar.";
      }
      avisoHecho.hidden = !(dentro && hayGaleria && cuenta);
      if (cuenta) {
        avisoHecho.querySelector("[data-voto-hecho-texto]").textContent =
          `Ya has votado al jersey nº ${cuenta.jerseyId}. ¡Gracias por participar!`;
      }

      const votados = new Map(misVotos.map((v) => [v.jerseyId, v]));
      galeriaVotos.replaceChildren(...votables.map((j) => tarjetaVoto(j, abierta, dentro, votados)));
      galeriaVotos.hidden = votables.length === 0;
      vacioVotos.hidden = votables.length > 0;
      totalVotables.hidden = votables.length === 0;
      totalVotables.querySelector("strong").textContent = votables.length;
    };

    const cargarVotacion = async () => {
      if (faseVoto === null || FASES_SIN_GALERIA.includes(faseVoto)) {
        votables = []; puedeVotar = false; misVotos = [];
        pintarVotacion();
        return;
      }
      const token = leerToken();
      const peticiones = [llamarApi("/api/jerseys", { token })];
      if (token) {
        peticiones.push(llamarApi("/api/votos/pendientes", { token }), llamarApi("/api/votos/mios", { token }));
      }
      const [rj, rp, rm] = await Promise.all(peticiones);
      if (token && [rj, rp, rm].some((r) => r.status === 401)) {
        borrarSesion();
        pintarSesion(null);   // avisa con «sesion-cambiada» y se vuelve a cargar sin sesión
        return;
      }
      votables = rj.ok ? rj.datos : [];
      puedeVotar = !!(rp && rp.ok && rp.datos.puntos.length);
      misVotos = rm && rm.ok ? rm.datos : [];
      if (!rj.ok) avisoVoto(errorVoto, textoError(rj.datos, "No se han podido cargar los jerséis."));
      pintarVotacion();
    };

    galeriaVotos.addEventListener("click", async (e) => {
      const boton = e.target.closest("[data-voto-btn]");
      if (!boton) return;
      if (!leerToken()) { openAuth("login", "Inicia sesión o crea una cuenta para votar."); return; }
      const id = Number(boton.dataset.jersey);
      if (!confirm(`¿Votar al jersey nº ${id}?\nSolo tienes un voto y no se puede cambiar.`)) return;
      boton.classList.remove("is-pop");
      void boton.offsetWidth;
      boton.classList.add("is-pop");
      boton.disabled = true;
      const { ok, status, datos } = await llamarApi("/api/votos", {
        metodo: "POST", token: leerToken(), cuerpo: { votos: [{ jerseyId: id, puntos: 1 }] }
      });
      if (ok) {
        await cargarVotacion();
        avisoVoto(okVoto, `¡Voto registrado al jersey nº ${id}! Gracias por participar.`);
      } else if (status === 401) {
        borrarSesion();
        pintarSesion(null);
        openAuth("login", "Tu sesión ha caducado. Vuelve a entrar para votar.");
      } else {
        await cargarVotacion();   // p. ej. se cerró la votación o retiraron el jersey: se repinta con lo de ahora
        avisoVoto(errorVoto, textoError(datos, "No se ha podido registrar tu voto. Inténtalo de nuevo."));
      }
    });

    // Entrar o salir desde esta página recarga la galería (mismo truco que en «Tu candidatura»)
    let tokenVotos = leerToken();
    document.addEventListener("sesion-cambiada", () => {
      const t = leerToken();
      if (t === tokenVotos) return;
      tokenVotos = t;
      cargarVotacion();
    });
    pedirFase().then(({ ok, datos }) => {
      faseVoto = ok ? datos.fase : null;
      cargarVotacion();
    });
  }

  /* =========================================================
     MI CUENTA (cuenta.html). Solo con sesión.
     Cambiar contraseña: POST /api/cuenta/cambiar-password { passwordActual, passwordNueva } → { token, usuario, … }
       (token NUEVO: se guarda en lugar del anterior; las demás sesiones dejan de valer).
     Borrar cuenta: POST /api/cuenta/borrar { password } → { mensaje }. Errores: PASSWORD_INCORRECTA (400),
       ADMIN_NO_PUEDE_BORRARSE (403), DEMASIADAS_PETICIONES (429).
     ========================================================= */
  const paginaCuenta = document.querySelector("[data-cuenta]");
  if (paginaCuenta) {
    const enCuenta = (sel) => paginaCuenta.querySelector(sel);
    const bloqueAnon = enCuenta("[data-cuenta-anon]");
    const bloqueUsuario = enCuenta("[data-cuenta-user]");
    const bloqueBorrada = enCuenta("[data-cuenta-borrada]");
    const cambiarForm = enCuenta("[data-cambiar-form]");
    const borrarForm = enCuenta("[data-borrar-form]");
    const cambiarOk = enCuenta("[data-cambiar-ok]");
    const cambiarError = enCuenta("[data-cambiar-error]");
    const borrarError = enCuenta("[data-borrar-error]");
    // Texto vacío = ocultar la caja
    const caja = (el, texto) => {
      if (!el) return;
      el.querySelector("span").textContent = texto || "";
      el.hidden = !texto;
    };

    const pintarCuenta = () => {
      const u = leerSesion();
      const dentro = !!(leerToken() && u);
      if (!bloqueBorrada.hidden) {   // recién borrada: solo el mensaje final
        bloqueAnon.hidden = true;
        bloqueUsuario.hidden = true;
        return;
      }
      bloqueAnon.hidden = dentro;
      bloqueUsuario.hidden = !dentro;
      if (dentro) {
        enCuenta("[data-cuenta-nombre]").textContent = u.nombre;
        enCuenta("[data-cuenta-email]").textContent = u.email;
      }
    };
    document.addEventListener("sesion-cambiada", pintarCuenta);
    pintarCuenta();

    const sesionCaducada = () => {
      borrarSesion();
      pintarSesion(null);
      openAuth("login", "Tu sesión ha caducado. Vuelve a entrar.");
    };

    // Qué pasa con el jersey y el voto depende de la fase (ver CuentaService.borrar)
    pedirFase().then(({ ok, datos }) => {
      if (!ok) return;
      const premiosEnJuego = ["DECISION_JURADO", "ESPERA_RESULTADOS", "RESULTADOS"].includes(datos.fase);
      enCuenta("[data-borrar-fase]").textContent = premiosEnJuego
        ? "Tu jersey y tu voto se quedan en el concurso sin tu nombre (saldrá «Cuenta borrada»), porque los premios ya se están decidiendo."
        : "Si has presentado un jersey, se retira del concurso, y tu voto se borra.";
    });

    cambiarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      caja(cambiarOk, "");
      caja(cambiarError, "");
      const c = cambiarForm.elements;
      ocupado(cambiarForm, true);
      const { ok, status, datos } = await llamarApi("/api/cuenta/cambiar-password", {
        metodo: "POST", token: leerToken(),
        cuerpo: { passwordActual: c.passwordActual.value, passwordNueva: c.password.value }
      });
      ocupado(cambiarForm, false);
      if (ok) {
        // Se guarda el token nuevo donde estaba el anterior («Recordarme» = localStorage)
        let recordar = false;
        try { recordar = !!localStorage.getItem("token"); } catch (_) {}
        guardarSesion(datos, recordar);
        cambiarForm.reset();
        caja(cambiarOk, "Contraseña cambiada. Hemos cerrado tu sesión en los demás dispositivos.");
      } else if (status === 401) {
        sesionCaducada();
      } else {
        caja(cambiarError, textoError(datos, "No se ha podido cambiar la contraseña. Inténtalo de nuevo."));
      }
    });

    borrarForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      caja(borrarError, "");
      if (!confirm("¿Seguro que quieres borrar tu cuenta? No se puede deshacer.")) return;
      ocupado(borrarForm, true);
      const { ok, status, datos } = await llamarApi("/api/cuenta/borrar", {
        metodo: "POST", token: leerToken(), cuerpo: { password: borrarForm.elements.password.value }
      });
      ocupado(borrarForm, false);
      if (ok) {
        if (datos.mensaje) enCuenta("[data-cuenta-borrada-texto]").textContent = datos.mensaje;
        bloqueBorrada.hidden = false;
        borrarSesion();
        pintarSesion(null);   // cabecera sin sesión; «sesion-cambiada» → pintarCuenta deja solo el mensaje
      } else if (status === 401) {
        sesionCaducada();
      } else {
        caja(borrarError, textoError(datos, "No se ha podido borrar la cuenta. Inténtalo de nuevo."));
      }
    });
  }

  /* =========================================================
     GANADORES (premios.html)
     GET /api/fase: antes de RESULTADOS solo se dice cuándo se publican (publicacionResultados).
     En RESULTADOS, GET /api/resultados (público): { premios: [{ categoria, nombre, descripcion,
     ganador: { jerseyId, imagenUrl, imagenTraseraUrl, autor } | null }] }. Sin ganador = «Desierto».
     ========================================================= */
  const seccionResultados = document.querySelector("[data-resultados]");
  if (seccionResultados) {
    const pronto = seccionResultados.querySelector("[data-resultados-pronto]");
    const listaResultados = seccionResultados.querySelector("[data-resultados-lista]");
    const plantillaGanador = seccionResultados.querySelector("[data-ganador-tpl]");
    // Mismo orden que las categorías de esta página y de las bases
    const ORDEN_PREMIOS = ["NAVIDENO", "ORIGINAL", "EXTRAVAGANTE", "POPULAR"];
    const fechaPublicacion = (iso) => new Date(iso).toLocaleString("es-ES", {
      day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid"
    });
    const avisoPronto = (texto) => {
      pronto.querySelector("p").textContent = texto;
      pronto.hidden = false;
    };

    const tarjetaGanador = (premio) => {
      const card = plantillaGanador.content.firstElementChild.cloneNode(true);
      const g = premio.ganador;
      card.querySelector("[data-ganador-cat]").textContent = premio.nombre;
      card.querySelector("[data-ganador-autor]").textContent = g ? g.autor : "Desierto";
      card.querySelector("[data-ganador-jersey]").textContent = g ? `Jersey nº ${g.jerseyId}` : "Sin ganador en esta categoría";
      card.classList.toggle("is-desierto", !g);
      const img = card.querySelector("[data-ganador-img]");
      if (!g) return card;
      img.src = urlImagen(g.imagenUrl);
      img.alt = `${premio.nombre}: jersey nº ${g.jerseyId} de ${g.autor}`;
      const girar = card.querySelector("[data-ganador-flip]");
      if (g.imagenTraseraUrl) {
        let detras = false;
        girar.hidden = false;
        girar.addEventListener("click", () => {
          detras = !detras;
          img.src = urlImagen(detras ? g.imagenTraseraUrl : g.imagenUrl);
          girar.textContent = detras ? "Ver delante" : "Ver detrás";
        });
      }
      return card;
    };

    pedirFase().then(async ({ ok, datos }) => {
      if (!ok) return;   // sin conexión con la API: la página se queda como está, sin la sección
      seccionResultados.hidden = false;
      if (datos.fase !== "RESULTADOS") {
        avisoPronto(datos.publicacionResultados
          ? `Los ganadores se publicarán aquí el ${fechaPublicacion(datos.publicacionResultados)} h.`
          : "Los ganadores se publicarán aquí cuando termine el concurso.");
        return;
      }
      const r = await llamarApi("/api/resultados");
      if (!r.ok) {
        avisoPronto(textoError(r.datos, "No se han podido cargar los ganadores. Inténtalo más tarde."));
        return;
      }
      const premios = [...r.datos.premios].sort((a, b) =>
        ORDEN_PREMIOS.indexOf(a.categoria) - ORDEN_PREMIOS.indexOf(b.categoria));
      listaResultados.replaceChildren(...premios.map(tarjetaGanador));
      listaResultados.hidden = false;
    });
  }

  /* =========================================================
     ADMINISTRACIÓN
     ========================================================= */

  /* Buscador de jerséis (participante o nº) */
  const adminSearch = document.querySelector("[data-admin-search]");
  if (adminSearch) {
    adminSearch.addEventListener("input", () => {
      const q = adminSearch.value.trim().toLowerCase().replace(/^n[ºo°]\s*/, "");
      document.querySelectorAll("[data-row]").forEach((card) => {
        const hay = `${card.dataset.autor} ${card.dataset.id} ${card.textContent}`.toLowerCase();
        card.hidden = !!q && !hay.includes(q);
      });
    });
  }

  /* ---------- Hora de España (Europe/Madrid) para los campos datetime-local del admin ----------
     El backend trabaja en UTC; el admin escribe y lee la hora de España, sea cual sea la del ordenador. */
  // Minutos que Madrid va por delante de UTC en ese instante (60 en invierno, 120 en verano)
  const desfaseMadrid = (fecha) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Madrid", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
    }).formatToParts(fecha).map((x) => [x.type, x.value]));
    const comoUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    return Math.round((comoUtc - fecha.getTime()) / 60000);
  };
  // "2026-12-06T09:00:00Z" → "2026-12-06T10:00" (valor del input)
  const aHoraEspana = (iso) => {
    const f = new Date(iso);
    return new Date(f.getTime() + desfaseMadrid(f) * 60000).toISOString().slice(0, 16);
  };
  // "2026-12-06T10:00" (valor del input) → "2026-12-06T09:00:00.000Z". Se calcula dos veces
  // por si la fecha cae justo en un cambio de hora.
  const desdeHoraEspana = (valor) => {
    const comoUtc = new Date(valor.slice(0, 16) + ":00Z").getTime();
    let f = new Date(comoUtc - desfaseMadrid(new Date(comoUtc)) * 60000);
    f = new Date(comoUtc - desfaseMadrid(f) * 60000);
    return f.toISOString();
  };
  const fechaCorta = (iso) => new Date(iso).toLocaleString("es-ES", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid"
  });

  /* =========================================================
     PANEL ADMIN (admin.html). Todo con el token de un ADMIN:
       GET /api/admin/jerseys y GET /api/admin/votos → tarjetas, votos de cada jersey y contadores
       GET y PUT /api/admin/configuracion → fase actual y fechas del concurso
       POST /api/admin/jerseys/{id}/eliminar { motivo } → retirar un jersey (solo en SUBIDA y ESPERA)
     No tiene acceso propio: se entra con «Entrar» de la web (ver irAlPanelSiEsAdmin).
     Sin sesión, o si el token caduca (401), vuelve a la portada con la ventana de entrar abierta (?entrar).
     Con una sesión que no es de admin, a la portada sin más. Cerrar sesión: a la portada.
     ========================================================= */
  const panelAdmin = document.querySelector("[data-admin-panel]");
  const salirDelPanel = (query) => { borrarSesion(); location.replace("index.html" + (query || "")); };

  const iniciarPanelAdmin = () => {
    const token = leerToken();
    const okBox = document.querySelector("[data-admin-ok]");
    const errorBox = document.querySelector("[data-admin-error]");
    // desplazar = false: no mueve la página (p. ej. al marcar premios en las tarjetas, uno tras otro)
    const avisoAdmin = (caja, texto, desplazar = true) => {
      [okBox, errorBox].forEach((c) => { if (c) c.hidden = true; });
      if (!caja) return;
      caja.querySelector("span").textContent = texto;
      caja.hidden = false;
      if (desplazar) caja.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    };
    // llamarApi con el token del admin; si ya no vale, al acceso
    const api = async (ruta, opciones) => {
      const r = await llamarApi(ruta, Object.assign({ token }, opciones));
      if (r.status === 401) salirDelPanel("?entrar");
      return r;
    };

    document.querySelectorAll("form[data-admin-logout]").forEach((f) =>
      f.addEventListener("submit", (e) => { e.preventDefault(); salirDelPanel(); }));

    /* ---------- Fechas del concurso ---------- */
    const CAMPOS_FECHA = ["inicioSubida", "finSubida", "inicioVotacion", "finVotacion", "finJurado", "publicacionResultados"];
    const NOMBRE_FASE = {
      PREPARACION: "Preparación (aún no se puede subir)", SUBIDA: "Subida de jerséis", ESPERA: "Espera hasta la votación",
      VOTACION: "Votación popular", DECISION_JURADO: "Decisión del jurado",
      ESPERA_RESULTADOS: "Esperando a publicar los resultados", RESULTADOS: "Resultados publicados"
    };
    const fechasForm = document.querySelector("[data-fechas-form]");
    const faseActual = document.querySelector("[data-fase-actual]");
    let configAdmin = null;   // última respuesta de /api/admin/configuracion (fase y fechas)
    const pintarFechas = (d) => {
      configAdmin = d;
      if (faseActual) faseActual.textContent = NOMBRE_FASE[d.fase] || d.fase;
      if (fechasForm) CAMPOS_FECHA.forEach((k) => { if (d[k]) fechasForm.elements[k].value = aHoraEspana(d[k]); });
      pintarGanadores();   // los botones «Premiar como» dependen de la fase
      pintarVotos();       // y los de «Anular voto» también
    };
    api("/api/admin/configuracion").then(({ ok, datos }) => { if (ok) pintarFechas(datos); });
    if (fechasForm) {
      fechasForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cuerpo = {};
        CAMPOS_FECHA.forEach((k) => { cuerpo[k] = desdeHoraEspana(fechasForm.elements[k].value); });
        ocupado(fechasForm, true);
        const { ok, datos } = await api("/api/admin/configuracion", { metodo: "PUT", cuerpo });
        ocupado(fechasForm, false);
        if (ok) {
          pintarFechas(datos);
          avisoAdmin(okBox, `Fechas guardadas. Fase actual: ${NOMBRE_FASE[datos.fase] || datos.fase}.`);
        } else {
          avisoAdmin(errorBox, textoError(datos, "No se han podido guardar las fechas."));
        }
      });
    }

    /* ---------- Jerséis ---------- */
    const lista = document.querySelector("[data-ajerseys]");
    const vacio = document.querySelector("[data-ajerseys-vacio]");
    const plantilla = document.querySelector("[data-ajersey-tpl]");
    const statJerseys = document.querySelector("[data-stat-jerseys]");
    const statVotos = document.querySelector("[data-stat-votos]");
    let puntosPorJersey = new Map();

    const tarjeta = (j) => {
      const card = plantilla.content.firstElementChild.cloneNode(true);
      const autor = j.usuarioNombre || "(cuenta borrada)";
      const retirado = j.estado === "ELIMINADO";
      card.dataset.id = j.id;
      card.dataset.autor = autor;
      card.dataset.autorId = j.usuarioId;
      card.classList.toggle("is-retirado", retirado);

      const delante = card.querySelector("[data-front]");
      const detras = card.querySelector("[data-back]");
      if (j.imagenUrl) delante.src = urlImagen(j.imagenUrl);
      if (j.imagenTraseraUrl) detras.src = urlImagen(j.imagenTraseraUrl);
      delante.alt = j.imagenUrl ? `Jersey nº ${j.id} de ${autor} · delante` : "Sin foto";
      detras.alt = j.imagenTraseraUrl ? `Jersey nº ${j.id} de ${autor} · detrás` : "Sin foto de detrás";

      card.querySelector("[data-autor-nombre]").textContent = autor;
      card.querySelector("[data-num]").textContent = j.id;
      card.querySelector("[data-autor-email]").textContent = j.usuarioEmail || "";
      card.querySelector("[data-fecha-texto]").textContent = fechaCorta(j.fechaSubida);
      card.querySelector("[data-puntos]").textContent = puntosPorJersey.get(j.id) || 0;

      const aviso = card.querySelector("[data-retirado]");
      aviso.hidden = !retirado;
      if (retirado) {
        aviso.querySelector("[data-retirado-texto]").textContent =
          `el ${fechaCorta(j.fechaEliminacion)}. Motivo: ${j.motivoEliminacion || "—"}`;
      }
      const form = card.querySelector("form[data-confirm-delete]");
      if (retirado) form.remove();
      else Object.assign(form.dataset, { id: j.id, autor });
      return card;
    };

    const cargarJerseys = async () => {
      const [rj, rv] = await Promise.all([api("/api/admin/jerseys"), api("/api/admin/votos")]);
      if (rv.ok) {
        const validos = rv.datos.filter((v) => !v.anulado);
        puntosPorJersey = new Map();
        validos.forEach((v) => puntosPorJersey.set(v.jerseyId, (puntosPorJersey.get(v.jerseyId) || 0) + v.puntos));
        if (statVotos) statVotos.textContent = validos.length;
      }
      if (!rj.ok) {
        avisoAdmin(errorBox, textoError(rj.datos, "No se han podido cargar los jerséis."));
        return;
      }
      // Primero los activos y, dentro de cada grupo, los más nuevos
      const orden = [...rj.datos].sort((a, b) =>
        (a.estado === "ELIMINADO") - (b.estado === "ELIMINADO") || b.id - a.id);
      lista.replaceChildren(...orden.map(tarjeta));
      vacio.hidden = orden.length > 0;
      if (statJerseys) statJerseys.textContent = orden.filter((j) => j.estado === "APROBADO").length;
      if (adminSearch) adminSearch.dispatchEvent(new Event("input"));   // mantiene el filtro del buscador
      pintarPremiosEnTarjetas();
    };

    /* ---------- Ganadores: los decide el jurado en persona y el admin los marca ----------
       GET /api/admin/resultados (ganador de cada premio) + GET /api/ranking (quién va primero, empates).
       Marcar: PUT /api/jurado/ganadores/{categoria} { jerseyId }. Quitar: DELETE. Solo en DECISION_JURADO. */
    const PREMIOS = {
      NAVIDENO: { corto: "Navideño", nombre: "El más navideño", icono: "i-tree", clase: "navideno" },
      ORIGINAL: { corto: "Creativo", nombre: "El más creativo u original", icono: "i-bulb", clase: "creativo" },
      EXTRAVAGANTE: { corto: "Extravagante", nombre: "El más extravagante", icono: "i-burst", clase: "extravagante" },
      POPULAR: { corto: "Público", nombre: "El favorito del público", icono: "i-heart", clase: "publico" }
    };
    const ORDEN_FASES = ["PREPARACION", "SUBIDA", "ESPERA", "VOTACION", "DECISION_JURADO", "ESPERA_RESULTADOS", "RESULTADOS"];
    const infoPopular = document.querySelector("[data-popular-info] span");
    const avisoFaseGanadores = document.querySelector("[data-ganadores-fase]");
    let ganadores = {};    // categoria → { jerseyId, imagenUrl, autor } o null
    let enCabeza = [];     // posiciones del ranking con más votos (vacío si nadie tiene votos)

    const decidiendo = () => !!configAdmin && configAdmin.fase === "DECISION_JURADO";
    const votosTexto = (n) => `${n} ${n === 1 ? "voto" : "votos"}`;
    const enumerarNums = (ids) => (ids.length > 1
      ? `${ids.slice(0, -1).map((i) => "nº " + i).join(", ")} y nº ${ids[ids.length - 1]}` : `nº ${ids[0]}`);

    const icono = (id) => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "icon");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#" + id);
      svg.append(use);
      return svg;
    };

    // En cada tarjeta: la insignia del premio que tenga y, en la fase del jurado, los botones para premiar
    const pintarPremiosEnTarjetas = () => {
      const premioDe = new Map();
      Object.entries(ganadores).forEach(([cat, g]) => { if (g) premioDe.set(g.jerseyId, cat); });
      const empatados = enCabeza.length > 1 ? new Set(enCabeza.map((p) => p.jerseyId)) : new Set();
      document.querySelectorAll("[data-ajerseys] [data-row]").forEach((card) => {
        const id = Number(card.dataset.id);
        const suyo = premioDe.get(id);
        card.classList.toggle("is-winner", !!suyo);
        const insignias = card.querySelector("[data-badges]");
        if (insignias) {
          insignias.replaceChildren(...(suyo ? [Object.assign(document.createElement("span"), {
            className: "ajersey__badge ajersey__badge--" + PREMIOS[suyo].clase, textContent: PREMIOS[suyo].corto
          })] : []));
        }
        const premiar = card.querySelector("[data-premiar]");
        if (!premiar) return;
        premiar.querySelectorAll("button").forEach((b) => b.remove());
        // El ganador claro del voto popular no puede ganar otro premio: sin botones
        const ganadorClaro = suyo === "POPULAR" && !empatados.has(id);
        premiar.hidden = !decidiendo() || card.classList.contains("is-retirado") || ganadorClaro;
        if (premiar.hidden) return;
        const categorias = ["NAVIDENO", "ORIGINAL", "EXTRAVAGANTE"].concat(empatados.has(id) ? ["POPULAR"] : []);
        categorias.forEach((cat) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "award__opt award__opt--" + PREMIOS[cat].clase;
          b.title = PREMIOS[cat].nombre;
          b.dataset.premio = cat;
          b.setAttribute("aria-pressed", String(suyo === cat));
          b.append(icono(PREMIOS[cat].icono), Object.assign(document.createElement("span"), { textContent: PREMIOS[cat].corto }));
          premiar.append(b);
        });
      });
    };

    const pintarGanadores = () => {
      Object.keys(PREMIOS).forEach((cat) => {
        const slot = document.querySelector(`[data-slot="${cat}"]`);
        if (!slot) return;
        const g = ganadores[cat];
        slot.classList.toggle("is-set", !!g);
        slot.querySelector("[data-slot-name]").textContent = g ? `Jersey nº ${g.jerseyId}`
          : cat === "POPULAR" ? (enCabeza.length > 1 ? "Empate: lo decide el jurado" : "Sin votos todavía")
          : "Sin elegir";
        slot.querySelector("[data-slot-meta]").textContent = g ? g.autor : "";
        const img = slot.querySelector("[data-slot-img]");
        img.hidden = !g;
        if (g) { img.src = urlImagen(g.imagenUrl); img.alt = `Jersey nº ${g.jerseyId}`; }
      });

      if (infoPopular) {
        const ids = enCabeza.map((p) => p.jerseyId);
        infoPopular.textContent = !enCabeza.length ? "Voto popular: todavía no hay votos."
          : enCabeza.length === 1
            ? `Voto popular: va primero el nº ${ids[0]} de ${enCabeza[0].autor} (${votosTexto(enCabeza[0].puntos)}).`
            : ganadores.POPULAR
              ? `Empate a ${votosTexto(enCabeza[0].puntos)} entre ${enumerarNums(ids)}. El jurado eligió el nº ${ganadores.POPULAR.jerseyId}.`
              : `Empate a ${votosTexto(enCabeza[0].puntos)} entre ${enumerarNums(ids)}. Lo decide el jurado: marcad uno como «Público».`;
      }

      if (avisoFaseGanadores && configAdmin) {
        avisoFaseGanadores.hidden = decidiendo();
        const antes = ORDEN_FASES.indexOf(configAdmin.fase) < ORDEN_FASES.indexOf("DECISION_JURADO");
        avisoFaseGanadores.querySelector("p").textContent = antes
          ? `Los ganadores se marcan durante la decisión del jurado: del ${fechaCorta(configAdmin.finVotacion)} ` +
            `al ${fechaCorta(configAdmin.finJurado)}. Hasta entonces no se pueden marcar.`
          : "La decisión del jurado ya ha terminado: los ganadores ya no se pueden cambiar.";
      }
      pintarPremiosEnTarjetas();
    };

    const cargarGanadores = async () => {
      const [rr, rk] = await Promise.all([api("/api/admin/resultados"), api("/api/ranking")]);
      if (rr.ok) ganadores = Object.fromEntries(rr.datos.premios.map((p) => [p.categoria, p.ganador]));
      if (rk.ok) {
        const maximo = rk.datos.length ? rk.datos[0].puntos : 0;
        enCabeza = maximo > 0 ? rk.datos.filter((p) => p.puntos === maximo) : [];
      }
      pintarGanadores();
    };

    // Pulsar un premio lo da a ese jersey; volver a pulsarlo lo quita. El backend comprueba las reglas.
    if (lista) {
      lista.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-premio]");
        if (!b) return;
        const cat = b.dataset.premio;
        const id = Number(b.closest("[data-row]").dataset.id);
        const quitar = b.getAttribute("aria-pressed") === "true";
        b.disabled = true;
        const { ok, datos } = await api(`/api/jurado/ganadores/${cat}`,
          quitar ? { metodo: "DELETE" } : { metodo: "PUT", cuerpo: { jerseyId: id } });
        if (ok) {
          avisoAdmin(okBox, quitar ? `«${PREMIOS[cat].nombre}» se queda sin ganador.`
            : `Jersey nº ${id}: «${PREMIOS[cat].nombre}».`, false);
        } else {
          avisoAdmin(errorBox, textoError(datos, "No se ha podido guardar el premio."), false);
        }
        await cargarGanadores();
      });
    }

    /* ---------- Votos y sospechosos ----------
       GET /api/admin/votos + GET /api/admin/sospechosos. Anular: PATCH /api/admin/votos/{id}/anular (solo en VOTACION;
       al votante le llega un correo y puede votar a otro jersey). */
    const seccionVotos = document.getElementById("votos");
    const filasVotos = document.querySelector("[data-votos-filas]");
    const tablaVotos = document.querySelector("[data-votos-tabla]");
    const vacioVotos = document.querySelector("[data-votos-vacio]");
    const totalVotos = document.querySelector("[data-votos-total]");
    const cajaSospechosos = document.querySelector("[data-sospechosos]");
    const vacioSospechosos = document.querySelector("[data-sospechosos-vacio]");
    const avisoFaseVotos = document.querySelector("[data-votos-fase]");
    const buscarVotos = document.querySelector("[data-votos-buscar]");
    const SENALES = { RAFAGA_REGISTROS: "Ráfaga de registros", RAFAGA_VOTOS: "Ráfaga de votos", MISMO_FAVORITO: "Mismo favorito" };
    let todosLosVotos = [];            // los más recientes primero
    let sospechosos = { grupos: [] };

    const votando = () => !!configAdmin && configAdmin.fase === "VOTACION";
    const elemento = (etiqueta, texto, clase) => {
      const el = document.createElement(etiqueta);
      if (texto !== undefined) el.textContent = texto;
      if (clase) el.className = clase;
      return el;
    };
    const botonAnular = (voto) => {
      const b = elemento("button", "Anular voto", "btn btn--danger btn--sm");
      b.type = "button";
      b.dataset.anularVoto = voto.id;
      return b;
    };
    const filtroVotos = () => (buscarVotos ? buscarVotos.value.trim().toLowerCase().replace(/^n[ºo°]\s*/, "") : "");

    // Una IP con señales: las señales, la explicación y sus cuentas (con su voto y el botón para anularlo)
    const tarjetaSospechoso = (g, votoDe, q) => {
      const art = elemento("article", undefined, "sospechoso");
      const cabecera = elemento("header", undefined, "sospechoso__head");
      cabecera.append(elemento("strong", `IP ${(g.ipHash || "").slice(0, 8)}… · ${g.numCuentas} cuentas`));
      g.senales.forEach((s) => cabecera.append(elemento("span", SENALES[s] || s, "tag tag--red")));
      const explicaciones = elemento("ul", undefined, "sospechoso__senales");
      g.explicaciones.forEach((t) => explicaciones.append(elemento("li", t)));

      const filas = g.cuentas
        .filter((c) => {
          const v = votoDe.get(c.id);
          return !q || `${c.email || ""} ${c.nombre || ""} ${v ? v.jerseyId : ""}`.toLowerCase().includes(q);
        })
        .map((c) => {
          const v = votoDe.get(c.id);
          const estado = [!c.verificado && "sin verificar", !c.activo && "bloqueada"].filter(Boolean).join(", ");
          const tr = document.createElement("tr");
          const accion = elemento("td");
          if (v && votando()) accion.append(botonAnular(v));
          tr.append(
            elemento("td", `${c.nombre || "(cuenta borrada)"} · ${c.email || "—"}${estado ? " (" + estado + ")" : ""}`),
            elemento("td", c.fechaRegistro ? fechaCorta(c.fechaRegistro) : "—"),
            elemento("td", v ? `nº ${v.jerseyId} · ${fechaCorta(v.fecha)}` : c.fechaVoto ? "Voto anulado" : "No ha votado"),
            accion);
          return tr;
        });
      const tabla = elemento("table", undefined, "table admin-table");
      const cab = elemento("thead");
      cab.innerHTML = "<tr><th>Cuenta</th><th>Registro</th><th>Voto</th><th><span class=\"visually-hidden\">Acción</span></th></tr>";
      const cuerpo = elemento("tbody");
      cuerpo.append(...filas);
      tabla.append(cab, cuerpo);
      const envoltorio = elemento("div", undefined, "table-wrap");
      envoltorio.append(tabla);
      art.append(cabecera, explicaciones, envoltorio);
      return art;
    };

    const pintarVotos = () => {
      if (!filasVotos) return;
      const q = filtroVotos();

      if (avisoFaseVotos && configAdmin) {
        avisoFaseVotos.hidden = votando();
        const antes = ORDEN_FASES.indexOf(configAdmin.fase) < ORDEN_FASES.indexOf("VOTACION");
        avisoFaseVotos.querySelector("p").textContent = antes
          ? `Los votos se pueden anular durante la votación: del ${fechaCorta(configAdmin.inicioVotacion)} ` +
            `al ${fechaCorta(configAdmin.finVotacion)}.`
          : "La votación ha terminado: los votos ya no se pueden anular.";
      }

      const visibles = todosLosVotos.filter((v) => !q || `${v.votanteEmail || ""} ${v.jerseyId}`.toLowerCase().includes(q));
      filasVotos.replaceChildren(...visibles.map((v) => {
        const tr = document.createElement("tr");
        tr.classList.toggle("is-anulado", v.anulado);
        const accion = elemento("td");
        if (!v.anulado && votando()) accion.append(botonAnular(v));
        tr.append(elemento("td", fechaCorta(v.fecha)), elemento("td", v.votanteEmail || "(cuenta borrada)"),
          elemento("td", `nº ${v.jerseyId}`), elemento("td", (v.ipHash || "").slice(0, 8), "mono"),
          elemento("td", v.anulado ? "Anulado" : "Válido"), accion);
        return tr;
      }));
      const validos = todosLosVotos.filter((v) => !v.anulado).length;
      totalVotos.textContent = todosLosVotos.length ? `(${validos} válidos de ${todosLosVotos.length})` : "";
      tablaVotos.hidden = visibles.length === 0;
      vacioVotos.hidden = visibles.length > 0;
      vacioVotos.textContent = todosLosVotos.length ? "Ningún voto coincide con la búsqueda." : "Todavía no hay votos.";

      const votoDe = new Map(todosLosVotos.filter((v) => !v.anulado).map((v) => [v.votanteId, v]));
      const grupos = sospechosos.grupos || [];
      vacioSospechosos.hidden = grupos.length > 0;
      cajaSospechosos.replaceChildren(...grupos.map((g) => tarjetaSospechoso(g, votoDe, q)));
    };

    const cargarVotos = async () => {
      const [rv, rs] = await Promise.all([api("/api/admin/votos"), api("/api/admin/sospechosos")]);
      if (rv.ok) todosLosVotos = [...rv.datos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
      if (rs.ok) sospechosos = rs.datos;
      pintarVotos();
    };

    if (seccionVotos) {
      seccionVotos.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-anular-voto]");
        if (!b) return;
        const voto = todosLosVotos.find((v) => v.id === Number(b.dataset.anularVoto));
        if (!voto) return;
        if (!confirm(`¿Anular el voto de ${voto.votanteEmail} al jersey nº ${voto.jerseyId}?\n` +
          "Le llegará un correo y podrá votar a otro jersey.")) return;
        b.disabled = true;
        const { ok, datos } = await api(`/api/admin/votos/${voto.id}/anular`, { metodo: "PATCH" });
        if (ok) avisoAdmin(okBox, `Voto anulado. Hemos avisado a ${voto.votanteEmail} por correo.`, false);
        else avisoAdmin(errorBox, textoError(datos, "No se ha podido anular el voto."));
        // Cambian los votos de las tarjetas, el contador y quizá quién va primero
        await Promise.all([cargarVotos(), lista && plantilla ? cargarJerseys() : null, cargarGanadores()]);
      });
      if (buscarVotos) buscarVotos.addEventListener("input", pintarVotos);
    }

    /* ---------- Cuentas: bloquear / desbloquear ----------
       GET /api/admin/usuarios · PATCH /api/admin/usuarios/{id}/activo { activo }. No se puede con la cuenta de
       administración ni con una cuenta borrada (el back responde NO_PUEDES_BLOQUEARTE / CUENTA_BORRADA). */
    const seccionCuentas = document.getElementById("cuentas");
    const filasCuentas = document.querySelector("[data-cuentas-filas]");
    const tablaCuentas = document.querySelector("[data-cuentas-tabla]");
    const vacioCuentas = document.querySelector("[data-cuentas-vacio]");
    const buscarCuentas = document.querySelector("[data-cuentas-buscar]");
    let cuentas = [];

    const pintarCuentas = () => {
      if (!filasCuentas) return;
      const q = buscarCuentas ? buscarCuentas.value.trim().toLowerCase() : "";
      const visibles = cuentas.filter((c) => !q || `${c.nombre || ""} ${c.email || ""}`.toLowerCase().includes(q));
      filasCuentas.replaceChildren(...visibles.map((c) => {
        const borrada = !!c.borradaEn;
        const tr = document.createElement("tr");
        tr.classList.toggle("is-anulado", borrada || !c.activo);
        const estado = borrada ? "Cuenta borrada" : [
          c.rol === "ADMIN" ? "Administración" : null,
          c.verificado ? null : "Sin verificar",
          c.activo ? "Activa" : "Bloqueada"
        ].filter(Boolean).join(" · ");
        const accion = elemento("td");
        if (!borrada && c.rol !== "ADMIN") {
          const b = elemento("button", c.activo ? "Bloquear" : "Desbloquear",
            c.activo ? "btn btn--danger btn--sm" : "btn btn--outline btn--sm");
          b.type = "button";
          b.dataset.bloquear = c.id;
          accion.append(b);
        }
        tr.append(elemento("td", borrada ? "(cuenta borrada)" : `${c.nombre} · ${c.email}`),
          elemento("td", c.fechaRegistro ? fechaCorta(c.fechaRegistro) : "—"), elemento("td", estado), accion);
        return tr;
      }));
      tablaCuentas.hidden = visibles.length === 0;
      vacioCuentas.hidden = visibles.length > 0;
      vacioCuentas.textContent = cuentas.length ? "Ninguna cuenta coincide con la búsqueda." : "Todavía no hay cuentas.";
    };

    const cargarCuentas = async () => {
      const r = await api("/api/admin/usuarios");
      if (r.ok) cuentas = r.datos;
      pintarCuentas();
    };

    if (seccionCuentas) {
      seccionCuentas.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-bloquear]");
        if (!b) return;
        const c = cuentas.find((x) => x.id === Number(b.dataset.bloquear));
        if (!c) return;
        const activar = !c.activo;
        if (!activar && !confirm(`¿Bloquear la cuenta de ${c.nombre} (${c.email})?\n` +
          "No podrá entrar y su sesión se cerrará al momento. Su jersey y su voto no se tocan.")) return;
        b.disabled = true;
        const { ok, datos } = await api(`/api/admin/usuarios/${c.id}/activo`, { metodo: "PATCH", cuerpo: { activo: activar } });
        if (ok) {
          Object.assign(c, datos);
          avisoAdmin(okBox, `Cuenta de ${c.email} ${activar ? "desbloqueada" : "bloqueada"}.`, false);
        } else {
          avisoAdmin(errorBox, textoError(datos, "No se ha podido cambiar la cuenta."));
        }
        pintarCuentas();
        cargarVotos();   // los sospechosos enseñan si cada cuenta está bloqueada
      });
      if (buscarCuentas) buscarCuentas.addEventListener("input", pintarCuentas);
    }

    if (lista && plantilla) cargarJerseys();
    cargarGanadores();
    cargarVotos();
    cargarCuentas();

    /* Retirar jersey: pide confirmación y el motivo (le llega al autor por correo) */
    const confirmDlg = document.getElementById("confirm-delete");
    if (confirmDlg) {
      const motivo = confirmDlg.querySelector('[name="motivo"]');
      let pendiente = null;
      document.addEventListener("submit", (e) => {
        const f = e.target.closest && e.target.closest("form[data-confirm-delete]");
        if (!f) return;
        e.preventDefault();
        pendiente = f.dataset.id;
        confirmDlg.querySelector("[data-confirm-name]").textContent = `nº ${f.dataset.id} de ${f.dataset.autor}`;
        motivo.value = "";
        confirmDlg.returnValue = "";
        confirmDlg.showModal();
      });
      confirmDlg.addEventListener("click", (e) => { if (e.target === confirmDlg) confirmDlg.close("cancel"); });
      confirmDlg.addEventListener("close", async () => {
        const id = pendiente;
        pendiente = null;
        if (confirmDlg.returnValue !== "ok" || !id) return;
        const { ok, datos } = await api(`/api/admin/jerseys/${id}/eliminar`, {
          metodo: "POST", cuerpo: { motivo: motivo.value.trim() }
        });
        if (ok) {
          avisoAdmin(okBox, `Jersey nº ${id} retirado. Hemos avisado a su autor por correo.`);
          cargarJerseys();
        } else {
          avisoAdmin(errorBox, textoError(datos, "No se ha podido retirar el jersey."));
        }
      });
    }
  };

  if (panelAdmin) {
    if (leerToken() && leerSesion()?.rol === "ADMIN") iniciarPanelAdmin();
    else if (leerToken()) location.replace("index.html");   // sesión de un usuario normal: no es su sitio
    else salirDelPanel("?entrar");
  }

  /* ---------- Bases: resalta el apartado visible en el índice ---------- */
  const tocLinks = document.querySelectorAll(".toc a[href^='#']");
  if (tocLinks.length && "IntersectionObserver" in window) {
    const map = new Map();
    tocLinks.forEach((a) => {
      const sec = document.querySelector(a.getAttribute("href"));
      if (sec) map.set(sec, a);
    });
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        tocLinks.forEach((a) => a.classList.remove("is-active"));
        map.get(e.target)?.classList.add("is-active");
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    map.forEach((_, sec) => spy.observe(sec));
  }
})();
