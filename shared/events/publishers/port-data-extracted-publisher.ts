// api/shared/events/publishers/port-data-extracted-publisher.ts
// Port Data Extraction Publisher

import { PortDataExtractedEvent, Publisher, Subjects } from "@gmnsrv/common";

export class PortDataExtractedPublisher extends Publisher<PortDataExtractedEvent> {
  readonly subject = Subjects.PortDataExtracted;
}
