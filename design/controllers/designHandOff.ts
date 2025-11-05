import { Service } from "typedi";
import { Body, JsonController, Post } from "routing-controllers";
import { Meta } from "@project/models/iProject";
import { projectSvc } from "@project/services/projectSvc";
import { slotSvc } from "@slot/services/slotSvc";
import { portSvc } from "@port/services/portSvc";
import { Logger } from "@gmnsrv/common";

// TODO - Use this controller for updating Hand-Off on Card & Port

@Service()
@JsonController("/design/hitless")
export class designHandOff {
  constructor(
    private ProjectSvc: projectSvc,
    private SlotSvc: slotSvc,
    private PortSvc: portSvc,
  ) {}

  private checkResponseStatus(meta: Meta, operation: string): Error | null {
    if (meta.status !== "201" && meta.status !== "200") {
      return new Error(JSON.stringify(meta));
    } else {
      return null;
    }
  }

  @Post("/updatePort")
  public async updatePort(@Body() requestBody: any): Promise<any> {
    const { projectData, portId, portPayload } = requestBody;

    try {
      const responses = [];

      // Create Project
      const projectResponse = await this.ProjectSvc.createProject(projectData);
      Logger.info("projectResponse: " + JSON.stringify(projectResponse));
      const projectError = this.checkResponseStatus(projectResponse, "createProject");
      responses.push({
        operation: "createProject",
        status: projectError ? "Failed" : "Success",
        details: projectError ? projectError.message : projectResponse,
      });

      // Stop execution if project creation failed
      if (projectError) {
        responses.push({
          operation: "updatePort",
          status: "Not Executed",
          details: "Due to project creation failure",
        });

        return {
          status: "Failure",
          message: "Operations Failed",
          details: responses,
        };
      }

      // Update Port
      const portResponse = await this.PortSvc.updatePort(portId, portPayload);
      Logger.info("portResponse: " + JSON.stringify(portResponse));
      const portError = this.checkResponseStatus(portResponse, "updatePort");
      responses.push({
        operation: "updatePort",
        status: portError ? "Failed" : "Success",
        details: portError ? portError.message : portResponse,
      });

      return {
        status: "Success",
        message: "Hitless Port update completed successfully",
        responses,
      };
    } catch (error) {
      Logger.error("Inventory - Error updating port with Hitless changes : " + error);
      throw error;
    }
  }

  @Post("/updateSlot")
  public async updateSlot(@Body() requestBody: any): Promise<any> {
    const { projectData, slotId, slotPayload } = requestBody;

    try {
      const responses = [];

      // Create Project
      const projectResponse = await this.ProjectSvc.createProject(projectData);
      Logger.info("projectResponse: " + JSON.stringify(projectResponse));
      const projectError = this.checkResponseStatus(projectResponse, "createProject");
      responses.push({
        operation: "createProject",
        status: projectError ? "Failed" : "Success",
        details: projectError ? projectError.message : projectResponse,
      });

      // Stop execution if project creation failed
      if (projectError) {
        responses.push({
          operation: "updateSlot",
          status: "Not Executed",
          details: "Due to project creation failure",
        });

        return {
          status: "Failure",
          message: "Operations Failed",
          details: responses,
        };
      }

      // Update Slot
      const slotResponse = await this.SlotSvc.updateSlot(slotId, slotPayload);
      Logger.info("slotResponse: " + JSON.stringify(slotResponse));
      const slotError = this.checkResponseStatus(slotResponse, "updateSlot");
      responses.push({
        operation: "updateSlot",
        status: slotError ? "Failed" : "Success",
        details: slotError ? slotError.message : slotResponse,
      });

      return {
        status: "Success",
        message: "Hitless Slot update completed successfully",
        responses,
      };
    } catch (error) {
      Logger.error("Inventory - Error updating slot with Hitless changes : " + error);
      throw error;
    }
  }

  /**
   *  1. Project creation only once
   *  2. Slot updates depends on number of Card services requested in the Service order
   *  3. Port updates depends on number of Port services requested in the Service order
   *  4. Implement loop condition based on number of services and their type Port or Card
   **/

  @Post("/update")
  public async executeHitless(@Body() requestBody: any): Promise<any> {
    const { projectData, slotId, slotPayload, portId, portPayload } = requestBody;

    try {
      const responses = [];

      // Create Project
      const projectResponse = await this.ProjectSvc.createProject(projectData);
      Logger.info("projectResponse: " + JSON.stringify(projectResponse));
      const projectError = this.checkResponseStatus(projectResponse, "createProject");
      responses.push({
        operation: "createProject",
        status: projectError ? "Failed" : "Success",
        details: projectError ? projectError.message : projectResponse,
      });

      // Stop execution if project creation failed
      if (projectError) {
        responses.push({
          operation: "updateSlot",
          status: "Not Executed",
          details: "Due to project creation failure",
        });

        responses.push({
          operation: "updatePort",
          status: "Not Executed",
          details: "Due to project creation failure",
        });

        return {
          status: "Failure",
          message: "Operations Failed",
          details: responses,
        };
      }

      // Update Slot
      const slotResponse = await this.SlotSvc.updateSlot(slotId, slotPayload);
      Logger.info("slotResponse: " + JSON.stringify(slotResponse));
      const slotError = this.checkResponseStatus(slotResponse, "updateSlot");
      responses.push({
        operation: "updateSlot",
        status: slotError ? "Failed" : "Success",
        details: slotError ? slotError.message : slotResponse,
      });

      // Update Port
      const portResponse = await this.PortSvc.updatePort(portId, portPayload);
      Logger.info("portResponse: " + JSON.stringify(portResponse));
      const portError = this.checkResponseStatus(portResponse, "updatePort");
      responses.push({
        operation: "updatePort",
        status: portError ? "Failed" : "Success",
        details: portError ? portError.message : portResponse,
      });

      return {
        status: "Success",
        message: "Operations completed successfully",
        responses,
      };
    } catch (error) {
      Logger.error("Inventory - Error while executing Hitless updates : " + error);
      throw error;
    }
  }
}
