//! A channel owns the entire deployed squad until extraction. It is absent
//! from local combat and scouting but still reserves its national housing.
use super::*;

pub(super) const GATE: char = '@';
pub(super) const ROUTES: [(&str, u32, u32, u32); 3] = [
    ("Amber Shoals", 180, 15, 0),
    ("Echo Forge", 240, 20, 5),
    ("Glass Archive", 300, 25, 15),
];
#[derive(Default, Serialize, Deserialize)]
pub(super) struct Network {
    pub trips: Vec<Trip>,
    pub links: Vec<Link>,
    pub raiders: Vec<Raider>,
    pub log: Vec<(u32, String)>,
}
#[derive(Serialize, Deserialize)]
pub(super) struct Trip {
    pub gate: u32,
    pub route: usize,
    pub due: u32,
    pub team: Vec<Squad>,
    roll: u64,
}
#[derive(Serialize, Deserialize)]
pub(super) struct Link {
    pub gate: u32,
    pub due: u32,
    pub pulse: u32,
}
#[derive(Serialize, Deserialize)]
pub(super) struct Raider {
    pub id: u32,
    pub pos: Point,
    pub hp: i32,
    pub swarm: bool,
}
impl Raider {
    pub fn max(&self) -> i32 {
        if self.swarm { 26 } else { 72 }
    }
}
impl Network {
    pub fn away(&self) -> impl Iterator<Item = &Squad> {
        self.trips.iter().flat_map(|t| &t.team)
    }
    fn report(&mut self, side: usize, time: u32, message: String) {
        if side == 0 {
            self.log.insert(0, (time, message));
            self.log.truncate(8);
        }
    }
}
// Isolated stream: no changes to opponent decisions or weather rolls.
fn mix(mut v: u64) -> u64 {
    v = v.wrapping_add(0x9e3779b97f4a7c15);
    v = (v ^ (v >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    v = (v ^ (v >> 27)).wrapping_mul(0x94d049bb133111eb);
    v ^ (v >> 31)
}
fn eligible(u: &Squad) -> bool {
    !vehicles::vehicle(u.kind) && heroes::index(u.kind).is_none() && u.kind != 'd'
}
impl Game {
    fn signal(&self, id: u32) -> u64 {
        mix(self.map_seed.unwrap_or(self.seed as u32) as u64
            ^ ((id as u64) << 32)
            ^ mix(self.time.into()))
    }
    pub(super) fn boarding(&self, b: &Site, u: &Squad) -> bool {
        u.side == b.side
            && eligible(u)
            && self.drilling(u.id).is_none()
            && u.walk.pos.distance(b.pos) <= 115.
            && self.map.land(u.walk.pos)
    }
    pub(super) fn launch_trip(
        &mut self,
        side: usize,
        gate: u32,
        route: usize,
        ids: &[u32],
    ) -> bool {
        let Some(&(_, duration, _, _)) = ROUTES.get(route) else {
            return false;
        };
        let Some(b) = self
            .sites
            .iter()
            .find(|b| b.id == gate && b.kind == GATE && b.side == side && b.operating())
        else {
            return false;
        };
        if self.result().is_some()
            || !(1..=6).contains(&ids.len())
            || self
                .rift
                .trips
                .iter()
                .any(|t| t.gate == gate && t.route == route)
            || ids.iter().enumerate().any(|(i, id)| {
                ids[..i].contains(id)
                    || !self
                        .units
                        .iter()
                        .any(|u| u.id == *id && self.boarding(b, u))
            })
        {
            return false;
        }
        let mut team = Vec::new();
        for id in ids {
            let mut u = self
                .units
                .remove(self.units.iter().position(|u| u.id == *id).unwrap());
            u.walk = Walker::new(u.walk.pos);
            u.service.orders = Default::default();
            team.push(u);
        }
        let roll = mix(self.signal(gate) ^ mix(route as u64));
        self.rift.trips.push(Trip {
            gate,
            route,
            team,
            roll,
            due: self.time + duration,
        });
        if let Some(link) = self.rift.links.iter_mut().find(|l| l.gate == gate) {
            link.pulse = self.time;
        }
        true
    }
    pub(super) fn sever_links(&mut self) {
        let intact = |id| self.sites.iter().any(|b| b.id == id);
        self.rift.links.retain(|l| intact(l.gate));
        for i in (0..self.rift.trips.len()).rev() {
            if !intact(self.rift.trips[i].gate) {
                let t = self.rift.trips.remove(i);
                let s = t.team[0].side;
                for _ in &t.team {
                    self.nations[s].record.casualty(false, self.time);
                }
                self.rift.report(
                    s,
                    self.time,
                    format!(
                        "{} · Gate destroyed · {} lost",
                        ROUTES[t.route].0,
                        t.team.len()
                    ),
                );
            }
        }
    }
    fn extract(&mut self, mut t: Trip, exits: &[Point]) {
        let (world, _, partial, fatal) = ROUTES[t.route];
        let side = t.team[0].side;
        let count = t.team.len();
        let roll = (t.roll % 100) as u32;
        let lost = if roll < fatal {
            count
        } else if roll < fatal + partial {
            count.div_ceil(2)
        } else {
            0
        };
        let n = &mut self.nations[side];
        for i in 0..lost {
            let index = mix(t.roll.wrapping_add(i as u64)) as usize % t.team.len();
            t.team.swap_remove(index);
            n.record.casualty(false, self.time);
        }
        let reward = if t.team.is_empty() {
            "Signal lost".to_string()
        } else {
            let mut tech = if t.route == 1 {
                t.team.iter().map(|u| u.kind).collect::<Vec<_>>()
            } else {
                (0..=255u8).map(char::from).collect()
            };
            tech.retain(|&k| {
                unit_research::eligible(k)
                    && education::unlock(k).is_none_or(|key| n.program.known(key))
                    && n.program.level(k) < unit_research::MAX
                    && n.program.project.as_ref().is_none_or(|p| p.kind != k)
            });
            if t.route != 0 && !tech.is_empty() {
                let k = tech[(t.roll >> 16) as usize % tech.len()];
                let level = n.program.discover(k);
                format!("{} equipment · Level {}", name(k), level)
            } else {
                let resource = [
                    Resource::Food,
                    Resource::Timber,
                    Resource::Ore,
                    Resource::Gold,
                    Resource::Stone,
                ][(t.roll >> 16) as usize % 5];
                let amount = (75 + 35 * t.team.len() as i32) * (1 + t.route as i32);
                n.change(resource, amount);
                if n.godmode {
                    "Supplies recovered · unlimited resources".to_string()
                } else {
                    let label = match resource {
                        Resource::Food => "food",
                        Resource::Timber => "timber",
                        Resource::Ore => "ore",
                        Resource::Gold => "coin",
                        Resource::Stone => "stone",
                    };
                    format!("+{amount} {label}")
                }
            }
        };
        for (i, mut u) in t.team.into_iter().enumerate() {
            u.walk = Walker::new(exits[i % exits.len()]);
            self.units.push(u);
        }
        self.rift.report(
            side,
            self.time,
            format!("{world} · {}/{} home · {reward}", count - lost, count),
        );
    }
    // The Choir pursues the closest exposed group, even after its gate falls.
    // Siege walkers hold their breach and focus infrastructure instead.
    pub(super) fn pursue_raiders(&mut self) {
        for r in self.rift.raiders.iter_mut().filter(|r| r.swarm) {
            let prey = self
                .units
                .iter()
                .map(|u| u.walk.pos)
                .chain(
                    self.workers
                        .iter()
                        .filter(|w| !w.sheltered())
                        .map(|w| w.walk.pos),
                )
                .filter(|p| r.pos.distance(*p) < 260.)
                .min_by_key(|p| r.pos.distance(*p) as u32)
                .or_else(|| {
                    self.sites
                        .iter()
                        .filter(|b| self.nations[b.side].keep > 0)
                        .map(|b| b.pos)
                        .min_by_key(|p| r.pos.distance(*p) as u32)
                });
            if let Some(p) = prey {
                let dist = r.pos.distance(p);
                if dist > 58. {
                    let step = 2.2 / dist;
                    r.pos = Point(
                        r.pos.0 + (p.0 - r.pos.0) * step,
                        r.pos.1 + (p.1 - r.pos.1) * step,
                    );
                }
            }
        }
    }
    pub(super) fn gates(&mut self) {
        if !self.sites.iter().any(|b| b.kind == GATE && b.ready()) {
            return;
        }
        let portals: Vec<_> = self
            .sites
            .iter()
            .filter(|b| b.kind == GATE && b.operating())
            .map(|b| (b.id, b.side, b.pos))
            .collect();
        for (gate, s, p) in portals {
            let signal = self.signal(gate);
            let index = self
                .rift
                .links
                .iter()
                .position(|l| l.gate == gate)
                .unwrap_or_else(|| {
                    self.rift.links.push(Link {
                        gate,
                        pulse: self.time,
                        due: self.time + 100 + (signal % 141) as u32,
                    });
                    self.rift.links.len() - 1
                });
            let due = self.rift.links[index].due;
            if due == self.time + 15 {
                self.rift
                    .report(s, self.time, "Unidentified signal · Breach in 15s".into());
            }
            if due <= self.time {
                let swarm = signal & 1 == 0;
                let link = &mut self.rift.links[index];
                link.due = self.time + 150 + (signal % 151) as u32;
                link.pulse = self.time;
                if self.rift.raiders.len() < 20 {
                    for i in 0..if swarm { 3 } else { 1 } {
                        let a = std::f32::consts::TAU * i as f32 / 3.;
                        let mut r = Raider {
                            id: self.id(),
                            pos: Point(p.0 + 42. * a.cos(), p.1 + 42. * a.sin()),
                            hp: 0,
                            swarm,
                        };
                        if !self.map.contains(r.pos) {
                            r.pos = p;
                        }
                        r.hp = r.max();
                        self.rift.raiders.push(r);
                    }
                    self.rift.report(
                        s,
                        self.time,
                        if swarm {
                            "Breach · Three Needle Choir drones"
                        } else {
                            "Breach · A Vesper siege walker"
                        }
                        .into(),
                    );
                }
            }
            if s != 0
                && self.time.is_multiple_of(60)
                && self.units.iter().filter(|u| u.side == s).count() >= 6
            {
                let b = self.sites.iter().find(|b| b.id == gate).unwrap();
                let ids = self
                    .units
                    .iter()
                    .filter(|u| self.boarding(b, u))
                    .take(2)
                    .map(|u| u.id)
                    .collect::<Vec<_>>();
                self.launch_trip(s, gate, (signal % 3) as usize, &ids);
            }
            if !self
                .rift
                .trips
                .iter()
                .any(|t| t.gate == gate && t.due <= self.time)
            {
                continue;
            }
            let paths = self.paths(s);
            let exits: Vec<_> = (0..12)
                .map(|i| {
                    let a = i as f32 * std::f32::consts::TAU / 12.;
                    Point(p.0 + a.cos() * 48., p.1 + a.sin() * 48.)
                })
                .filter(|&q| {
                    self.map.land(q) && q.bank() == p.bank() && !paths.iter().any(|b| b.contains(q))
                })
                .collect();
            if exits.is_empty() {
                continue;
            }
            for i in (0..self.rift.trips.len()).rev() {
                let t = &self.rift.trips[i];
                if t.gate == gate && t.due <= self.time {
                    let t = self.rift.trips.remove(i);
                    self.rift.links[index].pulse = self.time;
                    self.extract(t, &exits);
                }
            }
        }
    }
    pub(super) fn valid_gates(&self) -> bool {
        let gate = |id| {
            self.sites
                .iter()
                .find(|b| b.kind == GATE && b.id == id && b.operating())
        };
        (0..self.nations.len()).all(|s| {
            self.sites
                .iter()
                .filter(|b| b.kind == GATE && b.side == s)
                .count()
                <= 1
        }) && self.rift.log.len() <= 8
            && self
                .rift
                .log
                .iter()
                .all(|(at, text)| *at <= self.time && text.len() < 200)
            && self.rift.links.iter().enumerate().all(|(i, l)| {
                gate(l.gate).is_some()
                    && l.pulse <= self.time
                    && l.due > self.time
                    && l.due <= self.time + 300
                    && !self.rift.links[..i].iter().any(|a| a.gate == l.gate)
            })
            && self.rift.trips.iter().enumerate().all(|(i, t)| {
                (1..=6).contains(&t.team.len())
                    && ROUTES
                        .get(t.route)
                        .is_some_and(|r| t.due <= self.time + r.1)
                    && gate(t.gate).is_some_and(|b| {
                        t.team.iter().all(|u| {
                            u.side == b.side
                                && eligible(u)
                                && u.walk.route.is_empty()
                                && u.walk.order == 0
                        })
                    })
                    && !self.rift.trips[..i]
                        .iter()
                        .any(|a| a.gate == t.gate && a.route == t.route)
            })
    }
}

#[cfg(test)]
#[path = "rift_tests.rs"]
mod tests;
