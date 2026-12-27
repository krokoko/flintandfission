//! Persistent orders belong to the soldier, independent of the current selection.
use super::*;

pub(super) const GUARD_RADIUS: f32 = combat::ALERT_RADIUS;
pub(super) fn can_guard(kind: char) -> bool {
    epochs::fighter(kind) && !epochs::siege(kind) && !vehicles::vehicle(kind)
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Orders {
    pub mode: Option<char>,
    pub follow: Option<u32>,
    pub next: Vec<Point>,
    pub patrol: Option<Point>,
    pub waits: u8,
    pub rejoin: bool,
}
#[derive(Serialize, Deserialize)]
pub(super) struct Deed {
    pub at: u32,
    pub pos: Point,
    pub rescued: bool,
    pub ally: u32,
}

impl Orders {
    pub fn valid(&self, g: &Game) -> bool {
        self.mode.is_none_or(|k| "hfterqag".contains(k))
            && (self.next.is_empty() || self.mode == Some('q'))
            && (!self.rejoin || matches!(self.mode, Some('t' | 'f')))
            && self.waits <= 12
            && self.next.len() <= 16
            && self.next.iter().all(|p| g.map.land(*p))
            && self.patrol.is_none_or(|p| g.map.land(p))
            && self.follow.is_some() == matches!(self.mode, Some('e' | 'a'))
            && self.patrol.is_some() == matches!(self.mode, Some('t' | 'g'))
    }
    pub fn withdrawing(&self) -> bool {
        self.mode == Some('r')
    }
}
impl Squad {
    pub(super) fn commend(&mut self, at: u32, ally: u32, rescued: bool) {
        let log = &mut self.service.deeds;
        if log.len() >= 8 {
            log.remove(0);
        }
        log.push(Deed {
            at,
            pos: self.walk.pos,
            rescued,
            ally,
        });
    }
    pub(super) fn resume_orders(&mut self, paths: &navigation::Paths, map: &map::Battlefield) {
        if !self.walk.route.is_empty() || self.service.orders.mode == Some('g') {
            return;
        }
        let o = &mut self.service.orders;
        if !o.next.is_empty() {
            let dest = o.next.remove(0);
            if let Some(lane) = self.walk.plan(dest, None, paths) {
                self.lane = lane
            }
        } else if let Some(dest) = o.patrol {
            let start = self.walk.pos;
            if map.land(start)
                && let Some(lane) = self.walk.plan(dest, None, paths)
            {
                self.lane = lane;
                o.patrol = Some(start);
            } else {
                *o = Orders::default();
            }
        } else if matches!(o.mode, Some('q' | 'r' | 'f')) {
            *o = Orders::default();
        }
    }
}
impl Game {
    fn leader(&self, id: u32, side: usize) -> Option<Point> {
        self.units
            .iter()
            .find(|u| u.id == id && u.side == side)
            .map(|u| u.walk.pos)
            .or_else(|| {
                self.workers
                    .iter()
                    .find(|w| w.id == id && w.side == side && !w.sheltered())
                    .map(|w| w.walk.pos)
            })
    }
    pub fn maneuver(&mut self, ids: &[u32], mode: char, p: Point, target: u32) -> usize {
        if self.result().is_some() || !"hfterqag".contains(mode) {
            return 0;
        }
        if mode == 'a' {
            return self.focus_attack(ids, target);
        }
        let paths = self.paths(0);
        let leader = self.leader(target, 0);
        let mut count = 0;
        for &id in ids {
            if self.drilling(id).is_some() {
                continue;
            }
            let Some(u) = self.units.iter_mut().find(|u| u.id == id && u.side == 0) else {
                continue;
            };
            if mode == 'g' && !can_guard(u.kind) {
                continue;
            }
            if u.kind == medicine::FLIGHT && mode != 'h' {
                continue;
            }
            if vehicles::vehicle(u.kind) {
                match mode {
                    'h' => u.walk.route.clear(),
                    'f' => {
                        let Some(r) = self.map.course(u.kind, u.walk.pos, p) else {
                            continue;
                        };
                        u.walk.route = r
                    }
                    _ => continue,
                }
                u.flight_order();
                u.service.orders = Orders {
                    mode: Some(mode),
                    ..Default::default()
                };
                u.walk.order = self.orders.issue();
                count += 1;
                continue;
            }
            let mut o = Orders {
                mode: Some(mode),
                ..Default::default()
            };
            match mode {
                'h' => u.walk.route.clear(),
                'e' => {
                    if id == target || leader.is_none() {
                        continue;
                    }
                    o.follow = Some(target);
                    u.walk.route.clear();
                }
                'q' if !u.walk.route.is_empty() => {
                    let old = &mut u.service.orders;
                    if old.next.len() >= 16 || !self.map.land(p) {
                        continue;
                    }
                    let start = old.next.last().or(u.walk.route.back()).unwrap();
                    if Walker::new(*start).plan(p, None, &paths).is_none() {
                        continue;
                    }
                    o.next = std::mem::take(&mut old.next);
                    o.next.push(p);
                }
                _ => {
                    let dest = if mode == 'r' {
                        let home = self.map.camps[0];
                        Point(home.0 + 100., home.1)
                    } else {
                        p
                    };
                    if !self.map.land(dest) {
                        continue;
                    }
                    if mode == 'g' {
                        o.patrol = Some(dest);
                    }
                    if mode == 't' {
                        if !self.map.land(u.walk.pos) || u.walk.pos.distance(dest) < 10. {
                            continue;
                        }
                        o.patrol = Some(u.walk.pos);
                    }
                    let Some(lane) = u.walk.plan(dest, None, &paths) else {
                        continue;
                    };
                    u.lane = lane;
                }
            }
            u.service.orders = o;
            u.walk.order = self.orders.issue();
            count += 1;
        }
        count
    }

    // Face visible missile threats even when the crew stops to fire.
    // Otherwise lead on the current segment without cutting corners.
    fn screen_position(
        &self,
        guard: &Squad,
        leader: u32,
        grid: &combat::Targets,
        paths: &navigation::Paths,
    ) -> Option<Point> {
        if guard.kind != 'S' {
            return None;
        }
        let crew = self
            .units
            .iter()
            .find(|u| u.id == leader && u.side == guard.side && epochs::siege(u.kind))?;
        let a = crew.walk.pos;
        let threat = grid.incoming(crew);
        let b = threat.or_else(|| crew.walk.route.front().copied())?;
        let length = a.distance(b);
        if length < 12. || a.deck().is_some() {
            return None;
        }
        let k = if threat.is_some() {
            (18. / length).min(0.5)
        } else {
            (46. / length).min(1.)
        };
        let p = Point(a.0 + (b.0 - a.0) * k, a.1 + (b.1 - a.1) * k);
        (self.map.land(p) && p.land() && !paths.iter().any(|block| block.contains(p))).then_some(p)
    }
    pub(super) fn refresh_escorts(&mut self, paths: &[navigation::Paths], grid: &combat::Targets) {
        for i in 0..self.units.len() {
            let u = &self.units[i];
            if u.service.orders.mode != Some('e') {
                continue;
            }
            let Some(id) = u.service.orders.follow else {
                continue;
            };
            if self.drilling(u.id).is_some() {
                continue;
            }
            let screen = self.screen_position(u, id, grid, &paths[u.side]);
            let leader = screen.or_else(|| self.leader(id, u.side));
            let u = &mut self.units[i];
            let Some(dest) = leader else {
                u.service.orders = Orders::default();
                u.walk.route.clear();
                continue;
            };
            let (stop, update) = if screen.is_some() {
                (6., 10.)
            } else {
                (38., 24.)
            };
            if u.walk.pos.distance(dest) <= stop && u.walk.pos.land() {
                u.walk.route.clear();
            } else if self.map.land(dest)
                && u.walk
                    .route
                    .back()
                    .is_none_or(|p| p.distance(dest) > update)
                && let Some(lane) = u.walk.plan(dest, None, &paths[u.side])
            {
                u.lane = lane;
            }
        }
    }
}

impl Game {
    pub(super) fn infirmaries(&mut self) {
        self.ward_visits.clear();
        let wards: Vec<_> = self
            .sites
            .iter()
            .filter(|b| b.kind == 'I' && b.operating())
            .map(|b| (b, b.treatment(&self.nations[b.side])))
            .collect();
        if wards.is_empty() {
            return;
        }
        let mut care = |side: usize, pos: Point, hp: &mut i32, max: i32| {
            if *hp >= max {
                *hp = max;
                return;
            }
            // Equal wards use the lower site ID, independent of render order.
            if let Some((ward, (gain, _))) = wards
                .iter()
                .filter(|(b, (_, radius))| b.side == side && b.pos.distance(pos) <= *radius)
                .max_by_key(|(b, (gain, _))| (*gain, std::cmp::Reverse(b.id)))
            {
                *hp = (*hp + gain).min(max);
                *self.ward_visits.entry(ward.id).or_default() += 1;
            }
        };
        for u in &mut self.units {
            care(u.side, u.walk.pos, &mut u.hp, u.max_hp);
        }
        for w in &mut self.workers {
            care(w.side, w.walk.pos, &mut w.hp, citizen_hp());
        }
    }

    pub(super) fn tend_wounded(&mut self, hits: &std::collections::BTreeMap<u32, i32>) {
        if !self.time.is_multiple_of(2) {
            return;
        }
        for i in 0..self.units.len() {
            let medic = &self.units[i];
            if medic.kind != 'M' || medic.service.orders.withdrawing() {
                continue;
            }
            let Some(j) = self
                .units
                .iter()
                .enumerate()
                .filter(|(_, u)| {
                    u.side == medic.side
                        && u.id != medic.id
                        && u.hp < u.max_hp
                        && u.walk.pos.distance(medic.walk.pos) <= combat::reach('M')
                })
                .min_by_key(|(_, u)| (u.hp - hits.get(&u.id).copied().unwrap_or(0), u.id))
                .map(|(j, _)| j)
            else {
                continue;
            };
            let amount = if self.nations[medic.side].program.level('!') > 1 {
                5
            } else {
                3
            };
            let ally = &mut self.units[j];
            let id = ally.id;
            let damage = hits.get(&id).copied().unwrap_or(0);
            let before = ally.hp;
            ally.hp = (ally.hp + amount).min(ally.max_hp);
            let rescued = before <= damage && ally.hp > damage;
            self.units[i].service.treatment = Some((self.time, id));
            if rescued {
                self.units[i].commend(self.time, id, true)
            }
        }
    }
    pub(super) fn credit_defenders(
        &mut self,
        hits: &std::collections::BTreeMap<u32, i32>,
        duels: &[(u32, u32)],
    ) {
        for &(defender, foe) in duels {
            let Some(target) = self
                .units
                .iter()
                .find(|u| u.id == foe && u.hp <= hits[&foe])
            else {
                continue;
            };
            let pos = target.walk.pos;
            let Some(u) = self.units.iter_mut().find(|u| u.id == defender) else {
                continue;
            };
            if let Some(b) = self
                .sites
                .iter()
                .filter(|b| {
                    b.side == u.side && b.operating() && b.pos.distance(pos) <= combat::ALERT_RADIUS
                })
                .min_by_key(|b| b.pos.distance(pos) as u32)
            {
                u.commend(self.time, b.id, false);
            }
        }
    }
}
