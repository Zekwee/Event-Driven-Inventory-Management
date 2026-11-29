async function fetchSupplyList(resource, validRow, { env = process.env, request = fetch } = {}) {
  if (!env.SUPPLY_API_BASE_URL || !env.SUPPLY_API_KEY) throw new Error('Configure SUPPLY_API_BASE_URL and SUPPLY_API_KEY on the Inventory server.');
  const base = new URL(env.SUPPLY_API_BASE_URL);
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) throw new Error('SUPPLY_API_BASE_URL must be an HTTPS origin.');
  let response;
  try {
    response = await request(new URL(`/api/integration/${resource}`, base), {
      headers: { Authorization: `Bearer ${env.SUPPLY_API_KEY}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000), redirect: 'error'
    });
  } catch { throw new Error('Supply could not be reached. Please retry.'); }
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403
    ? 'Supply denied access. Ask an administrator to check the integration key.'
    : 'Supply is temporarily unavailable. Please retry.');
  let payload;
  try { payload = await response.json(); } catch { throw new Error('Supply returned an invalid response.'); }
  if (!payload || !Array.isArray(payload.data) || payload.data.some(row => !validRow(row))) throw new Error(`Supply returned an invalid ${resource === 'suppliers' ? 'supplier' : 'orders'} list.`);
  return payload;
}

export const fetchSupplySuppliers = options => fetchSupplyList('suppliers', row => row && Number.isInteger(row.id) && typeof row.name === 'string', options);
export const fetchSupplyOrders = options => fetchSupplyList('orders', row => row && Number.isInteger(row.id) && typeof row.orderNumber === 'string' && Array.isArray(row.items), options);
