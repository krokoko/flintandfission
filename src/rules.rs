//! Skirmish settings are immutable once play starts. Old matches inherit the shared level.
use super::*;

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub enum Pace {
    Measured,
    Standard,
    Relentless,
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct Rival {
    pub difficulty: u8,
    pub pace: Pace,
    pub crest: u8,
}
impl Rival {
    pub(super) fn wave_period(self) -> u32 {
        match self.pace {
            Pace::Measured => 16,
            Pace::Standard => 8,
            Pace::Relentless => 4,
        }
    }
    pub(super) fn wave_due(self, time: u32) -> bool {
        time.is_multiple_of(self.wave_period())
    }
    pub(super) fn recruit_period(self) -> u32 {
        [8, 7, 6][self.difficulty as usize]
    }
    pub(super) fn recruitment_due(self, time: u32) -> bool {
        time >= [56, 49, 48][self.difficulty as usize] && time.is_multiple_of(self.recruit_period())
    }
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
pub enum Objective {
    #[default]
    Conquest,
    Race(usize),
    Timed,
}
#[derive(Default, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct Rules {
    pub rivals: Vec<Rival>,
    // Empty preserves both the free-for-all default and version 16 checkpoints.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub teams: Vec<u8>,
    pub objective: Objective,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub final_age: Option<usize>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub empire: bool,
}
impl Rules {
    pub(super) fn ceiling(&self) -> usize {
        self.final_age.unwrap_or(AGES.len() - 1)
    }
    pub(super) fn team(&self, side: usize) -> u8 {
        self.teams.get(side).copied().unwrap_or(side as u8)
    }
    pub(super) fn valid(&self, sides: usize) -> bool {
        (sides != 1 || matches!(self.objective, Objective::Conquest))
            && (self.rivals.is_empty() || self.rivals.len() + 1 == sides)
            && self
                .rivals
                .iter()
                .all(|r| r.difficulty <= 2 && (1..=6).contains(&r.crest))
            && (self.teams.is_empty()
                || (self.teams.len() == sides
                    && self.teams[0] == 0
                    && self.teams.iter().all(|&t| t < 4)
                    && self.teams.iter().any(|&t| t != 0)))
            && self.ceiling() < AGES.len()
            && match self.objective {
                Objective::Race(age) => (1..=self.ceiling()).contains(&age),
                _ => true,
            }
    }
}
impl Game {
    pub fn configure(&mut self, rules: Rules) -> bool {
        if self.time != 0
            || self.phase != 0
            || self.rules != Rules::default()
            || !rules.valid(self.nations.len())
            || self
                .nations
                .iter()
                .any(|n| n.age > rules.ceiling() || (n.age == rules.ceiling() && n.advancement > 0))
            || matches!(rules.objective, Objective::Race(age) if self.nations.iter().any(|n| n.age+1 != age))
        {
            return false;
        }
        for a in 0..self.nations.len() {
            for b in 0..a {
                if rules.team(a) == rules.team(b) {
                    self.set_truce(a, b, true);
                }
            }
        }
        self.rules = rules;
        true
    }
    /// Optional skirmish rule. Apply after rival pace is configured.
    pub fn found_civilizations(&mut self, choice: usize) -> bool {
        if self.time != 0
            || self.phase != 0
            || self.result().is_some()
            || choice >= heritage::CHOICES.len()
            || self.nations.iter().any(|n| n.heritage_index().is_some())
        {
            return false;
        }
        for side in 0..self.nations.len() {
            use strategy::Doctrine::*;
            let pick = if side == 0 {
                choice
            } else {
                match self.doctrine(side) {
                    Vanguard | Pioneer => 0,
                    Scholar => 1,
                    Warden => 2,
                }
            };
            let adopted = self.adopt_heritage(side, pick);
            debug_assert!(adopted);
        }
        true
    }

    pub(super) fn rival(&self, side: usize) -> Rival {
        side.checked_sub(1)
            .and_then(|index| self.rules.rivals.get(index))
            .copied()
            .unwrap_or(Rival {
                difficulty: self.difficulty,
                pace: Pace::Standard,
                crest: side as u8,
            })
    }
    // Called after checking elimination. Extinct factions cannot win a race.
    pub(super) fn objective_result(&self) -> Option<&'static str> {
        let target = match self.rules.objective {
            Objective::Conquest => return None,
            Objective::Race(age) => age,
            Objective::Timed if self.time >= 1200 => 0,
            Objective::Timed => return None,
        };
        let best = |friendly| {
            self.nations
                .iter()
                .enumerate()
                .filter(|(s, n)| n.keep > 0 && (self.rules.team(*s) == 0) == friendly)
                .map(|(_, n)| n.age)
                .max()
        };
        let player = best(true)?;
        let rival = best(false)?;
        if player.max(rival) < target {
            return None;
        }
        Some(match player.cmp(&rival) {
            std::cmp::Ordering::Greater => "Victory",
            std::cmp::Ordering::Equal => "Draw",
            std::cmp::Ordering::Less => "Defeat",
        })
    }
}

#[cfg(test)]
#[path = "rules_tests.rs"]
mod tests;
