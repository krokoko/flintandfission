use super::*;

pub const CENTERS: [&str; 3] = ["Settlement", "Town Center", "Capitol"];
pub const BUILD: &str = "vhbtmflyw123457FGPADIXCEHJKNOQTVWYZ[]@þ¡¢£¤¥¦§¨©ª«¬®µ¶";

#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Training {
    #[serde(default)]
    pub veteran: Option<u32>,
    #[serde(default)]
    pub order: u64,
    #[serde(default)]
    pub free: bool,
    pub kind: char,
    pub remaining: u32,
}

pub(super) use payments::advancement_steps;

pub fn duration(k: char) -> u32 {
    if let Some(t) = epochs::troop(k) {
        return t.seconds * 10;
    }
    // Simulation substeps, so orders between second boundaries still take full time.
    match k {
        facilities::MISSILE => 1200,
        'B' => 80,
        'L' => 70,
        'M' => 90,
        'S' => 80,
        'R' => 120,
        'U' => 50,
        '9' => 60,
        'd' => 30,
        'c' | 'n' | 's' => 40,
        'r' => 50,
        'i' => 60,
        'k' => 70,
        _ => 0,
    }
}
pub fn producer(k: char) -> Option<char> {
    if education::unlock(k).is_some() {
        return Some('V');
    }
    if k == facilities::MISSILE {
        return Some('W');
    }
    if k == medicine::FLIGHT {
        return Some('I');
    }
    if vehicles::ship(k) {
        return Some('[');
    }
    if vehicles::air(k) {
        return Some(']');
    }
    if heroes::index(k).is_some() {
        return Some('Y');
    }
    if epochs::troop(k).is_some() {
        return Some(epochs::WORKS[epochs::era(k) - 3].key);
    }
    match k {
        'c' | 'd' | 'u' | 'e' => Some('v'),
        'n' | 's' | 'r' => Some('b'),
        'S' | 'U' | 'B' | 'L' | 'M' => Some('D'),
        'R' | '9' => Some('w'),
        'i' | 'k' => Some('m'),
        _ => None,
    }
}
#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Site {
    #[serde(default)]
    pub works: Works,
    #[serde(default)]
    pub fortified: bool,
    #[serde(default)]
    pub queue: std::collections::VecDeque<Training>,
    #[serde(default)]
    pub damage: i32,
    #[serde(default = "farm_stock")]
    pub yield_left: u32,
    pub side: usize,
    pub pos: Point,
    pub id: u32,
    pub kind: char,
    pub work: u32,
    pub level: usize,
}
impl Site {
    pub(super) fn foundation(s: usize, k: char, id: u32, p: Point) -> Self {
        Self {
            works: Works::default(),
            side: s,
            pos: p,
            fortified: false,
            yield_left: farm_stock(),
            kind: k,
            id,
            level: 0,
            work: 0,
            damage: 0,
            queue: Default::default(),
        }
    }
    pub(super) fn housing(&self, g: &Game) -> usize {
        self.capacity()
            + 2 * usize::from(
                self.kind == 'h' && g.nations[self.side].program.known(education::ARTS),
            )
    }
    pub(super) fn capacity(&self) -> usize {
        match self.kind {
            'A' => 5 + 5 * usize::from(self.works.upgraded),
            'w' if self.cooperative() && self.works.upgraded => 5,
            'h' if self.works.upgraded => engineering::HOMES[self.level].beds,
            'l' if self.works.upgraded => 5,
            'h' => 5,
            'v' => 10 + 5 * self.level,
            _ => 0,
        }
    }
    pub fn ready(&self) -> bool {
        self.work >= 100
    }
}
/// Crew, mounts and support personnel share the housing budget.
pub(super) fn slots(k: char) -> usize {
    if k == facilities::MISSILE {
        return 0;
    }
    if k == 'R' {
        return 3;
    }
    match epochs::troop(k).map(|t| t.form) {
        Some("horse" | "horsebow" | "horsegun" | "car") => 2,
        Some("cannon" | "thrower" | "tank" | "rocket" | "rotor") => 3,
        Some("sentry" | "lancer") => 3,
        Some("weaver") => 4,
        Some("destroyer") => 6,
        Some("landing" | "barge" | "airlift" | "skycrane" | "gunship") => 4,
        Some("fighter" | "frigate") => 4,
        Some("bomber" | "ketch") => 5,
        Some("carrier") => 8,
        _ => 1,
    }
}
pub fn name(k: char) -> &'static str {
    if let Some(d) = discoveries::find(k) {
        return d.name;
    }
    if k == unit_research::SEEDS {
        return "Seed saving";
    }
    if k == unit_research::HERDING {
        return "Goat herding";
    }
    if k == unit_research::FIRE {
        return "Firekeeping & smoking";
    }
    if let Some(t) = education::topic(k) {
        return t.name;
    }
    if let Some(t) = epochs::troop(k) {
        return t.name;
    }
    if let Some(b) = epochs::hall(k) {
        return b.name;
    }
    if k == 'X' {
        return "Coppice";
    }
    match k {
        k if !power::path(k).is_empty() => power::path(k)[0].name,
        rift::GATE => "Rift Gate",
        facilities::MISSILE => "Nuclear missile",
        'Z' => "Research Center",
        'Y' => "Hall of Heroes",
        'I' => "Infirmary",
        'D' => "Drill Yard",
        'B' => "Bow Crew",
        'L' => "Raider",
        'M' => "Medic",
        'S' => "Shield Guard",
        'R' => "Ram Crew",
        'U' => "Retrain",
        'F' => "Fishery",
        'G' => "Gauge",
        'P' => "Settling pond",
        'A' => "Assembly hall",
        'w' => "Workshop",
        '9' => "Engineer",
        '1' => "Watchpost",
        '2' => "Wall",
        '3' => "Gate",
        '4' => "Quarry",
        '5' => "Mine",
        '7' => "Ballista",
        'v' => "Settlement",
        'h' => "House",
        'b' => "Barracks",
        't' => "Tower",
        'm' => "Temple",
        'f' => "Farm",
        'l' => "Depot",
        'y' => "Market",
        'c' => "Citizen",
        'd' => "Canine Scout",
        'n' | 's' => "Clubman",
        'r' => "Rock Thrower",
        'i' => "Priest",
        'k' => "Prophet",
        'u' => "Upgrade",
        'e' => "Advance",
        _ => "Unknown",
    }
}
pub fn cost(k: char, level: usize) -> (i32, i32) {
    if let Some(t) = epochs::troop(k) {
        return (t.food, t.wood);
    }
    if epochs::hall(k).is_some() {
        return (20, 45 + 5 * epochs::era(k) as i32);
    }
    if k == 'X' {
        return (55, 0);
    }
    match k {
        k if !power::path(k).is_empty() => (power::food(k), power::path(k)[0].timber),
        rift::GATE => (180, 260),
        facilities::MISSILE => (350, 500),
        'Z' => (20, 40),
        'Y' => (25, 65),
        'I' => (20, 45),
        'D' => (0, 60),
        'B' => (25, 25),
        'L' => (40, 5),
        'M' => (35, 15),
        'S' => (35, 10),
        'R' => (25, 50),
        'U' => (15, 10),
        'F' => (0, 20),
        'G' => (0, 15),
        'P' => (0, 30),
        'A' => (0, 35),
        'w' => (0, 40),
        '9' => (25, 10),
        '1' => (0, 15),
        '2' => (0, 8),
        '3' => (0, 18),
        '4' | '5' => (0, 25),
        '7' => (0, 45),
        'v' => (10, 45),
        'h' => (0, 15),
        'b' => (0, 35),
        't' => (0, 40),
        'm' => (0, 35),
        'f' => (0, 20),
        'l' => (0, 25),
        'y' => (0, 35),
        'c' => (20, 0),
        'd' => (12, 0),
        'n' | 's' => (20, 0),
        'r' => (15, 5),
        'i' => (25, 0),
        'k' => (30, 10),
        'u' if level == 0 => (30, 25),
        'u' => (65, 50),
        'e' => payments::epoch_price(level),
        _ => (0, 0),
    }
}
pub(super) struct Prerequisites {
    pub reason: &'static str,
    pub items: Vec<(String, bool)>,
}

impl Game {
    // The command validator and hover checklist must agree even when a
    // different settlement supplies the required Town Center or Capitol.
    pub(super) fn prerequisites(&self, b: &Site, key: char) -> Result<Prerequisites, &'static str> {
        let side = b.side;
        let age = self.nations[side].age;
        let (reason, items) = match (key, b.level, age) {
            ('u', 0, _) => (
                "Build a House",
                [("Settlement", b.ready()), ("House", self.has(side, 'h'))],
            ),
            ('u', 1, _) => (
                "Copper Age + Temple",
                [("Copper Age", age >= 1), ("Temple", self.has(side, 'm'))],
            ),
            ('u', _, _) => return Err("Already a Capitol"),
            ('e', _, _) if age >= self.rules.ceiling() => return Err("Final age"),
            ('e', _, 0) => (
                "Town Center + Hunting Camp",
                [
                    ("Town Center", self.level(side) >= 1),
                    (epochs::period_name('b', age), self.has(side, 'b')),
                ],
            ),
            ('e', _, 1) => (
                "Capitol + Tower",
                [
                    ("Capitol", self.level(side) >= 2),
                    ("Tower", self.has(side, 't')),
                ],
            ),
            ('e', _, _) => {
                let hall = epochs::requirement(age).ok_or("Final age")?;
                (
                    if self.level(side) < 2 {
                        "Capitol"
                    } else {
                        name(hall)
                    },
                    [
                        ("Capitol", self.level(side) >= 2),
                        (name(hall), self.has(side, hall)),
                    ],
                )
            }
            _ => return Err("Unknown order"),
        };
        let buildings = items.iter().all(|(_, met)| *met);
        let mut items: Vec<_> = items.into_iter().map(|(s, b)| (s.to_owned(), b)).collect();
        let mut reason = reason;
        if key == 'e'
            && let Some(k) = unit_research::required(age)
        {
            let program = &self.nations[side].program;
            let ready = program.known(k);
            items.push((
                format!("{} · {} Lv 2", epochs::period_name('Z', age), name(k)),
                ready,
            ));
            if buildings && !ready {
                reason = "Unit research required"
            }
            if let Some(d) = discoveries::required(age) {
                let done = program.known(d.key);
                items.push((format!("Technology · {}", d.name), done));
                if buildings && ready && !done {
                    reason = d.name;
                }
            }
        }
        Ok(Prerequisites { reason, items })
    }

    pub fn era(&self) -> &'static str {
        AGES[self.nations[0].age]
    }
    pub fn population(&self, s: usize) -> (usize, usize) {
        self.population_for(s, false)
    }
    pub(super) fn population_for(&self, s: usize, legacy: bool) -> (usize, usize) {
        let weight = |k| if legacy { 1 } else { slots(k) };
        let used = self.freight.people(s)
            + self
                .rift
                .away()
                .filter(|u| u.side == s)
                .map(|u| weight(u.kind))
                .sum::<usize>()
            + self.workers.iter().filter(|w| w.side == s).count()
            + self
                .units
                .iter()
                .filter(|u| u.side == s)
                .map(|u| weight(u.kind))
                .sum::<usize>()
            + self
                .sites
                .iter()
                .filter(|b| b.side == s)
                .map(|b| {
                    b.queue
                        .iter()
                        .filter(|j| j.veteran.is_none())
                        .map(|j| weight(j.kind))
                        .sum::<usize>()
                })
                .sum::<usize>();
        let limit = self
            .sites
            .iter()
            .filter(|b| b.side == s && b.ready())
            .map(|b| b.housing(self))
            .sum::<usize>()
            + self.sanctuary_housing(s);
        (used, limit)
    }
    pub(super) fn has(&self, s: usize, k: char) -> bool {
        self.sites
            .iter()
            .any(|b| b.side == s && b.ready() && b.kind == k)
    }
    pub(super) fn level(&self, s: usize) -> usize {
        self.sites
            .iter()
            .filter(|b| b.side == s && b.kind == 'v' && b.ready())
            .map(|b| b.level)
            .max()
            .unwrap_or(0)
    }
    pub(super) fn price(&self, s: usize, k: char, source: u32) -> (i32, i32) {
        let level = if k == 'u' {
            self.sites
                .iter()
                .find(|b| b.id == source)
                .map_or(0, |b| b.level)
        } else {
            self.nations[s].age
        };
        payments::reservation(k == 'c' && self.emergency(s), cost(k, level))
    }
    pub(super) fn check(&self, s: usize, k: char, source: u32) -> Result<(), &'static str> {
        self.check_for(s, k, source, false)
    }
    pub(super) fn check_for(
        &self,
        s: usize,
        k: char,
        source: u32,
        legacy: bool,
    ) -> Result<(), &'static str> {
        if self.result().is_some() {
            return Err("Match over");
        }
        let n = &self.nations[s];
        if n.age < epochs::era(k) {
            return Err(AGES[epochs::era(k)]);
        }
        if matches!(
            k,
            unit_research::FISSION | power::FUSION | power::ANTIMATTER
        ) && n.program.level(unit_research::FISSION) < 2
        {
            return Err("Research Nuclear Fission");
        }
        if let Some(d) = discoveries::unlock(k)
            && !n.program.known(d.key)
        {
            return Err(d.name);
        }
        if k == orbit::STATION && self.sites.iter().any(|b| b.side == s && b.kind == k) {
            return Err("One station per civilization");
        }
        if k == power::ANTIMATTER
            && !self.sites.iter().any(|b| {
                b.side == s && b.kind == power::FUSION && b.operating() && b.works.upgraded
            })
        {
            return Err("Advanced Fusion Complex");
        }
        if !n.godmode && k == power::FUSION && n.ledger.energy < power::STARTUP {
            return Err("Store 50 energy");
        }
        if !n.godmode && k == power::ANTIMATTER && n.ledger.energy < power::RESERVE {
            return Err("Reserve 100 energy");
        }
        if k == rift::GATE && self.sites.iter().any(|b| b.side == s && b.kind == k) {
            return Err("One Rift Gate per civilization");
        }
        if heroes::index(k).is_some() {
            if !heroes::pair(n.age).contains(&k) {
                return Err("Past epoch");
            }
            if self.hero_reserved(s, k) {
                return Err("Already enlisted or training");
            }
        }
        if !BUILD.contains(k) {
            let required = producer(k).ok_or("Unknown order")?;
            let Some(b) = self
                .sites
                .iter()
                .find(|b| b.id == source && b.kind == required && b.side == s && b.ready())
            else {
                return Err(name(required));
            };
            if let Some(key) = education::unlock(k) {
                if !n.program.known(key) {
                    return Err(education::topic(key).unwrap().name);
                }
                if k == education::MORPH && !b.works.upgraded {
                    return Err("Autonomous foundry");
                }
            }
            if let Some(r) = facilities::required(k)
                && !b.permits(k)
            {
                return Err(r.design.name);
            }
            if k == facilities::MISSILE && self.missiles(s) > 0 {
                return Err("One missile per civilization");
            }
            if k == medicine::FLIGHT && b.ward() < 3 {
                return Err("Build a heliport");
            }
            if b.reviewing() {
                return Err("Decide on lodge");
            }
            if b.marksmen() && matches!(k, 'n' | 's') {
                return Err("Ranged only");
            }
            if !b.operating() {
                return Err("Upgrading");
            }
            match k {
                facilities::MISSILE => {}
                'e' if n.advancement > 0 => return Err("Advancing"),
                'e' | 'u' => {
                    let needs = self.prerequisites(b, k)?;
                    if needs.items.iter().any(|(_, met)| !*met) {
                        return Err(needs.reason);
                    }
                }
                _ => {
                    let (used, cap) = self.population_for(s, legacy);
                    let required = if legacy { 1 } else { slots(k) };
                    if used + required > cap && !(k == 'c' && self.emergency(s)) {
                        return Err("Build a House");
                    }
                }
            }
        }
        let (food, wood) = self.price(s, k, source);
        if n.balance(Resource::Food) < food {
            return Err("Gather food");
        }
        if n.balance(Resource::Timber) < wood {
            return Err("Gather timber");
        }
        Ok(())
    }
    pub(super) fn pay(&mut self, s: usize, k: char, source: u32) {
        let (f, w) = self.price(s, k, source);
        self.nations[s].change(Resource::Food, -f);
        self.nations[s].change(Resource::Timber, -w)
    }
    pub(super) fn act(&mut self, s: usize, k: char, source: u32) -> bool {
        if k == 'U' {
            return self.retrain(s, source);
        }
        if k == '!' {
            return self.demolish(s, source);
        }
        if k == '6' && self.sites.iter().any(|b| b.id == source && b.kind == 'w') {
            return self.cooperative(s, source);
        }
        if k == '0' {
            return self.retrofit(s, source);
        }
        if matches!(k, '6' | '8') {
            return self.lodge(s, source, k);
        }
        if k == '-' {
            return self.lodge(s, source, k) || self.cancel_work(s, source);
        }
        if k == '/' {
            return self.rally(s, source, None);
        }
        if matches!(k, 'q' | 'o' | 'g' | '5')
            || (k == 'u' && self.sites.iter().any(|b| b.id == source && b.kind == 'y'))
        {
            return self.improve(s, k, source);
        }
        if BUILD.contains(k) || self.check(s, k, source).is_err() {
            return false;
        }

        if k == 'u' {
            self.pay(s, k, source);
            let site = self.sites.iter_mut().find(|b| b.id == source).unwrap();
            site.level += 1;
            if site.pos == self.map.camps[s] {
                self.nations[s].keep += 10;
            }
            return true;
        }
        if k == 'e' {
            self.pay(s, k, source);
            self.nations[s].advancement = advancement_steps(self.nations[s].age);
            return true;
        }
        let free = k == 'c' && self.emergency(s);
        #[cfg(any(test, feature = "balance"))]
        if epochs::fighter(k) {
            let (food, wood) = self.price(s, k, source);
            let spent = &mut self.nations[s].record.recruitment;
            spent[0] += food as u64;
            spent[1] += wood as u64;
        }
        self.pay(s, k, source);
        let b = self.sites.iter_mut().find(|b| b.id == source).unwrap();
        b.queue.push_back(Training {
            veteran: None,
            free,
            order: self.orders.issue(),
            kind: k,
            remaining: duration(k),
        });
        true
    }
    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn yard_active(&self, b: &Site) -> bool {
        // Training orders are private. Workshop equipment is visible to observers.
        (b.kind == 'w' || (matches!(b.kind, 'b' | 'D' | 'E') && b.side == 0))
            && self.can_produce(b)
            && b.queue.front().is_some_and(|job| job.remaining > 0)
    }
    pub(super) fn can_produce(&self, b: &Site) -> bool {
        !b.queue.is_empty()
            && b.operating()
            && !self.map.ash(b.pos, self.time)
            && !b.reviewing()
            && !self.nations[b.side].research.occupies(b.id)
            && !self.nations[b.side].academy.occupies(b.id)
    }
    pub(super) fn produce(&mut self) {
        for index in 0..self.sites.len() {
            if !self.can_produce(&self.sites[index]) {
                continue;
            }
            let b = &mut self.sites[index];
            let rate = b.training_rate();
            let Some(job) = b.queue.front_mut() else {
                continue;
            };
            job.remaining = job.remaining.saturating_sub(rate);
            if job.remaining > 0 || job.kind == facilities::MISSILE {
                continue;
            }
            if let Some(id) = job.veteran {
                let side = b.side;
                b.queue.pop_front();
                self.promote(side, id);
                continue;
            }
            let (s, k, pos, rally, marksmen) =
                (b.side, job.kind, b.pos, b.works.rally, b.marksmen());
            // A blocked exit holds the completed recruit without charging again.
            if self.spawn(s, k, pos, rally, marksmen) {
                let site = &mut self.sites[index];
                site.queue.pop_front();
                if site.queue.is_empty() {
                    self.nations[s].record.finished_queues += 1;
                }
                if site.kind == 'w' && site.works.upgraded && !site.cooperative() {
                    self.water.discharge();
                }
            }
        }
    }
    pub(super) fn recruit_hp(&self, s: usize, k: char, marksmen: bool) -> i32 {
        if matches!(k, 'c' | '9') {
            return citizen_hp();
        }
        if let Some(t) = epochs::troop(k) {
            return t.hp
                + if heroes::index(k).is_some() {
                    epochs::era(k)
                } else {
                    self.nations[s].age
                } as i32;
        }
        (match k {
            'B' => 4,
            'L' => 6,
            'M' => 5,
            'S' => 10,
            'R' => 12,
            'n' | 's' => 6,
            'r' if marksmen => 7,
            'r' => 4,
            _ => 3,
        }) + self.nations[s].age as i32
            + if self.nations[s].ledger.equipment && matches!(k, 'n' | 's' | 'r') {
                2
            } else {
                0
            }
    }
    fn spawn(
        &mut self,
        s: usize,
        k: char,
        pos: Point,
        rally: Option<Point>,
        marksmen: bool,
    ) -> bool {
        // Spawn on the edge of the selected building, never in its footprint.
        let radius = if KEEPS.contains(&pos) { 79. } else { 38. };
        let obstacles = self.paths(s);
        let Some(spawn) = (if vehicles::vehicle(k) {
            self.map.launch(k, pos)
        } else {
            let front = radius * self.map.facing(s);
            [
                Point(pos.0 + front, pos.1),
                Point(pos.0 - front, pos.1),
                Point(pos.0, pos.1 + radius),
                Point(pos.0, pos.1 - radius),
            ]
            .into_iter()
            .find(|&p| {
                self.map.land(p)
                    && p.bank() == pos.bank()
                    && !obstacles.iter().any(|b| b.contains(p))
            })
        }) else {
            return false;
        };
        let mut walk = Walker::new(spawn);
        if let Some(p) = rally
            && if vehicles::vehicle(k) {
                self.map.course(k, spawn, p).is_some_and(|r| {
                    walk.route = r;
                    true
                })
            } else {
                walk.plan(p, None, &obstacles).is_some()
            }
        {
            walk.order = self.orders.issue();
        }
        let lane = usize::from(k == 's');
        if matches!(k, 'c' | '9') {
            self.citizen(s, spawn);
            let w = self.workers.last_mut().unwrap();
            w.engineer = k == '9';
            w.walk = walk;
            return true;
        }
        let hp = self.recruit_hp(s, k, marksmen);
        let id = self.id();
        self.units.push(Squad {
            trained_age: Some(heroes::index(k).map_or(self.nations[s].age, |i| i / 2)),
            service: bronze::Service {
                enlisted: Some(self.time),
                ..Default::default()
            },
            side: s,
            id,
            kind: if k == 's' { 'n' } else { k },
            walk,
            lane,
            hp,
            max_hp: hp,
        });
        true
    }
    pub(super) fn start(&mut self, s: usize, k: char, ids: &[u32], p: Point) -> bool {
        if k == '3' {
            return self.carve_gate(s, ids, p);
        }
        if k == power::LINE {
            return self.build_run(s, ids, k, self.line_plan(s, p, p));
        }
        if k == '2' {
            return self.build_wall(s, ids, p, p);
        }
        if !self.placeable(s, k, p) {
            return false;
        }
        let id = self.next_id;
        if !self.send_builders(s, ids, id, p, k, &[p]) {
            return false;
        }
        self.pay(s, k, 0);
        if k == power::FUSION && !self.nations[s].godmode {
            self.nations[s].ledger.energy -= power::STARTUP;
        }
        self.id();
        self.salvage.retain(|r| r.pos.distance(p) > 32.);
        self.sites.push(Site::foundation(s, k, id, p));
        self.reroute();
        self.update_profiles();
        true
    }
    pub(super) fn placeable(&self, s: usize, k: char, p: Point) -> bool {
        self.placeable_run(s, k, p, None)
    }

    pub(super) fn placeable_run(
        &self,
        s: usize,
        k: char,
        p: Point,
        ends: Option<[[i32; 2]; 2]>,
    ) -> bool {
        if k == '3' {
            return self.check(s, k, 0).is_ok() && self.gate_target(s, p).is_some();
        }
        let footprint = navigation::Block::farm(p);
        BUILD.contains(k)
            && self.check(s, k, 0).is_ok()
            && self.map.land(p)
            && (k != power::HYDRO || self.river_site(p))
            && (k != '[' || self.map.berth(p).is_some())
            && (!"FG".contains(k) || self.water_access(p))
            && (!"45".contains(k)
                || self.map.deposits.iter().enumerate().any(|(i, q)| {
                    self.stock[i] > 0
                        && self.map.deposit_visible(i, self.nations[s].surveyed)
                        && q.distance(p) <= engineering::EXTRACTOR_RADIUS
                        && engineering::extractor(self.map.resource(i)) == Some(k)
                }))
            && !self.map.regions.iter().any(|r| {
                r.cliff().is_some_and(|b| b.overlaps_site(p))
                    || (r.kind == regions::Biome::Cave && r.pos.distance(p) < 48.)
            })
            && self
                .ruins()
                .iter()
                .all(|site| site.restored() || !footprint.overlaps_site(site.ruin))
            && !self
                .wardens()
                .any(|w| footprint.contains(w.home) || footprint.contains(w.pos))
            && !self.map.sea.iter().any(|b| b.overlaps_site(p))
            && !self
                .map
                .lakes
                .iter()
                .chain(&self.map.mountains)
                .any(|&q| navigation::Block::lake(q).overlaps_site(p))
            && self.map.river.is_none_or(|river| river.buildable(p))
            && self
                .map
                .groves
                .iter()
                .all(|q| (q.0 - p.0).abs() >= 80. || (q.1 - p.1).abs() >= 66.)
            && self.sites.iter().all(|b| {
                if b.side == s
                    && "23t".contains(b.kind)
                    && ends.is_some_and(|pair| pair.contains(&b.pos.pixel()))
                {
                    // Leave the center of a future gate outside each end's collision box.
                    !navigation::Block::farm(b.pos).contains(p)
                } else if b.side == s
                    && (b.kind == 't' && "23".contains(k) || k == 't' && "23".contains(b.kind))
                {
                    // Older Towers may have subpixel centers. Match the visible wall grid.
                    let [x, y] = b.pos.pixel();
                    let [a, c] = p.pixel();
                    matches!((x.abs_diff(a), y.abs_diff(c)), (60, 0 | 36) | (0, 36 | 72))
                        || b.pos.distance(p) > 83.
                } else if b.side == s && "23".contains(b.kind) && "23".contains(k) {
                    // Allow adjoining wall tiles with a small seam overlap.
                    (b.pos.0 - p.0).abs() >= 60. || (b.pos.1 - p.1).abs() >= 36.
                } else {
                    b.pos.distance(p) > if KEEPS.contains(&b.pos) { 120. } else { 83. }
                }
            })
            && self
                .stock
                .iter()
                .enumerate()
                .all(|(i, &n)| n == 0 || self.map.deposits[i].distance(p) > 73.)
            && self.workers.iter().all(|w| {
                !footprint.contains(w.walk.pos)
                    && w.walk.route.back().is_none_or(|&q| !footprint.contains(q))
            })
            && self
                .units
                .iter()
                .all(|u| vehicles::air(u.kind) || !footprint.contains(u.walk.pos))
    }
}
