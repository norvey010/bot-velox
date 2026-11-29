const SUPABASE_URL = 'https://ozailviyimrjmebrilbp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96YWlsdml5aW1yam1lYnJpbGJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMTA5MTEsImV4cCI6MjEwMDY4NjkxMX0.rkWEtTGV4uFB_w62sC-vygZoLbfEgx_KKTSd9oS-5CM';
const supabaseInvitacion = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const tokenInvitacion = new URLSearchParams(location.search).get('token') || '';
const detalleInvitacion = document.getElementById('detalle-invitacion');
const estadoInvitacion = document.getElementById('estado');
const formCuenta = document.getElementById('form-cuenta');
const formAcceso = document.getElementById('form-acceso');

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
  formCuenta.hidden = true;
  formAcceso.hidden = true;
  document.getElementById('ir-panel-domiciliario').hidden = false;
  detalleInvitacion.textContent = `Ya estás vinculado con ${data.restaurante}. El restaurante recibirá tu confirmación.`;
  mensajeInvitacion('Vinculación completada.');
  history.replaceState({}, '', location.pathname);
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
    detalleInvitacion.textContent = `${data.nombre}, ${data.restaurante} te invita a vincularte como domiciliario. Usa tu cuenta de Velox o crea una para aceptar. El celular ${data.telefono} quedará como dato de contacto; la invitación no verifica el número por SMS.`;
    formCuenta.hidden = false;
    formAcceso.hidden = false;
  } catch (error) {
    detalleInvitacion.textContent = error.message;
  }
}

formCuenta.addEventListener('submit', async event => {
  event.preventDefault();
  const boton = document.getElementById('crear-cuenta');
  boton.disabled = true;
  try {
    const correo = document.getElementById('correo').value.trim();
    const password = document.getElementById('clave').value;
    const { data, error } = await supabaseInvitacion.auth.signUp({ email: correo, password });
    if (error) throw error;
    if (data.session) {
      await aceptarInvitacion(data.session);
    } else {
      document.getElementById('correo-acceso').value = correo;
      mensajeInvitacion('Revisa tu correo y confirma la cuenta. Después vuelve a este enlace e inicia sesión para aceptar.');
    }
  } catch (error) {
    mensajeInvitacion(error.message === 'User already registered' ? 'Ese correo ya tiene cuenta. Inicia sesión para aceptar.' : error.message, true);
  } finally { boton.disabled = false; }
});

formAcceso.addEventListener('submit', async event => {
  event.preventDefault();
  const boton = document.getElementById('aceptar-acceso');
  boton.disabled = true;
  try {
    const { data, error } = await supabaseInvitacion.auth.signInWithPassword({
      email: document.getElementById('correo-acceso').value.trim(),
      password: document.getElementById('clave-acceso').value
    });
    if (error) throw error;
    await aceptarInvitacion(data.session);
  } catch (error) {
    mensajeInvitacion(error.message || 'No se pudo aceptar la invitación.', true);
  } finally { boton.disabled = false; }
});

cargarInvitacion();
