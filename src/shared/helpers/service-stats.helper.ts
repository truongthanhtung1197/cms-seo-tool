import { OrderDetail } from 'src/order-detail/entities/order-detail.entity';
import { Service } from 'src/service/entities/service.entity';
import { EntityManager } from 'typeorm';

/**
 * Recalculate avg_rating for a service based on reviews linked to orders containing it
 */
export async function updateServiceAvgRating(
  serviceId: number,
  manager: EntityManager,
): Promise<void> {
  const result = await manager.query(
    `
    SELECT ROUND(AVG(ur.rating), 2) AS avgRating
    FROM user_reviews ur
    INNER JOIN order_details od ON od.order_id = ur.order_id
    WHERE od.service_id = ?
      AND ur.deleted_at IS NULL
      AND od.deleted_at IS NULL
    `,
    [serviceId],
  );

  const avgRating = result?.[0]?.avgRating
    ? parseFloat(result[0].avgRating)
    : null;

  await manager.update(Service, serviceId, { avgRating: avgRating as any });
}

/**
 * Increment sold_count by 1 for a service
 */
export async function incrementServiceSoldCount(
  serviceId: number,
  manager: EntityManager,
): Promise<void> {
  await manager.increment(Service, { id: serviceId }, 'soldCount', 1);
}

/**
 * Get all service IDs from an order's details
 */
async function getServiceIdsFromOrder(
  orderId: number,
  manager: EntityManager,
): Promise<number[]> {
  const orderDetails = await manager.find(OrderDetail, {
    where: { orderId },
    select: ['serviceId'],
  });
  return [...new Set(orderDetails.map((od) => od.serviceId))];
}

/**
 * Increment sold_count for all services in an order (call when order is completed)
 */
export async function incrementSoldCountForOrder(
  orderId: number,
  manager: EntityManager,
): Promise<void> {
  const serviceIds = await getServiceIdsFromOrder(orderId, manager);
  for (const serviceId of serviceIds) {
    await incrementServiceSoldCount(serviceId, manager);
  }
}

/**
 * Update avg_rating for all services in an order (call when a review is created/updated/deleted)
 */
export async function updateAvgRatingForOrder(
  orderId: number,
  manager: EntityManager,
): Promise<void> {
  const serviceIds = await getServiceIdsFromOrder(orderId, manager);
  for (const serviceId of serviceIds) {
    await updateServiceAvgRating(serviceId, manager);
  }
}
