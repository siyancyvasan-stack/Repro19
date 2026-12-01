const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });
const fs = require('fs');

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'srv345.hstgr.io',
    user: process.env.DB_USER || 'u692454198_reproutes',
    password: process.env.DB_PASSWORD || '5nG:;Lwqla',
    database: process.env.DB_NAME || 'u692454198_reproutes',
    port: process.env.DB_PORT || 3306,
    ssl: { rejectUnauthorized: false }
  });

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

  fs.writeFileSync('backend/scripts/db-fks.json', JSON.stringify(fks, null, 2));
  console.log(`Saved ${fks.length} foreign keys to backend/scripts/db-fks.json`);

  // Let's also check all columns in each table
  const [cols] = await conn.query(`
    SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, COLUMN_TYPE, COLUMN_KEY
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = 'u692454198_reproutes'
  `);
  fs.writeFileSync('backend/scripts/db-cols.json', JSON.stringify(cols, null, 2));
  console.log(`Saved ${cols.length} columns to backend/scripts/db-cols.json`);

  await conn.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
