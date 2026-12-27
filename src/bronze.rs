//! Bronze drill orders convert the same soldier in place. The yard owns
//! the timer, so losing either participant ends the order.
use super::*;

pub(super) const DRILL_RADIUS: f32 = 115.;
pub(super) const COVER_RADIUS: f32 = 65.;

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Service {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub flight: Option<aviation::Flight>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cast: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cast_phase: Option<u8>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_volley: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub treatment: Option<(u32, u32)>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reload_started: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub repaired_at: Option<u32>,
    #[serde(default)]
    pub fishing: u8,
    pub enlisted: Option<u32>,
    pub blows: u32,
    pub promoted: Option<u32>,
    #[serde(default)]
    pub promotion_age: Option<usize>,
    #[serde(default)]
    pub orders: tactics::Orders,
    #[serde(default)]
    pub deeds: Vec<tactics::Deed>,
    #[serde(default)]
    pub wound: Option<(u32, char, i32)>,
}

impl Game {
    pub(super) fn drilling(&self, id: u32) -> Option<u32> {
        self.sites
            .iter()
            .filter(|b| b.kind == 'D')
            .filter_map(|b| b.queue.front())
            .find(|j| j.veteran == Some(id))
            .map(|j| j.remaining)
    }

    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn drill_rate(&self, id: u32) -> u32 {
        let available = self.drill_yard(0, id).ok();
        self.sites
            .iter()
            .find(|b| {
                b.kind == 'D'
                    && (Some(b.id) == available
                        || b.queue.front().is_some_and(|j| j.veteran == Some(id)))
            })
            .map_or(1, Site::training_rate)
    }

    pub(super) fn drill_yard(&self, side: usize, id: u32) -> Result<u32, &'static str> {
        if self.result().is_some() {
            return Err("Match over");
        }
        let n = &self.nations[side];
        if n.age < 2 {
            return Err("Bronze Age");
        }
        let u = self
            .units
            .iter()
            .find(|u| u.id == id && u.side == side && u.kind == 'n')
            .ok_or("Select a Clubman")?;
        if self.drilling(id).is_some() {
            return Err("Retraining");
        }
        let yard = self
            .sites
            .iter()
            .filter(|b| {
                b.side == side
                    && b.kind == 'D'
                    && b.operating()
                    && b.queue.is_empty()
                    && b.pos.distance(u.walk.pos) <= DRILL_RADIUS
                    && b.pos.bank() == u.walk.pos.bank()
            })
            .min_by_key(|b| b.pos.distance(u.walk.pos) as u32)
            .ok_or("Idle Drill Yard within 115")?;
        let (food, wood) = cost('U', 0);
        if n.balance(Resource::Food) < food || n.balance(Resource::Timber) < wood {
            return Err("Gather supplies");
        }
        Ok(yard.id)
    }

    pub(super) fn retrain(&mut self, side: usize, id: u32) -> bool {
        let Ok(yard) = self.drill_yard(side, id) else {
            return false;
        };
        self.pay(side, 'U', yard);
        let job = Training {
            kind: 'U',
            veteran: Some(id),
            order: self.orders.issue(),
            free: false,
            remaining: duration('U'),
        };
        self.sites
            .iter_mut()
            .find(|b| b.id == yard)
            .unwrap()
            .queue
            .push_back(job);
        true
    }

    pub(super) fn promote(&mut self, side: usize, id: u32) {
        let max = self.recruit_hp(side, 'S', false);
        if let Some(u) = self
            .units
            .iter_mut()
            .find(|u| u.id == id && u.side == side && u.kind == 'n')
        {
            u.kind = 'S';
            u.hp = (max - (u.max_hp - u.hp)).max(1);
            u.max_hp = max;
            u.service.promoted = Some(self.time);
            u.service.promotion_age = Some(self.nations[side].age);
        }
    }

    pub(super) fn valid_drills(&self) -> bool {
        let mut recruits = std::collections::HashSet::new();
        self.sites.iter().all(|b| {
            b.queue.iter().enumerate().all(|(i, j)| match j.veteran {
                None => j.kind != 'U',
                Some(id) => {
                    i == 0
                        && j.kind == 'U'
                        && !j.free
                        && recruits.insert(id)
                        && self.units.iter().any(|u| {
                            u.side == b.side
                                && u.kind == 'n'
                                && u.id == id
                                && b.pos.bank() == u.walk.pos.bank()
                                && b.pos.distance(u.walk.pos) <= DRILL_RADIUS
                        })
                }
            })
        })
    }

    // A shield must lie between the shooter and the crew, close to the line of fire.
    pub(super) fn screened(&self, side: usize, crew: Point, from: Point) -> bool {
        let dx = from.0 - crew.0;
        let dy = from.1 - crew.1;
        let length = dx * dx + dy * dy;
        self.units.iter().any(|u| {
            if u.side != side || u.kind != 'S' || u.walk.pos.distance(crew) > COVER_RADIUS {
                return false;
            }
            let x = u.walk.pos.0 - crew.0;
            let y = u.walk.pos.1 - crew.1;
            let dot = x * dx + y * dy;
            dot > 0. && dot < length && (x * dy - y * dx).powi(2) <= 18. * 18. * length
        })
    }
}

#[cfg(test)]
#[path = "bronze_tests.rs"]
mod tests;
