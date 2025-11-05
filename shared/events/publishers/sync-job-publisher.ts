// api/shared/events/publishers/sync-job-publisher.ts
// Sync Job Publishers

import { Publisher, SyncJobStartedEvent, SyncJobCompletedEvent, Subjects } from "@gmnsrv/common";

export class SyncJobStartedPublisher extends Publisher<SyncJobStartedEvent> {
  readonly subject = Subjects.SyncJobStarted;
}

export class SyncJobCompletedPublisher extends Publisher<SyncJobCompletedEvent> {
  readonly subject = Subjects.SyncJobCompleted;
}
