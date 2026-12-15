import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

const logLevels: ('query' | 'error' | 'warn')[] = process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'];

const isWorker = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

// Prisma 7 reaches PostgreSQL only through a driver adapter. Keep the 5s connect timeout the
// Prisma 6 engine applied by default; the `pg` driver has none.
const adapterFor = (connectionString: string, max?: number) => new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 5_000,
    ...(max ? { max } : {}),
});

// Workers cannot reuse a socket across requests, so each request gets its own client over Hyperdrive.
const requestClients = new WeakMap<object, PrismaClient>();

function workerClient() {
    const { env, ctx } = getCloudflareContext();
    let client = requestClients.get(ctx);
    if (!client) {
        const { connectionString } = (env as unknown as { HYPERDRIVE: { connectionString: string } }).HYPERDRIVE;
        client = new PrismaClient({ adapter: adapterFor(connectionString, 1), log: logLevels });
        requestClients.set(ctx, client);
    }
    return client;
}

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

// Prisma 7 hands the URL to `pg`, which treats an empty string as "no connection string" and
// falls back to localhost with the OS user, so a missing URL has to fail instead of connecting
// to an unrelated database that Prisma 6 would have refused at construction time.
function databaseUrl(): string {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    return url;
}

function nodeClient() {
    globalForPrisma.prisma ??= new PrismaClient({
        adapter: adapterFor(databaseUrl()),
        log: logLevels,
    });
    return globalForPrisma.prisma;
}

// The client is created on first access, not at import: `next build` imports this module for
// prerendered routes, where no database connection is wanted or available.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
    get(_, property) {
        const client = isWorker ? workerClient() : nodeClient();
        const value = Reflect.get(client, property);
        return typeof value === 'function' ? value.bind(client) : value;
    },
});
