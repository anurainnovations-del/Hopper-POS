require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
(async () => {
  try {
    const { data, error } = await supabase.from('profiles').select('id, role, full_name');
    if (error) {
      console.error('Error fetching profiles:', error);
    } else {
      console.log('profiles data:', JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.error('Exception:', err);
  }
})();
