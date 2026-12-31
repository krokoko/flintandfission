//! Each commander surveys the map independently. No enemy start coordinates
//! are inputs to the search pattern or to a fogged raid order.
use super::*;

pub(super) fn radius(kind: char, range: f32, improved: bool) -> f32 {
    match kind {
        'v' => 330.,
        '1' => 340. + ((range - 155.) / 30.).max(0.) * 80.,
        'G' if improved => 340.,
        'c' => 190.,
        'd' => 390.,
        'Õ' => 326.,
        k if epochs::troop(k).is_some() => {
            if matches!(k, 'Î' | 'Ò') {
                360.
            } else {
                305.
            }
        }
        'n' | 'r' | 'k' | 'i' | 'S' | 'R' | 'B' | 'L' | 'M' => 245.,
        _ => 135f32.max(range + 16.),
    }
}

#[derive(Serialize, Deserialize)]
struct Report {
    owner: usize,
    pos: Point,
    settlement: bool,
    #[serde(default)]
    armed: bool,
    #[serde(default)]
    danger: u16,
    seen: u32,
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Recon {
    reports: Vec<Report>,
    deposits: Vec<bool>,
    pending: Vec<Point>,
}

pub(super) fn economic_site(kind: char) -> bool {
    matches!(kind, 'f' | 'w' | '4' | '5' | 'l' | 'y' | 'X')
}

// Last observed garrison cost in equivalent travel distance. It fades as the report ages.
fn guard_cost(
    rules: &rules::Rules,
    units: &[Squad],
    sites: &[Site],
    owner: usize,
    p: Point,
    sight: Option<&Sight>,
) -> u16 {
    let near = |q: Point| q.distance(p) <= 240. && sight.is_none_or(|v| v.sees(q));
    let towers = sites
        .iter()
        .filter(|b| rules.team(b.side) == rules.team(owner) && b.range() > 0. && near(b.pos))
        .count();
    let guards = units
        .iter()
        .filter(|u| {
            rules.team(u.side) == rules.team(owner) && epochs::fighter(u.kind) && near(u.walk.pos)
        })
        .count();
    (towers * 200 + guards * 65).min(900) as u16
}
pub(super) struct Sight {
    sources: Vec<(Point, f32)>,
    origin: Point,
}
impl Sight {
    pub(super) fn sees(&self, p: Point) -> bool {
        // Match the browser's 16-unit cell centres and rounded actor coordinates.
        let center = |a: f32, start: f32| start + ((a.round() - start) / 16.).floor() * 16. + 8.;
        let cell = Point(center(p.0, self.origin.0), center(p.1, self.origin.1));
        self.sources
            .iter()
            .any(|&(q, r)| (q.0 - cell.0).powi(2) + (q.1 - cell.1).powi(2) <= r * r)
    }
}

impl Game {
    pub(super) fn sight(&self, side: usize) -> Sight {
        let front = self.forecast(0);
        let mut sources = Vec::new();
        let mut add = |p: Point, r| {
            sources.push((
                Point(p.0.round(), p.1.round()),
                (r + self.map.high_ground(p)) * weather::Front::visibility(front, p),
            ))
        };
        for b in &self.sites {
            if b.side == side && b.ready() {
                add(
                    b.pos,
                    radius(b.kind, b.range(), b.works.upgraded).max(b.perimeter()),
                );
            }
        }
        for w in &self.workers {
            if w.side == side && !w.sheltered() {
                add(w.walk.pos, radius('c', 0., false));
            }
        }
        for u in &self.units {
            if u.side == side {
                add(u.walk.pos, radius(u.kind, 0., false));
            }
        }
        sources.extend(
            self.nations[side]
                .orbit
                .passes
                .iter()
                .map(|p| (p.target, p.radius)),
        );
        Sight {
            sources,
            origin: Point(self.map.bounds[0], self.map.bounds[1]),
        }
    }
    /// Enable private exploration for a new match or upgrade a pre-scouting fog save.
    pub fn enable_scouting(&mut self) {
        if !self.recon.is_empty() {
            return;
        }
        self.recon = (0..self.nations.len())
            .map(|_| Recon {
                deposits: vec![false; self.stock.len()],
                ..Default::default()
            })
            .collect();
    }
    pub(super) fn valid_recon(&self) -> bool {
        self.recon.is_empty()
            || (self.recon.len() == self.nations.len()
                && self.recon.iter().enumerate().all(|(side, m)| {
                    m.deposits.len() == self.stock.len()
                        && m.pending.len() <= 256
                        && m.pending.iter().all(|&p| self.map.land(p))
                        && m.reports.iter().all(|r| {
                            r.owner != side
                                && r.owner < self.nations.len()
                                && r.seen <= self.time
                                && r.danger <= 900
                                && self.map.land(r.pos)
                        })
                }))
    }

    // Sweep the mainland in overlapping strips. Check distant corners first
    // on wide maps, then fill gaps from the nearest remaining waypoint.
    fn survey_points(&self) -> Vec<Point> {
        if self.size == 0 {
            return self
                .map
                .camps
                .iter()
                .rev()
                .map(|p| Point(p.0 + (map::FORDS.center().0 - p.0).signum() * 180., p.1))
                .collect();
        }
        let [left, top, width, height] = self.map.bounds;
        let axis = |length: f32| {
            const MARGIN: f32 = 360.;
            let interior = length - 2. * MARGIN;
            let n = (interior / 500.).ceil() as usize;
            (0..=n)
                .map(|i| MARGIN + i as f32 * interior / n as f32)
                .collect::<Vec<_>>()
        };
        let mut points = Vec::new();
        let ys = axis(top + height);
        for x in axis(width) {
            for &y in &ys {
                points.push(Point(left + x, y));
            }
        }
        points.extend(
            self.map
                .regions
                .iter()
                .filter(|r| r.kind == regions::Biome::Cave)
                .map(|r| r.pos),
        );
        points
    }

    pub(super) fn scout(&mut self, side: usize, center: u32) -> Option<Sight> {
        if self.recon.is_empty() {
            return None;
        }
        let sight = self.sight(side);
        if self.recon[side].pending.is_empty() {
            self.recon[side].pending = self.survey_points();
        }
        let memory = &mut self.recon[side];
        // A sighting expires when the location is checked, not when an unseen
        // building changes. Defeat is announced to all surviving commanders.
        memory
            .reports
            .retain(|r| self.nations[r.owner].keep > 0 && !sight.sees(r.pos));
        for b in &self.sites {
            if b.side != side && sight.sees(b.pos) {
                memory.reports.push(Report {
                    owner: b.side,
                    pos: b.pos,
                    settlement: b.kind == 'v',
                    armed: b.range() > 0.,
                    seen: self.time,
                    danger: guard_cost(
                        &self.rules,
                        &self.units,
                        &self.sites,
                        b.side,
                        b.pos,
                        Some(&sight),
                    ),
                });
            }
        }
        for (i, &pos) in self.map.deposits.iter().enumerate() {
            if sight.sees(pos) {
                memory.deposits[i] = self.stock[i] > 0;
            }
        }
        memory.pending.retain(|p| {
            !self
                .units
                .iter()
                .any(|u| u.side == side && u.kind == 'd' && u.walk.pos.distance(*p) < 120.)
        });
        let scouts: Vec<_> = self
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| u.side == side && u.kind == 'd')
            .map(|(i, _)| i)
            .collect();
        let wanted = if self.size >= 2 { 2 } else { 1 };
        if scouts.len() < wanted
            && !memory.reports.iter().any(|r| r.settlement)
            && self
                .sites
                .iter()
                .any(|b| b.id == center && b.queue.is_empty())
            && self.workers.iter().filter(|w| w.side == side).count() >= 5
        {
            self.act(side, 'd', center);
        }
        for i in scouts {
            if !self.units[i].walk.route.is_empty() {
                continue;
            }
            if let Some(pos) = self
                .ruins()
                .iter()
                .filter(|s| s.clear() && sight.sees(s.ruin))
                .map(|s| s.ruin)
                .filter(|p| self.units[i].walk.pos.distance(*p) <= 160.)
                .min_by_key(|p| self.units[i].walk.pos.distance(*p) as u32)
                && let Some(lane) = {
                    let paths = self.paths(side);
                    self.units[i].walk.plan(pos, None, &paths)
                }
            {
                self.units[i].lane = lane;
                self.units[i].walk.order = self.orders.issue();
                continue;
            }
            self.dispatch_scout(side, i);
        }
        Some(sight)
    }

    // Spend at most three idle fighters on a local expedition. Orders to
    // defend the town take priority. Use the same visibility as the scout.
    pub(super) fn contest_ruin(&mut self, side: usize, sight: Option<&Sight>) {
        if !matches!(self.frontier, Some(frontier::Frontier::Fields { .. })) {
            return;
        }
        let seen = |p| sight.is_none_or(|s| s.sees(p));
        let candidates = self
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| u.kind == 'd' && u.side == side)
            .flat_map(|(i, u)| {
                self.ruins()
                    .iter()
                    .filter(|s| s.claimed.is_none() && seen(s.ruin))
                    .filter(|s| s.clear() || s.guards.iter().any(|w| w.hp > 0 && seen(w.pos)))
                    .map(move |s| (i, s, u.walk.pos.distance(s.ruin)))
            })
            .filter(|(_, _, d)| sight.is_none() || *d < 390.);
        let Some((mut index, site, distance)) = candidates.clone().min_by_key(|c| c.2 as u32)
        else {
            return;
        };
        let paths = self.paths(side);
        let pos = site.ruin;
        let mut dest = pos;
        if let Some(guard) = site.guards.iter().find(|w| w.hp > 0 && seen(w.pos)) {
            let open = candidates
                .filter(|(_, s, _)| s.clear())
                .min_by_key(|c| c.2 as u32)
                .map(|(i, s, _)| (i, s.ruin));
            let (target, goal) = (guard.id, guard.pos);
            let mut escort: Vec<_> = self
                .units
                .iter()
                .enumerate()
                .filter(|(_, u)| {
                    u.side == side
                        && epochs::can_focus(u.kind)
                        && !vehicles::vehicle(u.kind)
                        && u.walk.route.is_empty()
                        && u.service.orders.mode.is_none()
                        && u.walk.pos.distance(pos) < 650.
                        && self.drilling(u.id).is_none()
                })
                .map(|(i, u)| (u.walk.pos.distance(pos) as u32, i))
                .collect();
            // A single expedition is enough. Repeated decisions must not
            // drain the defending army while the first group is en route.
            let assigned = self
                .units
                .iter()
                .any(|u| u.side == side && u.service.orders.follow == Some(target));
            dest = self.map.camps[side];
            if !assigned && escort.len() >= 3 {
                escort.sort_unstable();
                for &(_, i) in escort.iter().take(3) {
                    let unit = &mut self.units[i];
                    if let Some(lane) = unit.walk.plan(goal, None, &paths) {
                        unit.lane = lane;
                        unit.walk.order = self.orders.issue();
                        unit.service.orders = tactics::Orders {
                            mode: Some('a'),
                            follow: Some(target),
                            ..Default::default()
                        };
                    }
                }
            } else if let Some((scout, prize)) = open {
                index = scout;
                dest = prize;
            }
            if dest == self.map.camps[side] && distance > 195. {
                return;
            }
        }
        let unit = &mut self.units[index];
        if unit.walk.route.back() != Some(&dest)
            && let Some(lane) = unit.walk.plan(dest, None, &paths)
        {
            unit.lane = lane;
            unit.walk.order = self.orders.issue();
        }
    }

    fn dispatch_scout(&mut self, side: usize, index: usize) {
        let obstacles = self.paths(side);
        let home = self.map.camps[side];
        let pos = self.units[index].walk.pos;
        let [left, top, width, height] = self.map.bounds;
        let pending = &mut self.recon[side].pending;
        // Frontier starts are dispersed. Survey the outskirts before the interior.
        pending.sort_by_key(|p| {
            let edge = (p.0 - left)
                .min(left + width - p.0)
                .min(p.1)
                .min(top + height - p.1);
            let corner =
                (p.0 - left).min(left + width - p.0) <= 361. && p.1.min(top + height - p.1) <= 361.;
            let priority = if p.distance(home) < 300. {
                3
            } else if corner {
                0
            } else if edge <= 361. {
                1
            } else {
                2
            };
            (priority, pos.distance(*p) as u32)
        });
        let reserved: Vec<_> = self
            .units
            .iter()
            .filter(|u| u.side == side && u.kind == 'd')
            .filter_map(|u| u.walk.route.back().copied())
            .collect();
        let unit = &mut self.units[index];
        for p in pending.clone() {
            if reserved.iter().any(|q| q.distance(p) < 120.) {
                continue;
            }
            // A waypoint may be occupied by a new building or terrain.
            // Survey it from the closest free edge instead of skipping the district.
            let approach = [(0., 0.), (0., -78.), (0., 78.), (-110., 0.), (110., 0.)]
                .into_iter()
                .map(|(dx, dy)| Point(p.0 + dx, p.1 + dy))
                .filter(|&q| self.map.land(q))
                .find_map(|q| unit.walk.plan(q, None, &obstacles));
            if let Some(lane) = approach {
                unit.lane = lane;
                unit.walk.order = self.orders.issue();
                break;
            }
            pending.retain(|&q| q != p);
        }
    }

    pub(super) fn forget_herd(&mut self, i: usize) {
        for memory in &mut self.recon {
            memory.deposits[i] = false;
        }
    }
    pub(super) fn known_deposit(&self, side: usize, index: usize) -> bool {
        self.map.deposit_visible(index, self.nations[side].surveyed)
            && self
                .recon
                .get(side)
                .map_or_else(|| self.stock[index] > 0, |m| m.deposits[index])
    }

    // Only use previously observed positions under fog. Reports expire after a minute.
    pub(super) fn battery_near(&self, side: usize, target: Point) -> Option<Point> {
        let hostile_near = |owner: usize, p: Point| {
            hostile(&self.truces, side, owner)
                && self.nations[owner].keep > 0
                && p.distance(target) <= 300.
        };
        let distance = |p: &Point| p.distance(self.map.camps[side]) as u32;
        if let Some(memory) = self.recon.get(side) {
            memory
                .reports
                .iter()
                .filter(|r| {
                    r.armed && self.time.saturating_sub(r.seen) < 60 && hostile_near(r.owner, r.pos)
                })
                .map(|r| r.pos)
                .min_by_key(distance)
        } else {
            self.sites
                .iter()
                .filter(|b| b.range() > 0. && hostile_near(b.side, b.pos))
                .map(|b| b.pos)
                .min_by_key(distance)
        }
    }

    pub(super) fn known_settlement(&self, side: usize, p: Point) -> bool {
        self.recon.get(side).map_or_else(
            || self.map.camps.contains(&p),
            |memory| {
                memory
                    .reports
                    .iter()
                    .any(|r| r.settlement && r.pos == p && hostile(&self.truces, side, r.owner))
            },
        )
    }
    // A diversion needs fresh intelligence. Never infer a site's current
    // staffing or defenses from an old settlement report.
    pub(super) fn exposed_supply(
        &self,
        side: usize,
        town: Point,
        sight: Option<&Sight>,
    ) -> Option<Point> {
        let owner = if let Some(memory) = self.recon.get(side) {
            memory
                .reports
                .iter()
                .find(|r| r.settlement && r.pos == town)?
                .owner
        } else {
            self.map.camps.iter().position(|&p| p == town)?
        };
        if !hostile(&self.truces, side, owner) || self.nations[owner].keep == 0 {
            return None;
        }
        let visible = |p| sight.is_none_or(|v| v.sees(p));
        self.sites
            .iter()
            .filter(|b| {
                b.side == owner
                    && visible(b.pos)
                    && economic_site(b.kind)
                    && b.operating()
                    && (b.kind != 'f' || b.yield_left > 0)
                    && (150.0..=620.0).contains(&b.pos.distance(town))
                    && guard_cost(&self.rules, &self.units, &self.sites, owner, b.pos, sight) == 0
            })
            .min_by_key(|b| {
                let staffed = self
                    .workers
                    .iter()
                    .filter(|w| {
                        w.side == owner
                            && !w.sheltered()
                            && visible(w.walk.pos)
                            && w.walk.pos.distance(b.pos) <= 100.
                    })
                    .count();
                (
                    std::cmp::Reverse(staffed),
                    b.pos.distance(self.map.camps[side]) as u32,
                    b.id,
                )
            })
            .map(|b| b.pos)
    }

    pub(super) fn raid_target(&self, side: usize) -> Option<Point> {
        let home = self.map.camps[side];
        if let Some(memory) = self.recon.get(side) {
            return memory
                .reports
                .iter()
                .filter(|r| self.nations[r.owner].keep > 0 && hostile(&self.truces, side, r.owner))
                .min_by_key(|r| {
                    (
                        !r.settlement,
                        r.pos.distance(home) as u32
                            + u32::from(r.danger)
                                .saturating_sub((self.time - r.seen).saturating_mul(10)),
                        r.owner,
                    )
                })
                .map(|r| r.pos);
        }
        self.map
            .camps
            .iter()
            .enumerate()
            .filter(|(s, _)| hostile(&self.truces, side, *s) && self.nations[*s].keep > 0)
            .min_by_key(|(owner, p)| {
                p.distance(home) as u32
                    + u32::from(guard_cost(
                        &self.rules,
                        &self.units,
                        &self.sites,
                        *owner,
                        **p,
                        None,
                    ))
            })
            .map(|(_, p)| *p)
    }
}

// One observation per visible fighter, discarded at the next command.
// Full-map games use the same history without enabling exploration.
#[derive(Default, Serialize, Deserialize)]
pub(super) struct Contacts {
    seen: u32,
    positions: std::collections::BTreeMap<u32, Point>,
}
impl Game {
    pub(super) fn valid_contacts(&self) -> bool {
        self.contacts.is_empty()
            || (self.size >= 2
                && self.contacts.len() == self.nations.len()
                && self.contacts.iter().all(|m| {
                    m.seen <= self.time
                        && m.positions
                            .iter()
                            .all(|(&id, &p)| id > 0 && id < self.next_id && self.map.contains(p))
                }))
    }

    pub(super) fn observe_approaches(&mut self, side: usize, sight: Option<&Sight>) {
        if self.size < 2 {
            return;
        }
        self.contacts
            .resize_with(self.nations.len(), Contacts::default);
        let memory = &mut self.contacts[side];
        memory.seen = self.time;
        memory.positions.clear();
        for u in &self.units {
            if hostile(&self.truces, side, u.side)
                && epochs::fighter(u.kind)
                && sight.is_none_or(|s| s.sees(u.walk.pos))
                && self.sites.iter().any(|b| {
                    b.side == side
                        && b.kind == 'v'
                        && b.operating()
                        && u.walk.pos.distance(b.pos) < 900.
                })
            {
                memory.positions.insert(u.id, u.walk.pos);
            }
        }
    }

    pub(super) fn warning_range(&self, side: usize, u: &Squad, base: Point) -> bool {
        let previous = self
            .contacts
            .get(side)
            .filter(|m| m.seen.checked_add(1) == Some(self.time))
            .and_then(|m| m.positions.get(&u.id));
        let distance = base.distance(u.walk.pos);
        let normal = if base == self.map.camps[side] {
            600.
        } else {
            260.
        };
        if distance < normal && (previous.is_none() || epochs::siege(u.kind) || distance < 160.) {
            return true;
        }
        distance < normal + 160. && previous.is_some_and(|p| p.distance(base) > distance + 5.)
    }
}

#[cfg(test)]
#[path = "scouting_tests.rs"]
mod tests;
