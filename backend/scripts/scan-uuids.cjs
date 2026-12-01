const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });
const fs = require('fs');

const fks = JSON.parse(fs.readFileSync('backend/scripts/db-fks.json', 'utf8'));
const cols = JSON.parse(fs.readFileSync('backend/scripts/db-cols.json', 'utf8'));

// UUID regex: 8-4-4-4-12 hex characters
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'srv345.hstgr.io',
    user: process.env.DB_USER || 'u692454198_reproutes',
    password: process.env.DB_PASSWORD || '5nG:;Lwqla',
    database: process.env.DB_NAME || 'u692454198_reproutes',
    port: process.env.DB_PORT || 3306,
    ssl: { rejectUnauthorized: false }
  });

  // Get list of tables
  const [tables] = await conn.query('SHOW TABLES');
  const tableNames = tables.map(t => Object.values(t)[0]);

  const uuidCounts = {};
  const allUniqueUuids = new Set();

  for (const table of tableNames) {
    const tableCols = cols.filter(c => c.TABLE_NAME === table && (c.DATA_TYPE === 'varchar' || c.DATA_TYPE === 'char'));
    for (const col of tableCols) {
      const colName = col.COLUMN_NAME;
      try {
        const [rows] = await conn.query(`SELECT DISTINCT \`${colName}\` as val FROM \`${table}\` WHERE \`${colName}\` IS NOT NULL`);
        let count = 0;
        for (const r of rows) {
          if (r.val && typeof r.val === 'string' && UUID_REGEX.test(r.val)) {
            count++;
            allUniqueUuids.add(r.val);
          }
        }
        if (count > 0) {
          uuidCounts[`${table}.${colName}`] = count;
        }
      } catch (err) {
        // Skip
      }
    }
  }

  console.log(`Found ${allUniqueUuids.size} unique UUID values across all tables.`);
  console.log('UUID distribution across columns:', uuidCounts);

  await conn.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
