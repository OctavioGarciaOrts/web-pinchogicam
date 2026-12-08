// Menú de la cabecera: se enciende la pastilla de la sección que se está viendo.
// Cada enlace va de su sección (href) hasta la sección de data-hasta. Igual en las 5 webs de programas.
(function () {
  var menu = document.getElementById('menu');
  if (!menu) return;
  var tramos = [];
  Array.prototype.forEach.call(menu.querySelectorAll('a[href^="#"][data-hasta]'), function (a) {
    var de = document.querySelector(a.getAttribute('href')), hasta = document.querySelector(a.getAttribute('data-hasta'));
    if (de && hasta) tramos.push({ a: a, de: de, hasta: hasta });
  });
  if (!tramos.length) return;
  var pendiente = false;
  function marcar() {
    pendiente = false;
    var linea = window.innerHeight * 0.35;
    tramos.forEach(function (t) {
      var dentro = t.de.getBoundingClientRect().top <= linea && t.hasta.getBoundingClientRect().top > linea;
      t.a.classList.toggle('activo', dentro);
      if (dentro) t.a.setAttribute('aria-current', 'true'); else t.a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', function () { if (!pendiente) { pendiente = true; requestAnimationFrame(marcar); } }, { passive: true });
  window.addEventListener('resize', marcar);
  marcar();
})();
