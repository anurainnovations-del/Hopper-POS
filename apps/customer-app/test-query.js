require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
(async () => {
  const { data } = await supabase.from('stores').select('*').limit(2);
  console.log(JSON.stringify(data, null, 2));
})();
