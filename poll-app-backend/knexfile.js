module.exports = {
  development: {
    client: "sqlite3",
    connection: {
      filename: "./dev.sqlite3"   // database file created automatically
    },
    useNullAsDefault: true,
    migrations: {
      directory: "./migrations"
    }
  }
};
