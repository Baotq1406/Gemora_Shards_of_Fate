// One list for the offline exporter and the file:// listening page. Nothing here
// is loaded by the game. Paths inside each original ZIP are case sensitive.
const sfxPacks = {
  ui: ['kenney_interface-sounds.zip', 'Audio', 'ogg'],
  hit: ['kenney_impact-sounds.zip', 'Audio', 'ogg'],
  rpg: ['kenney_rpg-audio.zip', 'Audio', 'ogg'],
  magic: ['magic-sfx.zip', 'WAV', 'wav'],
};

const sfxFiles = {
  'button-click': 'Click_sound_effect.mp3',
};

// duration in ms, target peak in dBFS. Each take starts at its first transient.
// Use short, dry sounds for loops of player actions. Reserve long tails for
// reveals. Bell notes use MIDI pitches, with A4 = 69 to match Prism Shrine.
function cue(label, duration, peak, ...layers) {
  return { label, duration, peak, layers };
}
function take(source, at = 0, gain = 1, speed = 1) {
  return { source, at, gain, speed };
}
function bell(note, at = 0, gain = 0.35, decay = 320) {
  return { note, at, gain, decay };
}

const sfxMixes = {
  ui: {
    // The master includes two attacks about 80 ms apart. Use the first for a single press.
    tap: cue('Chạm nút', 76, -13, take('button-click')),
    back: cue('Quay lại', 100, -13, take('ui/back_002', 0, 1, 0.86)),
    confirm: cue('Xác nhận', 260, -10, take('ui/toggle_001', 0, 0.6), bell(76, 4, 0.43, 160), bell(81, 64, 0.37, 210)),
    page: cue('Lật trang', 228, -14, take('rpg/bookFlip3'), take('ui/drop_003', 16, 0.32)),
    blocked: cue('Chưa thể thực hiện', 158, -12, take('ui/error_004', 0, 0.65, 0.88), take('hit/impactWood_light_004', 64, 0.7)),
  },
  board: {
    swap: cue('Đổi chỗ ngọc', 137, -12, take('ui/drop_002', 0, 0.84), take('rpg/cloth4', 2, 0.5, 1.6), take('ui/glass_005', 52, 0.35)),
    invalid: cue('Đổi sai · trả ngọc', 195, -12, take('ui/back_004'), take('ui/drop_004', 65, 0.75, 0.78)),
    match: cue('Ghép 3', 236, -9, take('hit/impactGlass_light_004'), bell(76, 1, 0.52, 240), bell(88, 23, 0.12, 140)),
    cascade: cue('Combo rơi · nhịp 2', 250, -9, take('hit/impactGlass_light_002'), bell(78, 1, 0.5, 245), bell(90, 25, 0.14, 145)),
    chain: cue('Combo rơi · nhịp 3+', 268, -9, take('hit/impactGlass_light_000'), bell(81, 1, 0.47, 270), bell(93, 29, 0.14, 150)),
    double: cue('Ghép 4 · tạo ×2', 402, -8, take('ui/glass_006'), bell(76, 3, 0.49, 250), take('ui/glass_002', 85, 0.58), bell(83, 87, 0.44, 330)),
    burst: cue('Ghép T/L · nổ 3×3', 440, -6, take('hit/impactPunch_heavy_002'), take('hit/impactGlass_heavy_001', 5, 0.9), take('hit/impactGlass_light_003', 59, 0.65), bell(69, 19, 0.36, 370)),
    prism: cue('Ghép 5+ · Fate Prism', 825, -6, take('hit/impactBell_heavy_003', 0, 0.63), take('hit/impactGlass_medium_001', 9), bell(69, 0, 0.52, 480), bell(76, 52, 0.44, 520), bell(81, 101, 0.35, 550), bell(85, 145, 0.31, 660), bell(88, 201, 0.21, 580)),
    land: cue('Ngọc đáp xuống', 104, -17, take('hit/impactWood_light_002'), take('ui/drop_001', 27, 0.49, 0.93)),
  },
  battle: {
    switch: cue('Đổi pet', 308, -10, take('rpg/cloth1', 0, 0.94, 1.55), take('ui/drop_003', 171, 0.62), bell(73, 180, 0.19, 130)),
    hit: cue('Đòn đánh thường', 291, -8, take('hit/impactPunch_medium_001'), take('hit/impactGeneric_light_002', 6, 0.74)),
    critical: cue('Đòn chí mạng', 398, -6, take('hit/impactPunch_heavy_003'), take('hit/impactMetal_medium_002', 3, 0.84), take('hit/impactGlass_medium_002', 35, 0.65)),
    dodge: cue('Né đòn', 214, -12, take('rpg/cloth2', 0, 1, 1.45)),
    guard: cue('Dựng khiên', 372, -9, take('hit/impactGlass_medium_004'), take('hit/impactMetal_medium_001', 8, 0.33), bell(64, 1, 0.49, 370), bell(71, 40, 0.27, 310)),
    block: cue('Khiên đỡ đòn', 210, -10, take('hit/impactSoft_medium_001'), take('hit/impactMetal_heavy_000', 6, 0.56)),
    break: cue('Khiên vỡ', 411, -8, take('hit/impactGlass_heavy_000'), take('hit/impactGlass_light_001', 37, 0.79, 1.08), take('ui/glass_001', 92, 0.56, 0.88)),
    heal: cue('Hồi HP', 650, -10, take('magic/heal-chime', 0, 1, 1.36)),
    mana: cue('Nhận Mana', 330, -11, take('ui/drop_001', 0, 0.8), bell(81, 0, 0.4, 220), bell(88, 72, 0.24, 240)),
    rage: cue('Đầy Nộ', 550, -8, take('hit/impactBell_heavy_002', 0, 0.76), bell(57, 2, 0.5, 400), bell(64, 69, 0.44, 420), bell(69, 132, 0.32, 400)),
    warning: cue('Quái báo chiêu', 489, -9, take('hit/impactWood_heavy_004'), bell(62, 4, 0.43, 190), take('hit/impactWood_heavy_002', 170, 0.92), bell(61, 172, 0.45, 310)),
  },
  skills: {
    fire: cue('Lửa · Emberhorn', 555, -7, take('magic/fireball-cast'), take('hit/impactPunch_medium_003', 42, 0.6)),
    frost: cue('Băng · Frostshell', 671, -8, take('magic/ice-cast'), take('hit/impactGlass_medium_003', 12, 0.48)),
    water: cue('Sóng nước · Coralfin', 591, -9, take('magic/poison-bubble', 0, 0.8, 1.22), take('rpg/cloth4', 15, 0.53), bell(81, 87, 0.32, 440)),
    leaf: cue('Lá đan · Leafwing', 468, -9, take('rpg/bookFlip2', 0, 0.9, 1.2), take('rpg/cloth4', 66, 0.64), take('hit/impactWood_light_003', 112, 0.58), bell(76, 115, 0.36, 350)),
    light: cue('Ánh sáng · Auralis', 745, -9, take('ui/glass_001', 0, 0.62), bell(73, 2, 0.46, 680), bell(80, 40, 0.31, 630), bell(85, 81, 0.26, 630), bell(88, 133, 0.2, 590)),
    dark: cue('Nhật thực · Noctyra', 726, -8, take('rpg/cloth3', 0, 0.75, 0.82), take('hit/impactBell_heavy_003', 16, 0.8, 0.72), bell(52, 0, 0.54, 680), bell(59, 64, 0.36, 540), bell(67, 111, 0.24, 460)),
    charge: cue('Tụ lực Ultimate', 838, -10, take('magic/charge-up', 0, 1, 1.32)),
  },
  summon: {
    awaken: cue('Ấn triệu hồi thức tỉnh', 635, -13, take('hit/impactSoft_medium_001', 0, 0.35, 0.72), bell(57, 8, 0.42, 530), bell(64, 132, 0.27, 480)),
    orbit: cue('Tinh thể xoay quanh ấn', 880, -16, take('ui/glass_005', 0, 0.24, 0.88), bell(76, 14, 0.28, 185), bell(69, 349, 0.23, 165), bell(76, 586, 0.32, 170), bell(81, 761, 0.22, 115)),
    launch: cue('Vệt sáng phóng lên', 415, -11, take('rpg/cloth2', 0, 0.62, 1.24), take('magic/charge-up', 18, 0.64, 1.7), bell(88, 271, 0.17, 140)),
    portal: cue('Cổng Prism mở', 615, -9, take('hit/impactSoft_heavy_001', 0, 0.7, 0.9), take('hit/impactGlass_medium_001', 16, 0.43, 0.85), bell(57, 5, 0.42, 490), bell(76, 94, 0.24, 510)),
    lift: cue('Nhấc thẻ lên', 127, -16, take('rpg/bookFlip2', 0, 0.72, 1.48), take('rpg/cloth4', 10, 0.28, 1.25)),
    gallery: cue('Chuyển pet trưng bày', 144, -16, take('rpg/cloth1', 0, 0.7, 1.5), bell(76, 62, 0.14, 80)),
    ledger: cue('Mở sổ triệu hồi', 290, -15, take('rpg/bookFlip3', 0, 0.68, 0.84), take('hit/impactWood_light_001', 158, 0.24), bell(69, 165, 0.12, 120)),
    egg: cue('Vỏ trứng nứt', 219, -10, take('hit/impactWood_light_000'), take('ui/click_001', 11, 0.87), take('hit/impactGlass_light_004', 51, 0.65, 1.19), take('ui/click_005', 88, 0.57)),
    chest: cue('Bật khóa rương gỗ', 416, -10, take('rpg/metalLatch', 0, 0.84), take('rpg/creak3', 52, 0.58), take('hit/impactWood_medium_002', 201, 0.75)),
    'reveal-3': cue('3★ · Xanh dương', 506, -9, take('ui/glass_002', 0, 0.67), bell(69, 0, 0.54, 400), bell(76, 77, 0.38, 420)),
    'reveal-4': cue('4★ · Tím', 796, -8, take('hit/impactGlass_medium_000', 0, 0.7), bell(69, 0, 0.52, 570), bell(76, 72, 0.42, 540), bell(81, 138, 0.36, 650)),
    'reveal-5': cue('5★ · Vàng', 1280, -6, take('hit/impactPunch_heavy_001', 0, 0.86), take('hit/impactBell_heavy_000', 0, 0.6), bell(57, 0, 0.52, 900), bell(69, 16, 0.5, 650), bell(76, 72, 0.42, 620), bell(81, 132, 0.37, 800), bell(85, 190, 0.32, 860), bell(88, 280, 0.28, 920), bell(93, 331, 0.16, 730)),
  },
  rewards: {
    gold: cue('Nhận vàng', 316, -10, take('rpg/handleCoins2'), bell(88, 14, 0.18, 204)),
    equip: cue('Gắn trang bị', 229, -10, take('rpg/handleSmallLeather', 0, 0.96), take('rpg/metalLatch', 53, 0.58)),
    forge: cue('Rèn trang bị', 565, -9, take('hit/impactMining_002'), take('hit/impactMetal_medium_001', 3, 0.65), bell(76, 68, 0.27, 450)),
    claim: cue('Đóng dấu nhận quà', 430, -9, take('hit/impactWood_medium_001'), take('rpg/bookClose', 12, 0.69), bell(81, 64, 0.43, 330)),
    victory: cue('Thắng trận', 1470, -7, take('hit/impactBell_heavy_002', 0, 0.67), bell(69, 2, 0.55, 510), bell(73, 124, 0.49, 470), bell(76, 244, 0.5, 540), bell(81, 430, 0.48, 970), bell(69, 434, 0.37, 960), bell(85, 495, 0.25, 890), bell(88, 565, 0.24, 830)),
    defeat: cue('Thua trận', 1160, -10, take('hit/impactSoft_heavy_001', 0, 0.75), bell(69, 2, 0.51, 480), bell(67, 205, 0.41, 520), bell(64, 400, 0.42, 720), bell(57, 407, 0.32, 730)),
  },
};

// A classic script also works from disk without a dev server or JSON fetch.
if (typeof module !== 'undefined') module.exports = { sfxFiles, sfxPacks, sfxMixes };
