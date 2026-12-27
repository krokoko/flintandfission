//! Vehicle routes never enter the bridge reservation or ground obstacle systems.
use super::*;
use std::collections::VecDeque;
pub fn ship(k: char) -> bool {
    matches!(k, FISHER | 'ò' | 'ó' | aviation::CARRIER | 'ù' | 'ú' | 'ü')
}
pub fn air(k: char) -> bool {
    matches!(k, 'ô' | 'õ' | medicine::FLIGHT | 'ø' | 'û' | 'ý')
}
pub fn rotor(k: char) -> bool {
    matches!(k, medicine::FLIGHT | 'ø' | 'û' | 'ý')
}
pub fn vehicle(k: char) -> bool {
    ship(k) || air(k)
}
pub fn can_hit(k: char, target: char) -> bool {
    if k == FISHER || k == medicine::FLIGHT || transport::capacity(k) > 0 {
        return false;
    }
    if air(target) {
        return matches!(
            k,
            'ô' | 'ü' | 'ý' | 't' | 'ò' | aviation::CARRIER | 'Ê' | 'Ì' | 'Ð' | 'Ò' | 'Ô'
        );
    }
    k != 'ô' || ship(target)
}

impl Game {
    // Coastal targets must be visible. Without a sighting, sweep the river
    // or coast instead of trying to navigate to an inland capital.
    pub(super) fn naval_orders(&mut self, side: usize, sight: Option<&scouting::Sight>) {
        for u in self.units.iter_mut().filter(|u| {
            u.side == side && ship(u.kind) && u.kind != FISHER && u.walk.route.is_empty()
        }) {
            let pos = u.walk.pos;
            let target = self
                .sites
                .iter()
                .filter(|b| {
                    hostile(&self.truces, side, b.side) && sight.is_none_or(|v| v.sees(b.pos))
                })
                .filter_map(|b| self.map.berth(b.pos))
                .filter(|&p| self.map.basin(p) == self.map.basin(pos))
                .min_by_key(|p| p.distance(pos) as u32);
            let dest = target.unwrap_or_else(|| {
                if self.map.river.is_some() {
                    let y = if pos.1 > 330. { 90. } else { 570. };
                    Point(map::Battlefield::channel(y), y)
                } else {
                    let [x, _, width, _] = self.map.bounds;
                    Point(
                        if pos.0 > x + width / 2. {
                            x + 60.
                        } else {
                            x + width - 60.
                        },
                        -55.,
                    )
                }
            });
            if let Some(path) = self.map.course(u.kind, pos, dest) {
                u.walk.route = path;
                u.walk.order = self.orders.issue();
                u.service.orders.mode = Some('f');
            }
        }
    }
}

impl map::Battlefield {
    fn channel(y: f32) -> f32 {
        let a = (y - 80.) * std::f32::consts::TAU / 500.;
        720. + 24. * a.sin() + 6. * (2. * a).sin()
    }
    // Distinguish disconnected basins even when two shores are close.
    fn basin(&self, p: Point) -> Option<usize> {
        if !self.contains(p) {
            return None;
        }
        if self.river.is_some() && (p.0 - Self::channel(p.1)).abs() <= 30. {
            return Some(0);
        }
        if self.sea.iter().any(|s| s.contains(p)) {
            return Some(1);
        }
        self.lakes
            .iter()
            .position(|q| ((q.0 - p.0) / 88.).powi(2) + ((q.1 - p.1) / 60.).powi(2) <= 1.)
            .map(|i| 2 + i)
    }
    pub fn berth(&self, p: Point) -> Option<Point> {
        self.berth_in(p, None, 144.)
    }

    pub(super) fn firing_position(&self, ship: &Squad, target: Point) -> Option<Point> {
        let pos = ship.walk.pos;
        let range = combat::reach(ship.kind);
        if pos.distance(target) <= range {
            return Some(pos);
        }
        self.berth_in(target, Some(self.basin(pos)?), range)
    }

    fn berth_in(&self, p: Point, water: Option<usize>, range: f32) -> Option<Point> {
        (2..=(range / 12.) as usize)
            .flat_map(|i| {
                (0..24).map(move |j| {
                    let a = j as f32 * std::f32::consts::TAU / 24.;
                    Point(
                        p.0 + i as f32 * 12. * a.cos(),
                        p.1 + i as f32 * 12. * a.sin(),
                    )
                })
            })
            .find(|&q| self.basin(q).is_some_and(|i| water.is_none_or(|w| w == i)))
    }
    fn clear_sea(&self, a: Point, b: Point) -> bool {
        self.islands.iter().all(|&Point(x, y)| {
            !navigation::Block::sea(x - 160., x + 160., y - 100., y + 100.).cuts(a, b)
                && !navigation::Block::sea(x - 48., x + 48., y + 100., 0.).cuts(a, b)
        })
    }
    pub fn course(&self, k: char, a: Point, b: Point) -> Option<VecDeque<Point>> {
        if !self.contains(b) {
            return None;
        }
        let mut path = VecDeque::new();
        if ship(k) {
            let basin = self.basin(a)?;
            if self.basin(b) != Some(basin) {
                return None;
            }
            if basin == 0 {
                let mut y = a.1;
                while (b.1 - y).abs() > 28. {
                    y += 24. * (b.1 - y).signum();
                    path.push_back(Point(Self::channel(y), y));
                }
            } else if basin == 1 && !self.clear_sea(a, b) {
                // The north passage connects every island. Leave each inlet
                // on its own side of the causeway before heading offshore.
                let exit = |p: Point| {
                    let mut x = p.0;
                    for &Point(cx, cy) in &self.islands {
                        if p.1 >= cy + 100. && (x - cx).abs() <= 160. {
                            x = cx + 180. * (x - cx).signum();
                        }
                    }
                    [Point(x, p.1), Point(x, self.bounds[1] + 24.)]
                };
                path.extend(exit(a));
                path.extend(exit(b).into_iter().rev());
                let mut prev = a;
                for &q in path.iter().chain([&b]) {
                    if !self.clear_sea(prev, q) {
                        return None;
                    }
                    prev = q;
                }
            }
        }
        path.push_back(b);
        Some(path)
    }
    pub fn destination(&self, k: char, p: Point) -> Option<Point> {
        if ship(k) && self.basin(p).is_none() {
            self.berth(p)
        } else {
            Some(p)
        }
    }
    pub fn launch(&self, k: char, site: Point) -> Option<Point> {
        if ship(k) {
            self.berth(site)
        } else {
            [62., -62.]
                .into_iter()
                .map(|dx| Point(site.0 + dx, site.1 + 14.))
                .find(|&p| self.contains(p))
        }
    }
    pub fn rally_allowed(&self, k: char, site: Point, p: Point) -> bool {
        match k {
            '[' => self
                .berth(site)
                .and_then(|q| self.course('ò', q, p))
                .is_some(),
            ']' => self.contains(p),
            _ => self.land(p),
        }
    }
    pub fn valid_vehicle(&self, u: &Squad) -> bool {
        let mut prev = u.walk.pos;
        if !self.contains(prev)
            || !matches!(u.service.orders.mode, None | Some('h' | 'f' | 'a'))
            || ship(u.kind) && self.basin(prev).is_none()
        {
            return false;
        }
        u.walk.route.iter().all(|&p| {
            let valid = self.contains(p)
                && (!ship(u.kind)
                    || self.basin(prev) == self.basin(p)
                        && match self.basin(p) {
                            Some(0) => (prev.1 - p.1).abs() <= 29.,
                            Some(1) => self.clear_sea(prev, p),
                            _ => true,
                        });
            prev = p;
            valid
        })
    }
}

// A shoal is renewable. Its position is part of the map, so saving only
// needs to preserve the work already done aboard each boat.
pub(super) const FISHER: char = '·';
pub(super) const HAUL: u8 = 80;
pub(super) const RADIUS: f32 = 38.;

impl map::Battlefield {
    pub(super) fn shoals(&self) -> Vec<Point> {
        let mut spots = self.lakes.clone();
        if self.river.is_some() {
            for y in [130., 330., 530.] {
                spots.push(Point(Self::channel(y), y));
            }
        }
        if !self.sea.is_empty() {
            let [left, north, width, _] = self.bounds;
            let mut y = -110.;
            while y > north + 48. {
                let mut x = left + 130.;
                while x < left + width - 48. {
                    let p = Point(x, y);
                    if self.basin(p) == Some(1) && self.islands.iter().all(|q| q.distance(p) > 205.)
                    {
                        spots.push(p);
                    }
                    x += 260.;
                }
                y -= 225.;
            }
        }
        spots
    }
}

impl Game {
    pub(super) fn fish(&mut self) {
        if !self.units.iter().any(|u| u.kind == FISHER) {
            return;
        }
        let shoals = self.map.shoals();
        let docks: Vec<_> = self
            .sites
            .iter()
            .filter(|b| b.kind == '[' && b.operating())
            .filter_map(|b| Some((b.side, self.map.basin(self.map.berth(b.pos)?)?)))
            .collect();
        let mut occupied = Vec::new();
        for u in self.units.iter_mut().filter(|u| u.kind == FISHER) {
            let p = u.walk.pos;
            let spot = self
                .map
                .basin(p)
                .filter(|&water| u.walk.route.is_empty() && docks.contains(&(u.side, water)))
                .and_then(|water| {
                    shoals
                        .iter()
                        .position(|&q| p.distance(q) <= RADIUS && self.map.basin(q) == Some(water))
                });
            let Some(i) = spot else {
                u.service.fishing = 0;
                continue;
            };
            if occupied.contains(&(i, u.side)) {
                u.service.fishing = 0;
                continue;
            }
            occupied.push((i, u.side));
            // Keep zero exclusive to inactive boats, even on the payout tick.
            u.service.fishing = u.service.fishing % HAUL + 1;
            if u.service.fishing == HAUL {
                let catch = if self.water.impaired() { 4 } else { 8 };
                self.nations[u.side].change(Resource::Food, catch);
            }
        }
    }
}

#[cfg(test)]
#[path = "vehicle_tests.rs"]
mod tests;
