//! The first water model uses one shared catchment per skirmish.
use super::*;

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Water {
    pub pollution: u32,
    pub warning: u8,
    // Existing v9 saves only record the whole seconds shown on the gauge.
    #[serde(default)]
    warning_steps: u8,
}
impl Water {
    pub fn discharge(&mut self) {
        self.pollution = self.pollution.saturating_add(1);
        if self.pollution == 6 {
            self.warning = 30
        }
    }
    pub fn valid(&self) -> bool {
        self.warning <= 30
            && self.warning_steps < 10
            && (self.warning > 0 || self.warning_steps == 0)
            && (self.pollution >= 6 || self.warning == 0)
    }
    pub fn advance_warning(&mut self) {
        if self.warning == 0 {
            return;
        }
        self.warning_steps += 1;
        if self.warning_steps == 10 {
            self.warning -= 1;
            self.warning_steps = 0;
        }
    }
    pub fn impaired(&self) -> bool {
        self.pollution >= 6 && self.warning == 0
    }
}
impl Site {
    pub(super) fn field(&self) -> bool {
        matches!(self.kind, 'f' | 'F')
    }
    pub(super) fn cooperative(&self) -> bool {
        self.works.branch == engineering::Specialization::Cooperative
    }
}
impl Game {
    pub(super) fn water_access(&self, pos: Point) -> bool {
        if let Some(river) = self.map.river {
            (pos.0 - river.center().0).abs() <= 310.
        } else {
            (self.terrain.ocean > 0 && pos.1 <= 140.)
                || self
                    .map
                    .region(pos)
                    .is_some_and(|r| r.kind == regions::Biome::Floodplain)
                || self.map.lakes.iter().any(|q| q.distance(pos) <= 240.)
        }
    }
    pub fn pollution(&self) -> u32 {
        self.water.pollution
    }
    pub(super) fn filter_water(&mut self) {
        if self.water.pollution == 0 {
            return;
        }
        if self.time.is_multiple_of(20) {
            for b in self.sites.iter().filter(|b| b.kind == 'P' && b.operating()) {
                self.water.pollution = self
                    .water
                    .pollution
                    .saturating_sub(1 + u32::from(b.works.upgraded));
            }
        }
        if self.water.pollution < 6 {
            self.water.warning = 0;
            self.water.warning_steps = 0;
        }
    }
}
