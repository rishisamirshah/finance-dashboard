import https from 'https';
import fs from 'fs';
import path from 'path';

const TELLER_BASE = 'api.teller.io';

function getCerts() {
  const certPath = path.resolve(process.env.TELLER_CERT_PATH || './certs/certificate.pem');
  const keyPath = path.resolve(process.env.TELLER_KEY_PATH || './certs/private_key.pem');
  return {
    cert: fs.readFileSync(certPath),
    key: fs.readFileSync(keyPath),
  };
}

function tellerFetch<T>(endpoint: string, accessToken: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const { cert, key } = getCerts();
    const auth = Buffer.from(`${accessToken}:`).toString('base64');

    const req = https.request(
      {
        hostname: TELLER_BASE,
        path: endpoint,
        method: 'GET',
        cert,
        key,
        headers: {
          'Authorization': `Basic ${auth}`,
          'Accept': 'application/json',
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 400) {
            reject(new Error(`Teller API ${res.statusCode}: ${data}`));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error(`Failed to parse Teller response: ${data}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.end();
  });
}

export interface TellerAccount {
  id: string;
  enrollment_id: string;
  name: string;
  type: string;
  subtype: string;
  currency: string;
  last_four: string;
  status: string;
  institution: { id: string; name: string };
  links: Record<string, string>;
}

export interface TellerTransaction {
  id: string;
  account_id: string;
  amount: string;
  date: string;
  description: string;
  status: string;
  type: string;
  running_balance: string | null;
  details: {
    processing_status: string;
    category: string;
    counterparty: { name: string | null; type: string | null };
  };
}

export interface TellerBalance {
  account_id: string;
  ledger: string | null;
  available: string | null;
}

export async function getAccounts(accessToken: string): Promise<TellerAccount[]> {
  return tellerFetch('/accounts', accessToken);
}

export async function getBalances(accessToken: string, accountId: string): Promise<TellerBalance> {
  return tellerFetch(`/accounts/${accountId}/balances`, accessToken);
}

export async function getTransactions(accessToken: string, accountId: string): Promise<TellerTransaction[]> {
  return tellerFetch(`/accounts/${accountId}/transactions`, accessToken);
}

/**
 * Fetch ALL transactions for an account by paginating through Teller's cursor-based API.
 * Uses from_id + count to walk backwards through the full history.
 */
function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Fetch ALL transactions for an account by paginating through Teller's cursor-based API.
 * Uses from_id + count to walk backwards through the full history.
 */
export async function getAllTransactions(
  accessToken: string,
  accountId: string,
  startDate?: string
): Promise<TellerTransaction[]> {
  const all: TellerTransaction[] = [];
  let fromId: string | undefined;

  while (true) {
    const params = new URLSearchParams();
    params.set('count', '250');
    if (startDate) params.set('start_date', startDate);
    if (fromId) params.set('from_id', fromId);

    const batch = await tellerFetch<TellerTransaction[]>(
      `/accounts/${accountId}/transactions?${params.toString()}`,
      accessToken
    );

    if (batch.length === 0) break;
    all.push(...batch);
    fromId = batch[batch.length - 1].id;

    // If we got fewer than requested, we've reached the end
    if (batch.length < 250) break;

    // Rate limit: wait between pages to avoid 429s
    await sleep(500);
  }

  return all;
}
