//! A bilateral ceasefire affects acquisition, volleys and strategic targets.
use super::*;
pub(super) fn hostile(truces: &[u8; 4], a: usize, b: usize) -> bool {
    a != b && truces[a] & (1 << b) == 0
}
impl Game {
    pub fn set_truce(&mut self, a: usize, b: usize, active: bool) -> bool {
        if a == b
            || (!active && self.rules.team(a) == self.rules.team(b))
            || [a, b]
                .iter()
                .any(|&s| self.nations.get(s).is_none_or(|n| n.keep <= 0))
        {
            return false;
        }
        for (s, t) in [(a, b), (b, a)] {
            if active {
                self.truces[s] |= 1 << t
            } else {
                self.truces[s] &= !(1 << t)
            }
        }
        true
    }
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Passage {
    pub used: u8,
    pub rival: usize,
    pub until: u32,
    pub broken: bool,
}

impl Game {
    pub(super) fn valid_passage(&self) -> bool {
        self.passage.as_ref().is_none_or(|p| {
            p.used & 1 == 0
                && p.used >> self.nations.len() == 0
                && (if p.rival == 0 {
                    p.until == 0
                } else {
                    !p.broken
                        && p.rival < self.nations.len()
                        && self.rules.team(0) != self.rules.team(p.rival)
                        && p.used & (1 << p.rival) != 0
                        && !hostile(&self.truces, 0, p.rival)
                        && (1..=90).contains(&p.until.saturating_sub(self.time))
                })
        })
    }

    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn safe_passage(&mut self, rival: usize) -> bool {
        if self.result().is_some() {
            return false;
        }
        if rival == 0 {
            if self.passage.as_ref().is_none_or(|p| p.rival == 0) {
                return false;
            }
            self.end_passage(true);
            return true;
        }
        if rival >= self.nations.len()
            || !hostile(&self.truces, 0, rival)
            || self
                .passage
                .as_ref()
                .is_some_and(|p| p.broken || p.rival != 0 || p.used & (1 << rival) != 0)
            || !self.set_truce(0, rival, true)
        {
            return false;
        }
        let p = self.passage.get_or_insert_with(Default::default);
        p.used |= 1 << rival;
        p.rival = rival;
        p.until = self.time + 90;
        true
    }

    fn end_passage(&mut self, broken: bool) {
        if let Some(p) = &mut self.passage {
            self.truces[0] &= !(1 << p.rival);
            self.truces[p.rival] &= !1;
            p.broken = broken;
            p.rival = 0;
            p.until = 0;
        }
    }

    pub(super) fn expire_passage(&mut self) {
        if self.passage.as_ref().is_some_and(|p| {
            p.rival != 0 && (self.time >= p.until || self.nations[p.rival].keep <= 0)
        }) {
            self.end_passage(false);
        }
    }
}
