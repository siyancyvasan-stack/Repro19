const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });
const fs = require('fs');

const fks = JSON.parse(fs.readFileSync('backend/scripts/db-fks.json', 'utf8'));
const cols = JSON.parse(fs.readFileSync('backend/scripts/db-cols.json', 'utf8'));

const targetTables = [
  'ActivityCorrectionRequest',
  'AgentActivity',
  'AgentProfile',
  'AgentRoutePlan',
  'AiActionProposal',
  'AiMessage',
  'AppConfig',
  'Attendance',
  'AttendanceBreak',
  'AuditLog',
  'BiometricCredential',
  'broadcast_messages',
  'broadcast_receipts',
  'ChatMessage',
  'ChatRead',
  'ContactAssignment',
  'DailyFuelPhoto',
  'DailyFuelRecord',
  'DeviceSession',
  'Dispatch',
  'EmailVerification',
  'EmergencyContact',
  'FactoryAttendance',
  'FactoryMember',
  'FileAsset',
  'FuelAuthorization',
  'FuelBudget',
  'FuelEntry',
  'FuelPhoto',
  'FuelQrEvidence',
  'FuelReceipt',
  'FuelReviewComment',
  'IdempotencyReceipt',
  'IdleAlert',
  'InventoryMovement',
  'Invoice',
  'InvoicePayment',
  'LocationPing',
  'MobileDevice',
  'Notification',
  'Order',
  'OrderItem',
  'PasskeyChallenge',
  'Product',
  'ProductionOrder',
  'ProductionTask',
  'Project',
  'ProjectMilestone',
  'ProjectTask',
  'RawMaterial',
  'RefreshToken',
  'RetailerDocument',
  'RouteStop',
  'SafetyEvent',
  'Shop',
  'ShopDocument',
  'ShopImage',
  'ShopVisit',
  'ShopVisitImage',
  'Tenant',
  'TenantRolePermission',
  'TenantSettings',
  'User',
  'Vehicle'
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function dryRun() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'srv345.hstgr.io',
    user: process.env.DB_USER || 'u692454198_reproutes',
    password: process.env.DB_PASSWORD || '5nG:;Lwqla',
    database: process.env.DB_NAME || 'u692454198_reproutes',
    port: process.env.DB_PORT || 3306,
    ssl: { rejectUnauthorized: false }
  });

  console.log('Connected.');

  // Find all tables and their text columns
  const [tables] = await conn.query('SHOW TABLES');
  const tableNames = tables.map(t => Object.values(t)[0]);

  // Set of all UUIDs found in the database
  const uuidSet = new Set();
  const tableColWithUuids = [];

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

  console.log(`Total unique UUIDs across entire database: ${uuidSet.size}`);
  console.log('Columns containing UUIDs:', tableColWithUuids);

  // Generate unique 10-digit numbers for all UUIDs
  // Sequential starting at 1000000001 or random?
  // Sequential 10-digit: 1000000001, 1000000002, ...
  // This guarantees absolutely no collisions and clean 10-digit IDs!
  const mapping = new Map();
  let counter = 1000000001n;
  for (const uuid of uuidSet) {
    mapping.set(uuid, counter.toString());
    counter++;
  }

  console.log('Sample mappings:');
  let sampleCount = 0;
  for (const [uuid, newId] of mapping.entries()) {
    console.log(`  ${uuid} -> ${newId}`);
    if (++sampleCount >= 5) break;
  }

  await conn.end();
}

dryRun().catch(err => {
  console.error(err);
  process.exit(1);
});
