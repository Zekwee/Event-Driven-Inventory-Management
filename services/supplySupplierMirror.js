import { Op } from 'sequelize';
import { Supplier } from '../models/index.js';
import { fetchSupplySuppliers } from './supplyClient.js';

// Local auto-increment IDs are positive. Negative IDs reserve a stable, separate
// namespace for Supply records so existing Product/PO foreign keys keep working.
export const localSupplyId = id => {
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483648) throw new Error('Invalid Supply supplier ID.');
  return -id;
};

export async function syncSupplySuppliers({ fetchSuppliers = fetchSupplySuppliers, supplierModel = Supplier } = {}) {
  const { data } = await fetchSuppliers();
  const ids = new Set();
  for (const row of data) {
    const id = localSupplyId(row.id);
    if (ids.has(id)) throw new Error('Supply returned duplicate supplier IDs.');
    ids.add(id);
  }
  for (const row of data) {
    const location = Array.isArray(row.locations) ? row.locations[0] : null;
    await supplierModel.upsert({
      id: localSupplyId(row.id),
      name: row.name,
      email: row.contactEmail || null,
      phone: row.contactPhone || null,
      contactPerson: row.contactPerson || null,
      address: location?.address1 || null,
      city: location?.city || null,
      country: location?.country || null,
      isActive: Boolean(row.active)
    });
  }
  // Keep historical references, but no longer offer removed records for new work.
  await supplierModel.update({ isActive: false }, {
    where: { id: ids.size ? { [Op.lt]: 0, [Op.notIn]: [...ids] } : { [Op.lt]: 0 } }
  });
  return data;
}
