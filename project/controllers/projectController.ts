/**
 * @project/controllers/projectController.ts
 */

import { Body, Get, JsonController, Post, QueryParam } from "routing-controllers";
import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { URL_INFO } from "@project/projectApi";
import { projectSvc } from "@project/services/projectSvc";
import { ProjectPayload, CreateProjectResponse } from "@project/models/iProject";

@JsonController(URL_INFO.contextPath)
@Service()
export class ProjectController {
  constructor(public _projectSvc: projectSvc) {}

  @Get("/getProject")
  public async getProject(@QueryParam("id") projectId: string): Promise<any> {
    try {
      const resp = await this._projectSvc.getProject(projectId);
      Logger.info("Inventory [ProjectController: getProject] - Response: " + JSON.stringify(resp));
      return Promise.resolve(resp);
    } catch (error) {
      Logger.error("Inventory [ProjectController: getProject] - Error getting a project: " + JSON.stringify(error));
      return Promise.reject(error);
    }
  }

  @Post("/createProject")
  public async createProject(@Body() projectPayload: ProjectPayload): Promise<CreateProjectResponse> {
    const comingFrom = `Inventory [ProjectController: createProject]`;
    try {
      Logger.info(`${comingFrom} - Creating site for project: ${projectPayload.projectNumber}`);
      const resp = await this._projectSvc.createProject(projectPayload);

      Logger.info(`${comingFrom} - Project created successfully: ${JSON.stringify(resp)}`);

      return Promise.resolve(resp);
    } catch (error) {
      Logger.error(`${comingFrom} - Error: ${error}`);
      throw error; // global handler
    }
  }
}
