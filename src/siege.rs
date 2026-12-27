//! One land wave shares the same objective and reports. Routes remain ordinary
//! orders, so a checkpoint midway through a flank needs no additional state.
use super::*;

pub(super) struct Assault {
    target: Point,
    battery: Option<Point>,
    escort: Option<u32>,
    detour: bool,
    approach: Option<Point>,
}

impl Game {
    fn available_for_wave(&self, side: usize, u: &Squad) -> bool {
        u.side == side
            && u.walk.route.is_empty()
            && u.service.orders.mode.is_none()
            && self.drilling(u.id).is_none()
    }

    pub(super) fn long_campaign(&self, side: usize, target: Point) -> bool {
        self.size >= 2
            && self.time >= 300
            && self.nations[side].age >= 2
            && target.distance(self.map.camps[side]) >= 1500.
            && self.known_settlement(side, target)
    }

    // Refill the screen from nearby idle reinforcements. Orders survive a save
    // and release automatically on loss of the engine.
    pub(super) fn escort_column(&mut self, side: usize, launching: bool) -> Vec<u32> {
        let mut waiting = Vec::new();
        let engines: Vec<_> = self
            .units
            .iter()
            .filter(|u| {
                u.side == side
                    && epochs::siege(u.kind)
                    && !vehicles::vehicle(u.kind)
                    && (launching || !u.walk.route.is_empty())
                    && self.drilling(u.id).is_none()
                    && u.service.orders.mode.is_none()
            })
            .map(|u| (u.id, u.walk.pos, self.relief_target(u)))
            .collect();
        for (leader, pos, relief) in engines {
            let at_post = self.near_forward_post(side, pos);
            // Between launches, keep distant reserves at their posts.
            let radius = if launching || at_post { 550. } else { 210. };
            let mut recruited = false;
            for ranged in [false, true] {
                let in_role = |u: &Squad| (combat::reach(u.kind) >= 100.) == ranged;
                let current = self.units.iter().position(|u| {
                    u.side == side && u.service.orders.follow == Some(leader) && in_role(u)
                });
                let nearby = current.filter(|&i| self.units[i].walk.pos.distance(pos) <= 210.);
                if nearby.is_some_and(|i| ranged || self.units[i].kind == 'S') {
                    continue;
                }
                let candidate = self
                    .units
                    .iter()
                    .enumerate()
                    .filter(|(_, u)| {
                        let distance = u.walk.pos.distance(pos);
                        let passing = !recruited
                            && distance <= 210.
                            && relief
                                .zip(u.walk.route.back())
                                .is_some_and(|(a, b)| a.distance(*b) <= 80.);
                        u.side == side
                            && distance <= radius
                            && (current.is_none() || distance <= 210.)
                            && (nearby.is_none() || u.kind == 'S')
                            && (u.walk.route.is_empty() || passing)
                            && u.service.orders.mode.is_none()
                            && epochs::fighter(u.kind)
                            && !vehicles::vehicle(u.kind)
                            && !epochs::siege(u.kind)
                            && in_role(u)
                            && self.drilling(u.id).is_none()
                    })
                    .min_by_key(|(_, u)| (u.kind != 'S', u.walk.pos.distance(pos) as u32, u.id));
                if let Some((index, _)) = candidate {
                    if let Some(i) = current {
                        self.units[i].service.orders = Default::default();
                        self.units[i].walk.route.clear();
                    }
                    recruited = true;
                    let guard = &mut self.units[index];
                    guard.walk.route.clear();
                    guard.service.orders = tactics::Orders {
                        mode: Some('e'),
                        follow: Some(leader),
                        ..Default::default()
                    };
                    guard.walk.order = self.orders.issue();
                }
            }
            // Only interrupt the march for a fresh relief party. An unreachable
            // guard must not keep a column waiting permanently.
            if recruited
                && !self.release_wave(side)
                && (at_post || pos.distance(self.map.camps[side]) <= campaign::HOME)
                && !self.units.iter().any(|u| {
                    u.service.orders.follow == Some(leader)
                        && u.walk.pos.distance(pos) <= bronze::COVER_RADIUS
                })
            {
                waiting.push(leader);
            }
        }
        waiting
    }

    // Only divert a marching soldier for a damaged, unescorted engine.
    // Compare route ends so that different corners of a capital still match.
    fn relief_target(&self, engine: &Squad) -> Option<Point> {
        let target = *engine.walk.route.back()?;
        (engine.hp < engine.max_hp
            && engine.walk.pos.distance(self.map.camps[engine.side]) >= 2000.
            && !self.units.iter().any(|u| {
                u.service.orders.follow == Some(engine.id)
                    && u.walk.pos.distance(engine.walk.pos) <= 210.
            }))
        .then_some(target)
    }

    fn release_wave(&self, side: usize) -> bool {
        self.time.is_multiple_of(4 * self.rival(side).wave_period())
    }

    fn column_ready(&self, side: usize) -> bool {
        if self.release_wave(side) {
            return true;
        }

        for leader in self.units.iter().filter(|u| {
            self.available_for_wave(side, u)
                && epochs::fighter(u.kind)
                && !vehicles::vehicle(u.kind)
        }) {
            if !epochs::siege(leader.kind) {
                // Scattered reserves cannot screen each other on a long march.
                if self
                    .units
                    .iter()
                    .filter(|u| {
                        self.available_for_wave(side, u)
                            && epochs::fighter(u.kind)
                            && !vehicles::vehicle(u.kind)
                            && !epochs::siege(u.kind)
                            && u.walk.pos.distance(leader.walk.pos) <= 550.
                    })
                    .take(4)
                    .count()
                    == 4
                {
                    return true;
                }
            } else if self.units.iter().any(|u| {
                u.side == side
                    && epochs::fighter(u.kind)
                    && !epochs::siege(u.kind)
                    && !vehicles::vehicle(u.kind)
                    && u.walk.pos.distance(leader.walk.pos) <= 550.
                    && (u.service.orders.follow == Some(leader.id)
                        || self.available_for_wave(side, u))
            }) {
                return true;
            }
        }
        false
    }

    pub(super) fn assault_ready(&self, side: usize) -> bool {
        // Pre-Bronze troops lack siege engines. Muster a larger party and
        // allow three assembly cycles before sending an undersized wave.
        let fallback = (2 * self.rival(side).wave_period()).max(16);
        let (minimum, interval) = if self.nations[side].age < 2 {
            (4, 3 * fallback)
        } else {
            (3, fallback)
        };
        self.time.is_multiple_of(interval)
            || self
                .units
                .iter()
                .filter(|u| {
                    epochs::fighter(u.kind)
                        && !vehicles::vehicle(u.kind)
                        && self.available_for_wave(side, u)
                })
                .take(minimum)
                .count()
                == minimum
    }

    // Keep a local reserve while the next generation of equipment is funded.
    // Leave marching units, siege crews and escorts on their existing orders.
    pub(super) fn home_reserve(&self, side: usize, saving: bool, wave: &Assault) -> Vec<u32> {
        let n = &self.nations[side];
        let elapsed = self.epoch_elapsed(side);
        let growing_empire = self.rules.empire && n.age < self.rules.ceiling();
        let modernizing =
            (10..13).contains(&n.age) && (saving || n.advancement > 0 || elapsed < 120);
        if !growing_empire && !modernizing {
            return Vec::new();
        }
        let mut candidates: Vec<_> = self
            .units
            .iter()
            .filter(|u| {
                self.available_for_wave(side, u)
                    && epochs::fighter(u.kind)
                    && !epochs::siege(u.kind)
                    && !vehicles::vehicle(u.kind)
                    && wave.escort != Some(u.id)
                    && u.walk.pos.distance(self.map.camps[side]) <= campaign::HOME
            })
            .map(|u| (std::cmp::Reverse(combat::attack(u.kind)), u.id))
            .collect();
        candidates.sort_unstable();
        candidates.into_iter().take(3).map(|(_, id)| id).collect()
    }

    // Split only spare mobile troops, after escorts have their assignments.
    pub(super) fn diversion(
        &self,
        side: usize,
        town: Point,
        reserve: &[u32],
        sight: Option<&scouting::Sight>,
    ) -> Option<(Vec<u32>, Point)> {
        if self.nations[side].age < 2 || self.regrouping(side) || self.release_wave(side) {
            return None;
        }
        let mut riders = Vec::new();
        let mut ready = 0usize;
        for u in &self.units {
            if !self.available_for_wave(side, u)
                || reserve.contains(&u.id)
                || vehicles::vehicle(u.kind)
                || !epochs::fighter(u.kind)
                || epochs::siege(u.kind)
            {
                continue;
            }
            ready += 1;
            if u.hp * 2 > u.max_hp && campaign::mobile_raider(u.kind) {
                riders.push(u);
            }
        }
        if ready < 5 || riders.is_empty() {
            return None;
        }
        let supply = self.exposed_supply(side, town, sight)?;
        riders.sort_by_key(|u| (u.walk.pos.distance(supply) as u32, u.id));
        Some((
            riders
                .into_iter()
                .take((ready - 4).min(2))
                .map(|u| u.id)
                .collect(),
            supply,
        ))
    }

    pub(super) fn assault(&self, side: usize, target: Point) -> Option<Assault> {
        if self.regrouping(side) {
            return None;
        }
        let battery = self.battery_near(side, target);
        let expedition = self.long_campaign(side, target);
        if expedition && !self.column_ready(side) {
            return None;
        }
        if !expedition && battery.is_some() && !self.assault_ready(side) {
            return None;
        }
        let escort = battery.and_then(|p| {
            if !self
                .units
                .iter()
                .any(|u| self.available_for_wave(side, u) && epochs::siege(u.kind))
            {
                return None;
            }
            self.units
                .iter()
                .filter(|u| self.available_for_wave(side, u) && matches!(u.kind, 'S' | 'n' | 'À'))
                .min_by_key(|u| (u.kind != 'S', u.walk.pos.distance(p) as u32, u.id))
                .map(|u| u.id)
        });
        // Motor-era Empire armies keep reinforcing the same flank between
        // setbacks. Switching back to the center splits a slow siege column.
        // Opposing armies use their own right, so they approach on different lanes.
        let approach = if expedition
            && self.time >= 900
            && (self.time >= 2400
                || self.recent_setback(side)
                || self.rules.empire && self.nations[side].age >= 10)
        {
            let a = self.map.camps[side];
            let length = a.distance(target);
            // Late Empire columns turn toward the capital farther down the flank.
            // Narrow the widest offset to stay within the detour budget.
            let deep = self.rules.empire && self.time >= 3600;
            let (spread, cap) = match self.time {
                0..2400 => (0.14, 850.),
                2400..4800 => (0.28, 1650.),
                _ if deep => (0.32, 2200.),
                _ => (0.36, 2200.),
            };
            let offset = (length * spread).min(cap) / length;
            let turn = if deep {
                Point(a.0 + (target.0 - a.0) * 0.72, a.1 + (target.1 - a.1) * 0.72)
            } else {
                Point((a.0 + target.0) * 0.5, (a.1 + target.1) * 0.5)
            };
            [offset, -offset, offset * 0.5, -offset * 0.5]
                .into_iter()
                .map(|k| Point(turn.0 - (target.1 - a.1) * k, turn.1 + (target.0 - a.0) * k))
                .find(|&p| self.map.land(p))
        } else {
            None
        };
        Some(Assault {
            approach,
            target,
            battery,
            escort,
            detour: self.recent_setback(side),
        })
    }
}

impl Assault {
    pub(super) fn route(
        &self,
        u: &mut Squad,
        map: &map::Battlefield,
        paths: &navigation::Paths,
    ) -> Option<usize> {
        let mut target = self.target;
        if let Some(gun) = self.battery {
            if epochs::siege(u.kind) || self.escort == Some(u.id) {
                target = gun;
            } else if gun != target
                && self.approach.is_none()
                && (u.kind == 'L' || self.detour || self.escort.is_none())
                && let Some(lane) = flank(&mut u.walk, target, gun, map, paths)
            {
                return Some(lane);
            }
        }
        if map.river.is_some() && KEEPS.contains(&target) {
            return u
                .walk
                .plan(target, paths.span.is_none().then_some(u.lane), paths);
        }
        let Point(x, y) = target;
        let mut edges = [
            Point(x - 38., y),
            Point(x + 38., y),
            Point(x, y - 26.),
            Point(x, y + 26.),
        ];
        edges.sort_by(|a, b| a.distance(u.walk.pos).total_cmp(&b.distance(u.walk.pos)));
        if let Some(via) = self.approach
            && u.walk.pos.distance(target) > via.distance(target) + 300.
            && via.distance(target) + u.walk.pos.distance(via) < 1.3 * u.walk.pos.distance(target)
        {
            let mut first = Walker::new(u.walk.pos);
            let mut last = Walker::new(via);
            if let Some(lane) = first.plan(via, None, paths)
                && edges
                    .iter()
                    .copied()
                    .any(|p| map.land(p) && p.land() && last.plan(p, None, paths).is_some())
            {
                first.route.append(&mut last.route);
                u.walk.route = first.route;
                return Some(lane);
            }
        }
        edges
            .into_iter()
            .filter(|p| map.land(*p) && p.land())
            .find_map(|p| u.walk.plan(p, None, paths))
    }
}

pub(super) fn flank(
    walk: &mut Walker,
    target: Point,
    gun: Point,
    map: &map::Battlefield,
    paths: &navigation::Paths,
) -> Option<usize> {
    // Approach along the less exposed side of town. Try the other side if blocked.
    let away = if gun.1 <= target.1 { 1. } else { -1. };
    for sign in [away, -away] {
        let via = Point(target.0, target.1 + sign * 210.);
        let end = Point(target.0, target.1 + sign * 42.);
        if !map.land(via) || !map.land(end) || !via.land() || via.distance(gun) < 180. {
            continue;
        }
        let mut approach = Walker::new(walk.pos);
        let mut finish = Walker::new(via);
        if let Some(lane) = approach.plan(via, None, paths)
            && finish.plan(end, None, paths).is_some()
        {
            approach.route.append(&mut finish.route);
            walk.route = approach.route;
            return Some(lane);
        }
    }
    None
}

impl Game {
    pub(super) fn near_forward_post(&self, side: usize, pos: Point) -> bool {
        self.sites.iter().any(|b| {
            b.side == side
                && matches!(b.kind, 'v' | 'b')
                && b.operating()
                && b.pos.distance(self.map.camps[side]) > 400.
                && pos.distance(b.pos) <= 240.
        })
    }
}
