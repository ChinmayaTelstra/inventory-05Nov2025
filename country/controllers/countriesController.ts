/**
 * @country/controllers/countriesController.ts
 */

import { Service } from "typedi";
import { Get, JsonController } from "routing-controllers";
import { countriesSvc } from "@country/services/countriesSvc";
import { URL_INFO } from "@country/countriesApi";
import { Logger } from "@gmnsrv/common";

@JsonController(URL_INFO.contextPath)
@Service()
export class countriesController {
  constructor(public _countriesSvc: countriesSvc) {}

  @Get("/getCountries")
  public async getCountriesExecuter(): Promise<any> {
    const comingFrom = `Inventory [countriesController: getCountries]`;
    try {
      Logger.info(`Inside ${comingFrom}`);
      const resp = await this._countriesSvc.getCountriesExecuter();

      Logger.info(`${comingFrom} - getCountries: ${JSON.stringify(resp, null, 2)}`);

      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error;
    }
  }
}
