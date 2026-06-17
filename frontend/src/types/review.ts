import { ReviewResult, ReviewStatus } from './enums';

export type TargetType = 'Artwork' | 'Exhibition';

export interface PendingItem {
  id: string;
  targetType: TargetType;
  title: string;
  description: string;
  imageUrl?: string;
  coverUrl?: string;
  creatorId: string;
  creatorName?: string;
  createdAt: string;
  reviewStatus: ReviewStatus;
  status: string;
  tags?: string[];
  type?: string;
  startDate?: string;
  endDate?: string;
}

export interface ReviewLogItem {
  id: string;
  targetType: TargetType;
  targetId: string;
  targetTitle: string;
  reviewerId: string;
  reviewerName?: string;
  result: ReviewResult;
  previousStatus: ReviewStatus;
  newStatus: ReviewStatus;
  comment: string;
  createdAt: string;
}

export interface ReviewStats {
  pending: number;
  approved: number;
  rejected: number;
  needsReview: number;
  pendingArtworks: number;
  pendingExhibitions: number;
}

export interface ReviewActionResult {
  success: boolean;
  message: string;
}

export interface BatchReviewResult {
  success: number;
  failed: number;
  messages: string[];
}
