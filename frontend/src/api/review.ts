import { apiPaths } from '../constants/apiPaths';
import type {
  BatchReviewResult,
  PendingItem,
  ReviewActionResult,
  ReviewLogItem,
  ReviewStats,
  TargetType,
} from '../types/review';
import { ReviewResult } from '../types/enums';
import { request } from '../utils/request';

export interface ApiResponse<T> {
  data: T;
}

export async function getPendingList(): Promise<PendingItem[]> {
  const res = await request<ApiResponse<PendingItem[]>>(`${apiPaths.review}/pending`);
  return res.data;
}

export async function getReviewStats(): Promise<ReviewStats> {
  const res = await request<ApiResponse<ReviewStats>>(`${apiPaths.review}/stats`);
  return res.data;
}

export async function getReviewLogs(targetType?: TargetType, targetId?: string, limit = 100): Promise<ReviewLogItem[]> {
  const params = new URLSearchParams();
  if (targetType) params.set('targetType', targetType);
  if (targetId) params.set('targetId', targetId);
  if (limit !== 100) params.set('limit', String(limit));
  const query = params.toString() ? `?${params.toString()}` : '';
  const res = await request<ApiResponse<ReviewLogItem[]>>(`${apiPaths.review}/logs${query}`);
  return res.data;
}

export async function submitReview(
  targetType: TargetType,
  targetId: string,
  result: ReviewResult,
  comment?: string,
): Promise<ReviewActionResult> {
  const res = await request<ApiResponse<ReviewActionResult>>(`${apiPaths.review}/${targetType}/${targetId}`, {
    method: 'POST',
    body: JSON.stringify({ result, comment }),
  });
  return res.data;
}

export async function submitBatchReview(
  items: Array<{ targetType: TargetType; targetId: string }>,
  result: ReviewResult,
  comment?: string,
): Promise<BatchReviewResult> {
  const res = await request<ApiResponse<BatchReviewResult>>(`${apiPaths.review}/batch`, {
    method: 'POST',
    body: JSON.stringify({ items, result, comment }),
  });
  return res.data;
}
