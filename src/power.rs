//! Local electricity distribution over a shared national reserve.
//! All rates and storage calculations use hundredths of an energy unit.
use super::*;
use std::collections::BTreeSet;

#[path = "power_catalog.rs"]
mod catalog;
pub(super) use catalog::*;

impl Site {
    pub fn power_tier(&self) -> usize {
        self.level.saturating_add(usize::from(self.works.upgraded))
    }
    pub fn electric(&self) -> Option<Tier> {
        path(self.kind).get(self.power_tier()).copied()
    }
    pub fn electric_upgrade(&self) -> Option<Tier> {
        path(self.kind)
            .get(self.power_tier().checked_add(1)?)
            .copied()
    }
    pub fn valid_power(&self, n: &Nation) -> bool {
        (self.level == 0 || self.works.upgraded)
            && self.electric().is_some_and(|p| p.age <= n.age)
            && (self.works.remaining == 0
                || self.electric_upgrade().is_some_and(|p| p.age <= n.age))
            && (!matches!(self.kind, unit_research::FISSION | FUSION | ANTIMATTER)
                || n.program.level(unit_research::FISSION) == 2)
    }
    pub fn storage(&self) -> u64 {
        if !self.operating() {
            return 0;
        }
        match self.kind {
            'v' => 300,
            BATTERY => [500, 1500, 4000][self.power_tier()],
            SWITCH => {
                if self.works.upgraded {
                    600
                } else {
                    200
                }
            }
            _ => 0,
        }
    }
}

#[derive(Default, Serialize, Deserialize)]
pub struct Meter {
    pub fraction: u32,
    pub demand: u32,
    pub used: u32,
}
impl Ledger {
    pub fn stored(&self) -> u64 {
        self.energy * 100 + self.meter.fraction as u64
    }
    fn store(&mut self, amount: u64) {
        self.energy = amount / 100;
        self.meter.fraction = (amount % 100) as u32;
    }
    pub fn draw(&mut self, cost: u32) -> bool {
        self.meter.demand += cost;
        if self.stored() < cost as u64 {
            return false;
        }
        self.store(self.stored() - cost as u64);
        self.meter.used += cost;
        true
    }
}
pub const CYCLE_SECONDS: u32 = 240;
pub const DAY_SECONDS: u32 = 160;
pub fn daylight(time: u32) -> bool {
    time % CYCLE_SECONDS < DAY_SECONDS
}
impl Game {
    pub fn river_site(&self, p: Point) -> bool {
        self.map
            .river
            .is_some_and(|r| (r.center().0 - p.0).abs() <= 225.)
    }
    pub fn generation(&self, side: usize, k: char, tier: Tier, p: Point, ahead: u32) -> u32 {
        let base = tier.output;
        let front = self.local_weather(p, ahead);
        match k {
            SOLAR if !daylight(self.time + ahead) => 0,
            SOLAR if front.is_some_and(|f| f.kind != "Wind") => base / 2,
            WIND => {
                let wind = match front {
                    Some(f) if f.kind == "Wind" => 2,
                    Some(f) if f.kind == "Snow" => 0,
                    _ => 1,
                };
                (base
                    + if self.map.high_ground(p) > 0. {
                        base / 2
                    } else {
                        0
                    })
                    * wind
            }
            HYDRO if self.drought() => base / 2,
            COAL if self.nations[side].balance(Resource::Timber) == 0 => 0,
            ANTIMATTER if self.nations[side].ledger.energy < RESERVE => 0,
            _ => base,
        }
    }
    pub(super) fn generation_at(&self, b: &Site, ahead: u32) -> u32 {
        if !b.operating()
            || (b.kind == unit_research::FISSION
                && b.hp(self) * 4 < b.hp_at(self.nations[b.side].age))
        {
            return 0;
        }
        b.electric()
            .map_or(0, |t| self.generation(b.side, b.kind, t, b.pos, ahead))
    }
    pub fn storage_capacity(&self, side: usize) -> u64 {
        self.sites
            .iter()
            .filter(|b| b.side == side)
            .map(Site::storage)
            .sum()
    }
    pub(super) fn generate_energy(&mut self) {
        for side in 0..self.nations.len() {
            if self.nations[side].keep <= 0 {
                continue;
            }
            let mut output = 0u64;
            for b in self
                .sites
                .iter()
                .filter(|b| b.side == side && SOURCES.contains(b.kind))
            {
                let rate = self.generation_at(b, 0);
                if rate > 0 && b.kind == COAL && self.time.is_multiple_of(20) {
                    self.nations[side].change(Resource::Timber, -1);
                    self.water.discharge();
                }
                output += rate as u64;
            }
            let cap = self.storage_capacity(side) * 100;
            let ledger = &mut self.nations[side].ledger;
            // Existing saves and demolished batteries retain charge but cannot add more above capacity.
            let stored = ledger.stored();
            ledger.store((stored + output).min(cap.max(stored)));
        }
    }
}

// Rebuild from working sites so losing one pole immediately selects any
// surviving alternate route. Only sources and relays carry power onward.
#[derive(Default)]
pub struct Network {
    pub connected: BTreeSet<u32>,
    pub links: Vec<(u32, u32)>,
}
impl Game {
    pub fn network(&self, side: usize) -> Network {
        let mut grid = Network::default();
        let mut queue = std::collections::VecDeque::new();
        let mut remaining = Vec::new();
        for b in self
            .sites
            .iter()
            .filter(|b| b.side == side && b.operating())
        {
            if b.kind == 'v' || SOURCES.contains(b.kind) {
                grid.connected.insert(b.id);
                queue.push_back(b);
            } else if NETWORK.contains(b.kind) {
                remaining.push(b);
            }
        }
        while let Some(source) = queue.pop_front() {
            let reach = source.electric().map_or(200, |t| t.radius) as f32;
            remaining.retain(|&b| {
                if source.pos.distance(b.pos) > reach {
                    return true;
                }
                grid.connected.insert(b.id);
                grid.links.push((source.id, b.id));
                if matches!(b.kind, HUB | LINE | SWITCH) {
                    queue.push_back(b);
                }
                false
            });
        }
        grid
    }

    pub fn dispatch_power(&mut self, firing: &BTreeSet<u32>) -> BTreeSet<u32> {
        let mut online = BTreeSet::new();
        for side in 0..self.nations.len() {
            let meter = &mut self.nations[side].ledger.meter;
            meter.demand = 0;
            meter.used = 0;
            if !self
                .sites
                .iter()
                .any(|b| b.side == side && matches!(b.kind, FACTORY | LASER | SHIELD))
            {
                continue;
            }
            let grid = self.network(side);
            let mut boosted = BTreeSet::new();
            for (kind, draw) in [(SHIELD, 125), (LASER, 75), (FACTORY, 50)] {
                for i in 0..self.sites.len() {
                    let b = &self.sites[i];
                    if b.side != side || b.kind != kind || !grid.connected.contains(&b.id) {
                        continue;
                    }
                    if kind == LASER && !firing.contains(&b.id) {
                        continue;
                    }
                    let factory = if kind == FACTORY {
                        let Some(j) = self.sites.iter().position(|s| {
                            s.side == side
                                && s.operating()
                                && !s.reviewing()
                                && !boosted.contains(&s.id)
                                && s.pos.distance(b.pos) <= b.electric().unwrap().radius as f32
                                && !self.map.ash(s.pos, self.time)
                                && !self.nations[side].research.occupies(s.id)
                                && !self.nations[side].academy.occupies(s.id)
                                && s.queue.front().is_some_and(|q| {
                                    q.remaining > 0 && q.kind != facilities::MISSILE
                                })
                        }) else {
                            continue;
                        };
                        Some((
                            j,
                            self.nations[side].program.factory_steps(b.works.upgraded),
                        ))
                    } else {
                        None
                    };
                    if self.nations[side].ledger.draw(draw) {
                        online.insert(b.id);
                        if let Some((j, extra)) = factory {
                            boosted.insert(self.sites[j].id);
                            let q = self.sites[j].queue.front_mut().unwrap();
                            q.remaining = q.remaining.saturating_sub(extra);
                        }
                    }
                }
            }
        }
        online
    }
}

#[cfg(test)]
#[path = "power_tests.rs"]
mod tests;
