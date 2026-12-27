use super::*;

fn run(g: &mut Game, n: usize) {
    for _ in 0..n {
        g.step_with(|_| {});
    }
}
fn reload(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("valid match")
}
fn facility(k: char, level: usize) -> (Game, u32) {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(13));
    g.nations[0].godmode = true;
    let p = if k == '[' {
        Point(540., 530.)
    } else {
        Point(390., 330.)
    };
    let ids = g
        .workers
        .iter()
        .filter(|w| w.side == 0)
        .map(|w| w.id)
        .collect::<Vec<_>>();
    assert!(g.start(0, k, &ids, p));
    let id = g.sites.last().unwrap().id;
    run(&mut g, 230);
    for _ in 0..=level {
        assert!(g.retrofit(0, id));
        g = reload(&g);
        run(&mut g, 80);
    }
    (reload(&g), id)
}
#[test]
fn silo_reserves_one_missile_until_impact_even_if_destroyed() {
    let (mut g, id) = facility('W', 1);
    assert!(!g.act(0, '^', id));
    assert!(g.retrofit(0, id));
    run(&mut g, 80);
    let mut other = g.sites.last().unwrap().clone();
    other.id = g.id();
    let second = other.id;
    other.pos = Point(270., 185.);
    g.sites.push(other);
    let target = Point(765., 335.);
    assert!(g.act(0, '^', id));
    assert!(!g.act(0, '^', second));
    assert_eq!(g.population(0), (5, 20));
    run(&mut g, 599);
    assert!(!g.launch_missile(0, id, target));
    run(&mut g, 1);
    g = reload(&g);
    assert!(!g.launch_missile(1, id, target));
    assert!(!g.launch_missile(0, id, Point(-5000., 30.)));
    assert!(g.launch_missile(0, id, target));
    assert!(!g.launch_missile(0, id, target));
    assert!(g.demolish(0, id));
    let mut g = reload(&g);
    g.workers[0].walk.pos = target;
    run(&mut g, 119);
    assert!(!g.act(0, '^', second));
    assert_eq!(g.workers.len(), 10);
    run(&mut g, 1);
    assert_eq!(g.workers.len(), 9);
    let mut malformed = serde_json::to_value(&g).unwrap();
    let duplicate = malformed["arsenal"]["launches"][0].clone();
    malformed["arsenal"]["launches"]
        .as_array_mut()
        .unwrap()
        .push(duplicate);
    assert!(Game::load_json(malformed.to_string().as_bytes()).is_none());
    assert!(g.act(0, '^', second));
    reload(&g);
}
#[test]
fn watchpost_tiers_follow_the_epoch_and_extend_actual_fire() {
    let (mut g, id) = facility('1', 0);
    for tier in facilities::path('1') {
        g.nations[0].age = tier.age - 1;
        assert!(!g.retrofit(0, id));
        g.nations[0].age = tier.age;
        let before = g.sites.last().unwrap().range();
        assert!(g.retrofit(0, id));
        assert_eq!(g.sites.last().unwrap().range(), 0.);
        run(&mut g, 80);
        let b = g.sites.last().unwrap();
        assert_eq!(b.range(), before + 30.);
        assert_eq!(b.title(), tier.design.name);
    }
    assert!(!g.retrofit(0, id));
    assert_eq!(
        scouting::radius('1', g.sites.last().unwrap().range(), true),
        660.
    );
    reload(&g);
}
#[test]
fn crews_cross_water_with_population_and_identity_intact() {
    for (k, v) in [(']', 'ø'), ('[', 'ù')] {
        let (mut g, id) = facility(k, 0);
        assert!(!g.act(0, v, id));
        assert!(g.retrofit(0, id));
        run(&mut g, 80);
        assert!(g.act(0, v, id));
        run(&mut g, 100);
        let ship = g.units[0].id;
        let p = g.units[0].walk.pos;
        let w = g.workers.iter_mut().find(|w| w.side == 0).unwrap();
        w.walk = Walker::new(if k == '[' {
            Point(540., 530.)
        } else {
            Point(421., 298.)
        });
        w.job = Job::Idle;
        let passenger = w.id;
        let pop = g.population(0);
        assert!(!g.transfer(0, ship, &[passenger, passenger], None));
        assert!(g.transfer(0, ship, &[passenger], None), "{v} {p:?}");
        assert_eq!(g.population(0), pop);
        let mut g = reload(&g);
        assert!(!g.transfer(0, ship, &[], Some(Point(1100., 330.))));
        let dest = if k == '[' {
            Point(744., 201.)
        } else {
            Point(1020., 330.)
        };
        assert!(g.direct(ship, dest));
        run(&mut g, 5);
        let mut g = reload(&g);
        run(&mut g, 95);
        let landing = if k == '[' { Point(880., 210.) } else { dest };
        assert!(g.transfer(0, ship, &[], Some(landing)));
        assert!(
            g.workers
                .iter()
                .any(|w| w.id == passenger && w.walk.pos.distance(landing) < 16.)
        );
        assert_eq!(g.population(0), pop);
        assert!(g.transfer(0, ship, &[passenger], None));
        g.units.clear();
        g.sink_transports();
        assert!(g.freight.0.is_empty());
        assert_eq!(g.population(0).0, 4);
        reload(&g);
    }
}
#[test]
fn freight_requires_delivery_and_cannot_duplicate_stock() {
    let (mut g, id) = facility(']', 2);
    assert!(g.act(0, 'û', id));
    run(&mut g, 90);
    let craft = g.units[0].id;
    let pos = g.map.deposits[0];
    assert!(g.direct(craft, pos));
    run(&mut g, 60);
    g.nations[0].godmode = false;
    let r = g.map.resource(0);
    let bank = g.nations[0].balance(r);
    let stock = g.stock[0];
    assert!(g.transfer(0, craft, &[0], None));
    let amount = stock.min(100);
    assert_eq!(g.stock[0], stock - amount);
    assert_eq!(g.pending(0)[r as usize], amount);
    assert_eq!(g.nations[0].balance(r), bank);
    let mut g = reload(&g);
    assert!(!g.transfer(0, craft, &[0], None));
    assert!(g.direct(craft, Point(390., 330.)));
    run(&mut g, 100);
    assert!(g.transfer(0, craft, &[], Some(pos)));
    assert!(!g.transfer(0, craft, &[], Some(pos)));
    assert_eq!(g.nations[0].balance(r), bank + amount as i32);
    reload(&g);
}

#[test]
fn final_escorts_require_local_upgrades_and_defend_against_aircraft() {
    for (building, escort) in [('[', 'ü'), (']', 'ý')] {
        let (mut g, id) = facility(building, 2);
        assert!(!g.act(0, escort, id));
        assert!(g.retrofit(0, id));
        run(&mut g, 80);
        assert!(g.act(0, escort, id));
        run(&mut g, 180);
        let mut g = reload(&g);
        assert!(g.units.iter().any(|u| u.side == 0 && u.kind == escort));
        assert!(vehicles::can_hit(escort, 'ô'));
        assert!(vehicles::can_hit(escort, 'ò'));
        g.time = u32::MAX;
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    }
}

#[test]
fn embarked_citizens_cannot_trigger_free_recruitment() {
    let (mut g, id) = facility(']', 1);
    assert!(g.act(0, 'ø', id));
    run(&mut g, 100);
    let u = &g.units[0];
    let ship = u.id;
    let crew: Vec<_> = g
        .workers
        .iter_mut()
        .filter(|w| w.side == 0)
        .map(|w| {
            w.walk = Walker::new(u.walk.pos);
            w.job = Job::Idle;
            w.id
        })
        .collect();
    assert!(g.transfer(0, ship, &crew, None));
    let mut g = reload(&g);
    g.nations[0].godmode = false;
    g.nations[0].food = 0;
    let camp = g.sites[0].id;
    assert!(!g.act(0, 'c', camp));
    g.freight.0[0].civilians[0].kit = true;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    g.freight.0[0].civilians[0].kit = false;
    g.units.clear();
    g.sink_transports();
    assert!(g.act(0, 'c', camp));
}

#[test]
fn last_freight_pickup_releases_gatherers_before_saving() {
    let (mut g, id) = facility(']', 2);
    assert!(g.act(0, 'û', id));
    run(&mut g, 100);
    let craft = g.units[0].id;
    let pos = g.map.deposits[0];
    assert!(g.direct(craft, pos));
    run(&mut g, 60);
    let worker = g.workers[0].id;
    g.issue(&[worker], pos);
    assert_eq!(g.workers[0].job, Job::Gather(0));
    g.stock[0] = 4;
    assert!(g.transfer(0, craft, &[0], None));
    assert_ne!(g.workers[0].job, Job::Gather(0));
    reload(&g);
}

#[test]
fn refueling_restores_a_hovering_transport_to_its_station() {
    let (mut g, id) = facility(']', 1);
    assert!(g.act(0, 'ø', id));
    run(&mut g, 100);
    let craft = g.units[0].id;
    let hover = Point(730., 330.);
    assert!(g.direct(craft, hover));
    run(&mut g, 32);
    assert_eq!(g.units[0].walk.pos, hover);
    g.units[0].service.flight.as_mut().unwrap().fuel = 601;
    run(&mut g, 1);
    assert!(g.units[0].service.flight.as_ref().unwrap().returning);
    let mut g = reload(&g);
    run(&mut g, 60);
    assert_eq!(g.units[0].walk.pos, hover);
    assert!(g.units[0].walk.route.is_empty());
}
