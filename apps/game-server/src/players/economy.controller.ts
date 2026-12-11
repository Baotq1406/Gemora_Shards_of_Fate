import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { shopOffers } from '@gemora/game-core/shop';
import { bagCapacity, maxGearLevel } from '@gemora/game-core/economy';
import { ApiContract, economySchema, object } from '../api/api-contracts.js';
import { AccountLimit } from '../api/traffic-control.js';
import { AuthSecurity } from '../auth/auth.security.js';
import { SessionGuard, type AuthenticatedRequest } from '../auth/session.guard.js';
import { objectInput } from '../auth/auth.validation.js';
import { PrismaService } from '../database/prisma.service.js';
import { claimCheckIn, claimMail, dismantle, dismantleBatch, enhance, exchange, hasMailUpdates, history, inbox, summon, summonHistory } from './economy.js';

const uuid = { type: 'string', format: 'uuid' } as const;
const str = { type: 'string' } as const;
const int = { type: 'integer' } as const;
const nullableCode = { ...str, nullable: true };
const asset = { currencyCode: nullableCode, itemCode: nullableCode, species: nullableCode };
const entry = object({ ...asset, delta: int });
const pull = object({ position: int, bannerVersion: str, species: { ...str, nullable: true }, itemCode: { ...str, nullable: true }, stars: int, duplicate: { type: 'boolean' }, shardsGranted: int });
const date = { ...str, format: 'date-time' };
const batch = { id: uuid, createdAt: date, pulls: { type: 'array', items: pull } } as const;
const receipt = object({ ...batch, kind: str, entries: { type: 'array', items: entry } });
const mail = object({ id: uuid, subject: str, createdAt: date, expiresAt: { ...date, nullable: true }, readAt: { ...date, nullable: true }, claimedAt: { ...date, nullable: true }, attachments: {
  type: 'array', items: object({ ...asset, quantity: int }),
} });
const session = { session: true, errors: [400, 401, 403, 409, 429] };
function profile(req: AuthenticatedRequest) {
  const player = req.auth.user.profile;
  if (!player?.onboardingCompletedAt) throw new ForbiddenException({ code: 'PROFILE_REQUIRED', message: 'Create your player first.' });
  return player.id;
}
function uuidInput(value: unknown) {
  if (typeof value !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) throw new BadRequestException('A UUID is required.');
  return value.toLowerCase();
}

@Controller('players/me/economy')
@ApiTags('Economy')
@UseGuards(AuthSecurity, SessionGuard)
export class EconomyController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  @AccountLimit('claim')
  @Post('check-in/claim') @HttpCode(200)
  @ApiContract('Claim the displayed check-in day', { ...session, body: object({ gameDate: { ...str, format: 'date' } }), response: economySchema })
  checkIn(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const id = profile(req);
    const { gameDate } = objectInput(body, ['gameDate']);
    if (typeof gameDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(gameDate)) throw new BadRequestException('Choose a check-in date.');
    return this.db.$transaction(tx => claimCheckIn(tx, id, gameDate));
  }

  @AccountLimit('summon')
  @Post('summon') @HttpCode(200)
  @ApiContract('Summon from the Prism Shrine', { ...session, body: object({
    bannerVersion: str, requestKey: uuid, count: { ...int, enum: [1, 10] }, payment: { ...str, enum: ['eggs', 'tickets'], default: 'eggs' },
  }, ['requestKey', 'count']), response: receipt })
  draw(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const id = profile(req);
    const { requestKey, count, bannerVersion, payment = 'eggs' } = objectInput(body, ['requestKey', 'count', 'payment', 'bannerVersion']);
    if (bannerVersion !== undefined && typeof bannerVersion !== 'string') throw new BadRequestException('Invalid banner version.');
    if (count !== 1 && count !== 10) throw new BadRequestException('Choose 1 or 10 pulls.');
    if (payment !== 'eggs' && payment !== 'tickets') throw new BadRequestException('Choose a summon payment.');
    const key = uuidInput(requestKey);
    return this.db.$transaction(tx => summon(tx, id, key, count, payment, bannerVersion), { timeout: 15000 });
  }

  @AccountLimit('read')
  @Get('summon/history')
  @ApiQuery({ name: 'after', required: false, description: 'Use the nextCursor returned by the previous page.' })
  @ApiContract('List the player’s saved summon batches', { ...session, response: object({
    batches: { type: 'array', items: object(batch) }, nextCursor: { ...uuid, nullable: true },
  }) })
  draws(@Req() req: AuthenticatedRequest, @Query('after') after?: string) {
    return summonHistory(this.db, profile(req), after === undefined ? undefined : uuidInput(after));
  }

  @AccountLimit('forge')
  @Post('forge/enhance') @HttpCode(200)
  @ApiContract('Enhance one owned equipment copy', { ...session, errors: [...session.errors,404], body: object({ itemId: uuid, level: int }), response: receipt })
  enhanceGear(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const profileId = profile(req);
    const {itemId, level} = objectInput(body, ['itemId','level']);
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 9) throw new BadRequestException('Invalid equipment level.');
    return this.db.$transaction(tx => enhance(tx, profileId, uuidInput(itemId), level));
  }

  @AccountLimit('forge')
  @Post('forge/dismantle') @HttpCode(200)
  @ApiContract('Dismantle one unequipped copy for Upgrade Stones', { ...session, errors: [...session.errors, 404], body: object({ itemId: uuid }), response: receipt })
  salvage(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const id = profile(req);
    const itemId = uuidInput(objectInput(body, ['itemId']).itemId);
    return this.db.$transaction(tx => dismantle(tx, id, itemId));
  }

  @AccountLimit('forge')
  @Post('forge/dismantle-batch') @HttpCode(200)
  @ApiContract('Dismantle selected unequipped copies in one transaction', { ...session, body: object({
    requestKey: uuid,
    items: { type: 'array', minItems: 1, maxItems: bagCapacity.equipment, items: object({
      itemId: uuid, expectedLevel: { ...int, minimum: 0, maximum: maxGearLevel },
    }) },
  }), response: receipt })
  salvageBatch(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const id = profile(req);
    const { requestKey, items } = objectInput(body, ['requestKey', 'items']);
    const key = uuidInput(requestKey);
    if (!Array.isArray(items) || !items.length || items.length > bagCapacity.equipment) {
      throw new BadRequestException(`Choose 1 to ${bagCapacity.equipment} equipment copies.`);
    }
    const selection = items.map(entry => {
      const { itemId, expectedLevel } = objectInput(entry, ['itemId', 'expectedLevel']);
      if (typeof expectedLevel !== 'number' || !Number.isInteger(expectedLevel) || expectedLevel < 0 || expectedLevel > maxGearLevel) {
        throw new BadRequestException('Invalid equipment level.');
      }
      return { itemId: uuidInput(itemId), expectedLevel };
    });
    return this.db.$transaction(tx => dismantleBatch(tx, id, key, selection));
  }

  @AccountLimit('read')
  @Get('exchange')
  @ApiContract('List shop offers', { ...session, response: { type: 'array', items: object({ code: str, price: int, amount: int, group: str }) } })
  offers(@Req() req: AuthenticatedRequest) {
    profile(req);
    return shopOffers.map(({ code, price, amount, group }) => ({ code, price, amount, group }));
  }

  @AccountLimit('exchange')
  @Post('exchange') @HttpCode(200)
  @ApiContract('Buy a shop bundle with gold or Dragon Seals', { ...session, body: object({ requestKey: uuid, itemCode: str, quantity: int }), response: receipt })
  trade(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const id = profile(req);
    const { requestKey, itemCode, quantity } = objectInput(body, ['requestKey', 'itemCode', 'quantity']);
    if (typeof itemCode !== 'string' || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new BadRequestException('Invalid shop selection.');
    const key = uuidInput(requestKey);
    return this.db.$transaction(tx => exchange(tx, id, key, itemCode, quantity));
  }

  @AccountLimit('claim')
  @Post('mail/:mailId/claim') @HttpCode(200)
  @ApiContract('Claim a mail reward', { ...session, errors: [...session.errors, 404], response: receipt })
  collect(@Req() req: AuthenticatedRequest, @Param('mailId') mailId: string) {
    const id = profile(req);
    const key = uuidInput(mailId);
    return this.db.$transaction(tx => claimMail(tx, id, key));
  }

  @AccountLimit('read')
  @Get('history')
  @ApiQuery({ name: 'after', required: false, description: 'Last transaction ID of the previous 25 results.' })
  @ApiContract('List economy transactions', { ...session, response: { type: 'array', items: receipt } })
  transactions(@Req() req: AuthenticatedRequest, @Query('after') after?: string) {
    return history(this.db, profile(req), after === undefined ? undefined : uuidInput(after));
  }

  @AccountLimit('read')
  @Get('mail')
  @ApiQuery({ name: 'after', required: false, description: 'Last mail ID of the previous 25 results.' })
  @ApiContract('List mail and attached rewards', { ...session, response: { type: 'array', items: mail } })
  messages(@Req() req: AuthenticatedRequest, @Query('after') after?: string) {
    return inbox(this.db, profile(req), after === undefined ? undefined : uuidInput(after));
  }

  @AccountLimit('read')
  @Get('mail/status')
  @ApiContract('Check for unread mail or unclaimed rewards', { ...session, response: object({ hasUpdates: { type: 'boolean' } }) })
  mailStatus(@Req() req: AuthenticatedRequest) {
    return hasMailUpdates(this.db, profile(req));
  }

  @AccountLimit('claim')
  @Post('mail/read') @HttpCode(200)
  @ApiContract('Mark displayed mail as read', { ...session, body: object({ ids: { type: 'array', minItems: 1, maxItems: 25, items: uuid } }), response: object({ hasUpdates: { type: 'boolean' } }) })
  async readMail(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const profileId = profile(req);
    const { ids } = objectInput(body, ['ids']);
    if (!Array.isArray(ids) || !ids.length || ids.length > 25) throw new BadRequestException('Choose up to 25 mail messages.');
    await this.db.playerMail.updateMany({ where: { profileId, id: { in: ids.map(uuidInput) }, readAt: null }, data: { readAt: new Date() } });
    return hasMailUpdates(this.db, profileId);
  }
}
