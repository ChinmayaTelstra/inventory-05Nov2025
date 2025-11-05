/**
 * @chassis/controllers/chassisController.ts
 */

import { Get, JsonController, QueryParam, Post, Body } from "routing-controllers";
import { CreateChassisRequest, CreateChassisResponse } from "@chassis/models/iChassis";
import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { URL_INFO } from "@chassis/chassisApi";
import { chassisSvc } from "@chassis/services/chassisSvc";
import { CachedChassisSvc } from "@chassis/services/cachedChassisSvc";

@JsonController(URL_INFO.contextPath)
@Service()
export class ChassisController {
  constructor(
    public _chassisSvc: chassisSvc,
    private cachedChassisSvc: CachedChassisSvc, // Cached service
  ) {}

  @Get("/getChassis")
  public async getChassisExecuter(@QueryParam("siteCode") siteCode: string): Promise<any> {
    const comingFrom = `Inventory [ChassisController: getChassis]`;
    try {
      Logger.info(`${comingFrom} - siteCode: ${siteCode}`);
      const resp = await this._chassisSvc.getChassisExecuter(siteCode);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error;
    }
  }

  @Get("/getChassisId")
  public async getChassisIdExecuter(
    @QueryParam("id") chassisId: string,
    @QueryParam("refresh") refresh?: boolean,
  ): Promise<any> {
    const comingFrom = `Inventory [ChassisController: getChassisId]`;
    try {
      Logger.info(`${comingFrom} - chassisId: ${chassisId}, refresh: ${refresh}`);

      // TODO: Change from Any to Chassis interface
      let resp;
      if (refresh) {
        // Force refresh bypasses cache
        resp = await this.cachedChassisSvc.refreshChassisData(chassisId);
      } else {
        // Normal flow with 3-tier caching
        resp = await this.cachedChassisSvc.getChassisIdExecuter(chassisId);
      }

      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error;
    }
  }

  @Post("/createChassis")
  public async createChassisExecuter(
    @Body() createChassisRequest: CreateChassisRequest,
  ): Promise<CreateChassisResponse> {
    const comingFrom = `Inventory [ChassisController: createChassis]`;
    try {
      Logger.info(`${comingFrom} - Creating chassis for project: ${createChassisRequest.projectNumber}`);
      Logger.debug(`${comingFrom} - Request payload: ${JSON.stringify(createChassisRequest, null, 2)}`);

      // Required field validations
      if (!createChassisRequest.projectNumber) {
        throw new Error(`projectNumber is required`);
      }

      if (!createChassisRequest.siteId) {
        throw new Error(`siteId is required`);
      }

      if (!createChassisRequest.siteCode) {
        throw new Error(`siteCode is required`);
      }

      if (!createChassisRequest.siteAddress || typeof createChassisRequest.siteAddress !== "string") {
        throw new Error(`Site address is required and must be a string`);
      }

      if (!createChassisRequest.primaryCore) {
        throw new Error(`Primary core is required`);
      }

      if (!createChassisRequest.secondaryCore) {
        throw new Error(`Secondary core is required`);
      }

      // Optional field validations (can be null based on payload)
      // accessSwitch and accessSwitchName can be null for hierarchy level 1
      if (createChassisRequest.accessSwitch !== null && !createChassisRequest.accessSwitch) {
        throw new Error(`Access switch must be provided when not null`);
      }

      if (createChassisRequest.accessSwitchName !== null && !createChassisRequest.accessSwitchName) {
        throw new Error(`Access switch name must be provided when not null`);
      }

      if (!createChassisRequest.chassisNumber) {
        throw new Error(`Chassis number is required`);
      }

      if (!createChassisRequest.chassisUseType) {
        throw new Error(`Chassis use type is required`);
      }

      // chassisTypeId can be empty string based on payload structure
      if (createChassisRequest.chassisTypeId === undefined || createChassisRequest.chassisTypeId === null) {
        throw new Error(`Chassis type ID is required`);
      }

      // Validate user fields (optional with defaults)
      if (!createChassisRequest.createdBy || !createChassisRequest.modifiedBy) {
        Logger.warn(`createdBy or modifiedBy not provided, using default`);
      }

      if (!createChassisRequest.siteName || !createChassisRequest.selectedArchitecture) {
        Logger.warn(`siteName or selectedArchitecture is optional`);
      }

      // Calling Service method
      const resp = await this._chassisSvc.createChassisExecuter(createChassisRequest);

      Logger.info(`${comingFrom} - Chassis created successfully: ${JSON.stringify(resp, null, 2)}`);

      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error; // global handler
    }
  }
}
