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
let crearCuenta = false;

function mensajeInvitacion(texto, error = false) {
  estadoInvitacion.textContent = texto;
  estadoInvitacion.style.color = error ? '#9b2f20' : '#6b5b51';
}

async function aceptarInvitacion(session) {
  const response = await fetch('/api/domiciliarios/aceptar-invitacion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ token: tokenInvitacion })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo aceptar la invitación.');
  formAuth.hidden = true;
  selectorCuenta.hidden = true;
  document.getElementById('ir-panel-domiciliario').hidden = false;
  detalleInvitacion.textContent = `Ya estás vinculado con ${data.restaurante}. El restaurante recibirá tu confirmación.`;
  mensajeInvitacion('Vinculación completada.');
  history.replaceState({}, '', location.pathname);
}

function cambiarModoCuenta(nuevoModoCrear) {
  crearCuenta = nuevoModoCrear;
  document.getElementById('modo-acceso').setAttribute('aria-pressed', String(!crearCuenta));
  document.getElementById('modo-crear').setAttribute('aria-pressed', String(crearCuenta));
  campoClave.autocomplete = crearCuenta ? 'new-password' : 'current-password';
  campoClave.minLength = crearCuenta ? 8 : 0;
  botonEnviar.textContent = crearCuenta ? 'Crear cuenta y aceptar invitación' : 'Entrar y aceptar invitación';
  mensajeInvitacion('');
}

async function cargarInvitacion() {
  if (!/^[a-f0-9]{64}$/i.test(tokenInvitacion)) {
    detalleInvitacion.textContent = 'El enlace no es válido o está incompleto.';
    return;
  }
  try {
    const response = await fetch(`/api/domiciliarios/invitaciones/${encodeURIComponent(tokenInvitacion)}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'El enlace venció o ya fue utilizado.');
    detalleInvitacion.textContent = `${data.nombre}, ${data.restaurante} te invita a trabajar como domiciliario. Inicia sesión con tu cuenta de Velox o crea una para aceptar la invitación.`;
    selectorCuenta.hidden = false;
    formAuth.hidden = false;
  } catch (error) {
    detalleInvitacion.textContent = error.message;
  }
}

document.getElementById('modo-acceso').addEventListener('click', () => cambiarModoCuenta(false));
document.getElementById('modo-crear').addEventListener('click', () => cambiarModoCuenta(true));

formAuth.addEventListener('submit', async event => {
  event.preventDefault();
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
        await aceptarInvitacion(data.session);
      } else {
        cambiarModoCuenta(false);
        mensajeInvitacion('Revisa tu correo para confirmar la cuenta. Después vuelve a esta invitación e inicia sesión para aceptarla.');
      }
    } else {
      const { data, error } = await supabaseInvitacion.auth.signInWithPassword({ email: correo, password });
      if (error) throw error;
      await aceptarInvitacion(data.session);
    }
  } catch (error) {
    mensajeInvitacion(crearCuenta ? 'No se pudo crear la cuenta. Revisa los datos e inténtalo de nuevo.' : 'No se pudo iniciar sesión. Verifica el correo y la contraseña.', true);
  } finally { botonEnviar.disabled = false; }
});

cargarInvitacion();
