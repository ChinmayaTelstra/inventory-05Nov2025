import { IProjectApiInfo } from "@project/models/iProject";

export const URL_INFO: IProjectApiInfo = {
  contextPath: "/projects",
};

export const createProjectUrl = () => {
  return "v1/project";
};

export const getProjectUrl = (projectId: string) => {
  return `v1/project?project=${encodeURIComponent(projectId)}`;
};
