import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Artwork, ArtworkDocument } from '../models/artwork.schema';
import { Exhibition, ExhibitionDocument } from '../models/exhibition.schema';
import { ReviewLog, ReviewLogDocument } from '../models/reviewLog.schema';
import { ReviewResult, ReviewStatus } from '../types/enums';

export interface PendingItem {
  id: string;
  targetType: 'Artwork' | 'Exhibition';
  title: string;
  description: string;
  imageUrl?: string;
  coverUrl?: string;
  creatorId: string;
  creatorName?: string;
  createdAt: Date;
  reviewStatus: ReviewStatus;
  status: string;
  tags?: string[];
  type?: string;
  startDate?: string;
  endDate?: string;
}

export interface ReviewLogItem {
  id: string;
  targetType: 'Artwork' | 'Exhibition';
  targetId: string;
  targetTitle: string;
  reviewerId: string;
  reviewerName?: string;
  result: ReviewResult;
  previousStatus: ReviewStatus;
  newStatus: ReviewStatus;
  comment: string;
  createdAt: Date;
}

@Injectable()
export class ReviewService {
  constructor(
    @InjectModel(ReviewLog.name) private readonly reviewModel: Model<ReviewLogDocument>,
    @InjectModel(Artwork.name) private readonly artworkModel: Model<ArtworkDocument>,
    @InjectModel(Exhibition.name) private readonly exhibitionModel: Model<ExhibitionDocument>,
  ) {}

  async getPendingList(): Promise<PendingItem[]> {
    const [artworks, exhibitions] = await Promise.all([
      this.artworkModel
        .find({ reviewStatus: { $in: [ReviewStatus.Pending, ReviewStatus.NeedsReview] } })
        .sort({ createdAt: -1 })
        .lean(),
      this.exhibitionModel
        .find({ reviewStatus: { $in: [ReviewStatus.Pending, ReviewStatus.NeedsReview] } })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const artworkItems: PendingItem[] = artworks.map((a) => ({
      id: a._id?.toString() ?? '',
      targetType: 'Artwork',
      title: a.title,
      description: a.description,
      imageUrl: a.imageUrls[0],
      creatorId: a.artistId,
      createdAt: a.createdAt ?? new Date(),
      reviewStatus: a.reviewStatus,
      status: a.status,
      tags: a.tags,
    }));

    const exhibitionItems: PendingItem[] = exhibitions.map((e) => ({
      id: e._id?.toString() ?? '',
      targetType: 'Exhibition',
      title: e.title,
      description: e.description,
      coverUrl: e.coverUrl,
      creatorId: e.curatorId,
      createdAt: e.createdAt ?? new Date(),
      reviewStatus: e.reviewStatus,
      status: e.status,
      type: e.type,
      startDate: e.startDate,
      endDate: e.endDate,
    }));

    return [...artworkItems, ...exhibitionItems].sort(
      (a, b) => (b.createdAt as unknown as number) - (a.createdAt as unknown as number),
    );
  }

  async getStats() {
    const [pendingArtworks, pendingExhibitions, approvedArtworks, approvedExhibitions, rejectedArtworks, rejectedExhibitions] =
      await Promise.all([
        this.artworkModel.countDocuments({ reviewStatus: ReviewStatus.Pending }),
        this.exhibitionModel.countDocuments({ reviewStatus: ReviewStatus.Pending }),
        this.artworkModel.countDocuments({ reviewStatus: ReviewStatus.Approved }),
        this.exhibitionModel.countDocuments({ reviewStatus: ReviewStatus.Approved }),
        this.artworkModel.countDocuments({ reviewStatus: ReviewStatus.Rejected }),
        this.exhibitionModel.countDocuments({ reviewStatus: ReviewStatus.Rejected }),
      ]);

    const needsReview = await this.artworkModel.countDocuments({ reviewStatus: ReviewStatus.NeedsReview });
    const needsReviewExhibitions = await this.exhibitionModel.countDocuments({ reviewStatus: ReviewStatus.NeedsReview });

    return {
      pending: pendingArtworks + pendingExhibitions,
      approved: approvedArtworks + approvedExhibitions,
      rejected: rejectedArtworks + rejectedExhibitions,
      needsReview: needsReview + needsReviewExhibitions,
      pendingArtworks,
      pendingExhibitions,
    };
  }

  async review(input: {
    targetType: 'Artwork' | 'Exhibition';
    targetId: string;
    reviewerId: string;
    reviewerName?: string;
    result: ReviewResult;
    comment?: string;
  }): Promise<{ success: boolean; message: string }> {
    const model = input.targetType === 'Artwork' ? this.artworkModel : this.exhibitionModel;
    const target = await model.findById(input.targetId);
    if (!target) {
      return { success: false, message: '目标内容不存在' };
    }

    const previousStatus = target.reviewStatus;

    let newStatus: ReviewStatus;
    let isPublic = false;

    switch (input.result) {
      case ReviewResult.Approved:
        newStatus = ReviewStatus.Approved;
        isPublic = true;
        break;
      case ReviewResult.Rejected:
        newStatus = ReviewStatus.Rejected;
        isPublic = false;
        break;
      case ReviewResult.Flagged:
        newStatus = ReviewStatus.NeedsReview;
        isPublic = false;
        break;
      default:
        return { success: false, message: '无效的审核结果' };
    }

    target.reviewStatus = newStatus;
    target.isPublic = isPublic;
    await target.save();

    await this.reviewModel.create({
      targetType: input.targetType,
      targetId: input.targetId,
      reviewerId: input.reviewerId,
      reviewerName: input.reviewerName,
      result: input.result,
      previousStatus,
      newStatus,
      comment: input.comment ?? '',
    });

    return { success: true, message: '审核完成' };
  }

  async batchReview(inputs: Array<{
    targetType: 'Artwork' | 'Exhibition';
    targetId: string;
  }> & {
    reviewerId: string;
    reviewerName?: string;
    result: ReviewResult;
    comment?: string;
  }): Promise<{ success: number; failed: number; messages: string[] }> {
    const messages: string[] = [];
    let success = 0;
    let failed = 0;

    const list = (inputs as unknown as Array<{ targetType: 'Artwork' | 'Exhibition'; targetId: string }>).filter(
      (item) => item.targetType && item.targetId,
    );
    const { reviewerId, reviewerName, result, comment } = inputs as unknown as {
      reviewerId: string;
      reviewerName?: string;
      result: ReviewResult;
      comment?: string;
    };

    for (const item of list) {
      const res = await this.review({
        targetType: item.targetType,
        targetId: item.targetId,
        reviewerId,
        reviewerName,
        result,
        comment,
      });
      if (res.success) {
        success++;
      } else {
        failed++;
        messages.push(`${item.targetType} ${item.targetId}: ${res.message}`);
      }
    }

    return { success, failed, messages };
  }

  async getReviewLogs(targetType?: 'Artwork' | 'Exhibition', targetId?: string, limit = 100): Promise<ReviewLogItem[]> {
    const query: Record<string, unknown> = {};
    if (targetType) query.targetType = targetType;
    if (targetId) query.targetId = targetId;

    const logs = await this.reviewModel.find(query).sort({ createdAt: -1 }).limit(limit).lean();

    const artworkIds = logs.filter((l) => l.targetType === 'Artwork').map((l) => l.targetId);
    const exhibitionIds = logs.filter((l) => l.targetType === 'Exhibition').map((l) => l.targetId);

    const [artworks, exhibitions] = await Promise.all([
      artworkIds.length ? this.artworkModel.find({ _id: { $in: artworkIds } }, { title: 1 }).lean() : [],
      exhibitionIds.length ? this.exhibitionModel.find({ _id: { $in: exhibitionIds } }, { title: 1 }).lean() : [],
    ]);

    const titleMap = new Map<string, string>();
    artworks.forEach((a) => titleMap.set(`Artwork:${(a._id as unknown as string).toString()}`, a.title));
    exhibitions.forEach((e) => titleMap.set(`Exhibition:${(e._id as unknown as string).toString()}`, e.title));

    return logs.map((log) => ({
      id: (log._id as unknown as string).toString(),
      targetType: log.targetType,
      targetId: log.targetId,
      targetTitle: titleMap.get(`${log.targetType}:${log.targetId}`) ?? '已删除',
      reviewerId: log.reviewerId,
      reviewerName: log.reviewerName,
      result: log.result,
      previousStatus: log.previousStatus,
      newStatus: log.newStatus,
      comment: log.comment,
      createdAt: log.createdAt ?? new Date(),
    }));
  }

  async hasApproval(targetType: 'Artwork' | 'Exhibition', targetId: string) {
    return Boolean(await this.reviewModel.exists({ targetType, targetId, result: ReviewResult.Approved }));
  }
}
