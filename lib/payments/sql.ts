/**
 * The smallest SQL surface the payment code needs, implemented over the
 * `postgres` package (production) and PGlite (tests). Server only.
 */

export type SqlParam = string | number | boolean | Date | null;
export type SqlRow = Record<string, unknown>;

export interface SqlExecutor {
  query<T extends SqlRow = SqlRow>(text: string, params?: SqlParam[]): Promise<T[]>;
  /** Runs a script of one or more statements without parameters. */
  exec(script: string): Promise<void>;
}

export interface SqlClient extends SqlExecutor {
  transaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

type PgliteQueryable = {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec(script: string): Promise<unknown>;
};

export type PgliteLike = PgliteQueryable & {
  transaction<T>(work: (tx: PgliteQueryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

function fromPgliteQueryable(db: PgliteQueryable): SqlExecutor {
  return {
    async query<T extends SqlRow>(text: string, params: SqlParam[] = []) {
      return (await db.query(text, params)).rows as T[];
    },
    async exec(script) {
      await db.exec(script);
    },
  };
}

export function pgliteClient(db: PgliteLike): SqlClient {
  return {
    ...fromPgliteQueryable(db),
    transaction: (work) => db.transaction((tx) => work(fromPgliteQueryable(tx))),
    close: () => db.close(),
  };
}

type PostgresSql = import("postgres").Sql;
type PostgresUnsafe = Pick<PostgresSql, "unsafe">;

function fromPostgres(sql: PostgresUnsafe): SqlExecutor {
  return {
    async query<T extends SqlRow>(text: string, params: SqlParam[] = []) {
      return [...(await sql.unsafe(text, params as never[]))] as unknown as T[];
    },
    async exec(script) {
      await sql.unsafe(script);
    },
  };
}

/**
 * Connects on first use, so importing this never opens a socket. Prepared
 * statements are off so transaction-pooling proxies work.
 */
export function postgresClient(url: string, { max = 3 }: { max?: number } = {}): SqlClient {
  let connection: Promise<PostgresSql> | null = null;
  const connect = () =>
    (connection ??= import("postgres").then(({ default: postgres }) =>
      postgres(url, {
        max,
        prepare: false,
        idle_timeout: 20,
        connect_timeout: 10,
        onnotice: () => {},
      })
    ));
  return {
    query: async <T extends SqlRow>(text: string, params?: SqlParam[]) =>
      fromPostgres(await connect()).query<T>(text, params),
    exec: async (script) => fromPostgres(await connect()).exec(script),
    async transaction<T>(work: (tx: SqlExecutor) => Promise<T>) {
      const sql = await connect();
      return (await sql.begin((tx) => work(fromPostgres(tx)))) as T;
    },
    async close() {
      if (connection) await (await connection).end({ timeout: 5 });
      connection = null;
    },
  };
}
