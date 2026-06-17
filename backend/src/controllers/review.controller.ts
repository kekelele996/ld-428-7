import { Body, Controller, ForbiddenException, Get, Param, Post, Query, Req } from '@nestjs/common';

import { ReviewService } from '../services/review.service';
import { ReviewResult } from '../types/enums';
import { ok } from '../utils/response';

@Controller('api/review')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  private assertAdmin(user: { role?: string } | undefined) {
    if (user?.role !== 'Admin') {
      throw new ForbiddenException('仅管理员可访问审核中心');
    }
  }

  @Get('pending')
  async getPendingList(@Req() req: { user?: { role?: string } }) {
    this.assertAdmin(req.user);
    return ok(await this.reviewService.getPendingList());
  }

  @Get('stats')
  async getStats(@Req() req: { user?: { role?: string } }) {
    this.assertAdmin(req.user);
    return ok(await this.reviewService.getStats());
  }

  @Get('logs')
  async getLogs(
    @Req() req: { user?: { role?: string } },
    @Query('targetType') targetType?: 'Artwork' | 'Exhibition',
    @Query('targetId') targetId?: string,
    @Query('limit') limit?: string,
  ) {
    this.assertAdmin(req.user);
    return ok(await this.reviewService.getReviewLogs(targetType, targetId, limit ? Number(limit) : undefined));
  }

  @Post(':targetType/:targetId')
  async review(
    @Req() req: { user?: { id?: string; role?: string; name?: string } },
    @Param('targetType') targetType: 'Artwork' | 'Exhibition',
    @Param('targetId') targetId: string,
    @Body('result') result: ReviewResult,
    @Body('comment') comment?: string,
  ) {
    this.assertAdmin(req.user);
    return ok(
      await this.reviewService.review({
        targetType,
        targetId,
        reviewerId: req.user?.id ?? 'unknown',
        reviewerName: req.user?.name,
        result,
        comment,
      }),
    );
  }

  @Post('batch')
  async batchReview(
    @Req() req: { user?: { id?: string; role?: string; name?: string } },
    @Body('items') items: Array<{ targetType: 'Artwork' | 'Exhibition'; targetId: string }>,
    @Body('result') result: ReviewResult,
    @Body('comment') comment?: string,
  ) {
    this.assertAdmin(req.user);
    const payload = {
      ...(items ?? []),
      reviewerId: req.user?.id ?? 'unknown',
      reviewerName: req.user?.name,
      result,
      comment,
    };
    return ok(await this.reviewService.batchReview(payload as unknown as never));
  }
}
