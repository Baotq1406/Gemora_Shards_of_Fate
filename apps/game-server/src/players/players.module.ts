import { Body, Controller, Get, HttpCode, HttpException, Inject, Module, Post, Param, Query, Req, UseGuards } from '@nestjs/common';
import { OPENING, replayOpeningVictory, victoryStars } from '@gemora/game-core/opening';
import { bagCapacity } from '@gemora/game-core/economy';
import { ENEMY_SKILL_RULES, EQUIPMENT_BATTLE_RULES, PET_SKILL_RULES, WOODS_BALANCE_RULES } from '@gemora/game-core';
import { randomInt } from 'node:crypto';
import { grantPet, lockProfile, roster } from './roster.js';
import { isBattleSpecies, isPetSpecies } from '@gemora/game-core/catalog';
import { economySnapshot, inventoryStacks, growPet } from './economy.js';
import { claimWoodsRewards, recordWoodsVictory, woodsReceipt } from './campaign-rewards.js';
import { equipment, grantStarterGear, requireEquipmentRoom, equippedTeam, type BattleSnapshot } from './equipment.js';
import { EconomyController } from './economy.controller.js';
import { campaignClaimSchema, inventorySchema, openingBody, openingResponse, rosterSchema, gearList, gearBody, startResponse } from '../api/api-contracts.js';
import { AccountLimit } from '../api/traffic-control.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthService, publicUser } from '../auth/auth.service.js';
import { AuthSecurity, readToken } from '../auth/auth.security.js';
import { SessionGuard, type AuthenticatedRequest } from '../auth/session.guard.js';
import { objectInput } from '../auth/auth.validation.js';
import { PrismaService } from '../database/prisma.service.js';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApiContract, avatarKey as avatarSchema, homeResponse, object, onboardingBody, playerSchema, userResponse } from '../api/api-contracts.js';

const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
const avatars = ['crystal-dragon', 'moon', 'sun', 'leaf', 'crystal'];
function fail(status: number, code: string, message: string): never { throw new HttpException({ code, message }, status); }
function avatar(value: unknown): string {
  if (typeof value !== 'string' || !avatars.includes(value)) fail(400, 'INVALID_AVATAR', 'Please choose an available avatar.');
  return value;
}
function nameInput(value: unknown): string {
  if (typeof value !== 'string' || value.length > 128 || /[\p{Cc}\p{Cf}]/u.test(value)) fail(400, 'INVALID_PLAYER_NAME', 'Use 3–16 characters: letters, numbers, spaces or underscores.');
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ');
  if ([...name].length < 3 || [...name].length > 16 || !/^(?:\p{L}\p{M}*|\p{N})(?:\p{L}\p{M}*|\p{N}|_| )*$/u.test(name)) fail(400, 'INVALID_PLAYER_NAME', 'Use 3–16 characters: letters, numbers, spaces or underscores.');
  return name;
}

@Controller('players/me')
@ApiTags('Players')
@UseGuards(AuthSecurity, SessionGuard)
class PlayersController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService, @Inject(AuthService) private readonly auth: AuthService) {}

  @AccountLimit('read')
  @Get('inventory')
  @ApiContract('Read both inventory tabs from one snapshot', {session:true,response:inventorySchema})
  inventory(@Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403,'PROFILE_REQUIRED','Create your player first.');
    return this.db.$transaction(async tx => {
      const gear = await equipment(tx,profile.id);
      const stacks = await inventoryStacks(tx,profile.id);
      return {equipment:{capacity:bagCapacity.equipment,used:gear.filter(g=>!g.equippedSpecies).length,entries:gear},
        items:{capacity:bagCapacity.items,used:stacks.length,entries:stacks}};
    },{isolationLevel:'RepeatableRead'});
  }

  @AccountLimit('growth')
  @Post('pets/:species/feed') @HttpCode(200)
  @ApiContract('Feed EXP berries to an owned pet', {session:true,body:object({requestKey:{type:'string',format:'uuid'},quantities:{type:'array',minItems:3,maxItems:3,items:{type:'integer',minimum:0,maximum:999}}}),response:rosterSchema,errors:[400,401,403,404,409]})
  feed(@Req() req: AuthenticatedRequest, @Param('species') species: string, @Body() body: unknown) {
    const {requestKey,quantities} = objectInput(body,['requestKey','quantities']);
    if (!validId(requestKey) || !isPetSpecies(species) || !Array.isArray(quantities) || quantities.length!==3 || !quantities.every(n=>Number.isInteger(n)&&n>=0&&n<=999)) fail(400,'INVALID_FEED','Choose valid berry quantities.');
    return this.petGrowth(req,species,requestKey.toLowerCase(),quantities);
  }

  @AccountLimit('growth')
  @Post('pets/:species/ascend') @HttpCode(200)
  @ApiContract('Open the next pet level cap', {session:true,body:object({requestKey:{type:'string',format:'uuid'},cap:{type:'integer',enum:[30,40,50]}}),response:rosterSchema,errors:[400,401,403,404,409]})
  ascend(@Req() req: AuthenticatedRequest, @Param('species') species: string, @Body() body: unknown) {
    const {requestKey,cap} = objectInput(body,['requestKey','cap']);
    if (!validId(requestKey) || !isPetSpecies(species) || typeof cap!=='number' || ![30,40,50].includes(cap)) fail(400,'INVALID_ASCENSION','Choose a valid level cap.');
    return this.petGrowth(req,species,requestKey.toLowerCase(),cap);
  }

  private petGrowth(req: AuthenticatedRequest, species: import('@gemora/game-core/catalog').PetSpecies, key: string, amounts: number[] | number) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403,'PROFILE_REQUIRED','Create your player first.');
    return this.db.$transaction(async tx => {
      await growPet(tx,profile.id,species,key,amounts);
      return roster(tx,profile.id);
    });
  }

  @AccountLimit('read')
  @Get('home')
  @ApiContract('Xem dữ liệu Home', { session: true, response: homeResponse, errors: [401, 403, 429] })
  async home(@Req() req: AuthenticatedRequest) {
    const user = publicUser(req.auth.user);
    if (!user.player) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    const profileId = user.player.id;
    const state = await this.db.$transaction(async tx => {
      await lockProfile(tx, profileId);
      // Covers profiles completed by an older server during a rolling update.
      if (!await tx.playerGrant.findUnique({ where: { profileId_reward: { profileId, reward: 'starter-gem' } } })) {
        await grantPet(tx, profileId, 'gem');
      }
      await grantStarterGear(tx, profileId);
      return { roster: await roster(tx, profileId), economy: await economySnapshot(tx, profileId) };
    });
    return { player: user.player, ...state, features: { adventure: 'opening', arena: 'coming_soon', team: 'available', heroes: 'available', inventory: 'available' } };
  }

  @Post('team') @HttpCode(200)
  @ApiContract('Save the active team', { session: true, body: object({ species: { type: 'array', minItems: 1, maxItems: 3, uniqueItems: true, items: { type: 'string' } },gear:{type:'array',items:object({id:{type:'string',format:'uuid'},pet:{type:'string',nullable:true},slot:{type:'integer',nullable:true},fromPet:{type:'string',nullable:true},fromSlot:{type:'integer',nullable:true}})} },['species']), response: rosterSchema, errors: [400, 401, 403, 429] })
  async saveTeam(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    const { species, gear } = objectInput(body, ['species','gear']);
    if (!Array.isArray(species) || species.length < 1 || species.length > 3 ||
        new Set(species).size !== species.length ||
        !species.every(pet => typeof pet === 'string' && isBattleSpecies(pet)))
      fail(400, 'INVALID_TEAM', 'Choose one to three different battle-ready pets.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      const owned = await tx.ownedPet.count({ where: { profileId: profile.id, species: { in: species } } });
      if (owned !== species.length) fail(400, 'INVALID_TEAM', 'Choose only pets in your collection.');
      if (gear !== undefined) {
        if (!Array.isArray(gear) || gear.length > 24) fail(400,'INVALID_EQUIPMENT','Invalid equipment changes.');
        const changes = gear.map(value => {
          const {id, pet, slot, fromPet, fromSlot} = objectInput(value,['id','pet','slot','fromPet','fromSlot']);
          if (!validId(id) || !(pet===null && slot===null || typeof pet==='string' && isBattleSpecies(pet) && typeof slot==='number' && Number.isInteger(slot) && slot>=1 && slot<=3)) fail(400,'INVALID_EQUIPMENT','Invalid slot or item.');
          return {id, pet:pet as string|null, slot:slot as number|null, fromPet, fromSlot};
        });
        const ids=changes.map(x=>x.id);
        const destinations=changes.filter(x=>x.pet).map(x=>x.pet+'/'+x.slot);
        if(new Set(ids).size!==ids.length || new Set(destinations).size!==destinations.length) fail(400,'INVALID_EQUIPMENT','Duplicate item or slot.');
        const inventory=await tx.ownedEquipment.findMany({where:{profileId:profile.id}});
        const pets=await tx.ownedPet.findMany({where:{profileId:profile.id},select:{species:true}});
        for(const change of changes){
          const old=inventory.find(i=>i.id===change.id);
          if(!old || change.pet && !pets.some(p=>p.species===change.pet)) fail(400,'INVALID_EQUIPMENT','Choose an owned pet and item.');
          if(old.equippedSpecies!==change.fromPet || old.equipSlot!==change.fromSlot || inventory.some(i=>change.pet && i.equippedSpecies===change.pet && i.equipSlot===change.slot && !ids.includes(i.id))) fail(409,'EQUIPMENT_CHANGED','Equipment changed. Reopen Pets and try again.');
        }
        const returned = changes.filter(change => change.pet === null && change.fromPet !== null).length;
        const taken = changes.filter(change => change.pet !== null && change.fromPet === null).length;
        await requireEquipmentRoom(tx, profile.id, returned - taken);
        await tx.ownedEquipment.updateMany({where:{profileId:profile.id,id:{in:ids}},data:{equippedSpecies:null,equipSlot:null}});
        for(const change of changes) if(change.pet) await tx.ownedEquipment.update({where:{id:change.id},data:{equippedSpecies:change.pet,equipSlot:change.slot}});
      }
      await tx.ownedPet.updateMany({ where: { profileId: profile.id, slot: { not: null } }, data: { slot: null } });
      for (const [index, pet] of species.entries()) {
        await tx.ownedPet.update({ where: { profileId_species: { profileId: profile.id, species: pet } }, data: { slot: index + 1 } });
      }
      return roster(tx, profile.id);
    });
  }

  @AccountLimit('read')
  @Get('equipment')
  @ApiQuery({ name: 'scope', enum: ['all', 'worn'], required: false })
  @ApiContract('List equipment and assigned pet slots', { session: true, response: gearList })
  async listEquipment(@Req() req: AuthenticatedRequest, @Query('scope') scope?: string) {
    if (scope !== undefined && scope !== 'all' && scope !== 'worn') fail(400, 'INVALID_SCOPE', 'Choose all or worn equipment.');
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      await grantStarterGear(tx, profile.id);
      return equipment(tx, profile.id, scope === 'worn');
    });
  }

  @Post('equipment') @HttpCode(200)
  @ApiContract('Set equipment in a pet slot', { session: true, body: gearBody, response: gearList })
  async equip(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    const { species, slot, itemId, expected } = objectInput(body, ['species', 'slot', 'itemId','expected']);
    const quote = expected === undefined ? undefined : objectInput(expected, ['targetId','fromPet','fromSlot']);
    if (quote && (!(quote.targetId === null || validId(quote.targetId)) ||
        !(quote.fromPet === null && quote.fromSlot === null || typeof quote.fromPet === 'string' && isBattleSpecies(quote.fromPet) && typeof quote.fromSlot === 'number' && [1,2,3].includes(quote.fromSlot))))
      fail(400, 'INVALID_EQUIPMENT', 'Invalid equipment preview.');
    if (typeof species !== 'string' || !isBattleSpecies(species) || typeof slot !== 'number' ||
        !Number.isInteger(slot) || slot < 1 || slot > 3 || (itemId !== null && !validId(itemId)))
      fail(400, 'INVALID_EQUIPMENT', 'Choose a battle pet, slot and owned item.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      const profileId = profile.id;
      if (!await tx.ownedPet.findUnique({ where: { profileId_species: { profileId, species } } }))
        fail(400, 'INVALID_PET', 'Choose a pet you own.');
      const item = itemId ? await tx.ownedEquipment.findFirst({where: {profileId, id: itemId}}) : null;
      if (itemId && !item) fail(400, 'INVALID_EQUIPMENT', 'Choose an item you own.');
      const previous = await tx.ownedEquipment.findUnique({where: {profileId_equippedSpecies_equipSlot: {profileId, equippedSpecies: species, equipSlot: slot}}});
      // A second tab must never move an item out of a slot the player did not preview.
      if (quote && (quote.targetId !== (previous?.id ?? null) || quote.fromPet !== (item?.equippedSpecies ?? null) || quote.fromSlot !== (item?.equipSlot ?? null)))
        fail(409, 'EQUIPMENT_CHANGED', 'Equipment changed. Review the updated slots and confirm again.');
      if (previous && !item) await requireEquipmentRoom(tx, profileId, 1);
      if (previous?.id !== item?.id) {
        if (previous) await tx.ownedEquipment.update({where: {id: previous.id}, data: {equippedSpecies: null, equipSlot: null}});
        if (item) await tx.ownedEquipment.update({where: {id: item.id}, data: {equippedSpecies: species, equipSlot: slot}});
        if (previous && item?.equippedSpecies) await tx.ownedEquipment.update({where: {id: previous.id}, data: {equippedSpecies: item.equippedSpecies, equipSlot: item.equipSlot}});
      }
      return equipment(tx, profileId);
    });
  }

  @AccountLimit('pveStart')
  @Post('opening/start') @HttpCode(200)
  @ApiContract('Start campaign with a random board and fixed team build', { session: true, body: object({stage:{type:'integer'}}), response: startResponse })
  async startOpening(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    const {stage} = objectInput(body, ['stage']);
    if (typeof stage !== 'number' || !Number.isInteger(stage) || !OPENING[stage-1]) fail(400,'INVALID_ENCOUNTER','Unknown encounter.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      const {team, builds, openingCleared} = await equippedTeam(tx, profile.id);
      if (!team.length || stage > openingCleared + 1) fail(409,'ENCOUNTER_LOCKED','This encounter is unavailable.');
      await tx.battleStart.deleteMany({where:{profileId:profile.id, createdAt:{lt:new Date(Date.now()-86400000)}}});
      // Keep the seed with the immutable team snapshot so completion replays
      // exactly the issued battle, including an enemy opening turn.
      const seed = randomInt(0x100000000);
      const start = await tx.battleStart.create({data:{profileId:profile.id, stage, rules:WOODS_BALANCE_RULES, team:{team, builds, seed}}});
      return {battleId:start.id, rules:start.rules, seed, team, builds};
    });
  }

  @AccountLimit('pveComplete')
  @Post('opening/complete') @HttpCode(200)
  @ApiContract('Complete a campaign encounter', { session: true, body: openingBody, response: openingResponse, errors: [400, 401, 403, 409] })
  async completeOpening(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    const { stage, moves, battleId: submittedId } = objectInput(body, ['stage', 'moves', 'battleId']);
    if (submittedId !== undefined && !validId(submittedId)) fail(400, 'INVALID_START', 'Invalid battle ID.');
    // PostgreSQL treats UUID case as equivalent, so the ledger key must do the same.
    const battleId = submittedId?.toLowerCase();
    if (typeof stage !== 'number' || !Number.isInteger(stage) || stage < 1 || stage > OPENING.length)
      fail(400, 'INVALID_ENCOUNTER', 'Unknown campaign encounter.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      const current = await roster(tx, profile.id);
      if (!battleId && stage <= current.openingCleared) return current;
      if (battleId) {
        const prior = await tx.economyTransaction.findUnique({
          where: { profileId_kind_requestKey: { profileId: profile.id, kind: 'PVE_REWARD', requestKey: battleId } },
          include: { campaignReceipt: true },
        });
        if (prior) {
          if (prior.argument !== String(stage)) fail(409, 'INVALID_START', 'Start the encounter again.');
          const saved = prior.campaignReceipt;
          if (!saved) return { ...current, scalesGranted: 1 }; // A receipt from the original scale-only rules.
          const victory = woodsReceipt(saved.reward, saved.pending);
          return { ...current, victory, ...(victory.leafwing ? { reward: 'leafwing' as const } : {}) };
        }
      }
      if (stage > current.openingCleared + 1) fail(409, 'ENCOUNTER_LOCKED', 'Clear the previous encounter first.');
      if (!battleId) fail(400,'START_REQUIRED','Start the encounter before submitting moves.');
      const start = await tx.battleStart.findFirst({where:{id:battleId, profileId:profile.id, stage, rules:{in:[1, EQUIPMENT_BATTLE_RULES, PET_SKILL_RULES, ENEMY_SKILL_RULES, WOODS_BALANCE_RULES]}}});
      if (!start) fail(409,'INVALID_START','Start the encounter again.');
      // Reuse the issued rules and build, even if the player's team changed.
      const {team, builds, seed} = start.team as unknown as BattleSnapshot;
      const battle = team.length ? replayOpeningVictory(stage, team, moves, builds, seed, start.rules) : undefined;
      if (!battle) fail(400, 'INVALID_VICTORY', 'The submitted moves did not win this encounter.');
      const earnsLeafwing = stage === 1 && !current.pets.some(pet => pet.species === 'leafwing');
      if (stage === 1) await grantPet(tx, profile.id, 'leafwing');
      if (stage > current.openingCleared)
        await tx.playerProfile.update({ where: { id: profile.id }, data: { openingCleared: stage } });
      const victory = await recordWoodsVictory(tx, profile.id, battleId, stage, victoryStars(battle), earnsLeafwing);
      const updated = await roster(tx, profile.id);
      return { ...updated, victory, ...(victory.leafwing ? { reward: 'leafwing' as const } : {}) };
    });
  }

  @AccountLimit('claim')
  @Post('opening/claim-pending') @HttpCode(200)
  @ApiContract('Collect saved campaign items after making bag space', { session: true, body: object({}), response: campaignClaimSchema })
  claimOpeningRewards(@Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      const claimed = await claimWoodsRewards(tx, profile.id);
      const pending = await tx.campaignRewardReceipt.count({ where: { profileId: profile.id, pending: { isEmpty: false } } });
      return { claimed, pending };
    }, { timeout: 15000 });
  }

  @Post('onboarding') @HttpCode(200)
  @ApiContract('Tạo nhân vật', { session: true, body: onboardingBody, response: userResponse, description: 'Avatar mặc định crystal-dragon. Gửi lại cùng tên chuẩn hóa và avatar trả thành công. Không thể đổi tên đã xác nhận. Lỗi: INVALID_PLAYER_NAME, PLAYER_NAME_RESERVED, INVALID_AVATAR, PLAYER_NAME_TAKEN, PROFILE_ALREADY_COMPLETED.', errors: [400, 401, 403, 409, 413, 429] })
  onboarding(@Body() body: unknown, @Req() req: AuthenticatedRequest) { return this.save(body, req, false); }

  @Post('avatar') @HttpCode(200)
  @ApiContract('Đổi avatar nhân vật', { session: true, body: object({ avatarKey: avatarSchema }), response: object({ player: playerSchema }), description: 'Yêu cầu đã tạo nhân vật. Lỗi nghiệp vụ: INVALID_AVATAR hoặc PROFILE_REQUIRED.', errors: [400, 401, 403, 413, 429] })
  changeAvatar(@Body() body: unknown, @Req() req: AuthenticatedRequest) { return this.save(body, req, true); }

  private async save(body: unknown, req: AuthenticatedRequest, avatarOnly: boolean) {
    const input = objectInput(body, avatarOnly ? ['avatarKey'] : ['playerName', 'avatarKey']);
    const avatarKey = avatar(input.avatarKey ?? (avatarOnly ? null : 'crystal-dragon'));
    const playerName = avatarOnly ? '' : nameInput(input.playerName);
    try {
      return await this.db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "AuthSession" WHERE id = ${req.auth.sessionId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${req.auth.user.id}::uuid FOR UPDATE`;
        const current = await this.auth.current(readToken(req), tx);
        let profile = current.user.profile;
        if (avatarOnly) {
          if (!profile?.onboardingCompletedAt) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
          await tx.playerProfile.update({ where: { id: profile.id }, data: { avatarKey } });
        } else {
          const [row] = await tx.$queryRaw<{ key: string }[]>`SELECT lower(normalize(${playerName}, NFC) COLLATE "pg_catalog"."pg_c_utf8") AS key`;
          const normalizedPlayerName = row!.key;
          if (['admin', 'administrator', 'moderator', 'system', 'support', 'gemora'].includes(normalizedPlayerName)) fail(400, 'PLAYER_NAME_RESERVED', 'Please choose another name.');
          if (profile?.onboardingCompletedAt) {
            if (profile.normalizedPlayerName !== normalizedPlayerName || profile.avatarKey !== avatarKey) fail(409, 'PROFILE_ALREADY_COMPLETED', 'Your player has already been created.');
          } else {
            if (!profile) profile = await tx.playerProfile.create({ data: { userId: current.user.id, displayName: 'Adventurer' } });
            await tx.playerProfile.update({ where: { id: profile.id }, data: { playerName, normalizedPlayerName, avatarKey, onboardingCompletedAt: new Date() } });
          }
          await lockProfile(tx, profile!.id);
          await grantPet(tx, profile!.id, 'gem');
        }
        const user = publicUser((await this.auth.current(readToken(req), tx)).user);
        return avatarOnly ? { player: user.player } : { user };
      });
    } catch (error) {
      const e = error as { code?: string };
      if (e.code === 'P2002' && !avatarOnly) {
        const conflicts = await this.db.$queryRaw<{ id: string }[]>`SELECT id FROM "PlayerProfile" WHERE "normalizedPlayerName" = lower(normalize(${playerName}, NFC) COLLATE "pg_catalog"."pg_c_utf8") AND "userId" <> ${req.auth.user.id}::uuid`;
        if (conflicts.length) fail(409, 'PLAYER_NAME_TAKEN', 'This name is already taken.');
      }
      throw error;
    }
  }
}

@Module({ imports: [AuthModule], controllers: [PlayersController, EconomyController] })
export class PlayersModule {}
