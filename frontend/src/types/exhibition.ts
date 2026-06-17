import { ExhibitionStatus, ExhibitionType, ReviewStatus } from './enums';

export interface Exhibition {
  id: string;
  title: string;
  description: string;
  curatorId: string;
  startDate: string;
  endDate: string;
  type: ExhibitionType;
  coverUrl: string;
  artworkIds: string[];
  status: ExhibitionStatus;
  reviewStatus: ReviewStatus;
  isPublic: boolean;
  visitors: number;
}
