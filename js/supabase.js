const WikiDB = window.supabase.createClient(
    WikiConfig.supabaseUrl,
    WikiConfig.supabaseKey,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);