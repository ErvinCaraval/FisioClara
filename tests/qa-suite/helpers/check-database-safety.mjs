import { validarEntornoQa } from "./database-safety.js";

const defaultDatabaseUrl = "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
const databaseUrl = process.env.DATABASE_URL || defaultDatabaseUrl;
const migrationDatabaseUrl = process.env.DATABASE_MIGRATIONS_URL || databaseUrl;

validarEntornoQa(databaseUrl, migrationDatabaseUrl);
