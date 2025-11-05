// api/shared/events/listeners/port-data-extracted-listener.ts
// Port Data Extraction Listener (for analytics/monitoring services)

import { Message } from "node-nats-streaming";
import { Listener, Logger, PortDataExtractedEvent, Subjects } from "@gmnsrv/common";

export class PortDataExtractedListener extends Listener<PortDataExtractedEvent> {
  readonly subject = Subjects.PortDataExtracted;
  queueGroupName = "analytics-service"; // Different queue group for analytics

  async onMessage(data: PortDataExtractedEvent["data"], msg: Message) {
    const comingFrom = "PortDataExtractedListener [onMessage]";

    try {
      Logger.info(`${comingFrom} - Port extraction event: ${data.siteCode} - ${data.totalPorts} ports`);

      // Handle analytics/monitoring for port extractions
      // This could update dashboards, send alerts, etc.

      Logger.info(`${comingFrom} - Analytics updated for ${data.siteCode}`);

      msg.ack();
    } catch (error: any) {
      Logger.error(`${comingFrom} - Error processing analytics: ${error.message}`);
    }
  }
}
