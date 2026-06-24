export interface ServicosData {
  contractId: string;
  internetServiceId?: string;
  servicesQueue: string[];
  activeService: string | null;
  status: "idle" | "running" | "completed" | "error";
  logs: string[];
  isServiceFormSubmitted: boolean;
  timestamp: number;
  changePlan?: boolean;
  contractTemplate?: string;
  internetPlan?: string;
  planChanged?: boolean;
}
