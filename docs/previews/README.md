# Gemora · Xem và nghe thử

[Thư viện âm thanh](sfx.html) mở trực tiếp từ repo. Nghe từng hiệu ứng hoặc ba chuỗi ghép ngọc, khiên và mở thưởng. [Kế hoạch và nguồn SFX](../art/SFX_PLAN.md).

| Màn hình | Ảnh và video |
| --- | --- |
| Trang đầu và tài khoản | [Play Now](play-now/landing-desktop.png) · [Đăng nhập](play-now/login-mobile.png) · [Đăng ký](play-now/register-mobile.png) |
| Tạo nhân vật | [Desktop](onboarding/create-player-desktop.png) · [Mobile](onboarding/create-player-mobile.png) · [Chọn avatar](onboarding/avatar-picker-desktop.png) |
| Sảnh có lối vào Practice | [Desktop](home/home-practice-desktop.png) · [Mobile](home/home-practice-mobile.png) · [Bag](home/home-bag-mobile.png) · [Forge](home/home-forge-desktop.png) |
| Bản đồ PvE | [Năm đảo](campaign/pve-islands-world-desktop.png) · [Mobile](campaign/pve-islands-world-mobile.png) · [Điều kiện mở đảo](campaign/pve-minimal-lock-mobile.png) · [Chi tiết thử thách](campaign/pve-minimal-details-mobile.png) |
| Phòng tập | [Desktop](training/board-desktop-v5.png) · [Mobile](training/board-mobile-v5.png) · [360 px](training/board-small-v5.png) · [Ultimate](training/ultimate-ready-v5.png) · [Video trước](training/battle-before.webm) và [sau](training/battle-after.webm) |
| Quân cờ và linh thú | [Ảnh kiểm tra quân cờ](board/asset-review.png) · [Báo cáo asset](board/asset-report.json) · [GIF và báo cáo chuyển động](companion-animation/) |

Chạy `npm run dev:game` rồi mở `/?preview=create-player`, `/?preview=home`, `/?preview=campaign` hoặc `/practice`. Ảnh laptop, tablet và GIF trong [thư mục sảnh](home/) minh họa bố cục và chuyển động ở phiên bản trước khi thêm Practice.

## Artwork

Tạo mới bằng công cụ tạo ảnh tích hợp, dùng ảnh người dùng gửi làm tham chiếu phong cách; không sao chép nhân vật hay logo trong tham chiếu.

- Background: `apps/game-client/public/art/cute-crystal-island.webp`.
- Linh thú nền trong suốt: `apps/game-client/public/art/gemora-baby-dragon.webp`.
- Background fantasy trước đó giữ tại `assets/source/runtime/art/crystal-sanctuary.png`.

### Prompt background

Use case: stylized-concept. Create a new ORIGINAL browser RPG home island environment background for Gemora. Use attached screenshots only as broad art-style inspiration: cute 2010s cartoon webgame, hand-painted 2D cel-shaded art, bold warm dark outlines, cheerful saturated colors, chunky rounded architecture, NOT realistic epic fantasy. No copied characters, no logos, no text, no interface elements. Landscape wide 16:9. A cute lush emerald green floating island in turquoise sky with puffy white clouds, isometric three-quarter game-camera view. A round little crystal shrine with enormous faceted lavender crystal and small gold trim in upper middle-left; inviting pale stone circular paths through bright green lawn, bushes shaped like puffballs, pink flowers, purple crystal clusters, small cozy orange-roofed magical houses near edges, waterfall and dangling vines at island edge. Central lower-middle area broad open grassy clearing for a creature companion. Tiny stone arena gate on right and blue forest portal in upper left, balanced as landmarks. Island fills most of screen edge-to-edge, medium-close game map view, no huge ocean empty space. Clear painted forms and thick outlines like cute pet-collecting webgames, sunny azure sky, turquoise, spring-green grass, yellow-orange accents. Background is meant behind wooden/paper UI panels, keep center uncluttered. No people, no monsters, no HUD. Crisp polished illustration 1536x1024 or wider.

### Prompt linh thú

Use case: stylized-concept. Original creature mascot asset for a cute cartoon browser RPG called Gemora. One full-body small chubby baby crystal dragon, very large friendly round head, teal mint body, soft cream belly and muzzle, big amber expressive eyes, little rounded lavender crystal horns and tiny crystal winglets, stubby feet, curling tail with a crystal tip, pink cheeks, small neckerchief in warm orange held with gold gem clasp. Cheerful open-mouth smile and one tiny paw raised waving. Compact silhouette, 3/4 view facing right, standing, whole body visible including tail, centered with margin all around. Adorable 2D hand-painted cartoon cel shading, thick smooth dark navy outlines, simple rounded shapes, bright saturated colors, polished game mascot illustration. Genuine transparent background, no scene, no ground plane, no text, no UI, no logo. Inspired by the broad chibi creature appeal of the reference screenshot, but invent an entirely new design and do not copy any existing Pokemon, Pockie or game character.
