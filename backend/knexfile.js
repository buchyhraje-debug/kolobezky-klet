const path = require('path');

module.exports = {
  development: {
    client: 'sqlite3',
    connection: {
      filename: path.join(__dirname, 'kolobezky_krumlov.db')
    },
    useNullAsDefault: true,
    pool: {
      min: 2,
      max: 10,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      idleTimeoutMillis: 30000,
      afterCreate: (conn, cb) => {
        // Zvýšení timeoutu pro uzamčenou databázi (řeší SQLITE_BUSY při souběžném zápisu)
        conn.run('PRAGMA busy_timeout = 5000;', () => {
            if (process.env.DB_ENCRYPTION_KEY) {
                conn.run(`PRAGMA key = '${process.env.DB_ENCRYPTION_KEY}';`, () => {
                    conn.run('PRAGMA journal_mode = WAL;', cb); // WAL mód výrazně zrychlí souběžný zápis
                });
            } else {
                conn.run('PRAGMA journal_mode = WAL;', cb);
            }
        });
      }
    },
    migrations: {
      directory: path.join(__dirname, 'db', 'migrations')
    },
    seeds: {
      directory: path.join(__dirname, 'db', 'seeds')
    }
  }
};