// Boutique Sukkiri : panier (stocké dans le navigateur) et paiement via la plateforme.
(function () {
  var API = 'https://api.sukkiri.be';
  var KEY = 'sukkiri-panier';
  var CAT = window.SUKKIRI_CATALOGUE || [];
  var byId = {}; CAT.forEach(function (p) { byId[p.id] = p; });

  function eur(c) { return c == null ? 'Sur devis' : (c / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: c % 100 ? 2 : 0 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
  var cart = load().filter(function (l) { return byId[l.id] && byId[l.id].achetable; });

  function count() { return cart.reduce(function (a, l) { return a + l.qty; }, 0); }
  function total() { return cart.reduce(function (a, l) { return a + byId[l.id].prix * l.qty; }, 0); }

  function add(id, qty) {
    var p = byId[id]; if (!p || !p.achetable) return;
    var l = cart.find(function (x) { return x.id === id; });
    if (l) l.qty = Math.min(20, l.qty + (qty || 1)); else cart.push({ id: id, qty: qty || 1 });
    save(cart); render(); open();
  }
  function setQty(id, q) {
    cart = cart.map(function (l) { return l.id === id ? { id: id, qty: Math.max(0, Math.min(20, q)) } : l; }).filter(function (l) { return l.qty > 0; });
    save(cart); render();
  }

  // --- tiroir du panier ---
  var drawer = document.createElement('aside');
  drawer.className = 'cart'; drawer.setAttribute('aria-label', 'Panier'); drawer.hidden = true;
  drawer.innerHTML = '<div class="cart-in"><div class="cart-head"><b>Votre panier</b><button type="button" class="cart-x" aria-label="Fermer le panier">Fermer</button></div><div class="cart-lines"></div><div class="cart-foot"></div></div>';
  document.body.appendChild(drawer);
  var shade = document.createElement('div'); shade.className = 'cart-shade'; shade.hidden = true; document.body.appendChild(shade);

  function open() { drawer.hidden = false; shade.hidden = false; }
  function close() { drawer.hidden = true; shade.hidden = true; }
  shade.onclick = close; drawer.querySelector('.cart-x').onclick = close;

  function render() {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = count(); el.hidden = count() === 0; });
    var lines = drawer.querySelector('.cart-lines'), foot = drawer.querySelector('.cart-foot');
    if (!cart.length) { lines.innerHTML = '<p class="cart-empty">Votre panier est vide.</p>'; foot.innerHTML = ''; return; }
    lines.innerHTML = cart.map(function (l) {
      var p = byId[l.id];
      return '<div class="cart-line"><img src="' + esc(p.image) + '" alt=""><div><b>' + esc(p.nom) + '</b><span>' + eur(p.prix) + ' · ' + esc(p.mention_prix) + '</span><div class="qty"><button type="button" data-q="' + esc(p.id) + '" data-d="-1" aria-label="Retirer un">−</button><span>' + l.qty + '</span><button type="button" data-q="' + esc(p.id) + '" data-d="1" aria-label="Ajouter un">+</button></div></div></div>';
    }).join('');
    foot.innerHTML = '<div class="cart-total"><span>Total TVA comprise</span><b>' + eur(total()) + '</b></div><p class="cart-note">Nous vous apportons et installons votre commande, en Région bruxelloise. Après le paiement, nous vous appelons sous 24 h pour fixer le rendez-vous.</p><button type="button" class="btn glaze cart-pay">Payer en ligne</button><p class="cart-msg" hidden></p>';
    foot.querySelector('.cart-pay').onclick = pay;
  }
  drawer.addEventListener('click', function (e) {
    var b = e.target.closest('[data-q]'); if (!b) return;
    var l = cart.find(function (x) { return x.id === b.dataset.q; }); if (l) setQty(l.id, l.qty + Number(b.dataset.d));
  });

  function pay() {
    var btn = drawer.querySelector('.cart-pay'), msg = drawer.querySelector('.cart-msg');
    btn.disabled = true; btn.textContent = 'Redirection vers le paiement…'; msg.hidden = true;
    fetch(API + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cart }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { if (x.ok && x.j.url) { location.href = x.j.url; } else { throw new Error(x.j.error || 'Paiement indisponible.'); } })
      .catch(function (e) {
        msg.hidden = false;
        msg.innerHTML = esc(e.message && e.message !== 'Failed to fetch' ? e.message : 'Le paiement en ligne n\'est pas encore disponible.') + ' Commandez sur <a href="https://wa.me/32486124860?text=' + encodeURIComponent('Bonjour, je voudrais commander : ' + cart.map(function (l) { return l.qty + ' x ' + byId[l.id].nom; }).join(', ')) + '" target="_blank" rel="noopener">WhatsApp</a> ou par e-mail à <a href="mailto:contact@sukkiri.be">contact@sukkiri.be</a>.';
        btn.disabled = false; btn.textContent = 'Payer en ligne';
      });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-add]'); if (a) { e.preventDefault(); add(a.dataset.add, 1); }
    var o = e.target.closest('[data-open-cart]'); if (o) { e.preventDefault(); open(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  window.SukkiriBoutique = { eur: eur, esc: esc, byId: byId, cat: CAT, add: add, clear: function () { cart = []; save(cart); render(); } };
  render();
})();
