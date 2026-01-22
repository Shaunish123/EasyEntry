import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

const seedAdmin = async () => {
    const username = 'admin';
    const password = 'Admin@EasyEntry2026'; // <--- CHANGE THIS IMMEDIATELY after first login!
    
    // Password strength validation
    if (password.length < 12) {
        console.error('❌ ERROR: Password must be at least 12 characters long!');
        process.exit(1);
    }

    console.log(`🔒 Hashing password for user: ${username}...`);
    
    // 1. Hash the password (Salt rounds: 10)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 2. Insert into Database
    const { data, error } = await supabase
        .from('admins')
        .insert({ 
            username: username, 
            password_hash: hashedPassword 
        })
        .select();

    if (error) {
        console.error("❌ Error creating admin:", error.message);
    } else {
        console.log("✅ Admin created successfully!");
        console.log("-----------------------------------");
        console.log(`Username: ${username}`);
        console.log(`Password: ${password}`);
        console.log("-----------------------------------");
    }
};

seedAdmin();