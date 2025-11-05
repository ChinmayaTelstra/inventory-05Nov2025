import { Service } from "typedi";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { HttpError } from "routing-controllers";
import { getCountriesUrl } from "@country/countriesApi";
import { CountriesInfo, CountryObject } from "@country/models/iCountries";
import { Logger } from "@gmnsrv/common";

@Service()
export class countriesSvc {
  async getCountriesExecuter(): Promise<CountryObject[]> {
    const url = getCountriesUrl();
    Logger.info("Inventory [countriesSvc: getCountries] - For the url: " + url);

    const { client } = await ApiClientSingleton.getInstance();
    try {
      const { meta, data }: CountriesInfo = await client.get(url);
      Logger.silly("Inventory [countriesSvc: getCountries] - Resp: " + JSON.stringify(meta));
      return data;
    } catch (error) {
      Logger.error(
        "Inventory [countriesSvc: getCountries] - Error getting list of Countries for GMN: " + JSON.stringify(error),
      );
      throw new HttpError(500, "Internal Server Error");
    }
  }
}
