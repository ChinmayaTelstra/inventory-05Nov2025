// api/shared/events/publishers/cache-invalidated-publisher.ts
// Cache Invalidation Publisher

import { CacheInvalidatedEvent, Publisher, Subjects } from "@gmnsrv/common";

export class CacheInvalidatedPublisher extends Publisher<CacheInvalidatedEvent> {
  readonly subject = Subjects.CacheInvalidated;
}
