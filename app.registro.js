// Configuración de conexión con Supabase (Variables públicas de tu proyecto)
const SUPABASE_URL = "https://ozailviyimrjmebrilbp.supabase.co"; // Reemplaza con tu URL de Supabase
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96YWlsdml5aW1yam1lYnJpbGJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMTA5MTEsImV4cCI6MjEwMDY4NjkxMX0.rkWEtTGV4uFB_w62sC-vygZoLbfEgx_KKTSd9oS-5CM"; // Reemplaza con tu anon key de Supabase

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

document.getElementById('form-registro').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const btn = document.getElementById('btnRegistrar');
  btn.disabled = true;
  btn.innerText = "Procesando registro...";

  // Capturar los valores del formulario
  const nombreRestaurante = document.getElementById('nombreRestaurante')?.value;
  const nombreEncargado = document.getElementById('nombreEncargado')?.value;
  const telefono = document.getElementById('telefono')?.value;
  const email = document.getElementById('email')?.value;
  const password = document.getElementById('password')?.value;
  const plan = document.getElementById('plan')?.value;

  // Generar slug único combinando el nombre y el tiempo actual
const slug = (nombreRestaurante
  ? nombreRestaurante.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\w-]+/g, '')
  : 'restaurante') + '-' + Date.now();

  try {
    const perfil={nombre_restaurante:nombreRestaurante.trim(),nombre_encargado:nombreEncargado.trim(),telefono:telefono.trim(),plan_seleccionado:plan};
    if(!perfil.nombre_restaurante||!perfil.nombre_encargado||!perfil.telefono||!['prueba','mensual','anual'].includes(plan)) throw new Error('Datos incompletos');
    const {data:authData,error:authError}=await supabaseClient.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:new URL('/login.html',window.location.origin).href,data:{velox_registro:perfil}}});
    if(authError) throw authError;
    if(!authData.session){
      alert("Revisa tu correo para confirmar tu cuenta y luego inicia sesión.");
      window.location.href='login.html';
      return;
    }
    window.location.href='dashboard.html';
  } catch (err) {
    console.error("Error durante el registro:", err);
    alert(err.code === "user_already_exists" ? "Ese correo ya está registrado. Entra por Iniciar sesión." : "No pudimos completar el registro. Revisa el correo y la contraseña e inténtalo de nuevo.");
    if (btn) {
      btn.disabled = false;
      btn.innerText = "Crear Cuenta y Continuar";
    }
  }
  });
 function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const eyeOpenIcon = document.getElementById('icon-eye-open');
    const eyeClosedIcon = document.getElementById('icon-eye-closed');
    
    if (passwordInput.type === 'password') {
        // Cambiar el tipo de input a 'text' para mostrar la contraseña
        passwordInput.type = 'text';
        // Mostrar ícono de ojo cerrado, ocultar el abierto
        eyeOpenIcon.style.display = 'none';
        eyeClosedIcon.style.display = 'block';
    } else {
        // Cambiar el tipo de input a 'password' para ocultar la contraseña
        passwordInput.type = 'password';
        // Mostrar ícono de ojo abierto, ocultar el cerrado
        eyeOpenIcon.style.display = 'block';
        eyeClosedIcon.style.display = 'none';
    }
}