const SUPABASE_URL = 'https://ozailviyimrjmebrilbp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96YWlsdml5aW1yam1lYnJpbGJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMTA5MTEsImV4cCI6MjEwMDY4NjkxMX0.rkWEtTGV4uFB_w62sC-vygZoLbfEgx_KKTSd9oS-5CM';
const supabaseInvitacion = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const tokenInvitacion = new URLSearchParams(location.search).get('token') || '';
const detalleInvitacion = document.getElementById('detalle-invitacion');
const estadoInvitacion = document.getElementById('estado');
const formAuth = document.getElementById('form-auth');
const selectorCuenta = document.getElementById('selector-cuenta');
const campoCorreo = document.getElementById('correo');
const campoClave = document.getElementById('clave');
const botonEnviar = document.getElementById('enviar-auth');
const confirmacionVinculo = document.getElementById('confirmacion-vinculo');
let crearCuenta = false;
let invitacionActual = null;
let sesionAutenticada = null;

function mensajeInvitacion(texto, error = false) {
  estadoInvitacion.textContent = texto;
  estadoInvitacion.style.color = error ? '#9b2f20' : '#6b5b51';
}

function mostrarFormularioCuenta() {
  selectorCuenta.hidden = false;
  formAuth.hidden = false;
  confirmacionVinculo.hidden = true;
}

function mostrarConfirmacion(session) {
  sesionAutenticada = session;
  selectorCuenta.hidden = true;
  formAuth.hidden = true;
  confirmacionVinculo.hidden = false;
  document.getElementById('detalle-confirmacion').textContent = `${invitacionActual.nombre_restaurante} te invita a vincularte como domiciliario. Tu cuenta todavía no está vinculada; pulsa «Aceptar invitación» si quieres unirte.`;
  document.getElementById('cuenta-confirmacion').textContent = session.user?.email || '';
  mensajeInvitacion('Revisa la invitación antes de aceptarla.');
}

async function aceptarInvitacion() {
  if (!sesionAutenticada) return;
  const boton = document.getElementById('aceptar-vinculo');
  boton.disabled = true;
  try {
    const response = await fetch('/api/domiciliarios/aceptar-invitacion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sesionAutenticada.access_token}` },
      body: JSON.stringify({ token: tokenInvitacion })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'No se pudo aceptar la invitación.');
    confirmacionVinculo.hidden = true;
    document.getElementById('ir-panel-domiciliario').hidden = false;
    detalleInvitacion.textContent = `Ya aceptaste la invitación de ${data.restaurante}.`;
    mensajeInvitacion('Vinculación completada.');
    history.replaceState({}, '', location.pathname);
  } catch (error) {
    mensajeInvitacion(error.message || 'No se pudo aceptar la invitación. Inténtalo de nuevo.', true);
  } finally { boton.disabled = false; }
}

function cambiarModoCuenta(nuevoModoCrear) {
  crearCuenta = nuevoModoCrear;
  document.getElementById('modo-acceso').setAttribute('aria-pressed', String(!crearCuenta));
  document.getElementById('modo-crear').setAttribute('aria-pressed', String(crearCuenta));
  campoClave.autocomplete = crearCuenta ? 'new-password' : 'current-password';
  campoClave.minLength = crearCuenta ? 8 : 0;
  botonEnviar.textContent = crearCuenta ? 'Crear cuenta' : 'Iniciar sesión';
  mensajeInvitacion('');
}

function mostrarSalidaInvitacion(texto) {
  invitacionActual = null;
  selectorCuenta.hidden = true;
  formAuth.hidden = true;
  confirmacionVinculo.hidden = true;
  detalleInvitacion.textContent = texto;
  document.getElementById('ir-panel-domiciliario').hidden = false;
  mensajeInvitacion('Si ya tienes cuenta, abre tu panel. Si aún no estás vinculado, solicita una nueva invitación al restaurante.');
}

async function cargarInvitacion() {
  if (!/^[a-f0-9]{64}$/i.test(tokenInvitacion)) {
    mostrarSalidaInvitacion('El enlace no es válido o está incompleto.');
    return;
  }
  try {
    const response = await fetch(`/api/domiciliarios/invitaciones/${encodeURIComponent(tokenInvitacion)}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'El enlace venció o ya fue utilizado.');
    invitacionActual = { nombre: data.nombre, nombre_restaurante: data.restaurante };
    detalleInvitacion.textContent = `${data.nombre}, ${data.restaurante} te invita a trabajar como domiciliario. Inicia sesión o crea una cuenta para revisar la invitación.`;
    const { data: sesion } = await supabaseInvitacion.auth.getSession();
    if (sesion.session) mostrarConfirmacion(sesion.session);
    else mostrarFormularioCuenta();
  } catch (error) {
    mostrarSalidaInvitacion(error.message);
  }
}

document.getElementById('modo-acceso').addEventListener('click', () => cambiarModoCuenta(false));
document.getElementById('modo-crear').addEventListener('click', () => cambiarModoCuenta(true));

formAuth.addEventListener('submit', async event => {
  event.preventDefault();
  if (!invitacionActual) return;
  botonEnviar.disabled = true;
  try {
    const correo = campoCorreo.value.trim();
    const password = campoClave.value;
    if (crearCuenta) {
      const { data, error } = await supabaseInvitacion.auth.signUp({ email: correo, password });
      if (error) {
        if (error.code === 'user_already_exists' || error.message === 'User already registered') {
          cambiarModoCuenta(false);
          mensajeInvitacion('Ese correo ya tiene cuenta. Inicia sesión para aceptar la invitación.');
          return;
        }
        throw error;
      }
      if (data.session) {
        mostrarConfirmacion(data.session);
      } else {
        cambiarModoCuenta(false);
        mensajeInvitacion('Te enviaremos un correo para verificar la cuenta. Después regresa, inicia sesión y acepta la invitación.');
      }
    } else {
      const { data, error } = await supabaseInvitacion.auth.signInWithPassword({ email: correo, password });
      if (error) throw error;
      mostrarConfirmacion(data.session);
    }
  } catch (error) {
    mensajeInvitacion(crearCuenta ? 'No se pudo crear la cuenta. Revisa los datos e inténtalo de nuevo.' : 'No se pudo iniciar sesión. Verifica el correo y la contraseña.', true);
  } finally { botonEnviar.disabled = false; }
});

document.getElementById('aceptar-vinculo').addEventListener('click', aceptarInvitacion);
document.getElementById('salir-sin-aceptar').addEventListener('click', async () => {
  await supabaseInvitacion.auth.signOut();
  sesionAutenticada = null;
  mostrarFormularioCuenta();
  mensajeInvitacion('No aceptaste la invitación. Puedes iniciar sesión con otra cuenta o cerrar esta página.');
});

cargarInvitacion();
