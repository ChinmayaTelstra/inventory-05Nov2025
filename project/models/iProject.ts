/**
 * Contains all interfaces & types for Project
 */

export interface IProjectApiInfo {
  contextPath: string;
}

export interface Meta {
  status: string;
  message: string;
  details: string;
}

export interface Project {
  meta: Meta;
  data?: ProjectPayload;
}

export interface ProjectPayload {
  network: string;
  projectNumber: string;
  handoverDate?: string;
  customerHandoverTargetDate?: string;
  cidn: number;
  customerName: string;
  aSiteName: string;
  aEndAddress: string;
  bSiteName: string;
  bEndAddress: string;
  workRequired: string;
  currentStageCode: string;
  serviceType: string;
  resourceLookups: ResourceLookupsItem[];
}

export interface ResourceLookupsItem {
  id: string;
  href: string;
  referenceType: string;
  value: string;
  description: string;
  deleted: any;
  typeComment: any;
}

// Create Project: Response Interface
export interface CreateProjectResponse {
  status: string;
  message: string;
  details: string;
  projectNumber: string;
  error?: string;
  dnaResponse?: any;
}

export interface ProjectsInfo {
  data?: Array<ProjectObject>;
}

export interface ProjectInfo {
  data?: ProjectObject;
}

export interface ProjectObject {
  items: Item[];
  hasMore: boolean;
  limit: number;
  offset: number;
  count: number;
  links: Link[];
}

export interface Item {
  id: number;
  cidn: string;
  fnn: any;
  project_no: string;
  rass_service_order_nb: any;
  customer_request_id: any;
  customer: string;
  a_esa_code: any;
  b_esa_code: any;
  work_required: string;
  current_stage_code: string;
  data_sales_claim_dt: any;
  data_sales_target_dt: any;
  data_plan_layout_achieved_dt: any;
  data_plan_layout_target_dt: any;
  ord_issue_instal_achieved_dt: any;
  ord_issue_instal_target_dt: any;
  past_build_fibre_achieved_dt: any;
  past_build_fibre_target_dt: any;
  telstra_equip_achieved_dt: any;
  telstra_equip_target_dt: any;
  testing_achieved_dt: any;
  testing_target_dt: any;
  cust_handover_achieved_dt: any;
  cust_handover_target_dt: string;
  archive_dt: any;
  extra_info: any;
  a_end_address: string;
  b_end_address: string;
  sp_number: any;
  wo_number: any;
  contract_number: any;
  pass_fail_crd: any;
  pass_fail_cdd: any;
  rtcd: any;
  crd: any;
  tcd: any;
  met_dplo: any;
  met_oiss: any;
  met_trpb: any;
  met_teqp: any;
  met_dsps: any;
  met_sfin: any;
  customer_request_linked_id: any;
  modified_by: any;
  modified_date: any;
  created_date: any;
  delrec: any;
  cin: any;
  order_type: any;
  service_type: string;
  created_by: any;
  labour_cost: any;
  material_cost: any;
  fibre_cost: any;
  miscellaneous_cost: any;
  total_cost: any;
  dpn_flag: string;
  a_site_occupant_name: string;
  b_site_occupant_name: string;
  equipment_cost: any;
  shipment_cost: any;
}

export interface Link {
  rel: string;
  href: string;
}
