//! One national project at a time. The host can be destroyed, completed
//! knowledge belongs to the nation and affects deployed and future units.
use super::*;
use std::collections::BTreeMap;

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Program {
    levels: BTreeMap<char, u8>,
    #[serde(default)]
    pub lock_until: u32,
    pub project: Option<Project>,
}
#[derive(Serialize, Deserialize)]
pub(super) struct Project {
    pub center: u32,
    pub kind: char,
    pub remaining: u32,
}
pub(super) const SEEDS: char = '²';
pub(super) const HERDING: char = '³';
pub(super) const FIRE: char = '~';
pub(super) const FISSION: char = 'þ';
pub(super) const ATOMIC: usize = 11;
pub(super) const MAX: u8 = 4;
pub(super) fn eligible(k: char) -> bool {
    epochs::fighter(k) && heroes::index(k).is_none()
}
pub(super) fn required(age: usize) -> Option<char> {
    match age {
        0 => Some('n'),
        1 => Some('r'),
        2 => Some('S'),
        3..=12 => epochs::WORKS[age - 3].recruits.chars().next(),
        _ => None,
    }
}
pub(super) fn band(k: char, level: u8) -> u8 {
    education::topic(k).map_or(level, |t| t.band)
}
pub(super) fn price(level: u8) -> (i32, i32) {
    match level {
        1 => (30, 20),
        2 => (45, 35),
        3 => (70, 50),
        _ => (0, 0),
    }
}
pub(super) fn steps(level: u8) -> u32 {
    80 + 40 * u32::from(level)
}
pub(super) fn bonuses(level: u8) -> (i32, i32) {
    match level {
        2 => (1, 0),
        3 => (1, 1),
        4 => (2, 2),
        _ => (0, 0),
    }
}
impl Program {
    pub(super) fn discover(&mut self, k: char) -> u8 {
        let level = self.levels.entry(k).or_insert(1);
        *level += 1;
        *level
    }
    pub fn level(&self, k: char) -> u8 {
        self.levels.get(&k).copied().unwrap_or(1)
    }
    pub(super) fn study_steps(&self, k: char, level: u8) -> u32 {
        let base = steps(band(k, level));
        if eligible(k) && self.known(education::PHILOSOPHY) {
            base * 9 / 10
        } else {
            base
        }
    }
    pub fn ready(&self, age: usize) -> bool {
        self.next_study(age).is_none()
    }
    pub fn attack(&self, k: char) -> i32 {
        bonuses(self.level(k)).0
            + 4 * i32::from(
                epochs::siege(k) && !vehicles::vehicle(k) && self.known(discoveries::SIEGE),
            )
    }
    pub fn armor(&self, k: char) -> i32 {
        combat::defense(k)
            + bonuses(self.level(k)).1
            + i32::from(
                eligible(k)
                    && !epochs::siege(k)
                    && !vehicles::vehicle(k)
                    && self.known(discoveries::PROTECT),
            )
    }
}
impl Game {
    pub(super) fn valid_programs(&self) -> bool {
        self.nations.iter().enumerate().all(|(side, n)| {
            let valid = |k| {
                if let Some(d) = discoveries::find(k) {
                    return n.age >= d.age
                        && n.program.level(k) <= 2
                        && n.program.branch_lock(k).is_none();
                }
                if let Some(t) = education::topic(k) {
                    return n.age >= t.age
                        && n.program.level(k) <= 2
                        && t.needs.chars().all(|req| n.program.known(req));
                }
                if matches!(k, FIRE | SEEDS | HERDING) {
                    return n.program.level(k) <= 2;
                }
                if k == FISSION {
                    return n.age >= ATOMIC && n.program.level(k) <= 2;
                }
                medicine::study(k).map_or_else(
                    || {
                        eligible(k)
                            && epochs::era(k) <= n.age
                            && (n.program.level(k) < MAX || n.age >= engineering::ACADEMY_AGE)
                            && (n.program.level(k) < 3
                                || !education::needs_university(k, 2)
                                || n.age >= power::path(education::SCHOOL)[1].age)
                            && education::unlock(k).is_none_or(|key| n.program.known(key))
                    },
                    |i| n.age >= medicine::AGES_REQUIRED[i],
                )
            };
            // Only a deployed robot at a minute boundary can start a lockout.
            (n.program.lock_until == 0
                || (n.program.known(education::ROBOTICS)
                    && n.program.lock_until >= 60 + education::LOCK_SECONDS
                    && (n.program.lock_until - education::LOCK_SECONDS).is_multiple_of(60)
                    && n.program.lock_until <= self.time.saturating_add(education::LOCK_SECONDS)))
                && n.program.levels.iter().all(|(&k, &level)| {
                    valid(k)
                        && (2..=MAX).contains(&level)
                        && (medicine::study(k).is_none() || level == 2)
                })
                && n.program.project.as_ref().is_none_or(|p| {
                    let level = n.program.level(p.kind);
                    valid(p.kind)
                        && level < MAX
                        && (!education::needs_university(p.kind, level)
                            || n.age >= power::path(education::SCHOOL)[1].age)
                        && ((discoveries::find(p.kind).is_none()
                            && !matches!(p.kind, FIRE | SEEDS | HERDING | FISSION))
                            || level == 1)
                        && (1..=n.program.study_steps(p.kind, level)).contains(&p.remaining)
                        && self.sites.iter().any(|b| {
                            b.id == p.center
                                && b.side == side
                                && b.operating()
                                && if let Some(t) = education::topic(p.kind) {
                                    level == 1
                                        && b.kind == education::SCHOOL
                                        && b.power_tier() >= t.tier
                                } else {
                                    medicine::study(p.kind).map_or(
                                        b.kind == 'Z' && (level < 3 || b.works.upgraded),
                                        |tier| level == 1 && b.ward() >= tier,
                                    )
                                }
                        })
                })
        })
    }
    pub(super) fn study_gate(&self, side: usize, b: &Site, k: char) -> Option<&'static str> {
        let n = &self.nations[side];
        let level = n.program.level(k);
        if let Some(t) = education::topic(k) {
            if level > 1 {
                return Some("Completed");
            }
            if n.age < t.age {
                return Some(AGES[t.age]);
            }
            if b.kind != education::SCHOOL || b.power_tier() < t.tier {
                return Some(power::path(education::SCHOOL)[t.tier].name);
            }
            if let Some(req) = t.needs.chars().find(|&v| !n.program.known(v)) {
                return Some(education::topic(req).unwrap().name);
            }
        } else if discoveries::find(k).is_some() || matches!(k, FIRE | SEEDS | HERDING) {
            if n.age < epochs::era(k) {
                return Some(AGES[epochs::era(k)]);
            }
            if level > 1 {
                return Some("Completed");
            }
            if let Some(reason) = n.program.branch_lock(k) {
                return Some(reason);
            }
            if b.kind != 'Z' {
                return Some(epochs::period_name('Z', n.age));
            }
            if matches!(k, SEEDS | HERDING) && !self.has(side, 'f') {
                return Some(epochs::period_name('f', n.age));
            }
            if k == HERDING && !self.has(side, 'b') {
                return Some(epochs::period_name('b', n.age));
            }
        } else if k == FISSION {
            if level > 1 {
                return Some("Completed");
            }
            if n.age < ATOMIC {
                return Some(AGES[ATOMIC]);
            }
            if b.kind != 'Z' {
                return Some(epochs::period_name('Z', n.age));
            }
        } else if let Some(tier) = medicine::study(k) {
            if level > 1 {
                return Some("Completed");
            }
            if b.ward() < tier {
                return Some(medicine::facility(tier));
            }
        } else {
            if !eligible(k) || level >= MAX {
                return Some("Completed");
            }
            if epochs::era(k) > n.age {
                return Some(AGES[epochs::era(k)]);
            }
            if b.kind != 'Z' {
                return Some(epochs::period_name('Z', n.age));
            }
            if level >= 2 {
                let Some(key) = producer(k) else {
                    return Some("Training building unavailable");
                };
                if !self.sites.iter().any(|s| {
                    s.side == side
                        && s.kind == key
                        && s.permits(k)
                        && !(k == 'n' && s.marksmen())
                        && s.works.upgraded
                        && s.operating()
                }) {
                    return Some("Upgrade the training building");
                }
            }
            if level >= 3 && !b.works.upgraded {
                return Some(if n.age < b.first_upgrade_age() {
                    AGES[b.first_upgrade_age()]
                } else {
                    "Research Academy"
                });
            }
        }
        if let Some(key) = education::unlock(k)
            && !n.program.known(key)
        {
            return Some(education::topic(key).unwrap().name);
        }
        if education::needs_university(k, level) && !self.university(side) {
            return Some("University");
        }
        if b.side != side || !b.operating() {
            return Some("Building unavailable");
        }
        None
    }
    pub(super) fn invest(&mut self, side: usize, id: u32, k: char) -> bool {
        if self.result().is_some()
            || !self
                .sites
                .iter()
                .any(|b| b.id == id && self.study_gate(side, b, k).is_none())
        {
            return false;
        }
        let n = &mut self.nations[side];
        let level = n.program.level(k);
        let (food, wood) = price(band(k, level));
        if (medicine::study(k).is_none() && n.age < epochs::era(k))
            || level >= MAX
            || n.program.project.is_some()
            || n.balance(Resource::Food) < food
            || n.balance(Resource::Timber) < wood
        {
            return false;
        }
        n.change(Resource::Food, -food);
        n.change(Resource::Timber, -wood);
        n.program.project = Some(Project {
            center: id,
            kind: k,
            remaining: n.program.study_steps(k, level),
        });
        true
    }
    pub(super) fn advance_programs(&mut self) {
        for side in 0..self.nations.len() {
            let progress = self.study_progress(side);
            let n = &mut self.nations[side];
            if let Some(p) = &mut n.program.project {
                p.remaining = p.remaining.saturating_sub(progress);
                if p.remaining == 0 {
                    *n.program.levels.entry(p.kind).or_insert(1) += 1;
                    n.program.project = None;
                    n.record.finished_studies += 1;
                }
            }
        }
    }
    pub(super) fn optional_upgrade(&self, side: usize) -> Option<char> {
        let program = &self.nations[side].program;
        let fortified = self.fortified_objective(side);
        self.units
            .iter()
            .filter(|u| u.side == side && eligible(u.kind) && program.level(u.kind) < MAX)
            .min_by_key(|u| fortified && !epochs::siege(u.kind))
            .map(|u| u.kind)
    }

    pub(super) fn rival_research(&mut self, side: usize) {
        let n = &self.nations[side];
        if n.program.project.is_some() || n.advancement > 0 {
            return;
        }
        let Some(center) = self
            .sites
            .iter()
            .filter(|b| b.kind == 'Z' && b.side == side && b.operating())
            .max_by_key(|b| b.works.upgraded)
            .map(|b| b.id)
        else {
            return;
        };
        if let Some(k) = n.program.next_study(n.age) {
            self.invest(side, center, k);
        } else if n.food >= 200
            && n.timber >= 170
            && self.time.is_multiple_of(30)
            && !matches!(self.rules.objective, rules::Objective::Race(_))
            && let Some(k) = if !n.program.known(FIRE) {
                Some(FIRE)
            } else if !n.program.known(discoveries::BASKETS) {
                Some(discoveries::BASKETS)
            } else if self.has(side, 'f') && !n.program.known(SEEDS) {
                Some(SEEDS)
            } else if self.has(side, 'f') && self.has(side, 'b') && !n.program.known(HERDING) {
                Some(HERDING)
            } else {
                use discoveries::{FOREST, PROTECT, QUARRY, SIEGE};
                if n.age >= 3 && !n.program.known(QUARRY) && !n.program.known(FOREST) {
                    let quarrying = self.workers.iter().any(|w| {
                        w.side == side
                            && matches!(w.job, Job::Gather(i) if self.map.resource(i) == Resource::Stone)
                    });
                    Some(if quarrying && n.ledger.stone < 50 && n.timber >= 250 {
                        QUARRY
                    } else {
                        FOREST
                    })
                } else if n.age >= 5 && !n.program.known(PROTECT) && !n.program.known(SIEGE) {
                    Some(if self.fortified_objective(side) {
                        SIEGE
                    } else {
                        PROTECT
                    })
                } else {
                    self.optional_upgrade(side)
                }
            }
        {
            let level = n.program.level(k);
            if level >= 2 && n.timber >= 230 {
                if let Some(b) = self.sites.iter().find(|b| {
                    b.side == side
                        && Some(b.kind) == producer(k)
                        && b.operating()
                        && !b.works.upgraded
                        && b.queue.is_empty()
                }) {
                    self.retrofit(side, b.id);
                    return;
                }
                if level == 3 && self.retrofit(side, center) {
                    return;
                }
            }
            self.invest(side, center, k);
        }
    }
}

#[cfg(test)]
#[path = "unit_research_tests.rs"]
mod tests;
