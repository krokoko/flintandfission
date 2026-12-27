//! Opt-in frontier regions. Generation uses an independent random stream.
//! No timed hazard changes the navigation graph or traps a moving party.
use super::*;
#[derive(Clone, Copy, Serialize, PartialEq, Debug)]
pub(super) enum Biome {
    Floodplain,
    Swamp,
    Volcano,
    Tundra,
    Plateau,
    Cave,
}
use Biome::*;
const SURVEY_RADIUS: f32 = 48.;
pub(super) const MOUTH_RADIUS: f32 = 36.;
#[derive(Clone, Copy, Serialize, PartialEq, Debug)]
pub(super) struct Region {
    pub kind: Biome,
    pub pos: Point,
}
impl Region {
    pub fn contains(self, p: Point) -> bool {
        ((p.0 - self.pos.0) / 150.).powi(2) + ((p.1 - self.pos.1) / 105.).powi(2) <= 1.
    }
    pub fn cliff(self) -> Option<navigation::Block> {
        let Point(x, y) = self.pos;
        (self.kind == Plateau).then(|| navigation::Block::sea(x - 92., x + 92., y - 66., y - 42.))
    }
}
impl map::Battlefield {
    pub fn populate(&mut self, mask: u8, seed: u32, size: u8) {
        if mask == 0 {
            return;
        }
        let [left, _, width, _] = self.bounds;
        let height = [0, 1320, 2640, 4620][size as usize];
        let mut state = seed ^ 0x46fe412a;
        let mut roll = |max: u32| {
            state = state.wrapping_mul(1664525).wrapping_add(1013904223);
            ((u64::from(state) * u64::from(max)) >> 32) as f32
        };
        // Place the passages and cliffs first. Reserve a clear apron around each.
        for round in 0..size {
            for (index, kind) in [Floodplain, Swamp, Volcano, Tundra, Plateau, Cave]
                .into_iter()
                .enumerate()
                .rev()
            {
                if mask & (1 << index) == 0 || (round > 0 && kind == Cave) {
                    continue;
                }
                for _ in 0..if kind == Cave { 2 } else { 1 } {
                    let mut best = None;
                    let mut score = 0.;
                    for _ in 0..350 {
                        let p = Point(
                            left + 170. + roll(width as u32 - 340),
                            145. + roll(height - 290),
                        );
                        if self.camps.iter().any(|q| p.distance(*q) < 370.)
                            || self.regions.iter().any(|r| r.pos.distance(p) < 310.)
                        {
                            continue;
                        }
                        let clearance = self
                            .deposits
                            .iter()
                            .map(|q| p.distance(*q))
                            .fold(240., f32::min);
                        if clearance < 90. {
                            continue;
                        }
                        let separation = if kind == Cave {
                            self.regions.first().map_or(0., |r| p.distance(r.pos))
                        } else {
                            0.
                        };
                        if clearance + separation > score {
                            score = clearance + separation;
                            best = Some(p);
                        }
                    }
                    if let Some(pos) = best {
                        self.regions.push(Region { kind, pos });
                    }
                }
                if kind == Cave && self.regions.len() != 2 {
                    self.regions.clear();
                }
            }
        }
    }
    pub fn region(&self, p: Point) -> Option<Region> {
        self.regions.iter().copied().find(|r| r.contains(p))
    }
    pub fn high_ground(&self, p: Point) -> f32 {
        if self.region(p).is_some_and(|r| r.kind == Plateau) {
            100.
        } else {
            0.
        }
    }
    pub fn deposit_visible(&self, i: usize, surveyed: u8) -> bool {
        // The first two survey seams belong to the paired caves.
        i < self.organic
            || i >= self.organic + 6
            || self.regions.first().is_none_or(|r| r.kind != Cave)
            || surveyed & (1 << ((i - self.organic) / 3)) != 0
    }
    pub fn passage(&self, from: Point, to: Point) -> Option<Point> {
        let [a, b, ..] = self.regions.as_slice() else {
            return None;
        };
        if a.kind != Cave || b.kind != Cave {
            return None;
        }
        [(a, b), (b, a)]
            .into_iter()
            .find(|(i, o)| {
                from.distance(i.pos) <= SURVEY_RADIUS && to.distance(o.pos) <= MOUTH_RADIUS
            })
            .map(|(_, o)| o.pos)
    }
    pub fn ash(&self, p: Point, time: u32) -> bool {
        time % 150 >= 130 && self.region(p).is_some_and(|r| r.kind == Volcano)
    }
    pub fn marsh(&self, p: Point) -> bool {
        self.region(p)
            .is_some_and(|r| r.kind == Swamp && (r.pos.1 - p.1).abs() > 14.)
    }
}
impl Game {
    // A blocked passage falls back to ordinary overland pathfinding.
    pub(super) fn cave_open(&self, side: usize) -> bool {
        self.passage_clear(side, true)
    }
    pub(super) fn passage_clear(&self, side: usize, include_gates: bool) -> bool {
        self.nations[side].surveyed == 3
            && self.map.regions.iter().take(2).all(|r| {
                !self.sites.iter().any(|b| {
                    hostile(&self.truces, b.side, side)
                        && ((b.kind == '2' && b.ready()) || (include_gates && b.kind == '3'))
                        && b.pos.distance(r.pos) < 90.
                })
            })
    }
    // Respond to a local warning without consulting hidden enemy positions.
    fn evacuate_rivals(&mut self) {
        for i in 0..self.workers.len() {
            let w = &self.workers[i];
            if w.side == 0 || w.cargo.is_some() || w.sheltered() || !w.walk.route.is_empty() {
                continue;
            }
            let Some(r) = self.map.region(w.walk.pos) else {
                continue;
            };
            if !matches!(
                (r.kind, self.time % 120, self.time % 150),
                (Floodplain, 85, _) | (Volcano, _, 115)
            ) {
                continue;
            }
            let side = w.side;
            let paths = self.paths(side);
            for (dx, dy) in [(0., 124.), (0., -124.), (165., 0.), (-165., 0.)] {
                let q = Point(r.pos.0 + dx, r.pos.1 + dy);
                if self.map.land(q) && self.workers[i].assign(q, Job::Idle, &paths, &self.map) {
                    self.workers[i].walk.order = self.orders.issue();
                    break;
                }
            }
        }
    }
    pub(super) fn seasons(&mut self) {
        if self.map.regions.is_empty() {
            return;
        }
        if self.time % 120 == 85 || self.time % 150 == 115 {
            self.evacuate_rivals();
        }
        for u in &self.units {
            if vehicles::vehicle(u.kind) {
                continue;
            }
            for (i, r) in self.map.regions.iter().take(2).enumerate() {
                if r.kind == Cave && u.walk.pos.distance(r.pos) <= SURVEY_RADIUS {
                    self.nations[u.side].surveyed |= 1 << i;
                }
            }
        }
        for w in &self.workers {
            for (i, r) in self.map.regions.iter().take(2).enumerate() {
                if r.kind == Cave && w.walk.pos.distance(r.pos) <= SURVEY_RADIUS {
                    self.nations[w.side].surveyed |= 1 << i;
                }
            }
        }
        if !self.time.is_multiple_of(10) {
            return;
        }
        for r in &self.map.regions {
            let inside = |p| r.contains(p);
            for (s, n) in self.nations.iter_mut().enumerate() {
                let shelter = self
                    .sites
                    .iter()
                    .any(|b| b.side == s && b.kind == 'h' && b.operating() && inside(b.pos));
                let levee = n.research.adopted(Finding::Irrigation)
                    || self.sites.iter().any(|b| {
                        b.side == s
                            && b.kind == '2'
                            && b.works.upgraded
                            && b.operating()
                            && inside(b.pos)
                    });
                let staffed = self
                    .workers
                    .iter()
                    .any(|w| w.side == s && inside(w.walk.pos) && w.idle());
                let hazard = match r.kind {
                    Floodplain => self.time % 120 >= 100 && !levee,
                    Volcano => self.time % 150 >= 130,
                    Swamp => !staffed,
                    Tundra if self.time % 120 >= 80 && shelter => {
                        let cold = n.balance(Resource::Timber) < 2 || n.balance(Resource::Food) < 1;
                        if !cold {
                            n.change(Resource::Timber, -2);
                            n.change(Resource::Food, -1);
                        }
                        cold
                    }
                    Tundra => self.time % 120 >= 80,
                    _ => false,
                };
                let herbs = r.kind == Swamp && staffed;
                if !hazard && !herbs {
                    continue;
                }
                let treat = |hp: &mut i32, max: i32, pos: Point| {
                    if inside(pos) && (r.kind != Swamp || self.map.marsh(pos)) {
                        *hp = (*hp + if herbs { 2 } else { -1 }).clamp(1, max);
                    }
                };
                for w in self
                    .workers
                    .iter_mut()
                    .filter(|w| w.side == s && !w.sheltered())
                {
                    treat(&mut w.hp, citizen_hp(), w.walk.pos);
                }
                for u in self
                    .units
                    .iter_mut()
                    .filter(|u| u.side == s && !vehicles::vehicle(u.kind))
                {
                    treat(&mut u.hp, u.max_hp, u.walk.pos);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn frontier() -> Game {
        Game::frontier(
            42,
            1,
            1,
            map::Terrain {
                regions: 63,
                ..Default::default()
            },
        )
    }
    fn center(g: &Game, k: Biome) -> Point {
        g.map.regions.iter().find(|r| r.kind == k).unwrap().pos
    }
    fn place(g: &mut Game, k: char, p: Point) {
        let id = g.id();
        let mut b = Site::foundation(0, k, id, p);
        b.work = 100;
        g.sites.push(b);
    }
    #[test]
    fn caves_require_independent_surveys_and_safe_exits() {
        let mut g = frontier();
        let a = g.map.regions[0].pos;
        let b = g.map.regions[1].pos;
        let i = g.map.organic;
        assert!(!g.known_deposit(0, i));
        g.workers[0].job = Job::Gather(i);
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
        g.workers[0].job = Job::Idle;
        g.workers[0].walk.pos = Point(a.0 + 46., a.1);
        g.seasons();
        assert!(g.known_deposit(0, i));
        assert!(!g.known_deposit(1, i));
        assert!(!g.cave_open(0));
        g.workers[1].walk.pos = b;
        g.seasons();
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(g.cave_open(0));
        let id = g.workers[0].id;
        assert_eq!(g.field_order(&[id], b, false), 1);
        assert_eq!(g.workers[0].walk.pos, b);
        place(&mut g, '2', Point(a.0 - 65., a.1));
        g.sites.last_mut().unwrap().side = 1;
        assert!(!g.cave_open(0));
        let gate = g.sites.last_mut().unwrap();
        gate.kind = '3';
        gate.work = 0;
        assert!(g.passage_clear(0, false));
        assert!(!g.cave_open(0));
        g.sites.last_mut().unwrap().work = 100;
        assert!(!g.cave_open(0));
        g.issue(&[id], a);
        assert_eq!(g.workers[0].walk.pos, b);
        assert!(!g.workers[0].walk.route.is_empty());
    }
    #[test]
    fn levees_herbs_and_heated_houses_protect_local_people() {
        let mut g = frontier();
        let flood = center(&g, Floodplain);
        let cold = center(&g, Tundra);
        let swamp = center(&g, Swamp);
        let h = citizen_hp();
        g.workers[0].walk.pos = flood;
        g.workers[1].walk.pos = cold;
        g.workers[2].walk.pos = Point(swamp.0, swamp.1 + 40.);
        g.workers[2].hp = 1;
        g.time = 100;
        g.seasons();
        assert_eq!(g.workers[0].hp, h - 1);
        assert_eq!(g.workers[1].hp, h - 1);
        assert_eq!(g.workers[2].hp, 3.min(h));
        assert!(!g.map.marsh(swamp));
        place(&mut g, '2', flood);
        g.sites.last_mut().unwrap().finish_upgrade();
        place(&mut g, 'h', cold);
        let wood = g.nations[0].timber;
        g.time = 110;
        g.seasons();
        assert_eq!(g.workers[0].hp, h - 1);
        assert_eq!(g.workers[1].hp, h - 1);
        assert_eq!(g.nations[0].timber, wood - 2);
    }
    #[test]
    fn ash_interrupts_production_and_cliffs_leave_a_flanking_route() {
        let mut g = frontier();
        let p = center(&g, Volcano);
        let rival = g.workers.iter().position(|w| w.side == 1).unwrap();
        g.workers[rival].walk.pos = p;
        g.time = 115;
        g.seasons();
        assert!(!g.workers[rival].walk.route.is_empty());
        place(&mut g, 'b', p);
        assert!(g.act(0, 'n', g.sites.last().unwrap().id));
        let remaining = |g: &Game| g.sites.last().unwrap().queue[0].remaining;
        let before = remaining(&g);
        g.time = 130;
        g.produce();
        assert_eq!(remaining(&g), before);
        g.time = 150;
        g.produce();
        assert_eq!(remaining(&g), before - 1);
        let p = center(&g, Plateau);
        assert_eq!(g.map.high_ground(p), 100.);
        let mut w = Walker::new(p);
        assert!(w.plan(Point(p.0, p.1 - 90.), None, &g.paths(0)).is_some());
        assert!(w.route.len() > 1);
    }
}
