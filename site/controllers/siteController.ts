/**
 * @site/controllers/siteController.ts
 */

import { Body, Get, JsonController, Post, QueryParam } from "routing-controllers";
import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { URL_INFO } from "@site/siteApi";
import { siteSvc } from "@site/services/siteSvc";
import { CreateSiteRequest, CreateSiteResponse } from "@site/models/iSite";

@JsonController(URL_INFO.contextPath)
@Service()
export class SiteController {
  constructor(public _siteSvc: siteSvc) {}

  @Get("/getSites")
  public async getSitesExecuter(@QueryParam("country") country: string): Promise<any> {
    const comingFrom = `Inventory [SiteController: getSites]`;
    try {
      Logger.info(`${comingFrom} - country: ${country}`);
      const resp = await this._siteSvc.getSitesExecuter(country);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error;
    }
  }

  @Get("/getSite")
  public async getSiteExecuter(@QueryParam("id") siteId: string): Promise<any> {
    const comingFrom = `Inventory [SiteController: getSite]`;
    try {
      Logger.info(`${comingFrom} - siteId: ${siteId}`);
      const resp = await this._siteSvc.getSiteExecuter(siteId);
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error;
    }
  }

  @Post("/createSite")
  public async createSiteExecuter(@Body() createSiteRequest: CreateSiteRequest): Promise<CreateSiteResponse> {
    const comingFrom = `Inventory [SiteController: createSite]`;
    try {
      Logger.info(`${comingFrom} - Creating site for project: ${createSiteRequest.projectNumber}`);
      Logger.debug(`${comingFrom} - Request payload: ${JSON.stringify(createSiteRequest, null, 2)}`);

      if (!createSiteRequest.orderId) {
        throw new Error(`orderId is required`);
      }

      if (!createSiteRequest.projectNumber) {
        throw new Error(`Project number is required`);
      }

      if (!createSiteRequest.sotServiceOrder) {
        throw new Error(`Order data is required`);
      }

      if (!createSiteRequest.sotServiceOrder?.siteDetails) {
        throw new Error(`Site details are required in order data`);
      }

      const resp = await this._siteSvc.createSiteExecuter(createSiteRequest);

      Logger.debug(`${comingFrom} - Site created successfully: ${JSON.stringify(resp, null, 2)}`);

      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error; // global handler
    }
  }
}
