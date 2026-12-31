//! Both the terminal and the rival use the same citizen and production orders as the browser.
use super::*;
use strategy::{Doctrine, Priority};
// Decisions shared across one command. Read balances and queues live because
// each phase may have spent resources before the next one runs.
#[derive(Clone, Copy)]
struct CampaignPlan<'a> {
    side: usize,
    doctrine: Doctrine,
    priority: Priority,
    threat: Option<Point>,
    saving: bool,
    sight: Option<&'a scouting::Sight>,
    workers: usize,
}

fn forestry_reserve() -> i32 {
    cost('X', 0).0 + 2 * cost('c', 0).0
}

const PLOTS: [Point; 10] = [
    Point(390., 330.),
    Point(270., 185.),
    Point(492., 250.),
    Point(145., 478.),
    Point(270., 480.),
    Point(490., 350.),
    Point(150., 245.),
    Point(320., 255.),
    Point(193., 455.),
    Point(370., 370.),
];
impl Game {
    pub(super) fn sources(&self, s: usize, k: char) -> Option<u32> {
        let required = producer(k)?;
        self.sites
            .iter()
            .find(|b| b.side == s && b.ready() && b.kind == required && b.operating())
            .map(|b| b.id)
    }
    fn auto_site(&mut self, s: usize, k: char, ids: &[u32]) -> bool {
        if k == '3'
            && let Some(b) = self.sites.iter().find(|b| b.side == s && b.kind == '2')
        {
            return self.start(s, k, ids, b.pos);
        }
        if k == '[' {
            let camp = self.map.camps[s];
            let mut plots = Vec::new();
            if self.map.river.is_some() {
                for y in [530., 140., 570., 90., 190.] {
                    plots.push(self.map.local(s, Point(540., y)));
                }
            } else if !self.map.sea.is_empty() {
                for dx in [0., 100., -100., 200., -200.] {
                    plots.push(Point(camp.0 + dx, 50.));
                }
            }
            return plots.into_iter().any(|p| self.start(s, k, ids, p));
        }
        let material = if k == '3' { '2' } else { k };
        // Put a logistics Gate near the Barracks exit, not behind the settlement.
        if k == '3'
            && let Some(b) = self.sites.iter().find(|b| b.side == s && b.kind == 'b')
        {
            let Point(x, y) = b.pos;
            for offset in [-90., 90.] {
                if self.start(s, material, ids, Point(x, y + offset)) {
                    return true;
                }
            }
        }
        // Preserve the opening layout. Larger towns need room for the later halls.
        if ids.is_empty() {
            return false;
        }
        let expansion = (0..6).flat_map(|row| {
            (0..6).map(move |col| Point(74. + col as f32 * 91., 92. + row as f32 * 94.))
        });
        PLOTS
            .into_iter()
            .chain(expansion)
            .any(|p| self.start(s, material, ids, self.map.local(s, p)))
    }
    pub fn order(&mut self, key: char) -> bool {
        let ids: Vec<_> = self
            .workers
            .iter()
            .filter(|w| w.side == 0 && (key == 'z' || !matches!(w.job, Job::Build(_))))
            .map(|w| w.id)
            .collect();
        match key {
            'a' => {
                let fighters: Vec<_> = self
                    .units
                    .iter()
                    .filter(|u| u.side == 0 && (epochs::fighter(u.kind) || u.kind == 'M'))
                    .map(|u| u.id)
                    .collect();
                self.issue(&fighters, self.map.camps[1]) > 0
            }
            'z' | 'x' => self.staff(0, &ids, key == 'z') > 0,
            '1' | '2' | '3' | 'g' | 'w' => {
                let resource = match key {
                    '1' => Resource::Stone,
                    '2' => Resource::Ore,
                    '3' => Resource::Gold,
                    'w' => Resource::Timber,
                    _ => Resource::Food,
                };
                (0..self.stock.len())
                    .find(|&i| self.map.resource(i) == resource && self.stock[i] > 0)
                    .is_some_and(|i| self.workers_to(0, &ids, self.map.deposits[i]) > 0)
            }
            '4' | '5' | '6' | '7' | '8' | '9' | '0' | '-' => {
                let i = "4567890-".find(key).unwrap();
                self.sites
                    .iter()
                    .find(|b| b.side == 0 && b.kind == 'y' && b.ready())
                    .map(|b| b.id)
                    .is_some_and(|id| self.trade(0, id, economy::GOODS[i % 4], i >= 4))
            }
            'o' | 'j' | '=' | '+' => {
                let action = match key {
                    '=' => 'u',
                    'j' => 'q',
                    '+' => 'g',
                    _ => key,
                };
                self.sites
                    .iter()
                    .find(|b| b.side == 0 && b.ready() && self.upgrade_cost(0, action, b).is_some())
                    .map(|b| b.id)
                    .is_some_and(|id| self.improve(0, action, id))
            }
            _ if BUILD.contains(key) => self.auto_site(0, key, &ids),
            _ => self
                .sources(0, key)
                .is_some_and(|source| self.act(0, key, source)),
        }
    }
    pub fn status(&self) -> String {
        let mut labels = vec![];
        let nation = &self.nations[0];
        if let Some(p) = &nation.program.project {
            labels.push(format!(
                "#{} {} level {} in {:.1}s",
                p.center,
                medicine::STUDIES
                    .iter()
                    .find(|s| s.0 == p.kind)
                    .map_or_else(|| name(p.kind), |s| s.2),
                nation.program.level(p.kind) + 1,
                p.remaining as f32 / 10.
            ));
        } else if let Some(k) = nation.program.next_study(nation.age).filter(|_| {
            nation.age < self.rules.ceiling()
                && !nation.program.ready(nation.age)
                && nation.advancement == 0
        }) {
            if let Some(d) = discoveries::find(k) {
                labels.push(format!("Research {} for {}", d.name, AGES[nation.age + 1]));
            } else {
                labels.push(format!(
                    "{} · Research {} level 2 for {}",
                    epochs::HISTORY[nation.age].2,
                    name(k),
                    AGES[nation.age + 1]
                ));
            }
        }
        if nation.advancement > 0 {
            labels.push(format!(
                "{} in {:.1}s",
                AGES[nation.age + 1],
                nation.advancement as f32 / 10.
            ));
        }
        for b in self.sites.iter().filter(|b| b.side == 0) {
            let mut label = format!(
                "#{} {} ({:.0},{:.0})",
                b.id,
                self.nations[b.side]
                    .academy
                    .title(b)
                    .unwrap_or_else(|| b.period_title(nation.age)),
                b.pos.0,
                b.pos.1
            );
            if b.reviewing() {
                label.push_str(&format!(
                    " paused · confirm or decline Lodge (35 timber, refund {} food)",
                    b.club_refund()
                ));
            } else if b.works.remaining > 0 {
                label.push_str(&format!(
                    " upgrading {:.1}s",
                    b.works.remaining as f32 / 10.
                ));
            } else if !b.ready() {
                let (f, t) = b.refund();
                label.push_str(&format!(" cancel +{f} food +{t} wood"));
            } else if let Some(plan) = b.next_design() {
                label.push_str(&format!(
                    " → {} ({} wood, 8s, {})",
                    plan.name, plan.timber, plan.benefit
                ));
            }
            if let Some(r) = b.works.rally {
                label.push_str(&format!(" rally ({:.0},{:.0})", r.0, r.1));
            }
            if let Some(job) = b.queue.front() {
                labels.push(format!(
                    "{label} → {} {:.1}s ({} queued)",
                    name(job.kind),
                    job.remaining as f32 / (10 * b.training_rate()) as f32,
                    b.queue.len()
                ));
                continue;
            }
            labels.push(if b.ready() {
                format!("{label} {} HP", b.hp(self))
            } else {
                format!("{label} {}%", b.work)
            });
        }
        for u in self.units.iter().filter(|u| u.side == 0) {
            if let Some(power) = u.power() {
                let title = match power {
                    heroes::Power::BattleCry => "Battle Cry",
                    heroes::Power::Insight => "Insight",
                };
                let state = match u.fury(self) {
                    0 => self.power_ready(u).err().unwrap_or("Ready").to_owned(),
                    left => format!("Active {left}s"),
                };
                labels.push(format!(
                    "#{} {} · {} ATK · {title} · {} mana · {state}",
                    u.id,
                    name(u.kind),
                    u.strength(self),
                    u.mana(self)
                ));
            }
        }
        labels.join(", ")
    }
    // After a building loss, restore a missing supply line before spending
    // the last farm or forestry budget. Keep other paid projects intact.
    fn restore_supply(&mut self, side: usize, sight: Option<&scouting::Sight>) -> Option<u32> {
        let n = &self.nations[side];
        if n.record.buildings == 0 || (n.food >= cost('c', 0).0 && n.timber >= cost('f', 0).1) {
            return None;
        }
        let pending = self.pending(side);
        let home = self.map.camps[side];
        for goods in [Resource::Food, Resource::Timber] {
            let food = goods == Resource::Food;
            let n = &self.nations[side];
            let sufficient = if food {
                n.food >= cost('c', 0).0
            } else {
                n.timber >= cost('f', 0).1
            };
            if sufficient || pending[goods as usize] > 0 {
                continue;
            }
            let source = |b: &Site| b.side == side && if food { b.field() } else { b.kind == 'X' };
            let mut suppliers = self.workers.iter().filter(|w| {
                w.side == side
                    && match w.job {
                        Job::Gather(i) => self.map.resource(i) == goods,
                        Job::Farm(_) => food,
                        Job::Build(id) => self.sites.iter().any(|b| b.id == id && source(b)),
                        _ => false,
                    }
            });
            if let Some(w) = suppliers.next() {
                if suppliers.next().is_none() {
                    return Some(w.id);
                }
                continue;
            }
            let site = self
                .sites
                .iter()
                .filter(|b| source(b))
                .min_by_key(|b| (!b.operating(), b.pos.distance(home) as u32));
            if !food && site.is_some_and(|b| b.ready()) {
                continue;
            }
            let local = (4 * side..4 * side + 4)
                .filter(|&i| {
                    self.map.resource(i) == goods
                        && sight.is_none_or(|v| v.sees(self.map.deposits[i]))
                        && self.known_deposit(side, i)
                })
                .map(|i| self.map.deposits[i])
                .min_by_key(|p| p.distance(home) as u32);
            let dest = site.map(|b| b.pos).or(local);
            let kind = if food { 'f' } else { 'X' };
            if dest.is_none()
                && ((!food && n.age < 2) || n.food < cost(kind, 0).0 || n.timber < cost(kind, 0).1)
            {
                continue;
            }
            let worker = self
                .workers
                .iter()
                .filter(|w| {
                    w.side == side
                        && w.cargo.is_none()
                        && (w.idle() || matches!(w.job, Job::Gather(_)))
                })
                .min_by_key(|w| {
                    (
                        !w.idle(),
                        w.walk.pos.distance(dest.unwrap_or(home)) as u32,
                        w.id,
                    )
                })?;
            let id = worker.id;
            let assigned = if let Some(p) = dest {
                self.workers_to(side, &[id], p) > 0
            } else {
                self.auto_site(side, kind, &[id])
            };
            if assigned {
                return Some(id);
            }
        }
        None
    }

    fn staff_farm(&mut self, side: usize, lone_worker: bool, shift_timber: bool) {
        let Some(field) = self.sites.iter().find(|b| {
            b.field()
                && b.side == side
                && b.operating()
                && !self.workers.iter().any(|w| w.job == Job::Farm(b.id))
        }) else {
            return;
        };
        let starving = lone_worker && self.nations[side].food < cost('c', 0).0;
        let worker = self
            .workers
            .iter()
            .filter(|w| {
                w.side == side
                    && match w.job {
                        Job::Gather(i) => {
                            let resource = self.map.resource(i);
                            starving
                                || resource == Resource::Food
                                || (shift_timber && resource == Resource::Timber)
                        }
                        _ => w.idle(),
                    }
            })
            .min_by_key(|w| (!w.idle(), w.walk.pos.distance(field.pos) as u32));
        if let Some(worker) = worker {
            self.workers_to(side, &[worker.id], field.pos);
        }
    }
    fn maintain_village(&mut self, side: usize, saving: bool, relief: Option<u32>) {
        // Leave a gatherer available to fund repairs and replace casualties.
        let mut available = self.workers.iter().filter(|w| {
            w.side == side
                && Some(w.id) != relief
                && !matches!(
                    w.job,
                    Job::Build(_)
                        | Job::Study(_)
                        | Job::Scholar(_)
                        | Job::Pathfinder(_)
                        | Job::Bridge
                )
        });
        if self.nations[side].timber >= 5
            && let Some(site) = self.sites.iter().find(|b| {
                b.side == side
                    && b.operating()
                    && b.needs_work(self)
                    && !self.workers.iter().any(|w| w.job == Job::Build(b.id))
            })
            && let Some(w) = available.next()
            && available.next().is_some()
        {
            self.workers_to(side, &[w.id], site.pos);
        }
        if saving {
            return;
        }
        // Stagger defensive work and retain timber for replacement units.
        if self.time.is_multiple_of(30)
            && self.nations[side].age >= 2
            && !self
                .sites
                .iter()
                .any(|b| b.side == side && b.kind == 't' && b.works.remaining > 0)
            && let Some(id) = self
                .sites
                .iter()
                .filter(|b| {
                    b.side == side
                        && b.kind == 't'
                        && b.operating()
                        && b.upgrade_gate(&self.nations[side]).is_none()
                        && b.next_tower()
                            .is_some_and(|tier| self.nations[side].timber >= tier.timber + 100)
                })
                .min_by_key(|b| (b.works.upgraded, b.level, b.id))
                .map(|b| b.id)
        {
            self.retrofit(side, id);
        }
        if self.time > 90
            && self.nations[side].timber >= 80
            && let Some(id) = self.sources(side, 'n')
        {
            self.retrofit(side, id);
        }
        if self.nations[side].food >= 65
            && self.nations[side].timber >= 35
            && !self.workers.iter().any(|w| w.side == side && w.engineer)
            && let Some(id) = self.sources(side, '9')
            && !self
                .sites
                .iter()
                .any(|b| b.side == side && b.kind == 'w' && !b.queue.is_empty())
        {
            self.act(side, '9', id);
        }
    }
    // A late army can exhaust local timber while food piles up. Use the
    // same market and lot prices as a player, leaving a full food reserve.
    pub(super) fn supply_timber(&mut self, side: usize) {
        let n = &self.nations[side];
        let stock = cost('Õ', 0).1;
        if !self.rules.empire
            || self.time < 1800
            || !self.time.is_multiple_of(30)
            || n.age < 10
            || n.food < 1032
            || n.timber >= stock
            || n.godmode
        {
            return;
        }
        let Some(market) = self
            .sites
            .iter()
            .find(|b| b.side == side && b.kind == 'y' && b.operating())
            .map(|b| b.id)
        else {
            return;
        };
        // Fund the shortage by selling food, protecting existing coin for research.
        let reserve = n.ledger.coin;
        for _ in (n.timber..stock).step_by(16) {
            if self.nations[side].food < 1032 {
                break;
            }
            for _ in 0..2 {
                if self.nations[side].ledger.coin >= reserve + 10 {
                    break;
                }
                if !self.trade(side, market, Resource::Food, false) {
                    return;
                }
            }
            if !self.trade(side, market, Resource::Timber, true) {
                return;
            }
        }
    }

    pub(super) fn computer(&mut self, side: usize) {
        self.command_campaign(side, self.doctrine(side), None);
    }
    pub(super) fn command_campaign(
        &mut self,
        side: usize,
        doctrine: Doctrine,
        tower_plot: Option<Point>,
    ) {
        self.nations[side].choose_computer_charter(self.time);
        self.supply_timber(side);
        self.use_heroes(side);
        let ids: Vec<_> = self
            .workers
            .iter()
            .filter(|w| w.side == side)
            .map(|w| w.id)
            .collect();
        // Casualties can leave only repair crews, with no timber to pay them.
        if self.nations[side].timber == 0
            && self.workers.iter().filter(|w| w.side == side).all(|w| matches!(w.job, Job::Build(_)))
            && let Some(worker) = self.workers.iter_mut().find(|w| w.side == side && matches!(w.job, Job::Build(id) if self.sites.iter().any(|b| b.id == id && b.operating())))
        {
            worker.stop_job();
        }
        let Some(center) = self.sources(side, 'c') else {
            return;
        };
        let sight = self.scout(side, center);
        let threat = self.danger(side, sight.as_ref());
        if threat.is_none() {
            if sight.is_none()
                && self.time.is_multiple_of(30)
                && matches!(self.frontier, Some(frontier::Frontier::Fields { .. }))
                && self.ruins().iter().any(|s| s.clear())
                && !self.units.iter().any(|u| u.side == side && u.kind == 'd')
                && self
                    .sites
                    .iter()
                    .any(|b| b.id == center && b.queue.is_empty())
            {
                self.act(side, 'd', center);
            }
            self.contest_ruin(side, sight.as_ref());
        }
        self.civic_orders(side, doctrine, threat.is_some());
        if threat.is_none() && self.time.is_multiple_of(2) {
            self.protect_outposts(side, sight.as_ref());
        }
        self.observe_approaches(side, sight.as_ref());

        let priority = self.priority(side, doctrine, threat.is_some());
        let relief = threat
            .is_none()
            .then(|| self.restore_supply(side, sight.as_ref()))
            .flatten();
        let saving = priority == Priority::Advance && self.nations[side].age >= 2;

        let plan = CampaignPlan {
            side,
            doctrine,
            priority,
            threat,
            saving,
            sight: sight.as_ref(),
            workers: ids.len(),
        };
        self.invest_in_production(&plan, center);
        let regroup = self.regrouping(side);
        if threat.is_none() && self.time.is_multiple_of(2) {
            self.withdraw_exposed(side, sight.as_ref());
        }

        self.recruit_citizens(&plan, center);
        let need_house = self.needs_house(side, saving);
        let renew_farm = self.manage_construction(&plan, relief, need_house, tower_plot);
        self.maintain_village(side, saving, relief);
        if self.time.is_multiple_of(10) && !self.nations[side].ledger.flint {
            self.craft_flint(side, sight.as_ref());
        }
        if self.time >= 150
            && self.time.is_multiple_of(10)
            && self.nations[side].age >= 2
            && !saving
        {
            self.invest_surplus(side, doctrine, ids.len(), sight.as_ref());
        }

        self.assign_gatherers(&plan, &ids, renew_farm);
        if !saving && self.time > 35 && !self.act(side, 'u', center) {
            self.act(side, 'e', center);
        }

        self.dispatch_forces(&plan);
        if !matches!(priority, Priority::Advance | Priority::Recover)
            && (!regroup || threat.is_some())
        {
            self.recruit_army(&plan);
        }
    }

    fn invest_in_production(&mut self, plan: &CampaignPlan, center: u32) {
        let CampaignPlan {
            side,
            saving,
            priority,
            sight,
            ..
        } = *plan;
        // Pay before discretionary purchases. Deliveries arrive between commands.
        if saving && self.time > 35 {
            self.act(side, 'e', center);
        }
        if !matches!(priority, Priority::Advance | Priority::Recover) {
            self.rival_research(side);
            self.rival_care(side);
            self.rival_campus(side);
            self.computer_study(side);
            self.computer_academy(side);
            self.computer_pontoon(side);
        }
        // Timber production stops during the refit. Retain enough to replant
        // two fields and avoid interrupting defense or an epoch purchase.
        if self.time.is_multiple_of(10)
            && !matches!(
                priority,
                Priority::Advance | Priority::Recover | Priority::Defend
            )
            && self.nations[side].age >= 2
            && self.local_shortage(side, Resource::Timber, sight, 300)
            && let Some(id) = self
                .sites
                .iter()
                .find(|b| {
                    b.side == side
                        && b.kind == 'X'
                        && b.operating()
                        && b.next_design().is_some_and(|plan| {
                            self.nations[side].timber >= plan.timber + 2 * cost('f', 0).1
                        })
                })
                .map(|b| b.id)
        {
            self.retrofit(side, id);
        }
    }

    fn recruit_citizens(&mut self, plan: &CampaignPlan, center: u32) {
        let CampaignPlan {
            side,
            priority,
            threat,
            saving,
            workers,
            doctrine,
            sight,
            ..
        } = *plan;
        // Expand income only after establishing a defended food supply.
        let grow = !matches!(priority, Priority::Advance | Priority::Mobilize)
            && self.time >= 145
            && threat.is_none()
            && self.has(side, 't')
            && self.nations[side].food >= 75
            && self.nations[side].advancement == 0;
        let reserve_food = forestry_reserve();
        let workforce = if self.nations[side].age >= 8
            && !saving
            && threat.is_none()
            && workers >= 4
            && self.nations[side].food >= reserve_food
        {
            // In Standard's final age, keep the Vanguard's queue free for troops.
            if doctrine == Doctrine::Vanguard && self.nations[side].age == 13 && !self.rules.empire
            {
                7
            } else {
                10
            }
        } else if (4..13).contains(&self.nations[side].age) && threat.is_none() && workers >= 4 {
            // Keep the Vanguard's short saving window, but sustain its replacement army.
            8
        } else if grow {
            6 + self.nations[side].age.min(3)
        } else {
            5
        };
        if self.emergency(side) {
            if let Some(source) = self.relief_center(side, sight) {
                self.act(side, 'c', source);
            }
        } else if workers < workforce
            && self
                .sites
                .iter()
                .all(|b| b.side != side || b.kind != 'v' || b.queue.is_empty())
        {
            self.act(side, 'c', center);
        }
    }

    fn needs_house(&mut self, side: usize, saving: bool) -> bool {
        let (used, cap) = self.population(side);
        let reserve = match self.nations[side].age {
            10.. => 8,
            7.. => 5,
            2.. => 3,
            _ => 2,
        };
        let crowded = used + reserve > cap;
        let expanding = crowded
            && !saving
            && (self
                .sites
                .iter()
                .any(|b| b.side == side && b.kind == 'h' && b.works.remaining > 0)
                || self
                    .sites
                    .iter()
                    .find(|b| {
                        b.side == side
                            && b.kind == 'h'
                            && b.operating()
                            && b.upgrade_gate(&self.nations[side]).is_none()
                            && b.next_design()
                                .is_some_and(|p| p.timber <= self.nations[side].timber)
                    })
                    .map(|b| b.id)
                    .is_some_and(|id| self.retrofit(side, id)));
        crowded && !saving && !expanding
    }

    fn manage_construction(
        &mut self,
        plan: &CampaignPlan,
        relief: Option<u32>,
        need_house: bool,
        tower_plot: Option<Point>,
    ) -> bool {
        let CampaignPlan {
            side,
            priority,
            sight,
            doctrine,
            workers,
            ..
        } = *plan;
        let available: Vec<_> = self
            .workers
            .iter()
            .filter(|w| {
                w.side == side
                    && Some(w.id) != relief
                    && !matches!(
                        w.job,
                        Job::Study(_) | Job::Scholar(_) | Job::Pathfinder(_) | Job::Bridge
                    )
            })
            .map(|w| w.id)
            .collect();
        let builders = &available[..available.len().saturating_sub(1).min(2)];
        let n = &self.nations[side];
        let build_reserve =
            n.age >= 2 && n.age < self.rules.ceiling() && n.timber >= 100 && workers >= 4;
        let food_goal = if build_reserve {
            payments::epoch_price(n.age).0
        } else {
            120
        };
        let need_food = self.local_shortage(side, Resource::Food, sight, 300) && n.food < food_goal;
        let fields = self
            .sites
            .iter()
            .filter(|b| b.side == side && b.field() && b.ready());
        let renew_farm = need_food
            && (fields.clone().map(|b| b.yield_left).sum::<u32>() <= harvest::LOAD * 3
                || build_reserve && fields.count() < 2);

        let need_wood = self.needs_forestry(plan);
        if !self.sites.iter().any(|b| b.side == side && !b.ready()) {
            let next = self.next_building(plan, renew_farm, need_wood, need_house);
            if next.is_none()
                && !matches!(
                    priority,
                    Priority::Advance | Priority::Recover | Priority::Defend
                )
                && (doctrine.expansion_due(self.time)
                    || priority == Priority::Consolidate && self.time.is_multiple_of(20))
                && !self.forward_post(side, sight)
            {
                self.expand(side, builders, sight);
            }
            if let Some(k) = next {
                // A full population or an invalid plot must not starve the last worker.
                let placed =
                    k == 't' && tower_plot.is_some_and(|p| self.start(side, k, builders, p));
                if !placed
                    && !self.auto_site(side, k, builders)
                    && need_food
                    && !self.has(side, 'f')
                    && self.nations[side].food < 20
                {
                    self.auto_site(side, 'f', &available[..available.len().min(1)]);
                }
            }
        }
        if let Some(b) = self
            .sites
            .iter()
            .filter(|b| {
                b.side == side
                    && !b.ready()
                    && !self.workers.iter().any(|w| w.job == Job::Build(b.id))
            })
            .min_by_key(|b| !(b.field() || b.kind == 'X'))
        {
            // A lone survivor can finish a paid resource site even with no food left to recruit.
            let crew = if (b.field() || b.kind == 'X') && builders.is_empty() {
                &available[..]
            } else {
                builders
            };
            self.workers_to(side, crew, b.pos);
        }
        self.staff_farm(side, workers == 1, build_reserve && need_food);
        renew_farm
    }

    fn needs_forestry(&self, plan: &CampaignPlan) -> bool {
        let CampaignPlan {
            side,
            threat,
            sight,
            ..
        } = *plan;
        let n = &self.nations[side];
        // A second stand supports late armies after nearby forests run low.
        // Keep two Citizens' worth of food for replacing lost workers.
        let expand_forestry = n.age >= 8
            && threat.is_none()
            && n.food >= forestry_reserve()
            && self
                .sites
                .iter()
                .filter(|b| b.kind == 'X' && b.side == side)
                .count()
                == 1;
        n.age >= 2
            && (expand_forestry || !self.has(side, 'X'))
            && n.timber < if expand_forestry { 200 } else { 100 }
            && self.local_shortage(side, Resource::Timber, sight, 200)
    }

    fn next_building(
        &self,
        plan: &CampaignPlan,
        renew_farm: bool,
        need_wood: bool,
        need_house: bool,
    ) -> Option<char> {
        let CampaignPlan {
            side,
            doctrine,
            priority,
            threat,
            ..
        } = *plan;
        let n = &self.nations[side];
        if renew_farm && self.nations[side].timber >= cost('f', 0).1 {
            Some('f')
        } else if need_wood && self.nations[side].food >= cost('X', 0).0 {
            Some('X')
        } else if !self.has(side, 'b') {
            Some('b')
        } else if !self.has(side, 'h') || need_house {
            Some('h')
        } else if (self.rules.empire || doctrine == Doctrine::Warden || threat.is_some())
            && n.age >= epochs::era('t')
            && !self.has(side, 't')
            && self.nations[side].timber >= cost('t', 0).1
            && self.time >= 35
        {
            Some('t')
        } else if priority == Priority::Develop
            && self.nations[side].age > 0
            && let Some(k) = self.milestone_building(side)
        {
            Some(k)
        } else if priority == Priority::Advance {
            None
        } else {
            self.development_building(plan)
        }
    }

    fn development_building(&self, plan: &CampaignPlan) -> Option<char> {
        let CampaignPlan {
            side,
            workers,
            threat,
            ..
        } = *plan;
        let n = &self.nations[side];
        if n.age >= epochs::era('m') && self.time > 50 && !self.has(side, 'm') {
            Some('m')
        } else if !self.has(side, 'w')
            && n.timber >= 60
            && (self.time > 95
                || (n.age == 0
                    && n.food >= payments::epoch_price(0).0 + research::COST.0
                    && n.timber >= payments::epoch_price(0).1 + cost('w', 0).1 + research::COST.1))
        {
            // An abundant opening can fund tools and a study before
            // advancing. Waiting until Copper can exhaust the food reserve.
            Some('w')
        } else if self.nations[side].age >= 2
            && !self.has(side, 'X')
            && self.nations[side].food >= 55
        {
            Some('X')
        } else if self.nations[side].age >= 3
            && let Some(hall) = epochs::WORKS.get(self.nations[side].age - 3)
            && !self.has(side, hall.key)
            && self.nations[side].timber >= cost(hall.key, 0).1
        {
            Some(hall.key)
        } else if self.nations[side].age >= 2
            && !self.has(side, 'D')
            && self.nations[side].balance(Resource::Timber) >= 60
        {
            Some('D')
        } else if (self.time >= 80 || self.nations[side].age > 0)
            && !self.has(side, 'Z')
            && !self.nations[side].program.ready(self.nations[side].age)
            && self.nations[side].timber >= 40
        {
            Some('Z')
        } else if self.nations[side].age >= 10
            && !self.has(side, ']')
            && self.nations[side].timber >= 95
            && self.nations[side].food >= 40
        {
            Some(']')
        } else if self.nations[side].age >= 7
            && !self.has(side, '[')
            && self.time.is_multiple_of(20)
            && self.nations[side].timber >= 100
            && (self.map.river.is_some() || !self.map.sea.is_empty())
        {
            Some('[')
        } else if self.time >= 100
            && self.nations[side].food >= 120
            && self.nations[side].timber >= 130
            && !self.has(side, 'Y')
        {
            Some('Y')
        } else if self.nations[side].age >= 2
            && self.time >= 90
            && self.nations[side].timber >= 170
            && !self.has(side, 'I')
            && !matches!(self.rules.objective, rules::Objective::Race(_))
        {
            Some('I')
        } else if self.nations[side].age >= 2
            && self.has(side, 'I')
            && !self.has(side, education::SCHOOL)
            && self.nations[side].timber >= 225
            && !matches!(self.rules.objective, rules::Objective::Race(_))
        {
            Some(education::SCHOOL)
        } else if self.nations[side].age >= 12
            && self.has(side, education::SCHOOL)
            && !self.has(side, 'V')
            && self.nations[side].timber >= 225
        {
            Some('V')
        } else if self.time >= 150
            && n.age >= 2
            && n.timber >= 140
            && workers >= 6
            && !self.has(side, 'y')
            && (n.ledger.coin >= 20 || n.food < 40)
            && threat.is_none()
        {
            Some('y')
        } else if n.age >= epochs::era('t') && self.time > 70 && !self.has(side, 't') {
            Some('t')
        } else if self.nations[side].age == 13
            && self.nations[side].timber >= 360
            && self.nations[side].food >= 280
            && !self.has(side, rift::GATE)
            && self.has(side, 't')
        {
            Some(rift::GATE)
        } else if !self.has(side, 'f') && self.nations[side].research.adopted(Finding::Irrigation) {
            Some('f')
        } else if self.nations[side].research.adopted(Finding::Spans) && !self.has(side, '3') {
            Some('3')
        } else {
            None
        }
    }

    fn assign_gatherers(&mut self, plan: &CampaignPlan, ids: &[u32], renew_farm: bool) {
        let CampaignPlan {
            side,
            priority,
            workers,
            sight,
            ..
        } = *plan;
        for (i, id) in ids.iter().enumerate() {
            if let Some(worker) = self.workers.iter().find(|w| w.id == *id && w.idle()) {
                let n = &self.nations[side];
                let wood = if priority == Priority::Advance && n.age >= 4 {
                    let (food, timber) = payments::epoch_price(n.age);
                    if n.food >= food {
                        true
                    } else if n.timber >= timber {
                        false
                    } else {
                        i % 3 == 0
                    }
                } else if renew_farm && n.timber < cost('f', 0).1 && i == 0 {
                    true
                } else if i == 2 {
                    n.timber < 35 && n.food >= 50
                } else {
                    i > 2 && !(i == 3 && n.food < 20 && n.timber >= 60)
                };
                let index = usize::from(wood) * 2 + i % 2;
                let start = 4 * side;
                let known = |j| self.known_deposit(side, j);
                let pos = worker.walk.pos;
                // Keep winter foragers in pairs. Prefer an observed berry patch
                // over an exposed hunt when no party is out.
                let winter = !wood && n.age < 2 && self.time % 120 >= 90;
                let partner = winter
                    .then(|| {
                        self.workers.iter().find_map(|w| match w.job {
                            Job::Gather(j)
                                if w.side == side
                                    && self.map.herd(j)
                                    && known(j)
                                    && self.map.deposits[j].distance(pos) < 340. =>
                            {
                                Some(j)
                            }
                            _ => None,
                        })
                    })
                    .flatten();
                if let Some(i) = partner
                    .or_else(|| (winter && known(start)).then_some(start))
                    .or_else(|| self.local_supply(side, pos, self.map.resource(index)))
                    .or_else(|| {
                        [start + index, start + (index ^ 1)]
                            .into_iter()
                            .find(|&j| known(j))
                    })
                    .or_else(|| {
                        (0..self.stock.len())
                            .filter(|&j| {
                                self.map.resource(j) == self.map.resource(index) && known(j)
                            })
                            .min_by_key(|&j| {
                                self.map.deposits[j].distance(self.map.camps[side]) as u32
                            })
                    })
                    .or_else(|| {
                        (0..self.stock.len())
                            .filter(|&j| {
                                known(j)
                                    && matches!(
                                        self.map.resource(j),
                                        Resource::Food | Resource::Timber
                                    )
                            })
                            .min_by_key(|&j| {
                                self.map.deposits[j].distance(self.map.camps[side]) as u32
                            })
                    })
                    // Prefer a recovery trip home over crossing the map for
                    // a distant deposit. The resident may be outside town
                    // when a farm or outpost falls.
                    .filter(|&i| {
                        !(workers == 1
                            && self.map.deposits[i].distance(pos) > campaign::HOME
                            && self.recovery_shortfall(side)
                            && (start + 2..start + 4).all(|j| {
                                sight.is_none_or(|v| v.sees(self.map.deposits[j])) && !known(j)
                            }))
                    })
                {
                    let dest = self.map.deposits[i];
                    self.worker_order(side, &[*id], dest, sight.is_none_or(|v| v.sees(dest)));
                } else if (priority == Priority::Recover && self.needs_recovery(side)
                    || workers == 1 && self.recovery_shortfall(side))
                    && let Some(w) = self.workers.iter().find(|w| w.id == *id)
                    && let Some((_, trip)) = harvest::nearest_center(
                        w,
                        &self.sites,
                        &self.paths(side),
                        &self.map,
                        harvest::Destination::Shelter,
                    )
                    && let Some(&end) = trip.route.back()
                    && !self.sites.iter().any(|b| {
                        b.side == side
                            && b.kind == 'v'
                            && b.operating()
                            && w.walk.pos.distance(b.pos) <= 150.
                    })
                {
                    self.worker_order(side, &[*id], end, false);
                }
            }
        }
    }

    fn dispatch_forces(&mut self, plan: &CampaignPlan) {
        let CampaignPlan {
            side,
            saving,
            threat,
            sight,
            ..
        } = *plan;
        // The rival issues wave orders on its own clock, separately from recruitment.
        let rival = self.rival(side);
        if let Some(point) = threat {
            if self.time.is_multiple_of(2) {
                self.defend(side, point);
            }
        } else if rival.wave_due(self.time) {
            let obstacles = self.paths(side);
            self.naval_orders(side, sight);
            if let Some(target) = self.raid_target(side) {
                let assault = self.assault(side, target);
                let waiting = if self.long_campaign(side, target) && !self.regrouping(side) {
                    self.escort_column(side, assault.is_some())
                } else {
                    Vec::new()
                };
                let reserve = assault
                    .as_ref()
                    .map(|wave| self.home_reserve(side, saving, wave))
                    .unwrap_or_default();
                let diversion = assault
                    .as_ref()
                    .and_then(|_| self.diversion(side, target, &reserve, sight));
                for u in &mut self.units {
                    if reserve.contains(&u.id) {
                        continue;
                    }
                    if waiting.contains(&u.id) {
                        u.walk.route.clear();
                        continue;
                    }
                    if u.side == side
                        && (epochs::fighter(u.kind) || u.kind == 'M')
                        && (u.walk.route.is_empty()
                            || u.service.flight.as_ref().is_some_and(|f| f.circling))
                        && !vehicles::ship(u.kind)
                        && (u.service.orders.mode.is_none() || vehicles::air(u.kind))
                        && !self
                            .sites
                            .iter()
                            .any(|b| b.queue.front().is_some_and(|j| j.veteran == Some(u.id)))
                    {
                        if vehicles::air(u.kind) {
                            if let Some(route) = self.map.course(u.kind, u.walk.pos, target) {
                                u.walk.route = route;
                                u.flight_order();
                                u.walk.order = self.orders.issue();
                                u.service.orders.mode = Some('f');
                            }
                            continue;
                        }
                        let raid = diversion.as_ref().and_then(|(ids, supply)| {
                            if !ids.contains(&u.id) {
                                return None;
                            }
                            siege::flank(&mut u.walk, *supply, target, &self.map, &obstacles)
                        });
                        #[cfg(any(test, feature = "balance"))]
                        if raid.is_some() {
                            self.raid_orders[side] += 1;
                        }
                        if let Some(lane) = raid.or_else(|| {
                            assault
                                .as_ref()
                                .and_then(|wave| wave.route(u, &self.map, &obstacles))
                        }) {
                            u.lane = lane;
                            u.walk.order = self.orders.issue();
                        }
                    }
                }
            }
        }
    }

    fn recruit_army(&mut self, plan: &CampaignPlan) {
        let CampaignPlan {
            side,
            threat,
            sight,
            ..
        } = *plan;
        let rival = self.rival(side);
        let period = rival.recruit_period();
        if !rival.recruitment_due(self.time) {
            return;
        }
        if self.nations[side].age >= 2 && self.counter_recruit(side, sight, threat.is_some()) {
            return;
        }
        let n = &self.nations[side];
        if n.age >= 7 && n.food >= 120 && n.timber >= 130 {
            for k in ['õ', 'ò', 'ô', 'ó', aviation::CARRIER] {
                if !self.units.iter().any(|u| u.side == side && u.kind == k)
                    && let Some(id) = self.sources(side, k)
                    && self.sites.iter().any(|b| b.id == id && b.queue.is_empty())
                    && self.act(side, k, id)
                {
                    return;
                }
            }
        }
        let n = &self.nations[side];
        if n.program.known(education::ROBOTICS)
            && (self.time / period).is_multiple_of(3)
            && let Some(id) = self.sources(side, education::SENTRY)
            && (self.act(side, education::MORPH, id)
                || self.act(side, education::LANCER, id)
                || self.act(side, education::SENTRY, id))
        {
            return;
        }
        let n = &self.nations[side];
        let [war, scholar] = heroes::pair(n.age);
        let hero = if self.can_accelerate(side) || n.advancement > 0 {
            scholar
        } else {
            war
        };
        if let Some(hall) = self.sources(side, hero)
            && n.food >= cost(hero, 0).0 + 30
            && n.timber >= cost(hero, 0).1 + 25
            && self.act(side, hero, hall)
        {
            return;
        }
        if self.nations[side].age >= 3 {
            let hall = &epochs::WORKS[self.nations[side].age - 3];
            let k = hall
                .recruits
                .chars()
                .nth((self.time / period % 2) as usize)
                .unwrap();
            if let Some(id) = self.sources(side, k)
                && self.act(side, k, id)
            {
                return;
            }
        }
        if self.nations[side].age >= 2 {
            let fielded = |k| {
                self.units.iter().any(|u| u.side == side && u.kind == k)
                    || self
                        .sites
                        .iter()
                        .any(|b| b.side == side && b.queue.iter().any(|j| j.kind == k))
            };
            let kind = "SRBLM".chars().find(|&k| !fielded(k)).unwrap_or('n');
            if kind != 'n'
                && let Some(id) = self.sources(side, kind)
                && self.act(side, kind, id)
            {
                return;
            }
        }
        if let Some(id) = self.reinforcement_base(side, threat) {
            if threat.is_some_and(|p| self.ranged_support(side, p)) && self.act(side, 'r', id) {
                return;
            }
            let pressure = self.lane_pressure(side, sight);
            self.seed = self.seed.wrapping_mul(6364136223846793005).wrapping_add(1);
            let south = if pressure[0] == pressure[1] || rival.difficulty == 0 {
                self.seed >> 63 == 1
            } else {
                pressure[1] > pressure[0]
            };
            self.act(
                side,
                if south {
                    's'
                } else if self.seed.is_multiple_of(3) {
                    'r'
                } else {
                    'n'
                },
                id,
            );
        }
    }

    pub(super) fn lane_pressure(&self, side: usize, sight: Option<&scouting::Sight>) -> [i32; 2] {
        let mut pressure = [0; 2];
        for u in &self.units {
            if u.side == side {
                pressure[u.lane] -= u.hp;
            } else if hostile(&self.truces, side, u.side)
                && sight.is_none_or(|v| v.sees(u.walk.pos))
            {
                pressure[u.lane] += u.hp;
            }
        }
        pressure
    }
}
