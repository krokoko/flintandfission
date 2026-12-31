//! New matches get seeded ruins and seasonal ford closures. Earlier saves
//! omit this state and keep their original weather and navigation rules.
use super::*;

pub(super) const WARDEN: char = '☠';

#[derive(Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(super) enum Ruin {
    Library,
    Sanctuary,
    Settlement,
    Fortress,
    Treasury,
}

impl Ruin {
    fn seeded(seed: u32) -> Self {
        match (seed.wrapping_mul(2_654_435_761) >> 22) % 5 {
            0 => Self::Library,
            1 => Self::Sanctuary,
            2 => Self::Settlement,
            3 => Self::Fortress,
            _ => Self::Treasury,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(super) enum Beast {
    Wolf,
    Revenant,
    Magus,
    Colossus,
    Scorpion,
}

impl Beast {
    pub fn stats(self) -> (i32, f32, i32, u32, f32) {
        // Health, reach, damage, seconds between hits, pursuit per tick.
        match self {
            Self::Wolf => (10, 25., 2, 1, 3.8),
            Self::Revenant => (16, 33., 4, 2, 1.7),
            Self::Magus => (18, 112., 5, 2, 1.4),
            Self::Colossus => (42, 46., 9, 3, 1.1),
            Self::Scorpion => (26, 39., 4, 1, 2.4),
        }
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Warden {
    pub id: u32,
    pub beast: Beast,
    pub pos: Point,
    pub hp: i32,
    pub home: Point,
    pub facing: f32,
    pub moving: bool,
    pub charge: u32,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Landmark {
    pub ruin: Point,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kind: Option<Ruin>,
    pub claimed: Option<(usize, u32)>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub guards: Vec<Warden>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub coins: Option<i32>,
}

impl Landmark {
    pub fn restored(&self) -> bool {
        self.kind == Some(Ruin::Fortress) && self.claimed.is_some()
    }
    pub fn clear(&self) -> bool {
        self.claimed.is_none() && self.guards.iter().all(|w| w.hp == 0)
    }
}

#[derive(Serialize, Deserialize)]
#[serde(untagged)]
pub(super) enum Frontier {
    Fields { density: u8, sites: Vec<Landmark> },
    Legacy(Landmark),
}
pub(super) const REWARD: i32 = 24;

impl Frontier {
    pub fn new(map: &map::Battlefield, seed: u32) -> Self {
        Self::Legacy(Landmark {
            ruin: location(map, seed),
            kind: Some(Ruin::seeded(seed)),
            claimed: None,
            guards: vec![],
            coins: None,
        })
    }
    pub fn sites(&self) -> &[Landmark] {
        match self {
            Self::Fields { sites, .. } => sites,
            Self::Legacy(s) => std::slice::from_ref(s),
        }
    }
    pub fn sites_mut(&mut self) -> &mut [Landmark] {
        match self {
            Self::Fields { sites, .. } => sites,
            Self::Legacy(s) => std::slice::from_mut(s),
        }
    }
    pub fn restore(&mut self, g: &Game) -> bool {
        let seed = g.map_seed.unwrap_or_default();
        if !self.sites().iter().all(|s| {
            s.claimed.is_none_or(|(side, at)| {
                at <= g.time
                    && g.nations
                        .get(side)
                        .is_some_and(|n| n.record.fall.is_none_or(|end| at <= end))
            })
        }) {
            return false;
        }
        match self {
            Self::Legacy(s) => {
                s.guards.is_empty()
                    && s.coins.is_none()
                    && s.ruin == location(&g.map, seed)
                    && s.kind.is_none_or(|k| k == Ruin::seeded(seed))
            }
            Self::Fields { density, sites } => {
                if *density > 3 {
                    return false;
                }
                let expected = layout(&g.map, seed, g.size, *density);
                sites.len() == expected.len()
                    && sites.iter_mut().zip(expected).all(|(s, e)| {
                        s.ruin == e.ruin
                            && s.kind == e.kind
                            && s.guards.len() == e.guards.len()
                            && s.coins.is_none_or(|v| {
                                v == REWARD
                                    && s.claimed.is_some()
                                    && matches!(
                                        s.kind,
                                        Some(Ruin::Library | Ruin::Treasury | Ruin::Sanctuary)
                                    )
                            })
                            && s.guards.iter_mut().zip(e.guards).all(|(w, b)| {
                                // The first multi-ruin saves placed guards 42 units
                                // forward even if that point was inside scenery.
                                let old = Point(b.home.0, e.ruin.1 + 42.);
                                if b.home != old && w.home == old && w.pos == old {
                                    w.home = b.home;
                                    w.pos = b.home;
                                }
                                w.beast == b.beast
                                    && w.home == b.home
                                    && (0..=b.hp).contains(&w.hp)
                                    && (w.hp == 0 || s.claimed.is_none())
                                    && w.id > 0
                                    && w.id < g.next_id
                                    && w.pos.distance(w.home) <= 125.
                                    && g.map.land(w.pos)
                                    && w.charge <= w.beast.stats().3 * 10
                                    && w.facing.abs() <= std::f32::consts::PI
                            })
                    })
            }
        }
    }
}

// Stratified sampling keeps sites spread over the mainland. Terrain preferences
// break ties within each sector, without consuming the game random stream.
fn layout(map: &map::Battlefield, seed: u32, size: u8, density: u8) -> Vec<Landmark> {
    use Ruin::*;
    let count = ([3usize, 5, 8, 12][size as usize] * density as usize).div_ceil(2);
    let mut sites: Vec<Landmark> = Vec::new();
    let terrain = navigation::blocks(map, &[]);
    let mut state = seed ^ 0x68bc21eb;
    let mut roll = || {
        state = state.wrapping_mul(1664525).wrapping_add(1013904223);
        (state >> 8) as f32 / 16777216.
    };
    let [left, top, width, height] = map.bounds;
    let near =
        |p: Point, points: &[Point]| points.iter().map(|q| q.distance(p)).fold(width, f32::min);
    let river = map.river;
    let sequence = [Treasury, Fortress, Library, Settlement, Sanctuary];
    let offset = sequence
        .iter()
        .position(|k| *k == Ruin::seeded(seed))
        .unwrap();
    for i in 0..count {
        let kind = sequence[(i + offset) % 5];
        let guarded = if river.is_some() {
            i >= 2
        } else {
            i % 2 == 1 || i >= 10
        };
        let mut best = None;
        let mut score = f32::NEG_INFINITY;
        let cols = ((count as f32 * width / height).sqrt().ceil() as usize).min(count);
        let rows = count.div_ceil(cols);
        let slot = (i + seed as usize % count) % count;
        let center = Point(
            left + width * ((slot % cols) as f32 + 0.5) / cols as f32,
            top + height * ((slot / cols) as f32 + 0.5) / rows as f32,
        );
        for j in 0..512 {
            let p = if river.is_some() && i < 2 {
                let x = -300. + roll() * 815.;
                Point(
                    if i == 0 { x } else { 1440. - x },
                    top + 80. + roll() * (height - 160.),
                )
            } else if river.is_some() && i == 2 && j < 384 {
                let x = 420. + roll() * 115.;
                Point(
                    if seed.wrapping_add(j / 96).is_multiple_of(2) {
                        x
                    } else {
                        1440. - x
                    },
                    if seed.wrapping_add(j / 96) & 2 == 0 {
                        roll() * 160.
                    } else {
                        510. + roll() * 160.
                    },
                )
            } else {
                Point(left + roll() * width, top + roll() * height)
            };
            let p = Point(p.0.round(), p.1.round());
            if !map.land(p)
                || !map.land(Point(p.0 - 35., p.1 + 48.))
                || !map.land(Point(p.0 + 35., p.1 + 48.))
                || river.is_some_and(|r| {
                    !r.buildable(p)
                        || r.decks
                            .iter()
                            .any(|d| p.distance(d[0]) < 95. || p.distance(d[2]) < 95.)
                })
                || near(p, &map.camps)
                    < if i == 2 && river.is_some() {
                        295.
                    } else {
                        360.
                    }
                || sites
                    .iter()
                    .any(|s| s.ruin.distance(p) < if j < 400 { 310. } else { 175. })
                || map.deposits.iter().any(|q| p.distance(*q) < 90.)
                || map
                    .lakes
                    .iter()
                    .chain(&map.mountains)
                    .any(|q| navigation::Block::lake(*q).overlaps_site(p))
                || map
                    .groves
                    .iter()
                    .any(|q| navigation::Block::grove(*q).overlaps_site(p))
                || map.regions.iter().any(|r| {
                    r.pos.distance(p) < 85. || r.cliff().is_some_and(|b| b.overlaps_site(p))
                })
                || map.sea.iter().any(|b| b.overlaps_site(p))
            {
                continue;
            }
            let water = near(p, &map.lakes).min(river.map_or(width, |r| {
                r.banks
                    .iter()
                    .map(|x| (p.0 - x).abs())
                    .fold(width, f32::min)
            }));
            let woods = near(p, &map.groves);
            let affinity = match kind {
                Fortress => water.min(near(p, &map.mountains)),
                Library => water.min(near(p, &map.camps) * 0.6),
                Sanctuary => woods.min(near(p, &map.mountains)),
                Settlement => woods * 0.75 + water.min(500.) * 0.25,
                Treasury => -near(p, &map.camps).min(1000.) * 0.5,
            };
            let distance = if river.is_some() && i < 2 {
                (p.distance(map::FORDS.camps[i]) - 480.).abs() * 3.
            } else {
                p.distance(center) * 0.42
            };
            let rank = -distance - affinity.min(550.);
            if rank > score {
                score = rank;
                best = Some(p);
            }
            if j >= 120 && best.is_some() {
                break;
            }
        }
        let Some(ruin) = best else { continue };
        let mut guards = vec![];
        if guarded {
            let beast = match kind {
                Library => Beast::Magus,
                Fortress => Beast::Revenant,
                Settlement => Beast::Wolf,
                Treasury => Beast::Scorpion,
                Sanctuary => Beast::Colossus,
            };
            let pair = matches!(beast, Beast::Wolf | Beast::Revenant);
            for dx in if pair { &[-30., 30.][..] } else { &[0.][..] } {
                // The ruin footprint guarantees 21 units of clearance. Stand
                // farther forward only where there is room to walk back.
                let front = Point(ruin.0 + dx, ruin.1 + 42.);
                let pos = if map.land(front) && !terrain.iter().any(|b| b.cuts(ruin, front)) {
                    front
                } else {
                    Point(front.0, ruin.1 + 21.)
                };
                guards.push(Warden {
                    id: 0,
                    beast,
                    pos,
                    home: pos,
                    hp: beast.stats().0,
                    facing: if *dx > 0. { 0.55 } else { -0.55 },
                    moving: false,
                    charge: 0,
                });
            }
        }
        sites.push(Landmark {
            ruin,
            kind: Some(kind),
            claimed: None,
            guards,
            coins: None,
        });
    }
    sites
}

// Use a separate deterministic search so adding a ruin never changes the map
// or the computer commanders' random stream. Search before herds move.
fn location(map: &map::Battlefield, seed: u32) -> Point {
    let [left, top, width, height] = map.bounds;
    let mut roll = seed;
    let mut sample = || {
        roll = roll.wrapping_mul(1664525).wrapping_add(1013904223);
        (roll >> 8) as f32 / 16777216.
    };
    for _ in 0..256 {
        let p = Point(
            (left + width * (0.30 + sample() * 0.40)).round(),
            (top + height * (0.20 + sample() * 0.60)).round(),
        );
        if map.land(p)
            && map.river.is_none_or(|r| r.buildable(p))
            && map.camps.iter().all(|q| p.distance(*q) > 350.)
            && map.deposits.iter().all(|q| p.distance(*q) > 90.)
            && map
                .lakes
                .iter()
                .chain(&map.mountains)
                .all(|&q| !navigation::Block::lake(q).overlaps_site(p))
            && map
                .groves
                .iter()
                .all(|&q| !navigation::Block::grove(q).overlaps_site(p))
            && map
                .regions
                .iter()
                .filter_map(|r| r.cliff())
                .all(|b| !b.overlaps_site(p))
        {
            return p;
        }
    }
    map.local(0, Point(350., 330.))
}

impl Game {
    pub fn set_ruin_density(&mut self, density: u8) -> bool {
        if density > 3
            || self.time != 0
            || self.phase != 0
            || !matches!(self.frontier, Some(Frontier::Legacy(_)))
        {
            return false;
        }
        let mut sites = layout(
            &self.map,
            self.map_seed.unwrap_or_default(),
            self.size,
            density,
        );
        for guard in sites.iter_mut().flat_map(|s| &mut s.guards) {
            guard.id = self.id();
        }
        self.frontier = Some(Frontier::Fields { density, sites });
        true
    }
    pub(super) fn ruins(&self) -> &[Landmark] {
        self.frontier.as_ref().map_or(&[], Frontier::sites)
    }
    pub(super) fn wardens(&self) -> impl Iterator<Item = &Warden> {
        self.ruins()
            .iter()
            .flat_map(|s| &s.guards)
            .filter(|w| w.hp > 0)
    }
    pub(super) fn move_wardens(&mut self) {
        if self.wardens().next().is_none() {
            return;
        }
        let paths = self.paths(self.nations.len()); // No friendly gates for neutral guards.
        for s in self.frontier.as_mut().unwrap().sites_mut() {
            for w in s.guards.iter_mut().filter(|w| w.hp > 0) {
                let (_, reach, _, period, speed) = w.beast.stats();
                let enemy = self
                    .units
                    .iter()
                    .filter(|u| {
                        !vehicles::air(u.kind)
                            && !vehicles::ship(u.kind)
                            && w.home.distance(u.walk.pos) <= 120.
                    })
                    .map(|u| (u.walk.pos, u.id))
                    .chain(
                        self.workers
                            .iter()
                            .filter(|u| !u.sheltered() && w.home.distance(u.walk.pos) <= 120.)
                            .map(|u| (u.walk.pos, u.id)),
                    )
                    .min_by_key(|(p, id)| (p.distance(w.pos) as u32, *id));
                let dest = enemy.map_or(w.home, |e| e.0);
                let distance = w.pos.distance(dest);
                let dx = dest.0 - w.pos.0;
                let dy = dest.1 - w.pos.1;
                // A wind-up belongs to a continuous engagement. Leaving reach
                // cancels it, so a new visitor never inherits a primed blow.
                w.charge = if enemy.is_some() && distance <= reach {
                    (w.charge + 1).min(period * 10)
                } else {
                    0
                };
                w.moving = false;
                if distance < 0.1 {
                    w.facing = if w.home.0 > s.ruin.0 { 0.55 } else { -0.55 };
                    continue;
                }
                w.facing = (-dx).atan2(dy / 0.62);
                if enemy.is_some() && distance < reach * 0.85 {
                    continue;
                }
                let step = (speed / distance).min(1.);
                let next = Point(w.pos.0 + step * dx, w.pos.1 + step * dy);
                if self.map.land(next) && !paths.iter().any(|b| b.cuts(w.pos, next)) {
                    w.pos = next;
                    w.moving = true;
                }
            }
        }
    }
    pub(super) fn ruin_count(&self, side: usize, kind: Ruin) -> usize {
        self.ruins()
            .iter()
            .filter(|r| r.kind == Some(kind) && r.claimed.is_some_and(|(owner, _)| owner == side))
            .count()
    }
    fn owns_ruin(&self, side: usize, kind: Ruin) -> bool {
        self.ruin_count(side, kind) > 0
    }
    pub(super) fn sanctuary_housing(&self, side: usize) -> usize {
        4 * self.ruin_count(side, Ruin::Sanctuary).min(3)
    }
    // Two extra tenths of progress per second, only while work is active.
    pub(super) fn study_progress(&self, side: usize) -> u32 {
        1 + u32::from(self.phase.is_multiple_of(5) && self.owns_ruin(side, Ruin::Library))
    }

    pub(super) fn study_ticks(&self, side: usize, steps: u32) -> u32 {
        let first = 5 - u32::from(self.phase % 5);
        if steps <= first || !self.owns_ruin(side, Ruin::Library) {
            return steps;
        }
        let rest = steps - first - 1;
        first + rest - rest / 6
    }

    pub(super) fn visit_ruin(&mut self) {
        for i in 0..self.ruins().len() {
            let site = &self.ruins()[i];
            if !site.clear() {
                continue;
            }
            let scout = self
                .units
                .iter()
                .filter(|u| {
                    u.kind == 'd'
                        && self.nations[u.side].keep > 0
                        && u.walk.pos.distance(site.ruin) <= 56.
                })
                .min_by_key(|u| u.id);
            if let Some(u) = scout {
                let side = u.side;
                let kind = site.kind.unwrap_or(Ruin::Treasury);
                let duplicate = match kind {
                    Ruin::Library => self.owns_ruin(side, kind),
                    Ruin::Sanctuary => self.sanctuary_housing(side) >= 12,
                    _ => false,
                };
                let site = &mut self.frontier.as_mut().unwrap().sites_mut()[i];
                site.claimed = Some((side, self.time));
                if duplicate {
                    site.coins = Some(REWARD);
                }
                match if duplicate { Ruin::Treasury } else { kind } {
                    Ruin::Treasury => self.nations[side].change(Resource::Gold, REWARD),
                    Ruin::Settlement => {
                        // The scout's position is known to be accessible even on narrow banks.
                        let pos = u.walk.pos;
                        let paths = self.paths(side);
                        for dx in [-14., 14.] {
                            let p = Point(pos.0 + dx, pos.1);
                            let clear = self.map.land(p)
                                && pos.bank() == p.bank()
                                && !paths.iter().any(|b| b.contains(p) || b.cuts(pos, p));
                            self.citizen(side, if clear { p } else { pos });
                        }
                        self.update_profiles();
                    }
                    Ruin::Fortress => {
                        let pos = site.ruin;
                        let mut tower = Site::foundation(side, 't', self.id(), pos);
                        tower.work = 100;
                        tower.damage = tower.hp_at(self.nations[side].age) / 2;
                        self.sites.push(tower);
                        self.reroute();
                    }
                    Ruin::Sanctuary | Ruin::Library => {}
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn densities_and_terrain_keep_openings_and_approaches_clear() {
        for size in 0..=3 {
            for seed in 0..32 {
                let terrain = if seed % 2 == 1 {
                    map::Terrain {
                        mountains: 2,
                        ocean: 2,
                        islands: 2,
                        trees: 2,
                        sand: 2,
                        lakes: 2,
                        regions: 63,
                    }
                } else {
                    Default::default()
                };
                let g = Game::frontier(seed, 3, size, terrain);
                for density in 0..=3 {
                    let sites = layout(&g.map, seed as u32, size, density);
                    assert_eq!(
                        sites.len(),
                        ([3usize, 5, 8, 12][size as usize] * density as usize).div_ceil(2),
                        "seed {seed} size {size} density {density}"
                    );
                    if density == 0 {
                        continue;
                    }
                    let paths = g.paths(0);
                    for guard in sites.iter().flat_map(|s| &s.guards) {
                        assert!(
                            g.map.land(guard.home) && !paths.iter().any(|b| b.contains(guard.home)),
                            "guard in obstacle: seed {seed} size {size} density {density} at {:?}",
                            guard.home
                        );
                    }
                    assert!(sites[0].clear());
                    if size == 0 {
                        assert_ne!(sites[0].ruin.bank(), sites[1].ruin.bank());
                    }
                    if seed < 3 && density == 3 {
                        for site in &sites {
                            for (side, &p) in g.map.camps.iter().enumerate() {
                                assert!(
                                    Walker::new(p)
                                        .plan(site.ruin, None, &g.paths(side))
                                        .is_some(),
                                    "unreachable seed {seed} size {size}"
                                );
                            }
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn guards_block_capture_take_focus_fire_and_never_respawn() {
        for seed in [1, 2, 3, 4, 6] {
            let mut g = Game::skirmish(seed, 0, 0);
            assert!(g.set_ruin_density(2));
            let p = g.ruins()[2].ruin;
            assert!(g.act(0, 'd', g.sites[0].id));
            advance(&mut g, 50);
            let dog = g.units[0].id;
            g.units[0].walk = Walker::new(p);
            g.visit_ruin();
            assert!(g.ruins()[2].claimed.is_none());
            // Keep the scout back while the escort fights.
            g.units[0].walk = Walker::new(g.map.camps[0]);
            let target = g.wardens().next().unwrap().id;
            let home = g.wardens().next().unwrap().home;
            let mut squad = vec![];
            for i in 0..6 {
                let id = g.id();
                let hp = g.recruit_hp(0, 'n', false);
                squad.push(id);
                g.units.push(Squad {
                    id,
                    hp,
                    max_hp: hp,
                    trained_age: Some(0),
                    side: 0,
                    kind: 'n',
                    lane: 0,
                    walk: Walker::new(Point(home.0 + i as f32, home.1 + 10.)),
                    service: Default::default(),
                });
            }
            assert_eq!(g.focus_attack(&squad, target), 6);
            g = resume(&g);
            g.move_wardens();
            assert!(g.wardens().all(|w| w.charge <= 1));
            for _ in 0..30 {
                g.move_wardens();
            }
            g.time = 6;
            g.battle();
            assert!(g.units.len() < 7 || g.units.iter().any(|u| u.service.wound.is_some()));
            if seed == 6 {
                assert!(g.units.iter().filter(|u| u.service.wound.is_some()).count() >= 2);
            }
            let mut g = resume(&g);
            advance(&mut g, 120);
            assert!(g.wardens().next().is_none(), "seed {seed}");
            assert!(g.ruins()[2].clear());
            g.units.iter_mut().find(|u| u.id == dog).unwrap().walk = Walker::new(p);
            g.visit_ruin();
            assert_eq!(g.ruins()[2].claimed.unwrap().0, 0);
            assert_eq!(resume(&g).wardens().count(), 0);
        }
    }

    #[test]
    fn duplicate_bonuses_turn_into_coins_only_after_the_cap() {
        let mut g = Game::skirmish(2, 0, 3);
        assert!(g.set_ruin_density(3));
        assert!(g.act(0, 'd', g.sites[0].id));
        advance(&mut g, 50);
        for i in 0..g.ruins().len() {
            if !matches!(g.ruins()[i].kind, Some(Ruin::Sanctuary | Ruin::Library)) {
                continue;
            }
            for w in &mut g.frontier.as_mut().unwrap().sites_mut()[i].guards {
                w.hp = 0
            }
            g.units[0].walk = Walker::new(g.ruins()[i].ruin);
            g.visit_ruin();
        }
        assert_eq!(g.sanctuary_housing(0), 12);
        assert_eq!(g.study_ticks(0, 120), 100);
        let coins = (g.ruin_count(0, Ruin::Library) - 1 + g.ruin_count(0, Ruin::Sanctuary) - 3)
            as i32
            * REWARD;
        assert_eq!(resume(&g).nations[0].balance(Resource::Gold), coins);
    }
    #[test]
    fn withdrawing_cancels_a_strike_and_a_hidden_guard_cannot_be_targeted() {
        let mut g = Game::new(3);
        assert!(g.set_ruin_density(2));
        g.enable_scouting();
        assert!(g.act(0, 'd', g.sites[0].id));
        advance(&mut g, 50);
        let home = g.wardens().next().unwrap().home;
        let id = g.wardens().next().unwrap().id;
        let hp = g.units[0].hp;
        g.units[0].walk = Walker::new(Point(home.0, home.1 + 48.));
        advance(&mut g, 10);
        assert_eq!(g.units[0].hp, hp);
        assert_eq!(g.wardens().next().unwrap().charge, 10);
        let mut g = resume(&g);
        g.units[0].walk = Walker::new(g.map.camps[0]);
        advance(&mut g, 30);
        assert_eq!(g.wardens().next().unwrap().charge, 0);
        assert_eq!(g.wardens().next().unwrap().pos, home);
        assert_eq!(g.units[0].hp, hp);
        g.units[0].kind = 'n';
        assert_eq!(g.focus_attack(&[g.units[0].id], id), 0);
    }

    #[test]
    fn lone_rival_scout_prioritizes_an_open_ruin_over_a_closer_guard() {
        let mut g = Game::new(3);
        assert!(g.set_ruin_density(2));
        assert!(g.act(1, 'd', g.sites[1].id));
        advance(&mut g, 50);
        let guard = g.ruins()[2].ruin;
        g.units[0].walk = Walker::new(Point(guard.0, guard.1 + 180.));
        g.contest_ruin(1, None);
        assert!(
            g.ruins()
                .iter()
                .any(|s| s.clear() && g.units[0].walk.route.back() == Some(&s.ruin))
        );
    }

    #[test]
    fn older_blocked_posts_move_onto_walkable_ground_on_load() {
        let mut g = Game::new(3);
        assert!(g.set_ruin_density(3));
        let old = Point(930., -205.);
        let guard = g
            .frontier
            .as_mut()
            .unwrap()
            .sites_mut()
            .iter_mut()
            .flat_map(|s| &mut s.guards)
            .find(|w| w.home == Point(old.0, old.1 - 21.))
            .unwrap();
        let home = guard.home;
        guard.pos = old;
        guard.home = old;
        guard.hp -= 1;
        let (id, hp) = (guard.id, guard.hp);
        let g = resume(&g);
        let guard = g.wardens().find(|w| w.id == id).unwrap();
        assert_eq!((guard.pos, guard.home, guard.hp), (home, home, hp));
    }

    #[test]
    fn cannot_build_over_a_live_guard() {
        let mut g = Game::new(6);
        assert!(g.set_ruin_density(2));
        let home = g.wardens().next().unwrap().home;
        assert!(!g.placeable(0, 'h', home));
        g.frontier.as_mut().unwrap().sites_mut()[2].guards[0].hp = 0;
        assert!(g.placeable(0, 'h', home));
    }

    #[test]
    fn rivals_respect_sight_and_send_an_escort_before_the_scout() {
        let mut g = Game::new(3);
        assert!(g.set_ruin_density(2));
        g.enable_scouting();
        assert!(g.act(1, 'd', g.sites[1].id));
        advance(&mut g, 50);
        let pos = g.ruins()[2].ruin;
        let target = g.wardens().next().unwrap().id;
        for _ in 0..6 {
            let id = g.id();
            let hp = g.recruit_hp(1, 'n', false);
            g.units.push(Squad {
                id,
                hp,
                max_hp: hp,
                trained_age: Some(0),
                side: 1,
                kind: 'n',
                lane: 0,
                walk: Walker::new(g.map.camps[1]),
                service: Default::default(),
            });
        }
        g.contest_ruin(1, Some(&g.sight(1)));
        assert!(g.units.iter().all(|u| u.service.orders.follow.is_none()));
        g.units[0].walk = Walker::new(Point(pos.0, pos.1 + 160.));
        for u in g.units.iter_mut().skip(1) {
            u.walk = Walker::new(Point(pos.0, pos.1 + 175.));
        }
        g.contest_ruin(1, Some(&g.sight(1)));
        assert!(
            g.units
                .iter()
                .take(4)
                .skip(1)
                .all(|u| u.service.orders.follow == Some(target))
        );
        g.contest_ruin(1, Some(&g.sight(1)));
        assert_eq!(
            g.units
                .iter()
                .filter(|u| u.service.orders.follow == Some(target))
                .count(),
            3
        );
        assert_ne!(g.units[0].walk.route.back(), Some(&pos));
    }

    fn river(time: u32) -> Game {
        let mut g = Game::new(3);
        g.dynamic_weather = true;
        g.prepared = Some(0);
        g.time = time;
        g
    }
    fn resume(g: &Game) -> Game {
        Game::load_json(g.save_json().as_bytes()).unwrap()
    }
    fn advance(g: &mut Game, n: u32) {
        for _ in 0..n {
            g.step_with(|_| {});
        }
    }

    #[test]
    fn practice_scout_can_reach_ruin_on_vacant_camp_ground() {
        let mut g = Game::skirmish(320, 0, 0);
        let p = g.ruins()[0].ruin;
        assert!(p.distance(field::KEEPS[1]) < 40.);
        assert!(g.act(0, 'd', g.sites[0].id));
        advance(&mut g, 40);
        let scout = g.units.iter().find(|u| u.kind == 'd').unwrap().id;
        assert_eq!(g.issue(&[scout], p), 1);
        assert_eq!(
            g.units
                .iter()
                .find(|u| u.id == scout)
                .unwrap()
                .walk
                .route
                .back(),
            Some(&p)
        );
        advance(&mut g, 600);
        assert_eq!(g.nations[0].balance(Resource::Gold), REWARD);
    }

    #[test]
    fn ruins_stay_reachable_and_clear_of_construction() {
        for size in 0..=3 {
            for seed in 0..12 {
                let terrain = map::Terrain {
                    mountains: 2,
                    ocean: 2,
                    islands: 2,
                    trees: 2,
                    sand: 2,
                    lakes: 2,
                    regions: 63,
                };
                let g = Game::frontier(seed, 3, size, terrain);
                let p = g.ruins()[0].ruin;
                for (side, &camp) in g.map.camps.iter().enumerate() {
                    assert!(
                        Walker::new(camp).plan(p, None, &g.paths(side)).is_some(),
                        "size {size} seed {seed} side {side}"
                    );
                }
            }
        }
        let g = Game::new(3);
        let p = g.ruins()[0].ruin;
        assert!(!g.placeable(0, 'h', p));
    }

    #[test]
    fn flood_preserves_unaffected_orders_and_allows_finishing_a_crossing() {
        let mut g = river(129);
        g.pontoon = Some(
            serde_json::from_str(r#"{"side":0,"lane":2,"bank":0,"work":100,"life":500}"#).unwrap(),
        );
        let paths = g.paths(0);
        let [_, mid, exit] = field::bridge(0);
        let worker = &mut g.workers[0];
        worker.walk = Walker::new(mid);
        worker.walk.plan(exit, None, &paths);
        // A player specifically chose south even though north is closer.
        let w = &mut g.workers[1];
        w.walk = Walker::new(Point(450., 150.));
        w.walk.plan(Point(990., 150.), Some(1), &paths);
        let route = w.walk.route.clone();
        g.time = 130;
        g.advance_outlook();
        assert_eq!(g.workers[1].walk.route, route);
        assert_eq!(g.workers[0].walk.route.back(), Some(&exit));
        advance(&mut g, 120);
        assert_eq!(g.workers[0].walk.pos, exit);
    }

    #[test]
    fn saved_migration_and_warning_leave_time_to_evacuate() {
        let mut g = river(81);
        let start = g.map.deposits[1];
        advance(&mut g, 80);
        assert_ne!(start, g.map.deposits[1]);
        let mut saved = resume(&g);
        assert_eq!(saved.map.deposits[1], g.map.deposits[1]);
        for (game, evacuate) in [(&mut g, true), (&mut saved, false)] {
            assert!(game.outlook().is_none());
            advance(game, 10);
            assert!(game.outlook().is_some());
            let id = game.workers[0].id;
            game.workers[0].walk = Walker::new(Point(500., 140.));
            if evacuate {
                assert_eq!(game.worker_order(0, &[id], Point(360., 140.), false), 1);
            }
            advance(game, 400);
            assert!(game.north_closed());
            assert_eq!(
                outlook::Outlook::pace(game.outlook(), 0, game.workers[0].walk.pos),
                if evacuate { 1. } else { 0.65 }
            );
        }
    }

    #[test]
    fn both_sides_detour_until_recovery() {
        let mut g = river(129);
        let north = field::bridge(0)[1];
        for side in 0..2 {
            let (from, to) = if side == 0 {
                (450., 990.)
            } else {
                (990., 450.)
            };
            let paths = g.paths(side);
            let w = g.workers.iter_mut().find(|w| w.side == side).unwrap();
            w.walk = Walker::new(Point(from, 150.));
            w.walk.plan(Point(to, 150.), Some(0), &paths);
            assert!(w.walk.route.contains(&north));
        }
        advance(&mut g, 10);
        let mut g = resume(&g);
        for side in 0..2 {
            let w = g.workers.iter().find(|w| w.side == side).unwrap();
            let id = w.id;
            assert!(w.walk.route.contains(&field::bridge(1)[1]));
            assert_eq!(g.worker_order(side, &[id], north, true), 0);
        }
        g.time = 160;
        let id = g.workers[0].id;
        assert_eq!(g.worker_order(0, &[id], north, true), 1);
    }

    #[test]
    fn dry_matches_skip_floods_and_old_matches_keep_both_fords() {
        let mut dry = Game::skirmish(3, 1, 1);
        dry.dynamic_weather = true;
        dry.prepared = Some(0);
        dry.time = 130;
        assert!(dry.map.river.is_none() && dry.outlook().is_none());
        let mut g = river(130);
        g.frontier = None;
        assert!(!resume(&g).north_closed());
    }

    fn claim(seed: u64, side: usize) -> Game {
        let mut g = Game::new(seed);
        assert!(g.act(side, 'd', g.sites[side].id));
        advance(&mut g, 50);
        let Point(x, y) = g.ruins()[0].ruin;
        let dog = g
            .units
            .iter_mut()
            .find(|u| u.kind == 'd' && u.side == side)
            .unwrap();
        dog.walk = Walker::new(Point(x, y + 33.));
        g.visit_ruin();
        let mut restored = resume(&g);
        restored.visit_ruin();
        assert_eq!(restored.save_json(), g.save_json());
        restored
    }

    #[test]
    fn rewards_belong_to_the_first_scout_and_survive_reload() {
        for side in [0, 1] {
            let g = claim(1, side);
            assert_eq!(g.workers.iter().filter(|w| w.side == side).count(), 7);
            assert_eq!(g.nations[side].balance(Resource::Gold), 0);
            assert_eq!(claim(2, side).population(side).1, 14);
            assert_eq!(claim(2, side).population(1 - side).1, 10);
            let mut g = claim(4, side);
            let pos = g.ruins()[0].ruin;
            let tower = g.sites.iter().find(|b| b.pos == pos).unwrap();
            assert!(
                tower.side == side
                    && tower.kind == 't'
                    && tower.operating()
                    && tower.firepower() > 0
            );
            assert_eq!(tower.damage, tower.max_hp() / 2);
            let id = tower.id;
            g.sites.iter_mut().find(|b| b.id == id).unwrap().pos.0 += 1.;
            assert!(Game::load_json(g.save_json().as_bytes()).is_none());
            g.sites.retain(|b| b.id != id);
            let mut restored = resume(&g);
            restored.visit_ruin();
            assert!(restored.sites.iter().all(|b| b.pos != pos));
        }
    }

    #[test]
    fn workers_can_repair_a_recovered_tower_before_copper() {
        let mut g = claim(4, 0);
        let id = g.sites.iter().find(|b| b.kind == 't').unwrap().id;
        assert!(g.site_command(&format!("repair {id}")));
        advance(&mut g, 1200);
        let mut g = resume(&g);
        assert_eq!(g.sites.iter().find(|b| b.id == id).unwrap().damage, 0);
        g.nations[0].change(Resource::Stone, 24);
        assert!(g.improve(0, 'q', id));
        assert!(
            resume(&g)
                .sites
                .iter()
                .find(|b| b.id == id)
                .unwrap()
                .fortified
        );
    }

    #[test]
    fn library_accelerates_only_its_owners_studies_and_finishes_short_projects() {
        let mut g = claim(6, 1);
        assert_eq!(g.study_ticks(0, 120), 120);
        assert_eq!(g.study_ticks(1, 120), 100);
        for side in 0..2 {
            let id = g.id();
            let mut hall = Site::foundation(side, 'Z', id, g.map.local(side, Point(390., 330.)));
            hall.work = 100;
            g.sites.push(hall);
            g.nations[side].program.project = Some(unit_research::Project {
                kind: 'n',
                center: id,
                remaining: 13,
            });
        }
        advance(&mut g, 10);
        assert_eq!(g.nations[0].program.project.as_ref().unwrap().remaining, 3);
        assert_eq!(g.nations[1].program.project.as_ref().unwrap().remaining, 1);
        g.phase = 4;
        advance(&mut g, 1);
        assert_eq!(g.nations[1].program.level('n'), 2);
    }

    #[test]
    fn old_ruins_still_pay_coins_and_mismatched_types_are_rejected() {
        let mut g = Game::new(6);
        g.frontier.as_mut().unwrap().sites_mut()[0].kind = Some(Ruin::Settlement);
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
        g.frontier.as_mut().unwrap().sites_mut()[0].kind = None;
        let mut g = resume(&g);
        assert!(g.act(0, 'd', g.sites[0].id));
        advance(&mut g, 50);
        let p = g.ruins()[0].ruin;
        g.units.iter_mut().find(|u| u.kind == 'd').unwrap().walk = Walker::new(p);
        g.visit_ruin();
        assert_eq!(resume(&g).nations[0].balance(Resource::Gold), 24);
    }

    #[test]
    fn scout_reward_is_paid_once_even_after_reload() {
        let mut g = Game::new(3);
        assert!(g.act(0, 'd', g.sites[0].id));
        advance(&mut g, 100);
        let p = g.ruins()[0].ruin;
        let u = g
            .units
            .iter_mut()
            .find(|u| u.side == 0 && u.kind == 'd')
            .unwrap();
        u.walk = Walker::new(p);
        let before = g.nations[0].balance(Resource::Gold);
        g.visit_ruin();
        let mut g = resume(&g);
        g.visit_ruin();
        assert_eq!(g.nations[0].balance(Resource::Gold), before + 24);
        g.frontier.as_mut().unwrap().sites_mut()[0].claimed = Some((0, g.time + 1));
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    }
}
