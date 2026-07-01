require("dotenv").config();

module.exports = {
  development: {
    client: "sqlite3",
    connection: {
      filename: process.env.DB_PATH || "./database.sqlite3",
    },
    useNullAsDefault: true,
    migrations: {
      directory: "./migrations",
    },
    seeds: {
      directory: "./seeds",
    },
  },

  production: {
    client: "sqlite3",
    connection: {
      filename: process.env.DB_PATH || "./database.sqlite3",
    },
    useNullAsDefault: true,
    migrations: {
      directory: "./migrations",
    },
    seeds: {
      directory: "./seeds",
    },
    pool: {
      min: 1,
      max: 1, // sqlite3 doesn't handle concurrent writers well; keep pool small
    },
  },
};
