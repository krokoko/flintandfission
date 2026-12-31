//! Construction, production downtime and field engineering.
use super::*;

pub(super) const UPGRADED_RATE: u32 = 2;
pub(super) const RETROFIT: u32 = 80;
pub(super) const MACHINERY: &str = "457";

pub(super) const LODGE_TIMBER: i32 = 35;
#[derive(Default, Copy, Clone, PartialEq, Serialize, Deserialize)]
pub(super) enum Specialization {
    #[default]
    Standard,
    Reviewing,
    Marksmen,
    Cooperative,
}
#[derive(Default, Clone, Serialize, Deserialize)]
pub(super) struct Works {
    #[serde(default)]
    pub wall_run: Option<u32>,
    #[serde(default)]
    pub stone: bool,
    pub branch: Specialization,
    pub rally: Option<Point>,
    pub remaining: u32,
    pub upgraded: bool,
    pub fraction: u32,
}

#[derive(Clone, Copy)]
pub(super) struct Design {
    pub name: &'static str,
    pub benefit: &'static str,
    pub timber: i32,
}
pub(super) struct Home {
    pub age: usize,
    pub beds: usize,
    plan: Design,
}
const fn home(
    age: usize,
    beds: usize,
    name: &'static str,
    timber: i32,
    benefit: &'static str,
) -> Home {
    Home {
        age,
        beds,
        plan: Design {
            name,
            timber,
            benefit,
        },
    }
}
pub(super) const HOMES: [Home; 7] = [
    home(0, 10, "Longhouse", 20, "+5 population"),
    home(4, 15, "Courtyard House", 30, "+5 population"),
    home(6, 22, "Terraced Row", 45, "+7 population"),
    home(9, 32, "Apartment Complex", 65, "+10 population"),
    home(11, 45, "Residential Tower", 90, "+13 population"),
    home(12, 62, "Capsule Hotel", 120, "+17 population"),
    home(13, 85, "Garden Arcology", 165, "+23 population"),
];
pub(super) fn design(kind: char) -> Option<Design> {
    if let Some(t) = power::path(kind).get(1) {
        return Some(t.design());
    }
    let (name, benefit, timber) = match kind {
        'D' => (
            "Military Academy",
            "Double training speed · Unlock Level 3 studies",
            45,
        ),
        'Z' => ("Research Academy", "Unlock Level 4 unit studies", 65),
        'X' => ("Managed forest", "18 timber every 10s instead of 10", 35),
        k if epochs::hall(k).is_some() => (epochs::hall(k)?.upgrade, "Double training speed", 45),
        'I' => (
            "Hospital",
            "Treat 2 HP per second within 115 instead of 1",
            30,
        ),
        'F' => ("Fish pens", "+120 food in fishery", 15),
        'G' => ("Beacon gauge", "Warn of nearby troops", 20),
        'P' => ("Filter beds", "Double water cleanup", 25),
        'A' => ("Council hall", "+5 population", 30),
        'h' => return Some(HOMES[0].plan),
        'b' => ("Guard school", "Double training speed", 30),
        'w' => ("Foundry", "Double speed · +1 pollution per recruit", 30),
        'm' => ("Sanctuary", "Double training speed", 25),
        'f' => ("Irrigated field", "+120 food in field", 15),
        'l' => ("Freight yard", "+5 population for porters", 20),
        'y' => ("Exchange", "Sell each lot for 8 coin", 25),
        't' => return Some(ordnance::TIERS[0].design()),
        '1' => ("Signal tower", "Fire at enemy units, then buildings", 25),
        '2' => ("Stone wall", "Double durability", 20),
        '3' => ("Gatehouse", "Fire at enemy units, then buildings", 25),
        '4' => ("Stoneworks", "+16 stone per nearby load", 25),
        '5' => ("Refinery", "+16 ore or gold per nearby load", 25),
        '7' => ("Heavy ballista", "10 damage per shot", 35),
        _ => return None,
    };
    Some(Design {
        name,
        benefit,
        timber,
    })
}
pub(super) const EXTRACTOR_RADIUS: f32 = 150.;
pub(super) fn extractor(r: Resource) -> Option<char> {
    match r {
        Resource::Stone => Some('4'),
        Resource::Gold | Resource::Ore => Some('5'),
        _ => None,
    }
}
pub(super) fn load_bonus(sites: &[Site], side: usize, r: Resource, pos: Point) -> u32 {
    let Some(kind) = extractor(r) else { return 0 };
    sites
        .iter()
        .filter(|b| {
            b.side == side
                && b.kind == kind
                && b.operating()
                && b.pos.distance(pos) <= EXTRACTOR_RADIUS
        })
        .map(|b| if b.works.upgraded { 16 } else { 8 })
        .max()
        .unwrap_or_default()
}
pub(super) const ACADEMY_AGE: usize = 5;
impl Site {
    fn has_builder(&self, w: &Worker) -> bool {
        w.job == Job::Build(self.id)
            && w.cargo.is_none()
            && w.walk.route.is_empty()
            && w.walk.pos.distance(self.pos) < 85.
    }

    pub(super) fn work_crew(&self, g: &Game) -> (usize, bool) {
        let count = g.workers.iter().filter(|w| self.has_builder(w)).count();
        let repairing = self.side == 0
            && count > 0
            && self.operating()
            && self.hp(g) > 0
            && self.hp(g) < self.hp_at(g.nations[0].age)
            && g.nations[0].balance(Resource::Timber) > 0;
        (count, repairing)
    }

    pub(super) fn reviewing(&self) -> bool {
        self.works.branch == Specialization::Reviewing
    }
    pub(super) fn marksmen(&self) -> bool {
        self.works.branch == Specialization::Marksmen
    }
    pub(super) fn club_refund(&self) -> i32 {
        self.queue
            .iter()
            .filter(|j| matches!(j.kind, 'n' | 's'))
            .map(|j| cost(j.kind, 0).0)
            .sum()
    }
    pub(super) fn training_rate(&self) -> u32 {
        if self.kind != 'I' && self.works.upgraded && !self.cooperative() {
            UPGRADED_RATE
        } else {
            1
        }
    }
    pub(super) fn skilled_work(&self) -> bool {
        self.works.remaining > 0 || (!self.ready() && MACHINERY.contains(self.kind))
    }
    pub(super) fn next_design(&self) -> Option<Design> {
        if self.electric().is_some() {
            return self.electric_upgrade().map(power::Tier::design);
        }
        match (self.works.upgraded, self.kind) {
            (false, k) => design(k),
            (true, k) if !facilities::path(k).is_empty() => self.next_refit().map(|r| r.design),
            (true, 'h') => HOMES.get(self.level.checked_add(1)?).map(|h| h.plan),
            (true, 't') => self.next_tower().map(|t| t.design()),
            (true, '2') => self.wall_design(),
            (true, 'I') => self.next_ward(),
            _ => None,
        }
    }
    pub fn first_upgrade_age(&self) -> usize {
        match self.kind {
            'Z' => ACADEMY_AGE,
            'w' | '1' | '3' => 1,
            _ => 0,
        }
    }
    pub fn upgrade_gate(&self, n: &Nation) -> Option<&'static str> {
        if n.age < self.first_upgrade_age() {
            return Some(AGES[self.first_upgrade_age()]);
        }
        if let Some(t) = self.electric_upgrade()
            && n.age < t.age
        {
            return Some(AGES[t.age]);
        }
        if let Some(r) = self.next_refit()
            && n.age < r.age
        {
            return Some(AGES[r.age]);
        }
        if self.kind == 'h'
            && self.works.upgraded
            && let Some(h) = HOMES.get(self.level + 1)
            && n.age < h.age
        {
            return Some(AGES[h.age]);
        }
        if let Some(t) = self.next_tower()
            && n.age < t.age
        {
            return Some(AGES[t.age]);
        }
        if self.kind == '2'
            && self.works.upgraded
            && self.level + 1 < AGES.len()
            && n.age <= self.level
        {
            return Some(AGES[self.level + 1]);
        }
        if self.kind == 'I' && self.ward() < 4 && n.age < medicine::AGES_REQUIRED[self.ward() + 1] {
            return Some(AGES[medicine::AGES_REQUIRED[self.ward() + 1]]);
        }
        if n.program
            .project
            .as_ref()
            .is_some_and(|p| p.center == self.id)
        {
            return Some("Finish or cancel research");
        }
        None
    }
    pub(super) fn upgrade_name(&self) -> Option<&'static str> {
        if self.works.upgraded
            && let Some(t) = self.electric()
        {
            return Some(t.name);
        }
        if let Some(r) = self.refit() {
            return Some(r.design.name);
        }
        if self.kind == 'h' && self.works.upgraded {
            return Some(HOMES[self.level].plan.name);
        }
        if let Some(t) = self.tower() {
            return Some(t.name);
        }
        if self.kind == 'I' && self.works.upgraded {
            return Some(medicine::facility(self.ward()));
        }
        if self.kind == '2' && self.works.upgraded {
            return Some(walls::TIERS[self.level].0);
        }
        if self.cooperative() {
            Some("Cooperative")
        } else if self.marksmen() {
            Some("Marksmen’s Lodge")
        } else {
            design(self.kind).map(|plan| plan.name)
        }
    }
    pub(super) fn period_upgrade(&self, age: usize) -> Option<&'static str> {
        if age == 0 {
            match self.kind {
                'l' => return Some("Storehouse"),
                'A' => return Some("Council shelter"),
                'b' if !self.marksmen() => return Some("Hunters’ lodge"),
                'f' => return Some("Watered garden"),
                'G' => return Some("Signal fire"),
                _ => {}
            }
        }
        self.upgrade_name()
    }
    pub(super) fn period_title(&self, age: usize) -> &'static str {
        if self.kind == 'v' {
            self.title()
        } else if self.works.upgraded {
            self.period_upgrade(age).unwrap()
        } else {
            epochs::period_name(self.kind, age)
        }
    }
    pub(super) fn title(&self) -> &'static str {
        if self.kind == 'v' {
            CENTERS[self.level]
        } else if self.works.upgraded {
            self.upgrade_name().unwrap()
        } else {
            name(self.kind)
        }
    }
    pub(super) fn operating(&self) -> bool {
        self.ready() && self.works.remaining == 0
    }
    pub(super) fn producer(&self) -> bool {
        "vbmwDY".contains(self.kind) || epochs::hall(self.kind).is_some()
    }
    pub(super) fn refund(&self) -> (i32, i32) {
        cancellation::partial(cost(self.kind, 0), 100 - self.work, 100)
    }
    pub(super) fn needs_work(&self, g: &Game) -> bool {
        !self.operating() || self.hp(g) < self.hp_at(g.nations[self.side].age)
    }
    #[cfg(test)]
    pub(super) fn finish_upgrade(&mut self) {
        self.upgrade_at(0);
    }
    pub(super) fn upgrade_at(&mut self, age: usize) {
        let old = self.hp_at(age);
        if (matches!(self.kind, 'I' | '2' | 't' | 'h')
            || self.next_refit().is_some()
            || self.electric_upgrade().is_some())
            && self.works.upgraded
        {
            self.level += 1;
        }
        self.works.upgraded = true;
        let max = self.hp_at(age);
        self.damage = ((self.damage * max + old / 2) / old).min(max - 1);
        if self.field() {
            self.yield_left += 120;
        }
    }
}

impl Game {
    pub(super) fn warning(&self, b: &Site) -> bool {
        let radius = if b.kind == '1' {
            320. + 80. * b.level as f32
        } else if b.perimeter() > 0. {
            b.perimeter()
        } else {
            320.
        };
        (b.perimeter() > 0. || b.kind == '1' || (b.kind == 'G' && b.works.upgraded))
            && b.operating()
            && self.units.iter().any(|u| {
                hostile(&self.truces, b.side, u.side) && u.walk.pos.distance(b.pos) <= radius
            })
    }
    pub fn reserved(&self, side: usize) -> (i32, i32) {
        self.sites
            .iter()
            .filter(|b| b.side == side)
            .flat_map(|b| &b.queue)
            .map(|job| payments::reservation(job.free, cost(job.kind, 0)))
            .fold((0, 0), |(a, b), (c, d)| (a + c, b + d))
    }
    // Destruction, resource exhaustion and cancellation can all invalidate a
    // site while a worker is travelling to it, repairing it or carrying goods.
    pub(super) fn sites_removed(&mut self) {
        self.sever_links();
        for n in &mut self.nations {
            if n.program
                .project
                .as_ref()
                .is_some_and(|p| !self.sites.iter().any(|b| b.id == p.center))
            {
                n.program.project = None;
            }
        }
        self.lose_desks();
        self.lose_halls();
        for worker in &mut self.workers {
            if let Job::Build(id)
            | Job::Farm(id)
            | Job::Study(id)
            | Job::Pathfinder(id)
            | Job::Scholar(id)
            | Job::Shelter(id) = worker.job
                && !self.sites.iter().any(|b| b.id == id)
            {
                worker.stop_job();
            }
        }
        self.reroute();
    }
    pub(super) fn pack_timber(&self, b: &Site) -> i32 {
        if b.kind == 'l'
            && self.nations[b.side].age == 0
            && !harvest::town_reach(&self.sites, b.side, b.pos)
            && b.operating()
            && b.damage == 0
            && !b.works.upgraded
        {
            cost(b.kind, 0).1 / 2
        } else {
            0
        }
    }
    pub(super) fn demolish(&mut self, side: usize, id: u32) -> bool {
        if self.result().is_some() {
            return false;
        }
        let Some(index) = self.sites.iter().position(|b| {
            b.id == id && b.side == side && b.ready() && b.pos != self.map.camps[side]
        }) else {
            return false;
        };
        let removed = self.sites.remove(index);
        let recovered = self.pack_timber(&removed);
        if recovered > 0 {
            self.nations[side].change(Resource::Timber, recovered);
        }
        self.sites_removed();
        self.update_profiles();
        true
    }

    pub fn cancel_foundation(&mut self, side: usize, id: u32) -> bool {
        let Some(i) = self
            .sites
            .iter()
            .position(|b| b.id == id && b.side == side && !b.ready())
        else {
            return false;
        };
        if self.result().is_some() {
            return false;
        }
        let run = self.sites[i].works.wall_run;
        let crew: Vec<_> = self
            .workers
            .iter()
            .filter(|w| w.job == Job::Build(id))
            .map(|w| w.id)
            .collect();
        let (food, wood) = self.sites[i].refund();
        if self.sites[i].kind == '3' {
            let b = &mut self.sites[i];
            b.kind = '2';
            b.work = 100;
            b.works.upgraded = std::mem::take(&mut b.works.stone);
            for w in &mut self.workers {
                if w.job == Job::Build(id) {
                    w.stop_job();
                }
            }
        } else {
            self.sites.remove(i);
        }
        self.nations[side].change(Resource::Food, food);
        self.nations[side].change(Resource::Timber, wood);
        self.sites_removed();
        if let Some(run) = run
            && !crew.is_empty()
        {
            self.continue_wall(side, run, &crew);
        }
        self.update_profiles();
        true
    }
    // Hold the original FIFO intact until a separate decision. Only Clubmen
    // are incompatible, so retained throwers keep their partial progress.
    pub(super) fn lodge(&mut self, side: usize, id: u32, key: char) -> bool {
        if self.result().is_some() {
            return false;
        }
        let Some(b) = self.sites.iter_mut().find(|b| {
            b.side == side && b.id == id && b.kind == 'b' && b.operating() && !b.works.upgraded
        }) else {
            return false;
        };
        match key {
            '6' if !b.reviewing() => b.works.branch = Specialization::Reviewing,
            '-' if b.reviewing() => b.works.branch = Specialization::Standard,
            '8' if b.reviewing()
                && self.nations[side].balance(Resource::Timber) >= LODGE_TIMBER =>
            {
                self.nations[side].change(Resource::Timber, -LODGE_TIMBER);
                self.nations[side].change(Resource::Food, b.club_refund());
                b.queue.retain(|j| j.kind == 'r');
                b.works.branch = Specialization::Marksmen;
                b.works.remaining = RETROFIT;
            }
            _ => return false,
        }
        true
    }
    pub(super) fn cooperative(&mut self, side: usize, id: u32) -> bool {
        if !self.sites.iter().any(|b| b.id == id && b.kind == 'w') || !self.retrofit(side, id) {
            return false;
        }
        self.sites
            .iter_mut()
            .find(|b| b.id == id)
            .unwrap()
            .works
            .branch = Specialization::Cooperative;
        true
    }
    pub fn retrofit(&mut self, side: usize, id: u32) -> bool {
        if self.result().is_some() {
            return false;
        }
        let Some(b) = self
            .sites
            .iter_mut()
            .find(|b| b.id == id && b.side == side && b.operating() && !b.reviewing())
        else {
            return false;
        };
        if b.upgrade_gate(&self.nations[side]).is_some() {
            return false;
        }
        let Some(plan) = b.next_design() else {
            return false;
        };
        if self.nations[side].balance(Resource::Timber) < plan.timber {
            return false;
        }
        self.nations[side].change(Resource::Timber, -plan.timber);
        b.works.remaining = RETROFIT;
        true
    }
    pub fn rally(&mut self, side: usize, id: u32, point: Option<Point>) -> bool {
        if self.result().is_some() {
            return false;
        }
        let Some(b) = self
            .sites
            .iter()
            .find(|b| b.id == id && b.side == side && b.ready() && b.producer())
        else {
            return false;
        };
        if let Some(p) = point
            && !self.map.rally_allowed(b.kind, b.pos, p)
        {
            return false;
        }
        if let Some(p) = point
            && !"[]".contains(b.kind)
        {
            let blocks = self.paths(side);
            if !self.map.land(p)
                || blocks.iter().any(|b| b.contains(p))
                || Walker::new(b.pos).plan(p, None, &blocks).is_none()
            {
                return false;
            }
        }
        self.sites
            .iter_mut()
            .find(|b| b.id == id)
            .unwrap()
            .works
            .rally = point;
        true
    }
    pub(super) fn send_builders(
        &mut self,
        side: usize,
        ids: &[u32],
        id: u32,
        pos: Point,
        kind: char,
        extra: &[Point],
    ) -> bool {
        let mut paths = self.paths(side);
        paths
            .blocks
            .extend(extra.iter().copied().map(navigation::Block::farm));
        let mut assigned = false;
        for w in &mut self.workers {
            if w.side == side
                && ids.contains(&w.id)
                && (!engineering::MACHINERY.contains(kind) || w.engineer)
                && w.assign_site(pos, Job::Build(id), &paths, &self.map, "23t".contains(kind))
            {
                w.walk.order = self.orders.issue();
                assigned = true;
            }
        }
        assigned
    }

    #[cfg(test)]
    pub(super) fn construct(&mut self) {
        self.construct_at(self.phase);
    }

    pub(super) fn construct_at(&mut self, start_phase: u8) {
        let mut next = Vec::new();
        let mut opened = false;
        for b in &mut self.sites {
            let founding = self.map.camps[b.side] == b.pos;
            let damage = if founding {
                b.hp_at(self.nations[b.side].age) - self.nations[b.side].keep
            } else {
                b.damage
            };
            let repairing = b.operating();
            if repairing && damage == 0 {
                continue;
            }
            let mut crew = 0;
            let mut engineers = 0;
            for w in &self.workers {
                if b.has_builder(w) {
                    crew += 1;
                    engineers += u32::from(w.engineer);
                }
            }
            if !b.ready() {
                // Tenths of a percentage point per step. Each extra pair of hands adds less.
                let speed = [0, 10, 18, 24, 28, 31][crew.min(5)]
                    + (crew.saturating_sub(5) as u32).min(9)
                    + engineers.min(3) * 4;
                let nation = &self.nations[b.side];
                let rate =
                    if nation.civic.active(self.time, start_phase) == Some(civic::Hall::Works) {
                        2
                    } else {
                        1
                    };
                let total = b.works.fraction + rate * nation.crew_speed(crew, speed);
                b.work = (b.work + total / 10).min(100);
                b.works.fraction = total % 10;
            } else if b.works.remaining > 0 {
                b.works.remaining = b.works.remaining.saturating_sub(1 + engineers.min(2));
                if b.works.remaining == 0 {
                    b.upgrade_at(self.nations[b.side].age);
                }
            } else if crew > 0
                && self.phase.is_multiple_of(5)
                && self.nations[b.side].balance(Resource::Timber) > 0
            {
                self.nations[b.side].change(Resource::Timber, -1);
                let heal = (2 * crew as i32 + engineers as i32 * 2).min(8).min(damage);
                if founding {
                    self.nations[b.side].keep += heal;
                } else {
                    b.damage -= heal;
                }
            }
            // Completing a build or retrofit ends that order. Repairing
            // damage is a separate, timber-consuming order.
            let repaired = if founding {
                self.nations[b.side].keep == b.hp_at(self.nations[b.side].age)
            } else {
                b.damage == 0
            };
            if b.operating() && (!repairing || repaired) {
                opened |= b.kind == '3' && !repairing;
                let mut builders = vec![];
                for w in &mut self.workers {
                    if w.job == Job::Build(b.id) {
                        builders.push(w.id);
                        w.stop_job()
                    }
                }
                if let Some(run) = b.works.wall_run.take() {
                    next.push((b.side, run, builders));
                }
            }
        }
        if opened {
            self.reroute();
        }
        for (side, run, crew) in next {
            self.continue_wall(side, run, &crew);
        }
    }
}
