import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !anonKey) return json({ error: "Server configuration is incomplete." }, 500);

    let body: { username?: unknown; password?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid request body." }, 400);
    }

    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[a-zA-Z0-9._-]{1,30}$/.test(username) || !password) {
      return json({ error: "Enter a valid username and password." }, 400);
    }

    // User accounts created by admin-user-management use this private,
    // non-deliverable email alias so staff can sign in with a username.
    const email = username + "@users.eanmarketing.invalid";
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error || !data.session) {
      // Do not reveal whether a username exists.
      return json({ error: "Invalid username or password." }, 401);
    }

    return json({ session: data.session });
  } catch {
    return json({ error: "Sign-in could not be completed. Please try again." }, 500);
  }
});
