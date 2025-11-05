// api/shared/events/listeners/cache-invalidated-listener.ts
// Cache Invalidation Listener (for other services)

import { Message } from "node-nats-streaming";
import { CacheInvalidatedEvent, Listener, Logger, Subjects } from "@gmnsrv/common";

export class CacheInvalidatedListener extends Listener<CacheInvalidatedEvent> {
  readonly subject = Subjects.CacheInvalidated;
  queueGroupName = "inventory-service";

  async onMessage(data: CacheInvalidatedEvent["data"], msg: Message) {
    const comingFrom = "CacheInvalidatedListener [onMessage]";

    try {
      Logger.info(`${comingFrom} - Cache invalidation event received for site: ${data.siteCode}`);

      // Handle cache invalidation from other services
      // This could trigger local cache cleanup or refresh

      Logger.info(`${comingFrom} - Processed cache invalidation for ${data.siteCode}, reason: ${data.reason}`);

      // Acknowledge the message
      msg.ack();
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error processing cache invalidation: ${error.message}`);
      // Don't ack - message will be redelivered
    }
  }
}
