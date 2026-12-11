import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger';
import { equipmentEffects } from '@gemora/game-core';

const string = (extra: Partial<SchemaObject> = {}): SchemaObject => ({ type: 'string', ...extra });
export const object = (properties: Record<string, SchemaObject>, required = Object.keys(properties)): SchemaObject => ({ type: 'object', properties, required, additionalProperties: false });
const uuid = string({ format: 'uuid' });
export const avatarKey = string({ enum: ['crystal-dragon', 'moon', 'sun', 'leaf', 'crystal'], example: 'crystal-dragon' });
export const playerSchema = object({ id: uuid, playerName: string({ example: 'Anh Sao' }), avatarKey, onboardingCompletedAt: string({ format: 'date-time' }) });
const methods = object({ password: { type: 'boolean' }, google: { type: 'boolean' } });
export const userSchema = object({
  id: uuid, email: string({ format: 'email' }), role: string({ enum: ['PLAYER', 'ADMIN'] }),
  profile: { ...object({ id: uuid, displayName: string() }), nullable: true },
  player: { ...playerSchema, nullable: true }, onboardingState: string({ enum: ['READY', 'NEEDS_PROFILE'] }), authMethods: methods,
});
export const userResponse = object({ user: userSchema });
export const providersResponse = methods;
const email = string({ example: 'swagger-player@example.test', description: 'Được trim và chuyển chữ thường; tối đa 300 ký tự đầu vào, 254 sau chuẩn hóa.' });
const password = string({ minLength: 1, maxLength: 128, format: 'password', example: 'Gemora test password 2026!' });
export const loginBody = object({ email, password });
export const registerBody = object({ email, password: { ...password, minLength: 15 }, displayName: string({ description: 'Tên hiển thị tài khoản cũ, không phải tên nhân vật. Mặc định Adventurer; 2–50 ký tự sau trim.', example: 'Adventurer' }) }, ['email', 'password']);
export const linkBody = object({ password });
export const onboardingBody = object({
  playerName: string({ maxLength: 128, example: 'Anh Sao', description: 'Chuẩn hóa NFC, trim và gộp khoảng trắng. Sau chuẩn hóa: 3–16 ký tự, bắt đầu bằng chữ/số, cho phép chữ, số, dấu kết hợp, khoảng trắng và _. Không dùng tên dành riêng. Tên duy nhất không phân biệt hoa/thường, có phân biệt dấu.' }),
  avatarKey: { ...avatarKey, default: 'crystal-dragon' },
}, ['playerName']);
const integer: SchemaObject = { type: 'integer' };
export const rosterSchema = object({
  openingCleared: integer,
  campaignProgress: { type: 'array', items: object({ realm: string(), stage: integer, bestStars: integer, rewardedStars: integer }) },
  pendingCampaignRewards: integer,
  pets: { type: 'array', items: object({
  species: string(), name: string(), element: string(), level: integer, exp: integer, levelCap: integer, slot: { ...integer, nullable: true }
}) } });
const statsSchema = object({
  atk: integer, maxHp: integer, speed: { type: 'number', example: 100.1 }, critRateBp: integer,
  critDamageBp: integer, dodgeRateBp: integer,
  equipmentSet: string({ enum: Object.keys(equipmentEffects) }),
}, ['atk', 'maxHp', 'speed', 'critRateBp', 'critDamageBp', 'dodgeRateBp']);
export const openingResponse = object({
  ...rosterSchema.properties,
  reward: string({ enum: ['leafwing'] }),
  scalesGranted: integer,
  victory: object({
    stars: { ...integer, enum: [1, 2, 3] },
    firstReward: { type: 'boolean' },
    leafwing: { type: 'boolean' },
    prizes: { type: 'array', items: object({
      kind: string({ enum: ['gold', 'egg', 'stone', 'berry', 'scale', 'ticket'] }),
      quantity: integer,
      chest: string({ enum: ['forest', 'eggs'] }),
    }, ['kind', 'quantity']) },
    pending: { type: 'array', items: integer },
  }),
}, ['openingCleared', 'pets', 'campaignProgress', 'pendingCampaignRewards']);
export const campaignClaimSchema = object({ claimed: integer, pending: integer });
const bonusSchema = object({atkFlat:integer,hpFlat:integer,speedFlat:integer,critRateBp:integer,critDamageBp:integer,dodgeRateBp:integer});
export const gearBody = object({species:string(),slot:{...integer,minimum:1,maximum:3},itemId:{...uuid,nullable:true},expected:object({targetId:{...uuid,nullable:true},fromPet:string({nullable:true}),fromSlot:{...integer,nullable:true}})},['species','slot','itemId']);
export const gearList: SchemaObject = {type:'array',items:object({id:uuid,itemCode:string(),name:string(),equippedSpecies:{...string(),nullable:true},equipSlot:{...integer,nullable:true},stars:{...integer,nullable:true},level:integer,baseBonus:bonusSchema,bonus:bonusSchema})};
export const inventorySchema = object({
  equipment:object({capacity:integer,used:integer,entries:gearList}),
  items:object({capacity:integer,used:integer,entries:{type:'array',items:object({itemCode:string(),quantity:integer,item:object({name:string()})})}})
});
export const startResponse = object({battleId:uuid,rules:integer,seed:{type:'integer',minimum:0,maximum:4294967295},team:{type:'array',items:string()},builds:{type:'object',additionalProperties:statsSchema}});
export const openingBody = object({ battleId: uuid, stage: { ...integer, minimum: 1, maximum: 10 }, moves: { type: 'array', maxItems: 160, items: { type: 'array', items: { oneOf: [string(), integer] } } } }, ['battleId','stage','moves']);
export const economySchema = object({ balances: object({ GOLD: integer }),
    checkIn: object({ gameDate: string({ format: 'date' }), serverTime: string({ format: 'date-time' }), nextResetAt: string({ format: 'date-time' }), claimedDays: integer,
      canClaim: { type: 'boolean' }, rewards: { type: 'array', items: object({ eggs: integer, gold: integer }) } }),
    inventory: { type: 'array', items: object({ itemCode: string(), quantity: integer, item: object({ name: string() }) }) },
    banner: object({ pool: string(), version: string(), fiveWithin: integer, pullsSince4Plus: integer, pullsSince5: integer }),
  });
export const homeResponse = object({ player: playerSchema, roster: rosterSchema, economy: economySchema, features: object({
  adventure: string({ enum: ['opening'] }), arena: string({ enum: ['coming_soon'] }), team: string({ enum: ['available'] }), heroes: string({ enum: ['available'] }), inventory: string({ enum: ['available'] })
}) });
const errorSchema = object({ statusCode: { type: 'integer' }, message: string(), code: string({ description: 'Chỉ có ở một số lỗi nghiệp vụ.' }) }, ['statusCode', 'message']);
const errors: Record<number, string> = {
  400: 'Dữ liệu không hợp lệ.', 401: 'Chưa đăng nhập, phiên hết hạn hoặc thông tin xác thực không đúng.',
  403: 'Origin không khớp APP_ORIGIN, thiếu Content-Type application/json hoặc chưa tạo nhân vật (PROFILE_REQUIRED).',
  404: 'The requested resource was not found.',
  409: 'Email/tên đã được sử dụng hoặc nhân vật đã được tạo.', 413: 'Payload vượt 16 KB.',
  429: 'Vượt giới hạn gọi API; xem Retry-After.', 500: 'Lỗi xử lý nội bộ.', 503: 'Dịch vụ chưa sẵn sàng.',
};

// Explicit schemas also work in tsx development, without a compiler plugin.
export function ApiContract(summary: string, options: {
  description?: string; body?: SchemaObject; response?: SchemaObject; status?: number;
  session?: boolean; errors?: number[]; headers?: Record<string, { description: string; schema: SchemaObject }>;
} = {}) {
  return applyDecorators(
    ApiOperation({ summary, description: options.description }),
    ApiResponse({ status: options.status ?? 200, description: 'Thành công.', ...(options.response ? { schema: options.response } : {}), ...(options.headers ? { headers: options.headers } : {}) }),
    ...(options.body ? [ApiBody({ required: true, schema: options.body })] : []),
    ...(options.session ? [ApiCookieAuth('session')] : []),
    ...[...new Set([...(options.errors ?? []), 429, 500])].map(status => ApiResponse({
      status,
      description: errors[status],
      schema: errorSchema,
      ...(status === 429 ? { headers: { 'Retry-After': { description: 'Waiting time in seconds.', schema: { type: 'integer' } } } } : {}),
    })),
  );
}

export const sessionHeader = { 'Set-Cookie': { description: 'Cookie phiên HttpOnly do trình duyệt quản lý.', schema: string() } };
export const redirectHeader = { Location: { description: 'Địa chỉ chuyển hướng của trình duyệt.', schema: string({ format: 'uri' }) } };
