/* ===== Estado ===== */
const WA = '526694517540';
const CORREO = 'titafrida16@gmail.com';
const IDIOMAS = { es:'Español', en:'English', zh:'中文 (普通话)', fr:'Français', pt:'Português' };

let PRODUCTOS = [], TR = {};
let lang = localStorage.getItem('np_lang') || 'es';
let sesion = JSON.parse(localStorage.getItem('np_sesion') || 'null');
let carrito = JSON.parse(localStorage.getItem('np_carrito') || '{}');
let catActual = 'Todos';
let seccionActual = 'productos';

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const t = k => (TR[lang] && TR[lang][k]) || (TR.es && TR.es[k]) || k;
const usuarios = () => JSON.parse(localStorage.getItem('np_usuarios') || '{}');
const guardarUsuarios = u => localStorage.setItem('np_usuarios', JSON.stringify(u));
const guardarCarrito = () => localStorage.setItem('np_carrito', JSON.stringify(carrito));

async function hash(txt) {
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(unescape(encodeURIComponent(txt)));
}

function nombreProd(p) {
  if (lang === 'es') return p.nombre;
  const x = TR[lang].productos[p.id - 1];
  return x ? x[0] : p.nombre;
}

function descProd(p) {
  if (lang === 'es') return p.descripcion;
  const x = TR[lang].productos[p.id - 1];
  return x ? x[1] : p.descripcion;
}

function precioTxt(p) {
  return p.precio ? '$' + p.precio + ' MXN' : t('quote');
}

/* ===== Inicio ===== */
async function iniciar() {
  try {
    const [p, i] = await Promise.all([
      fetch('productos.json').then(r => {
        if (!r.ok) throw new Error('No se pudo cargar productos.json');
        return r.json();
      }),
      fetch('idiomas.json').then(r => {
        if (!r.ok) throw new Error('No se pudo cargar idiomas.json');
        return r.json();
      })
    ]);

    PRODUCTOS = p;
    TR = i;

    if (!TR[lang]) lang = 'es';

    $$('.lang-select').forEach(s => {
      s.innerHTML = Object.entries(IDIOMAS)
        .map(([k, v]) => `<option value="${k}">${v}</option>`)
        .join('');

      s.value = lang;

      s.addEventListener('change', e => {
        lang = e.target.value;
        localStorage.setItem('np_lang', lang);
        aplicarIdioma();
      });
    });

    aplicarIdioma();

    if (sesion) entrarApp();
    else mostrarAuth();

  } catch (error) {
    console.error(error);
    alert('No se pudieron cargar los productos o los idiomas. Revisa que productos.json e idiomas.json estén en la misma carpeta que index.html.');
  }
}

function aplicarIdioma() {
  document.documentElement.lang = lang;

  $$('[data-i18n]').forEach(e => {
    e.textContent = t(e.dataset.i18n);
  });

  $$('[data-i18n-ph]').forEach(e => {
    e.placeholder = t(e.dataset.i18nPh);
  });

  $$('.lang-select').forEach(s => {
    s.value = lang;
  });

  const sel = $('#pres-cat');
  const actual = sel.value || 'Todos';

  sel.innerHTML = ['Todos', 'Navidad', 'Cumpleaños', 'Escolares']
    .map(c => `<option value="${c}">${t('cat_' + c)}</option>`)
    .join('');

  sel.value = actual;

  $('#chat-msgs').dataset.init = '';

  if (!$('#chat-msgs').children.length) {
    botDecir(t('bot_hello'));
  }

  renderProductos();
  renderCarrito();
  renderResenas();

  if (seccionActual === 'presupuesto' && $('#pres-resultado').children.length) {
    verPresupuesto();
  }
}

/* ===== Autenticación ===== */
function mostrarAuth() {
  $('#vista-auth').classList.remove('oculto');
  $('#app').classList.add('oculto');
}

function entrarApp() {
  $('#vista-auth').classList.add('oculto');
  $('#app').classList.remove('oculto');

  mostrarSeccion('productos');
  renderProductos();
  actualizarBadge();
}

$$('.tab').forEach(b => b.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.remove('activo'));
  b.classList.add('activo');

  $('#form-login').classList.toggle('oculto', b.dataset.tab !== 'login');
  $('#form-registro').classList.toggle('oculto', b.dataset.tab !== 'registro');

  $('#auth-error').textContent = '';
}));

$('#form-registro').addEventListener('submit', async e => {
  e.preventDefault();

  const nick = $('#reg-nick').value.trim();
  const user = $('#reg-user').value.trim().toLowerCase();
  const pass = $('#reg-pass').value;

  if (!nick || !user || !pass) {
    return $('#auth-error').textContent = t('errFill');
  }

  if (pass.length < 4) {
    return $('#auth-error').textContent = t('errShort');
  }

  const u = usuarios();

  if (u[user]) {
    return $('#auth-error').textContent = t('errExists');
  }

  u[user] = {
    hash: await hash(pass),
    apodo: nick
  };

  guardarUsuarios(u);

  sesion = {
    usuario: user,
    apodo: nick
  };

  localStorage.setItem('np_sesion', JSON.stringify(sesion));

  entrarApp();
});

$('#form-login').addEventListener('submit', async e => {
  e.preventDefault();

  const user = $('#login-user').value.trim().toLowerCase();
  const pass = $('#login-pass').value;

  if (!user || !pass) {
    return $('#auth-error').textContent = t('errFill');
  }

  const u = usuarios();

  if (!u[user] || u[user].hash !== await hash(pass)) {
    return $('#auth-error').textContent = t('errBad');
  }

  sesion = {
    usuario: user,
    apodo: u[user].apodo
  };

  localStorage.setItem('np_sesion', JSON.stringify(sesion));

  entrarApp();
});

$('#btn-invitado').addEventListener('click', () => {
  sesion = { invitado: true };

  localStorage.setItem('np_sesion', JSON.stringify(sesion));

  entrarApp();
});

/* ===== Navegación ===== */
function mostrarSeccion(s) {
  seccionActual = s;

  ['productos', 'presupuesto', 'resenas', 'quejas', 'contacto'].forEach(x => {
    $('#sec-' + x).classList.toggle('oculto', x !== s);
  });
}

$$('#menu button').forEach(b => b.addEventListener('click', () => {
  mostrarSeccion(b.dataset.sec);

  if (b.dataset.cat) {
    catActual = b.dataset.cat;
    renderProductos();
  }

  $$('#menu button').forEach(x => x.classList.remove('activo'));
  b.classList.add('activo');
}));

/* ===== Productos y carrito ===== */
function tarjeta(p) {
  const n = carrito[p.id] || 0;

  return `<div class="card">
    <img src="${p.foto}" alt="${nombreProd(p)}" loading="lazy">

    <div class="card-body">
      <h3>${nombreProd(p)}</h3>
      <p>${descProd(p)}</p>

      <span class="precio">${precioTxt(p)}</span>

      <div class="controles">
        <button title="${t('remove')}" onclick="cambiar(${p.id},-1)">−</button>
        <span class="cant">${n}</span>
        <button title="${t('add')}" onclick="cambiar(${p.id},1)">+</button>
      </div>
    </div>
  </div>`;
}

function renderProductos() {
  if (!PRODUCTOS.length) return;

  $('#titulo-cat').textContent = t('cat_' + catActual);

  const lista = catActual === 'Todos'
    ? PRODUCTOS
    : PRODUCTOS.filter(p => p.categoria === catActual);

  $('#grid').innerHTML = lista.map(tarjeta).join('');
}

function cambiar(id, d) {
  carrito[id] = Math.max(0, (carrito[id] || 0) + d);

  if (!carrito[id]) {
    delete carrito[id];
  }

  guardarCarrito();
  renderProductos();
  renderCarrito();
  actualizarBadge();

  if (seccionActual === 'presupuesto' && $('#pres-resultado').children.length) {
    verPresupuesto();
  }
}

function actualizarBadge() {
  $('#badge').textContent = Object.values(carrito)
    .reduce((a, b) => a + b, 0);
}

function renderCarrito() {
  const ids = Object.keys(carrito);

  $('#carrito-items').innerHTML = ids.length
    ? ids.map(id => {
        const p = PRODUCTOS.find(x => x.id == id);

        if (!p) return '';

        return `<div class="item-carrito">
          <span>
            ${nombreProd(p)}
            <br>
            <small class="precio">${precioTxt(p)}</small>
          </span>

          <span class="mini">
            <button onclick="cambiar(${p.id},-1)">−</button>
            <b>${carrito[id]}</b>
            <button onclick="cambiar(${p.id},1)">+</button>
          </span>
        </div>`;
      }).join('')
    : `<p>${t('emptyCart')}</p>`;

  $('#btn-pedido').classList.toggle('oculto', !ids.length);
}

$('#btn-carrito').addEventListener('click', () => {
  $('#carrito').classList.toggle('oculto');
});

$('#cerrar-carrito').addEventListener('click', () => {
  $('#carrito').classList.add('oculto');
});

/* ===== Realizar pedido por WhatsApp ===== */
$('#btn-pedido').addEventListener('click', () => {
  const ids = Object.keys(carrito);

  if (!ids.length) {
    return;
  }

  let msg = t('msgHello');

  if (sesion && sesion.apodo) {
    msg += `, ${t('msgIam')} ${sesion.apodo}`;
  }

  msg += '.\n' + t('msgOrder') + '\n';

  ids.forEach(id => {
    const p = PRODUCTOS.find(x => x.id == id);

    if (p) {
      msg += `• ${nombreProd(p)} — ${carrito[id]} ${t('pieces')}\n`;
    }
  });

  msg += '\nGracias.';

  // Enlace correcto de WhatsApp
  const enlace = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;

  // Abre WhatsApp con el pedido preparado
  window.open(enlace, '_blank');
});

/* ===== Presupuesto ===== */
function verPresupuesto() {
  const monto = parseFloat($('#pres-monto').value) || 0;
  const cat = $('#pres-cat').value;

  const lista = PRODUCTOS.filter(p =>
    cat === 'Todos' || p.categoria === cat
  );

  const conPrecio = lista.filter(p => p.precio);

  let html = '';

  if (conPrecio.length) {
    const dentro = conPrecio.filter(p => p.precio <= monto);

    html = dentro.length
      ? `<h3 style="grid-column:1/-1">${t('withinBudget')}</h3>` +
        dentro.map(tarjeta).join('')
      : `<p style="grid-column:1/-1">${t('noOptions')}</p>`;

    const sinPrecio = lista.filter(p => !p.precio);

    if (sinPrecio.length) {
      html += `<h3 style="grid-column:1/-1">${t('quote')}</h3>` +
        sinPrecio.map(tarjeta).join('');
    }

  } else {
    html = `<p style="grid-column:1/-1">${t('allQuote')}</p>` +
      lista.map(tarjeta).join('');
  }

  $('#pres-resultado').innerHTML = html;
}

$('#pres-ver').addEventListener('click', verPresupuesto);

/* ===== Reseñas (visibles) ===== */
const resenas = () => JSON.parse(localStorage.getItem('np_resenas') || '[]');

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function renderResenas() {
  const r = resenas();

  $('#lista-resenas').innerHTML = r.length
    ? r.slice().reverse().map(x =>
        `<div class="resena">
          <div class="estrellas">
            ${'★'.repeat(x.estrellas)}${'☆'.repeat(5 - x.estrellas)}
          </div>

          <p>${esc(x.texto)}</p>

          <small>
            ${esc(x.autor || t('anonymous'))} · ${x.fecha}
          </small>
        </div>`
      ).join('')
    : `<p>${t('noReviews')}</p>`;
}

$('#form-resena').addEventListener('submit', e => {
  e.preventDefault();

  const r = resenas();

  r.push({
    estrellas: parseInt($('#res-estrellas').value),
    texto: $('#res-texto').value.trim(),
    autor: sesion && sesion.apodo ? sesion.apodo : '',
    fecha: new Date().toLocaleDateString()
  });

  localStorage.setItem('np_resenas', JSON.stringify(r));

  $('#res-texto').value = '';

  renderResenas();
});

/* ===== Quejas anónimas -> correo ===== */
$('#form-queja').addEventListener('submit', async e => {
  e.preventDefault();

  const msg = $('#queja-msg');
  msg.textContent = '...';

  try {
    // URL correcta de FormSubmit
    const r = await fetch(`https://formsubmit.co/ajax/${CORREO}`, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },

      body: JSON.stringify({
        _subject: 'Nutipaper - ' + $('#queja-tipo').value + ' anónima',
        tipo: $('#queja-tipo').value,
        mensaje: $('#queja-texto').value.trim(),
        _captcha: 'false'
      })
    });

    if (!r.ok) {
      throw new Error('No se pudo enviar el mensaje');
    }

    msg.textContent = t('sentOk');
    $('#queja-texto').value = '';

  } catch (error) {
    console.error(error);
    msg.textContent = t('sentErr');
  }
});

/* ===== Perfil ===== */
$('#btn-perfil').addEventListener('click', () => {
  const reg = sesion && sesion.usuario;

  $('#perfil-cuenta').classList.toggle('oculto', !reg);
  $('#perfil-invitado').classList.toggle('oculto', !!reg);

  if (reg) {
    $('#per-nick').value = sesion.apodo;
    $('#per-user').value = sesion.usuario;
    $('#per-pass').value = '';
  }

  $('#perfil-msg').textContent = '';

  $('#modal-perfil').classList.remove('oculto');
});

$('#cerrar-perfil').addEventListener('click', () => {
  $('#modal-perfil').classList.add('oculto');
});

$('#per-guardar').addEventListener('click', async () => {
  const msg = $('#perfil-msg');

  if (sesion && sesion.usuario) {
    const nick = $('#per-nick').value.trim();
    const nuevo = $('#per-user').value.trim().toLowerCase();
    const pass = $('#per-pass').value;

    if (!nick || !nuevo) {
      return msg.textContent = t('errFill');
    }

    if (pass && pass.length < 4) {
      return msg.textContent = t('errShort');
    }

    const u = usuarios();

    if (nuevo !== sesion.usuario && u[nuevo]) {
      return msg.textContent = t('errExists');
    }

    const datos = u[sesion.usuario];

    delete u[sesion.usuario];

    datos.apodo = nick;

    if (pass) {
      datos.hash = await hash(pass);
    }

    u[nuevo] = datos;

    guardarUsuarios(u);

    sesion = {
      usuario: nuevo,
      apodo: nick
    };

    localStorage.setItem('np_sesion', JSON.stringify(sesion));
  }

  msg.textContent = t('saved');
});

$('#per-salir').addEventListener('click', () => {
  localStorage.removeItem('np_sesion');

  sesion = null;

  $('#modal-perfil').classList.add('oculto');

  mostrarAuth();
});

/* ===== Chat ===== */
const REGLAS = [
  [/hola|hello|hi\b|hey|bonjour|salut|olá|ola\b|oi\b|你好|您好/i, 'bot_hello'],
  [/navidad|christmas|xmas|noël|noel|natal|圣诞/i, 'bot_xmas'],
  [/cumple|birthday|anniversaire|aniversário|aniversario|生日/i, 'bot_bday'],
  [/escolar|school|école|ecole|escola|学校|学习/i, 'bot_school'],
  [/precio|cuánto|cuanto|costo|cotiz|price|cost|how much|quote|prix|combien|devis|preço|preco|quanto|orçamento|价|多少|报价/i, 'bot_price'],
  [/pedido|pedir|comprar|order|buy|commande|commander|pedido|comprar|订|买|下单/i, 'bot_order'],
  [/whatsapp|instagram|contact|teléfono|telefono|phone|número|numero|联系|电话|téléphone|telefone/i, 'bot_contact'],
  [/producto|product|produit|produto|catálogo|catalogo|catalogue|vend|sell|tienen|have|产品|商品/i, 'bot_products']
];

function botDecir(txt) {
  chatMsg(txt, 'bot');
}

function chatMsg(txt, quien) {
  const d = document.createElement('div');

  d.className = 'msg ' + quien;
  d.textContent = txt;

  $('#chat-msgs').appendChild(d);
  $('#chat-msgs').scrollTop = 1e6;
}

$('#chat-btn').addEventListener('click', () => {
  $('#chat').classList.toggle('oculto');
});

$('#cerrar-chat').addEventListener('click', () => {
  $('#chat').classList.add('oculto');
});

$('#chat-form').addEventListener('submit', e => {
  e.preventDefault();

  const txt = $('#chat-input').value.trim();

  if (!txt) return;

  chatMsg(txt, 'yo');

  $('#chat-input').value = '';

  const regla = REGLAS.find(([re]) => re.test(txt));

  setTimeout(() => {
    botDecir(t(regla ? regla[1] : 'bot_default'));
  }, 400);
});

/* ===== Ejecutar aplicación ===== */
iniciar();