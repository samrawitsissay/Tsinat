// import { createClient } from "@supabase/supabase-js";

// const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
// const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

// if (!supabaseUrl || !supabaseKey) {
//   throw new Error("Supabase environment variables are missing.");
// }

// export const supabase = createClient(supabaseUrl, supabaseKey);
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

console.log("SUPABASE URL:", supabaseUrl);

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Supabase environment variables are missing.");
}

export const supabase = createClient(supabaseUrl, supabaseKey);