const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'srv345.hstgr.io',
    user: process.env.DB_USER || 'u692454198_reproutes',
    password: process.env.DB_PASSWORD || '5nG:;Lwqla',
    database: process.env.DB_NAME || 'u692454198_reproutes',
    port: process.env.DB_PORT || 3306,
    ssl: { rejectUnauthorized: false }
  });

  console.log('Connected to MySQL successfully.');

  // Check Foreign Key constraints in the schema
  const [fks] = await conn.query(`
    SELECT 
      TABLE_NAME, 
      COLUMN_NAME, 
      CONSTRAINT_NAME, 
      REFERENCED_TABLE_NAME, 
      REFERENCED_COLUMN_NAME
    FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = 'u692454198_reproutes'
      AND REFERENCED_TABLE_NAME IS NOT NULL
  `);
  console.log(`Found ${fks.length} foreign key relationships.`);

  // Sample ID from User, Tenant, Shop, etc.
  const [userSample] = await conn.query(`SELECT id FROM User LIMIT 3`);
  console.log('Sample User IDs:', userSample);

  const [tenantSample] = await conn.query(`SELECT id FROM Tenant LIMIT 3`);
  console.log('Sample Tenant IDs:', tenantSample);

  await conn.end();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
