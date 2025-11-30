import axiosInstance from "./axios-client";
import { getStoredUser } from "../api-client";

export interface WorkflowSummary {
  period: string;
  total_workflows: number;
  cache_hit_rate: string;
  avg_duration: string;
  total_cost: string;
  slow_workflows: number;
  top_workflows: Array<{ type: string; count: number }>;
}

export interface OptimizationRecommendation {
  type: "performance" | "cost" | "optimization";
  priority: "high" | "medium" | "low";
  message: string;
  suggestion?: string;
  potential_savings?: string;
  stats?: any;
}

export async function getWorkflowSummary(days: number = 7): Promise<WorkflowSummary> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.get<WorkflowSummary>(
    `/${region}/insights/summary?days=${days}`
  );
  return res.data;
}

export async function getOptimizationRecommendations(): Promise<OptimizationRecommendation[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.get<{ data: OptimizationRecommendation[]; count: number }>(
    `/${region}/insights/recommendations`
  );
  return res.data.data;
}

