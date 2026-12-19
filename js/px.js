'use strict';
// ---------------------------------------------------------------------------
// 8-bit pixel-art sprites for the player, fighter (dart), spacecraft (saucer); tanks come from PNGs (see drawTankPx).
// GENERATED from the vector art in hd.js (render -> 4x4 block majority downscale -> median-cut palette
// -> 1px outline), meant to be hand-touched-up: every sprite is plain ASCII rows + a per-sprite
// palette ('x' = outline). Used only in 8-BIT mode; 16/32-bit keep their vector art.
// ---------------------------------------------------------------------------
const PXART = {
  player: { rows: [
      '.............x.............',
      '............x0x............',
      '............x3x............',
      '...........xe30x...........',
      '...........xe31x...........',
      '...........x000x...........',
      '...........x030x...........',
      '...........x0e0x...........',
      '..........x00300x..........',
      '..........x00300x..........',
      '..........x0f010x..........',
      '.........x0ffb110x.........',
      '.........x0fa5a10x.........',
      '........xx0fab110xx........',
      '.......x0e0ff311010x.......',
      '.....xx0feeffe11e110xx.....',
      '...xx0effeeffe11e11110xx...',
      '..x08ffffeeffe11e1111140x..',
      '.x888ffffeeff311e11111444x.',
      '.x888fff000ffe11000111444x.',
      '.x888xxxx00ffe1100xxxx044x.',
      '..xxx.xx0ffffe10110xx.xxx..',
      '.....x0ffff0fe1011110x.....',
      '.....x000000000000000x.....',
      '......xxxxxxxxxxxxxxx......'],
    pal: { '0': '#201427', '1': '#4b505a', '2': '#4b5169', '3': '#475c93', '4': '#771e25', '5': '#72424e', '6': '#a53e30', '7': '#ab4957', '8': '#fd5e14', '9': '#d64f22', a: '#bc4345', b: '#637189', c: '#797f93', d: '#b58787', e: '#7b8eaa', f: '#9ca8bc', x: '#101018' } },
  playerS: { rows: [
      '.xx........................',
      'x05x.......................',
      'x0d0x......................',
      'x0dc0x.....................',
      'x0cccxxxxxxxxxxxxxx........',
      'x0ccc0000000000d900xx......',
      '.x00ddddddddddcddd000xxx...',
      'x1ccccc555555555555ccac0xx.',
      'x1000ccbb00000000ccccacc00x',
      'x0000400aaaaa00004440000xx.',
      '.xxxxxx000000000xxxxxxxx...',
      '.......xxxxxxxxx...........',
      '...........................',
      '...........................',
      '...........................'],
    pal: { '0': '#1d1022', '1': '#2d2d43', '2': '#403c4d', '3': '#474d5f', '4': '#56515a', '5': '#af404d', '6': '#4f5871', '7': '#645c71', '8': '#474f7a', '9': '#3752b2', a: '#5e6c82', b: '#97677a', c: '#828494', d: '#8798b0', x: '#101018' } },
  dart: [
  { rows: [
      '....xxxxxxxxxxx....',
      '...x00d00000000x...',
      '.xxxx0d9dc4000xxx..',
      'x8a000x0dc40x0008x.',
      'xaabddd0dc20ccc888x',
      'x0adddd0dc40dd4480x',
      '.x0c90d0dc40c0940x.',
      '..x00190dc419900x..',
      '...x0190dc41910x...',
      '...x00c0d940400x...',
      '....xxx09990xxx....',
      '......x00600x......',
      '.......x070x.......',
      '.......x060x.......',
      '.......x000x.......',
      '.......x040x.......',
      '........x4x........',
      '.........x.........'],
    pal: { '0': '#241625', '1': '#615851', '2': '#635d5c', '3': '#095381', '4': '#6c6669', '5': '#0f8ecb', '6': '#00bafd', '7': '#4adbff', '8': '#a4391d', '9': '#887b6d', a: '#ff8c01', b: '#eb8d34', c: '#aa9b89', d: '#c9bba8', x: '#101018' } },
  { rows: [
      '....xxxxxxxxxxx....',
      '...x0cc00000110x...',
      '.xxxx0c1cc1010xxx..',
      'x05000x0cc10x0002x.',
      'x55cccc0c910ccc122x',
      'x05cccd0cc10dc1120x',
      '.x0c30ccc910c0310x.',
      '..x00130c9103300x..',
      '...x0130cc10310x...',
      '...x0090c110100x...',
      '....xxx01110xxx....',
      '......x00600x......',
      '.......x080x.......',
      '.......x060x.......',
      '.......x000x.......',
      '.......x010x.......',
      '........x1x........',
      '.........x.........'],
    pal: { '0': '#231526', '1': '#794473', '2': '#2e6d1b', '3': '#8c5c84', '4': '#619c48', '5': '#9eeb3c', '6': '#efcf05', '7': '#b4ab93', '8': '#faef62', '9': '#b263ab', a: '#af78a4', b: '#b8abaa', c: '#ce71c6', d: '#ddc2c6', x: '#101018' } },
  { rows: [
      '....xxxxxxxxxxx....',
      '...x0bb00000880x...',
      '.xxxx0bab98080xxx..',
      'x57000x0b980x0005x.',
      'x07bbbb0b980999854x',
      'x07bbb6bb980698850x',
      '.x09a090b98090a80x.',
      '..x001a9b989aa00x..',
      '...x01a9b989a00x...',
      '...x0090b880800x...',
      '....xxx08880xxx....',
      '......x00300x......',
      '.......x050x.......',
      '.......x030x.......',
      '.......x000x.......',
      '.......x080x.......',
      '........x8x........',
      '.........x.........'],
    pal: { '0': '#21182c', '1': '#474654', '2': '#665948', '3': '#bf2c04', '4': '#8f7b12', '5': '#ad8d0c', '6': '#f7b418', '7': '#fde83d', '8': '#40557f', '9': '#4b81db', a: '#5974a6', b: '#6fa0f2', c: '#949eb2', d: '#d8cbb6', x: '#101018' } }],
  dartS: [
  { rows: [
      '.............xxx.',
      '............x000x',
      '.....xxxxx..x4bx.',
      '..xxx00000xx044x.',
      '.x0bbbbbbbbbbb0x.',
      'x0bbbb5553bbbbb4x',
      '.x0000000444400x.',
      '..xxxxxx0000000x.',
      '........x0000xx..',
      '.........xxxx....'],
    pal: { '0': '#211525', '1': '#4e4046', '2': '#694f4a', '3': '#d13c1c', '4': '#685e5c', '5': '#7f7467', '6': '#11466f', '7': '#767278', '8': '#7a7478', '9': '#837775', a: '#09a5e9', b: '#ae9f8d', x: '#101018' } },
  { rows: [
      '.............xxx.',
      '............x000x',
      '.....xxxxx..x55x.',
      '..xxx00000xx055x.',
      '.x0bbbbbbbbbbbbx.',
      'x0bbbb5555bbbbb5x',
      '.x0000500555500x.',
      '..xxxxxx0000000x.',
      '........x0000xx..',
      '.........xxxx....'],
    pal: { '0': '#221227', '1': '#452c41', '2': '#583a4f', '3': '#495c33', '4': '#46a038', '5': '#753d71', '6': '#a48300', '7': '#bf9a00', '8': '#717266', '9': '#efc500', a: '#81777c', b: '#bd63b6', x: '#101018' } },
  { rows: [
      '.............xxx.',
      '............x000x',
      '.....xxxxx..x88x.',
      '..xxx00000xx088x.',
      '.x0bbbbbbbbbbbbx.',
      'x0bbbb9997bbbbb8x',
      '.x0008880888800x.',
      '..xxxxxx0000000x.',
      '........x0000xx..',
      '.........xxxx....'],
    pal: { '0': '#1c1329', '1': '#382127', '2': '#373f5f', '3': '#762c17', '4': '#de2802', '5': '#8c7922', '6': '#8b8a52', '7': '#e4bc04', '8': '#334c87', '9': '#506794', a: '#7c787f', b: '#5488df', x: '#101018' } }],
  saucer: [
  { rows: [
      '...x..........x...',
      '..xax.xx..xx.xax..',
      '.x060x00xx00x060x.',
      '.xc60x0d0060xc60x.',
      '.xc600dba8b60c60x.',
      '.xb6000b00b00b60x.',
      '.xc6060dcc606c60x.',
      '.xb6160d00606b61x.',
      '.xc6000d55600c60x.',
      '.xc60xxd006xxc60x.',
      '.x000xx0660xx000x.',
      '..xxx..x66x..xxx..',
      '.......x00x.......',
      '........xx........'],
    pal: { '0': '#241626', '1': '#494246', '2': '#5b5455', '3': '#0673ae', '4': '#38c65b', '5': '#16b9f4', '6': '#6b605c', '7': '#a52814', '8': '#f11e0f', '9': '#945039', a: '#f36c06', b: '#8e8277', c: '#9f9389', d: '#cec3af', x: '#101018' } },
  { rows: [
      '...x..........x...',
      '..xbx.xx..xx.xbx..',
      '.x030x00xx00x030x.',
      '.x931x0d0040x931x.',
      '.x9310c9bb940931x.',
      '.x93100900940931x.',
      '.x9314ddcc444931x.',
      '.x93140d00404931x.',
      '.x93100dbb400931x.',
      '.x930xxd004xx930x.',
      '.x000xx0330xx000x.',
      '..xxx..x33x..xxx..',
      '.......x00x.......',
      '........xx........'],
    pal: { '0': '#201025', '1': '#4e1c4d', '2': '#693668', '3': '#70296f', '4': '#6f4569', '5': '#855d79', '6': '#4aa331', '7': '#a58600', '8': '#ac8d00', '9': '#996490', a: '#a2589b', b: '#c6e51f', c: '#bb5db5', d: '#db93cc', x: '#101018' } },
  { rows: [
      '...x..........x...',
      '..x9x.xx..xx.x9x..',
      '.x0a0x00xx00x0a0x.',
      '.xca1x0d99a0xca1x.',
      '.xca10dc99aa0ca1x.',
      '.xaa100c00ca0aa1x.',
      '.xca1addbbaaaca1x.',
      '.xca1abd00aaaca1x.',
      '.xca100d77a00ca1x.',
      '.xca1xxd70axxca1x.',
      '.x000xx0aaaxx000x.',
      '..xxx..xaax..xxx..',
      '.......x00x.......',
      '........xx........'],
    pal: { '0': '#1a0e24', '1': '#182557', '2': '#2b2f52', '3': '#2c3561', '4': '#2b385f', '5': '#2bd151', '6': '#3b2b2e', '7': '#cd1d04', '8': '#655a35', '9': '#f6cc24', a: '#324b8a', b: '#4f78b9', c: '#6076b3', d: '#8eb0eb', x: '#101018' } }],
  saucerS: [
  { rows: [
      '..................',
      '...........xx.....',
      '.....xxxxxx00x....',
      '...xx00b000110x...',
      '..x088777bbbb00x..',
      '.x87787777b33bb0x.',
      '..x000000000000x..',
      '...xxxx83333300x..',
      '.......x00000xx...',
      '........xxxxx.....'],
    pal: { '0': '#1f1223', '1': '#11465f', '2': '#5c4c4d', '3': '#6a625a', '4': '#756a63', '5': '#379263', '6': '#4dd357', '7': '#867b6d', '8': '#f26a07', '9': '#b97250', a: '#9a9086', b: '#c0b19c', x: '#101018' } },
  { rows: [
      '..................',
      '...........xx.....',
      '.....xxxxxx00x....',
      '...xx00aa00220x...',
      '..x088444999990x..',
      '.x84444444999910x.',
      '..x000000000000x..',
      '...xxxx81111100x..',
      '.......x00000xx...',
      '........xxxxx.....'],
    pal: { '0': '#1f0f20', '1': '#6e376b', '2': '#716306', '3': '#726068', '4': '#8d5b82', '5': '#767c5d', '6': '#34ba38', '7': '#42a933', '8': '#a1f632', '9': '#ba62b3', a: '#c976bf', b: '#dd9dcb', x: '#101018' } },
  { rows: [
      '..................',
      '...........xx.....',
      '.....xxxxxx00x....',
      '...xx0aaa00000x...',
      '..x097999aaaaa0x..',
      '.x79978999aaaaa0x.',
      '..x000000090000x..',
      '...xxxx73333330x..',
      '.......x00000xx...',
      '........xxxxx.....'],
    pal: { '0': '#200d1f', '1': '#1a2758', '2': '#2e3959', '3': '#3a4a65', '4': '#22632d', '5': '#29d13d', '6': '#726252', '7': '#f5d923', '8': '#4266a6', '9': '#5975a3', a: '#70a2f3', b: '#dcd1ba', x: '#101018' } }]
};
// Player turn frames for the carrier-landing U-turn: the jet seen at 22.5 / 45 / 67.5 / 90 (head-on) / 112.5 / 135 / 157.5 degrees
// from its right-facing profile. Generated from a low-poly 3D model of the jet (flat-shaded into the playerS palette, 4x supersampled),
// one fixed canvas centred on the fuselage so the frames swap without jumping.
PXART.playerT = { pal: PXART.playerS.pal, rows: [
  // 22.5 deg
  ['.................................',
   '.....xx..........................',
   '....x50x.........................',
   '....x500xx.......................',
   '....x00001x......................',
   '....x000001x.....xxxxx...........',
   '....x0000001xxxxxdddddx..........',
   '....x000000cccccdddddd9x.........',
   '...xcccccccccccccc99999xxx.......',
   '..x000000cccccccccccccccccxxx....',
   '.xxcccccc00cc0000000000000cccx...',
   'xcccccccccc000000000x0000xxxx....',
   '.xxxxxxxxxxxxxxxxxxxxxxxx........',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................'],
  // 45 deg
  ['.................................',
   '.......xxx.......................',
   '......x50ax......................',
   '......x500ax.....................',
   '......x0000ax....................',
   '......x00000x....xxx.............',
   '......x00000axxxxdddxx...........',
   '......xcccccccccddddddx..........',
   '.....xccccccccccc99999x..........',
   'xxxxxc0000000ccccccccccxx........',
   'ccccccccccccc0000055cccccx.......',
   'xxxxxxxxxxx000000005000000x......',
   '...........xxxxxx0xxxxxxxx.......',
   '.................x...............',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................'],
  // 67.5 deg
  ['.................................',
   '...........xx....................',
   '..........x50x...................',
   '..........x00ax..................',
   '..........x00ax..................',
   '..........x000ax.xx..............',
   '..........x000axxddx.............',
   '.........xccccccddd9x............',
   '....xxxxx0cccccc9991xxxxx........',
   '.xxxcccccc000cccccccbccccx.......',
   'xcccccccccccc00x5ccccxxxx........',
   '.xxxxxxxxxxxx00x50000xx..........',
   '.............xxxxxxxxx...........',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................'],
  // 90 deg
  ['................x................',
   '...............xcx...............',
   '...............xcx...............',
   '...............xcx...............',
   '...............xcx...............',
   '...............xcx...............',
   '...............xdx...............',
   '.............xxdd9xx.............',
   '....xxxxxxxxxcc999aaxxxxxxxxx....',
   '...xcccccccccccccbbbcccccccccx...',
   '....xxxxxxccx0cccaa0xccxxxxxx....',
   '..........xxxx00c00xxxx..........',
   '............xxxxxxxxx............',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................'],
  // 112.5 deg
  ['.................................',
   '....................xx...........',
   '...................xc0x..........',
   '..................xc00x..........',
   '..................xc00x..........',
   '..............xx.xc000x..........',
   '.............xddxxc000x..........',
   '............xdd99aaaaaax.........',
   '........xxxxx9911baaaaa0xxxxx....',
   '.......xcccccabbbbba000ccccccxxx.',
   '........xxx0aaa000xxccccccccccccx',
   '..........x0000000xxxxxxxxxxxxxx.',
   '...........xxxxxxxxx.............',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................'],
  // 135 deg
  ['.................................',
   '.......................xxx.......',
   '......................xc00x......',
   '.....................xc000x......',
   '....................xc0000x......',
   '.............xxx....x00000x......',
   '...........xxdd9xxxxc00000x......',
   '..........xdd9999aaaaaaaaax......',
   '..........x9999bbaaaaaaaaaax.....',
   '........xxccbbbbbbaa0000000cxxxxx',
   '.......xcccc0000xxx0ccccccccccccc',
   '......x000000000xxx000xxxxxxxxxxx',
   '.......xxxxxxxx0xxxxxx...........',
   '...............x.................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................'],
  // 157.5 deg
  ['.................................',
   '..........................xx.....',
   '.........................x05x....',
   '.......................xx005x....',
   '......................xc0000x....',
   '...........xxxxx.....xc00000x....',
   '..........xddd99xxxxxc000000x....',
   '.........xd999999ccccc000000x....',
   '.......xxx9b999bcccccccccccccx...',
   '....xxxccccbbbbbbcccccc0000000x..',
   '...x00c000000xxxxx000000ccccccxx.',
   '....xxxx00000xxxxx0000ccccccccccx',
   '........xxxxxxxxxxxxxxxxxxxxxxxx.',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................',
   '.................................']
] };
function applyPixelArt() {
  const mk = o => sprite(o.rows, o.pal, { raw: true });
  // player: F-22-style jet in raven paint, rendered from a low-poly model by art/make_player.py (js/playerdata.js)
  if (typeof PXART_PLAYER !== 'undefined') Object.assign(PXART, PXART_PLAYER);
  SPR.player = mk(PXART.player); SPR.playerS = mk(PXART.playerS);
  SPR.playerT = PXART.playerT.rows.map(rows => mk({ rows, pal: PXART.playerT.pal }));
  SPR.dart = PXART.dart.map(mk); SPR.dartS = PXART.dartS.map(mk);
  // stage-1 fighters (dart) and formation craft (saucer) in the side view: the olive jet from the reference art (art/make_scene.py, markings removed). The image is
  // at final screen size; w / h are divided by ESCALE because drawEnemy zooms enemies by that much.
  const jet = loadImg('assets/scene/jet.png');
  // top view: the same jet seen from above (art/make_jet_top.py), as long as the side profile, so both views match in design and size
  const jetT = loadImg('assets/scene/jet_top.png');
  const imgSpr = im => ({ img: im, white: whiteImg(im), dark: tintImg(im, '#000'), w: im.width / ESCALE, h: im.height / ESCALE });
  SPR.saucer = PXART.saucer.map(mk); SPR.saucerS = PXART.saucerS.map(mk);
  jet.onload = () => { SPR.dartS[0] = SPR.saucerS[0] = imgSpr(jet); };
  jetT.onload = () => { SPR.dart[0] = SPR.saucer[0] = imgSpr(jetT); };
}
// Tanks: five designs drawn from art/tanks-src.jpg by art/make_tanks.py (no national markings). Top view = hull (front down)
// + turret that turns to e.ang; both images are centred on the turret pivot. Side view = the profile without its gun, plus a
// barrel drawn from the mantlet at e.ang (TANK_DATA: pivot / length / colour). Sprites are at final screen size, so the
// ESCALE zoom of drawEnemy is undone here. tankMuzzle() gives the barrel tip in sim coordinates: shells leave from there.
const TANK_N = 5;
const TANK_IMG = Array.from({ length: TANK_N }, (_, n) => {
  const o = {};
  for (const k of ['hull', 'tur', 'side']) {
    const img = new Image(); o[k] = { img, white: null };
    img.onload = () => { o[k].white = whiteImg(img); };
    img.src = 'assets/tank/tank' + n + '_' + k + '.png';
  }
  return o;
});
// side view: gun pivot relative to the tank's sim position, in the upright (screen-aligned, ESCALE-undone) frame
function tankSidePivot(e) { const n = (e.design | 0) % TANK_N, D = TANK_DATA[n], s = TANK_IMG[n].side.img; return [-Math.round(s.width / 2) + D.sx, Math.round(10 * ESCALE) - s.height + D.sy]; }
function tankMuzzle(e) {
  const D = TANK_DATA[(e.design | 0) % TANK_N], ca = Math.cos(e.ang), sa = Math.sin(e.ang);
  if (!SIDE) return [e.x + ca * D.top / ESCALE, e.y + sa * D.top / ESCALE];
  // upright frame (u right, v down) -> sim: rotate(-90) undone, x = v, y = -u; the barrel's sim direction is e.ang
  const [u, v] = tankSidePivot(e);
  return [e.x + v / ESCALE + ca * D.len / ESCALE, e.y - u / ESCALE + sa * D.len / ESCALE];
}
function drawTankPx(c, e, f, st) {
  const n = (e.design | 0) % TANK_N, T = TANK_IMG[n], D = TANK_DATA[n], pick = s => (f && s.white) || s.img, ok = s => s.img.complete && s.img.naturalWidth;
  if (!ok(T.hull) || !ok(T.tur) || !ok(T.side)) return;
  c.save(); c.translate(Math.round(e.x), Math.round(e.y)); c.scale(1 / ESCALE, 1 / ESCALE); // undo drawEnemy's zoom
  if (SIDE) {
    c.rotate(-Math.PI / 2); // upright
    const s = T.side.img, [px, py] = tankSidePivot(e), sa = e.ang + Math.PI / 2; // sim angle -> upright-frame angle
    const tx = px + Math.cos(sa) * D.len, ty = py + Math.sin(sa) * D.len;
    pline(c, px, py, tx, ty, '#101018', D.w + 2);           // barrel (behind the turret), outlined
    pline(c, px, py, tx, ty, f ? '#fcfcfc' : D.col, D.w);
    c.drawImage(pick(T.side), -Math.round(s.width / 2), Math.round(10 * ESCALE) - s.height);
  } else {
    const h = T.hull.img, t = T.tur.img;
    c.drawImage(pick(T.hull), -h.width / 2, -h.height / 2);
    c.rotate(e.ang); c.drawImage(pick(T.tur), -t.width / 2, -t.height / 2);
  }
  c.restore();
}
