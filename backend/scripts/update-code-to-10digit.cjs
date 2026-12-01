const fs = require('fs');
const path = require('path');

function getRelativeImport(filePath) {
  const libIdPath = path.resolve('backend/src/lib/id.js');
  let rel = path.relative(path.dirname(filePath), libIdPath).replace(/\\/g, '/');
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}

function walkDir(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      walkDir(fullPath, fileList);
    } else if (file.endsWith('.js')) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const allFiles = walkDir(path.resolve('backend/src'));

let filesModified = 0;

for (const filePath of allFiles) {
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  const relIdPath = getRelativeImport(filePath);

  // 1. Replace single import of randomUUID
  // e.g. import { randomUUID } from 'node:crypto'; or 'crypto';
  content = content.replace(/import\s*\{\s*randomUUID\s*\}\s*from\s*['"](?:node:)?crypto['"];?/g, `import { randomUUID } from '${relIdPath}';`);

  // 2. Multi-import containing randomUUID
  // e.g. import { createHash, randomUUID } from 'node:crypto';
  content = content.replace(/import\s*\{([^}]+)\}\s*from\s*['"](?:node:)?crypto['"];?/g, (match, importsStr) => {
    const parts = importsStr.split(',').map(s => s.trim());
    if (parts.includes('randomUUID')) {
      const remaining = parts.filter(p => p !== 'randomUUID');
      if (remaining.length === 0) {
        return `import { randomUUID } from '${relIdPath}';`;
      }
      return `import { ${remaining.join(', ')} } from 'node:crypto';\nimport { randomUUID } from '${relIdPath}';`;
    }
    return match;
  });

  // 3. Fix specific files
  if (filePath.endsWith('mobile-biometric.routes.js')) {
    content = content.replace("deviceId: z.string().uuid('deviceId must be a UUID')", "deviceId: z.string().min(1, 'deviceId is required')");
  }

  if (filePath.endsWith('auth.service.js')) {
    // line 33: VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?)
    content = content.replace(
      /VALUES\s*\(\s*UUID\(\)\s*,\s*\?,\s*\?,\s*\?,\s*\?,\s*\?,\s*\?,\s*\?,\s*\?\)/g,
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    // Add randomUUID() to the array in line 34: [user.id, tokenHash, expiresAt, ...
    content = content.replace(
      /\[user\.id,\s*tokenHash,\s*expiresAt,\s*familyId/g,
      '[randomUUID(), user.id, tokenHash, expiresAt, familyId'
    );
    // line 226: VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?)
    content = content.replace(
      /\[stored\.userId,\s*nextHash,\s*expiresAt,\s*stored\.familyId/g,
      '[randomUUID(), stored.userId, nextHash, expiresAt, stored.familyId'
    );
  }

  if (filePath.endsWith('broadcast.routes.js')) {
    // line 86: const values = agents.map(a => `(UUID(), '${tenantId}', '${messageId}', '${a.id}')`).join(',');
    content = content.replace(
      /agents\.map\(a => `\(UUID\(\),\s*'\${tenantId}',\s*'\${messageId}',\s*'\${a\.id}'\)`\)/g,
      "agents.map(a => `('${randomUUID()}', '${tenantId}', '${messageId}', '${a.id}')`)"
    );
  }

  if (filePath.endsWith('factory.routes.js')) {
    // Line 952: InventoryMovement missing id param
    content = content.replace(
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',\n            [tenantId, product.id",
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())',\n            [randomUUID(), tenantId, product.id"
    );
    // Line 959: Notification missing id params
    content = content.replace(
      "VALUES (?, ?, ?, ?, ?, NOW()), (UUID(), ?, NULL, ?, ?, ?, NOW())',\n            [\n                tenantId, salesperson.id",
      "VALUES (?, ?, ?, ?, ?, ?, NOW()), (?, ?, NULL, ?, ?, ?, NOW())',\n            [\n                randomUUID(), tenantId, salesperson.id"
    );
    content = content.replace(
      "tenantId, 'DISPATCH_STARTED', 'Dispatch started', `${dId} assigned to ${salesperson.name}`",
      "randomUUID(), tenantId, 'DISPATCH_STARTED', 'Dispatch started', `${dId} assigned to ${salesperson.name}`"
    );
  }

  if (filePath.endsWith('order.routes.js')) {
    // line 185: const values = recipients.map(r => `(UUID(), ...
    content = content.replace(
      /recipients\.map\(r => `\(UUID\(\),\s*'\${req\.auth\.tenantId}',\s*'\${r\.id}',\s*'NEW_ORDER'/g,
      "recipients.map(r => `('${randomUUID()}', '${req.auth.tenantId}', '${r.id}', 'NEW_ORDER'"
    );
  }

  if (filePath.endsWith('shop.routes.js')) {
    // line 63: const placeholders = recipients.map(() => '(UUID(), ?, ?, ?, ?, ?)').join(',');
    // const values = recipients.flatMap(r => [req.auth.tenantId, r.id, type, title, message]);
    content = content.replace(
      "const placeholders = recipients.map(() => '(UUID(), ?, ?, ?, ?, ?)').join(',');\n        const values = recipients.flatMap(r => [req.auth.tenantId, r.id, type, title, message]);",
      "const placeholders = recipients.map(() => '(?, ?, ?, ?, ?, ?)').join(',');\n        const values = recipients.flatMap(r => [randomUUID(), req.auth.tenantId, r.id, type, title, message]);"
    );
    // line 255: INSERT INTO Notification (id, tenantId, userId, type, title, message) VALUES (UUID(), ?, ?, ?, ?, ?)
    content = content.replace(
      "INSERT INTO Notification (id, tenantId, userId, type, title, message) VALUES (UUID(), ?, ?, ?, ?, ?)',\n                [req.auth.tenantId",
      "INSERT INTO Notification (id, tenantId, userId, type, title, message) VALUES (?, ?, ?, ?, ?, ?)',\n                [randomUUID(), req.auth.tenantId"
    );
  }

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    filesModified++;
    console.log(`Updated: ${path.relative(path.resolve('backend'), filePath)}`);
  }
}

console.log(`Total files modified: ${filesModified}`);
