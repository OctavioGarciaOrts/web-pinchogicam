// Sonidos de la página: un clic suave en los botones y un sonido propio para cada efecto de la bola.
// - Se fabrican aquí mismo con el navegador (Web Audio): no se descarga ningún fichero de sonido.
// - Volumen bajo. Solo suenan al pulsar (nunca al pasar el ratón por encima).
// - El altavoz de la barra de arriba los quita o los pone solo durante esa visita: no se guarda nada en el
//   navegador (decisión de Octavio, para no tener que mencionarlo en los textos legales).
// - Quien tenga pedido «reducir movimiento» en su equipo empieza sin sonido (puede ponerlo con el altavoz).
// - js/bola.js llama a PinchoSonido.tocar('centrifugado'), ('explosion'), etc. al empezar cada efecto.
// - Juego de sonidos «disparo» (Gicam, armerías; petición de Octavio 13-dic):
//     <html data-son-tema="disparo">  → toda la página suena a disparos (clic y efectos de la bola).
//     data-son="disparo" en un elemento → solo los enlaces y botones de dentro (tarjeta de Gicam en la principal).
(function () {
  'use strict';
  var VOLUMEN = 0.5;
  var Contexto = window.AudioContext || window.webkitAudioContext;
  var boton = document.querySelector('[data-sonido]');
  if (!Contexto) { if (boton) boton.hidden = true; return; }

  var quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var activo = !quieto;

  var ctx = null, salida = null, ruidoBuf = null;
  function preparar() {
    if (!ctx) {
      try { ctx = new Contexto(); } catch (e) { return null; }
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 6;
      salida = ctx.createGain();
      salida.gain.value = VOLUMEN;
      salida.connect(comp); comp.connect(ctx.destination);
      var n = Math.floor(ctx.sampleRate * 2);
      ruidoBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      var d = ruidoBuf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Envolvente: puntos [segundos, volumen] desde el instante t0
  function envolvente(param, t0, puntos) {
    param.setValueAtTime(0.0001, t0);
    puntos.forEach(function (p) { param.linearRampToValueAtTime(Math.max(p[1], 0.0001), t0 + p[0]); });
  }
  // Frecuencia: puntos [segundos, hercios]
  function recorrido(param, t0, puntos) {
    param.setValueAtTime(puntos[0][1], t0);
    for (var i = 1; i < puntos.length; i++) param.exponentialRampToValueAtTime(puntos[i][1], t0 + puntos[i][0]);
  }

  // Un tono: tipo de onda, recorrido de frecuencia y envolvente de volumen
  function tono(tipo, t, frec, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain(), fin = vol[vol.length - 1][0];
    o.type = tipo;
    recorrido(o.frequency, t, frec);
    envolvente(g.gain, t, vol);
    o.connect(g); g.connect(salida);
    o.start(t); o.stop(t + fin + 0.05);
    return o;
  }
  // Un soplo de ruido pasado por un filtro que se mueve
  function ruido(t, tipoFiltro, frec, vol, q) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), fin = vol[vol.length - 1][0];
    s.buffer = ruidoBuf; s.loop = true;
    f.type = tipoFiltro; f.Q.value = q || 1;
    recorrido(f.frequency, t, frec);
    envolvente(g.gain, t, vol);
    s.connect(f); f.connect(g); g.connect(salida);
    s.start(t, Math.random()); s.stop(t + fin + 0.05);
  }
  // Un golpe grave y corto
  function golpe(t, fuerza) {
    tono('sine', t, [[0, 150], [0.25, 42]], [[0.005, 0.55 * fuerza], [0.3, 0]]);
    ruido(t, 'lowpass', [[0, 1400], [0.15, 200]], [[0.003, 0.18 * fuerza], [0.16, 0]]);
  }
  // Un tintineo metálico (varias campanitas desafinadas a propósito)
  function tintineo(t, base, vol) {
    [1, 2.76, 5.4].forEach(function (m, i) {
      tono('sine', t, [[0, base * m], [0.6, base * m * 0.995]], [[0.004, vol / (i + 1)], [0.7 - i * 0.15, 0]]);
    });
  }

  var SONIDOS = {
    // Un clic suave para los botones
    clic: function (t) {
      tono('sine', t, [[0, 1150], [0.06, 640]], [[0.004, 0.18], [0.07, 0]]);
      tono('triangle', t, [[0, 2300], [0.03, 1700]], [[0.002, 0.025], [0.035, 0]]);
    },
    // Sube de vueltas y baja, como una centrifugadora (1,5 s)
    centrifugado: function (t) {
      ruido(t, 'bandpass', [[0, 260], [0.75, 2600], [1.5, 300]], [[0.7, 0.32], [1.1, 0.2], [1.5, 0]], 2.5);
      tono('sawtooth', t, [[0, 70], [0.75, 210], [1.5, 60]], [[0.6, 0.05], [1.2, 0.03], [1.5, 0]]);
    },
    // Estalla y luego los trozos vuelven zumbando hasta encajar (1,7 s)
    explosion: function (t) {
      golpe(t, 1.1);
      ruido(t, 'lowpass', [[0, 4200], [0.8, 220]], [[0.005, 0.38], [0.85, 0]]);
      ruido(t + 0.88, 'bandpass', [[0, 180], [0.78, 2200]], [[0.7, 0.22], [0.8, 0]], 1.5);
      tono('sine', t + 1.66, [[0, 1500], [0.05, 900]], [[0.003, 0.13], [0.08, 0]]);
    },
    // Un muelle que vibra cada vez menos (1 s)
    gelatina: function (t) {
      var o = tono('sine', t, [[0, 240], [1, 190]], [[0.01, 0.22], [1.05, 0]]);
      var lfo = ctx.createOscillator(), prof = ctx.createGain();
      lfo.frequency.setValueAtTime(7, t); lfo.frequency.linearRampToValueAtTime(11, t + 1);
      prof.gain.setValueAtTime(70, t); prof.gain.exponentialRampToValueAtTime(3, t + 1);
      lfo.connect(prof); prof.connect(o.frequency);
      lfo.start(t); lfo.stop(t + 1.1);
    },
    // Coge impulso, sube silbando y cae con un golpe (1,35 s)
    salto: function (t) {
      tono('triangle', t + 0.17, [[0, 180], [0.45, 780]], [[0.03, 0.16], [0.4, 0.1], [0.48, 0]]);
      tono('triangle', t + 0.65, [[0, 700], [0.4, 260]], [[0.05, 0.05], [0.4, 0]]);
      golpe(t + 1.05, 0.7);
    },
    // Lanzada al aire girando y cae con un tintineo (1,5 s)
    moneda: function (t) {
      tintineo(t, 1760, 0.12);
      var giro = ctx.createOscillator(), trem = ctx.createGain(), g = ctx.createGain();
      giro.type = 'triangle'; giro.frequency.value = 2400;
      envolvente(g.gain, t, [[0.1, 0.05], [1.1, 0.03], [1.25, 0]]);
      var lfo = ctx.createOscillator(), prof = ctx.createGain();
      lfo.frequency.setValueAtTime(14, t); lfo.frequency.linearRampToValueAtTime(26, t + 1.2);
      prof.gain.value = 0.5; trem.gain.value = 0.5;
      lfo.connect(prof); prof.connect(trem.gain);
      giro.connect(trem); trem.connect(g); g.connect(salida);
      giro.start(t); giro.stop(t + 1.3); lfo.start(t); lfo.stop(t + 1.3);
      tintineo(t + 1.26, 2093, 0.16);
      tintineo(t + 1.4, 2093, 0.06);
    },
    // Golpe seco y una onda que se aleja (1 s)
    onda: function (t) {
      golpe(t + 0.14, 1.2);
      tono('sine', t + 0.16, [[0, 1700], [0.8, 260]], [[0.02, 0.06], [0.8, 0]]);
      ruido(t + 0.16, 'bandpass', [[0, 1800], [0.8, 300]], [[0.02, 0.12], [0.85, 0]], 3);
    },
    // Lo absorbe todo bajando hasta el fondo y lo suelta de golpe (1,9 s)
    agujero: function (t) {
      tono('sine', t, [[0, 820], [0.85, 55]], [[0.2, 0.12], [0.8, 0.22], [0.9, 0]]);
      ruido(t, 'bandpass', [[0, 3200], [0.85, 140]], [[0.6, 0.22], [0.88, 0]], 4);
      golpe(t + 0.9, 0.8);
      tono('sine', t + 0.95, [[0, 90], [0.4, 1100]], [[0.03, 0.16], [0.45, 0]]);
      ruido(t + 0.95, 'highpass', [[0, 600], [0.5, 4000]], [[0.02, 0.1], [0.55, 0]]);
    },
    // Pitidos y chasquidos de avería (0,85 s)
    fallo: function (t) {
      for (var i = 0; i < 11; i++) {
        var ti = t + i * 0.077, f = 180 + Math.random() * 1900;
        if (i % 4 === 3) { ruido(ti, 'highpass', [[0, 2500], [0.06, 2500]], [[0.002, 0.12], [0.06, 0]]); continue; }
        tono('square', ti, [[0, f], [0.06, f * (Math.random() < 0.5 ? 0.6 : 1.4)]], [[0.002, 0.045], [0.055, 0.045], [0.065, 0]]);
      }
    }
  };

  // ---- Juego «disparo»: todo sintetizado (ruido filtrado + golpe grave), sin ficheros ----
  // Un disparo: chasquido seco, cuerpo, golpe grave y una cola que se apaga (eco del campo de tiro)
  function tiro(t, fuerza, cola) {
    cola = cola || 0.7;
    ruido(t, 'highpass', [[0, 1800], [0.05, 900]], [[0.001, 0.9 * fuerza], [0.012, 0.35 * fuerza], [0.05, 0]]);
    ruido(t, 'lowpass', [[0, 5200], [0.28, 260]], [[0.001, 0.75 * fuerza], [0.04, 0.3 * fuerza], [0.14, 0.08 * fuerza], [0.3, 0]]);
    tono('sine', t, [[0, 170], [0.22, 38]], [[0.002, 0.9 * fuerza], [0.08, 0.35 * fuerza], [0.26, 0]]);
    ruido(t + 0.02, 'lowpass', [[0, 1100], [cola, 140]], [[0.02, 0.1 * fuerza], [cola * 0.4, 0.04 * fuerza], [cola, 0]]);
  }
  // Casquillo de latón que rebota en el suelo
  function casquillo(t, vol) {
    [0, 0.13, 0.22, 0.28].forEach(function (d, i) {
      var v = vol / (i + 1);
      tono('sine', t + d, [[0, 4100], [0.1, 4050]], [[0.002, v], [0.12 - i * 0.02, 0]]);
      tono('sine', t + d, [[0, 6300], [0.06, 6250]], [[0.002, v * 0.6], [0.07, 0]]);
    });
  }
  // Cerrojo o corredera: dos chasquidos metálicos (cha-chac)
  function cerrojo(t, vol) {
    ruido(t, 'bandpass', [[0, 2300], [0.05, 1800]], [[0.002, vol], [0.05, 0]], 3);
    tono('square', t, [[0, 900], [0.03, 600]], [[0.002, vol * 0.15], [0.03, 0]]);
    ruido(t + 0.16, 'bandpass', [[0, 3100], [0.05, 2600]], [[0.002, vol * 1.2], [0.06, 0]], 3);
    tono('square', t + 0.16, [[0, 1300], [0.03, 800]], [[0.002, vol * 0.18], [0.035, 0]]);
  }
  // Percutor en vacío (clic seco, sin disparo)
  function enVacio(t, vol) {
    ruido(t, 'highpass', [[0, 3000], [0.02, 3000]], [[0.001, vol], [0.02, 0]]);
    tono('triangle', t, [[0, 2600], [0.02, 1900]], [[0.001, vol * 0.3], [0.025, 0]]);
  }
  // Bala que rebota y se aleja silbando
  function rebote(t, vol) {
    var o = tono('sine', t, [[0, 2900], [0.55, 820]], [[0.01, vol], [0.4, vol * 0.5], [0.6, 0]]);
    var lfo = ctx.createOscillator(), prof = ctx.createGain();
    lfo.frequency.value = 23; prof.gain.value = 60;
    lfo.connect(prof); prof.connect(o.frequency);
    lfo.start(t); lfo.stop(t + 0.65);
    ruido(t, 'bandpass', [[0, 3500], [0.5, 1200]], [[0.01, vol * 0.5], [0.5, 0]], 6);
  }

  var DISPAROS = {
    // Un disparo corto para los botones
    clic: function (t) { tiro(t, 0.36, 0.35); },
    // Ráfaga de ametralladora (1,5 s)
    centrifugado: function (t) {
      for (var i = 0; i < 9; i++) tiro(t + 0.12 + i * 0.1, 0.5 + (i % 2) * 0.08, i === 8 ? 0.9 : 0.22);
      casquillo(t + 1.25, 0.05);
    },
    // Escopetazo y recarga de corredera (1,7 s)
    explosion: function (t) {
      tiro(t, 1.25, 1.2);
      tono('sine', t, [[0, 95], [0.4, 30]], [[0.003, 0.6], [0.45, 0]]);
      cerrojo(t + 1.0, 0.35);
    },
    // Disparo y bala que rebota (1 s)
    gelatina: function (t) { tiro(t, 0.8, 0.6); rebote(t + 0.12, 0.13); },
    // Disparo y el casquillo cae al suelo cuando aterriza la bola (1,35 s)
    salto: function (t) { tiro(t + 0.05, 0.85, 0.7); casquillo(t + 1.05, 0.11); },
    // Disparo y casquillo dando vueltas hasta pararse (1,5 s)
    moneda: function (t) { tiro(t, 0.85, 0.7); casquillo(t + 0.6, 0.09); casquillo(t + 1.26, 0.07); },
    // Disparo con eco que se aleja (1 s)
    onda: function (t) { tiro(t + 0.14, 1, 0.5); tiro(t + 0.44, 0.35, 0.3); tiro(t + 0.72, 0.15, 0.3); },
    // Carga el arma despacio y dispara al soltar (1,9 s)
    agujero: function (t) { cerrojo(t + 0.2, 0.3); tiro(t + 0.9, 1.15, 1); casquillo(t + 1.5, 0.07); },
    // Se encasquilla: clic, clic... y por fin dispara (0,85 s)
    fallo: function (t) { enVacio(t, 0.25); enVacio(t + 0.2, 0.25); cerrojo(t + 0.32, 0.22); tiro(t + 0.62, 0.8, 0.5); }
  };

  var temaPagina = document.documentElement.getAttribute('data-son-tema');
  function tocar(nombre, tema) {
    var tabla = (tema || temaPagina) === 'disparo' ? DISPAROS : SONIDOS;
    if (!activo || !tabla[nombre] || !preparar()) return;
    try { tabla[nombre](ctx.currentTime + 0.01); } catch (e) {}
  }
  window.PinchoSonido = { tocar: tocar, activo: function () { return activo; } };

  // El altavoz de la barra
  function pintar() {
    if (!boton) return;
    boton.setAttribute('aria-label', activo ? 'Quitar el sonido' : 'Poner el sonido');
    boton.title = activo ? 'Quitar el sonido' : 'Poner el sonido';
    boton.classList.toggle('silenciado', !activo);
  }
  if (boton) {
    boton.addEventListener('click', function () {
      activo = !activo;
      pintar();
      tocar('clic');
    });
    pintar();
  }

  // Clic en los botones y enlaces principales (la bola tiene sus propios sonidos)
  var SELECTOR = '.boton, .boton-ver, .menu a, .boton-menu, .planeta, .marca, .pie a, .formulario button';
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    // Enlaces y botones dentro de un elemento con su propio juego (data-son="disparo")
    var propio = e.target.closest('a, button');
    var zona = propio && propio !== boton && propio.closest('[data-son]');
    if (zona) { tocar('clic', zona.getAttribute('data-son')); return; }
    var el = e.target.closest(SELECTOR);
    if (!el || el === boton) return;
    tocar('clic');
  });
})();
