//! Sorties run in simulation tenths. A fuel diversion preserves the last
//! destination independently of the current flight path.
use super::*;

pub(super) const TANK: u32 = 3000;
const RESERVE: u32 = TANK / 5;
pub(super) const CARRIER: char = '÷';

#[derive(Serialize, Deserialize)]
pub(super) struct Flight {
    pub fuel: u32,
    mission: Option<Point>,
    pub returning: bool,
    pub circling: bool,
    pub stranded: bool,
}
impl Flight {
    pub(super) fn tracking(&self, pos: Point) -> bool {
        self.returning || self.mission.is_some_and(|p| p.distance(pos) < 12.)
    }

    pub fn valid(&self, g: &Game, u: &Squad) -> bool {
        vehicles::air(u.kind)
            && (1..=TANK).contains(&self.fuel)
            && (vehicles::rotor(u.kind) || self.mission.is_some())
            && self.mission.is_none_or(|p| g.map.contains(p))
            && !(self.circling && (vehicles::rotor(u.kind) || self.returning))
            && !(self.stranded && self.returning)
    }
}

pub(super) struct Station {
    side: usize,
    pos: Point,
    rotor_only: bool,
}
impl Game {
    pub(super) fn stations(&self) -> Vec<Station> {
        self.sites
            .iter()
            .filter(|b| b.operating() && (b.kind == ']' || (b.kind == 'I' && b.ward() >= 3)))
            .map(|b| Station {
                side: b.side,
                pos: b.pos,
                rotor_only: b.kind == 'I',
            })
            .chain(
                self.units
                    .iter()
                    .filter(|u| u.kind == CARRIER)
                    .map(|u| Station {
                        side: u.side,
                        pos: u.walk.pos,
                        rotor_only: false,
                    }),
            )
            .collect()
    }
}

impl Squad {
    pub(super) fn flight_order(&mut self) {
        if !vehicles::air(self.kind) {
            return;
        }
        let current = self.service.flight.as_ref();
        let fuel = current.map_or(TANK, |a| a.fuel);
        let mission = self
            .walk
            .route
            .back()
            .copied()
            .or_else(|| (!vehicles::rotor(self.kind)).then_some(self.walk.pos));
        self.service.flight = Some(Flight {
            fuel,
            mission,
            returning: current.is_some_and(|a| a.returning),
            circling: false,
            stranded: current.is_some_and(|a| a.stranded),
        });
    }

    // Return true only for a helicopter arriving at a deployment order.
    pub(super) fn fly(&mut self, map: &map::Battlefield, stations: &[Station], speed: f32) -> bool {
        if self.service.flight.is_none() {
            self.flight_order();
        }
        let f = self.service.flight.as_mut().unwrap();
        let rotor = vehicles::rotor(self.kind);
        let pos = self.walk.pos;
        let base = stations
            .iter()
            .filter(|s| s.side == self.side && (rotor || !s.rotor_only))
            .map(|s| s.pos)
            .min_by(|a, b| pos.distance(*a).total_cmp(&pos.distance(*b)));
        // Even in snow there must be enough range to reach the runway.
        let cruise = epochs::troop(self.kind).unwrap().speed;
        let reserve = base.map_or(RESERVE, |p| {
            RESERVE.max((pos.distance(p) / (cruise * 0.8)).ceil() as u32 + 20)
        });
        f.stranded = base.is_none() && f.fuel <= RESERVE;
        f.fuel = f.fuel.saturating_sub(1);
        if let Some(p) = base
            && (f.returning || f.fuel <= reserve)
        {
            // A hovering aircraft has already consumed its route. Keep its
            // station across the diversion, but never invent a medic drop.
            if !f.returning && rotor && self.kind != medicine::FLIGHT && f.mission.is_none() {
                f.mission = Some(pos);
            }
            f.returning = true;
            f.circling = false;
            self.walk.route.clear();
            self.walk.route.push_back(p);
            self.walk.advance(speed);
            if self.walk.route.is_empty() {
                // Touch and go. A moving deck is sampled afresh every tick.
                f.fuel = TANK;
                f.returning = false;
                if let Some(q) = f.mission {
                    self.walk.route.push_back(q);
                }
            }
            return false;
        }
        if f.returning {
            f.returning = false;
            self.walk.route.clear();
            self.walk.route.extend(f.mission);
        }
        if rotor {
            let ordered = !self.walk.route.is_empty();
            self.walk.advance(speed);
            if ordered && self.walk.route.is_empty() {
                f.mission = None;
                return true;
            }
            return false;
        }
        // Queue the next circuit before crossing the final waypoint so the
        // aircraft spends its entire movement budget, even at the join.
        if self.walk.route.is_empty()
            || (self.walk.route.len() == 1 && pos.distance(self.walk.route[0]) <= speed)
        {
            f.circling = true;
            let center = f.mission.unwrap_or(pos);
            let [x, y, w, h] = map.bounds;
            let cx = center.0.clamp(x + 90., x + w - 90.);
            let cy = center.1.clamp(y + 96., y + h - 48.);
            // A triangular circuit with clipped corners. Stagger the starting
            // vertex so a formation fans out instead of stacking on one leg.
            let offsets = [
                (-18., -66.),
                (0., -81.),
                (18., -66.),
                (72., 24.),
                (74., 42.),
                (54., 48.),
                (-54., 48.),
                (-74., 42.),
                (-72., 24.),
            ];
            let offset = (self.id as usize % 3) * 3;
            for i in 0..offsets.len() {
                let (dx, dy) = offsets[(i + offset) % offsets.len()];
                self.walk.route.push_back(Point(cx + dx, cy + dy));
            }
        }
        self.walk.advance(speed);
        false
    }
}
