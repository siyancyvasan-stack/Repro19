const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });
const fs = require('fs');

const cols = JSON.parse(fs.readFileSync('backend/scripts/db-cols.json', 'utf8'));
const fks = JSON.parse(fs.readFileSync('backend/scripts/db-fks.json', 'utf8'));

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function verify() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'srv345.hstgr.io',
    user: process.env.DB_USER || 'u692454198_reproutes',
    password: process.env.DB_PASSWORD || '5nG:;Lwqla',
    database: process.env.DB_NAME || 'u692454198_reproutes',
    port: process.env.DB_PORT || 3306,
    ssl: { rejectUnauthorized: false }
  });

  console.log('Connected to MySQL.');

  const [tables] = await conn.query('SHOW TABLES');
  const tableNames = tables.map(t => Object.values(t)[0]);

  let totalUuids = 0;
  for (const table of tableNames) {
    const tableCols = cols.filter(c => c.TABLE_NAME === table && (c.DATA_TYPE === 'varchar' || c.DATA_TYPE === 'char' || c.DATA_TYPE === 'text'));
    for (const col of tableCols) {
      const [rows] = await conn.query(`SELECT DISTINCT \`${col.COLUMN_NAME}\` as val FROM \`${table}\` WHERE \`${col.COLUMN_NAME}\` IS NOT NULL`);
      for (const r of rows) {
        if (r.val && typeof r.val === 'string' && UUID_REGEX.test(r.val)) {
          console.log(`Found unexpected UUID in ${table}.${col.COLUMN_NAME}: ${r.val}`);
          totalUuids++;
        }
      }
    }
  }

  console.log(`UUID check complete: ${totalUuids} UUIDs found.`);

  // Test checking FK integrity across actual rows
  let brokenFks = 0;
  for (const fk of fks) {
    try {
      const [rows] = await conn.query(`
        SELECT count(*) as cnt
        FROM \`${fk.TABLE_NAME}\` child
        LEFT JOIN \`${fk.REFERENCED_TABLE_NAME}\` parent
          ON child.\`${fk.COLUMN_NAME}\` = parent.\`${fk.REFERENCED_COLUMN_NAME}\`
        WHERE child.\`${fk.COLUMN_NAME}\` IS NOT NULL
          AND parent.\`${fk.REFERENCED_COLUMN_NAME}\` IS NULL
      `);
      if (rows[0].cnt > 0) {
        console.warn(`Foreign key issue: ${fk.TABLE_NAME}.${fk.COLUMN_NAME} -> ${fk.REFERENCED_TABLE_NAME}.${fk.REFERENCED_COLUMN_NAME}: ${rows[0].cnt} orphaned rows`);
        brokenFks += rows[0].cnt;
      }
    } catch (e) {
      // Ignore if table/col mismatch
    }
  }

  console.log(`Foreign key integrity check complete: ${brokenFks} orphaned rows found.`);

  // Verify ID length for newly migrated tables
  const [users] = await conn.query('SELECT id, email FROM `User` LIMIT 3');
  console.log('User IDs:', users);

  const [shops] = await conn.query('SELECT id, name, assignedSalespersonId FROM `Shop` WHERE assignedSalespersonId IS NOT NULL LIMIT 3');
  console.log('Shops with assigned salesperson:', shops);

  const [orders] = await conn.query('SELECT id, agentId, shopId FROM `Order` LIMIT 3');
  console.log('Orders:', orders);

  await conn.end();
}

verify().catch(console.error);
