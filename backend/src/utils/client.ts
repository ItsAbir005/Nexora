import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import config from '../config/config.js';
import { shouldUseSeparateSystemDatabase } from './systemDatabaseConfig.js';

declare global {
    var prisma: PrismaClient | undefined;
    var systemPrisma: PrismaClient | undefined;
}

neonConfig.webSocketConstructor = ws;

const useSeparateSystemDatabase = shouldUseSeparateSystemDatabase(
    config.db.url,
    config.db.systemUrl,
    config.rls.enforced,
);

const createClient = (connectionString: string) => new PrismaClient({
    adapter: new PrismaNeon({ connectionString }),
    log: config.env === 'development' ? ['query', 'info', 'warn', 'error'] : ['error', 'warn'],
});

// DATABASE_URL is the ordinary application role. Once RLS is enabled, this
// role must not own tenant tables and must not have BYPASSRLS.
const prisma = global.prisma || createClient(config.db.url!);

if (config.env !== 'production') {
    global.prisma = prisma;
}

// Public authentication lookups, tenant-registry enumeration, Stripe webhook
// resolution, and EventLog maintenance need narrowly granted system access.
// Before RLS is enabled, local development may reuse the app client. Enforced
// RLS requires an explicitly configured, separate system connection.
const systemPrisma = useSeparateSystemDatabase
    ? (global.systemPrisma || createClient(config.db.systemUrl!))
    : prisma;

if (config.env !== 'production' && useSeparateSystemDatabase) {
    global.systemPrisma = systemPrisma;
}

export { systemPrisma };
export default prisma;
