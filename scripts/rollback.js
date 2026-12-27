'use strict';

const backup = require('../lib/backup');
const db = require('../lib/db');

const target = process.argv[2] || null;
const result = backup.rollbackToBackup(target);
console.log('Rollback completed:', JSON.stringify(result, null, 2));
db.closeDb();
