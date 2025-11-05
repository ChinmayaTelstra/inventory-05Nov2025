// api/shared/events/listeners/inventory-event-listeners.ts
// Event listeners specific to inventory service

import { Message } from "node-nats-streaming";
import { CacheInvalidatedEvent, Listener, Logger, Subjects } from "@gmnsrv/common";
import { RedisResourceCache } from "@shared/cache/redisResourceCache";

export class InventoryCacheInvalidatedListener extends Listener<CacheInvalidatedEvent> {
  readonly subject = Subjects.CacheInvalidated;
  queueGroupName = "inventory-cache-service";

  constructor(
    client: any,
    private redisCache: RedisResourceCache,
  ) {
    super(client);
  }

  async onMessage(data: CacheInvalidatedEvent["data"], msg: Message) {
    const comingFrom = "InventoryCacheInvalidatedListener [onMessage]";

    try {
      Logger.info(`${comingFrom} - External cache invalidation received for site: ${data.siteCode}`);

      // Only process if this is from another service (not our own event)
      if (data.reason !== "manual" || !data.userId) {
        // Invalidate local cache
        if (data.path && data.direction) {
          await this.redisCache.invalidateSpecificCache(data.siteCode, data.path, data.direction);
        } else {
          await this.redisCache.invalidateSiteCache(data.siteCode);
        }

        Logger.info(`${comingFrom} - Local cache invalidated for ${data.siteCode}`);
      }

      msg.ack();
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error processing cache invalidation: ${error.message}`);
      // Don't ack - message will be redelivered
    }
  }
}
