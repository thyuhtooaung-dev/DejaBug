import { defineConfig } from 'drizzle-kit';

try {
  process.loadEnvFile();
} catch {
  // No local .env file (e.g., CI injects env vars directly).
}

const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  schema: './src/database/models/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
      }
    : {
        host: process.env.DB_HOST ?? 'localhost',
        port: Number(process.env.DB_PORT ?? 5433),
        user: process.env.DB_USER ?? 'postgres',
        password: process.env.DB_PASSWORD ?? 'password123',
        database: process.env.DB_NAME ?? 'dejabug',
        ssl: process.env.DB_SSL === 'true',
      },
});
