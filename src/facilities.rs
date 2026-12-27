//! Local refits after the first upgrade. Level zero is the existing upgraded site.
use super::*;
use engineering::Design;
pub(super) const MISSILE: char = '^';
pub(super) struct Refit {
    pub age: usize,
    pub design: Design,
    pub unlocks: &'static str,
}
const fn refit(
    age: usize,
    name: &'static str,
    timber: i32,
    benefit: &'static str,
    unlocks: &'static str,
) -> Refit {
    Refit {
        age,
        design: Design {
            name,
            timber,
            benefit,
        },
        unlocks,
    }
}
const AIR: [Refit; 3] = [
    refit(
        11,
        "Airlift Wing",
        80,
        "Train Transport Helicopters · 6 passengers",
        "ø",
    ),
    refit(11, "Logistics Hub", 110, "Train Skycranes · 100 cargo", "û"),
    refit(
        12,
        "Combat Air Station",
        145,
        "Train Gunships · Hovering escorts",
        "ý",
    ),
];
const SEA: [Refit; 3] = [
    refit(
        7,
        "Landing Wharf",
        65,
        "Train Landing Ships · 12 passengers",
        "ù",
    ),
    refit(
        8,
        "Freight Terminal",
        90,
        "Train Resource Barges · 180 cargo",
        "ú",
    ),
    refit(
        10,
        "Fleet Arsenal",
        130,
        "Train Destroyers · Air and surface defense",
        "ü",
    ),
];
const SPACE: [Refit; 2] = [
    refit(
        13,
        "Strategic Command",
        135,
        "Fortified launch control · +90 HP",
        "",
    ),
    refit(
        13,
        "Nuclear Missile Silo",
        220,
        "Build one nuclear missile per civilization",
        "^",
    ),
];
const WATCH: [Refit; 4] = [
    refit(4, "Beacon Tower", 40, "Warning radius 400 · Sight 420", ""),
    refit(
        8,
        "Semaphore Station",
        65,
        "Warning radius 480 · Sight 500",
        "",
    ),
    refit(11, "Radar Mast", 95, "Warning radius 560 · Sight 580", ""),
    refit(
        13,
        "Orbital Sentinel",
        140,
        "Warning radius 640 · Sight 660",
        "",
    ),
];
pub(super) fn path(k: char) -> &'static [Refit] {
    match k {
        '1' => &WATCH,
        'W' => &SPACE,
        '[' => &SEA,
        ']' => &AIR,
        _ => &[],
    }
}
pub(super) fn required(k: char) -> Option<&'static Refit> {
    AIR.iter()
        .chain(&SEA)
        .chain(&SPACE)
        .find(|r| r.unlocks.contains(k))
}
impl Site {
    pub(super) fn refit(&self) -> Option<&'static Refit> {
        self.level
            .checked_sub(1)
            .and_then(|i| path(self.kind).get(i))
    }
    pub(super) fn next_refit(&self) -> Option<&'static Refit> {
        if self.works.upgraded {
            path(self.kind).get(self.level)
        } else {
            None
        }
    }
    pub(super) fn permits(&self, k: char) -> bool {
        required(k).is_none()
            || self.works.upgraded
                && path(self.kind)
                    .iter()
                    .take(self.level)
                    .any(|r| r.unlocks.contains(k))
    }
    pub(super) fn valid_refit(&self, age: usize) -> bool {
        let tiers = path(self.kind);
        tiers.is_empty()
            || ((self.level == 0 || self.works.upgraded)
                && self.level <= tiers.len()
                && self.refit().is_none_or(|r| r.age <= age)
                && (self.works.remaining == 0
                    || !self.works.upgraded
                    || self.next_refit().is_some_and(|r| r.age <= age)))
    }
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Arsenal {
    pub launches: Vec<Launch>,
}
#[derive(Serialize, Deserialize)]
pub(super) struct Launch {
    pub side: usize,
    pub from: Point,
    pub target: Point,
    pub impact: u32,
}
pub(super) const FLIGHT: u32 = 12;
pub(super) const BLAST: f32 = 170.;
impl Game {
    pub(super) fn missiles(&self, side: usize) -> usize {
        self.sites
            .iter()
            .filter(|b| b.side == side)
            .flat_map(|b| &b.queue)
            .filter(|j| j.kind == MISSILE)
            .count()
            + self
                .arsenal
                .launches
                .iter()
                .filter(|m| m.side == side && m.impact > self.time)
                .count()
    }
    pub(super) fn valid_arsenal(&self) -> bool {
        // Impact effects persist for three seconds. Another missile cannot
        // be produced and launched by that side during this interval.
        let mut seen = [false; 4];
        self.arsenal.launches.iter().all(|m| {
            m.side < self.nations.len()
                && !std::mem::replace(&mut seen[m.side], true)
                && self.nations[m.side].age == epochs::era(MISSILE)
                && self.map.contains(m.from)
                && self.map.contains(m.target)
                && m.impact <= self.time + FLIGHT
                && m.impact.saturating_add(3) >= self.time
        }) && (0..self.nations.len()).all(|s| self.missiles(s) <= 1)
    }
    pub fn launch_missile(&mut self, side: usize, id: u32, target: Point) -> bool {
        if self.result().is_some() || !self.map.contains(target) {
            return false;
        }
        let Some(b) = self.sites.iter_mut().find(|b| {
            b.id == id
                && b.side == side
                && b.operating()
                && b.permits(MISSILE)
                && b.queue
                    .front()
                    .is_some_and(|j| j.kind == MISSILE && j.remaining == 0)
        }) else {
            return false;
        };
        b.queue.pop_front();
        self.arsenal.launches.push(Launch {
            side,
            from: b.pos,
            target,
            impact: self.time + FLIGHT,
        });
        true
    }
    pub(super) fn impacts(&mut self, hits: &mut std::collections::BTreeMap<u32, i32>) {
        self.arsenal
            .launches
            .retain(|m| m.impact.saturating_add(3) >= self.time);
        for m in self
            .arsenal
            .launches
            .iter()
            .filter(|m| m.impact == self.time)
        {
            let mut apply = |id, p| {
                let d = m.target.distance(p);
                if d <= BLAST {
                    *hits.entry(id).or_default() += if d <= 65. {
                        250
                    } else {
                        (150. * (BLAST - d) / (BLAST - 65.)).ceil() as i32 + 1
                    };
                }
            };
            for b in &self.sites {
                apply(b.id, b.pos);
            }
            for u in &self.units {
                apply(u.id, u.walk.pos);
            }
            for w in &self.workers {
                apply(w.id, w.walk.pos);
            }
            for r in &self.rift.raiders {
                apply(r.id, r.pos);
            }
        }
    }
}
