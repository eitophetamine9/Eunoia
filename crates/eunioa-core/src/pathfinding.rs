use crate::world::{generate_chunk, TileKind, WorldChunk, CHUNK_SIZE};
use std::cmp::Ordering;
use std::collections::{BinaryHeap, HashMap};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct OpenNode {
    f_score: i32,
    g_score: i32,
    x: i32,
    y: i32,
}

impl Ord for OpenNode {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .f_score
            .cmp(&self.f_score)
            .then_with(|| other.g_score.cmp(&self.g_score))
            .then_with(|| self.x.cmp(&other.x))
            .then_with(|| self.y.cmp(&other.y))
    }
}

impl PartialOrd for OpenNode {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

fn heuristic(ax: i32, ay: i32, bx: i32, by: i32) -> i32 {
    let dx = (ax - bx).abs();
    let dy = (ay - by).abs();
    let diag = dx.min(dy);
    let straight = dx.max(dy) - diag;
    diag * 14 + straight * 10
}

pub fn astar_grid<F>(
    start: (i32, i32),
    goal: (i32, i32),
    max_expansions: usize,
    mut is_walkable: F,
) -> Vec<[i32; 2]>
where
    F: FnMut(i32, i32) -> bool,
{
    if start == goal {
        return Vec::new();
    }

    let limit = max_expansions.clamp(16, 1024);
    let mut open = BinaryHeap::new();
    let mut came_from: HashMap<(i32, i32), (i32, i32)> = HashMap::new();
    let mut g_scores: HashMap<(i32, i32), i32> = HashMap::new();

    g_scores.insert(start, 0);
    open.push(OpenNode {
        f_score: heuristic(start.0, start.1, goal.0, goal.1),
        g_score: 0,
        x: start.0,
        y: start.1,
    });

    let dirs: [(i32, i32, i32); 8] = [
        (1, 0, 10),
        (-1, 0, 10),
        (0, 1, 10),
        (0, -1, 10),
        (1, 1, 14),
        (1, -1, 14),
        (-1, 1, 14),
        (-1, -1, 14),
    ];

    let mut expansions = 0usize;
    let mut best_closest = start;
    let mut best_closest_h = heuristic(start.0, start.1, goal.0, goal.1);

    while let Some(current) = open.pop() {
        let cur = (current.x, current.y);
        if cur == goal {
            best_closest = cur;
            break;
        }
        if current.g_score > *g_scores.get(&cur).unwrap_or(&i32::MAX) {
            continue;
        }

        let cur_h = heuristic(cur.0, cur.1, goal.0, goal.1);
        if cur_h < best_closest_h {
            best_closest_h = cur_h;
            best_closest = cur;
        }

        expansions += 1;
        if expansions >= limit {
            break;
        }

        for (dx, dy, step_cost) in dirs {
            let nx = cur.0 + dx;
            let ny = cur.1 + dy;
            if (nx, ny) != goal && !is_walkable(nx, ny) {
                continue;
            }
            if dx != 0 && dy != 0 && (!is_walkable(cur.0 + dx, cur.1) || !is_walkable(cur.0, cur.1 + dy)) {
                continue;
            }

            let tentative_g = current.g_score + step_cost;
            if tentative_g < *g_scores.get(&(nx, ny)).unwrap_or(&i32::MAX) {
                came_from.insert((nx, ny), cur);
                g_scores.insert((nx, ny), tentative_g);
                let f = tentative_g + heuristic(nx, ny, goal.0, goal.1);
                open.push(OpenNode {
                    f_score: f,
                    g_score: tentative_g,
                    x: nx,
                    y: ny,
                });
            }
        }
    }

    if best_closest == start {
        return Vec::new();
    }

    let mut path = Vec::new();
    let mut cursor = best_closest;
    while cursor != start {
        path.push([cursor.0, cursor.1]);
        match came_from.get(&cursor) {
            Some(&prev) => cursor = prev,
            None => return Vec::new(),
        }
    }
    path.reverse();
    path
}

pub fn find_world_path(
    seed: u64,
    starting_biome: &str,
    start_x: i32,
    start_y: i32,
    goal_x: i32,
    goal_y: i32,
    max_steps: usize,
) -> Vec<[i32; 2]> {
    let mut cache: HashMap<(i32, i32), WorldChunk> = HashMap::new();
    let size = CHUNK_SIZE as i32;
    let mut full = astar_grid((start_x, start_y), (goal_x, goal_y), 240, |wx, wy| {
        let cx = wx.div_euclid(size);
        let cy = wy.div_euclid(size);
        let lx = wx.rem_euclid(size) as usize;
        let ly = wy.rem_euclid(size) as usize;
        let chunk = cache
            .entry((cx, cy))
            .or_insert_with(|| generate_chunk(seed, starting_biome, cx, cy));
        !matches!(chunk.tiles[ly * CHUNK_SIZE + lx], TileKind::Wall)
    });
    if max_steps > 0 && full.len() > max_steps {
        full.truncate(max_steps);
    }
    full
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn routes_cleanly_around_wall_barrier() {
        let path = astar_grid((0, 0), (4, 0), 200, |x, y| !(x == 2 && (-2..=2).contains(&y)));
        assert!(!path.is_empty());
        assert_eq!(*path.last().unwrap(), [4, 0]);
        for &[px, py] in &path {
            assert!(!(px == 2 && (-2..=2).contains(&py)));
        }
    }

    #[test]
    fn finds_path_in_generated_origin_chunk() {
        let path = find_world_path(104201, "biome_ashen_citadel", 5, 7, 11, 7, 16);
        assert!(!path.is_empty());
        assert_eq!(*path.last().unwrap(), [11, 7]);
    }
}
