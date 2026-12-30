//! Version-one map generator. The center retains the original bridge coordinates.
use super::*;

// Twin Fords geometry is shared by the route planner, click tests and renderer.
// The first two decks are permanent. The last two are pontoon sites.
#[derive(Serialize)]
pub(super) struct River {
    pub banks: [f32; 2],
    pub camps: [Point; 2],
    pub decks: [[Point; 3]; 4],
}
const fn deck(end: f32, mid: f32) -> [Point; 3] {
    [
        Point(BANKS[0], end),
        Point((BANKS[0] + BANKS[1]) * 0.5, mid),
        Point(BANKS[1], end),
    ]
}
const BANKS: [f32; 2] = [580., 860.];
pub(super) const FORDS: River = River {
    banks: BANKS,
    camps: [Point(220., 330.), Point(1220., 330.)],
    decks: [
        deck(150., 80.),
        deck(510., 580.),
        deck(230., 230.),
        deck(430., 430.),
    ],
};
impl River {
    pub fn center(&self) -> Point {
        Point(self.decks[0][1].0, self.camps[0].1)
    }
    pub fn clicked(&self, p: Point, span: Option<usize>) -> Option<usize> {
        let dx = (p.0 - self.center().0).abs();
        let half = self.center().0 - self.banks[0];
        span.filter(|&l| dx <= half && (p.1 - self.decks[l][1].1).abs() < 20.)
            .or_else(|| {
                (0..2).find(|&lane| {
                    let [end, mid, _] = self.decks[lane];
                    dx <= 90. && (p.1 - mid.1 - dx * (end.1 - mid.1) / half).abs() < 30.
                })
            })
    }
    pub fn buildable(&self, p: Point) -> bool {
        let clearance = (self.center().0 - p.0).abs() - (self.center().0 - self.banks[0]);
        clearance >= 34. && (clearance >= 90. || (p.1 - self.center().1).abs() >= 93.)
    }
}

#[derive(Default, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(super) struct Terrain {
    pub mountains: u8,
    pub ocean: u8,
    pub islands: u8,
    pub trees: u8,
    pub sand: u8,
    pub lakes: u8,
    #[serde(default, skip_serializing_if = "no_regions")]
    pub regions: u8,
}
fn no_regions(mask: &u8) -> bool {
    *mask == 0
}
impl Terrain {
    pub fn valid(self, size: u8) -> bool {
        self.regions < 64
            && (size != 0 || self == Self::default())
            && [
                self.mountains,
                self.ocean,
                self.islands,
                self.trees,
                self.sand,
                self.lakes,
            ]
            .into_iter()
            .all(|v| v <= 2)
            && (self.islands == 0 || self.ocean > 0)
    }
}
#[derive(Default)]
pub(super) struct Battlefield {
    pub regions: Vec<regions::Region>,
    pub river: Option<&'static River>,
    pub camps: Vec<Point>,
    pub lakes: Vec<Point>,
    pub mountains: Vec<Point>,
    pub islands: Vec<Point>,
    pub sea: Vec<navigation::Block>,
    pub bounds: [f32; 4],
    pub organic: usize,
    pub deposits: Vec<Point>,
    pub groves: Vec<Point>,
}
impl Battlefield {
    pub fn generate(seed: Option<u32>) -> Self {
        let mut deposits = (0..8).map(node).collect::<Vec<_>>();
        let mut groves = Vec::new();
        if let Some(mut state) = seed {
            let mut jitter = |span: u32| {
                state = state.wrapping_mul(1664525).wrapping_add(1013904223);
                ((state >> 8) % (2 * span + 1)) as f32 - span as f32
            };
            // Keep starting walks comparable, then populate eight separated sectors.
            for i in 0..4 {
                let Point(x, y) = deposits[i];
                deposits[i] = Point(x + jitter(8), y + jitter(8));
                deposits[i + 4] = mirror(1, deposits[i]);
            }
            for (x, y) in [
                (-470., 110.),
                (-470., 555.),
                (-425., -170.),
                (-425., 825.),
                (-20., -170.),
                (-20., 825.),
                (375., -170.),
                (375., 825.),
            ] {
                let offset = if jitter(10) > 0. { 96. } else { -96. };
                deposits.push(Point(x + offset + jitter(32), y + jitter(62)));
                groves.push(Point(x - offset + jitter(30), y + jitter(46)));
            }
            for i in 8..16 {
                deposits.push(mirror(1, deposits[i]))
            }
            for i in 0..8 {
                groves.push(mirror(1, groves[i]))
            }
        }
        Self {
            river: Some(&FORDS),
            camps: FORDS.camps.to_vec(),
            bounds: [-720., -330., 2880., 1320.],
            organic: deposits.len(),
            deposits,
            groves,
            ..Self::default()
        }
    }
}

// Random frontiers use continuous land east of the classic river coordinate
// system. Keeping classic coordinates stable preserves stored bridge routes.
struct Random(u32);
impl Random {
    fn below(&mut self, limit: u32) -> u32 {
        self.0 = self.0.wrapping_mul(1664525).wrapping_add(1013904223);
        ((self.0 as u64 * limit as u64) >> 32) as u32
    }
}
fn draw_camps(sample: &mut impl FnMut(u32) -> Point, width: u32, sides: usize) -> Vec<Point> {
    let mut camps = Vec::new();
    for _ in 0..16 {
        camps.clear();
        for _ in 0..sides {
            let point = (0..48)
                .map(|_| sample(365))
                .max_by_key(|p| {
                    camps
                        .iter()
                        .map(|&q| p.distance(q) as u32)
                        .min()
                        .unwrap_or(0)
                })
                .unwrap();
            if camps.iter().any(|&p| point.distance(p) < 660.) {
                break;
            }
            camps.push(point);
        }
        if camps.len() == sides {
            break;
        }
    }
    if camps.len() != sides {
        // A narrow four-player map can run out of room. Stagger a fresh
        // set of starts across its width with a guaranteed clear radius.
        camps = (0..sides)
            .map(|i| {
                Point(
                    1440. + 365. + i as f32 * (width - 730) as f32 / (sides - 1).max(1) as f32,
                    sample(365).1,
                )
            })
            .collect();
    }
    camps
}

/// Compare each district's distances to its first and second nearest rivals.
pub(super) fn spacing(camps: &[Point]) -> (f32, [f32; 2]) {
    let mut low = [f32::MAX; 2];
    let mut high = [0f32; 2];
    for (i, &camp) in camps.iter().enumerate() {
        let mut nearest = [f32::MAX; 2];
        for (j, &other) in camps.iter().enumerate() {
            if i == j {
                continue;
            }
            let d = camp.distance(other);
            if d < nearest[0] {
                nearest = [d, nearest[0]]
            } else {
                nearest[1] = nearest[1].min(d)
            }
        }
        for k in 0..2 {
            low[k] = low[k].min(nearest[k]);
            high[k] = high[k].max(nearest[k]);
        }
    }
    (low[0], [high[0] - low[0], high[1] - low[1]])
}
impl Battlefield {
    pub fn create(
        seed: Option<u32>,
        size: u8,
        sides: usize,
        terrain: Terrain,
        balanced: bool,
    ) -> Self {
        if size == 0 {
            let mut map = Self::generate(seed);
            map.camps.truncate(sides);
            return map;
        }
        let (width, height, count) = match size {
            1 => (2880, 1320, 12),
            2 => (5760, 2640, 32),
            _ => (10080, 4620, 72),
        };
        let mut rng = Random(seed.unwrap());
        let mut sample = |margin: u32| {
            Point(
                (1440 + margin + rng.below(width - 2 * margin)) as f32,
                (margin + rng.below(height - 2 * margin)) as f32,
            )
        };
        // Choose distant starts before placing any obstacles. Each has a clear
        // construction district and the same four initial resource distances.
        let mut camps = draw_camps(&mut sample, width, sides);
        if balanced {
            // A separate stream keeps terrain draws independent of the search budget.
            let mut extra = Random(seed.unwrap() ^ 0x84ac09e7);
            let mut candidate = |margin| {
                Point(
                    (1440 + margin + extra.below(width - 2 * margin)) as f32,
                    (margin + extra.below(height - 2 * margin)) as f32,
                )
            };
            let (minimum, initial) = spacing(&camps);
            let mut best = initial;
            for _ in 0..16 {
                let other = draw_camps(&mut candidate, width, sides);
                let (closest, spread) = spacing(&other);
                if closest >= minimum
                    && spread[0] <= initial[0]
                    && spread[1] <= initial[1]
                    && spread[0] * 2. + spread[1] < best[0] * 2. + best[1]
                {
                    camps = other;
                    best = spread;
                }
            }
        }
        let mut map = Self {
            bounds: [1440., 0., width as f32, height as f32],
            camps,
            ..Self::default()
        };
        // Draw one opening layout for all camps. Small offsets keep the
        // initial walks fair while leaving a guaranteed barracks site.
        let mut layout = Random(seed.unwrap() ^ 0x458ba2f1);
        let opening = RESOURCES.map(|p| {
            Point(
                p.0 + layout.below(27) as f32 - 13.,
                p.1 + layout.below(27) as f32 - 13.,
            )
        });
        for s in 0..sides {
            for p in opening {
                map.deposits.push(map.local(s, p))
            }
        }
        map.populate(terrain.regions, seed.unwrap(), size);
        // Leave paths around every obstacle. Lakes and woods affect routing,
        // construction and supply trips equally for every faction.
        let mut occupied: Vec<(Point, f32, f32)> = Vec::new();
        let custom = terrain.mountains > 0 || terrain.trees != 0 || terrain.lakes != 0;
        // Keep the original draw order and resource count for default seeds.
        let lakes = [count / 3, count / 6, count / 2][terrain.lakes as usize];
        let woods = [count, count / 2, count * 3 / 2][terrain.trees as usize];
        let peaks = count * terrain.mountains as usize / 3;
        let resources = count * 2 - count / 3;
        for i in 0..lakes + woods + peaks + resources {
            let (w, h) = if i < lakes + peaks {
                (104., 76.)
            } else if i < lakes + peaks + woods {
                (46., 45.)
            } else {
                (34., 32.)
            };
            let Some(p) = (0..128)
                .map(|_| sample(if custom { w as u32 + 40 } else { 145 }))
                .find(|&p| {
                    if map.regions.iter().any(|r| {
                        (r.pos.0 - p.0).abs() < 135. + w && (r.pos.1 - p.1).abs() < 105. + h
                    }) {
                        return false;
                    }
                    if custom {
                        return map.camps.iter().all(|&q| p.distance(q) > 325. + w)
                            && occupied.iter().all(|&(q, a, b)| {
                                (p.0 - q.0).abs() > a + w + 24. || (p.1 - q.1).abs() > b + h + 24.
                            });
                    }
                    map.camps.iter().all(|&q| p.distance(q) > 475.)
                        && occupied.iter().all(|&(q, _, _)| p.distance(q) > 230.)
                })
            else {
                continue;
            };
            occupied.push((p, w, h));
            if i < lakes {
                map.lakes.push(p)
            } else if i < lakes + peaks {
                map.mountains.push(p)
            } else if i < lakes + peaks + woods {
                map.groves.push(p)
            } else {
                map.deposits.push(p)
            }
        }
        if terrain.ocean > 0 {
            map.coast(terrain, &mut rng);
        }
        map
    }
    // Extend north so coastlines never consume a starting district. Islands
    // have a 96-wide causeway and a buildable interior, even without ships.
    fn coast(&mut self, terrain: Terrain, rng: &mut Random) {
        let depth = if terrain.ocean == 1 { 420. } else { 720. };
        self.bounds[1] = -depth;
        self.bounds[3] += depth;
        let [left, _, width, _] = self.bounds;
        let count = (width as u32 / 1440) * u32::from(terrain.islands);
        let mut start = left - 64.;
        for i in 0..count {
            let x = left + (i as f32 + 0.5) * width / count as f32 + rng.below(121) as f32 - 60.;
            let y = -depth + 175. + rng.below(41) as f32;
            self.islands.push(Point(x, y));
            self.sea
                .push(navigation::Block::sea(start, x - 160., -depth - 64., 0.));
            self.sea.push(navigation::Block::sea(
                x - 161.,
                x + 161.,
                -depth - 64.,
                y - 100.,
            ));
            for (a, b) in [(-161., -48.), (48., 161.)] {
                self.sea
                    .push(navigation::Block::sea(x + a, x + b, y + 100., 0.));
            }
            start = x + 160.;
        }
        self.sea.push(navigation::Block::sea(
            start,
            left + width + 64.,
            -depth - 64.,
            0.,
        ));
    }
    /// The first sampled camp is uniform, later camps maximize separation.
    /// Assign seats only after terrain generation so nobody owns the first draw.
    pub(super) fn distribute_starts(&mut self, seed: u32) {
        let mut rng = Random(seed.wrapping_mul(0x9e3779b9) ^ 0x53656174);
        for i in (1..self.camps.len()).rev() {
            let j = rng.below((i + 1) as u32) as usize;
            self.camps.swap(i, j);
            for k in 0..4 {
                self.deposits.swap(4 * i + k, 4 * j + k);
            }
        }
    }

    pub(super) fn facing(&self, side: usize) -> f32 {
        if self.camps[side].0 < self.bounds[0] + self.bounds[2] / 2. {
            1.
        } else {
            -1.
        }
    }
    pub fn local(&self, side: usize, p: Point) -> Point {
        let camp = self.camps[side];
        Point(
            camp.0 + self.facing(side) * (p.0 - FORDS.camps[0].0),
            camp.1 + p.1 - FORDS.camps[0].1,
        )
    }
    pub fn contains(&self, p: Point) -> bool {
        let [x, y, w, h] = self.bounds;
        (x..=x + w).contains(&p.0) && (y..=y + h).contains(&p.1)
    }
    pub fn land(&self, p: Point) -> bool {
        let [x, y, w, h] = self.bounds;
        (x + 34. ..=x + w - 34.).contains(&p.0)
            && (y + 40. ..=y + h - 32.).contains(&p.1)
            && !self.sea.iter().any(|b| b.contains(p))
            && (self.river.is_none() || p.land())
    }
}
