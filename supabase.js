
const SUPABASE_URL = "https://ipdsjizubluntebgkwid.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_enfhk2Et0Qivbojb2LwWsQ_rRBlwKNz";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

window.supabaseClient
    .from("products")
    .select("*")
    .then(({ data, error }) => {
        if (error) {
            console.error("Database error:", error.message);
        } else {
            console.log("Database connected successfully!", data);
        }
    });
