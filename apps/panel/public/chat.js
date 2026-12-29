/* Botón de chat de Bi-vooManager. Se pone una vez, antes de cerrar el body. */
(function () {
  var s = document.currentScript; if (!s || window.__bivooChat) return; var id = s.getAttribute('data-chat'), base = new URL(s.src).origin; if (!id) return; window.__bivooChat = true;
  fetch(base + '/api/chat/' + encodeURIComponent(id) + '/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) { return r.json().then(function (c) { if (!r.ok) throw new Error(c.error); poner(c); }); }).catch(function (e) { console.warn('Chat:', e.message); });
  function poner(c) {
    var abierto = false, marco = null, caja = document.createElement('div'), raiz = caja.attachShadow({ mode: 'open' }), lado = c.lado === 'izquierda' ? 'left' : 'right', est = document.createElement('style'), b = document.createElement('button');
    est.textContent = ':host{all:initial}button{position:fixed;bottom:20px;' + lado + ':20px;z-index:2147483000;width:60px;height:60px;border:0;border-radius:50%;cursor:pointer;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.28)}button:focus-visible{outline:3px solid #000;outline-offset:3px}svg{width:28px;height:28px}iframe{position:fixed;bottom:92px;' + lado + ':20px;z-index:2147483000;width:380px;height:min(600px,calc(100vh - 112px));border:0;border-radius:20px;box-shadow:0 12px 48px rgba(0,0,0,.28);background:#fff}iframe[hidden]{display:none}@media(max-width:480px){iframe{inset:0;width:100%;height:100%;border-radius:0}button.oculto{display:none}}';
    b.type = 'button'; b.style.background = c.color; b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/></svg>';
    function ver(si) { abierto = si; if (si && !marco) { marco = document.createElement('iframe'); marco.title = c.titulo; marco.src = base + '/chat/' + id + '#' + encodeURIComponent(location.origin); raiz.appendChild(marco); } if (marco) marco.hidden = !si; b.className = si ? 'oculto' : ''; b.setAttribute('aria-expanded', String(si)); b.setAttribute('aria-label', (si ? 'Cerrar: ' : 'Abrir: ') + c.titulo); }
    b.onclick = function () { ver(!abierto); }; window.addEventListener('message', function (e) { if (marco && e.source === marco.contentWindow && e.origin === base && e.data === 'bivoo:cerrar') { ver(false); b.focus(); } });
    raiz.append(est, b); document.body.appendChild(caja); ver(false);
  }
})();
