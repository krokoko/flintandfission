//! Single-player browser adapter. The page sends orders and reads snapshots.
use super::*;
use std::cell::RefCell;

thread_local! {
    static INPUT: RefCell<Vec<u8>> = const {RefCell::new(Vec::new())};
    static GAME: RefCell<Game> = RefCell::new(Game::new(1));
    static SNAPSHOT: RefCell<String> = const { RefCell::new(String::new()) };
}

#[unsafe(no_mangle)]
pub extern "C" fn restart(
    seed: u32,
    level: u8,
    rivals: u8,
    size: u8,
    mountains: u8,
    ocean: u8,
    islands: u8,
    trees: u8,
    sand: u8,
    lakes: u8,
    regions: u8,
    weather_mode: u8,
) {
    GAME.with_borrow_mut(|g| {
        let terrain = map::Terrain {
            mountains,
            ocean,
            islands,
            trees,
            sand,
            lakes,
            regions,
        };
        *g = Game::frontier(
            seed.into(),
            rivals.into(),
            size,
            if terrain.valid(size) {
                terrain
            } else {
                Default::default()
            },
        );
        g.dynamic_weather = weather_mode != 0;
        g.prepared = (weather_mode == 2).then_some(0);
        g.set_difficulty(level);
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn ruin_density(value: u8) -> bool {
    GAME.with_borrow_mut(|g| g.set_ruin_density(value))
}
#[unsafe(no_mangle)]
pub extern "C" fn closed_ford(x: f32, y: f32) -> bool {
    GAME.with_borrow(|g| {
        g.north_closed()
            && g.map
                .river
                .is_some_and(|r| r.clicked(Point(x, y), g.open_span()) == Some(0))
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn prepare_event() -> bool {
    GAME.with_borrow_mut(|g| g.prepare_event(0))
}
#[unsafe(no_mangle)]
pub extern "C" fn configure() -> bool {
    let Ok(rules) = INPUT.with_borrow(|b| serde_json::from_slice(b)) else {
        return false;
    };
    GAME.with_borrow_mut(|g| g.configure(rules))
}
#[unsafe(no_mangle)]
pub extern "C" fn found_civilizations(index: usize) -> bool {
    GAME.with_borrow_mut(|g| g.found_civilizations(index))
}
#[unsafe(no_mangle)]
pub extern "C" fn choose_civic(age: usize, index: usize) -> bool {
    GAME.with_borrow_mut(|g| g.choose_civic(0, age, index))
}
#[unsafe(no_mangle)]
pub extern "C" fn activate_civic() -> bool {
    GAME.with_borrow_mut(|g| g.activate_civic(0))
}
#[unsafe(no_mangle)]
pub extern "C" fn choose_charter(index: usize) -> bool {
    GAME.with_borrow_mut(|g| g.choose_charter(index))
}
#[unsafe(no_mangle)]
pub extern "C" fn start_age(age: u8) -> bool {
    GAME.with_borrow_mut(|g| g.opening_epoch(age.into()))
}
fn refit_guide(age: usize) -> Vec<Value> {
    let mut entries = Vec::new();
    for kind in BUILD.chars() {
        let path = facilities::path(kind);
        if path.is_empty() {
            continue;
        }
        let mut previous = engineering::design(kind)
            .expect("refits require a base upgrade")
            .name;
        for tier in path {
            if tier.age == age {
                let recruits: String = tier
                    .unlocks
                    .chars()
                    .filter(|&u| epochs::troop(u).is_some())
                    .collect();
                entries.push(json!({
                    "name":tier.design.name, "previous": previous, "timber":tier.design.timber,
                    "recruits":recruits, "benefit":tier.design.benefit, "rate":engineering::UPGRADED_RATE
                }));
            }
            previous = tier.design.name;
        }
    }
    entries
}
#[unsafe(no_mangle)]
pub extern "C" fn atlas() -> *const u8 {
    publish(GAME.with_borrow(|g| {
        let plans: Vec<_> = AGES
            .iter()
            .enumerate()
            .map(|(age, title)| {
                let required = match age {
                    0 => Some('b'),
                    1 => Some('t'),
                    _ => epochs::requirement(age),
                };
                let level = if age == 0 { 1 } else { 2 };
                json!({
                    "name":title,"refits":refit_guide(age), "key":required, "needs":required.map(|k|epochs::period_name(k,age)),
                    "discoveries":education::TOPICS.iter().filter(|t|t.age==age).map(|t|t.name).collect::<Vec<_>>(),
                    "wards":medicine::AGES_REQUIRED.iter().enumerate().skip(1).filter(|(_,a)|**a==age).map(|(i,_)|medicine::facility(i)).collect::<Vec<_>>(),
                    "period":epochs::HISTORY[age].0,"context":epochs::HISTORY[age].1,
                    "study":epochs::HISTORY[age].2,"host":epochs::period_name('Z',age),
                    "recruits":"cdnr9ikSBLMR".chars().filter(|&k|epochs::era(k)==age).map(|k|{
                        let (food,timber)=cost(k,age);
                        json!({"kind":k,"name":name(k),"host":epochs::period_name(producer(k).unwrap(),age),"food":food,"timber":timber,"seconds":duration(k)/10})
                    }).collect::<Vec<_>>(),
                    "buildings":BUILD.chars().filter(|&k|epochs::era(k)==age).map(|k|epochs::period_name(k,age)).collect::<Vec<_>>(),
                    "ready":required.is_some_and(|k| g.has(0,k)),
                    "research":unit_research::required(age).map(name),"studied":unit_research::required(age).is_none_or(|k|g.nations[0].program.known(k)),
                    "crafts":discoveries::ALL.iter().filter(|d|d.age==age).collect::<Vec<_>>(),
                    "technology":discoveries::required(age).map(|d|d.name),
                    "learned":discoveries::required(age).is_none_or(|d|g.nations[0].program.known(d.key)),
                    "center":CENTERS[level], "met":g.level(0)>=level,
                    "cost":cost('e',age), "seconds":advancement_steps(age)/10
                })
            })
            .collect();
        json!({
            "charters":heritage::charter_catalog(), "heritages":heritage::CHOICES, "guardRadius":tactics::GUARD_RADIUS,
            "daySeconds":power::DAY_SECONDS,"cycleSeconds":power::CYCLE_SECONDS,
            "electric":power::SOURCES.chars().chain(power::NETWORK.chars()).chain([education::SCHOOL]).map(|k|(k,power::path(k))).collect::<std::collections::BTreeMap<_,_>>(),
            "upgradedRate":engineering::UPGRADED_RATE,
            "fissionAge":epochs::era(unit_research::FISSION),"gateAge":epochs::era(rift::GATE),
            "orbit":{"sight":orbit::SIGHT,"pass":orbit::PASS,"blast":orbit::BLAST,"warning":orbit::WARNING,"recharge":orbit::RECHARGE,"scan":orbit::SCAN_COST,"laser":orbit::LASER_COST},
            "blast":facilities::BLAST,"flightTime":facilities::FLIGHT,
            "routes":rift::ROUTES,
            "housing":engineering::HOMES.iter().map(|h|h.beds).collect::<Vec<_>>(),
            "population":(0..=255u8).map(|k|settlement::slots(k.into())).collect::<Vec<_>>(),
            "towerTiers":ordnance::TIERS.iter().map(|t|json!({"name":t.name,"weapon":t.weapon,"description":t.description,"age":AGES[t.age]})).collect::<Vec<_>>(),
            "ages":plans,"river":map::FORDS,"bases":epochs::BASES,"halls":epochs::WORKS,"heroes":heroes::catalog(),
            "fisher":epochs::FISHING_BOAT,"machines":education::MACHINES.chars().zip(epochs::MACHINES.iter()).collect::<std::collections::BTreeMap<_,_>>(),
            "troops":epochs::TROOPS.iter().chain(&heroes::ROSTER).chain(&epochs::VEHICLES).collect::<Vec<_>>()})
            .to_string()
    }))
}
#[unsafe(no_mangle)]
pub extern "C" fn reserve(len: usize) -> *mut u8 {
    INPUT.with_borrow_mut(|b| {
        b.resize(len, 0);
        b.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn load() -> bool {
    let Some(game) = INPUT.with_borrow(|b| Game::load_json(b)) else {
        return false;
    };
    GAME.with_borrow_mut(|g| *g = game);
    true
}

#[unsafe(no_mangle)]
pub extern "C" fn surrender() -> bool {
    GAME.with_borrow_mut(Game::surrender)
}
#[unsafe(no_mangle)]
pub extern "C" fn report() -> *const u8 {
    publish(GAME.with_borrow(|g| json!(g.report()).to_string()))
}
#[unsafe(no_mangle)]
pub extern "C" fn save() -> *const u8 {
    publish(GAME.with_borrow(Game::save_json))
}

#[unsafe(no_mangle)]
pub extern "C" fn orbital(id: u32, laser: bool, x: f32, y: f32) -> bool {
    GAME.with_borrow_mut(|g| g.launch_orbital(0, id, laser, Point(x, y)))
}
#[unsafe(no_mangle)]
pub extern "C" fn launch(id: u32, x: f32, y: f32) -> bool {
    GAME.with_borrow_mut(|g| g.launch_missile(0, id, Point(x, y)))
}
#[unsafe(no_mangle)]
pub extern "C" fn boardable(id: u32) -> *const u8 {
    publish(GAME.with_borrow(|g| {
        let ids = g
            .units
            .iter()
            .filter(|v| v.id == id && v.side == 0 && transport::passenger(v.kind))
            .flat_map(|ship| {
                g.workers
                    .iter()
                    .map(|w| w.id)
                    .chain(g.units.iter().map(|u| u.id))
                    .filter(move |&n| g.can_board(ship, n))
            })
            .collect::<Vec<_>>();
        json!(ids).to_string()
    }))
}
#[unsafe(no_mangle)]
pub extern "C" fn embark(id: u32) -> bool {
    let Ok(ids) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b)) else {
        return false;
    };
    GAME.with_borrow_mut(|g| g.transfer(0, id, &ids, None))
}
#[unsafe(no_mangle)]
pub extern "C" fn unload(id: u32, x: f32, y: f32) -> bool {
    GAME.with_borrow_mut(|g| g.transfer(0, id, &[], Some(Point(x, y))))
}
#[unsafe(no_mangle)]
pub extern "C" fn expedition(gate: u32, route: usize) -> bool {
    let Ok(ids) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b)) else {
        return false;
    };
    GAME.with_borrow_mut(|g| g.launch_trip(0, gate, route, &ids))
}
#[unsafe(no_mangle)]
pub extern "C" fn issue(x: f32, y: f32) -> usize {
    field_order(x, y, true)
}
#[unsafe(no_mangle)]
pub extern "C" fn explore(x: f32, y: f32) -> usize {
    field_order(x, y, false)
}
#[unsafe(no_mangle)]
pub extern "C" fn can_guard(key: u8) -> bool {
    tactics::can_guard(key.into())
}
#[unsafe(no_mangle)]
pub extern "C" fn maneuver(key: u8, x: f32, y: f32, target: u32) -> usize {
    let Ok(ids) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b)) else {
        return 0;
    };
    GAME.with_borrow_mut(|g| g.maneuver(&ids, key.into(), Point(x, y), target))
}
fn field_order(x: f32, y: f32, interact: bool) -> usize {
    let Ok(ids) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b)) else {
        return 0;
    };
    GAME.with_borrow_mut(|g| g.field_order(&ids, Point(x, y), interact))
}

#[unsafe(no_mangle)]
pub extern "C" fn command(key: u8) {
    GAME.with_borrow_mut(|g| match key {
        0 => g.tick(),
        1 => g.step(),
        _ => {}
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn cast_power(id: u32) -> bool {
    GAME.with_borrow_mut(|g| g.cast_power(0, id))
}
#[unsafe(no_mangle)]
pub extern "C" fn act(key: u8, source: u32) -> bool {
    GAME.with_borrow_mut(|g| g.act(0, key.into(), source))
}

#[unsafe(no_mangle)]
pub extern "C" fn rally(id: u32, x: f32, y: f32) -> bool {
    GAME.with_borrow_mut(|g| g.rally(0, id, Some(Point(x, y))))
}

#[unsafe(no_mangle)]
pub extern "C" fn river_clearance(x: f32, y: f32) -> bool {
    GAME.with_borrow(|g| g.map.river.is_some_and(|r| !r.buildable(Point(x, y))))
}
#[unsafe(no_mangle)]
pub extern "C" fn plot(key: u8, x: f32, y: f32, commit: bool) -> bool {
    GAME.with_borrow_mut(|g| {
        if !commit {
            return g.placeable(0, key.into(), Point(x, y));
        }
        let Ok(ids) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b)) else {
            return false;
        };
        g.start(0, key.into(), &ids, Point(x, y))
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn dispatch_idle(index: usize, limit: usize, store: u32, reserve: i32) -> usize {
    economy::GOODS.get(index).map_or(0, |&r| {
        GAME.with_borrow_mut(|g| {
            if store == 0 && reserve == 0 {
                g.dispatch_idle(0, r, limit)
            } else {
                g.dispatch_near(0, r, limit, store, reserve)
            }
        })
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn recall_crew() -> usize {
    let Ok(orders) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<(u32, u64)>>(b)) else {
        return 0;
    };
    GAME.with_borrow_mut(|g| g.recall_crew(&orders))
}
#[unsafe(no_mangle)]
pub extern "C" fn safe_passage(rival: usize) -> bool {
    GAME.with_borrow_mut(|g| g.safe_passage(rival))
}
#[unsafe(no_mangle)]
pub extern "C" fn staff(shelter: bool) -> usize {
    let Ok(ids) = INPUT.with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b)) else {
        return 0;
    };
    GAME.with_borrow_mut(|g| g.staff(0, &ids, shelter))
}
#[unsafe(no_mangle)]
pub extern "C" fn invest(id: u32, k: u8) -> bool {
    GAME.with_borrow_mut(|g| g.invest(0, id, k.into()))
}

#[unsafe(no_mangle)]
pub extern "C" fn trade(id: u32, index: usize, buy: bool) -> bool {
    economy::GOODS
        .get(index)
        .is_some_and(|&r| GAME.with_borrow_mut(|g| g.trade(0, id, r, buy)))
}
fn route(w: &Walker) -> Vec<[i32; 2]> {
    w.route.iter().map(|p| p.pixel()).collect()
}
use serde_json::{Value, json};

fn actions(g: &Game, keys: &str, id: u32, level: usize, legacy: bool) -> Vec<Value> {
    let rate = g
        .sites
        .iter()
        .find(|b| b.id == id)
        .map_or(1, Site::training_rate);
    keys.chars().filter(|&k|epochs::era(k)<=g.nations[0].age)
        .map(|key| {
            let label = match key {
                'e' if g.nations[0].age >= g.rules.ceiling() => None,
                'e' => AGES.get(g.nations[0].age + 1).copied(),
                'u' => CENTERS.get(level + 1).copied(),
                'n' => Some("Clubman"),
                's' => Some("Clubman"),
                _ => Some(epochs::period_name(key,g.nations[0].age)),
            };
            let cost = label.map(|_| g.price(0, key, id));
            json!({
                "key": key, "seconds":if key=='e' && label.is_none() {0.} else if key=='e' {settlement::advancement_steps(g.nations[0].age) as f32 / 10.} else {duration(key) as f32/(10*rate) as f32},"engineer":engineering::MACHINERY.contains(key),
                "name": label.unwrap_or(if key=='e'{"Final age"}else{"Fully upgraded"}),
                "cost": cost,
                "reason": g.check_for(0,key,id,legacy).err()
            })
        })
        .collect()
}

// Keep checkpoint timers in work ticks. The selected unit uses its actual yard's rate.
#[unsafe(no_mangle)]
pub extern "C" fn drill_rate(id: u32) -> u32 {
    GAME.with_borrow(|g| g.drill_rate(id))
}

fn unit(g: &Game, u: &Squad) -> Value {
    let [x, y] = u.walk.pos.pixel();
    let mut result = json!({
        "order":u.walk.order,"id":u.id, "kind":u.kind, "name":name(u.kind), "side":u.side, "lane":u.lane,
        "x":x, "y":y, "hp":u.hp, "max":u.max_hp,"attack":u.strength(g),"defense":u.effective_armor(g), "route":route(&u.walk)
    });
    if u.side == 0 && u.service.orders.mode == Some('a') {
        result["attackTarget"] = json!(u.service.orders.follow);
    }
    if u.kind == vehicles::FISHER {
        result["fishing"] = json!(u.service.fishing);
    }
    if education::MACHINES.contains(u.kind) {
        // Expose the visible machine state without the opponent’s countdown.
        if g.nations[u.side].program.lock_until > g.time {
            result["locked"] = json!(true);
        } else if u.kind == education::MORPH && u.service.repaired_at == Some(g.time) {
            result["repairing"] = json!(true);
        }
    }
    if u.service
        .reload_started
        .is_some_and(|at| g.time.checked_sub(at) == Some(1))
    {
        result["reloading"] = json!(true);
    }
    if let Some((at, patient)) = u.service.treatment
        && at == g.time
    {
        result["patient"] = json!(patient);
    }
    if u.side == 0 && transport::capacity(u.kind) > 0 {
        let h = g.freight.hold(u.id);
        let crew = h
            .into_iter()
            .flat_map(|a| {
                a.civilians
                    .iter()
                    .map(|w| if w.engineer { "Engineer" } else { "Citizen" })
                    .chain(a.soldiers.iter().map(|v| name(v.kind)))
            })
            .collect::<Vec<_>>();
        let goods = h.and_then(|h| h.goods);
        result["hold"] = json!({"reach":transport::reach(u.kind),"capacity":transport::capacity(u.kind),"passengers":transport::passenger(u.kind),"crew":crew,"goods":goods});
    }
    if vehicles::air(u.kind) {
        if let Some(p) = u.walk.route.front() {
            result["heading"] = json!((p.1 - u.walk.pos.1).atan2((p.0 - u.walk.pos.0) * 0.62));
        }
        if u.side == 0 {
            let flight = u.service.flight.as_ref();
            let status = match flight {
                Some(f) if f.stranded => "No fuel base",
                Some(f) if f.returning => "Refueling run",
                Some(f) if f.circling => "Patrol",
                _ if vehicles::rotor(u.kind) && u.walk.route.is_empty() => "Hover",
                _ => "En route",
            };
            result["flight"] = json!({"fuel":flight.map_or(aviation::TANK,|f|f.fuel),"tank":aviation::TANK,"status":status});
        }
    }
    let rank = g.nations[u.side].program.level(u.kind);
    if rank > 1 {
        result["rank"] = json!(rank);
    }
    if u.side == 0 {
        if heroes::index(u.kind).is_some() {
            result["hero"] = json!({"mana":u.mana(g),"active":u.fury(g),"reason":g.power_ready(u).err(),"study":g.can_accelerate(u.side)});
        }
        if let Some(d) = u.service.deeds.last() {
            result["deed"] = json!(d);
        }
        if u.service.orders.mode == Some('g') {
            result["post"] = json!(u.service.orders.patrol);
        }
        if let Some(mode) = u.service.orders.mode
            && (mode != 'q' || !u.service.orders.next.is_empty())
        {
            result["stance"] = json!(mode);
        }
    }
    if u.side == 0 && u.kind == 'n' && g.nations[0].age >= 2 {
        let remaining = g.drilling(u.id);
        result["drill"] = json!({"key":"U","name":"Retrain","seconds":duration('U')/10,"cost":cost('U',0),
            "reason":g.drill_yard(0,u.id).err(),"total":remaining.map(|_|duration('U'))});
        result["drillLeft"] = json!(remaining);
        if let Some(left) = remaining {
            let (f, t) = cancellation::partial(cost('U', 0), left, duration('U'));
            result["cancelDrill"] = json!({"key":"-","name":"Cancel drill","cancel":true,"payment":format!("+{f} food · +{t} wood")});
        }
    }
    result
}

fn worker(g: &Game, w: &Worker) -> Value {
    let [x, y] = w.walk.pos.pixel();
    let maintenance = g.maintenance_target(w);
    let hunting = matches!(w.job,Job::Gather(i) if g.map.herd(i) && w.walk.pos.distance(g.map.deposits[i]) <= 40.)
        && w.cargo.is_none()
        && w.walk.route.is_empty();
    let work_point = match w.job {
        Job::Gather(i) if w.side == 0 && (hunting || !g.map.herd(i)) => Some(g.map.deposits[i]),
        Job::Build(id) | Job::Farm(id) if w.side == 0 => g
            .sites
            .iter()
            .find(|b| b.id == id && b.side == w.side)
            .map(|b| b.pos),
        _ => maintenance,
    };
    let job = match w.job {
        Job::Idle if maintenance.is_some() => "Maintaining bridge",
        Job::Idle
            if w.idle()
                && g.map
                    .region(w.walk.pos)
                    .is_some_and(|r| r.kind == regions::Biome::Swamp) =>
        {
            "Gathering herbs"
        }
        Job::Shelter(_) if w.sheltered() => "Sheltered",
        Job::Shelter(_) => "Seeking shelter",
        Job::Gather(i) if g.map.resource(i) == Resource::Timber => "Cutting timber",
        Job::Gather(i) if g.map.resource(i) == Resource::Stone => "Quarrying stone",
        Job::Gather(i) if g.map.resource(i) == Resource::Ore => "Mining iron",
        Job::Gather(i) if g.map.resource(i) == Resource::Gold => "Mining gold",
        Job::Gather(i) if g.map.herd(i) => "Hunting",
        Job::Gather(_) | Job::Food | Job::Farm(_) => "Gathering food",
        Job::Wood => "Cutting timber",
        Job::Build(id) => match g.sites.iter().find(|b| b.id == id) {
            Some(b) if b.works.remaining > 0 => "Retrofitting",
            Some(b) if b.ready() => "Repairing",
            _ => "Building",
        },
        Job::Bridge => "Deploying bridge",
        Job::Pathfinder(_) => "Surveying",
        Job::Scholar(_) => "Studying at the Hall",
        Job::Study(_) => "Researching",
        Job::Idle => "Idle",
    };
    // The last waypoint is a free working position outside the footprint.
    // Expose only an identity, so the client resolves it through visible state.
    let destination = if w.side != 0 || w.walk.route.is_empty() {
        Value::Null
    } else if let Some(load) = &w.cargo {
        json!({"site":load.depot})
    } else {
        match w.job {
            Job::Gather(i) => json!({"resource":i}),
            Job::Build(id)
            | Job::Farm(id)
            | Job::Shelter(id)
            | Job::Study(id)
            | Job::Scholar(id)
            | Job::Pathfinder(id) => json!({"site":id}),
            _ => Value::Null,
        }
    };
    json!({
        "huntProgress":hunting.then_some(w.progress),
        "workPoint":work_point.map(Point::pixel),"order":w.walk.order,"destination":destination,"idle":w.idle(),"gathering":matches!(w.job,Job::Gather(_)|Job::Farm(_)),"inside":w.sheltered(),
        "refuge":if let Job::Shelter(id)=w.job{Some(id)}else{None},"id":w.id, "side":w.side, "profile":w.profile,"engineer":w.engineer,"name":if matches!(w.job,Job::Pathfinder(_)){"Pathfinder"}else if matches!(w.job,Job::Scholar(_)){"Scholar"}else if w.kit{"Bridge Engineer"}else if w.engineer{"Engineer"}else{"Citizen"},"hp":w.hp,"max":citizen_hp(),"attack":0,"defense":0, "kind":"c",
        "x":x, "y":y, "job":job,"load":w.cargo.as_ref().map(|c|json!({"amount":c.amount,"resource":c.resource,
            "cart":g.nations[w.side].ledger.carts && !c.resource.mineral()})), "route":route(&w.walk)
    })
}

// Keep hover-only facts out of the per-frame snapshot and saved checkpoints.
// A zero key asks about the selected object instead of a prospective order.
#[unsafe(no_mangle)]
pub extern "C" fn card_stats(id: u32, key: u8) -> *const u8 {
    publish(GAME.with_borrow(|g| card_stats_for(g, id, key.into()).to_string()))
}

fn card_stats_for(g: &Game, id: u32, kind: char) -> Value {
    if kind == '\0' {
        if let Some(unit) = g.units.iter().find(|u| u.id == id) {
            return json!({"rank":unit_research::eligible(unit.kind).then(||g.nations[unit.side].program.level(unit.kind)),"level":if unit.service.promoted.is_some(){Some(unit.service.promotion_age.unwrap_or(2)+1)}else{unit.trained_age.map(|age|age+1)},"range":combat::reach(unit.kind),"service":(unit.side==0).then_some(&unit.service),"originalAge":unit.trained_age});
        }
        if let Some(site) = g.sites.iter().find(|b| b.id == id) {
            return site_stats(g, site);
        }
        return Value::Null;
    }
    if BUILD.contains(kind) {
        let mut site = Site::foundation(0, kind, 0, Point(0., 0.));
        site.work = 100;
        let mut stats = site_stats(g, &site);
        if kind == 'I' {
            stats["treatment"] = json!(site.treatment(&g.nations[0]));
        }
        return stats;
    }
    let marksmen = g.sites.iter().any(|b| b.id == id && b.marksmen());
    json!({
        "max":g.recruit_hp(0,kind,marksmen),"level":if matches!(kind,'c'|'9'){1}else{g.nations[0].age+1},
        "rank":unit_research::eligible(kind).then(||g.nations[0].program.level(kind)),
        "attack":combat::attack(kind)+g.nations[0].program.attack(kind),"defense":g.nations[0].program.armor(kind),"range":combat::reach(kind)
    })
}

fn site_stats(g: &Game, site: &Site) -> Value {
    let upgrade = if site.kind == 'v' {
        CENTERS.get(site.level + 1).copied()
    } else if site.works.upgraded {
        site.next_design().map(|p| p.name)
    } else {
        site.period_upgrade(g.nations[site.side].age)
    };
    json!({
        "level":1+site.level+usize::from(site.works.upgraded)+usize::from(site.works.stone),
        "core":site.works.stone.then(||walls::TIERS[site.level].0),
        "max":site.hp_at(g.nations[site.side].age),"capacity":site.housing(g),"upgrade":upgrade,"retrofitSteps":engineering::RETROFIT,
        "antiAir":site.anti_air(),"attack":site.firepower(),"range":site.range(),"stock":site.field().then_some(site.yield_left)
    })
}

// Project one hovered action without changing the live queue or saved snapshot.
#[unsafe(no_mangle)]
pub extern "C" fn upgrade_preview(id: u32, key: u8) -> *const u8 {
    let preview = GAME.with_borrow(|g| {
        g.sites
            .iter()
            .find(|b| b.id == id && b.side == 0 && b.operating())
            .and_then(|b| project_upgrade(g, b, key.into()))
    });
    publish(preview.unwrap_or(Value::Null).to_string())
}

fn known_machines(n: &Nation, building: char) -> impl Iterator<Item = char> + '_ {
    education::MACHINES.chars().filter(move |&k| {
        building == 'V' && education::unlock(k).is_some_and(|key| n.program.known(key))
    })
}
fn project_upgrade(g: &Game, site: &Site, key: char) -> Option<Value> {
    let requirements = if site.kind == 'v' {
        let needs = g.prerequisites(site, key).ok()?;
        Some(needs.items)
    } else {
        None
    };
    if key == 'e' {
        return Some(
            json!({"requirements":requirements,"max":site.hp_at(g.nations[site.side].age+1)}),
        );
    }
    let mut next = site.clone();
    match (site.kind, key) {
        ('t', 'q') if !site.fortified => next.fortified = true,
        ('v', 'u') if site.level < 2 => next.level += 1,
        ('b', '6' | '8') => next.works.branch = engineering::Specialization::Marksmen,
        ('w', '6') => next.works.branch = engineering::Specialization::Cooperative,
        (_, '0') if engineering::design(site.kind).is_some() => {}
        _ => return None,
    }
    let retrofit = matches!(key, '0' | '6' | '8');
    if retrofit {
        if site.next_design().is_none() {
            return None;
        }
        next.upgrade_at(g.nations[next.side].age);
    }
    let training: Vec<_> = epochs::hall(site.kind)
        .map_or("nr9ikRSBLMU", |h| h.recruits)
        .chars()
        .chain(known_machines(&g.nations[0], site.kind).filter(|&k| k != education::MORPH))
        .filter(|&k| {
            site.training_rate() != next.training_rate()
                && (k != aviation::CARRIER || g.nations[0].age >= epochs::era(k))
                && (k != 'R' || g.nations[0].age >= 2)
                && producer(k) == Some(site.kind)
                && !(next.marksmen() && k == 'n')
        })
        .map(|k| {
            let seconds = duration(k) as f32 / 10.;
            (
                name(k),
                seconds / site.training_rate() as f32,
                seconds / next.training_rate() as f32,
            )
        })
        .collect();
    Some(json!({
        "foundry":site.kind=='V',
        "weapon":next.tower().map(|t|t.description),"tierAge":if next.kind=='h'{Some(AGES[engineering::HOMES[next.level].age])}else{next.electric().map(|t|AGES[t.age]).or_else(||next.tower().map(|t|AGES[t.age])).or_else(||next.refit().map(|r|AGES[r.age]))},
        "name":next.period_title(g.nations[next.side].age), "max":next.hp_at(g.nations[next.side].age), "antiAir":next.anti_air(),"attack":next.firepower(), "range":next.range(),
        "seconds":if retrofit {engineering::RETROFIT/10}else{0},
        "requirements":requirements,"capacity":[site.housing(g),next.housing(g)], "training":training,
        "refund":site.club_refund(),"lodgeCost":engineering::LODGE_TIMBER,
        "benefit":site.next_design().map(|plan|if site.kind=='I' {next.treatment_preview(&g.nations[0])} else {plan.benefit.to_owned()})
    }))
}

fn building(g: &Game, b: &Site, legacy: bool) -> Value {
    let [x, y] = b.pos.pixel();
    let roster: String;
    let keys = match (b.side, b.ready(), b.kind) {
        (0, true, 'I') if b.ward() >= 3 => "ö",
        (0, true, 'Y') => {
            roster = heroes::pair(g.nations[0].age).into_iter().collect();
            roster.as_str()
        }
        (0, true, 'v') => "cdue",
        (0, true, 'b') => "nr",
        (0, true, k) if epochs::hall(k).is_some() => {
            roster = epochs::hall(k)
                .unwrap()
                .recruits
                .chars()
                .chain(known_machines(&g.nations[0], b.kind))
                .chain(
                    facilities::path(k)
                        .iter()
                        .take(b.level)
                        .flat_map(|r| r.unlocks.chars()),
                )
                .collect();
            &roster
        }
        (0, true, 'D') => "SBLM",
        (0, true, 'w') if g.nations[0].age >= 2 => "9R",
        (0, true, 'w') => "9",
        (0, true, 'm') => "ik",
        _ => "",
    };
    let label = g.nations[b.side]
        .academy
        .title(b)
        .unwrap_or_else(|| b.period_title(g.nations[b.side].age));
    let (builders, repairing) = b.work_crew(g);
    let mut options = actions(g, keys, b.id, b.level, legacy);
    if b.ready() && b.side == 0 {
        for (key, title) in [
            ('5', "Flint tools"),
            ('q', "Reinforce"),
            ('o', "Armour"),
            ('g', "Specialists"),
            ('u', "Carts"),
        ] {
            if let Some((r, cost)) = g.upgrade_cost(0, key, b) {
                options.push(json!({"name":title,"key":key,"payment":format!("{} {}",cost,if r==Resource::Gold{"coin"}else if r==Resource::Ore{"ore"}else{"stone"}),"reason":(g.nations[0].balance(r)<cost).then_some("Insufficient resources")}));
            }
        }
    }
    let mut preview = None;
    if b.side == 0 {
        if b.reviewing() {
            preview = Some(format!(
                "Marksmen’s Lodge · Ranged only · +3 HP · 8s offline · Same footprint · Keep throwers · Refund {} food for Clubmen",
                b.club_refund()
            ));
            options = vec![
                json!({"key":"8","name":"Confirm","cost":[0,engineering::LODGE_TIMBER],"reason":(g.nations[0].balance(Resource::Timber)<engineering::LODGE_TIMBER).then_some("Gather timber")}),
                json!({"key":"-","name":"Decline","payment":"Keep queue"}),
            ];
        } else if let Some((work, (f, t))) = g.cancellation(b) {
            use cancellation::Work;
            let label = match work {
                Work::Construction => "Cancel build",
                Work::Epoch => "Cancel epoch",
                Work::Retrofit => "Cancel upgrade",
                Work::Research => "Cancel study",
            };
            options.push(json!({"key":"-","name":label,"cancel":true,"payment":if f==0{format!("+{t} wood")}else{format!("+{f} food · +{t} wood")}}));
        } else if b.operating()
            && let Some(plan) = b.next_design()
        {
            if b.kind == 'w' && b.upgrade_gate(&g.nations[0]).is_none() {
                options.push(json!({"key":"6","name":"Co-op","cost":[0,plan.timber],"reason":(g.nations[0].balance(Resource::Timber)<plan.timber).then_some("Gather timber")}));
            }
            if b.kind == 'b' {
                options.push(json!({"key":"6","name":"Lodge","payment":"Review"}));
            }
            preview = Some(format!(
                "{} · {} · {}s offline · Same footprint · Queue retained ({})",
                if b.works.upgraded {
                    plan.name
                } else {
                    b.period_upgrade(g.nations[b.side].age).unwrap_or(plan.name)
                },
                plan.benefit,
                engineering::RETROFIT / 10,
                b.queue.len()
            ));
            options.push(json!({"key":"0","name":"Upgrade","cost":[0,plan.timber],"reason":b.upgrade_gate(&g.nations[0]).or_else(||(g.nations[0].balance(Resource::Timber)<plan.timber).then_some("Gather timber"))}));
        }
        if b.works.rally.is_some() {
            options.push(json!({"key":"/","name":"Clear rally","payment":"Stay here"}));
        }
    }
    let queue:Vec<_>=b.queue.iter().map(|job|json!({
        "order":job.order,"name": name(job.kind), "key":job.kind,"remaining":job.remaining.div_ceil(b.training_rate()),"total":duration(job.kind)/b.training_rate()
    })).collect();
    let mut site = json!({
        "remaining":(b.field() && b.ready()).then_some(b.yield_left),"hp":b.hp(g),"max":b.hp_at(g.nations[b.side].age),"range":b.range(),"queue":queue,
        "producing":g.yard_active(b),
        "craft":(b.kind=='w' && b.side==0 && g.nations[0].age<=2).then(||json!({
            "flint":g.nations[0].ledger.flint,
            "alloy":g.nations[0].program.known(discoveries::ALLOY),
            "charcoal":g.nations[0].program.known(discoveries::CHARCOAL),
            "cooperative":b.cooperative(),
            "trained":unit_research::required(g.nations[0].age).is_some_and(|k|g.nations[0].program.known(k))
        })),
        "baskets":b.kind=='l' && b.side==0 && g.nations[0].program.known(discoveries::BASKETS),
        "village":b.side==0 && matches!(b.kind,'l'|'f') && harvest::town_reach(&g.sites,0,b.pos),
        "goats":b.kind=='f' && b.side==0 && b.operating() && g.nations[0].program.known(unit_research::HERDING),
        "harvesting":b.kind=='f' && b.side==0 && b.operating() && b.yield_left>0 &&
            !g.map.ash(b.pos,g.time) && g.workers.iter().any(|w| w.side==b.side && w.job==Job::Farm(b.id) &&
                w.walk.route.is_empty() && w.cargo.is_none() && w.walk.pos.distance(b.pos)<=40.),
        "milking":b.kind=='f' && b.side==0 && g.workers.iter().any(|w|w.side==0 && w.job==Job::Farm(b.id)),
        "pack":if b.side==0 {g.pack_timber(b)} else {0},"preserving":b.side==0 && b.preserves_food(&g.nations[0]),"reviewing":b.reviewing(),"marksmen":b.marksmen(),"warning":g.warning(b),"attack":b.firepower(),"producer":b.producer() && b.ready(),"rally":b.works.rally.map(Point::pixel),"upgrade":preview,"offline":b.works.remaining,"improved":b.works.upgraded,
        "kind":b.kind, "side":b.side, "name":label, "site":true, "id":b.id,
        "x":x, "y":y, "level":b.level, "work":b.work, "builders":builders, "core":b.works.stone,
        "repairing":repairing,
        "actions":options
    });
    if b.kind == 'v'
        && b.pos == g.map.camps[b.side]
        && let Some(hall) = g.nations[b.side].civic.hall()
    {
        site["hall"] = json!(hall);
    }
    site
}

#[unsafe(no_mangle)]
pub extern "C" fn power_preview(key: u8, x: f32, y: f32, ahead: u32) -> u32 {
    let k = char::from(key);
    let Some(&tier) = power::path(k).first() else {
        return 0;
    };
    GAME.with_borrow(|g| g.generation(0, k, tier, Point(x, y), ahead.min(60)))
}
fn grid_report(g: &Game, grid: &power::Network) -> Value {
    let ledger = &g.nations[0].ledger;
    let mut total = 0;
    let mut future = 0;
    let mut rates = std::collections::BTreeMap::new();
    for b in g
        .sites
        .iter()
        .filter(|b| b.side == 0 && power::SOURCES.contains(b.kind))
    {
        let rate = g.generation_at(b, 0);
        rates.insert(b.id, rate);
        total += rate;
        future += g.generation_at(b, 30);
    }
    json!({"stock":ledger.stored(),"rate":total,"forecast":future,"day":power::daylight(g.time),
 "capacity":g.storage_capacity(0),"demand":ledger.meter.demand,"used":ledger.meter.used,
 "links":grid.links,"online":grid.connected,"rates":rates})
}
fn unit_program(n: &Nation, ceiling: usize) -> Value {
    use unit_research::{MAX, bonuses, price, required};
    let types = "nrSBLR".chars().chain(
        epochs::WORKS
            .iter()
            .chain(&epochs::BASES)
            .flat_map(|h| h.recruits.chars())
            .chain("üý".chars())
            .chain(known_machines(n, 'V')),
    );
    let choices:Vec<_>=types.filter(|&k|unit_research::eligible(k) && epochs::era(k)<=n.age).map(|k|{
        let level=n.program.level(k);
        let next=(level+1).min(MAX);
        let (current_power,current_armor)=bonuses(level);
        let stats=|l| {
            let (attack,armor)=bonuses(l);
            [combat::attack(k)+n.program.attack(k)+attack-current_power,n.program.armor(k)+armor-current_armor]
        };
        json!({"kind":k,"name":name(k),"level":level,"next":next,"cost":price(level),"steps":n.program.study_steps(k,level),
        "technique":(unit_research::required(n.age)==Some(k) && level==1).then_some(epochs::HISTORY[n.age].2),
        "from":stats(level),"to":stats(next),"required":n.age<ceiling && required(n.age)==Some(k)&&level<2})
    }).collect();
    json!({"choices":choices,"project":n.program.project})
}

// Build the full research sheet on demand, keeping locked options out of per-frame saves.
fn research_options(g: &Game) -> Value {
    let n = &g.nations[0];
    let mut board = unit_program(n, g.rules.ceiling());
    let cards = board["choices"].as_array_mut().unwrap();
    for (kind, tier, label, effect) in medicine::STUDIES {
        cards.push(json!({
            "kind": kind, "name": label, "medical": tier, "effect": effect, "firstAge": medicine::AGES_REQUIRED[tier],
            "level": n.program.level(kind), "next": 2, "cost": unit_research::price(1),
            "steps": unit_research::steps(1)
        }));
    }
    // Prefer the most capable working host. The paid project stores that
    // building's ID, so switching tabs or selecting another site is harmless.
    let strongest = |kind| {
        g.sites
            .iter()
            .filter(|b| b.side == 0 && b.operating() && b.kind == kind)
            .max_by_key(|b| (b.ward(), b.works.upgraded))
    };
    let center = strongest('Z');
    let clinic = strongest('I');
    for card in cards.iter_mut() {
        let k = card["kind"].as_str().unwrap().chars().next().unwrap();
        let (host, requirement) = if let Some(tier) = medicine::study(k) {
            (
                clinic,
                format!(
                    "{} · {}",
                    medicine::facility(tier),
                    AGES[medicine::AGES_REQUIRED[tier]]
                ),
            )
        } else {
            let requirement = match n.program.level(k) {
                1 => epochs::period_name('Z', n.age).into(),
                level => format!(
                    "{} + upgraded {}",
                    if level == 2 {
                        epochs::period_name('Z', n.age)
                    } else {
                        "Research Academy"
                    },
                    if let Some(r) = facilities::required(k) {
                        r.design.name
                    } else if k == 'n' && n.age == 0 {
                        "Hunting Camp (Hunters’ lodge)"
                    } else if k == 'n' {
                        "Barracks (Guard school)"
                    } else {
                        epochs::period_name(producer(k).unwrap(), n.age)
                    }
                ),
            };
            (center, requirement)
        };
        card["host"] = json!(host.map(|b| b.id));
        card["locked"] = json!(host.map_or(Some("Building required"), |b| g.study_gate(0, b, k)));
        card["requirement"] = json!(if education::needs_university(k, n.program.level(k)) {
            format!("University + {requirement}")
        } else {
            requirement
        });
    }
    let campus = g
        .sites
        .iter()
        .filter(|b| b.side == 0 && b.kind == education::SCHOOL && b.operating())
        .max_by_key(|b| b.power_tier());
    for t in &education::TOPICS {
        let mut requirements = vec![power::path(education::SCHOOL)[t.tier].name, AGES[t.age]];
        requirements.extend(
            t.needs
                .chars()
                .map(|key| education::topic(key).unwrap().name),
        );
        cards.push(json!({"kind":t.key,"field":t.field,"name":t.name,"depends":t.needs,"firstAge":t.age,"effect":t.effect,
            "requirement":requirements.join(" · "),"host":campus.map(|b|b.id),
            "locked":campus.map_or(Some("University"),|b|g.study_gate(0,b,t.key)),
            "level":n.program.level(t.key),"next":2,"steps":unit_research::steps(t.band),"cost":unit_research::price(t.band)}));
    }
    board["risk"] = json!(n.program.risk());
    let host = epochs::period_name('Z', n.age);
    let plot = epochs::period_name('f', n.age);
    let camp = epochs::period_name('b', n.age);
    board["subsistence"] = json!([
        (unit_research::FIRE,"fire",host.to_owned(),"Smoke and dry food. Deliver to a Food Cache (later a depot) or Town Center and above for +25% food per trip. Basic Settlements cannot preserve food."),
        (unit_research::SEEDS,"seed",format!("{host} + {plot}"),"Keep part of the crop for planting. Each spring, operating gardens and farms regain up to 60 food (120 within 220 of a Town Center or Capitol), capped at their original capacity. Exhausted plots are lost."),
        (unit_research::HERDING,"goat",format!("{host} + {plot} + {camp}"),"Domestic goats provide 2 food every 10 seconds per operating garden or farm with a Citizen assigned. Extra workers on the same plot give no extra milk.")
    ].map(|(key,icon,requirement,effect)|json!({
        "kind":key,"subsistence":icon,"name":name(key),"effect":effect,"requirement":requirement,
        "locked":center.map_or(Some(host),|b|g.study_gate(0,b,key)),
        "host":center.map(|b|b.id),"level":n.program.level(key),"next":2,"cost":unit_research::price(1),"steps":unit_research::steps(1)
    })));
    board["crafts"]=json!(discoveries::ALL.iter().map(|d|{
        let level=n.program.level(d.key);
        let branch = match d.key {
            discoveries::QUARRY | discoveries::FOREST => Some("Gathering"),
            discoveries::PROTECT | discoveries::SIEGE => Some("Military training"),
            _ => None,
        };
        json!({"kind":d.key,"name":d.name,"craft":d.art,"branch":branch,"field":"technology","firstAge":d.age,
            "required":d.required && n.age<g.rules.ceiling() && n.age==d.age && level==1,"advance":(d.required && d.age<g.rules.ceiling()).then(||AGES[d.age+1]),
            "unlock":d.unlock.map(name),"effect":d.effect,"level":level,"next":2,
            "requirement":format!("{} · {}", AGES[d.age],if n.age<d.age {epochs::period_name('Z',d.age)} else {host}),
            "locked":center.map_or(Some(host),|b|g.study_gate(0,b,d.key)),
            "host":center.map(|b|b.id),"cost":unit_research::price(1),"steps":unit_research::steps(1)})
    }).collect::<Vec<_>>());
    let key = unit_research::FISSION;
    board["energy"] = json!({
        "kind":key,"energy":true,"firstAge":unit_research::ATOMIC,"name":"Nuclear Fission","effect":"Unlock Fission Reactors. Each operating reactor generates 1 stored energy per game second. Output stacks across reactors.",
        "requirement":"Atomic Age · University + Research Center","locked":center.map_or(Some("Research Center"),|b|g.study_gate(0,b,key)),
        "host":center.map(|b|b.id),"level":n.program.level(key),"next":2,"cost":unit_research::price(1),"steps":unit_research::steps(1)
    });
    board["supply"] = json!([n.ledger.equipment, n.ledger.specialists, n.ledger.carts]);
    board
}
#[unsafe(no_mangle)]
pub extern "C" fn research_board() -> *const u8 {
    publish(GAME.with_borrow(|g| research_options(g).to_string()))
}

fn visible_state(g: &Game, legacy_ice: bool, legacy: bool) -> String {
    let home = &g.nations[0];
    let mut info = json!({"level":g.difficulty,"foodYear":{
        "flint":home.ledger.flint,
        "season":(["Spring","Summer","Autumn","Winter"][(g.time%120/30) as usize]),
        "remaining":30-g.time%30,"berries":g.berry_change(),
        "seed":home.program.known(unit_research::SEEDS),"goat":home.program.known(unit_research::HERDING)
    }});
    if !g.arsenal.launches.is_empty() {
        info["launches"]=json!(g.arsenal.launches.iter().map(|m|json!({"side":m.side,"target":m.target.pixel(),"from":(m.side==0).then(||m.from.pixel()),"impact":m.impact})).collect::<Vec<_>>());
    }
    if home.program.known(education::AI) {
        info["factoryBonus"] =
            json!([false, true].map(|tier| home.program.factory_steps(tier) * 10));
    }
    if home.program.known(education::ROBOTICS) {
        info["machines"] = json!({"risk":home.program.risk(),"remaining":home.program.lock_until.saturating_sub(g.time)});
    }
    let net = &g.rift;
    let gate = g
        .sites
        .iter()
        .find(|b| b.side == 0 && b.kind == rift::GATE && b.operating());
    if gate.is_some() || !net.log.is_empty() {
        let link = net
            .links
            .iter()
            .find(|l| gate.is_some_and(|b| l.gate == b.id));
        let teams=net.trips.iter().filter(|t|t.team[0].side==0).map(|t|json!({
        "route":t.route,"due":t.due,"team":t.team.iter().map(|u|name(u.kind)).collect::<Vec<_>>()
      })).collect::<Vec<_>>();
        info["rift"] = json!({
          "gate":gate.map(|b|b.id),"teams":teams,"log":net.log,
          "pulse":link.map(|l|l.pulse),"warning":link.filter(|l|l.due<=g.time+15).map(|l|l.due),
          "ready":g.units.iter().filter(|u|gate.is_some_and(|b|g.boarding(b,u))).map(|u|u.id).collect::<Vec<_>>()
        });
    }
    if !net.raiders.is_empty() {
        info["raiders"] = json!(
            net.raiders
                .iter()
                .map(|r| {
                    let [x, y] = r.pos.pixel();
                    json!({"id":r.id,"x":x,"y":y,"hp":r.hp,"max":r.max(),"swarm":r.swarm})
                })
                .collect::<Vec<_>>()
        );
    }
    if home.age >= 9 {
        let grid = g.network(0);
        info["energy"] = grid_report(g, &grid);
        let station = g
            .sites
            .iter()
            .find(|b| b.side == 0 && b.kind == orbit::STATION);
        if station.is_some() || !home.orbit.passes.is_empty() || home.orbit.strike.is_some() {
            info["orbit"] = json!({"passes":home.orbit.passes,"strike":home.orbit.strike,
            "scan":station.and_then(|b|g.orbital_gate(0,b,false,&grid).err()),
            "laser":station.and_then(|b|g.orbital_gate(0,b,true,&grid).err())});
        }
    }
    if g.has(0, 'Z') || home.program.project.is_some() {
        info["program"] = unit_program(home, g.rules.ceiling());
    }
    if g.has(0, 'I')
        || medicine::STUDIES
            .iter()
            .any(|s| home.program.level(s.0) > 1)
    {
        info["care"] = json!({"wards":g.sites.iter().filter(|b|b.side==0&&b.kind=='I'&&b.ready()).map(|b|(b.id,b.treatment(home))).collect::<std::collections::BTreeMap<_,_>>(),"medic":if home.program.level('!')>1{5}else{3}});
    }
    if !g.ward_visits.is_empty() && info["care"].is_object() {
        let visits: std::collections::BTreeMap<_, _> = g
            .sites
            .iter()
            .filter(|b| b.side == 0 && b.kind == 'I' && b.operating())
            .filter_map(|b| g.ward_visits.get(&b.id).map(|count| (b.id, count)))
            .collect();
        if !visits.is_empty() {
            info["care"]["visits"] = json!(visits);
        }
    }
    if let Some(f) = &g.frontier {
        let sight = (!g.recon.is_empty()).then(|| g.sight(0));
        let visible = |p| sight.as_ref().is_none_or(|s| s.sees(p));
        let mut ruins = Vec::new();
        for site in f
            .sites()
            .iter()
            .filter(|s| visible(s.ruin) || matches!(s.claimed, Some((0, _))))
        {
            let mut ruin = json!({"pos":site.ruin.pixel(),"claimed":site.claimed});
            if let Some(kind) = site.kind {
                ruin["kind"] = json!(kind);
            }
            if matches!(site.kind, None | Some(frontier::Ruin::Treasury))
                || site.coins.is_some()
                || (site.claimed.is_none()
                    && (site.kind == Some(frontier::Ruin::Library)
                        && g.ruin_count(0, frontier::Ruin::Library) > 0
                        || site.kind == Some(frontier::Ruin::Sanctuary)
                            && g.sanctuary_housing(0) >= 12))
            {
                ruin["coin"] = json!(frontier::REWARD);
            }
            if let Some(w) = site.guards.iter().find(|w| w.hp > 0) {
                ruin["guard"] = json!(w.beast);
            }
            ruins.push(ruin);
        }
        if let frontier::Frontier::Fields { density, .. } = f {
            info["ruinDensity"] = json!(density);
            info["ruins"] = json!(ruins);
            info["wardens"]=json!(g.wardens().filter(|w|visible(w.pos)).map(|w|{
                let [x,y]=w.pos.pixel();
                let (max,reach,damage,period,_)=w.beast.stats();
                json!({"id":w.id,"x":x,"y":y,"side":4,"beast":w.beast,"hp":w.hp,"max":max,"heading":w.facing,"moving":w.moving,"charge":w.charge,"reach":reach,"damage":damage,"period":period})
            }).collect::<Vec<_>>());
        } else if let Some(ruin) = ruins.pop() {
            info["ruin"] = ruin;
        }
        if g.map.river.is_some() {
            info["seasonalFord"] = json!(true);
        }
    }
    if g.prepared.is_some() {
        info["outlook"] = json!(
            g.outlook_for_snapshot(legacy_ice)
                .map(outlook::Outlook::public)
        );
    }
    if let Some(front) = g.forecast(0) {
        info["weather"] = json!([front, g.forecast(1)]);
    }
    if !g.map.regions.is_empty() {
        info["regions"] = json!(g.map.regions);
        info["surveyed"] = json!(home.surveyed);
        info["caveOpen"] = json!(g.cave_open(0));
    }
    if !g.salvage.is_empty() {
        info["salvage"] = json!(
            g.salvage
                .iter()
                .map(|s| {
                    let [x, y] = s.pos.pixel();
                    json!({"x":x,"y":y,"amount":s.amount})
                })
                .collect::<Vec<_>>()
        );
    }
    // Preserve byte-for-byte checkpoint comparison for legacy saves.
    if home.heritage.is_some() {
        info["charter"] = home.charter_report();
        info["civic"] = g.civic_view();
        info["heritages"] = json!(
            g.nations
                .iter()
                .map(Nation::heritage_index)
                .collect::<Vec<_>>()
        );
    }
    if let Some(p) = &g.passage {
        info["passage"] = json!(p);
    }
    if g.truces[0] != 0 {
        info["truceMask"] = json!(g.truces[0]);
    }
    if g.rules != rules::Rules::default() {
        info["rules"] = json!(g.rules);
    }
    let resources:Vec<_>=g.stock.iter().enumerate().filter(|&(i,left)|*left>0 && g.map.deposit_visible(i,home.surveyed)).map(|(i,left)|{
        let [x,y]=g.map.deposits[i].pixel();
        let r=g.map.resource(i);
        let hunt = if g.map.herd(i){g.hunt(0,i)}else{harvest::Hunt::default()};
        json!({"id":i,"x":x,"y":y,"kind":r,"wood":r==Resource::Timber,"herd":g.map.herd(i),
            "wolves":hunt.wolves,"exposed":hunt.exposed(),"party":hunt.party,"escort":hunt.escort,"village":hunt.town,"berries":if r==Resource::Food && !g.map.herd(i) {g.berry_change()}else{0},"name":if g.map.herd(i) {"Deer herd"} else {r.label()},"remaining":left,"max":r.capacity()})
    }).collect();
    json!({
        "study":g.study_view(0),"pontoon":g.pontoon_view(),
        "pollution":g.pollution(),"waterWarning":g.water.warning,"crossings":g.bridge_wear(),"reserved":g.reserved(0),"stocks":economy::GOODS.map(|r|home.balance(r)),"pending":g.pending(0),"income":home.ledger.income(g.time),
        "idle":g.idle_citizens(0).collect::<Vec<_>>(),
        "alertRadius":combat::ALERT_RADIUS,"bounds":g.map.bounds,"size":g.size,"camps":g.map.camps,"shoals":g.map.shoals(),"lakes":g.map.lakes,"mapSeed":g.map_seed,"groves":g.map.groves,"time":g.time, "strikes":g.strikes,"phase":g.phase, "hp":g.nations.iter().map(|n|n.keep.max(0)).collect::<Vec<_>>(),
        "godmode":home.godmode,"food":home.balance(Resource::Food), "timber":home.balance(Resource::Timber), "population":g.population_for(0,legacy),
        "keepMax":(0..g.nations.len()).map(|s|g.keep_max(s)).collect::<Vec<_>>(),"ages":g.nations.iter().map(|n|n.age).collect::<Vec<_>>(),"advancement":home.advancement,
        "terrain":g.terrain,"mountains":g.map.mountains,"islands":g.map.islands,
        "age":g.era(), "info":info, "resources":resources,
        "build":actions(g,BUILD,0,0,legacy),
        "units":g.units.iter().map(|u|unit(g,u)).collect::<Vec<_>>(),
        "workers":g.workers.iter().map(|w|worker(g,w)).collect::<Vec<_>>(),
        "sites":g.sites.iter().map(|b|building(g,b,legacy)).collect::<Vec<_>>(),
        "result":g.result().unwrap_or("")
    })
    .to_string()
}

#[unsafe(no_mangle)]
pub extern "C" fn snapshot(legacy_ice: bool, legacy: bool) -> *const u8 {
    publish(GAME.with_borrow(|g| visible_state(g, legacy_ice, legacy)))
}

#[unsafe(no_mangle)]
pub extern "C" fn study(key: u8, desk: u32) -> bool {
    GAME.with_borrow_mut(|g| g.study(0, key.into(), desk))
}
#[unsafe(no_mangle)]
pub extern "C" fn journal(desk: u32) -> *const u8 {
    publish(GAME.with_borrow(|g| g.study_view(desk).to_string()))
}

fn publish(data: String) -> *const u8 {
    SNAPSHOT.with_borrow_mut(|s| {
        *s = data;
        s.push('\0');
        s.as_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn godmode() {
    GAME.with_borrow_mut(|g| g.nations[0].godmode = true);
}

#[unsafe(no_mangle)]
pub extern "C" fn wall(
    x: f32,
    y: f32,
    end_x: f32,
    end_y: f32,
    commit: bool,
    line: bool,
) -> *const u8 {
    let from = Point(x, y);
    let to = Point(end_x, end_y);
    let plan = GAME.with_borrow(|g| {
        if line {
            g.line_plan(0, from, to)
        } else {
            g.wall_plan(0, from, to)
        }
    });
    if commit {
        let ids = INPUT
            .with_borrow(|b| serde_json::from_slice::<Vec<u32>>(b))
            .unwrap_or_default();
        return publish(
            GAME.with_borrow_mut(|g| {
                g.build_run(0, &ids, if line { power::LINE } else { '2' }, plan)
            })
            .to_string(),
        );
    }
    publish(serde_json::to_string(&plan).unwrap())
}

#[unsafe(no_mangle)]
pub extern "C" fn enable_scouting() {
    GAME.with_borrow_mut(Game::enable_scouting);
}

#[unsafe(no_mangle)]
pub extern "C" fn legacy_cave_open() -> bool {
    GAME.with_borrow(|g| g.passage_clear(0, false))
}

#[unsafe(no_mangle)]
pub extern "C" fn finished_studies() -> u32 {
    GAME.with_borrow(|g| {
        let record = &g.nations[0].record;
        record.finished_studies + u32::from(record.discovery.is_some())
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn finished_queues() -> u32 {
    GAME.with_borrow(|g| g.nations[0].record.finished_queues)
}

#[unsafe(no_mangle)]
pub extern "C" fn unit_rank(kind: u8) -> u8 {
    GAME.with_borrow(|g| g.nations[0].program.level(kind.into()))
}

#[unsafe(no_mangle)]
pub extern "C" fn wall_sensor(level: usize) -> f32 {
    walls::sensor(level)
}

#[unsafe(no_mangle)]
pub extern "C" fn sight_radius(kind: u8, range: f32, improved: bool) -> f32 {
    scouting::radius(kind.into(), range, improved)
}
