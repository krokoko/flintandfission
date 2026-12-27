//! A station authorizes launches. Missions and recharge clocks belong to the
//! civilization, so demolishing the uplink cannot reset or recall them.
use super::*;

pub const STATION: char = 'µ';
pub const SCAN_COST: u64 = 100;
pub const LASER_COST: u64 = 1000;
pub const BLAST: f32 = 210.;
pub const WARNING: u32 = 8;
pub const RECHARGE: u32 = 300;
pub const PASS: u32 = 90;
pub const SIGHT: f32 = 340.;

#[derive(Default, Serialize, Deserialize)]
pub struct Orbit {
    pub passes: Vec<Satellite>,
    pub strike: Option<Strike>,
}
#[derive(Serialize, Deserialize)]
pub struct Satellite {
    pub target: Point,
    pub radius: f32,
    pub until: u32,
}
#[derive(Serialize, Deserialize)]
pub struct Strike {
    pub target: Point,
    pub impact: u32,
    pub ready: u32,
}

impl Game {
    pub(super) fn orbital_gate(
        &self,
        side: usize,
        station: &Site,
        laser: bool,
        grid: &power::Network,
    ) -> Result<(), &'static str> {
        let n = &self.nations[side];
        if station.kind != STATION || station.side != side || !station.operating() || n.keep <= 0 {
            return Err("Station offline");
        }
        let tier = station.power_tier();
        let cost = if laser {
            if tier < 2 {
                return Err("Requires Zenith Array");
            }
            if n.orbit.strike.is_some() {
                return Err("Recharging");
            }
            LASER_COST
        } else {
            if n.orbit.passes.len() >= if tier == 0 { 1 } else { 2 } {
                return Err("Satellites deployed");
            }
            SCAN_COST
        };
        if !n.godmode && !grid.connected.contains(&station.id) {
            return Err("Grid disconnected");
        }
        // Even free construction requires a charged Zenith Array.
        if (laser || !n.godmode) && n.ledger.energy < cost {
            return Err("Insufficient energy");
        }
        Ok(())
    }
    pub fn launch_orbital(&mut self, side: usize, id: u32, laser: bool, target: Point) -> bool {
        if self.result().is_some() || !self.map.contains(target) || side >= self.nations.len() {
            return false;
        }
        let Some(station) = self.sites.iter().find(|b| b.id == id) else {
            return false;
        };
        if self
            .orbital_gate(side, station, laser, &self.network(side))
            .is_err()
        {
            return false;
        }
        let n = &mut self.nations[side];
        if laser || !n.godmode {
            n.ledger.energy -= if laser { LASER_COST } else { SCAN_COST };
        }
        if laser {
            n.orbit.strike = Some(Strike {
                target,
                impact: self.time + WARNING,
                ready: self.time + RECHARGE,
            });
        } else {
            let advanced = station.power_tier() > 0;
            n.orbit.passes.push(Satellite {
                target,
                radius: if advanced { SIGHT * 1.5 } else { SIGHT },
                until: self.time + if advanced { PASS * 2 } else { PASS },
            });
        }
        true
    }
    pub(super) fn resolve_orbits(&mut self, hits: &mut std::collections::BTreeMap<u32, i32>) {
        for n in &self.nations {
            if let Some(s) = &n.orbit.strike
                && s.impact == self.time
            {
                self.destroy_zone(hits, |p| p.distance(s.target) <= BLAST);
            }
        }
        for n in &mut self.nations {
            n.orbit.passes.retain(|p| p.until > self.time);
            if n.orbit
                .strike
                .as_ref()
                .is_some_and(|s| s.ready <= self.time)
            {
                n.orbit.strike = None;
            }
        }
    }
    pub(super) fn valid_orbits(&self) -> bool {
        self.nations.iter().enumerate().all(|(side, n)| {
            let orbit = &n.orbit;
            self.sites
                .iter()
                .filter(|b| b.side == side && b.kind == STATION)
                .count()
                <= 1
                && orbit.passes.len() <= 2
                && orbit.passes.iter().all(|p| {
                    let duration = if p.radius == SIGHT {
                        PASS
                    } else if p.radius == SIGHT * 1.5 {
                        2 * PASS
                    } else {
                        return false;
                    };
                    n.age >= 12
                        && self.map.contains(p.target)
                        && p.until > self.time
                        && p.until >= duration
                        && p.until - self.time <= duration
                })
                && orbit.strike.as_ref().is_none_or(|s| {
                    n.age >= 13
                        && self.map.contains(s.target)
                        && s.ready > self.time
                        && s.ready >= RECHARGE
                        && s.ready - self.time <= RECHARGE
                        && s.impact == s.ready - RECHARGE + WARNING
                })
        })
    }
}
