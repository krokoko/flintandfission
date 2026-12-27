//! Finite supplies are reserved on pickup and credited only at a friendly depot.
use super::*;
use navigation::Paths;

pub(super) const LOAD: u32 = 16;
// Carts, local equipment and research can stack. Keep a full cart loadable.
pub(super) fn load_limit(resource: Resource) -> u32 {
    LOAD + if matches!(resource, Resource::Stone | Resource::Ore) {
        32
    } else {
        24
    }
}
pub(super) fn stocks() -> Vec<u32> {
    vec![300, 300, 400, 400, 300, 300, 400, 400]
}
pub(super) fn farm_stock() -> u32 {
    240
}
pub(super) fn node(i: usize) -> Point {
    mirror(i / 4, RESOURCES[i % 4])
}
pub(super) fn wood(i: usize) -> bool {
    i % 4 >= 2
}

#[derive(Serialize, Deserialize)]
pub struct Cargo {
    pub amount: u32,
    // Only a harvest can earn this bonus. Redirecting a load must not change its source.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub(super) empire_yield: bool,
    #[serde(default)]
    pub(super) demonstration: bool,
    #[serde(alias = "wood", deserialize_with = "load_resource")]
    pub resource: Resource,
    pub(super) depot: u32,
    // Destination of the latest order, executed after delivery.
    pub after: Option<Point>,
}

pub(super) enum Destination {
    Shelter,
    Delivery { spans: bool },
}
impl Destination {
    fn accepts(&self, b: &Site, side: usize) -> bool {
        b.side == side
            && b.operating()
            && match self {
                Self::Shelter => b.kind == 'v',
                Self::Delivery { spans } => {
                    matches!(b.kind, 'v' | 'l') || (*spans && b.kind == '3')
                }
            }
    }
}
impl Site {
    pub(super) fn preserves_food(&self, nation: &Nation) -> bool {
        self.operating()
            && (self.kind == 'l' || (self.kind == 'v' && self.level > 0))
            && nation.program.known(unit_research::FIRE)
    }
}
impl Worker {
    pub(super) fn stop_job(&mut self) {
        self.job = Job::Idle;
        self.progress = 0;
        if let Some(c) = &mut self.cargo {
            c.after = None
        } else {
            self.walk.route.clear()
        }
    }

    fn deliver(
        &mut self,
        sites: &[Site],
        blocks: &Paths,
        nation: &mut Nation,
        time: u32,
        map: &map::Battlefield,
    ) {
        let load = self.cargo.as_mut().unwrap();
        let destination = Destination::Delivery {
            spans: nation.research.adopted(Finding::Spans),
        };
        let depots = sites.iter().filter(|b| destination.accepts(b, self.side));
        if let Some(b) = depots.clone().find(|b| b.id == load.depot) {
            if !self.walk.route.is_empty() {
                return;
            }
            if self.walk.pos.distance(b.pos) <= if KEEPS.contains(&b.pos) { 80. } else { 40. } {
                let load = self.cargo.take().unwrap();
                if load.demonstration {
                    nation.academy.demonstrate()
                }
                let preserved = load.resource == Resource::Food && b.preserves_food(nation);
                let credit = load.amount + if preserved { load.amount / 4 } else { 0 };
                let credit = credit + if load.empire_yield { load.amount } else { 0 };
                nation.receive(load.resource, credit, time);
                self.profile.delivered(time, credit, load.resource);
                if matches!(self.job, Job::Shelter(_)) {
                    return;
                }
                let wall = matches!(self.job,Job::Build(id) if sites.iter().any(|b| b.id==id && "23t".contains(b.kind)));
                if !load
                    .after
                    .is_some_and(|p| self.assign_site(p, self.job, blocks, map, wall))
                {
                    self.stop_job()
                }
                return;
            }
        }
        if let Some((id, trip)) = nearest_center(self, sites, blocks, map, destination) {
            self.cargo.as_mut().unwrap().depot = id;
            self.walk.route = trip.route;
        }
    }
}

#[derive(Default)]
pub(super) struct Hunt {
    pub party: bool,
    pub escort: bool,
    pub town: bool,
    pub wolves: bool,
}
impl Hunt {
    pub fn exposed(&self) -> bool {
        self.wolves && !self.party && !self.escort && !self.town
    }
}

pub(super) const TOWN_REACH: f32 = 220.;
pub(super) fn town_reach(sites: &[Site], side: usize, p: Point) -> bool {
    sites.iter().any(|b| {
        b.side == side
            && b.kind == 'v'
            && b.level > 0
            && b.operating()
            && b.pos.distance(p) <= TOWN_REACH
    })
}

// One 120-second food year shares the regional weather clock. Keep the
// original deposit identity so cargo, depletion and commands stay attached.
const TRAIL: i8 = 8;
const FLIGHT: i8 = 3;
fn trail_step(map: &map::Battlefield, i: usize) -> f32 {
    let side = i / 4;
    if side < map.camps.len() {
        -12. * map.facing(side)
    } else if map.deposits[i - 1].0 < map.bounds[0] + map.bounds[2] / 2. {
        -12.
    } else {
        12.
    }
}

impl Game {
    fn herd_blocked(&self, i: usize, old: Point, p: Point) -> bool {
        !self.map.land(p)
            || p.bank() != old.bank()
            || self
                .map
                .lakes
                .iter()
                .chain(&self.map.mountains)
                .any(|&q| navigation::Block::lake(q).overlaps_site(p))
            || self
                .map
                .regions
                .iter()
                .any(|r| r.cliff().is_some_and(|b| b.overlaps_site(p)))
            || self.sites.iter().any(|b| b.pos.distance(p) <= 73.)
            // A drought or forest recovery can refill an empty deposit.
            || self.map.deposits.iter().enumerate().any(|(j,q)| i!=j && q.distance(p)<66.)
    }

    pub(super) fn restore_herds(&mut self) -> bool {
        let count = (self.map.organic + 2) / 4;
        if self.herd_steps.is_empty() {
            self.herd_steps.resize(count, 0);
        }
        if self.herd_steps.len() != count {
            return false;
        }
        for (group, &steps) in self.herd_steps.iter().enumerate() {
            if !(-FLIGHT..=TRAIL).contains(&steps) {
                return false;
            }
            if steps == 0 {
                continue;
            }
            let i = group * 4 + 1;
            let start = self.map.deposits[i];
            let p = Point(
                start.0 + trail_step(&self.map, i) * f32::from(steps),
                start.1,
            );
            if !self.map.land(p) || start.bank() != p.bank() {
                return false;
            }
            self.map.deposits[i] = p;
        }
        // Validate against the final positions of all herds, including
        // neighbors which left their original ground during the same move.
        self.stock.len() == self.map.deposits.len()
            && self.herd_steps.iter().enumerate().all(|(group, &steps)| {
                let i = group * 4 + 1;
                let p = self.map.deposits[i];
                steps == 0 || self.stock[i] == 0 || !self.herd_blocked(i, p, p)
            })
    }

    // A startled herd moves at most three steps from its summer ground.
    // Keep its chosen direction until the hunters leave, even if they flank it.
    fn grazing_target(&self, i: usize, day: u32) -> i8 {
        let steps = self.herd_steps[i / 4];
        let p = self.map.deposits[i];
        match day {
            79..=81 | 112..=119 => 0,
            82..=89 => TRAIL,
            94..=96 if steps > 0 => {
                // Wolves drive deer back down the trail unless a patrol or
                // hunting party holds the ground. Resolve once for all sides.
                let mut wolves = false;
                for side in 0..self.nations.len() {
                    let hunt = self.hunt(side, i);
                    if hunt.town || hunt.escort || hunt.party {
                        return steps;
                    }
                    wolves |= hunt.wolves && self.nations[side].keep > 0;
                }
                if wolves { steps - 1 } else { steps }
            }
            90..=119 => steps,
            _ => {
                let nearest = self
                    .workers
                    .iter()
                    .filter(|w| {
                        w.job == Job::Gather(i)
                            && w.cargo.is_none()
                            && w.walk.pos.distance(p) <= 90.
                    })
                    .min_by_key(|w| (w.walk.pos.distance(p) as u32, w.id));
                let Some(hunter) = nearest else { return 0 };
                if steps != 0 {
                    return steps.signum() * FLIGHT;
                }
                if (p.0 - hunter.walk.pos.0) * trail_step(&self.map, i) < 0. {
                    -FLIGHT
                } else {
                    FLIGHT
                }
            }
        }
    }

    fn migrate(&mut self, day: u32) {
        let mut paths = vec![None; self.nations.len()];

        for group in 0..self.herd_steps.len() {
            let i = group * 4 + 1;
            if self.stock[i] == 0 {
                continue;
            }
            let target = self.grazing_target(i, day);
            if self.herd_steps[group] == target {
                continue;
            }
            let outbound = self.herd_steps[group] < target;
            let old = self.map.deposits[i];
            let delta = trail_step(&self.map, i) * if outbound { 1. } else { -1. };
            let p = Point(old.0 + delta, old.1);
            if self.herd_blocked(i, old, p) {
                continue;
            }
            self.map.deposits[i] = p;
            if outbound {
                self.herd_steps[group] += 1;
            } else {
                self.herd_steps[group] -= 1;
            }
            self.forget_herd(i);
            for index in 0..self.workers.len() {
                let w = &mut self.workers[index];
                if w.job != Job::Gather(i) {
                    continue;
                }
                if let Some(load) = &mut w.cargo {
                    load.after = Some(p);
                    continue;
                }
                if w.walk.route.is_empty() && w.walk.pos.distance(p) <= 40. {
                    continue;
                }
                let side = w.side;
                let paths = paths[side].get_or_insert_with(|| self.paths(side));
                let w = &mut self.workers[index];
                if !w.assign(p, Job::Gather(i), paths, &self.map) {
                    w.stop_job();
                }
            }
        }
    }

    pub(super) fn hunt(&self, side: usize, i: usize) -> Hunt {
        let pos = self.map.deposits[i];
        let party = self
            .workers
            .iter()
            .filter(|w| {
                w.side == side && w.job == Job::Gather(i) && w.walk.pos.distance(pos) <= 72.
            })
            .take(2)
            .count()
            == 2;
        let escort = self.units.iter().any(|u| {
            u.side == side
                && (u.kind == 'd' || epochs::fighter(u.kind))
                && u.walk.pos.distance(pos) <= 95.
        });
        let town = town_reach(&self.sites, side, pos);
        let wolves = self.time % 120 >= 90 && self.nations[side].age < 2 && !town;
        Hunt {
            party,
            escort,
            town,
            wolves,
        }
    }

    pub(super) fn food_year(&mut self) {
        let day = self.time % 120;
        self.migrate(day);
        if !self.time.is_multiple_of(10) {
            return;
        }
        for i in 0..self.sites.len() {
            let b = &self.sites[i];
            if b.kind != 'f' || !b.operating() {
                continue;
            }
            let n = &mut self.nations[b.side];
            let side = b.side;
            let id = b.id;
            if day == 0 && n.program.known(unit_research::SEEDS) {
                let limit = farm_stock() + if b.works.upgraded { 120 } else { 0 };
                let seed = if town_reach(&self.sites, b.side, b.pos) {
                    120
                } else {
                    60
                };
                self.sites[i].yield_left = (b.yield_left + seed).min(limit);
            }
            if n.program.known(unit_research::HERDING)
                && self
                    .workers
                    .iter()
                    .any(|w| w.side == side && w.job == Job::Farm(id))
            {
                n.receive(Resource::Food, 2, self.time);
            }
        }
    }
    pub(super) fn berry_change(&self) -> i32 {
        match self.time % 120 {
            30..=59 => 4,
            90..=119 => -4,
            _ => 0,
        }
    }
}

impl Game {
    // Depletion outside the regular harvest loop must release crews before
    // the next snapshot. An inbound load still belongs to its worker.
    pub(super) fn release_gatherers(&mut self, i: usize) {
        if self.stock[i] == 0 && self.workers.iter().any(|w| w.job == Job::Gather(i)) {
            self.retask(Job::Gather(i), self.map.deposits[i], self.map.resource(i));
        }
    }
    /// Last resort for every faction. One idle resident recovers materials
    /// near a town. Only normal delivery can turn these into spendable timber.
    pub(super) fn needs_recovery(&self, side: usize) -> bool {
        self.recovery_shortfall(side)
            && self.nations[side].ledger.income(self.time)[Resource::Timber as usize] == 0
    }

    // A first delivery can leave the village just short of a field. Keep
    // the 60-second income check on payment, not on planning the next trip.
    pub(super) fn recovery_shortfall(&self, side: usize) -> bool {
        let n = &self.nations[side];
        self.time >= 60
            && n.keep > 0
            && !n.godmode
            && n.food < cost('c', 0).0
            && n.timber < cost('f', 0).1
            && n.advancement == 0
            && self.pending(side)[Resource::Timber as usize] == 0
            && !self
                .sites
                .iter()
                .any(|b| b.side == side && (b.field() || b.kind == 'X'))
    }

    fn reclaim(&mut self) {
        if self.phase != 0 || !self.time.is_multiple_of(10) {
            return;
        }
        for side in 0..self.nations.len() {
            if !self.needs_recovery(side)
                || self.stock[4 * side + 2..4 * side + 4]
                    .iter()
                    .any(|&x| x > 0)
            {
                continue;
            }
            let amount = (cost('f', 0).1 - self.nations[side].timber) as u32;
            if let Some(worker) = self.workers.iter_mut().find(|w| {
                w.side == side
                    && w.idle()
                    && self.sites.iter().any(|b| {
                        b.side == side
                            && b.kind == 'v'
                            && b.operating()
                            && b.pos.distance(w.walk.pos) <= 150.
                    })
            }) {
                worker.cargo = Some(Cargo {
                    empire_yield: false,
                    amount: amount.min(LOAD),
                    resource: Resource::Timber,
                    depot: 0,
                    demonstration: false,
                    after: None,
                });
            }
        }
    }
    pub(super) fn harvest(&mut self) {
        self.reclaim();
        let berries = self.berry_change();
        let event = self.outlook();
        let mut blocks = vec![None; self.nations.len()];
        let mut exhausted = Vec::new();
        for i in 0..self.workers.len() {
            // Count companions at pickup, including hunters who have just
            // shouldered a load. Iteration order must not split a party.
            let hunter = &self.workers[i];
            let hunt = match hunter.job {
                Job::Gather(j)
                    if self.map.herd(j) && hunter.progress == 9 && hunter.cargo.is_none() =>
                {
                    self.hunt(hunter.side, j)
                }
                _ => Hunt::default(),
            };
            let w = &mut self.workers[i];
            if w.idle()
                && let Some(i) = self
                    .salvage
                    .iter()
                    .position(|s| s.pos.distance(w.walk.pos) <= 32.)
            {
                w.cargo = Some(Cargo {
                    empire_yield: false,
                    amount: self.salvage.swap_remove(i).amount,
                    resource: Resource::Timber,
                    depot: 0,
                    demonstration: false,
                    after: None,
                });
            }
            if w.cargo.is_none() {
                if !w.walk.route.is_empty() {
                    continue;
                }
                let mut impaired = false;
                let mut demonstration = false;
                let (pos, left, resource, bonus) = match w.job {
                    Job::Gather(j) => {
                        let pos = self.map.deposits[j];
                        let resource = self.map.resource(j);
                        let mut bonus = engineering::load_bonus(&self.sites, w.side, resource, pos);
                        if self.nations[w.side].ledger.flint
                            && (resource == Resource::Timber || self.map.herd(j))
                        {
                            bonus += 4;
                        }
                        if hunt.party {
                            bonus += 4;
                        }
                        if self.map.herd(j)
                            && self
                                .sites
                                .iter()
                                .any(|b| b.side == w.side && b.kind == 'b' && b.operating())
                        {
                            bonus += 8;
                        }
                        if resource == Resource::Stone {
                            bonus += self.nations[w.side].academy.stone_bonus(&self.sites);
                        }
                        if resource == Resource::Ore
                            && self.nations[w.side].research.adopted(Finding::Hydraulics)
                            && self.sites.iter().any(|b| {
                                b.side == w.side
                                    && b.kind == 'w'
                                    && b.operating()
                                    && b.pos.distance(pos) <= engineering::EXTRACTOR_RADIUS
                            })
                        {
                            demonstration = true;
                            let installed = self.sites.iter().any(|b| {
                                self.nations[w.side].academy.installed(b.id)
                                    && b.operating()
                                    && b.pos.distance(pos) <= engineering::EXTRACTOR_RADIUS
                            });
                            bonus = bonus.max(if installed { 24 } else { 16 });
                        }
                        bonus += self.nations[w.side]
                            .program
                            .gathering_bonus(resource, self.map.herd(j));
                        (pos, &mut self.stock[j], resource, bonus)
                    }
                    Job::Farm(id) => {
                        let Some(b) = self.sites.iter_mut().find(|b| b.id == id) else {
                            continue;
                        };
                        if !b.operating() {
                            continue;
                        }
                        impaired = b.kind == 'F' && self.water.impaired();
                        let bonus = if self.nations[w.side].research.adopted(Finding::Irrigation) {
                            demonstration = true;
                            if self.nations[w.side].academy.installed(id) {
                                16
                            } else {
                                8
                            }
                        } else {
                            0
                        };
                        let mut bonus = bonus;
                        if let Some(r) = self.map.region(b.pos) {
                            match r.kind {
                                regions::Biome::Floodplain => {
                                    bonus = bonus.max(8);
                                    impaired |= self.time % 120 >= 100 && !demonstration;
                                }
                                regions::Biome::Tundra => impaired |= self.time % 120 >= 80,
                                _ => {}
                            }
                        }
                        (b.pos, &mut b.yield_left, Resource::Food, bonus)
                    }
                    _ => continue,
                };
                if *left == 0 || w.walk.pos.distance(pos) > 40. {
                    continue;
                }
                if self.map.ash(pos, self.time) {
                    continue;
                }
                w.progress += 1;
                if w.progress < 10 {
                    continue;
                }
                w.progress = 0;
                let mut capacity = self.nations[w.side].ledger.capacity(resource) + bonus;
                if resource == Resource::Food && matches!(w.job,Job::Gather(i) if !self.map.herd(i))
                {
                    capacity = capacity.saturating_add_signed(berries);
                }
                capacity = self.nations[w.side].trip_load(w.job, resource, capacity);
                let (dry, waste) = outlook::Outlook::exposure(event, w.side, resource);
                if hunt.exposed() {
                    w.hp = (w.hp - 1).max(1);
                    impaired = true;
                }
                impaired |= dry;
                let amount = (if impaired { capacity / 2 } else { capacity }).min(*left);
                *left = left.saturating_sub(amount + waste);
                if *left == 0 {
                    exhausted.push((w.job, pos, resource))
                }
                w.cargo = Some(Cargo {
                    demonstration,
                    empire_yield: self.rules.empire
                        && matches!(resource, Resource::Food | Resource::Timber),
                    amount,
                    resource,
                    depot: 0,
                    after: Some(pos),
                });
            }
            let depot = w.cargo.as_ref().unwrap().depot;
            if !w.walk.route.is_empty() && self.sites.iter().any(|b| b.id == depot && b.operating())
            {
                continue;
            }
            let side = self.workers[i].side;
            let obstacles = blocks[side].get_or_insert_with(|| self.paths(side));
            let w = &mut self.workers[i];
            w.deliver(
                &self.sites,
                obstacles,
                &mut self.nations[w.side],
                self.time,
                &self.map,
            );
        }
        if !exhausted.is_empty() {
            for &(job, pos, resource) in &exhausted {
                self.retask(job, pos, resource)
            }
            let before = self.sites.len();
            self.sites
                .retain(|b| !exhausted.iter().any(|(j, _, _)| *j == Job::Farm(b.id)));
            if self.sites.len() != before {
                self.sites_removed()
            }
        }
    }
}

pub(super) fn nearest_center(
    worker: &Worker,
    sites: &[Site],
    blocks: &Paths,
    map: &map::Battlefield,
    destination: Destination,
) -> Option<(u32, Walker)> {
    let depots = sites.iter().filter(|b| destination.accepts(b, worker.side));
    let mut best = None;
    // Compare actual routes to accessible entrances, including bridge detours.
    let mut shortest = f32::INFINITY;
    for b in depots {
        let (x, y) = if KEEPS.contains(&b.pos) {
            (78., 44.)
        } else {
            (38., 25.)
        };
        for (dx, dy) in [(x, 0.), (-x, 0.), (0., y), (0., -y)] {
            let end = Point(b.pos.0 + dx, b.pos.1 + dy);
            let mut trip = Walker::new(worker.walk.pos);
            if !map.land(end)
                || end.bank() != b.pos.bank()
                || trip.plan(end, None, blocks).is_none()
            {
                continue;
            }
            let mut from = trip.pos;
            let mut distance = 0.;
            for &p in &trip.route {
                distance += from.distance(p);
                from = p
            }
            if distance < shortest {
                shortest = distance;
                best = Some((b.id, trip));
            }
        }
    }
    best
}

fn load_resource<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Resource, D::Error> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Stored {
        Current(Resource),
        Legacy(bool),
    }
    Ok(match Stored::deserialize(d)? {
        Stored::Current(r) => r,
        Stored::Legacy(true) => Resource::Timber,
        Stored::Legacy(false) => Resource::Food,
    })
}
