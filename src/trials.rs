//! Offline experiments with optional observation through the last surviving faction.
use super::*;
use serde_json::{Value, json};

// Only the runner can enable observation. Game saves cannot request it.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Serialize)]
pub(super) enum Observation {
    #[default]
    Player,
    Natural,
    NoGroves,
    NoLakes,
    Clear,
}
impl Observation {
    fn prepare(self, g: &mut Game) {
        g.observation = self;
        if matches!(self, Self::NoGroves | Self::Clear) {
            g.map.groves.clear()
        }
        if matches!(self, Self::NoLakes | Self::Clear) {
            g.map.lakes.clear()
        }
    }
}
impl Game {
    // Observe before simultaneous damage can remove the attacker or defender.
    pub(super) fn observe_contacts(&mut self) {
        for (i, n) in self.nations.iter_mut().enumerate() {
            if n.keep > 0
                && n.record.first_contact.is_none()
                && let Some(u) = self.units.iter().find(|u| {
                    hostile(&self.truces, i, u.side)
                        && epochs::fighter(u.kind)
                        && u.walk.pos.distance(self.map.camps[i]) < campaign::HOME
                })
            {
                n.record.first_contact = Some((self.time, u.side));
            }
        }
    }
}

// Track each land engine once from its first observation outside home until
// first contact with a hostile capital or disappearance from the field.
#[derive(Default)]
struct Marches {
    cover: [u32; 3],
    causes: Departures,
    distant_gap_causes: Departures,
    observed: std::collections::BTreeSet<u32>,
    lost_before_departure: u32,
    active: std::collections::BTreeMap<u32, Screen>,
    arrived: std::collections::BTreeSet<u32>,
    missing: std::collections::BTreeSet<u32>,
    sustained: [u32; 3],
    restored: [u32; 3],
    wait_seconds: [u32; 3],
    lost_in_gap: [u32; 3],
    separated: [u32; 3],
    rejoined: u32,
    at_post: u32,
}

#[derive(Clone, Copy)]
enum Screen {
    Pending,
    Together,
    Gap { since: u32, band: usize },
}

fn escorted(g: &Game, u: &Squad) -> bool {
    g.units.iter().any(|guard| {
        guard.side == u.side
            && guard.service.orders.follow == Some(u.id)
            && guard.walk.pos.distance(u.walk.pos) <= bronze::COVER_RADIUS
    })
}

fn at_capital(g: &Game, u: &Squad) -> bool {
    g.map.camps.iter().enumerate().any(|(owner, &p)| {
        hostile(&g.truces, u.side, owner)
            && (g.nations[owner].keep > 0 || g.nations[owner].record.fall == Some(g.time))
            && u.walk.pos.distance(p) < campaign::HOME
    })
}

#[derive(Default, Serialize)]
struct Departures {
    combat: u32,
    transport: u32,
    expedition: u32,
    eliminated: u32,
    other: u32,
}
impl Departures {
    fn record(&mut self, g: &Game, side: usize, id: u32) {
        if g.siege_losses.contains(&id) {
            self.combat += 1;
        } else if g.freight.troops().any(|u| u.id == id) {
            self.transport += 1;
        } else if g.rift.away().any(|u| u.id == id) {
            self.expedition += 1;
        } else if g.nations[side].keep <= 0 {
            self.eliminated += 1;
        } else {
            self.other += 1;
        }
    }
}

impl Marches {
    fn sample(&mut self, g: &Game, side: usize) {
        for (total, tick) in self.cover.iter_mut().zip(g.siege_cover[side]) {
            *total += tick;
        }
        let home = g.map.camps[side];
        for id in &g.siege_losses {
            if self.observed.contains(id)
                && !self.active.contains_key(id)
                && !self.arrived.contains(id)
                && !self.missing.contains(id)
            {
                self.lost_before_departure += 1;
            }
        }
        self.active.retain(|id, state| {
            if g.units.iter().any(|u| u.id == *id) {
                return true;
            }
            self.causes.record(g, side, *id);
            if let Screen::Gap { band, .. } = *state {
                if band == 2 {
                    self.distant_gap_causes.record(g, side, *id);
                }
                self.lost_in_gap[band] += 1;
            }
            self.missing.insert(*id);
            false
        });
        for u in g
            .units
            .iter()
            .filter(|u| u.side == side && epochs::siege(u.kind) && !vehicles::vehicle(u.kind))
        {
            self.observed.insert(u.id);
            let distance = u.walk.pos.distance(home);
            if self.arrived.contains(&u.id)
                || self.missing.contains(&u.id)
                || (distance <= campaign::HOME && !self.active.contains_key(&u.id))
            {
                continue;
            }
            let together = escorted(g, u);
            let state = self.active.entry(u.id).or_insert(if together {
                Screen::Together
            } else {
                Screen::Pending
            });
            match (*state, together) {
                (Screen::Together, false) => {
                    let band = usize::from(distance >= 1000.) + usize::from(distance >= 2000.);
                    self.separated[band] += 1;
                    *state = Screen::Gap {
                        since: g.time,
                        band,
                    };
                }
                (Screen::Gap { since, band }, false) if g.time == since + 7 => {
                    self.sustained[band] += 1
                }
                (Screen::Pending | Screen::Gap { .. }, true) => {
                    if let Screen::Gap { since, band } = *state {
                        self.restored[band] += 1;
                        self.wait_seconds[band] += g.time - since;
                    }
                    self.rejoined += 1;
                    self.at_post += u32::from(g.near_forward_post(side, u.walk.pos));
                    *state = Screen::Together;
                }
                _ => {}
            }
            if at_capital(g, u) {
                self.active.remove(&u.id);
                self.arrived.insert(u.id);
            }
        }
    }
    fn report(&self) -> Value {
        json!({
            "observed":self.observed.len(),
            "departed":self.arrived.len()+self.missing.len()+self.active.len(),
            "lost_before_departure":self.lost_before_departure,
            "causes":self.causes, "distant_gap_causes":self.distant_gap_causes,
            "cover":{"shots":self.cover[0],"reduced":self.cover[1],"prevented":self.cover[2]},
            "arrived":self.arrived.len(), "missing":self.missing.len(), "active":self.active.len(),
            "separations":self.separated, "sustained":self.sustained,
            "restored":self.restored, "wait_seconds":self.wait_seconds,
            "missing_in_gap":self.lost_in_gap,
            "joined":self.rejoined, "joined_at_post":self.at_post
        })
    }
}

// Sample the final scheduled ten minutes after each combat resolution.
// Diagnostics never feed back into orders or saved games.
#[derive(Default)]
struct Front {
    samples: u32,
    no_target: u32,
    no_march: u32,
    last_hit: Option<u32>,
    losses: u32,
    arrivals: std::collections::BTreeSet<u32>,
    siege: std::collections::BTreeSet<u32>,
    escorted: std::collections::BTreeSet<u32>,
}
impl Front {
    fn sample(&mut self, g: &Game, side: usize, previous: (i32, u32)) {
        self.samples += 1;
        let n = &g.nations[side];
        if n.keep < previous.0 {
            self.last_hit = Some(g.time)
        }
        self.losses += n.record.troops.saturating_sub(previous.1);
        self.no_target += u32::from(g.raid_target(side).is_none());
        let mut marching = false;
        for u in g
            .units
            .iter()
            .filter(|u| u.side == side && epochs::fighter(u.kind))
        {
            marching |= !u.walk.route.is_empty();
            if !at_capital(g, u) {
                continue;
            }
            self.arrivals.insert(u.id);
            if epochs::siege(u.kind) {
                self.siege.insert(u.id);
                if escorted(g, u) {
                    self.escorted.insert(u.id);
                }
            }
        }
        self.no_march += u32::from(!marching);
    }
    fn report(&self) -> Value {
        json!({"samples":self.samples,"no_target":self.no_target,"no_march":self.no_march,
        "last_hit":self.last_hit,"losses":self.losses,"arrivals":self.arrivals.len(),
        "siege":self.siege.len(),"escorted":self.escorted.len()})
    }
}

// Trial-only observations at whole seconds. Preserve the first time each
// condition was seen even if a hall later falls or reserves are spent.
#[derive(Default)]
struct OpeningProgress {
    hall: Option<u32>,
    center: Option<u32>,
    study: Option<u32>,
    funds: Option<u32>,
    order: Option<u32>,
}

impl OpeningProgress {
    fn sample(&mut self, g: &Game, side: usize, age: usize) {
        let n = &g.nations[side];
        if n.age != age || n.keep <= 0 || age + 1 == AGES.len() {
            return;
        }
        let hall = match age {
            0 => 'b',
            1 => 't',
            _ => epochs::requirement(age).unwrap(),
        };
        let (food, timber) = payments::epoch_price(age);
        let ordered = n.advancement > 0;
        for (stamp, met) in [
            (&mut self.hall, g.has(side, hall)),
            (&mut self.center, g.has(side, 'Z')),
            (&mut self.study, n.program.ready(age)),
            (
                &mut self.funds,
                ordered || n.food >= food && n.timber >= timber,
            ),
            (&mut self.order, ordered),
        ] {
            if met {
                stamp.get_or_insert(g.time);
            }
        }
    }

    fn report(&self, n: &Nation, age: usize) -> Value {
        let outcome = if age + 1 == AGES.len() {
            "final"
        } else if n.age > age {
            "advanced"
        } else if n.keep <= 0 {
            "eliminated"
        } else if n.advancement > 0 {
            "in progress"
        } else if self.order.is_some() {
            "interrupted"
        } else if !n.program.ready(age) {
            "study pending"
        } else if self.funds.is_none() {
            "funds pending"
        } else {
            "no order"
        };
        let completed = n
            .record
            .epochs
            .iter()
            .find(|(_, reached)| *reached == age + 1)
            .map(|(time, _)| *time);
        let remaining = (n.age == age && n.keep > 0 && n.advancement > 0).then_some(n.advancement);
        json!({"completed":completed,"remaining_ticks":remaining,
            "outcome": outcome, "hall":self.hall, "center":self.center,
            "study":self.study, "funds":self.funds, "order":self.order})
    }
}

#[derive(Debug)]
pub struct Trial {
    observation: Observation,
    seed: u32,
    sides: usize,
    size: u8,
    age: usize,
    rotation: usize,
    doctrine_shift: usize,
    legacy: bool,
    reversed: bool,
    limit: u32,
    mirror: bool,
    empire: bool,
}

impl Trial {
    fn opening(&self) -> Game {
        self.opening_at(self.age)
    }
    fn opening_at(&self, age: usize) -> Game {
        let mut g = Game::opening_map(
            self.seed.into(),
            self.sides - 1,
            self.size,
            Default::default(),
            !self.legacy,
        );
        self.observation.prepare(&mut g);
        assert!(g.opening_epoch(age));
        let level = |side: usize| {
            if self.mirror {
                1
            } else {
                [2, 0, 1, 1][(side + self.rotation) % self.sides]
            }
        };
        g.set_difficulty(level(0));
        let rivals = (1..self.sides)
            .map(|side| rules::Rival {
                difficulty: level(side),
                pace: rules::Pace::Standard,
                crest: side as u8,
            })
            .collect();
        assert!(g.configure(rules::Rules {
            rivals,
            empire: self.empire,
            ..Default::default()
        }));
        g.enable_scouting();
        g.dynamic_weather = true;
        g
    }
    /// Compare three legal rival presets from one saved decision point.
    /// Only the observation is suitable for model input.
    pub fn experiment(&self) -> Result<Value, String> {
        use rules::Pace::*;
        if self.sides != 2 || self.limit <= 90 {
            return Err("pace experiments require a duel longer than 90s".into());
        }
        let mut g = self.opening();
        while g.time < 90 && g.result().is_none() {
            advance(&mut g);
        }
        if g.result().is_some() {
            return Err("match ended before the decision".into());
        }
        let n = &g.nations[1];
        let sight = g.sight(1);
        let observation = json!({
            "food":n.food, "timber":n.timber, "age":n.age, "strategy":g.doctrine(1),
            "home_threat":g.danger(1,Some(&sight)).is_some(),
            "regrouping":g.regrouping(1), "soldiers_lost":n.record.troops,
            "known_target":g.raid_target(1).is_some(),
            "own_fighters":g.units.iter().filter(|u|u.side==1 && epochs::fighter(u.kind)).count(),
            "visible_enemies":g.units.iter().filter(|u|u.side==0 && epochs::fighter(u.kind) && sight.sees(u.walk.pos)).count()
        });
        let mut outcomes = json!({});
        for pace in [Standard, Measured, Relentless] {
            let mut fork = restore(&g)?;
            fork.rules.rivals[0].pace = pace;
            while fork.time < self.limit && fork.result().is_none() {
                advance(&mut fork);
            }
            outcomes[format!("{pace:?}")] = json!(fork.result().unwrap_or("Timeout"));
        }
        Ok(
            json!({"seed":self.seed,"rotation":self.rotation,"observation":observation,
            "seat_zero_results":outcomes}),
        )
    }
    /// Hold both commanders at Normal with identical non-tower priorities.
    /// Compare timing and plot preference independently, changing one seat at a time.
    pub fn towers(&self) -> Result<Value, String> {
        if self.sides != 2 || !self.mirror || self.age != 0 {
            return Err("tower trials require mirror duels with the default age setting and start in Copper".into());
        }
        let opening = self.opening_at(epochs::era('t'));
        let mut games = Vec::new();
        for (seat, start, inner) in [
            (None, 0, false),
            (Some(0), 35, false),
            (Some(1), 35, false),
            (Some(0), 55, false),
            (Some(1), 55, false),
            (Some(0), 35, true),
            (Some(1), 35, true),
        ] {
            let mut g = restore(&opening)?;
            let mut first = [None; 2];
            let mut positions = [None; 2];
            while g.time < self.limit && g.result().is_none() {
                advance_with(&mut g, |g, side| {
                    let plot =
                        (inner && seat == Some(side)).then(|| g.map.local(side, Point(320., 255.)));
                    g.command_campaign(
                        side,
                        if seat == Some(side) && g.time >= start {
                            strategy::Doctrine::Warden
                        } else {
                            strategy::Doctrine::Vanguard
                        },
                        plot,
                    );
                    if first[side].is_none()
                        && let Some(tower) = g
                            .sites
                            .iter()
                            .find(|b| b.side == side && b.kind == 't' && b.ready())
                    {
                        first[side] = Some(g.time);
                        positions[side] = Some(tower.pos);
                    }
                });
            }
            games.push(
                json!({"warden":seat,"start":start,"inner":inner,"positions":positions,"first_towers":first,"seconds":g.time,
                "seat_zero_result":g.result().unwrap_or("Timeout")}),
            );
        }
        Ok(json!({"seed":self.seed,"opening_age":epochs::era('t'),"games":games}))
    }
    /// Cross camp assignment with command order while keeping the rest of the map fixed.
    /// These counterfactual starts are isolated from normal save files.
    pub fn seats(&self) -> Result<Value, String> {
        if self.sides != 2 || !self.mirror || self.age != 0 || self.size == 0 {
            return Err(
                "seat trials require mirror duels on generated maps in the first epoch".into(),
            );
        }
        let opening = self.opening();
        let mut games = Vec::new();
        for swapped in [false, true] {
            for reversed in [false, true] {
                let mut g = restore(&opening)?;
                if swapped {
                    g.map.camps.swap(0, 1);
                    for i in 0..4 {
                        g.map.deposits.swap(i, i + 4);
                        g.stock.swap(i, i + 4);
                    }
                    for town in &mut g.sites {
                        town.pos = g.map.camps[town.side];
                    }
                    let (left, right) = g.workers.split_at_mut(5);
                    for (a, b) in left.iter_mut().zip(right) {
                        std::mem::swap(&mut a.walk.pos, &mut b.walk.pos);
                    }
                }
                while g.time < self.limit && g.result().is_none() {
                    advance_ordered(&mut g, reversed, |g, side| {
                        g.command_campaign(side, strategy::Doctrine::Vanguard, None);
                    });
                }
                games.push(json!({"swapped":swapped,"reversed":reversed,
                    "seconds":g.time,"seat_zero_result":g.result().unwrap_or("Timeout")}));
            }
        }
        Ok(json!({"seed":self.seed,"camps":opening.map.camps,"games":games}))
    }
    fn strategy(&self, g: &Game, side: usize) -> strategy::Doctrine {
        g.doctrine((side + self.doctrine_shift) % self.sides)
    }
    fn advance_campaign(&self, g: &mut Game) -> u128 {
        advance_ordered(g, self.reversed, |g, side| {
            g.command_campaign(side, self.strategy(g, side), None)
        })
    }
    pub fn run(&self, now_ns: impl Fn() -> u128) -> Result<Value, String> {
        self.play(self.opening(), now_ns)
    }

    /// Every build faces a fixed or permuted opponent in both seats. A common ore delivery
    /// isolates the effects of Mines from the time needed to unlock it.
    pub fn civilizations(
        &self,
        varied: bool,
        now_ns: impl Fn() -> u128,
        mut emit: impl FnMut(Value),
    ) -> Result<(), String> {
        if !self.mirror || self.sides != 2 || self.age != 8 {
            return Err("civilizations requires a mirrored two-player Steam start".into());
        }
        for code in 0..81 {
            let build = [code / 27, code / 9 % 3, code / 3 % 3, code % 3];
            // A cyclic shift of the four decisions is a bijection. Across three
            // consecutive seeds each build faces every option for each milestone.
            let opponent = if varied {
                let [a, b, c, d] = build;
                [d, a, b, c].map(|i| (i + (self.seed % 3) as usize) % 3)
            } else {
                [0; 4]
            };
            for seat in 0..2 {
                let mut g = self.opening();
                for side in 0..2 {
                    let [founding, charter, hall, reform] =
                        if side == seat { build } else { opponent };
                    g.nations[side].receive(Resource::Ore, 16, 0);
                    if !g.adopt_heritage(side, founding)
                        || !g.adopt_charter(side, charter)
                        || !g.choose_civic(side, 5, hall)
                        || !g.choose_civic(side, 8, reform)
                    {
                        return Err("invalid civilization opening".into());
                    }
                }
                let mut row = self.play(g, &now_ns)?;
                row["build"] = json!(build);
                row["opponent"] = json!(opponent);
                row["seat"] = json!(seat);
                emit(row);
            }
        }
        Ok(())
    }

    /// Keep terrain, opponents and rules fixed across all four openings.
    pub fn traditions(&self, now_ns: impl Fn() -> u128) -> Result<Vec<Value>, String> {
        let mut rows = vec![self.run(&now_ns)?];
        for choice in 0..heritage::CHOICES.len() {
            let mut g = self.opening();
            if !g.found_civilizations(choice) {
                return Err("Invalid founding tradition".into());
            }
            rows.push(self.play(g, &now_ns)?);
        }
        Ok(rows)
    }

    fn play(&self, mut g: Game, now_ns: impl Fn() -> u128) -> Result<Value, String> {
        let routes =
            (self.empire || self.observation != Observation::Player).then(|| opening_routes(&g));
        let mut elapsed = 0;
        let mut idle = [0; 4];
        let mut longest = [0; 4];
        let mut milestones: [OpeningProgress; 4] = Default::default();
        for (side, progress) in milestones.iter_mut().enumerate().take(g.nations.len()) {
            progress.sample(&g, side, self.age);
        }
        let mut forward = [false; 4];
        let mut marches: [Marches; 4] = Default::default();
        let mut fronts = [const { None }; 4];
        let observe_from = self.limit.saturating_sub(600);

        // A type may predate its recruits. Keep the two deployment clocks separate.
        let mut fielded = [[None; AGES.len()]; 4];
        let mut fielded_by_training_age = [[None; AGES.len()]; 4];
        let mut snapshots = Vec::new();
        let mut steps = 0;
        let mut checks = 0;
        while g.time < self.limit && g.result().is_none() {
            let checkpoint = g.time.is_multiple_of(60);
            let mut fork = if checkpoint { Some(restore(&g)?) } else { None };
            let prior: Vec<_> = g
                .nations
                .iter()
                .map(|n| {
                    (
                        (n.record.credits, n.record.debits),
                        (n.keep, n.record.troops),
                    )
                })
                .collect();
            let start = now_ns();
            steps += self.advance_campaign(&mut g);
            elapsed += now_ns().saturating_sub(start);
            if let Some(other) = fork.as_mut() {
                self.advance_campaign(other);
                if other.save_json() != g.save_json()
                    || !other.nations.iter().zip(&g.nations).all(|(a, b)| {
                        a.record.first_contact == b.record.first_contact
                            && a.record.first_camp_hit == b.record.first_camp_hit
                            && a.record.recruitment == b.record.recruitment
                            && a.record.timber_bought == b.record.timber_bought
                    })
                {
                    return Err(format!("replay diverged at {}s", g.time));
                }
                checks += 1;
            }
            for u in &g.units {
                if epochs::fighter(u.kind) {
                    fielded[u.side][epochs::era(u.kind)].get_or_insert(g.time);
                    if let Some(age) = u.trained_age {
                        fielded_by_training_age[u.side][age].get_or_insert(g.time);
                    }
                }
            }
            if g.time.is_multiple_of(300) && g.result().is_none() {
                snapshots.push(snapshot(&g));
            }
            for (i, n) in g.nations.iter().enumerate() {
                if [
                    n.food,
                    n.timber,
                    n.ledger.stone,
                    n.ledger.ore,
                    n.ledger.coin,
                ]
                .iter()
                .any(|&v| v < 0)
                {
                    return Err(format!("negative stock for side {i} at {}s", g.time));
                }
                milestones[i].sample(&g, i, self.age);
                forward[i] |= g.sites.iter().any(|b| {
                    b.side == i
                        && b.kind == 'b'
                        && b.operating()
                        && b.pos.distance(g.map.camps[i]) > 400.
                });
                let (ledger, army) = prior[i];
                if routes.is_some() && army.0 > 0 {
                    marches[i].sample(&g, i);
                }
                if routes.is_some() && g.time > observe_from && army.0 > 0 {
                    fronts[i]
                        .get_or_insert_with(Front::default)
                        .sample(&g, i, army);
                }
                if n.keep > 0 && ledger == (n.record.credits, n.record.debits) {
                    idle[i] += 1;
                    longest[i] = longest[i].max(idle[i]);
                } else {
                    idle[i] = 0;
                }
            }
        }
        // Finished matches are score reports and cannot be resumed.
        if g.result().is_none() {
            restore(&g)?;
        }
        let sides: Vec<_> = g
            .nations
            .iter()
            .enumerate()
            .map(|(i, n)| {
                json!({
                    "doctrine":self.strategy(&g,i),"camp":g.map.camps[i],
                    "history":n.history(),"activations":n.civic.uses,
                    "tradition":n.heritage_index().map(|j|heritage::CHOICES[j].0),
                    "branches":discoveries::ALL.iter().filter(|d|matches!(d.key,discoveries::FOREST|discoveries::QUARRY|discoveries::PROTECT|discoveries::SIEGE) && n.program.known(d.key)).map(|d|d.name).collect::<Vec<_>>(),
                    "raid_orders":g.raid_orders[i],
                    "marches":routes.as_ref().map(|_|marches[i].report()),
                "front":fronts[i].as_ref().map(Front::report),
                    "first_contact":n.record.first_contact,"first_camp_hit":n.record.first_camp_hit,
                    "seat":i,"difficulty":g.rival(i).difficulty,"standing":n.keep>0,
                    "age":n.age,"epochs":n.record.epochs,"discovery":n.record.discovery,
                    "school":n.record.school,"population":g.population(i),"fall":n.record.fall,
                    "opening_progress":milestones[i].report(n,self.age),
                    "timber_bought":n.record.timber_bought,
                    "fielded_by_training_age":fielded_by_training_age[i],
                    "fielded":fielded[i],"fighter_spend":n.record.recruitment,"forward_barracks":forward[i],
                    "equipment":n.ledger.equipment,"carts":n.ledger.carts,
                    "credits":n.record.credits,"debits":n.record.debits,
                    "longest_quiet_seconds":longest[i],"possible_stall":longest[i]>=120
                })
            })
            .collect();
        let winner = if g.nations.iter().filter(|n| n.keep > 0).count() == 1 {
            g.nations.iter().position(|n| n.keep > 0)
        } else {
            None
        };
        let seat_result = if g.nations[0].keep <= 0
            && (g.nations.iter().any(|n| n.keep > 0)
                || g.nations[0].record.fall.is_some_and(|t| t < g.time))
        {
            "Defeat"
        } else {
            g.result().unwrap_or("Timeout")
        };
        Ok(json!({
            "observation":self.observation,"winner":winner,"opening_routes":routes,
            "outcome":match (winner,g.result()){(Some(_),_)=>"Conquest",(_,Some("Draw"))=>"Draw",(_,None)=>"Timeout",_=>"Player eliminated"},
            "seed":self.seed, "rotation":self.rotation, "mirror":self.mirror,"empire":self.empire,
            "balanced_starts":g.balanced_starts,"reversed":self.reversed,
            "doctrine_shift":self.doctrine_shift,"snapshots":snapshots,
            "map":self.size, "opening_age":self.age, "seconds":g.time,
            "limit":self.limit, "seat_zero_result":seat_result,
            "mean_step_ns":elapsed/steps, "replay_checks":checks, "sides":sides
        }))
    }
}
// Probe identical points on both maps, just outside each starting settlement.
fn opening_routes(g: &Game) -> Vec<Value> {
    let mut routes = Vec::new();
    for (i, &home) in g.map.camps.iter().enumerate() {
        let paths = g.paths(i);
        for (j, &other) in g.map.camps.iter().enumerate() {
            if i == j {
                continue;
            }
            let start = Point(home.0, home.1 - 60.);
            let end = Point(other.0, other.1 - 60.);
            let mut walk = Walker::new(start);
            let length = walk.plan(end, None, &paths).map(|_| {
                let mut prev = start;
                walk.route
                    .iter()
                    .map(|&p| {
                        let d = prev.distance(p);
                        prev = p;
                        d
                    })
                    .sum::<f32>()
            });
            routes.push(json!({"from":i,"to":j,"direct":start.distance(end),"planned":length}));
        }
    }
    routes
}
fn snapshot(g: &Game) -> Value {
    let survivors: Vec<_> = g
        .nations
        .iter()
        .enumerate()
        .filter(|(_, n)| n.keep > 0)
        .map(|(i, n)| json!({"seat":i,"age":n.age,"fighter_spend":n.record.recruitment}))
        .collect();
    json!({"seconds":g.time,"survivors":survivors})
}
/// Run each starting economy under truce for thirty minutes on the same large map.
pub fn epoch_economy_sample() -> Result<Vec<Value>, String> {
    let mut rows = Vec::with_capacity(AGES.len());
    for (age, name) in AGES.iter().enumerate() {
        let mut g = Game::opening_map(102, 1, 3, Default::default(), true);
        assert!(g.opening_epoch(age));
        assert!(g.set_truce(0, 1, true));
        let mut progress = OpeningProgress::default();
        let mut last_five = [0; 2];
        for second in 1..=1800 {
            advance_with(&mut g, |g, side| {
                if side == 0 {
                    g.command_campaign(side, strategy::Doctrine::Scholar, None)
                }
            });
            progress.sample(&g, 0, age);
            let n = &g.nations[0];
            if n.food < 0 || n.timber < 0 {
                return Err(format!("{name} overdrawn at {second}"));
            }
            if second == 1500 {
                last_five.copy_from_slice(&n.record.credits[..2]);
            }
        }
        let n = &g.nations[0];
        for (j, total) in last_five.iter_mut().enumerate() {
            *total = n.record.credits[j] - *total;
        }
        rows.push(json!({"epoch":name,"first":progress.report(n,age),
            "advance_cost":(age+1<AGES.len()).then(||payments::epoch_price(age)),
            "first_advance":n.record.epochs.first().map(|e|e.0),
            "end":AGES[n.age],"final_five_minutes":last_five,
            "credits":&n.record.credits[..2],"debits":&n.record.debits[..2]}));
        if g.time != 1800 || last_five.contains(&0) {
            return Err(format!("{name} lost production"));
        }
        if age + 1 < AGES.len()
            && (n.age <= age
                || !matches!((progress.study,progress.order),(Some(s),Some(o)) if s<=o))
        {
            return Err(format!(
                "{name} did not complete a funded advance after research"
            ));
        }
    }
    Ok(rows)
}

fn advance(g: &mut Game) -> u128 {
    advance_with(g, Game::computer)
}
fn advance_with(g: &mut Game, order: impl FnMut(&mut Game, usize)) -> u128 {
    advance_ordered(g, false, order)
}
fn advance_ordered(g: &mut Game, reversed: bool, mut order: impl FnMut(&mut Game, usize)) -> u128 {
    let mut steps = 0;
    for _ in 0..10 {
        if g.result().is_some() {
            break;
        }
        g.step_with(|g| {
            for index in 0..g.nations.len() {
                let side = if reversed {
                    g.nations.len() - 1 - index
                } else {
                    index
                };
                if g.nations[side].keep > 0 {
                    order(g, side);
                }
            }
        });
        steps += 1;
    }
    steps
}
fn restore(g: &Game) -> Result<Game, String> {
    let save = g.save_json();
    let mut fork = Game::load_prepared(save.as_bytes(), |game| g.observation.prepare(game))
        .ok_or_else(|| format!("save rejected at {}s", g.time))?;
    if fork.save_json() != save {
        return Err(format!("save changed at {}s", g.time));
    }
    for (n, source) in fork.nations.iter_mut().zip(&g.nations) {
        n.record.first_contact = source.record.first_contact;
        n.record.first_camp_hit = source.record.first_camp_hit;
        n.record.recruitment = source.record.recruitment;
        n.record.timber_bought = source.record.timber_bought;
    }
    Ok(fork)
}

pub fn suite(args: &[String]) -> Result<impl Iterator<Item = Trial>, String> {
    let pairs = args.first().is_some_and(|s| s == "empire-pairs");
    let empire = pairs || args.first().is_some_and(|s| s == "empire");
    let mirror = empire || args.first().is_some_and(|s| s == "mirror");
    let cross = args.first().is_some_and(|s| s == "cross");
    let districts = args.first().is_some_and(|s| s == "districts");
    let routes = args.first().is_some_and(|s| s == "routes");
    let conquest = args.first().is_some_and(|s| s == "conquest");
    let args = if mirror || cross || districts || routes || conquest {
        &args[1..]
    } else {
        args
    };
    let usage = "expected [mirror|empire|empire-pairs (2 players)|conquest|routes|cross (4 players)|districts (3–4 players on size 2–3)] [seed 0..4294967295] [maps 1..10000] [seconds 1..7200] [players 2..4] [size 0..3] [age 0..13]";
    let mut fields = [42, 1, 300, 2, 1, 0];
    if args.len() > fields.len() {
        return Err(usage.into());
    }
    for (v, arg) in fields.iter_mut().zip(args) {
        *v = arg.parse::<u32>().map_err(|_| usage)?;
    }
    let [seed, count, limit, players, size, age] = fields;
    if !(1..=10000).contains(&count)
        || !(1..=7200).contains(&limit)
        || !(2..=4).contains(&players)
        || pairs && players != 2
        || cross && players != 4
        || districts && (players < 3 || size < 2)
        || routes && size == 0
        || size > 3
        || (size == 0 && players != 2)
        || age as usize >= AGES.len()
        || seed.checked_add(count - 1).is_none()
    {
        return Err(usage.into());
    }
    let rotations = if mirror { 1 } else { players as usize };
    let variants = if pairs {
        2
    } else if cross || districts || routes {
        4
    } else {
        1
    };
    Ok((0..count).flat_map(move |offset| {
        (0..rotations * variants).map(move |index| Trial {
            observation: if routes {
                [
                    Observation::Natural,
                    Observation::NoGroves,
                    Observation::NoLakes,
                    Observation::Clear,
                ][index / rotations]
            } else if conquest {
                Observation::Natural
            } else {
                Observation::Player
            },
            seed: seed + offset,
            sides: players as usize,
            size: size as u8,
            age: age as usize,
            rotation: index % rotations,
            doctrine_shift: if cross || pairs { index / rotations } else { 0 },
            legacy: districts && index / rotations < 2,
            reversed: districts && index / rotations % 2 == 1,
            limit,
            mirror,
            empire,
        })
    }))
}

#[test]
fn suite_respects_map_limits_and_seed_range() {
    let plan = |line: &str| {
        suite(
            &line
                .split_whitespace()
                .map(String::from)
                .collect::<Vec<_>>(),
        )
        .map(Iterator::count)
    };
    assert_eq!(plan("mirror 1 5"), Ok(5));
    assert_eq!(plan("empire 1 5"), Ok(5));
    assert_eq!(plan("1 5 90 4"), Ok(20));
    assert!(plan("1 1 90 4 0").is_err());
    assert!(plan("4294967295 2").is_err());
    assert!(plan("1 0").is_err());
}

#[test]
fn copper_recruits_count_in_their_training_age_even_for_older_unit_types() {
    let args = ["empire", "614", "1", "100", "2", "2", "1"].map(String::from);
    let trial = suite(&args).unwrap().next().unwrap();
    let report = trial.run(|| 0).unwrap();
    let pioneer = &report["sides"][1];
    assert!(pioneer["fielded"][0].is_number());
    assert_eq!(pioneer["fielded_by_training_age"][1], pioneer["fielded"][0]);
    assert!(pioneer["fielded_by_training_age"][0].is_null());
}

#[test]
fn rotating_starts_replay_across_a_minute() {
    let mut t = Trial {
        seed: 42,
        sides: 3,
        size: 1,
        age: 0,
        rotation: 0,
        doctrine_shift: 0,
        legacy: false,
        reversed: false,
        observation: Observation::Player,
        limit: 61,
        mirror: false,
        empire: false,
    };
    let first = t.run(|| 0).unwrap();
    assert_eq!(first["replay_checks"], 2);
    t.rotation = 1;
    assert_eq!(t.opening().rival(2).difficulty, 2);
    assert_eq!(first["sides"][0]["difficulty"], 2);
}

#[test]
fn completed_game_uses_the_score_instead_of_resuming() {
    let t = Trial {
        seed: 42,
        sides: 2,
        size: 1,
        age: 0,
        rotation: 0,
        doctrine_shift: 0,
        legacy: false,
        reversed: false,
        observation: Observation::Player,
        limit: 1200,
        mirror: false,
        empire: false,
    };
    let report = t.run(|| 0).unwrap();
    assert_ne!(report["seat_zero_result"], "Timeout");
    assert!(
        report["sides"]
            .as_array()
            .unwrap()
            .iter()
            .any(|s| s["standing"] == false)
    );
}

#[test]
fn pace_forks_reproduce_standard_and_keep_outcomes_private() {
    let t = suite(&["371".into(), "1".into(), "120".into()])
        .unwrap()
        .next()
        .unwrap();
    let forks = t.experiment().unwrap();
    assert_eq!(forks["seat_zero_results"].as_object().unwrap().len(), 3);
    assert_eq!(
        forks["seat_zero_results"]["Standard"],
        t.run(|| 0).unwrap()["seat_zero_result"]
    );
    assert_eq!(forks, t.experiment().unwrap());
    let observation = &forks["observation"];
    for key in ["seed", "rotation", "seat_zero_results", "sides"] {
        assert!(observation.get(key).is_none());
    }
}

#[test]
fn tower_comparisons_share_the_opening_and_reject_unequal_settings() {
    let mut t = suite(&["mirror".into(), "401".into(), "1".into(), "55".into()])
        .unwrap()
        .next()
        .unwrap();
    let comparison = t.towers().unwrap();
    let games = comparison["games"].as_array().unwrap();
    assert_eq!(games.len(), 7);
    for (game, seat) in
        games
            .iter()
            .zip([None, Some(0), Some(1), Some(0), Some(1), Some(0), Some(1)])
    {
        assert_eq!(game["warden"], json!(seat));
        if game["start"] == 35 {
            assert!(game["first_towers"][seat.unwrap()].is_number());
        } else {
            assert_eq!(game["first_towers"], json!([null, null]));
        }
    }
    t.mirror = false;
    assert!(t.towers().is_err());
}

#[test]
fn seat_crossover_keeps_the_vanguard_control_and_rejects_unequal_duels() {
    let mut trial = suite(&["mirror".into(), "401".into(), "1".into(), "180".into()])
        .unwrap()
        .next()
        .unwrap();
    let a = trial.seats().unwrap();
    assert_eq!(a, trial.seats().unwrap());
    let control = &trial.towers().unwrap()["games"][0];
    for (i, game) in a["games"].as_array().unwrap().iter().enumerate() {
        assert_eq!(game["swapped"], i >= 2);
        assert_eq!(game["reversed"], i % 2 == 1);
    }
    assert_eq!(
        a["games"][0]["seat_zero_result"],
        control["seat_zero_result"]
    );
    assert_eq!(a["games"][0]["seconds"], control["seconds"]);
    trial.mirror = false;
    assert!(trial.seats().is_err());
}

#[test]
fn cross_varies_doctrine_independently_of_difficulty() {
    let args = "cross 72 1 1 4 3 2"
        .split_whitespace()
        .map(String::from)
        .collect::<Vec<_>>();
    let trials = suite(&args).unwrap().collect::<Vec<_>>();
    assert_eq!(trials.len(), 16);
    let opening = trials[0].opening();
    for (i, t) in trials.iter().enumerate() {
        let g = t.opening();
        assert_eq!(g.map.camps, opening.map.camps);
        let r = t.run(|| 0).unwrap();
        for side in 0..4 {
            assert_eq!(
                r["sides"][side]["doctrine"],
                json!(opening.doctrine((side + i / 4) % 4))
            );
            assert_eq!(r["sides"][side]["difficulty"], [2, 0, 1, 1][(side + i) % 4]);
        }
    }
    assert!(suite(&args[..4]).is_err());
}

#[test]
fn spending_snapshot_counts_only_surviving_sides() {
    let mut g = Game::skirmish(72, 3, 3);
    g.time = 300;
    g.nations[1].keep = 0;
    g.nations[2].record.recruitment = [20, 35];
    let r = snapshot(&g);
    assert_eq!(r["seconds"], 300);
    assert_eq!(r["survivors"].as_array().unwrap().len(), 3);
    assert_eq!(r["survivors"][1]["seat"], 2);
    assert_eq!(r["survivors"][1]["fighter_spend"], json!([20, 35]));
}

#[test]
fn districts_pair_layout_and_order_while_preserving_every_seat() {
    let args = |s: &str| s.split_whitespace().map(String::from).collect::<Vec<_>>();
    assert!(suite(&args("districts 72 1 1 2 3")).is_err());
    assert!(suite(&args("districts 72 1 1 4 1")).is_err());
    let cases = suite(&args("districts 72 1 1 4 3 2"))
        .unwrap()
        .collect::<Vec<_>>();
    assert_eq!(cases.len(), 16);
    for (index, t) in cases.iter().enumerate() {
        let g = t.opening();
        assert_eq!(g.balanced_starts, index >= 8);
        assert_eq!(t.reversed, (index / 4) % 2 == 1);
        assert_eq!(g.map.camps, cases[index ^ 4].opening().map.camps);
        assert_eq!(t.rotation, index % 4);
        assert_eq!(t.doctrine_shift, 0);
    }
    let mut g = cases[0].opening();
    g.nations[2].keep = 0;
    let mut order = Vec::new();
    advance_ordered(&mut g, true, |_, side| order.push(side));
    assert_eq!(order, [3, 1, 0]);
}

#[test]
fn route_controls_keep_districts_deposits_and_replay_geometry() {
    let args = "routes 76 1 1 4 3 2"
        .split_whitespace()
        .map(String::from)
        .collect::<Vec<_>>();
    let cases = suite(&args).unwrap().collect::<Vec<_>>();
    assert_eq!(cases.len(), 16);
    let original = cases[0].opening();
    for (i, t) in cases.iter().step_by(4).enumerate() {
        let g = t.opening();
        assert_eq!(original.map.camps, g.map.camps);
        assert_eq!(original.map.deposits, g.map.deposits);
        assert_eq!(g.map.groves.is_empty(), i % 2 == 1);
        assert_eq!(g.map.lakes.is_empty(), i >= 2);
        let fork = restore(&g).unwrap();
        assert_eq!(fork.map.lakes, g.map.lakes);
        assert_eq!(fork.map.groves, g.map.groves);
        let routes = opening_routes(&g);
        assert_eq!(routes.len(), 12);
        assert_eq!(opening_routes(&fork), routes);
        assert!(routes.iter().all(|r| {
            r["planned"]
                .as_f64()
                .is_some_and(|d| d + 0.1 >= r["direct"].as_f64().unwrap())
        }));
    }
}

#[test]
fn spectator_checkpoints_do_not_enable_play_after_defeat() {
    let mut g = Game::skirmish(76, 3, 3);
    Observation::Natural.prepare(&mut g);
    g.nations[0].keep = 0;
    g.nations[0].record.fall = Some(0);
    g.nations[1].record.first_contact = Some((0, 2));
    g.nations[1].record.timber_bought = 16;
    g.nations[1].record.recruitment = [5, 10];
    g.abandon();
    assert!(g.result().is_none());
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    let mut fork = restore(&g).unwrap();
    assert_eq!(fork.nations[1].record.timber_bought, 16);
    assert_eq!(fork.nations[1].record.recruitment, [5, 10]);
    assert_eq!(fork.nations[1].record.first_contact, Some((0, 2)));
    advance(&mut fork);
    assert_eq!(fork.time, 1);
    fork.nations[1].keep = 0;
    assert!(fork.result().is_none());
    fork.nations[2].keep = 0;
    assert_eq!(fork.result(), Some("Defeat"));
    fork.nations[3].keep = 0;
    assert_eq!(fork.result(), Some("Draw"));
}

#[test]
fn front_counts_each_arriving_engine_once_and_tracks_escort_distance() {
    let mut g = Game::new(42);
    assert!(g.opening_epoch(2));
    let p = Point(g.map.camps[1].0 - 80., g.map.camps[1].1);
    for k in ['R', 'S'] {
        let id = g.id();
        g.units.push(Squad {
            kind: k,
            id,
            side: 0,
            service: Default::default(),
            trained_age: Some(2),
            walk: Walker::new(p),
            hp: 6,
            max_hp: 6,
            lane: 0,
        });
    }
    g.escort_column(0, true);
    g.units[1].walk.pos.0 -= 100.;
    let mut front = Front::default();
    front.sample(&g, 0, (100, 0));
    assert!(front.escorted.is_empty());
    g.units[1].walk.pos = p;
    front.sample(&g, 0, (100, 0));
    front.sample(&g, 0, (100, 0));
    assert_eq!(front.report()["escorted"], 1);
    assert_eq!(front.report()["siege"], 1);
    assert_eq!(front.report()["arrivals"], 2);
    assert_eq!(front.report()["samples"], 3);
}

#[test]
fn marches_count_transitions_and_stop_at_first_arrival() {
    let mut g = Game::skirmish(74, 3, 3);
    let home = g.map.camps[0];
    let p = Point(home.0 + 650., home.1);
    for kind in ['R', 'S', 'R'] {
        let id = g.id();
        g.units.push(Squad {
            id,
            kind,
            side: 0,
            service: Default::default(),
            trained_age: Some(2),
            walk: Walker::new(p),
            hp: 6,
            max_hp: 6,
            lane: 0,
        });
    }
    g.escort_column(0, true);
    let mut home_loss = Marches::default();
    g.units[0].walk.pos = home;
    home_loss.sample(&g, 0);
    g.siege_losses.push(g.units[0].id);
    let crew = g.units.remove(0);
    home_loss.sample(&g, 0);
    assert_eq!(home_loss.report()["lost_before_departure"], 1);
    assert_eq!(home_loss.report()["departed"], 1);
    g.siege_losses.clear();
    g.units.insert(0, crew);
    g.units[0].walk.pos = p;
    let mut marches = Marches::default();
    marches.sample(&g, 0);
    g.time = 1;
    let absent = g.units.pop().unwrap();
    g.units[1].walk.pos = home;
    marches.sample(&g, 0);
    g.time = 2;
    g.units.push(absent);
    marches.sample(&g, 0);
    assert_eq!(marches.report()["active"], 1);
    for t in 3..=9 {
        g.time = t;
        marches.sample(&g, 0);
        assert_eq!(marches.sustained[0], u32::from(t >= 8));
    }
    g.time = 10;
    let post = Site::foundation(0, 'b', g.id(), p);
    g.sites.push(post);
    g.sites.last_mut().unwrap().work = 100;
    g.units[1].walk.pos = p;
    marches.sample(&g, 0);
    // A new gap can start in another band. Its original band owns the
    // disappearance even when the engine crosses back toward home.
    let mut loss = Marches::default();
    loss.sample(&g, 0);
    g.time += 1;
    g.units[0].walk.pos = Point(home.0 + 2200., home.1);
    loss.sample(&g, 0);
    g.time += 1;
    g.units[0].walk.pos = Point(home.0 + 1200., home.1);
    loss.sample(&g, 0);
    for u in &mut g.units {
        u.walk.pos = g.map.camps[1];
    }
    marches.sample(&g, 0);
    g.units.clear();
    g.time += 1;
    loss.sample(&g, 0);
    assert_eq!(loss.lost_in_gap, [0, 0, 1]);
    assert_eq!(loss.sustained, [0; 3]);
    marches.sample(&g, 0);
    assert_eq!(
        marches.report(),
        json!({"observed":2,"departed":2,"lost_before_departure":0,"causes":{"combat":0,"transport":0,"expedition":0,"eliminated":0,"other":1},
        "cover":{"shots":0,"reduced":0,"prevented":0},"distant_gap_causes":Departures::default(),"arrived":1,"missing":1,"active":0,
        "sustained":[1,0,0],"restored":[1,0,0],"wait_seconds":[9,0,0],"missing_in_gap":[0,0,0],
        "separations":[1,0,0],"joined":1,"joined_at_post":1})
    );
}

#[test]
fn battle_losses_are_distinct_from_boarding_and_elimination() {
    let mut g = Game::skirmish(74, 3, 3);
    let home = g.map.camps[0];
    let p = Point(home.0 + 650., home.1);
    let mut ids = Vec::new();
    for (kind, side) in [('R', 0), ('R', 0), ('ù', 0), ('r', 1)] {
        let id = g.id();
        ids.push(id);
        g.units.push(Squad {
            id,
            kind,
            side,
            service: Default::default(),
            trained_age: Some(2),
            walk: Walker::new(p),
            hp: 1,
            max_hp: 6,
            lane: 0,
        });
    }
    let mut m = Marches::default();
    m.sample(&g, 0);
    assert!(g.transfer(0, ids[2], &ids[..1], None));
    g.battle();
    g.nations[0].keep = 0;
    m.sample(&g, 0);
    assert_eq!(m.report()["observed"], 2);
    assert_eq!(m.causes.transport, 1);
    assert_eq!(m.causes.combat, 1);
    assert_eq!(m.causes.eliminated, 0);
    g.battle();
    assert!(g.siege_losses.is_empty());
}

#[test]
fn safe_information_scholar_funds_orbital_and_breaks_saving_for_danger() {
    use strategy::{Doctrine::Scholar, Priority};
    let mut g = Game::opening_map(102, 1, 3, Default::default(), true);
    assert!(g.opening_epoch(12));
    assert!(g.set_truce(0, 1, true));
    let mut progress = OpeningProgress::default();
    let mut saved = false;
    for _ in 0..1000 {
        advance_with(&mut g, |g, side| {
            if side == 0 {
                g.command_campaign(side, Scholar, None);
            }
        });
        progress.sample(&g, 0, 12);
        if g.priority(0, Scholar, false) == Priority::Advance {
            saved = true;
            assert_eq!(g.priority(0, Scholar, true), Priority::Defend);
        }
        if g.nations[0].age == 13 {
            break;
        }
    }
    let report = progress.report(&g.nations[0], 12);
    assert_eq!(report["completed"], g.nations[0].record.epochs[0].0);
    assert!(report["remaining_ticks"].is_null());
    assert!(saved);
    assert_eq!(report["outcome"], "advanced", "{report}");
    assert!(progress.hall.is_some() && progress.center.is_some());
    assert!(progress.study.unwrap() <= progress.order.unwrap());
    assert!(progress.funds.unwrap() <= progress.order.unwrap());
}

#[test]
fn funded_feudal_rival_advances_even_during_recruitment() {
    use strategy::{
        Doctrine::{Scholar, Vanguard},
        Priority,
    };
    let mut g = Game::opening_map(102, 1, 3, Default::default(), true);
    assert!(g.opening_epoch(5));
    assert!(g.set_truce(0, 1, true));
    for _ in 0..1000 {
        advance_with(&mut g, |g, side| {
            if side == 0 {
                g.command_campaign(side, Scholar, None);
            }
        });
        if g.priority(0, Scholar, false) == Priority::Advance {
            break;
        }
    }
    g.time = (g.time / 120 + 1) * 120 + 59;
    let (food, timber) = payments::epoch_price(5);
    g.nations[0].food = food;
    g.nations[0].timber = timber - 1;
    g.units.retain(|u| u.side != 0 || !epochs::fighter(u.kind));
    for count in 1..=5 {
        let id = g.id();
        g.units.push(Squad {
            id,
            kind: 'R',
            side: 0,
            service: Default::default(),
            trained_age: Some(5),
            walk: Walker::new(g.map.camps[0]),
            hp: 6,
            max_hp: 6,
            lane: 0,
        });
        if count == 4 {
            assert_eq!(g.priority(0, Vanguard, false), Priority::Mobilize);
        }
    }
    assert_eq!(g.priority(0, Vanguard, false), Priority::Advance);
    g.command_campaign(0, Vanguard, None);
    assert_eq!(g.nations[0].advancement, 0);
    assert_eq!((g.nations[0].food, g.nations[0].timber), (food, timber - 1));
    g.time += 1;
    assert_eq!(g.priority(0, Vanguard, false), Priority::Mobilize);
    g.nations[0].timber += 1;
    assert_eq!(g.priority(0, Vanguard, true), Priority::Defend);
    assert_eq!(g.priority(0, Vanguard, false), Priority::Advance);
    g.command_campaign(0, Vanguard, None);
    assert!(g.nations[0].advancement > 0);
    assert_eq!((g.nations[0].food, g.nations[0].timber), (0, 0));
}

#[test]
fn opening_countdown_distinguishes_defeat_from_a_live_order() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(12));
    let mut progress = OpeningProgress::default();
    g.nations[0].advancement = 115;
    progress.sample(&g, 0, 12);
    let live = progress.report(&g.nations[0], 12);
    assert_eq!(live["remaining_ticks"], 115);
    assert!(live["completed"].is_null());
    g.nations[0].keep = 0;
    let lost = progress.report(&g.nations[0], 12);
    assert_eq!(lost["outcome"], "eliminated");
    assert!(lost["remaining_ticks"].is_null());
}

#[test]
fn paired_traditions_hold_map_and_opponents_constant() {
    let args = ["empire", "42", "1", "2", "2", "2", "0"].map(String::from);
    let trial = suite(&args).unwrap().next().unwrap();
    let rows = trial.traditions(|| 0).unwrap();
    assert_eq!(rows.len(), 4);
    assert!(rows[0]["sides"][0]["tradition"].is_null());
    for (row, (name, _)) in rows[1..].iter().zip(heritage::CHOICES) {
        assert_eq!(row["sides"][0]["tradition"], name);
        assert_eq!(
            row["sides"][1]["tradition"],
            rows[1]["sides"][1]["tradition"]
        );
        assert_eq!(row["sides"][1]["doctrine"], rows[0]["sides"][1]["doctrine"]);
        assert_eq!(row["opening_routes"], rows[0]["opening_routes"]);
    }
}

#[test]
fn empire_pairs_swap_only_the_two_commanders() {
    let args = |n| {
        format!("empire-pairs 612 1 1 {n} 2 5")
            .split_whitespace()
            .map(String::from)
            .collect::<Vec<_>>()
    };
    assert!(suite(&args(3)).is_err());
    let pair: Vec<_> = suite(&args(2)).unwrap().collect();
    assert_eq!(pair.len(), 2);
    let opening = pair[0].opening();
    assert!(opening.rules.empire);
    assert_eq!(opening.save_json(), pair[1].opening().save_json());
    assert_ne!(pair[0].strategy(&opening, 0), pair[0].strategy(&opening, 1));
    for seat in 0..2 {
        assert_eq!(opening.rival(seat).difficulty, 1);
        assert_eq!(
            pair[0].strategy(&opening, seat),
            pair[1].strategy(&opening, 1 - seat)
        );
    }
}

#[test]
fn civilization_trials_cover_every_choice_in_both_seats() {
    let args = ["mirror", "42", "1", "1", "2", "0", "8"].map(String::from);
    let trial = suite(&args).unwrap().next().unwrap();
    let mut rows = vec![];
    trial.civilizations(true, || 0, |r| rows.push(r)).unwrap();
    assert_eq!(rows.len(), 162);
    for field in ["build", "opponent"] {
        let unique = rows
            .iter()
            .map(|r| r[field].to_string())
            .collect::<std::collections::BTreeSet<_>>();
        assert_eq!(unique.len(), 81);
    }
    for pair in rows.as_chunks::<2>().0 {
        assert_eq!(pair[0]["seat"], 0);
        assert_eq!(pair[1]["seat"], 1);
        assert_eq!(
            pair[0]["sides"][0]["history"],
            pair[1]["sides"][1]["history"]
        );
        assert_eq!(
            pair[0]["sides"][1]["history"],
            pair[1]["sides"][0]["history"]
        );
    }
}
