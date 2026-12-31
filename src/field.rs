//! Shared movement orders and the classic Twin Fords bridge coordinates.
use super::map::FORDS;
use super::{
    Game,
    navigation::{Paths, blocks},
};
use crate::{combat, epochs, medicine, vehicles};
use std::collections::VecDeque;

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Point(pub f32, pub f32);

pub const KEEPS: [Point; 2] = FORDS.camps;
pub const RESOURCES: [Point; 4] = [
    Point(394., 204.),
    Point(411., 459.),
    Point(172., 202.),
    Point(501., 440.),
];
pub fn mirror(s: usize, p: Point) -> Point {
    if s == 0 {
        p
    } else {
        Point(2. * FORDS.center().0 - p.0, p.1)
    }
}

impl Point {
    pub fn distance(self, other: Self) -> f32 {
        (self.0 - other.0).hypot(self.1 - other.1)
    }
    pub(crate) fn bank(self) -> Option<usize> {
        if self.0 <= FORDS.banks[0] {
            Some(0)
        } else if self.0 >= FORDS.banks[1] {
            Some(1)
        } else {
            None
        }
    }
    pub(crate) fn deck(self) -> Option<usize> {
        if self.land() {
            return None;
        }
        Some(if self.1 == FORDS.decks[2][1].1 {
            2
        } else if self.1 == FORDS.decks[3][1].1 {
            3
        } else {
            usize::from(self.1 > FORDS.center().1)
        })
    }
    pub(crate) fn land(self) -> bool {
        self.bank().is_some()
    }
    pub fn pixel(self) -> [i32; 2] {
        [self.0.round() as i32, self.1.round() as i32]
    }
}

pub(super) fn bridge(lane: usize) -> [Point; 3] {
    FORDS.decks[lane]
}

#[derive(serde::Serialize, serde::Deserialize)]
pub struct Walker {
    #[serde(default)]
    pub order: u64,
    pub pos: Point,
    pub route: VecDeque<Point>,
}

impl Walker {
    pub fn new(pos: Point) -> Self {
        Self {
            pos,
            order: 0,
            route: VecDeque::new(),
        }
    }
    pub fn direct(&mut self, target: Point, preferred: Option<usize>) -> usize {
        let side = target.bank().expect("land destination");
        let length = |l| {
            let b = bridge(l);
            self.pos.distance(b[2 - 2 * side]) + target.distance(b[2 * side])
        };
        let lane = if let Some(lane) = self.pos.deck() {
            lane
        } else {
            preferred.unwrap_or_else(|| usize::from(length(1) < length(0)))
        };
        self.route.clear();
        if self.pos.bank() != Some(side) {
            let mut points = bridge(lane);
            if side == 0 {
                points.reverse()
            }
            // Mid-crossing orders must follow the remaining deck, even on retreat.
            for p in points {
                if self.pos.bank().is_some()
                    || (side == 1 && p.0 > self.pos.0)
                    || (side == 0 && p.0 < self.pos.0)
                {
                    self.route.push_back(p);
                }
            }
        }
        self.route.push_back(target);
        lane
    }
    pub fn advance(&mut self, mut speed: f32) {
        while let Some(&next) = self.route.front() {
            let d = self.pos.distance(next);
            if d > speed {
                self.pos.0 += (next.0 - self.pos.0) * speed / d;
                self.pos.1 += (next.1 - self.pos.1) * speed / d;
                break;
            }
            self.pos = next;
            self.route.pop_front();
            speed -= d;
        }
    }
}

#[derive(serde::Serialize, serde::Deserialize)]
pub struct Worker {
    #[serde(default)]
    pub engineer: bool,
    #[serde(default)]
    pub kit: bool,
    #[serde(default)]
    pub(super) profile: super::citizens::Profile,
    #[serde(default = "citizen_hp")]
    pub hp: i32,
    pub id: u32,
    pub side: usize,
    pub walk: Walker,
    pub job: Job,
    #[serde(default)]
    pub previous: Option<Job>,
    #[serde(default)]
    pub cargo: Option<super::Cargo>,
    #[serde(default)]
    pub progress: u8,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum Job {
    Idle,
    Gather(usize),
    Food,
    Wood,
    Build(u32),
    Farm(u32),
    Study(u32),
    Scholar(u32),
    Pathfinder(u32),
    Bridge,
    Shelter(u32),
}
pub fn citizen_hp() -> i32 {
    6
}
impl Worker {
    pub fn assign(
        &mut self,
        p: Point,
        job: Job,
        obstacles: &Paths,
        map: &super::map::Battlefield,
    ) -> bool {
        self.assign_site(p, job, obstacles, map, false)
    }

    pub(super) fn assign_site(
        &mut self,
        p: Point,
        job: Job,
        obstacles: &Paths,
        map: &super::map::Battlefield,
        wall: bool,
    ) -> bool {
        // A loaded worker must finish the delivery. Validate the next trip from
        // the depot entrance without overwriting the route or the earlier job.
        let mut onward = self
            .cargo
            .as_ref()
            .map(|_| Walker::new(self.walk.route.back().copied().unwrap_or(self.walk.pos)));
        let walker = onward.as_mut().unwrap_or(&mut self.walk);
        let mut targets = [
            (21., 25.),
            (-21., 25.),
            (21., -25.),
            (-21., -25.),
            (38., 0.),
            (-38., 0.),
        ];
        if matches!(job, Job::Build(_)) && KEEPS.contains(&p) {
            targets = [
                (78., 0.),
                (-78., 0.),
                (0., 44.),
                (0., -44.),
                (78., 0.),
                (-78., 0.),
            ];
        }
        // Work outside both adjoining footprints so the next drag can extend either axis.
        if wall {
            targets = [
                (38., 25.),
                (-38., 25.),
                (38., -25.),
                (-38., -25.),
                (42., 26.),
                (-42., -26.),
            ];
        }
        let attempts = if job == Job::Idle { 1 } else { targets.len() };
        // Opening Citizens spawn in equal blocks per faction. Use their
        // local slot and mirror the approach along with the starting map.
        let slot = (self.id as usize).saturating_sub(self.side * super::OPENING_CREW.len());
        // Later recruits do not have a mirrored counterpart. Keep their
        // existing approaches, including for specialist assignments.
        let (slot, facing) = if (1..=super::OPENING_CREW.len()).contains(&slot)
            && matches!(job, Job::Build(_) | Job::Gather(_) | Job::Farm(_))
        {
            (slot, map.facing(self.side))
        } else {
            (self.id as usize, 1.)
        };
        for i in 0..attempts {
            let (x, y) = targets[(i + slot) % targets.len()];
            let q = if job == Job::Idle {
                p
            } else {
                Point(p.0 + facing * x, p.1 + y)
            };
            if map.land(q) && q.bank() == p.bank() && walker.plan(q, None, obstacles).is_some() {
                if let Some(load) = &mut self.cargo {
                    load.after = Some(p);
                }
                self.progress = 0;
                self.switch_job(job);
                return true;
            }
        }
        false
    }
}
impl Game {
    #[cfg(test)]
    pub(super) fn obstacles(&self) -> Paths {
        self.paths(0)
    }
    pub(super) fn paths(&self, side: usize) -> Paths {
        let mut result = blocks(
            &self.map,
            &self
                .sites
                .iter()
                .filter(|b| {
                    !(self.map.river.is_some() && self.map.camps.contains(&b.pos))
                        && !(b.kind == '3' && b.side == side && b.ready())
                })
                .map(|b| b.pos)
                .collect::<Vec<_>>(),
        );
        result.span = self.open_span();
        result.north_closed = self.north_closed();
        result
    }
    fn clicked_deck(&self, p: Point) -> Option<usize> {
        self.map.river?.clicked(p, self.open_span())
    }
    pub(super) fn workers_to(&mut self, s: usize, ids: &[u32], p: Point) -> usize {
        self.worker_order(s, ids, p, true)
    }

    pub(super) fn worker_order(
        &mut self,
        s: usize,
        ids: &[u32],
        p: Point,
        interact: bool,
    ) -> usize {
        if self.result().is_some() {
            return 0;
        }
        if let Some(lane) = self.clicked_deck(p) {
            if lane == 0 && self.north_closed() {
                return 0;
            }
            let paths = self.paths(s);
            let mut moved = 0;
            for w in &mut self.workers {
                if w.side != s || !ids.contains(&w.id) {
                    continue;
                }
                let from = w
                    .walk
                    .pos
                    .bank()
                    .or_else(|| {
                        w.walk
                            .route
                            .back()
                            .and_then(|p| p.bank())
                            .map(|bank| 1 - bank)
                    })
                    .unwrap_or(s);
                let target = bridge(lane)[2 * (1 - from)];
                if w.cargo.is_some() {
                    if !w.assign(target, Job::Idle, &paths, &self.map) {
                        continue;
                    }
                } else {
                    if w.walk.plan(target, Some(lane), &paths).is_none() {
                        continue;
                    }
                    w.switch_job(Job::Idle);
                    w.progress = 0;
                }
                w.walk.order = self.orders.issue();
                moved += 1;
            }
            self.update_profiles();
            return moved;
        }
        if !self.map.land(p) {
            return 0;
        }
        let mut dest = (p, Job::Idle);
        let mut skilled = false;
        let mut wall = false;
        if interact {
            for (i, &left) in self.stock.iter().enumerate() {
                let q = self.map.deposits[i];
                if left > 0
                    && q.distance(p) < 39.
                    && self.map.deposit_visible(i, self.nations[s].surveyed)
                {
                    dest = (q, Job::Gather(i))
                }
            }
            if let Some(b) = self
                .sites
                .iter()
                .filter(|b| b.side == s && b.pos.distance(p) < 40.)
                .min_by(|a, b| a.pos.distance(p).total_cmp(&b.pos.distance(p)))
            {
                if b.needs_work(self) {
                    skilled = b.skilled_work();
                    wall = "23t".contains(b.kind);
                    dest = (b.pos, Job::Build(b.id));
                } else if b.field() {
                    dest = (b.pos, Job::Farm(b.id));
                } else {
                    return 0;
                }
            }
        }
        let obstacles = self.paths(s);
        let crossing = self.cave_open(s);
        let count = self
            .workers
            .iter_mut()
            .filter(|w| w.side == s && ids.contains(&w.id) && (!skilled || w.engineer))
            .map(|w| {
                if crossing
                    && w.cargo.is_none()
                    && let Some(exit) = self.map.passage(w.walk.pos, p)
                {
                    if obstacles.iter().any(|b| b.contains(exit)) {
                        return 0;
                    }
                    w.stop_job();
                    w.walk = Walker::new(exit);
                    w.walk.order = self.orders.issue();
                    return 1;
                }
                let ok = w.assign_site(dest.0, dest.1, &obstacles, &self.map, wall);
                if ok {
                    w.walk.order = self.orders.issue();
                }
                usize::from(ok)
            })
            .sum();
        self.update_profiles();
        count
    }
    pub fn issue(&mut self, ids: &[u32], p: Point) -> usize {
        self.field_order(ids, p, true)
    }

    // Blind movement must not turn a click into a gathering or siege order.
    pub(super) fn field_order(&mut self, ids: &[u32], p: Point, interact: bool) -> usize {
        let mut count = self.worker_order(0, ids, p, interact);
        let troops: Vec<_> = ids
            .iter()
            .copied()
            .filter(|id| self.units.iter().any(|u| u.side == 0 && u.id == *id))
            .collect();
        let ids = &troops;
        if ids.is_empty() {
            return count;
        }
        let building = self
            .sites
            .iter()
            .filter(|b| {
                interact && super::hostile(&self.truces, 0, b.side) && b.pos.distance(p) < 38.
            })
            .min_by(|a, b| a.pos.distance(p).total_cmp(&b.pos.distance(p)))
            .map(|b| b.pos);
        let p = building.unwrap_or(p);
        let camp = self.map.river.and_then(|_| self.map.camps.get(1).copied());
        let attack = interact
            && (building.is_some()
                || camp.is_some_and(|c| {
                    p.distance(c) < 92.
                        || ((p.0 - c.0).abs() < 88. && (-160.0..60.).contains(&(p.1 - c.1)))
                }));
        let width = (ids.len() as f32).sqrt().ceil() as usize;

        let height = ids.len().div_ceil(width);
        let slot = |x: i32, y: i32| {
            Point(
                p.0 + (x as f32 - (width - 1) as f32 / 2.) * 44.,
                p.1 + (y as f32 - (height - 1) as f32 / 2.) * 32.,
            )
        };
        // Share one outward search so displaced ranks never reuse another slot.
        let mut spare = (1..=width as i32).flat_map(|r| {
            let right = width as i32 - 1 + r;
            let bottom = height as i32 - 1 + r;
            (-r..=right)
                .flat_map(move |x| [slot(x, -r), slot(x, bottom)])
                .chain((1 - r..bottom).flat_map(move |y| [slot(-r, y), slot(right, y)]))
        });
        for (i, &id) in ids.iter().enumerate() {
            if ids.len() > 1
                && !attack
                && self.map.land(p)
                && !self.map.regions.iter().take(2).any(|r| {
                    r.kind == super::regions::Biome::Cave
                        && p.distance(r.pos) <= super::regions::MOUTH_RADIUS
                })
            {
                let q = slot((i % width) as i32, (i / width) as i32);
                let valid =
                    |q: Point| q.bank() == p.bank() && camp.is_none_or(|c| q.distance(c) >= 92.);
                if (valid(q) && self.direct_order(id, q, interact))
                    || (self
                        .units
                        .iter()
                        .any(|u| u.id == id && !vehicles::vehicle(u.kind))
                        && self.drilling(id).is_none()
                        && spare.any(|s| {
                            valid(s) && self.map.land(s) && self.direct_order(id, s, false)
                        }))
                {
                    count += 1;
                    continue;
                }
            }
            // Fall back to the shared point only when the formation slot failed.
            let target = if attack {
                building.or(camp).unwrap_or(p)
            } else {
                p
            };
            count += usize::from(self.direct_order(id, target, interact));
        }
        count
    }

    pub(crate) fn reroute(&mut self) {
        let paths: Vec<_> = (0..self.nations.len()).map(|s| self.paths(s)).collect();
        for site in &mut self.sites {
            if !"[]".contains(site.kind)
                && let Some(p) = site.works.rally
                && paths[site.side].iter().any(|b| b.contains(p))
            {
                site.works.rally = None;
            }
        }
        self.replan_routes(&paths, |_| true);
    }

    pub(super) fn divert_north_approaches(&mut self) {
        let paths: Vec<_> = (0..self.nations.len()).map(|s| self.paths(s)).collect();
        let midpoint = bridge(0)[1];
        self.replan_routes(&paths, |walk| {
            walk.pos.land() && walk.route.contains(&midpoint)
        });
    }

    fn replan_routes(&mut self, paths: &[Paths], affected: impl Fn(&Walker) -> bool) {
        for unit in &mut self.units {
            if !vehicles::vehicle(unit.kind)
                && let Some(&target) = unit.walk.route.back()
                && affected(&unit.walk)
            {
                let chosen = unit
                    .walk
                    .route
                    .iter()
                    .find_map(|p| p.deck())
                    .filter(|&lane| lane < 2 || paths[unit.side].span == Some(lane));
                if let Some(lane) =
                    unit.walk
                        .plan(target, chosen, &paths[unit.side])
                        .or_else(|| {
                            chosen?;
                            unit.walk.plan(target, None, &paths[unit.side])
                        })
                {
                    unit.lane = lane
                } else {
                    unit.walk.route.clear()
                }
            }
        }
        for worker in &mut self.workers {
            if let Some(&target) = worker.walk.route.back()
                && affected(&worker.walk)
                && worker
                    .walk
                    .plan(target, None, &paths[worker.side])
                    .is_none()
            {
                worker.walk.route.clear();
                if worker.cargo.is_none() || matches!(worker.job, Job::Shelter(_)) {
                    worker.job = Job::Idle;
                }
            }
        }
    }

    pub fn direct(&mut self, id: u32, p: Point) -> bool {
        self.direct_order(id, p, true)
    }
    fn direct_order(&mut self, id: u32, p: Point, interact: bool) -> bool {
        if self.drilling(id).is_some() {
            return false;
        }
        if self.result().is_some() {
            return false;
        }
        let obstacles = self.paths(0);
        if let Some(index) = self
            .units
            .iter()
            .position(|u| u.id == id && u.side == 0 && vehicles::vehicle(u.kind))
        {
            let u = &self.units[index];
            let intercept = interact
                && vehicles::ship(u.kind)
                && vehicles::can_hit(u.kind, 'n')
                && !epochs::siege(u.kind)
                && (self.units.iter().any(|v| {
                    super::hostile(&self.truces, 0, v.side)
                        && !vehicles::vehicle(v.kind)
                        && v.walk.pos.pixel() == p.pixel()
                }) || self.workers.iter().any(|w| {
                    super::hostile(&self.truces, 0, w.side)
                        && !w.sheltered()
                        && w.walk.pos.pixel() == p.pixel()
                }));
            let u = &mut self.units[index];
            if u.kind == medicine::FLIGHT && !medicine::landing(&self.map, &obstacles, p) {
                return false;
            }
            let coastal_target = interact
                && vehicles::ship(u.kind)
                && self
                    .sites
                    .iter()
                    .any(|b| b.pos == p && super::hostile(&self.truces, 0, b.side));
            let destination = if intercept || coastal_target && combat::reach(u.kind) > 0. {
                self.map.firing_position(u, p)
            } else if coastal_target {
                self.map.destination(u.kind, p)
            } else {
                Some(p)
            };
            let Some(route) = destination.and_then(|q| self.map.course(u.kind, u.walk.pos, q))
            else {
                return false;
            };
            u.walk.route = route;
            u.flight_order();
            u.walk.order = self.orders.issue();
            u.service.orders = Default::default();
            return true;
        }
        let deck = self.clicked_deck(p);
        if deck == Some(0) && obstacles.north_closed {
            return false;
        }
        if !self.map.land(p) && (self.size != 0 || deck.is_none()) {
            return false;
        }
        let crossing = self.cave_open(0);
        let Some(unit) = self.units.iter_mut().find(|u| u.id == id && u.side == 0) else {
            return false;
        };
        if crossing && let Some(exit) = self.map.passage(unit.walk.pos, p) {
            if obstacles.iter().any(|b| b.contains(exit)) {
                return false;
            }
            unit.walk = Walker::new(exit);
            unit.walk.order = self.orders.issue();
            unit.service.orders = Default::default();
            return true;
        }
        let siege = interact
            && self.map.river.is_some()
            && self.map.camps.len() > 1
            && p.distance(KEEPS[1]) < 92.;
        let target = if let Some(lane) = deck {
            // Clicking a bridge sends the squad to the opposite bridgehead.
            let destination = match unit.walk.pos.bank() {
                Some(side) => 1 - side,
                None if unit.walk.pos.deck() == Some(lane) => {
                    unit.walk.route.back().and_then(|p| p.bank()).unwrap_or(1)
                }
                None => return false,
            };
            bridge(lane)[destination * 2]
        } else if interact
            && self
                .sites
                .iter()
                .any(|b| super::hostile(&self.truces, 0, b.side) && b.pos == p && p != KEEPS[1])
        {
            let mut edges = [(-39., 0.), (0., 26.), (0., -26.), (39., 0.)];
            if crate::epochs::siege(unit.kind) {
                edges.sort_by_key(|&(dx, dy)| {
                    unit.walk.pos.distance(Point(p.0 + dx, p.1 + dy)) as u32
                });
            }
            for (dx, dy) in edges {
                let dest = Point(p.0 + dx, p.1 + dy);
                if self.map.land(dest)
                    && let Some(lane) = unit.walk.plan(dest, None, &obstacles)
                {
                    unit.service.orders = Default::default();
                    unit.walk.order = self.orders.issue();
                    unit.lane = lane;
                    return true;
                }
            }
            return false;
        } else if siege {
            if crate::epochs::fighter(unit.kind) {
                KEEPS[1]
            } else {
                Point(KEEPS[1].0 - 85., KEEPS[1].1)
            }
        } else {
            p
        };
        let Some(lane) = unit.walk.plan(target, deck, &obstacles) else {
            return false;
        };
        // A ground click replaces the waypoint queue with one destination.
        // Explicit attacks on structures retain their stop-in-range behavior.
        unit.service.orders = super::tactics::Orders {
            mode: (!siege).then_some('q'),
            ..Default::default()
        };
        unit.walk.order = self.orders.issue();
        unit.lane = lane;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn return_from_bridge_stays_on_deck() {
        let mut w = Walker::new(KEEPS[0]);
        w.direct(KEEPS[1], Some(0));
        w.advance(600.);
        assert_eq!(w.pos.bank(), None);
        w.direct(KEEPS[0], None);
        assert_eq!(w.route.front(), Some(&Point(720., 80.)));
        w.advance(1000.);
        assert_eq!(w.pos, KEEPS[0]);
    }

    #[test]
    fn blind_movement_does_not_assign_hidden_resources() {
        let mut g = Game::new(1);
        let p = g.map.deposits[0];
        assert_eq!(g.field_order(&[1], p, false), 1);
        assert!(matches!(g.workers[0].job, Job::Idle));
        assert_eq!(g.issue(&[1], p), 1);
        assert!(matches!(g.workers[0].job, Job::Gather(0)));
    }
}
