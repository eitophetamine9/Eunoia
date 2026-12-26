use crate::world::{generate_chunk, TileKind, WorldChunk, CHUNK_SIZE};
use std::collections::{HashMap, HashSet};

const OCTANT_TRANSFORMS: [(i32, i32, i32, i32); 8] = [
    (1, 0, 0, 1),
    (0, 1, 1, 0),
    (0, -1, 1, 0),
    (-1, 0, 0, 1),
    (-1, 0, 0, -1),
    (0, -1, -1, 0),
    (0, 1, -1, 0),
    (1, 0, 0, -1),
];

struct WorldTileLookup<'a> {
    seed: u64,
    starting_biome: &'a str,
    cache: HashMap<(i32, i32), WorldChunk>,
}

impl<'a> WorldTileLookup<'a> {
    fn new(seed: u64, starting_biome: &'a str) -> Self {
        Self {
            seed,
            starting_biome,
            cache: HashMap::new(),
        }
    }

    fn is_opaque(&mut self, wx: i32, wy: i32) -> bool {
        let size = CHUNK_SIZE as i32;
        let cx = wx.div_euclid(size);
        let cy = wy.div_euclid(size);
        let lx = wx.rem_euclid(size) as usize;
        let ly = wy.rem_euclid(size) as usize;
        let seed = self.seed;
        let starting_biome = self.starting_biome;
        let chunk = self
            .cache
            .entry((cx, cy))
            .or_insert_with(|| generate_chunk(seed, starting_biome, cx, cy));
        matches!(chunk.tiles[ly * CHUNK_SIZE + lx], TileKind::Wall)
    }
}

pub fn compute_shadowcast_fov<F>(
    origin_x: i32,
    origin_y: i32,
    radius: i32,
    mut is_opaque: F,
) -> Vec<[i32; 2]>
where
    F: FnMut(i32, i32) -> bool,
{
    let r = radius.clamp(1, 24);
    let mut visible: HashSet<(i32, i32)> = HashSet::new();
    visible.insert((origin_x, origin_y));

    for (xx, xy, yx, yy) in OCTANT_TRANSFORMS {
        cast_light(
            origin_x,
            origin_y,
            r,
            1,
            1.0,
            0.0,
            (xx, xy, yx, yy),
            &mut is_opaque,
            &mut visible,
        );
    }

    let mut out: Vec<[i32; 2]> = visible.into_iter().map(|(x, y)| [x, y]).collect();
    out.sort_unstable();
    out
}

#[allow(clippy::too_many_arguments)]
fn cast_light<F>(
    ox: i32,
    oy: i32,
    radius: i32,
    row: i32,
    mut start_slope: f64,
    end_slope: f64,
    transform: (i32, i32, i32, i32),
    is_opaque: &mut F,
    visible: &mut HashSet<(i32, i32)>,
) where
    F: FnMut(i32, i32) -> bool,
{
    if start_slope < end_slope {
        return;
    }

    let (xx, xy, yx, yy) = transform;
    let radius_sq = radius * radius;
    let mut next_start_slope = start_slope;

    for i in row..=radius {
        let mut blocked = false;
        let dy = -i;
        for dx in -i..=0 {
            let l_slope = (dx as f64 - 0.5) / (dy as f64 + 0.5);
            let r_slope = (dx as f64 + 0.5) / (dy as f64 - 0.5);

            if start_slope < r_slope {
                continue;
            }
            if end_slope > l_slope {
                break;
            }

            let map_x = ox + dx * xx + dy * xy;
            let map_y = oy + dx * yx + dy * yy;
            if dx * dx + dy * dy <= radius_sq {
                visible.insert((map_x, map_y));
            }

            let opaque = is_opaque(map_x, map_y);
            if blocked {
                if opaque {
                    next_start_slope = r_slope;
                } else {
                    blocked = false;
                    start_slope = next_start_slope;
                }
            } else if opaque && i < radius {
                blocked = true;
                cast_light(
                    ox,
                    oy,
                    radius,
                    i + 1,
                    start_slope,
                    l_slope,
                    transform,
                    is_opaque,
                    visible,
                );
                next_start_slope = r_slope;
            }
        }
        if blocked {
            break;
        }
    }
}

pub fn compute_world_visibility(
    seed: u64,
    starting_biome: &str,
    origin_x: i32,
    origin_y: i32,
    radius: i32,
) -> Vec<[i32; 2]> {
    let mut lookup = WorldTileLookup::new(seed, starting_biome);
    compute_shadowcast_fov(origin_x, origin_y, radius, |x, y| lookup.is_opaque(x, y))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wall_blocks_tiles_directly_behind_it_while_staying_visible() {
        let visible = compute_shadowcast_fov(0, 0, 6, |x, y| x == 2 && (-1..=1).contains(&y));
        assert!(visible.contains(&[0, 0]));
        assert!(visible.contains(&[2, 0]));
        assert!(!visible.contains(&[4, 0]));
        assert!(visible.contains(&[-4, 0]));
    }

    #[test]
    fn world_visibility_is_deterministic_and_includes_origin() {
        let a = compute_world_visibility(104201, "biome_ashen_citadel", 7, 7, 7);
        let b = compute_world_visibility(104201, "biome_ashen_citadel", 7, 7, 7);
        assert_eq!(a, b);
        assert!(a.contains(&[7, 7]));
        assert!(a.len() > 25);
    }
}
