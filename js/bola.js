// El logotipo grande de la portada: cada vez que se pulsa hace un efecto distinto, elegido al azar
// y sin repetir el anterior. Al acabar vuelve siempre a su sitio y sigue latiendo y flotando.
// En la web de la casa, algunos efectos mueven también los programas que giran a su alrededor.
// Quien tenga pedido «reducir movimiento» no ve ninguno.
// Si la página tiene js/sonido.js, cada efecto suena a su manera (en las webs de programas no hay sonido).
(function () {
  'use strict';
  var logo = document.querySelector('[data-logo]');
  if (!logo || !logo.animate) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var img = logo.querySelector('img'), halo = logo.querySelector('.halo'), brillo = logo.querySelector('.brillo');
  var orbita = logo.closest ? logo.closest('[data-orbita]') : null;
  var planetas = orbita ? Array.prototype.slice.call(orbita.querySelectorAll('.planeta')) : [];
  var SOMBRA = 'drop-shadow(0 24px 40px rgba(0, 0, 0, .55))';
  var ocupado = false, ultimo = '';

  function azar(a, b) { return a + Math.random() * (b - a); }
  function esperar(anims) {
    return Promise.all(anims.filter(Boolean).map(function (a) { return a.finished; }))['catch'](function () {});
  }
  function centro(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }

  // Un fogonazo del halo de detrás
  function destello(fuerza, dur, retraso) {
    if (!halo) return null;
    return halo.animate([
      { opacity: .6, transform: 'scale(1)' },
      { opacity: 1, transform: 'scale(' + fuerza + ')', offset: .3 },
      { opacity: .6, transform: 'scale(1)' }
    ], { duration: dur, delay: retraso || 0, easing: 'ease-out' });
  }

  // Aros que salen de la bola
  function ondas(n, color, retraso) {
    var anims = [];
    for (var i = 0; i < n; i++) {
      var o = document.createElement('span');
      o.setAttribute('aria-hidden', 'true');
      o.style.cssText = 'position:absolute;inset:8%;border-radius:50%;pointer-events:none;z-index:2;opacity:0;border:3px solid ' + (i % 2 ? 'rgba(135,132,243,.85)' : color);
      logo.appendChild(o);
      var a = o.animate([{ transform: 'scale(.8)', opacity: 1 }, { transform: 'scale(2.7)', opacity: 0 }],
        { duration: 950, delay: (retraso || 0) + i * 160, easing: 'cubic-bezier(.2,.7,.3,1)' });
      a.finished.then(o.remove.bind(o), o.remove.bind(o));
      anims.push(a);
    }
    return anims;
  }

  // Los programas de alrededor se apartan hacia fuera (fuerza > 0) o caen hacia la bola (fuerza < 0)
  function moverPlanetas(fuerza, dur, retraso) {
    if (!planetas.length) return [];
    var c = centro(logo);
    return planetas.map(function (p, i) {
      var q = centro(p), dx = (q.x - c.x) * fuerza, dy = (q.y - c.y) * fuerza;
      return p.animate([
        { translate: '0 0', easing: 'cubic-bezier(.15,.85,.3,1)' },
        { translate: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px', offset: .28, easing: 'cubic-bezier(.3,1.7,.5,1)' },
        { translate: '0 0' }
      ], { duration: dur, delay: (retraso || 0) + i * 25 });
    });
  }

  var EFECTOS = {
    // Varias vueltas muy rápidas, como una centrifugadora; los programas giran con ella
    centrifugado: function () {
      var anims = [img.animate([
        { transform: 'rotate(0deg)', filter: SOMBRA + ' blur(0px) brightness(1)' },
        { transform: 'rotate(900deg) scale(.9)', filter: SOMBRA + ' blur(1.6px) brightness(1.18)', offset: .5 },
        { transform: 'rotate(1800deg)', filter: SOMBRA + ' blur(0px) brightness(1)' }
      ], { duration: 1500, easing: 'cubic-bezier(.55,0,.25,1)' }), destello(1.18, 1500)];
      if (orbita) {
        var g = parseFloat(getComputedStyle(orbita).getPropertyValue('--giro')) || 0;
        anims.push(orbita.animate([{ '--giro': g + 'deg' }, { '--giro': (g + 720) + 'deg' }],
          { duration: 1500, easing: 'cubic-bezier(.55,0,.25,1)' }));
      }
      return anims;
    },

    // La bola salta en pedazos (sus teclas) y se vuelve a montar
    explosion: function () {
      var n = 6, tam = logo.offsetWidth, lado = tam / n, src = img.currentSrc || img.src;
      var capa = document.createElement('div');
      capa.setAttribute('aria-hidden', 'true');
      capa.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:3;';
      var anims = [];
      for (var f = 0; f < n; f++) {
        for (var k = 0; k < n; k++) {
          var t = document.createElement('i');
          // Cada trozo enseña su parte de la imagen; un píxel de más para que no se vean las juntas
          t.style.cssText = 'position:absolute;display:block;left:' + (k * lado).toFixed(2) + 'px;top:' + (f * lado).toFixed(2) + 'px;width:' + (lado + 1).toFixed(2) + 'px;height:' + (lado + 1).toFixed(2) + 'px;' +
            'background:url("' + src + '") -' + (k * lado).toFixed(2) + 'px -' + (f * lado).toFixed(2) + 'px / ' + tam + 'px ' + tam + 'px no-repeat;' +
            'filter:drop-shadow(0 6px 8px rgba(0,0,0,.45));';
          capa.appendChild(t);
          var vx = (k + .5) / n - .5, vy = (f + .5) / n - .5, l = Math.sqrt(vx * vx + vy * vy) || 1;
          var d = tam * azar(.55, 1.15), dx = vx / l * d + azar(-20, 20), dy = vy / l * d + azar(-20, 20);
          var fuera = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) rotate(' + azar(-280, 280).toFixed(0) + 'deg) scale(' + azar(.5, 1).toFixed(2) + ')';
          anims.push(t.animate([
            { transform: 'none', easing: 'cubic-bezier(.1,.85,.3,1)' },
            { transform: fuera, offset: .4 },
            { transform: fuera, offset: .52, easing: 'cubic-bezier(.65,0,.25,1.12)' },
            { transform: 'none' }
          ], { duration: 1700 }));
        }
      }
      logo.appendChild(capa);
      anims.push(img.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1700 }));
      anims.push(destello(1.6, 900));
      anims = anims.concat(ondas(1, 'rgba(242,170,80,.9)'), moverPlanetas(.22, 1300, 60));
      esperar(anims).then(function () { capa.remove(); });
      return anims;
    },

    // Se estira y se encoge como una gelatina
    gelatina: function () {
      return [img.animate([
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.28, .74)', offset: .14 },
        { transform: 'scale(.78, 1.22)', offset: .3 },
        { transform: 'scale(1.14, .88)', offset: .46 },
        { transform: 'scale(.94, 1.06)', offset: .62 },
        { transform: 'scale(1.03, .97)', offset: .78 },
        { transform: 'scale(1, 1)' }
      ], { duration: 1050, easing: 'ease-in-out' }), destello(1.1, 1050)];
    },

    // Coge impulso, salta dando una voltereta y cae aplastándose un poco
    salto: function () {
      return [img.animate([
        { transform: 'translateY(0) rotate(0deg) scale(1, 1)', easing: 'ease-out' },
        { transform: 'translateY(5%) rotate(0deg) scale(1.12, .86)', offset: .14, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { transform: 'translateY(-48%) rotate(180deg) scale(.95, 1.05)', offset: .48, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { transform: 'translateY(0) rotate(360deg) scale(1.14, .84)', offset: .78, easing: 'ease-out' },
        { transform: 'translateY(-3%) rotate(360deg) scale(.97, 1.03)', offset: .9 },
        { transform: 'translateY(0) rotate(360deg) scale(1, 1)' }
      ], { duration: 1350 }), destello(1.15, 500, 1000)];
    },

    // Sale despedida hacia arriba girando como una moneda lanzada al aire
    moneda: function () {
      return [img.animate([
        { transform: 'perspective(700px) translateY(0) rotateY(0deg) scale(1)', easing: 'cubic-bezier(.2,.65,.4,1)' },
        { transform: 'perspective(700px) translateY(-34%) rotateY(540deg) scale(.9)', offset: .48, easing: 'cubic-bezier(.6,0,.85,.45)' },
        { transform: 'perspective(700px) translateY(0) rotateY(1080deg) scale(1)', offset: .84, easing: 'ease-out' },
        { transform: 'perspective(700px) translateY(-4%) rotateY(1080deg) scale(1)', offset: .92, easing: 'ease-in' },
        { transform: 'perspective(700px) translateY(0) rotateY(1080deg) scale(1)' }
      ], { duration: 1500 }), destello(1.15, 600, 1150)];
    },

    // Un golpe seco: aros de luz y los programas salen despedidos y vuelven
    onda: function () {
      var anims = [img.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(.82)', offset: .16 },
        { transform: 'scale(1.16)', offset: .32 },
        { transform: 'scale(.97)', offset: .55 },
        { transform: 'scale(1)' }
      ], { duration: 1000, easing: 'ease-out' }), destello(1.5, 900, 150)];
      return anims.concat(ondas(3, 'rgba(217,180,108,.9)'), moverPlanetas(.38, 1300, 160));
    },

    // Se traga los programas como un agujero negro y luego los devuelve a su sitio
    agujero: function () {
      var c = centro(logo);
      var anims = [img.animate([
        { transform: 'rotate(0deg) scale(1)', filter: SOMBRA + ' brightness(1)' },
        { transform: 'rotate(-200deg) scale(1.08)', filter: SOMBRA + ' brightness(.75)', offset: .42 },
        { transform: 'rotate(-260deg) scale(1.2)', filter: SOMBRA + ' brightness(1.25)', offset: .52 },
        { transform: 'rotate(-360deg) scale(1)', filter: SOMBRA + ' brightness(1)' }
      ], { duration: 1900, easing: 'ease-in-out' }), destello(1.45, 800, 850)];
      planetas.forEach(function (p, i) {
        var q = centro(p), dx = (c.x - q.x) * .92, dy = (c.y - q.y) * .92;
        var dentro = { translate: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px', scale: '.15', opacity: 0 };
        anims.push(p.animate([
          { translate: '0 0', scale: '1', opacity: 1, easing: 'cubic-bezier(.55,0,.9,.45)' },
          Object.assign({ offset: .44 }, dentro),
          Object.assign({ offset: .56, easing: 'cubic-bezier(.2,1.45,.45,1)' }, dentro),
          { translate: '0 0', scale: '1', opacity: 1 }
        ], { duration: 1900, delay: i * 35 }));
      });
      return anims.concat(ondas(1, 'rgba(217,180,108,.9)', 900));
    },

    // Una avería de pantalla: tiembla, se desdobla en colores y vuelve
    fallo: function () {
      var cuadros = [];
      for (var i = 0; i < 11; i++) {
        var a = azar(3, 9).toFixed(1);
        cuadros.push({
          transform: 'translate(' + azar(-9, 9).toFixed(1) + 'px,' + azar(-5, 5).toFixed(1) + 'px) skewX(' + azar(-12, 12).toFixed(1) + 'deg)',
          filter: SOMBRA + ' drop-shadow(' + a + 'px 0 0 rgba(255,40,110,.75)) drop-shadow(-' + a + 'px 0 0 rgba(0,225,255,.75)) hue-rotate(' + azar(-60, 60).toFixed(0) + 'deg)',
          opacity: i % 4 === 3 ? .55 : 1,
          easing: 'steps(1, end)'
        });
      }
      cuadros.push({ transform: 'none', filter: SOMBRA + ' drop-shadow(0px 0 0 rgba(255,40,110,0)) drop-shadow(0px 0 0 rgba(0,225,255,0)) hue-rotate(0deg)', opacity: 1 });
      return [img.animate(cuadros, { duration: 850 }), destello(1.12, 850)];
    }
  };

  // Los que mueven los programas de alrededor solo están donde hay programas alrededor
  var nombres = Object.keys(EFECTOS).filter(function (n) { return n !== 'agujero' || planetas.length; });

  logo.addEventListener('click', function () {
    // Mientras cambia de logotipo (Pincho Talleres, js/tipos.js) no empieza otro efecto
    if (ocupado || logo.classList.contains('volteando')) return;
    var posibles = nombres.filter(function (n) { return n !== ultimo; });
    var nombre = posibles[Math.floor(Math.random() * posibles.length)];
    ultimo = nombre;
    ocupado = true;
    logo.classList.add('en-efecto');
    // El reflejo que barre la bola se esconde mientras dura el efecto
    if (brillo) brillo.style.visibility = 'hidden';
    if (window.PinchoSonido) window.PinchoSonido.tocar(nombre);
    var anims;
    try { anims = EFECTOS[nombre](); } catch (e) { anims = []; }
    esperar(anims).then(function () { ocupado = false; logo.classList.remove('en-efecto'); if (brillo) brillo.style.visibility = ''; });
  });
})();
