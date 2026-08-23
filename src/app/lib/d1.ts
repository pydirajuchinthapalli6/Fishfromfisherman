// Interface for Cloudflare D1 binding
export interface D1DatabaseBinding {
  prepare: (query: string) => {
    bind: (...args: any[]) => {
      all: <T = any>() => Promise<{ results: T[] }>;
      first: <T = any>() => Promise<T | null>;
      run: () => Promise<{ success: boolean; meta: any }>;
    };
    all: <T = any>() => Promise<{ results: T[] }>;
    first: <T = any>() => Promise<T | null>;
    run: () => Promise<{ success: boolean; meta: any }>;
  };
  batch: (statements: any[]) => Promise<any[]>;
}

class CloudflareD1HttpClient implements D1DatabaseBinding {
  private accountId: string;
  private apiToken: string;
  private dbId: string;

  constructor(accountId: string, apiToken: string, dbId: string) {
    this.accountId = accountId;
    this.apiToken = apiToken;
    this.dbId = dbId;
  }

  private async executeQuery<T = any>(sql: string, params: any[] = []): Promise<{ results: T[]; success: boolean; meta: any }> {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${this.accountId}/d1/database/${this.dbId}/query`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sql, params }),
          cache: 'no-store',
        }
      );
      const data = await res.json();
      if (!data.success) {
        console.error("[D1 REST Error]", data.errors);
        throw new Error(`D1 REST query failed: ${JSON.stringify(data.errors)}`);
      }
      const resultObj = data.result?.[0] || { results: [], success: true, meta: {} };
      return {
        results: resultObj.results || [],
        success: resultObj.success !== false,
        meta: resultObj.meta || {},
      };
    } catch (err) {
      console.error("[D1 REST Client Fetch Error]:", err);
      throw err;
    }
  }

  prepare(query: string) {
    const self = this;
    const createExec = (params: any[] = []) => ({
      async all<T = any>() {
        const res = await self.executeQuery<T>(query, params);
        return { results: res.results };
      },
      async first<T = any>() {
        const res = await self.executeQuery<T>(query, params);
        return res.results[0] || null;
      },
      async run() {
        const res = await self.executeQuery(query, params);
        return { success: res.success, meta: res.meta };
      },
    });

    return {
      bind: (...args: any[]) => createExec(args),
      ...createExec([]),
    };
  }

  async batch(statements: any[]) {
    const results = [];
    for (const stmt of statements) {
      results.push(await stmt.run());
    }
    return results;
  }
}

let restClientInstance: CloudflareD1HttpClient | null = null;

export function getD1Binding(): D1DatabaseBinding | null {
  try {
    if (typeof process !== 'undefined' && (process.env as any).DB) {
      return (process.env as any).DB as D1DatabaseBinding;
    }

    try {
      const moduleName = '@opennextjs/cloudflare';
      const dynamicRequire = typeof eval !== 'undefined' ? eval('require') : null;
      if (dynamicRequire) {
        const { getRequestContext } = dynamicRequire(moduleName);
        const ctx = getRequestContext?.();
        if (ctx?.env?.DB) {
          return ctx.env.DB as D1DatabaseBinding;
        }
      }
    } catch (_) {}

    if (typeof process !== 'undefined') {
      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
      const apiToken = process.env.CLOUDFLARE_API_TOKEN;
      const dbId = process.env.CLOUDFLARE_D1_DATABASE_ID;

      if (accountId && apiToken && dbId && !apiToken.includes('your_')) {
        if (!restClientInstance) {
          restClientInstance = new CloudflareD1HttpClient(accountId, apiToken, dbId);
        }
        return restClientInstance;
      }
    }
  } catch (err) {
    console.warn("[Cloudflare D1] Context binding lookup failed.");
  }

  return null;
}
