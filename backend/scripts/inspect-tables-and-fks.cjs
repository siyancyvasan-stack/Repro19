const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });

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

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'srv345.hstgr.io',
    user: process.env.DB_USER || 'u692454198_reproutes',
    password: process.env.DB_PASSWORD || '5nG:;Lwqla',
    database: process.env.DB_NAME || 'u692454198_reproutes',
    port: process.env.DB_PORT || 3306,
    ssl: { rejectUnauthorized: false }
  });

  console.log('Connected.');

  // Check columns of primary key for each table
  const [pks] = await conn.query(`
    SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = 'u692454198_reproutes'
      AND COLUMN_KEY = 'PRI'
  `);

  console.log(`Primary keys found: ${pks.length}`);

  // Check row counts for target tables
  const counts = {};
  for (const tbl of targetTables) {
    try {
      const [[{ cnt }]] = await conn.query(`SELECT COUNT(*) as cnt FROM \`${tbl}\``);
      counts[tbl] = cnt;
    } catch (e) {
      counts[tbl] = `ERROR: ${e.message}`;
    }
  }

  console.log('Row counts:');
  for (const [tbl, cnt] of Object.entries(counts)) {
    if (cnt !== 0) {
      console.log(`  ${tbl}: ${cnt}`);
    }
  }

  await conn.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
