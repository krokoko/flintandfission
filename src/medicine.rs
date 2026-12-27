//! Hospitals retain their original upgraded flag. Extra stages use the local
//! building level so a saved Hospital never needs a second payment.
use super::*;
pub const FLIGHT: char = 'ö';
pub const STUDIES: [(char, usize, &str, &str); 4] = [
    (
        '!',
        1,
        "Field triage",
        "Medics restore 5 HP per treatment instead of 3.",
    ),
    (
        '@',
        2,
        "Mobile clinics",
        "Every medical building treats allies 45 points farther away.",
    ),
    (
        '#',
        3,
        "Rapid response",
        "Medical helicopters fly 50% faster, including current flights.",
    ),
    (
        '$',
        4,
        "Regenerative care",
        "All medical buildings restore 2 extra HP per second. Only the best ward applies.",
    ),
];
pub fn study(k: char) -> Option<usize> {
    STUDIES.iter().find(|s| s.0 == k).map(|s| s.1)
}
pub fn facility(tier: usize) -> &'static str {
    [
        "Infirmary",
        "Hospital",
        "Medical Center",
        "Air Rescue Hospital",
        "Regenerative Institute",
    ][tier]
}
pub const AGES_REQUIRED: [usize; 5] = [2, 5, 7, 11, 12];
impl Site {
    pub fn ward(&self) -> usize {
        if self.kind == 'I' {
            self.level.saturating_add(usize::from(self.works.upgraded))
        } else {
            0
        }
    }
    pub fn next_ward(&self) -> Option<engineering::Design> {
        let tier = self.ward();
        let (benefit, timber) = match tier {
            1 => ("3 HP/s within 130 · Unlock Mobile clinics", 55),
            2 => ("4 HP/s within 145 · Heliport and Rapid response", 85),
            3 => ("5 HP/s within 160 · Unlock Regenerative care", 120),
            _ => return None,
        };
        Some(engineering::Design {
            name: facility(tier + 1),
            benefit,
            timber,
        })
    }
    #[cfg(any(test, target_arch = "wasm32"))]
    pub fn treatment_preview(&self, n: &Nation) -> String {
        let (hp, radius) = self.treatment(n);
        let unlock = match self.ward() {
            1 => "Field triage",
            2 => "Mobile clinics",
            3 => "Heliport and Rapid response",
            _ => "Regenerative care",
        };
        format!("{hp} HP/s within {radius} · Unlock {unlock}")
    }
    pub fn treatment(&self, n: &Nation) -> (i32, f32) {
        let tier = self.ward();
        (
            1 + tier as i32 + 2 * i32::from(n.program.level('$') > 1),
            115. + 15. * tier.saturating_sub(1) as f32
                + 45. * u8::from(n.program.level('@') > 1) as f32,
        )
    }
}
pub fn landing(map: &map::Battlefield, paths: &navigation::Paths, p: Point) -> bool {
    map.land(p) && p.bank().is_some() && !paths.iter().any(|b| b.contains(p))
}

#[cfg(test)]
#[path = "medicine_tests.rs"]
mod tests;

impl Game {
    pub(super) fn rival_care(&mut self, side: usize) {
        let n = &self.nations[side];
        if n.age < 2 || !self.time.is_multiple_of(3) {
            return;
        }
        let ward = self
            .sites
            .iter()
            .filter(|b| b.side == side && b.kind == 'I' && b.operating())
            .max_by_key(|b| b.ward());
        // A launched rescue remains usable even if its heliport goes offline.
        let flight = self
            .units
            .iter()
            .position(|u| u.kind == FLIGHT && u.side == side);
        if flight.is_some() || ward.is_some_and(|b| b.ward() >= 3) {
            let paths = self.paths(side);
            let target = self
                .units
                .iter()
                .filter(|u| {
                    u.side == side
                        && epochs::fighter(u.kind)
                        && !vehicles::vehicle(u.kind)
                        && u.hp < u.max_hp
                        && landing(&self.map, &paths, u.walk.pos)
                        && !self.units.iter().any(|m| {
                            m.side == side
                                && m.kind == 'M'
                                && m.walk.pos.distance(u.walk.pos) <= combat::reach('M')
                        })
                })
                .min_by_key(|u| (u.hp - u.max_hp, u.id))
                .map(|u| u.walk.pos);
            if let Some(pos) = target {
                if let Some(i) = flight {
                    let heli = &mut self.units[i];
                    if heli.walk.route.is_empty() {
                        heli.walk.route.push_back(pos);
                        heli.flight_order();
                        heli.walk.order = self.orders.issue();
                    }
                    return;
                }
                if let Some(b) = ward
                    && b.queue.is_empty()
                    && n.food >= 120
                    && n.timber >= 100
                {
                    self.act(side, FLIGHT, b.id);
                    return;
                }
            }
        }
        let Some(ward) = ward else { return };
        let id = ward.id;
        if n.food < 160
            || n.timber < 220
            || !ward.queue.is_empty()
            || !self.time.is_multiple_of(15)
            || matches!(self.rules.objective, rules::Objective::Race(_))
        {
            return;
        }
        if self.university(side)
            && n.program.project.is_none()
            && n.program.ready(n.age)
            && let Some(&(k, _, _, _)) = STUDIES
                .iter()
                .find(|&&(k, tier, _, _)| tier <= ward.ward() && n.program.level(k) == 1)
        {
            self.invest(side, id, k);
        } else if ward.ward() < 4 {
            self.retrofit(side, id);
        }
    }
}
