//! Two byte-sized recruit keys per epoch, following the regular troop catalog.
//! A hero's identity survives an epoch change, even while still in training.
use super::*;
use epochs::Troop;
const FIRST: usize = 214;
// Keep save IDs stable when the regular roster grows.
const _: () =
    assert!(192 + epochs::TROOPS.len() == FIRST && FIRST + ROSTER.len() == epochs::FIRST_VEHICLE);
const RECHARGE: u32 = 25;
const DURATION: u32 = 10;
const BOOST: i32 = 5;
const STUDY_STEPS: u32 = 80;
const NAMES: [(&str, &str); AGES.len()] = [
    ("Flint Hunter", "Ember Keeper"),
    ("Axe Chief", "Ore Reader"),
    ("Chariot Lord", "Star Scribe"),
    ("Iron Marshal", "Forge Sage"),
    ("Strategos", "Geometer"),
    ("Banner Knight", "Illuminator"),
    ("Duel Master", "Polymath"),
    ("Fleet Admiral", "Cartographer"),
    ("Rail Captain", "Steam Pioneer"),
    ("Field Marshal", "Inventor"),
    ("Ace Pilot", "Radio Pioneer"),
    ("Jet Commander", "Physicist"),
    ("Cyber Ranger", "Cryptographer"),
    ("Orbit Marshal", "Astrobiologist"),
];

const fn recruit(age: usize, war: bool) -> Troop {
    let a = age as i32;
    Troop {
        name: if war { NAMES[age].0 } else { NAMES[age].1 },
        form: if age >= 6 {
            "gun"
        } else if war {
            if age == 0 {
                "club"
            } else if age == 2 || age == 5 {
                "horse"
            } else {
                "blade"
            }
        } else {
            "bow"
        },
        hp: if war { 18 + 2 * a } else { 13 + 2 * a },
        armor: if war { 2 + a / 3 } else { 1 + a / 4 },
        power: if war { 5 + a * 2 } else { 3 + a },
        range: if age >= 6 {
            145.
        } else if war {
            40.
        } else {
            110.
        },
        speed: 5.6,
        interval: if age >= 6 { 2 } else { 1 },
        food: 60 + a * 5,
        wood: 35 + a * 4,
        seconds: 15,
    }
}
const fn roster() -> [Troop; AGES.len() * 2] {
    let mut result = [const { recruit(0, true) }; AGES.len() * 2];
    let mut i = 0;
    while i < result.len() {
        result[i] = recruit(i / 2, i % 2 == 0);
        i += 1;
    }
    result
}
pub(super) static ROSTER: [Troop; AGES.len() * 2] = roster();
pub(super) fn index(k: char) -> Option<usize> {
    let i = (k as usize).checked_sub(FIRST)?;
    (i < ROSTER.len()).then_some(i)
}
pub(super) fn pair(age: usize) -> [char; 2] {
    [0, 1].map(|role| char::from((FIRST + age * 2 + role) as u8))
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Power {
    BattleCry,
    Insight,
}

impl Squad {
    pub(super) fn power(&self) -> Option<Power> {
        index(self.kind).map(|i| {
            if i.is_multiple_of(2) {
                Power::BattleCry
            } else {
                Power::Insight
            }
        })
    }
    // Mana regenerates in whole seconds measured from the actual cast.
    // Older saves only recorded the second and retain their original timing.
    fn elapsed_since_cast(&self, g: &Game) -> Option<u32> {
        let start = self.service.cast?;
        let partial = g.phase < self.service.cast_phase.unwrap_or(0);
        Some(
            g.time
                .saturating_sub(start)
                .saturating_sub(u32::from(partial)),
        )
    }
    pub(super) fn mana(&self, g: &Game) -> u32 {
        self.elapsed_since_cast(g)
            .map_or(100, |elapsed| elapsed.min(RECHARGE) * 100 / RECHARGE)
    }
    pub(super) fn fury(&self, g: &Game) -> u32 {
        if self.power() != Some(Power::BattleCry) {
            return 0;
        }
        self.elapsed_since_cast(g)
            .map_or(0, |elapsed| DURATION.saturating_sub(elapsed))
    }
    pub(super) fn strength(&self, g: &Game) -> i32 {
        combat::attack(self.kind)
            + g.nations[self.side].program.attack(self.kind)
            + if self.fury(g) > 0 { BOOST } else { 0 }
    }
    // Volleys resolve the preceding second. A cast at the boundary cannot
    // boost both that volley and the ten that follow it.
    pub(super) fn volley_strength(&self, now: u32) -> i32 {
        let boosted = self.power() == Some(Power::BattleCry)
            && self
                .service
                .cast
                .is_some_and(|start| now > start && now - start <= DURATION);
        combat::attack(self.kind) + if boosted { BOOST } else { 0 }
    }
}
impl Game {
    pub(super) fn use_heroes(&mut self, side: usize) {
        // Match the attacker's ID at damage resolution, even if the hero
        // moves or another troop occupies the same pixel before this turn.
        let ready: Vec<_> = self
            .units
            .iter()
            .filter(|u| {
                u.side == side
                    && match u.power() {
                        Some(Power::Insight) => true,
                        Some(Power::BattleCry) => u
                            .service
                            .last_volley
                            .is_some_and(|t| self.time.checked_sub(t) == Some(1)),
                        None => false,
                    }
                    && u.mana(self) == 100
            })
            .map(|u| u.id)
            .collect();
        for id in ready {
            self.cast_power(side, id);
        }
    }
    pub(super) fn hero_reserved(&self, s: usize, k: char) -> bool {
        self.units.iter().any(|u| u.side == s && u.kind == k)
            || self
                .sites
                .iter()
                .any(|b| b.side == s && b.queue.iter().any(|j| j.kind == k))
    }
    pub(super) fn valid_heroes(&self) -> bool {
        let mut seen = std::collections::HashSet::new();
        self.units
            .iter()
            .chain(self.freight.troops())
            .chain(self.rift.away())
            .all(|u| {
                let Some(i) = index(u.kind) else {
                    return u.service.cast.is_none()
                        && u.service.cast_phase.is_none()
                        && u.service.last_volley.is_none();
                };
                seen.insert((u.side, u.kind))
                    && u.trained_age == Some(i / 2)
                    && u.max_hp == ROSTER[i].hp + (i / 2) as i32
                    && u.service.enlisted.is_some_and(|start| {
                        let phase = u.service.cast_phase.unwrap_or(0);
                        let valid_cast = match u.service.cast {
                            Some(t) => {
                                phase < 10 && start <= t && (t, phase) <= (self.time, self.phase)
                            }
                            None => u.service.cast_phase.is_none(),
                        };
                        valid_cast
                            && u.service.last_volley.is_none_or(|t| {
                                u.power() == Some(Power::BattleCry)
                                    && (start..=self.time).contains(&t)
                            })
                    })
            })
            && self.sites.iter().all(|b| {
                b.queue
                    .iter()
                    .all(|j| index(j.kind).is_none() || (!j.free && seen.insert((b.side, j.kind))))
            })
    }
    pub(super) fn power_ready(&self, u: &Squad) -> Result<Power, &'static str> {
        if self.result().is_some() {
            return Err("Match over");
        }
        let power = u.power().ok_or("Select a hero")?;
        if u.mana(self) < 100 {
            return Err("Recharging");
        }
        if power == Power::Insight
            && !self.can_accelerate(u.side)
            && self.nations[u.side].advancement <= 1
            && self.nations[u.side]
                .program
                .project
                .as_ref()
                .is_none_or(|p| p.remaining <= 1)
        {
            return Err("Staff a study or advance an epoch");
        }
        Ok(power)
    }
    pub fn cast_power(&mut self, side: usize, id: u32) -> bool {
        let Some(i) = self.units.iter().position(|u| u.id == id && u.side == side) else {
            return false;
        };
        let Ok(power) = self.power_ready(&self.units[i]) else {
            return false;
        };
        if power == Power::Insight && !self.accelerate_study(side, STUDY_STEPS) {
            let n = &mut self.nations[side];
            let timer = if let Some(p) = n.program.project.as_mut().filter(|p| p.remaining > 1) {
                &mut p.remaining
            } else {
                &mut n.advancement
            };
            // Leave completion, simultaneous victories and history to the regular step.
            *timer = timer.saturating_sub(STUDY_STEPS).max(1);
        }
        self.units[i].service.cast = Some(self.time);
        self.units[i].service.cast_phase = Some(self.phase);
        true
    }
}
#[cfg(target_arch = "wasm32")]
pub(super) fn catalog() -> serde_json::Value {
    let keys = (0..AGES.len()).flat_map(pair).collect::<String>();
    let weapons = keys.chars().map(ordnance::Weapon::unit).collect::<Vec<_>>();
    serde_json::json!({"keys":keys,"weapons":weapons,"recharge":RECHARGE,"duration":DURATION,"boost":BOOST,"seconds":STUDY_STEPS/10})
}

#[cfg(test)]
#[path = "heroes_tests.rs"]
mod tests;
