import { highStreet } from './high-street.mjs';
import { towerDesign } from './towers.mjs';
// Purpose-designed massing over a shared detailed architectural kit. No random placement.
export function buildWorldArchitecture({
  layout,
  elevation,
  door,
  vault,
  box,
  quad,
  tube,
  cylinder,
  M,
  materials,
}) {
  const {
    chalk,
    contextBrick,
    concrete,
    copper,
    clearWindow,
    darkWindow,
    terracotta,
  } = materials;
  function block(id, x, z, w, d, h, skin, style = 'library') {
    elevation(id, x, z, w, d, h, skin, style);
    door(id, x, z + d / 2 + 0.25, Math.min(3, w / 4));
  }
  function balconies(id, x, z, w, d, h, step = 3.2) {
    for (let y = step; y < h - 1; y += step)
      for (const axis of [0, 1])
        for (const side of [-1, 1]) {
          const span = axis === 0 ? w : d;
          const at = (u, Y, offset) =>
            axis === 0
              ? [x + u, Y, z + side * (d / 2 + offset)]
              : [x + side * (w / 2 + offset), Y, z + u];
          const dim = (W, H, D) => (axis === 0 ? [W, H, D] : [D, H, W]);
          for (let u = -span / 2 + 2.5; u < span / 2 - 1; u += 5) {
            box(
              id + ' balcony slab',
              at(u, y, 0.75),
              dim(4.1, 0.16, 1.6),
              concrete,
            );
            box(
              id + ' balcony tinted balustrade',
              at(u, y + 0.55, 1.5),
              dim(4.1, 0.95, 0.04),
              clearWindow,
            );
            box(
              id + ' balcony toprail',
              at(u, y + 1.05, 1.5),
              dim(4.1, 0.045, 0.06),
              M.trim,
            );
            box(
              id + ' balcony divider',
              at(u - 2, y + 0.6, 0.8),
              dim(0.12, 1.2, 1.5),
              chalk,
            );
          }
        }
  }
  for (const p of layout.WORLD_PARCELS) {
    const { id, x, z, w, d, h, style } = p;
    if (style === 'asset' || style === 'park') continue;
    if (style === 'shoprow') {
      highStreet({ p, box, quad, cylinder, tube, M, materials });
      continue;
    }
    // The public-realm apron owns this surface. A full parcel slab here
    // used to overlap its apron at exactly y=-.005, causing real z-fighting.
    if (style === 'works') {
      // A composed workshop, not the residential elevation recoloured: masonry
      // plinth, high clerestory, expressed portal frames, sawtooth north lights,
      // loading canopy and a separate office mezzanine.
      box(id + ' workshop volume', [x, h / 2, z], [w - 2, h, d - 2], concrete);
      box(
        id + ' brick loading plinth',
        [x, 1.25, z],
        [w + 0.12, 2.5, d + 0.12],
        contextBrick,
      );
      box(
        id + ' clerestory upper spandrel',
        [x, h - 0.42, z + d / 2],
        [w, 0.84, 0.3],
        concrete,
      );
      box(
        id + ' wall above loading doors',
        [x, (4.3 + h - 3.1) / 2, z + d / 2],
        [w, Math.max(0.4, h - 7.4), 0.3],
        concrete,
      );
      for (let u = -w / 2 + 3; u < w / 2; u += 6) {
        box(
          id + ' loading door jamb',
          [x + u - 2.7, 2.1, z + d / 2],
          [0.65, 4.2, 0.4],
          contextBrick,
        );
        box(
          id + ' loading portal shadow',
          [x + u, 2, z + d / 2 + 0.08],
          [4.6, 3.5, 0.08],
          M.dark,
        );
        for (let y = 0.5; y < 3.6; y += 0.42)
          box(
            id + ' sectional door seams',
            [x + u, y, z + d / 2 + 0.14],
            [4.5, 0.035, 0.06],
            M.steel,
          );
        box(
          id + ' overhead loading lintel',
          [x + u, 4.2, z + d / 2 + 0.23],
          [5.3, 0.3, 0.5],
          chalk,
        );
        box(
          id + ' factory clerestory',
          [x + u, h - 2, z + d / 2 + 0.07],
          [4.7, 2.1, 0.08],
          clearWindow,
        );
        box(
          id + ' expressed portal',
          [x + u - 2.8, h / 2, z + d / 2 + 0.2],
          [0.24, h, 0.6],
          terracotta,
        );
      }
      for (let zz = -d / 2; zz < d / 2 - 1; zz += 5) {
        quad(
          id + ' sawtooth roof',
          [
            [x - w / 2, h, z + zz],
            [x + w / 2, h, z + zz],
            [x + w / 2, h + 1.5, z + zz + 4],
            [x - w / 2, h + 1.5, z + zz + 4],
          ],
          copper,
        );
        quad(
          id + ' northlight roof glass',
          [
            [x - w / 2, h + 1.5, z + zz + 4],
            [x + w / 2, h + 1.5, z + zz + 4],
            [x + w / 2, h, z + zz + 5],
            [x - w / 2, h, z + zz + 5],
          ],
          clearWindow,
        );
      }
      box(
        id + ' goods entrance canopy',
        [x, 4.4, z + d / 2 + 1.2],
        [w - 3, 0.2, 2.8],
        M.dark,
      );
      box(
        id + ' roof office pavilion',
        [x - w * 0.26, h + 2, z],
        [w * 0.36, 4, d * 0.5],
        chalk,
      );
      for (let u = -w * 0.4; u < -w * 0.1; u += 2.7)
        box(
          id + ' office pavilion window',
          [x + u, h + 2, z + d * 0.25 + 0.05],
          [2.1, 2.6, 0.08],
          darkWindow,
        );
      for (const side of [-1, 1]) {
        box(
          id + ' service bay side',
          [x + side * (w / 2 + 0.06), h * 0.55, z],
          [0.1, h * 0.38, d * 0.72],
          darkWindow,
        );
        for (let zz = -d * 0.35; zz < d * 0.36; zz += 3)
          box(
            id + ' side ribs',
            [x + side * (w / 2 + 0.2), h * 0.55, z + zz],
            [0.25, h * 0.42, 0.15],
            copper,
          );
      }
    } else if (style === 'tower') {
      towerDesign({ p, box, quad, tube, elevation, materials, M });
    } else if (style === 'arcade') {
      // Accessible covered colonnades on both street fronts. Main wall/column
      // collision is decomposed in cityLayout, leaving the real walkway open.
      elevation(
        id + ' upper merchant floors',
        x,
        z,
        w,
        d,
        h - 5.8,
        contextBrick,
        'brick',
        5.8,
      );
      box(id + ' inset shop core', [x, 2.8, z], [w, 5.6, d - 9], M.dark);
      const bays = Math.max(3, Math.round(w / 5.8)),
        pitch = w / bays;
      for (const side of [-1, 1])
        for (let bay = 0; bay < bays; bay++) {
          const X = x - w / 2 + (bay + 0.5) * pitch,
            Z = z + side * (d / 2 - 0.4),
            radius = (pitch - 0.65) / 2,
            spring = 2.65,
            outer = radius + 0.3;
          for (const dx of bay === 0 ? [-pitch / 2, pitch / 2] : [pitch / 2]) {
            cylinder(
              id + ' stone arcade column',
              [X + dx, 1.35, Z],
              0.23,
              2.7,
              chalk,
              12,
            );
            box(
              id + ' carved column capital',
              [X + dx, 2.65, Z],
              [0.7, 0.22, 0.7],
              concrete,
            );
            box(
              id + ' column plinth',
              [X + dx, 0.15, Z],
              [0.66, 0.3, 0.66],
              concrete,
            );
          }
          for (let k = 0; k < 12; k++) {
            const a = (k * Math.PI) / 12,
              b = ((k + 1) * Math.PI) / 12;
            const pt = (r, t, depth) => [
              X + r * Math.cos(t),
              spring + r * Math.sin(t),
              Z + depth,
            ];
            const q = [
              pt(radius, a, side * 0.24),
              pt(outer, a, side * 0.24),
              pt(outer, b, side * 0.24),
              pt(radius, b, side * 0.24),
            ];
            quad(
              id + ' cut stone arch voussoir',
              side > 0 ? q : q.reverse(),
              k % 3 === 0 ? concrete : chalk,
            );
            quad(
              id + ' arch soffit',
              [
                pt(radius, a, -0.24),
                pt(radius, a, 0.24),
                pt(radius, b, 0.24),
                pt(radius, b, -0.24),
              ],
              chalk,
            );
          }
          const shopZ = z + side * ((d - 9) / 2 + 0.05);
          box(
            id + ' recessed display glazing',
            [X, 1.8, shopZ],
            [pitch - 0.45, 2.9, 0.04],
            darkWindow,
          );
          box(
            id + ' shopfront transom',
            [X, 3.4, shopZ + side * 0.09],
            [pitch - 0.35, 0.22, 0.12],
            M.wood,
          );
          box(
            id + ' warm recessed shop light',
            [X, 3.2, shopZ + side * 0.14],
            [pitch - 0.8, 0.055, 0.06],
            M.warm,
          );
          box(
            id + ' display shelving',
            [X, 0.9, shopZ - side * 0.7],
            [pitch * 0.6, 0.12, 0.55],
            M.wood,
          );
          for (const dx of [-0.6, 0, 0.6])
            box(
              id + ' shop display objects',
              [X + dx, 1.18, shopZ - side * 0.7],
              [0.24, 0.45, 0.25],
              bay % 2 ? terracotta : chalk,
            );
          box(
            id + ' arcade balcony rail',
            [X, 6.85, Z + side * 0.3],
            [pitch, 0.06, 0.08],
            M.dark,
          );
          for (let u = -pitch / 2 + 0.25; u < pitch / 2; u += 0.42)
            box(
              id + ' arcade balcony pickets',
              [X + u, 6.35, Z + side * 0.3],
              [0.035, 0.95, 0.035],
              M.dark,
            );
        }
      for (const side of [-1, 1])
        box(
          id + ' deep arcade cornice',
          [x, 5.74, z + side * (d / 2 - 0.4)],
          [w + 0.4, 0.26, 1.3],
          chalk,
        );
      box(
        id + ' rooftop pavilion',
        [x, h + 0.8, z],
        [w * 0.45, 1.6, d * 0.5],
        M.dark,
      );
    } else if (style === 'terrace') {
      // Different occupied wings and negative-space courtyards, not identical slabs.
      const variant =
        p.variant ??
        [
          'Cedar Apartments',
          'Willow Residence',
          'Orchard Terraces',
          'Westbank Court',
          'Garden Avenue',
          'Linden House',
          'Waterside Studios',
          'Southbank Courtyard',
        ].indexOf(id);
      const [main, wing] = layout.parcelFootprints(p);
      const mainW = main.w,
        mainD = main.d,
        cx = main.x,
        cz = main.z;
      block(
        id + ' principal wing',
        cx,
        cz,
        mainW,
        mainD,
        h - 3,
        variant === 2 ? contextBrick : chalk,
        'terrace',
      );
      balconies(id, cx, cz, mainW, mainD, h - 3);
      const wx = wing.x,
        wz = wing.z;
      block(
        id + ' garden wing',
        wx,
        wz,
        w * 0.36,
        d * 0.44,
        Math.max(9, h - 8),
        contextBrick,
        'brick',
      );
      box(
        id + ' roof pavilion',
        [cx, h - 1.6, cz - 1],
        [mainW * 0.6, 2.5, mainD * 0.7],
        chalk,
      );
      for (let u = -mainW / 2 + 1.5; u < mainW / 2; u += 3)
        box(
          id + ' rooftop planters',
          [cx + u, h - 2.6, cz + mainD / 2 - 0.7],
          [2.2, 0.7, 0.9],
          terracotta,
        );
    } else if (style === 'gable') {
      // Three separate pitched-roof volumes with glazed circulation links.
      const count = id === 'Courtyard Homes' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const bx = x - w / 2 + ((i + 0.5) * w) / count,
          bw = w / count - 0.8,
          dep = d - (i % 2) * 2;
        block(
          id + ' house ' + i,
          bx,
          z,
          bw,
          dep,
          h - (i % 2) * 1.4,
          contextBrick,
          'brick',
        );
        const y = h - (i % 2) * 1.4;
        for (const side of [-1, 1]) {
          const end = [bx + (side * bw) / 2, y, z],
            peak = [bx, y + 2.4, z];
          tube(
            id + ' ridge',
            [bx, y + 2.4, z - dep / 2 - 0.4],
            [bx, y + 2.4, z + dep / 2 + 0.4],
            0.07,
            copper,
          );
          for (let zz = z - dep / 2; zz < z + dep / 2; zz += 0.8)
            tube(
              id + ' standing seam roof',
              [end[0], end[1] + 0.1, zz],
              [peak[0], peak[1] + 0.1, zz],
              0.025,
              M.trim,
            );
        }
        for (const side of [-1, 1]) {
          const q = [
            [bx - bw / 2, y, z + (side * dep) / 2],
            [bx + bw / 2, y, z + (side * dep) / 2],
            [bx, y + 2.4, z + (side * dep) / 2],
            [bx, y + 2.4, z + (side * dep) / 2],
          ];
          quad(
            id + ' closed brick gable',
            side === 1 ? q : q.reverse(),
            contextBrick,
          );
        }
        for (const side of [-1, 1]) {
          const q = [
            [bx, y + 2.4, z - dep / 2 - 0.4],
            [bx + side * (bw / 2 + 0.3), y, z - dep / 2 - 0.4],
            [bx + side * (bw / 2 + 0.3), y, z + dep / 2 + 0.4],
            [bx, y + 2.4, z + dep / 2 + 0.4],
          ];
          quad(
            id + ' pitched copper roof',
            side === -1 ? q : q.reverse(),
            copper,
          );
        }
      }
    } else if (id === 'Promenade Hall' || id === 'Founders Gallery') {
      block(id + ' stone nave', x, z, w, d, 5, concrete, 'library');
      vault(id + ' vaulted winter garden', x, z, w * 0.84, d * 0.85, 5.1);
      for (const side of [-1, 1])
        for (let u = -w / 2 + 2; u < w / 2; u += 3.4)
          box(
            id + ' gallery portico',
            [x + u, 2.5, z + side * (d / 2 + 1.6)],
            [0.25, 5, 0.25],
            M.dark,
          );
    } else if (style === 'library') {
      // Lower research/civic blocks: long glazed galleries and deep structural timber/bronze fins.
      block(id + ' gallery', x, z, w, d, h, concrete, 'library');
      for (const side of [-1, 1])
        for (let u = -w / 2 + 0.6; u < w / 2; u += 1.4)
          box(
            id + ' vertical solar louver',
            [x + u, h / 2, z + side * (d / 2 + 0.5)],
            [0.12, h - 0.5, 0.85],
            id === 'Park Reading Room' ? M.wood : copper,
          );
      box(
        id + ' oversailing roof',
        [x, h + 0.3, z],
        [w + 1.8, 0.28, d + 1.8],
        concrete,
      );
      if (id === 'Computing Faculty' || id === 'Robotics Workshop')
        vault(id + ' roof lantern', x, z, w * 0.35, d * 0.65, h + 0.45);
    } else {
      block(id, x, z, w, d, h, contextBrick, 'brick');
      const bays = Math.floor(w / 4.4);
      for (let i = 0; i < bays; i++) {
        const u = x - w / 2 + ((i + 0.5) * w) / bays;
        door(id + ' shop ' + i, u, z + d / 2 + 0.3, 3);
        box(
          id + ' shop canopy',
          [u, 3.6, z + d / 2 + 1.1],
          [w / bays - 0.4, 0.16, 2.4],
          i % 2 ? copper : M.dark,
        );
        box(
          id + ' illuminated shop transom',
          [u, 3.13, z + d / 2 + 0.55],
          [3, 0.12, 0.1],
          M.warm,
        );
        box(
          id + ' display window',
          [u, 1.7, z + d / 2 + 0.34],
          [2.7, 2.3, 0.04],
          darkWindow,
        );
      }
      box(
        id + ' top cornice',
        [x, h + 0.4, z],
        [w + 0.6, 0.5, d + 0.6],
        concrete,
      );
    }
  }
}
