/*
 * api/project/services/projectSvc.ts
 * Service class for Project
 */

import { Service } from "typedi";
import { Logger } from "@gmnsrv/common";
import { ApiClientSingleton } from "@app/apiClientSingleton";
import { createProjectUrl, getProjectUrl } from "@project/projectApi";
import { Project, ProjectObject, ProjectPayload, CreateProjectResponse } from "@project/models/iProject";

@Service()
export class projectSvc {
  // Get Project
  async getProject(projectId: string): Promise<ProjectObject> {
    const url = getProjectUrl(projectId);
    const { client } = await ApiClientSingleton.getInstance();
    try {
      const projectResponse: ProjectObject = await client.get(url);
      return projectResponse;
    } catch (error) {
      Logger.error("Inventory [projectSvc: getProject] - Error getting a project: " + JSON.stringify(error));
      throw error;
    }
  }

  // Create Project
  async createProject(projectPayload: ProjectPayload): Promise<CreateProjectResponse> {
    const comingFrom = "Inventory [createProject]";
    try {
      // Call external DNA API
      const url = createProjectUrl();
      const { client } = await ApiClientSingleton.getInstance();
      const { meta, data }: Project = await client.post(url, projectPayload);

      Logger.info(`${comingFrom} - meta: ${JSON.stringify(meta)}, data: ${JSON.stringify(data)}`);

      // Return success response
      const response: CreateProjectResponse = {
        status: meta.status,
        message: meta.message,
        details: meta.details,
        projectNumber: projectPayload.projectNumber,
        dnaResponse: data || "No Project data returned by DNA",
      };

      Logger.info(`${comingFrom} - Final Response: ${JSON.stringify(response)}`);

      return response;
    } catch (error: any) {
      let errorMessage = "Unknown error occurred";

      if (error.response) {
        errorMessage = `DNA API Error: ${error.response.status} - ${error.response.data?.error?.details || error.response.statusText}`;
      } else if (error.request) {
        errorMessage = `Network error when calling DNA API`;
      } else {
        errorMessage = error.message || errorMessage;
      }

      // Throw a proper Error instead of plain object
      const enrichedError = new Error(errorMessage);
      // Attach extra info if needed
      (enrichedError as any).statusCode = error.response?.status || 500;
      (enrichedError as any).details = error.response?.data?.error || error.stack;

      throw enrichedError;
    }
  }
}
