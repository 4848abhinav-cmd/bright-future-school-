// Paste your Supabase Project URL and Publishable (or legacy anon) key here.
// Never put a service_role or secret key in browser code.
window.SUPABASE_URL = "https://lqllxjxisgipklqacihp.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_e5uW6Fc9nJoGnxAwwgqUVA_y-ZDoCNy";

if (window.supabase &&
    window.SUPABASE_URL.startsWith("https://") &&
    !window.SUPABASE_URL.includes("YOUR_") &&
    !window.SUPABASE_ANON_KEY.includes("YOUR_")) {
  window.schoolSupabase = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );
} else {
  window.schoolSupabase = null;
  console.warn("Supabase is not configured. Edit config.js with your project URL and publishable key.");
}
