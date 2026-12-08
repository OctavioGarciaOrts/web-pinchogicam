// Pincho Gicam — las pantallas de los programas como escenas de vídeo (no hace falta tocar nada aquí)
// Las escenas pasan rápido, con la cámara siempre en movimiento y una transición distinta cada vez,
// para que se vea el aspecto del programa sin poder pararse en los detalles.
// Las imágenes son pequeñas a propósito y se dibujan en un lienzo, no como fotos sueltas de la página.
// Cada vídeo de la página es un <figure data-escenas> con su guion dentro, en un
// <script type="application/json" class="cine-guion">: fotos, títulos, tomas y transiciones.
(function () {
  'use strict';
  // Colores de esta web: fondo mientras carga una foto, destello del barrido y aro del iris
  var TEMA = { fondo: '#2c0f0f', destello: '248,196,199', aro: '242,159,46' };
  var quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function suave(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function montar(cine) {
    var lienzo = cine.querySelector('.cine-lienzo');
    var ctx = lienzo && lienzo.getContext && lienzo.getContext('2d');
    var guion = cine.querySelector('.cine-guion');
    if (!ctx || !guion) return;
    var G;
    try { G = JSON.parse(guion.textContent); } catch (e) { return; }
    var FOTOS = G.fotos, GRUPOS = G.grupos, TOMAS = G.tomas, EFECTOS = G.efectos || ['barrido', 'persiana', 'mosaico', 'iris'];
    var PIES = G.pies || [];
    var destello = cine.getAttribute('data-destello') || TEMA.destello, aro = cine.getAttribute('data-aro') || TEMA.aro;
    var titulo = cine.querySelector('.cine-titulo'), num = cine.querySelector('.cine-num'), texto = cine.querySelector('.cine-texto');
    var barra = cine.querySelector('.cine-progreso'), boton = cine.querySelector('.cine-pausa');
    var pies = Array.prototype.slice.call(cine.querySelectorAll('.cine-pie > div'));
    var DUR = quieto ? 4500 : (G.duracion || 2000), TRANS = quieto ? 700 : 620;
    var TOTAL = TOMAS.length * DUR;

    var fotos = {}, W = 1, H = 1, dpr = 1, t = 0, ultimo = 0, pedido = 0, visible = false, enPausa = false, grupo = -1;
    var aux = document.createElement('canvas'), actx = aux.getContext('2d');

    // Barra de progreso: un trocito por toma
    barra.innerHTML = TOMAS.map(function () { return '<i></i>'; }).join('');
    var trozos = Array.prototype.slice.call(barra.children);

    // Las fotos se piden cuando el vídeo está a punto de verse
    var pedidas = false;
    function pedirFotos() {
      if (pedidas) return;
      pedidas = true;
      Object.keys(FOTOS).forEach(function (k) {
        var im = new Image();
        im.decoding = 'async';
        im.onload = function () { fotos[k] = im; if (!pedido) pintar(); };
        im.src = FOTOS[k];
      });
    }

    // Dibuja una toma en el punto p (0 a 1) de su movimiento de cámara.
    // Las capturas de móvil (más altas que anchas) se ven enteras, con su foto desenfocada detrás.
    function dibujar(c, toma, p) {
      var im = fotos[toma.foto];
      if (!im) { c.fillStyle = TEMA.fondo; c.fillRect(0, 0, W, H); return; }
      var e = quieto ? 0.5 : suave(lim(p, 0, 1));
      var z = quieto ? 1 : toma.z[0] + (toma.z[1] - toma.z[0]) * e;
      var cx = quieto ? 0.5 : toma.c[0][0] + (toma.c[1][0] - toma.c[0][0]) * e;
      var cy = quieto ? 0.5 : toma.c[0][1] + (toma.c[1][1] - toma.c[0][1]) * e;
      if (toma.movil) {
        var sf = Math.max(W / im.width, H / im.height) * 1.15;
        c.save(); c.globalAlpha *= 0.35;
        c.drawImage(im, (W - im.width * sf) / 2, (H - im.height * sf) / 2, im.width * sf, im.height * sf);
        c.restore();
        c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H);
        var sm = (H * 0.92 / im.height) * (0.92 + (z - 1) * 0.35), mw = im.width * sm, mh = im.height * sm;
        var mx = W * (0.5 + (cx - 0.5) * 0.25) - mw / 2, my = (H - mh) / 2 + (cy - 0.5) * H * 0.08;
        c.save();
        c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 24;
        c.drawImage(im, mx, my, mw, mh);
        c.restore();
        return;
      }
      var s = Math.max(W / im.width, H / im.height) * z, dw = im.width * s, dh = im.height * s;
      var x = lim(W / 2 - cx * dw, W - dw, 0), y = lim(H / 2 - cy * dh, H - dh, 0);
      c.drawImage(im, x, y, dw, dh);
    }

    function transicion(tipo, A, pA, B, pB, k) {
      var e = suave(k), i;
      if (quieto) tipo = 'fundido';
      if (tipo === 'fundido') {
        dibujar(ctx, A, pA);
        ctx.globalAlpha = e; dibujar(ctx, B, pB); ctx.globalAlpha = 1;
      } else if (tipo === 'persiana') {
        // Lamas verticales que giran una tras otra
        dibujar(ctx, A, pA);
        var n = W < 600 ? 6 : 9, ancho = W / n;
        for (i = 0; i < n; i++) {
          var es = suave(lim(k * 1.7 - (i / n) * 0.7, 0, 1));
          if (es <= 0) continue;
          var wl = ancho * es, xl = i * ancho + (ancho - wl) / 2;
          ctx.save(); ctx.beginPath(); ctx.rect(xl, 0, wl + 0.6, H); ctx.clip();
          dibujar(ctx, B, pB);
          ctx.restore();
          if (es < 1) {
            ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * (1 - es)).toFixed(3) + ')';
            ctx.fillRect(xl, 0, 2, H); ctx.fillRect(xl + wl - 2, 0, 2, H);
          }
        }
      } else if (tipo === 'mosaico') {
        // La imagen se deshace en cuadros y la siguiente sale de ellos
        var ida = k < 0.5, fuerza = suave(ida ? k * 2 : (1 - k) * 2);
        var bloque = 1 + Math.round(fuerza * (W < 600 ? 22 : 34));
        var toma = ida ? A : B, p = ida ? pA : pB;
        if (bloque <= 1) { dibujar(ctx, toma, p); return; }
        var sw = Math.max(1, Math.ceil(W / bloque)), sh = Math.max(1, Math.ceil(H / bloque));
        aux.width = sw; aux.height = sh;
        actx.setTransform(sw / W, 0, 0, sh / H, 0, 0);
        dibujar(actx, toma, p);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(aux, 0, 0, sw, sh, 0, 0, sw * bloque, sh * bloque);
        ctx.imageSmoothingEnabled = true;
      } else if (tipo === 'barrido') {
        // La cámara da un latigazo de lado, con estela y un destello
        var d = e * W, estela = Math.sin(k * Math.PI);
        ctx.save(); ctx.translate(-d, 0); dibujar(ctx, A, pA); ctx.restore();
        ctx.save(); ctx.translate(W - d, 0); dibujar(ctx, B, pB); ctx.restore();
        ctx.globalAlpha = 0.22 * estela;
        for (i = 1; i <= 3; i++) {
          var o = i * 26 * estela;
          ctx.save(); ctx.translate(-d + o, 0); dibujar(ctx, A, pA); ctx.restore();
          ctx.save(); ctx.translate(W - d + o, 0); dibujar(ctx, B, pB); ctx.restore();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(' + destello + ',' + (0.28 * estela).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      } else {
        // Iris: la siguiente se abre en un círculo con un aro de color
        dibujar(ctx, A, pA);
        var r = e * Math.hypot(W, H) * 0.62, cx = W * 0.5, cy = H * 0.52;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, r), 0, 6.2832); ctx.clip();
        dibujar(ctx, B, pB);
        ctx.restore();
        ctx.strokeStyle = 'rgba(' + aro + ',' + (1 - k).toFixed(3) + ')';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, r), 0, 6.2832); ctx.stroke();
      }
    }

    function ponerGrupo(g) {
      if (g === grupo) return;
      grupo = g;
      num.textContent = (g + 1 < 10 ? '0' : '') + (g + 1);
      texto.textContent = GRUPOS[g];
      titulo.classList.remove('cambia'); void titulo.offsetWidth; titulo.classList.add('cambia');
      var activo = PIES.length ? PIES[g] : g;
      pies.forEach(function (d, i) { d.classList.toggle('activo', i === activo); });
    }

    function pintar() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var tt = t % TOTAL, i = Math.floor(tt / DUR), dentro = tt - i * DUR, A = TOMAS[i];
      var pA = (dentro + TRANS) / (DUR + TRANS);
      if (dentro < DUR - TRANS) {
        dibujar(ctx, A, pA);
        ponerGrupo(A.grupo);
      } else {
        var j = (i + 1) % TOMAS.length, B = TOMAS[j], k = (dentro - (DUR - TRANS)) / TRANS;
        transicion(EFECTOS[i % EFECTOS.length], A, pA, B, (dentro - (DUR - TRANS)) / (DUR + TRANS), k);
        ponerGrupo(k < 0.5 ? A.grupo : B.grupo);
      }
      trozos.forEach(function (tr, n) { tr.style.setProperty('--p', n < i ? 1 : n > i ? 0 : (dentro / DUR).toFixed(3)); });
    }

    function cuadro(ahora) {
      pedido = 0;
      if (!visible || enPausa || document.hidden) return;
      if (ultimo) t += Math.min(ahora - ultimo, 100);
      ultimo = ahora;
      pintar();
      pedido = requestAnimationFrame(cuadro);
    }
    function arrancar() {
      if (pedido || enPausa || !visible) return;
      ultimo = 0;
      pedido = requestAnimationFrame(cuadro);
    }

    function medir() {
      var r = lienzo.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      // Poca resolución a propósito: se ve el aspecto, no la letra pequeña
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
      pintar();
    }

    boton.addEventListener('click', function () {
      enPausa = !enPausa;
      boton.setAttribute('aria-pressed', enPausa ? 'true' : 'false');
      boton.setAttribute('aria-label', enPausa ? 'Seguir con las escenas' : 'Pausar las escenas');
      if (!enPausa) arrancar();
    });
    // Sin menú de «guardar imagen» sobre el vídeo
    lienzo.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) pedirFotos();
      }, { rootMargin: '600px 0px' }).observe(lienzo);
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) arrancar();
      }, { threshold: 0.15 }).observe(lienzo);
    } else { visible = true; pedirFotos(); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) arrancar(); });
    if ('ResizeObserver' in window) new ResizeObserver(medir).observe(lienzo);
    else window.addEventListener('resize', medir);
    medir();
    arrancar();
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-escenas]'), montar);
})();
