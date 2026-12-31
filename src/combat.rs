//! Acquire targets each movement step. Resolve one simultaneous volley per second.
use super::*;
use ordnance::Source;
use std::collections::BTreeMap;

pub(super) const ALERT_RADIUS: f32 = 155.;
pub(super) const TOWER_RANGE: f32 = 155.;
pub(super) fn matchup_bonus(attacker: char, target: char) -> i32 {
    let form = |k| epochs::troop(k).map(|t| t.form);
    match (form(attacker), form(target)) {
        (Some("pike"), Some("horse" | "horsebow" | "horsegun")) => 6,
        (Some("horse" | "blade"), Some("gun" | "crossbow")) => 4,
        (Some("tank"), Some("car")) => 6,
        _ => 0,
    }
}

pub(super) fn reach(kind: char) -> f32 {
    if let Some(t) = epochs::troop(kind) {
        return t.range;
    }
    match kind {
        'n' | 'S' => 32.,
        'B' => 150.,
        'M' => 85.,
        'L' => 28.,
        'R' => 38.,
        'r' => 120.,
        'k' => 135.,
        'i' => 100.,
        't' => TOWER_RANGE,
        _ => 0.,
    }
}
pub(super) fn attack(kind: char) -> i32 {
    if let Some(t) = epochs::troop(kind) {
        return t.power;
    }
    match kind {
        'S' => 4,
        'B' => 5,
        'L' => 4,
        'R' => 14,
        'n' | 't' => 3,
        'r' => 2,
        'k' => 1,
        _ => 0,
    }
}
pub(super) fn defense(kind: char) -> i32 {
    if let Some(t) = epochs::troop(kind) {
        return t.armor;
    }
    match kind {
        'n' => 1,
        'S' => 2,
        _ => 0,
    }
}
impl Squad {
    pub(super) fn effective_armor(&self, g: &Game) -> i32 {
        g.nations[self.side].program.armor(self.kind)
            + self.home_armor(g)
            + if self.kind == education::MORPH && self.hp * 2 < self.max_hp {
                3
            } else {
                0
            }
    }
}
impl Game {
    pub(super) fn keep_max(&self, side: usize) -> i32 {
        self.sites
            .iter()
            .find(|b| b.side == side && b.pos == self.map.camps[side])
            .map_or(0, |b| b.hp_at(self.nations[side].age))
    }
}

impl Site {
    pub(super) fn hp_at(&self, age: usize) -> i32 {
        let base = self.max_hp();
        let level = if self.kind == 'v' {
            10 * self.level as i32
        } else {
            0
        };
        base + base * age as i32 / 20 + level
    }
    pub(super) fn max_hp(&self) -> i32 {
        if let Some(t) = self.tower() {
            return t.hp + if self.fortified { 45 } else { 0 };
        }
        let base = match self.kind {
            'v' => 100,
            't' if self.fortified => 75,
            't' => 45,
            'b' | 'm' | 'D' | 'I' => 60,
            'h' => 30 + 12 * self.level as i32,
            '3' if self.works.stone => 160 + 40 * self.level as i32,
            '2' | '3' => 80,
            unit_research::FISSION => 185,
            power::LINE => 35 + 40 * self.level as i32,
            power::FUSION | power::ANTIMATTER => 220,
            k if !power::path(k).is_empty() => 80 + 20 * self.level as i32,
            rift::GATE => 320,
            'Z' => 75,
            'Y' => 90,
            'w' => 60,
            k if epochs::hall(k).is_some() => 70 + 5 * epochs::era(k) as i32,
            '7' => 36,
            _ => 24,
        };
        if self.works.upgraded {
            if self.kind == 'I' {
                base + 30 * self.ward() as i32
            } else if self.kind == '2' {
                base * 2 + 40 * self.level as i32
            } else {
                base + base / 2
                    + if self.refit().is_some() {
                        self.level as i32 * if self.kind == 'W' { 90 } else { 40 }
                    } else {
                        0
                    }
            }
        } else {
            base
        }
    }
    pub(super) fn hp(&self, g: &Game) -> i32 {
        if self.pos == g.map.camps[self.side] {
            g.nations[self.side].keep.max(0)
        } else {
            self.hp_at(g.nations[self.side].age) - self.damage
        }
    }
    pub(super) fn anti_air(&self) -> bool {
        self.kind == power::LASER
            || self.tower().is_some_and(|t| t.age >= 10)
            || self.kind == '1' && self.works.upgraded && self.level >= 3
    }
    pub(super) fn firepower(&self) -> i32 {
        if self.range() == 0. {
            0
        } else if self.kind == power::LASER {
            if self.works.upgraded { 32 } else { 22 }
        } else if self.kind == '1' {
            3 + 3 * self.level as i32
        } else if self.kind == '7' {
            if self.works.upgraded { 10 } else { 6 }
        } else if let Some(t) = self.tower() {
            t.damage
        } else {
            3
        }
    }
    pub(super) fn range(&self) -> f32 {
        if self.operating() && self.kind == power::LASER {
            return self.electric().unwrap().radius as f32;
        }
        if self.operating()
            && (matches!(self.kind, 't' | '7')
                || (self.works.upgraded && matches!(self.kind, '1' | '3')))
        {
            if self.kind == '1' {
                TOWER_RANGE + 30. * self.level as f32
            } else {
                self.tower().map_or(TOWER_RANGE, |t| t.range)
            }
        } else {
            0.
        }
    }
}

#[derive(Clone, Copy)]
struct Target {
    armor: i32,
    id: u32,
    pos: Point,
    kind: char,
    radius: f32,
    priority: u8,
    building_range: f32,
}
struct Contact {
    owner: usize,
    target: Target,
    // Many attackers can consider the same contact in a single movement step.
    visible: [std::cell::OnceCell<bool>; 4],
}
pub(super) struct Targets {
    cells: BTreeMap<(i32, i32), Vec<Contact>>,
    truces: [u8; 4],
    sight: Vec<scouting::Sight>,
}
impl Targets {
    // One cell spans the longest reach plus the keep radius. Only adjacent cells can contribute.
    fn cell(p: Point) -> (i32, i32) {
        ((p.0 / 368.).floor() as i32, (p.1 / 368.).floor() as i32)
    }
    fn add(&mut self, side: usize, target: Target) {
        let (x, y) = Self::cell(target.pos);
        self.cells.entry((x, y)).or_default().push(Contact {
            owner: side,
            target,
            visible: Default::default(),
        });
    }
    fn new(g: &Game) -> Self {
        // Rebuild after movement for the volley. Only live contacts can be
        // acquired automatically, even when an older report still exists.
        let mut grid = Self {
            cells: Default::default(),
            truces: g.truces,
            sight: (0..g.recon.len()).map(|side| g.sight(side)).collect(),
        };
        for u in &g.units {
            grid.add(
                u.side,
                Target {
                    armor: u.effective_armor(g),
                    id: u.id,
                    pos: u.walk.pos,
                    kind: u.kind,
                    radius: 0.,
                    priority: 0,
                    building_range: 0.,
                },
            )
        }
        for w in g.wardens() {
            grid.add(
                4,
                Target {
                    armor: 0,
                    id: w.id,
                    pos: w.pos,
                    kind: frontier::WARDEN,
                    radius: 0.,
                    priority: 0,
                    building_range: 0.,
                },
            );
        }
        for r in &g.rift.raiders {
            grid.add(
                4,
                Target {
                    armor: 0,
                    id: r.id,
                    pos: r.pos,
                    kind: rift::GATE,
                    radius: 0.,
                    priority: 0,
                    building_range: 0.,
                },
            );
        }
        for w in &g.workers {
            if w.sheltered() {
                continue;
            }
            grid.add(
                w.side,
                Target {
                    armor: 0,
                    id: w.id,
                    pos: w.walk.pos,
                    kind: 'c',
                    radius: 0.,
                    priority: 1,
                    building_range: 0.,
                },
            )
        }
        for b in &g.sites {
            grid.add(
                b.side,
                Target {
                    armor: 0,
                    id: b.id,
                    pos: b.pos,
                    kind: b.kind,
                    radius: if KEEPS.contains(&b.pos) { 52. } else { 16. },
                    priority: 2,
                    building_range: b.range(),
                },
            )
        }
        grid
    }
    fn nearby(&self, side: usize, pos: Point) -> impl Iterator<Item = Target> + '_ {
        let (x, y) = Self::cell(pos);
        (x - 1..=x + 1)
            .flat_map(move |i| (y - 1..=y + 1).filter_map(move |j| self.cells.get(&(i, j))))
            .flatten()
            .filter(move |c| {
                if side == 4 || c.owner == 4 {
                    side != c.owner
                } else {
                    hostile(&self.truces, side, c.owner)
                }
            })
            .filter(move |c| {
                self.sight
                    .get(side)
                    .is_none_or(|s| *c.visible[side].get_or_init(|| s.sees(c.target.pos)))
            })
            .map(|c| c.target)
    }
    // Use the same live contacts as targeting. Ballistas and siege weapons
    // only fire on buildings, so they cannot threaten a nearby crew.
    pub(super) fn incoming(&self, crew: &Squad) -> Option<Point> {
        let pos = crew.walk.pos;
        // A crew can halt to fire with waypoints still queued. Keep the lead
        // position while advancing so an approaching shooter cannot pull the
        // guard away from the column.
        if !crew.walk.route.is_empty() && self.in_range(crew.side, pos, crew.kind).next().is_none()
        {
            return None;
        }
        let incoming = self
            .nearby(crew.side, pos)
            .filter(|t| {
                let range = match t.priority {
                    2 if t.kind != '7' => t.building_range,
                    0 if epochs::fighter(t.kind)
                        && !epochs::siege(t.kind)
                        && vehicles::can_hit(t.kind, crew.kind) =>
                    {
                        reach(t.kind)
                    }
                    _ => 0.,
                };
                range >= 100. && pos.distance(t.pos) <= range
            })
            .map(|t| t.pos);
        // Bisect two nearby lines of fire. Keep the closest threat when
        // the second shooter is behind the guard or directly opposite.
        let mut first = None;
        let mut second = None;
        for p in incoming {
            if first.is_none_or(|q| pos.distance(p) < pos.distance(q)) {
                second = first;
                first = Some(p);
            } else if second.is_none_or(|q| pos.distance(p) < pos.distance(q)) {
                second = Some(p);
            }
        }
        let a = first?;
        if let Some(b) = second {
            let (x, y) = (a.0 - pos.0, a.1 - pos.1);
            let (u, v) = (b.0 - pos.0, b.1 - pos.1);
            let (d, e) = (pos.distance(a), pos.distance(b));
            if d >= 36. && e >= 36. && x * u + y * v >= 0. {
                return Some(Point(pos.0 + x + u * d / e, pos.1 + y + v * d / e));
            }
        }
        Some(a)
    }
    fn in_range(&self, side: usize, pos: Point, kind: char) -> impl Iterator<Item = Target> + '_ {
        self.within(side, pos, kind, reach(kind))
    }
    fn within(
        &self,
        side: usize,
        pos: Point,
        kind: char,
        reach: f32,
    ) -> impl Iterator<Item = Target> + '_ {
        self.nearby(side, pos).filter(move |t| {
            if !vehicles::can_hit(kind, t.kind) {
                return false;
            }
            let range = match kind {
                'n' | 'S' | 'L' => reach + t.radius,
                k if epochs::siege(k) && t.priority == 2 => reach + t.radius,
                k if epochs::troop(k).is_some() && !epochs::siege(k) => reach + t.radius,
                // Tower range is the displayed circle, measured to the target center.
                'r' | 'B' | 't' => reach,
                'k' if t.priority < 2 => reach,
                _ => return false,
            };
            pos.distance(t.pos) <= range
        })
    }
    // Resolve a moving order from live contacts only. A remembered sighting
    // cannot steer a squad or reveal a unit that has entered shelter.
    fn mobile(&self, side: usize, id: u32) -> Option<Target> {
        let c = self.cells.values().flatten().find(|c| c.target.id == id)?;
        (c.target.priority < 2
            && (c.owner == 4 && c.target.kind == frontier::WARDEN
                || c.owner < 4 && hostile(&self.truces, side, c.owner))
            && self.sight.get(side).is_none_or(|s| s.sees(c.target.pos)))
        .then_some(c.target)
    }

    // Search from the post, never from the pursuing soldier. A retreating
    // enemy cannot lead a guard across the map or keep it attacking a tower.
    fn intruder(&self, u: &Squad) -> Option<Target> {
        let post = u.service.orders.patrol?;
        self.nearby(u.side, post)
            .filter(|t| {
                t.priority == 0
                    && !vehicles::vehicle(t.kind)
                    && vehicles::can_hit(u.kind, t.kind)
                    && post.distance(t.pos) <= tactics::GUARD_RADIUS
            })
            .min_by_key(|t| (u.walk.pos.distance(t.pos) as u32, t.id))
    }

    fn assigned(&self, u: &Squad) -> Option<Target> {
        if u.service.orders.mode == Some('g') {
            return self
                .intruder(u)
                .filter(|t| u.walk.pos.distance(t.pos) <= reach(u.kind));
        }
        if u.service.orders.mode == Some('a') {
            let id = u.service.orders.follow?;
            self.in_range(u.side, u.walk.pos, u.kind)
                .find(|t| t.id == id)
        } else {
            self.aim(u.side, u.walk.pos, u.kind)
        }
    }

    fn aim(&self, side: usize, pos: Point, kind: char) -> Option<Target> {
        self.aim_at(side, pos, kind, reach(kind), true)
    }
    fn aim_at(
        &self,
        side: usize,
        pos: Point,
        kind: char,
        range: f32,
        allow_air: bool,
    ) -> Option<Target> {
        self.within(side, pos, kind, range)
            .filter(|t| allow_air || !vehicles::air(t.kind))
            .min_by_key(|t| {
                (
                    kind == 'ô' && !vehicles::air(t.kind),
                    t.priority,
                    match kind {
                        't' | 'r' => !epochs::siege(t.kind),
                        'L' => !"rBM".contains(t.kind),
                        'S' => t.kind != 'L',
                        'B' => !"nL".contains(t.kind),
                        _ => false,
                    },
                    (pos.distance(t.pos) * 100.) as u32,
                    t.id,
                )
            })
    }
}

// Reserve frontage in simulation order. Rebuild it each step so deaths,
// changed targets and restored games never leave stale reservations.
#[derive(Default)]
struct MountedFront(BTreeMap<(usize, u32), Vec<Point>>);

impl MountedFront {
    fn space(
        &mut self,
        u: &mut Squad,
        target: Target,
        speed: f32,
        paths: &navigation::Paths,
        map: &map::Battlefield,
    ) {
        let pos = u.walk.pos;
        let taken = self.0.entry((u.side, target.id)).or_default();
        let clear = |p: Point| taken.iter().all(|q| p.distance(*q) >= 26.);
        if clear(pos) || pos == target.pos || !map.land(pos) {
            taken.push(pos);
            return;
        }
        let center = target.pos;
        // A mounted archer already close to the wall should not retreat
        // all the way to maximum bow range to make room.
        let distance = pos.distance(center);
        let radius = distance.max(54.).min(reach(u.kind) + target.radius - 1.);
        let valid = |p: Point| map.land(p) && !paths.iter().any(|b| b.contains(p));
        // Twelve places around an ordinary building leave just under 28
        // map units between lances. Choose the closest free one.
        let slot = [(1., 0.), (0.866, 0.5), (0.5, 0.866)]
            .into_iter()
            .flat_map(|(x, y)| [(x, y), (-y, x), (-x, -y), (y, -x)])
            .map(|(x, y)| Point(center.0 + radius * x, center.1 + radius * y))
            .filter(|&p| clear(p) && valid(p))
            .min_by(|a, b| pos.distance(*a).total_cmp(&pos.distance(*b)));
        let Some(end) = slot else {
            taken.push(pos);
            return;
        };
        // Follow the perimeter instead of cutting through a building.
        let dx = pos.0 - center.0;
        let dy = pos.1 - center.1;
        let turn = dx * (end.1 - center.1) - dy * (end.0 - center.0);
        let next = if pos.distance(end) <= speed {
            end
        } else {
            let step = turn.signum() * speed / distance;
            let tangent = Point(dx - dy * step, dy + dx * step);
            let stretch = radius / tangent.distance(Point(0., 0.));
            let aim = Point(
                center.0 + stretch * tangent.0,
                center.1 + stretch * tangent.1,
            );
            let f = (speed / pos.distance(aim)).min(1.);
            Point(pos.0 + (aim.0 - pos.0) * f, pos.1 + (aim.1 - pos.1) * f)
        };
        if valid(next)
            && !paths.iter().any(|b| {
                b.cuts(pos, next)
                    || u.walk
                        .route
                        .front()
                        .is_some_and(|&p| b.cuts(next, p) && !b.cuts(pos, p))
            })
        {
            u.walk.pos = next;
            taken.push(end);
        } else {
            taken.push(pos);
        }
    }
}

impl Target {
    fn approach(self, walk: &mut Walker, obstacles: &navigation::Paths, map: &map::Battlefield) {
        if self.priority == 2 && !KEEPS.contains(&self.pos) {
            let Point(x, y) = self.pos;
            let mut edges = [
                Point(x - 36., y),
                Point(x + 36., y),
                Point(x, y - 23.),
                Point(x, y + 23.),
            ];
            edges.sort_by_key(|p| p.distance(walk.pos) as u32);
            for end in edges {
                if map.land(end) && walk.plan(end, None, obstacles).is_some() {
                    break;
                }
            }
        } else if self.pos.bank().is_some() {
            walk.plan(self.pos, None, obstacles);
        } else {
            let lane = self.pos.deck().unwrap();
            if lane >= 2 && obstacles.span != Some(lane) && walk.pos.deck() != Some(lane) {
                return;
            }
            let end = if self.pos.0 > walk.pos.0 { 2 } else { 0 };
            walk.plan(field::bridge(lane)[end], Some(lane), obstacles);
        }
    }
}
impl Target {
    fn track(
        self,
        u: &mut Squad,
        map: &map::Battlefield,
        paths: &navigation::Paths,
        initial: bool,
    ) -> bool {
        if !epochs::can_focus(u.kind) || !vehicles::can_hit(u.kind, self.kind) {
            return false;
        }
        if !vehicles::air(u.kind) && u.walk.pos.distance(self.pos) <= reach(u.kind) {
            u.walk.route.clear();
            return true;
        }
        if !initial
            && u.walk
                .route
                .back()
                .is_some_and(|p| p.distance(self.pos) < 12.)
        {
            return true;
        }
        if vehicles::vehicle(u.kind) {
            if !initial
                && u.service
                    .flight
                    .as_ref()
                    .is_some_and(|f| f.tracking(self.pos))
            {
                return true;
            }
            let end = if vehicles::ship(u.kind) && !vehicles::ship(self.kind) {
                map.firing_position(u, self.pos)
            } else {
                Some(self.pos)
            };
            let Some(route) = end.and_then(|p| map.course(u.kind, u.walk.pos, p)) else {
                return false;
            };
            u.walk.route = route;
            u.flight_order();
            return true;
        }
        if vehicles::ship(self.kind) {
            // A ground squad cannot march onto open water.
            return false;
        }
        let (end, lane) = if let Some(lane) = self.pos.deck() {
            if lane >= 2 && paths.span != Some(lane) && u.walk.pos.deck() != Some(lane) {
                return false;
            }
            (
                field::bridge(lane)[if self.pos.0 > u.walk.pos.0 { 2 } else { 0 }],
                Some(lane),
            )
        } else if map.land(self.pos) && self.pos.bank().is_some() {
            (self.pos, None)
        } else {
            return false;
        };
        if !initial && u.walk.route.back() == Some(&end) {
            return true;
        }
        let Some(lane) = u.walk.plan(end, lane, paths) else {
            return false;
        };
        u.lane = lane;
        true
    }
}

impl Game {
    pub(super) fn focus_attack(&mut self, ids: &[u32], target: u32) -> usize {
        let Some(enemy) = Targets::new(self).mobile(0, target) else {
            return 0;
        };
        let paths = self.paths(0);
        let mut count = 0;
        for &id in ids {
            if self.drilling(id).is_some() {
                continue;
            }
            if let Some(u) = self.units.iter_mut().find(|u| u.id == id && u.side == 0)
                && enemy.track(u, &self.map, &paths, true)
            {
                u.service.orders = tactics::Orders {
                    mode: Some('a'),
                    follow: Some(target),
                    ..Default::default()
                };
                u.walk.order = self.orders.issue();
                count += 1;
            }
        }
        count
    }

    fn move_vehicle(
        u: &mut Squad,
        n: &Nation,
        map: &map::Battlefield,
        paths: &navigation::Paths,
        stations: &[aviation::Station],
        speed: f32,
        grid: &Targets,
    ) {
        let mut speed = speed;
        if vehicles::air(u.kind) {
            if u.kind == medicine::FLIGHT && n.program.level('#') > 1 {
                speed *= 1.5;
            }
            if u.fly(map, stations, speed)
                && u.kind == medicine::FLIGHT
                && medicine::landing(map, paths, u.walk.pos)
            {
                u.kind = 'M';
                u.service.flight = None;
                let max = 5 + n.age as i32;
                u.hp = ((u.hp * max) / u.max_hp).max(1);
                u.max_hp = max;
                u.service.orders = Default::default();
            }
        } else if u.service.orders.mode != Some('h')
            && (u.service.orders.mode != Some('f')
                || grid.aim(u.side, u.walk.pos, u.kind).is_none())
        {
            u.walk.advance(speed);
        }
    }

    fn march_speed(
        u: &Squad,
        n: &Nation,
        sites: &[Site],
        map: &map::Battlefield,
        front: Option<weather::Front>,
        event: Option<outlook::Outlook>,
    ) -> (f32, bool) {
        let base = if let Some(t) = epochs::troop(u.kind) {
            t.speed
        } else if u.kind == 'd' {
            n.academy.scout_speed(sites)
        } else if u.kind == 'B' {
            4.1
        } else if u.kind == 'L' {
            8.4
        } else if u.kind == 'M' {
            5.2
        } else if u.kind == 'R' {
            2.6
        } else if u.kind == 'S' {
            4.8
        } else {
            5.591
        };
        let mut factor = n.research.span_speed(sites, u.side, u.walk.pos);
        let near_gate = factor > 1.;
        if u.walk.pos.deck().is_some_and(|l| l >= 2) && n.research.adopted(Finding::Spans) {
            factor = 1.5
        }
        if factor > 1.
            && sites.iter().any(|b| {
                n.academy.installed(b.id)
                    && b.operating()
                    && b.pos.distance(u.walk.pos) <= research::SPAN_RADIUS
            })
        {
            factor = 1.75
        }
        factor *= weather::Front::movement(front, u.walk.pos)
            * outlook::Outlook::pace(event, u.side, u.walk.pos);
        if epochs::heavy(u.kind) && map.marsh(u.walk.pos) {
            factor *= 0.5;
        }
        (base * factor, near_gate)
    }
    // Return true when the guard is already in reach and must stand still.

    fn guard_post(
        u: &mut Squad,
        post: Point,
        grid: &Targets,
        paths: &navigation::Paths,
        map: &map::Battlefield,
    ) -> bool {
        let before = u.walk.pos;
        if before.distance(post) <= tactics::GUARD_RADIUS
            && let Some(t) = grid.intruder(u)
        {
            u.walk.route.clear();
            if before.distance(t.pos) <= reach(u.kind) {
                return true;
            }
            t.approach(&mut u.walk, paths, map);
        } else if u.walk.route.back() != Some(&post) {
            u.walk.route.clear();
        }
        if u.walk.route.is_empty() && before != post {
            u.walk.plan(post, None, paths);
        }
        false
    }
    pub(super) fn march(&mut self) {
        let front = self.forecast(0);
        let event = self.outlook();
        let stations = self.stations();
        let grid = Targets::new(self);
        let paths: Vec<_> = (0..self.nations.len()).map(|s| self.paths(s)).collect();
        self.refresh_escorts(&paths, &grid);
        // Squads often share one order. Resolve each contact once per step.
        let mut contacts = BTreeMap::new();
        let mut traffic = crossings::Traffic::default();
        let mut frontages = MountedFront::default();
        let drilling: Vec<_> = self
            .sites
            .iter()
            .filter_map(|b| b.queue.front()?.veteran)
            .collect();
        for u in &mut self.units {
            if drilling.contains(&u.id) {
                continue;
            }
            if u.service.orders.mode == Some('a')
                && !u
                    .service
                    .orders
                    .follow
                    .and_then(|id| {
                        *contacts
                            .entry((u.side, id))
                            .or_insert_with(|| grid.mobile(u.side, id))
                    })
                    .is_some_and(|t| t.track(u, &self.map, &paths[u.side], false))
            {
                // Finish the last visible approach without following through fog.
                u.service.orders = Default::default();
            }
            if vehicles::vehicle(u.kind) {
                let speed = epochs::troop(u.kind).unwrap().speed
                    * weather::Front::movement(front, u.walk.pos);
                Self::move_vehicle(
                    u,
                    &self.nations[u.side],
                    &self.map,
                    &paths[u.side],
                    &stations,
                    speed,
                    &grid,
                );
                continue;
            }
            u.resume_orders(&paths[u.side], &self.map);
            if u.service.orders.mode == Some('h')
                && u.walk
                    .pos
                    .deck()
                    .is_none_or(|d| d < 2 || paths[u.side].span == Some(d))
            {
                continue;
            }
            let n = &self.nations[u.side];
            let (speed, near_gate) = Self::march_speed(u, n, &self.sites, &self.map, front, event);
            let before = u.walk.pos;
            let draining = u
                .walk
                .pos
                .deck()
                .is_some_and(|d| d >= 2 && paths[u.side].span != Some(d));
            let guarding = u.service.orders.mode == Some('g');
            if guarding
                && !draining
                && let Some(post) = u.service.orders.patrol
                && Self::guard_post(u, post, &grid, &paths[u.side], &self.map)
            {
                continue;
            }
            if !draining
                && !guarding
                && !u.service.orders.withdrawing()
                && !matches!(u.service.orders.mode, Some('a' | 'q'))
                && (epochs::fighter(u.kind) || u.kind == 'k')
            {
                let pos = u.walk.pos;
                if grid.in_range(u.side, pos, u.kind).next().is_some() {
                    if epochs::troop(u.kind).is_some_and(|t| t.form.starts_with("horse"))
                        && let Some(target) = grid.aim(u.side, pos, u.kind)
                        && target.priority == 2
                    {
                        frontages.space(u, target, speed, &paths[u.side], &self.map);
                    }
                    continue;
                }
                // Re-evaluate a local pursuit every step. It never replaces an explicit order.
                let hunting = matches!(u.service.orders.mode, Some('t' | 'f'));
                if u.walk.route.is_empty() && u.service.orders.follow.is_some() {
                    continue;
                }
                if u.walk.route.is_empty() || hunting {
                    let original = if hunting {
                        std::mem::take(&mut u.walk.route)
                    } else {
                        Default::default()
                    };
                    if let Some(target) = grid
                        .nearby(u.side, pos)
                        .filter(|t| {
                            vehicles::can_hit(u.kind, t.kind)
                                && !vehicles::ship(t.kind)
                                && pos.distance(t.pos) <= ALERT_RADIUS
                                && (u.kind != 'k' || t.priority < 2)
                                && (!epochs::siege(u.kind) || t.priority == 2)
                        })
                        .min_by_key(|t| (t.priority, pos.distance(t.pos) as u32, t.id))
                    {
                        target.approach(&mut u.walk, &paths[u.side], &self.map);
                        self.crossings.travel(&mut u.walk, speed);
                        if near_gate && before != u.walk.pos {
                            self.nations[u.side].academy.demonstrate();
                        }
                        u.walk.route = original;
                        if hunting {
                            u.service.orders.rejoin = true;
                        }
                        continue;
                    }
                    u.walk.route = original;
                    if !hunting {
                        continue;
                    }
                    // Rejoin the route from the end of a pursuit without cutting through structures.
                    if u.service.orders.rejoin
                        && let Some(&dest) = u.walk.route.back()
                    {
                        if u.walk.plan(dest, None, &paths[u.side]).is_none() {
                            u.walk.route.clear()
                        }
                        u.service.orders.rejoin = false;
                    }
                }
            }
            if !traffic.admit(u, &paths[u.side]) {
                continue;
            }
            self.crossings.travel(&mut u.walk, speed);
            if near_gate && before != u.walk.pos {
                self.nations[u.side].academy.demonstrate();
            }
        }
        self.units.retain(|u| {
            let lost = u.service.flight.as_ref().is_some_and(|f| f.fuel == 0);
            if lost {
                self.nations[u.side].record.casualty(false, self.time);
            }
            !lost
        });
    }

    fn attacks(&self, grid: &Targets, mut hit: impl FnMut(Source, Target, i32, Option<Point>)) {
        for w in self.wardens() {
            let (_, reach, damage, period, _) = w.beast.stats();
            if w.charge < period * 10 - 2 {
                continue;
            }
            let targets = || {
                grid.nearby(4, w.pos).filter(|t| {
                    t.priority < 2
                        && !vehicles::air(t.kind)
                        && !vehicles::ship(t.kind)
                        && w.home.distance(t.pos) <= 120.
                        && w.pos.distance(t.pos) <= reach
                })
            };
            let Some(first) = targets().min_by_key(|t| (w.pos.distance(t.pos) as u32, t.id)) else {
                continue;
            };
            hit(Source::Warden(w), first, damage, None);
            if w.beast == frontier::Beast::Colossus {
                for t in targets().filter(|t| t.id != first.id) {
                    hit(Source::Warden(w), t, 2, None);
                }
            }
        }
        for r in &self.rift.raiders {
            if let Some(t) = grid
                .nearby(4, r.pos)
                .filter(|t| r.pos.distance(t.pos) <= 165.)
                .min_by_key(|t| {
                    (
                        if r.swarm { t.priority } else { 2 - t.priority },
                        t.pos.distance(r.pos) as u32,
                        t.id,
                    )
                })
            {
                hit(Source::Raider(r), t, if r.swarm { 4 } else { 10 }, None);
            }
        }
        for b in &self.sites {
            if b.range() == 0. {
                continue;
            }
            let target = if b.kind == '7' {
                grid.nearby(b.side, b.pos)
                    .filter(|t| t.priority == 2 && t.pos.distance(b.pos) <= b.range())
                    .min_by_key(|t| (t.pos.distance(b.pos) as u32, t.id))
            } else {
                grid.aim_at(b.side, b.pos, 't', b.range(), b.anti_air())
            };
            if let Some(t) = target {
                hit(Source::Building(b), t, b.firepower(), Some(b.pos))
            }
        }
        for u in &self.units {
            let p = u.walk.pos;
            if education::MACHINES.contains(u.kind)
                && self.nations[u.side].program.lock_until > self.time
            {
                continue;
            }
            if u.service.orders.withdrawing()
                || (u.service.orders.mode == Some('q') && !u.walk.route.is_empty())
            {
                continue;
            }
            match u.kind {
                'n' if self.drilling(u.id).is_some() => continue,
                medicine::FLIGHT => continue,
                k if epochs::troop(k).is_some() => {
                    let unit = epochs::troop(k).unwrap();
                    if self.time.is_multiple_of(unit.interval)
                        && let Some(t) = grid.assigned(u)
                    {
                        let bonus = matchup_bonus(k, t.kind);
                        let power = u.volley_strength(self.time)
                            + self.nations[u.side].program.attack(u.kind)
                            + bonus;
                        hit(Source::Unit(u), t, power, (unit.range >= 100.).then_some(p));
                    }
                }
                'R' | 'B' if !self.time.is_multiple_of(2) => continue,
                'n' | 'r' | 'S' | 'R' | 'L' | 'B' => {
                    if let Some(t) = grid.assigned(u) {
                        let damage = u.strength(self);
                        hit(
                            Source::Unit(u),
                            t,
                            damage,
                            (matches!(u.kind, 'r' | 'B')).then_some(p),
                        )
                    }
                }
                'k' if self.time.is_multiple_of(4) => {
                    for t in grid.in_range(u.side, p, u.kind) {
                        hit(Source::Unit(u), t, attack(u.kind), None)
                    }
                }
                _ => {}
            }
        }
    }
    pub(super) fn battle(&mut self) {
        #[cfg(any(test, feature = "balance"))]
        {
            self.siege_losses.clear();
            self.observe_contacts();
        }
        let mut hits = BTreeMap::<u32, i32>::new();
        let mut strikes = Vec::new();
        let mut blows = BTreeMap::<u32, u32>::new();
        let mut sources = BTreeMap::new();
        let mut duels = Vec::new();
        let grid = Targets::new(self);
        let firing = self
            .sites
            .iter()
            .filter(|b| {
                b.kind == power::LASER
                    && b.operating()
                    && grid
                        .aim_at(b.side, b.pos, 't', b.range(), b.anti_air())
                        .is_some()
            })
            .map(|b| b.id)
            .collect();
        let powered = self.dispatch_power(&firing);
        let protected: std::collections::BTreeSet<_> = self
            .sites
            .iter()
            .filter(|s| s.kind == power::SHIELD && powered.contains(&s.id))
            .flat_map(|s| {
                self.sites
                    .iter()
                    .filter(move |b| {
                        b.side == s.side
                            && b.pos.distance(s.pos) <= s.electric().unwrap().radius as f32
                    })
                    .map(|b| b.id)
            })
            .collect();
        #[cfg(any(test, feature = "balance"))]
        let mut cover = [[0u32; 3]; 4];
        self.attacks(&grid, |from, t, k, missile| {
            let backup = matches!(from, Source::Building(b)
                if b.kind == power::LASER && !powered.contains(&b.id));
            let (mut strike, source, kind) =
                from.record(self, t.pos, t.id, t.kind, t.priority == 2);
            if backup && let Some(shot) = &mut strike.2 {
                shot.weapon = ordnance::Weapon::Burst;
            }
            let damage = |power: i32| {
                let dealt = ((if backup { 5 } else { power }) - t.armor).max(1);
                if protected.contains(&t.id) {
                    (dealt + 1) / 2
                } else {
                    dealt
                }
            };
            let mut dealt = damage(k);
            if let Some(origin) = missile
                && epochs::siege(t.kind)
                && let Some(crew) = self.units.iter().find(|u| u.id == t.id)
            {
                if self.screened(crew.side, t.pos, origin) {
                    dealt = damage((k - 2).max(1));
                }
                #[cfg(any(test, feature = "balance"))]
                if !vehicles::vehicle(crew.kind) {
                    let counts = &mut cover[crew.side];
                    counts[0] += 1;
                    counts[1] += u32::from(dealt < damage(k));
                    counts[2] += (damage(k) - dealt) as u32;
                }
            }
            sources.insert(t.id, (self.time, kind, dealt));
            if let Some(id) = source {
                duels.push((id, t.id));
                *blows.entry(id).or_default() += 1;
            }
            strikes.push(strike);
            *hits.entry(t.id).or_default() += dealt
        });
        #[cfg(any(test, feature = "balance"))]
        for b in &self.sites {
            if b.kind == 'v' && b.pos == self.map.camps[b.side] && hits.contains_key(&b.id) {
                self.nations[b.side]
                    .record
                    .first_camp_hit
                    .get_or_insert(self.time);
            }
        }
        #[cfg(any(test, feature = "balance"))]
        {
            self.siege_cover = cover;
        }
        self.strikes = strikes;
        self.impacts(&mut hits);
        self.infirmaries();
        self.tend_wounded(&hits);
        for i in 0..self.units.len() {
            if self.units[i].kind != 'i' {
                continue;
            }
            let (side, p) = (self.units[i].side, self.units[i].walk.pos);
            if let Some(ally) = self
                .units
                .iter_mut()
                .find(|v| v.side == side && v.hp < v.max_hp && v.walk.pos.distance(p) <= reach('i'))
            {
                ally.hp += 1;
                self.units[i].service.treatment = Some((self.time, ally.id));
            }
        }
        self.credit_defenders(&hits, &duels);
        self.meteorite_hits(&mut hits);
        self.resolve_orbits(&mut hits);
        let damage = |id: &u32| hits.get(id).copied().unwrap_or_default();
        if let Some(f) = &mut self.frontier {
            for w in f.sites_mut().iter_mut().flat_map(|s| &mut s.guards) {
                w.hp = (w.hp - damage(&w.id)).max(0);
                if self
                    .strikes
                    .iter()
                    .any(|s| s.2.as_ref().is_some_and(|shot| shot.id == w.id))
                {
                    w.charge = 0;
                }
            }
        }
        self.rift.raiders.retain_mut(|r| {
            r.hp -= damage(&r.id);
            r.hp > 0
        });
        self.units.retain_mut(|u| {
            if u.power() == Some(heroes::Power::BattleCry) && blows.contains_key(&u.id) {
                u.service.last_volley = Some(self.time);
            }
            if blows.contains_key(&u.id)
                && (matches!(u.kind, 'Ä' | 'Æ')
                    || (u.power().is_some()
                        && matches!(
                            ordnance::Weapon::unit(u.kind),
                            ordnance::Weapon::Musket | ordnance::Weapon::Rifle
                        )))
            {
                u.service.reload_started = Some(self.time);
            }
            u.service.blows = u
                .service
                .blows
                .saturating_add(blows.get(&u.id).copied().unwrap_or_default());
            if let Some(&wound) = sources.get(&u.id) {
                u.service.wound = Some(wound)
            }
            u.hp -= damage(&u.id);
            if u.hp <= 0 {
                let record = &mut self.nations[u.side].record;
                record.casualty(false, self.time);
                #[cfg(any(test, feature = "balance"))]
                if epochs::siege(u.kind) {
                    self.siege_losses.push(u.id);
                }
                if epochs::fighter(u.kind)
                    && !vehicles::vehicle(u.kind)
                    && u.walk.pos.distance(self.map.camps[u.side]) > campaign::HOME
                {
                    record.note_field_loss(self.time);
                }
            }
            u.hp > 0
        });
        for yard in self.sites.iter_mut().filter(|b| b.kind == 'D') {
            yard.queue.retain(|j| {
                j.veteran
                    .is_none_or(|id| self.units.iter().any(|u| u.id == id))
            });
        }
        self.workers.retain_mut(|w| {
            w.hp -= damage(&w.id);
            if w.hp <= 0 {
                self.nations[w.side].record.casualty(true, self.time);
            }
            w.hp > 0
        });
        let before = self.sites.len();
        self.sites.retain_mut(|b| {
            if damage(&b.id) > 0 {
                self.nations[b.side].academy.raided()
            }
            if b.pos == self.map.camps[b.side] {
                let n = &mut self.nations[b.side];
                if damage(&b.id) > 0 {
                    n.record.siege.get_or_insert(self.time);
                }
                n.keep -= damage(&b.id);
                if n.keep <= 0 {
                    n.record.fall = Some(self.time);
                    n.record.buildings = n.record.buildings.saturating_add(1);
                }
                true
            } else {
                b.damage += damage(&b.id);
                let max = b.hp_at(self.nations[b.side].age);
                if b.damage >= max {
                    let r = &mut self.nations[b.side].record;
                    r.buildings = r.buildings.saturating_add(1);
                }
                b.damage < max
            }
        });
        if self.result().is_none() && self.nations.iter().any(|n| n.keep <= 0) {
            self.abandon();
        }
        if self.sites.len() != before {
            self.sites_removed();
        }
    }
}
