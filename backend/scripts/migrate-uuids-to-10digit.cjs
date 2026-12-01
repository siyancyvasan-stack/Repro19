const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });
const fs = require('fs');

const cols = JSON.parse(fs.readFileSync('backend/scripts/db-cols.json', 'utf8'));

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function migrate() {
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

  const uuidSet = new Set();
  const tableColWithUuids = [];

  console.log('Scanning database for UUIDs...');
  for (const table of tableNames) {
    const tableCols = cols.filter(c => c.TABLE_NAME === table && (c.DATA_TYPE === 'varchar' || c.DATA_TYPE === 'char' || c.DATA_TYPE === 'text'));
    for (const col of tableCols) {
      const [rows] = await conn.query(`SELECT DISTINCT \`${col.COLUMN_NAME}\` as val FROM \`${table}\` WHERE \`${col.COLUMN_NAME}\` IS NOT NULL`);
      let hasUuids = false;
      for (const r of rows) {
        if (r.val && typeof r.val === 'string' && UUID_REGEX.test(r.val)) {
          uuidSet.add(r.val);
          hasUuids = true;
        }
      }
      if (hasUuids) {
        tableColWithUuids.push({ table, col: col.COLUMN_NAME });
      }
    }
  }

  console.log(`Found ${uuidSet.size} unique UUIDs across ${tableColWithUuids.length} columns.`);

  if (uuidSet.size === 0) {
    console.log('No UUIDs found to migrate.');
    await conn.end();
    return;
  }

  // Generate unique 10-digit IDs (1000000001 .. 1000000000 + N)
  const mapping = new Map();
  let counter = 1000000001n;
  for (const uuid of uuidSet) {
    mapping.set(uuid, counter.toString());
    counter++;
  }

  // Create temporary mapping table
  console.log('Creating temporary mapping table...');
  await conn.query('CREATE TEMPORARY TABLE IF NOT EXISTS `_uuid_migration_map` (`old_id` VARCHAR(64) PRIMARY KEY, `new_id` VARCHAR(64) NOT NULL)');
  await conn.query('TRUNCATE TABLE `_uuid_migration_map`');

  // Insert in batches
  const batchSize = 500;
  const entries = Array.from(mapping.entries());
  console.log(`Inserting ${entries.length} mapping entries...`);
  for (let i = 0; i < entries.length; i += batchSize) {
    const chunk = entries.slice(i, i + batchSize);
    const placeholders = chunk.map(() => '(?, ?)').join(',');
    const values = chunk.flatMap(([oldId, newId]) => [oldId, newId]);
    await conn.query(`INSERT INTO \`_uuid_migration_map\` (\`old_id\`, \`new_id\`) VALUES ${placeholders}`, values);
  }

  console.log('Disabling FOREIGN_KEY_CHECKS...');
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');

  console.log('Executing updates across all affected columns...');
  let totalUpdated = 0;
  for (const { table, col } of tableColWithUuids) {
    const [result] = await conn.query(`
      UPDATE \`${table}\` t
      JOIN \`_uuid_migration_map\` m ON t.\`${col}\` = m.old_id
      SET t.\`${col}\` = m.new_id
    `);
    console.log(`  Updated ${table}.${col}: ${result.affectedRows} rows changed`);
    totalUpdated += result.affectedRows;
  }

  console.log('Re-enabling FOREIGN_KEY_CHECKS...');
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  console.log(`Successfully updated ${totalUpdated} column values in total!`);

  // Verification step
  console.log('Verifying remaining UUIDs in database...');
  let remainingUuids = 0;
  for (const { table, col } of tableColWithUuids) {
    const [rows] = await conn.query(`
      SELECT count(*) as cnt FROM \`${table}\`
      WHERE \`${col}\` REGEXP '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    `);
    if (rows[0].cnt > 0) {
      console.error(`  Warning: ${table}.${col} still has ${rows[0].cnt} UUIDs!`);
      remainingUuids += rows[0].cnt;
    }
  }

  if (remainingUuids === 0) {
    console.log('VERIFICATION SUCCESSFUL: 0 UUIDs remaining in database!');
  } else {
    console.error(`VERIFICATION FAILED: ${remainingUuids} UUIDs still present.`);
  }

  // Sample data check
  const [sampleUsers] = await conn.query('SELECT id, email, role FROM `User` LIMIT 5');
  console.log('Sample Users after migration:', sampleUsers);

  const [sampleShops] = await conn.query('SELECT id, name, assignedSalespersonId FROM `Shop` LIMIT 5');
  console.log('Sample Shops after migration:', sampleShops);

  await conn.end();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
