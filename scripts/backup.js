'use strict';

const backup = require('../lib/backup');
const db = require('../lib/db');

const reason = process.argv[2] || 'cli-manual';
const meta = backup.createBackup(reason);
console.log('Backup created:', JSON.stringify(meta, null, 2));
db.closeDb();
