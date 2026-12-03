import { Body, Controller, Get, HttpCode, HttpException, Inject, Module, Post, Query, Req, UseGuards } from '@nestjs/common';
import { OPENING, winsOpening } from '@gemora/game-core/opening';
import { randomInt } from 'node:crypto';
import { grantPet, lockProfile, roster } from './roster.js';
import { isBattleSpecies } from '@gemora/game-core/catalog';
import { economySnapshot, grantVictoryScale } from './economy.js';
import { equipment, grantStarterGear, requireEquipmentRoom, equippedTeam, type BattleSnapshot } from './equipment.js';
import { EconomyController } from './economy.controller.js';
import { openingBody, openingResponse, rosterSchema, gearList, gearBody, startResponse } from '../api/api-contracts.js';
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
    const { species, slot, itemId } = objectInput(body, ['species', 'slot', 'itemId']);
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
      if (previous && !item) await requireEquipmentRoom(tx, profileId, 1);
      if (previous?.id !== item?.id) {
        if (previous) await tx.ownedEquipment.update({where: {id: previous.id}, data: {equippedSpecies: null, equipSlot: null}});
        if (item) await tx.ownedEquipment.update({where: {id: item.id}, data: {equippedSpecies: species, equipSlot: slot}});
        if (previous && item?.equippedSpecies) await tx.ownedEquipment.update({where: {id: previous.id}, data: {equippedSpecies: item.equippedSpecies, equipSlot: item.equipSlot}});
      }
      return equipment(tx, profileId);
    });
  }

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
      const start = await tx.battleStart.create({data:{profileId:profile.id, stage, rules:1, team:{team, builds, seed}}});
      return {battleId:start.id, seed, team, builds};
    });
  }

  @Post('opening/complete') @HttpCode(200)
  @ApiContract('Complete a campaign encounter', { session: true, body: openingBody, response: openingResponse, errors: [400, 401, 403, 409] })
  async completeOpening(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const profile = publicUser(req.auth.user).player;
    if (!profile) fail(403, 'PROFILE_REQUIRED', 'Create your player first.');
    const { stage, moves, battleId } = objectInput(body, ['stage', 'moves','battleId']);
    if (battleId !== undefined && !validId(battleId)) fail(400,'INVALID_START','Invalid battle ID.');
    if (typeof stage !== 'number' || !Number.isInteger(stage) || stage < 1 || stage > OPENING.length)
      fail(400, 'INVALID_ENCOUNTER', 'Unknown campaign encounter.');
    return this.db.$transaction(async tx => {
      await lockProfile(tx, profile.id);
      const current = await roster(tx, profile.id);
      if (!battleId && stage <= current.openingCleared) return current;
      if (battleId) {
        const prior = await tx.economyTransaction.findUnique({where:{profileId_kind_requestKey:{
          profileId:profile.id, kind:'PVE_REWARD', requestKey:battleId
        }}});
        if (prior && prior.argument === String(stage)) return { ...current, scalesGranted: 1 };
      }
      if (stage > current.openingCleared + 1) fail(409, 'ENCOUNTER_LOCKED', 'Clear the previous encounter first.');
      if (!battleId) fail(400,'START_REQUIRED','Start the encounter before submitting moves.');
      const start = await tx.battleStart.findFirst({where:{id:battleId, profileId:profile.id, stage, rules:1}});
      if (!start) fail(409,'INVALID_START','Start the encounter again.');
      const {team, builds, seed} = start.team as unknown as BattleSnapshot;
      if (!team.length || !winsOpening(stage, team, moves, builds, seed)) fail(400, 'INVALID_VICTORY', 'The submitted moves did not win this encounter.');
      await grantVictoryScale(tx, profile.id, battleId, stage);
      if (stage <= current.openingCleared) return { ...current, scalesGranted: 1 };
      const earnsLeafwing = stage === 1 && !current.pets.some(pet => pet.species === 'leafwing');
      if (stage === 1) await grantPet(tx, profile.id, 'leafwing');
      await tx.playerProfile.update({ where: { id: profile.id }, data: { openingCleared: stage } });
      const updated = await roster(tx, profile.id);
      return earnsLeafwing && updated.pets.some(pet => pet.species === 'leafwing')
        ? { ...updated, reward: 'leafwing', scalesGranted: 1 }
        : { ...updated, scalesGranted: 1 };
    });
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
