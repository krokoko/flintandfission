use super::*;

fn opening(age: usize) -> Game {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(age));
    g.nations[0].godmode = true;
    g
}
fn add(g: &mut Game, k: char, p: Point) -> u32 {
    let id = g.id();
    let mut b = Site::foundation(0, k, id, p);
    b.work = 100;
    g.sites.push(b);
    id
}
fn reload(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("live grid save")
}
fn run(g: &mut Game, n: usize) {
    for _ in 0..n {
        g.step_with(|_| {});
    }
}

#[test]
fn all_power_tiers_gate_epochs_preserve_health_and_round_trip() {
    for k in SOURCES.chars().chain(NETWORK.chars()) {
        let tiers = path(k);
        let mut g = opening(13);
        g.nations[0].program.discover(unit_research::FISSION);
        assert_eq!(name(k), tiers[0].name);
        assert!(BUILD.contains(k));
        assert_eq!(epochs::era(k), tiers[0].age);
        g.nations[0].age = tiers[0].age - 1;
        assert!(g.check(0, k, 0).is_err());
        g.nations[0].age = 13;
        if k == ANTIMATTER {
            add(&mut g, FUSION, Point(270., 185.));
            g.sites.last_mut().unwrap().finish_upgrade();
        }
        let p = if k == HYDRO {
            Point(540., 530.)
        } else {
            Point(390., 330.)
        };
        assert!(g.start(0, k, &[1, 2, 3, 4, 5], p), "{k}");
        run(&mut g, 230);
        let id = g.sites.last().unwrap().id;
        assert!(g.sites.last().unwrap().operating(), "{k}");
        g = reload(&g);
        for next in &tiers[1..] {
            let current = g.sites.last().unwrap();
            let mut early = Game::new(5);
            early.nations[0].age = next.age - 1;
            assert!(current.upgrade_gate(&early.nations[0]).is_some());
            assert!(g.retrofit(0, id));
            g = reload(&g);
            assert!(g.cancel_work(0, id));
            assert!(g.retrofit(0, id));
            run(&mut g, 80);
            g = reload(&g);
            let b = g.sites.last().unwrap();
            assert_eq!(b.title(), next.name);
            assert_eq!(b.hp(&g), b.hp_at(g.nations[b.side].age));
        }
        assert!(!g.retrofit(0, id));
    }
}
#[test]
fn solar_preserves_fractional_charge_and_stops_at_night() {
    let mut g = opening(12);
    add(&mut g, SOLAR, Point(390., 330.));
    for _ in 0..49 {
        g.time += 1;
        g.generate_energy();
    }
    assert_eq!(g.nations[0].ledger.stored(), 98);
    let mut g = reload(&g);
    g.generate_energy();
    assert_eq!(g.nations[0].ledger.energy, 1);
    g.time = 160;
    g.generate_energy();
    assert_eq!(g.nations[0].ledger.stored(), 100);
    g.time = 240;
    let b = g.sites.last_mut().unwrap();
    b.finish_upgrade();
    b.finish_upgrade();
    assert_eq!(
        g.generation_at(g.sites.last().unwrap(), 0) * 5,
        path(unit_research::FISSION)[0].output
    );
    assert_eq!(g.nations[1].ledger.stored(), 0);
}
#[test]
fn reserve_capacity_and_startup_cost_are_real() {
    let mut g = opening(13);
    g.nations[0].godmode = false;
    assert!(!g.placeable(0, HYDRO, Point(390., 330.)));
    assert!(!g.placeable(0, FUSION, Point(390., 330.)));
    g.nations[0].program.discover(unit_research::FISSION);
    assert!(!g.placeable(0, FUSION, Point(390., 330.)));
    g.nations[0].ledger.energy = 50;
    assert!(g.start(0, FUSION, &[1, 2, 3, 4, 5], Point(390., 330.)));
    assert_eq!(g.nations[0].ledger.energy, 0);
    run(&mut g, 230);
    g.nations[0].ledger.energy = 300;
    g.generate_energy();
    assert_eq!(g.nations[0].ledger.energy, 300);
    let id = add(&mut g, BATTERY, Point(270., 185.));
    g.generate_energy();
    assert_eq!(g.nations[0].ledger.energy, 304);
    assert!(g.demolish(0, id));
    g.generate_energy();
    assert_eq!(g.nations[0].ledger.energy, 304);
}
#[test]
fn relay_failure_reroutes_and_disconnects_without_copying_charge() {
    let mut g = opening(13);
    let p = Point(390., 330.);
    add(&mut g, WIND, p);
    let first = add(&mut g, LINE, Point(530., 290.));
    let second = add(&mut g, LINE, Point(530., 380.));
    let shield = add(&mut g, SHIELD, Point(640., 330.));
    g.nations[0].ledger.energy = 5;
    for pole in [first, second] {
        assert!(g.dispatch_power(&BTreeSet::new()).contains(&shield));
        assert!(g.demolish(0, pole));
    }
    assert!(!g.dispatch_power(&BTreeSet::new()).contains(&shield));
    assert_eq!(g.nations[0].ledger.stored(), 250);
}
#[test]
fn line_reserves_all_poles_and_builds_in_order() {
    let mut g = opening(10);
    let plan = g.line_plan(0, Point(390., 330.), Point(250., 190.));
    assert!(plan.valid);
    assert_eq!((plan.points.len(), plan.timber), (3, 30));
    assert!(g.build_run(0, &[1, 2, 3, 4, 5], LINE, plan));
    let mut g = reload(&g);
    run(&mut g, 400);
    assert_eq!(
        g.sites
            .iter()
            .filter(|s| s.kind == LINE && s.operating())
            .count(),
        3
    );
    reload(&g);
}

#[test]
fn active_defenses_take_priority_over_factory_acceleration() {
    let mut g = opening(13);
    let home = g.sites[0].pos;
    let shield = add(&mut g, SHIELD, Point(home.0 + 120., home.1));
    let laser = add(&mut g, LASER, Point(home.0, home.1 + 120.));
    let factory = add(&mut g, FACTORY, Point(home.0 - 120., home.1));
    assert!(g.act(0, 'c', g.sites[0].id));
    let before = g.sites[0].queue[0].remaining;
    g.nations[0].ledger.energy = 2;
    assert_eq!(
        g.dispatch_power(&BTreeSet::from([laser])),
        BTreeSet::from([shield, laser])
    );
    assert_eq!(g.sites[0].queue[0].remaining, before);
    assert_eq!(g.nations[0].ledger.stored(), 0);
    g.nations[0].ledger.energy = 2;
    assert_eq!(
        g.dispatch_power(&BTreeSet::new()),
        BTreeSet::from([shield, factory])
    );
    assert_eq!(g.sites[0].queue[0].remaining, before - 5);
    assert_eq!(g.nations[0].ledger.stored(), 25);
    g.nations[0].program.discover(education::AI);
    g.nations[0].ledger.energy = 2;
    g.dispatch_power(&BTreeSet::new());
    assert_eq!(g.sites[0].queue[0].remaining, before - 5 - 7);
}

#[test]
fn satellite_passes_charge_once_expand_and_expire() {
    let mut g = opening(12);
    g.nations[0].godmode = false;
    let id = add(&mut g, orbit::STATION, Point(390., 330.));
    let p = g.sites[1].pos;
    assert!(g.check(0, orbit::STATION, 0).is_err());
    assert!(!g.sight(0).sees(p));
    assert!(!g.launch_orbital(0, id, false, p));
    g.nations[0].ledger.energy = 400;
    assert!(!g.launch_orbital(1, id, false, p));
    assert!(!g.launch_orbital(0, id, true, p));
    assert!(!g.launch_orbital(0, id, false, Point(f32::NAN, 0.)));
    assert!(g.launch_orbital(0, id, false, p));
    assert!(g.sight(0).sees(p));
    assert!(!g.launch_orbital(0, id, false, p));
    assert_eq!(g.nations[0].ledger.energy, 300);
    let mut g = reload(&g);
    g.sites.last_mut().unwrap().finish_upgrade();
    assert!(g.launch_orbital(0, id, false, p));
    assert!(!g.launch_orbital(0, id, false, p));
    assert_eq!(g.nations[0].ledger.energy, 200);
    assert_eq!(g.nations[0].orbit.passes[1].radius, 510.);
    run(&mut g, 900);
    assert_eq!(g.nations[0].orbit.passes.len(), 1);
    assert!(g.sight(0).sees(p));
    run(&mut g, 900);
    assert!(!g.sight(0).sees(p));
}

#[test]
fn zenith_survives_station_loss_fires_once_and_cannot_skip_recharge() {
    let mut g = opening(13);
    let p = Point(490., 330.);
    let id = add(&mut g, orbit::STATION, Point(390., 330.));
    for _ in 0..2 {
        g.sites.last_mut().unwrap().finish_upgrade();
    }
    g.nations[0].godmode = false;
    g.nations[0].ledger.energy = 999;
    assert!(!g.launch_orbital(0, id, true, p));
    g.nations[0].ledger.energy = 2000;
    assert!(g.launch_orbital(0, id, true, p));
    assert!(!g.launch_orbital(0, id, true, p));
    assert_eq!(g.nations[0].ledger.energy, 1000);
    let mut g = reload(&g);
    run(&mut g, 79);
    assert!(g.sites.iter().any(|b| b.id == id));
    let victim = g.workers.iter_mut().find(|w| w.side == 1).unwrap();
    victim.walk = Walker::new(p);
    let worker = victim.id;
    let edge = add(&mut g, 'h', Point(p.0 + orbit::BLAST, p.1));
    let safe = add(&mut g, 'h', Point(p.0 + orbit::BLAST + 1., p.1));
    run(&mut g, 1);
    assert!(!g.sites.iter().any(|b| b.id == id || b.id == edge));
    assert!(g.sites.iter().any(|b| b.id == safe));
    assert!(!g.workers.iter().any(|w| w.id == worker));
    let replacement = add(&mut g, orbit::STATION, Point(390., 330.));
    for _ in 0..2 {
        g.sites.last_mut().unwrap().finish_upgrade();
    }
    run(&mut g, 10);
    assert!(g.sites.iter().any(|b| b.id == replacement));
    assert!(!g.launch_orbital(0, replacement, true, p));
    g.time = orbit::RECHARGE - 1;
    assert!(!g.launch_orbital(0, replacement, true, p));
    run(&mut g, 10);
    g.nations[0].ledger.energy = 1000;
    assert!(g.launch_orbital(0, replacement, true, p));
    g.nations[0].orbit.strike.as_mut().unwrap().impact += 1;
    assert!(!g.valid_orbits());
}

#[test]
fn zenith_requires_a_full_charge_even_with_free_construction() {
    let mut g = opening(13);
    let id = add(&mut g, orbit::STATION, Point(390., 330.));
    for _ in 0..2 {
        g.sites.last_mut().unwrap().finish_upgrade();
    }
    let target = Point(490., 330.);
    for energy in [0, orbit::LASER_COST - 1] {
        g.nations[0].ledger.energy = energy;
        assert_eq!(
            g.orbital_gate(0, g.sites.last().unwrap(), true, &g.network(0)),
            Err("Insufficient energy")
        );
        assert!(!g.launch_orbital(0, id, true, target));
        assert_eq!(g.nations[0].ledger.energy, energy);
        assert!(g.nations[0].orbit.strike.is_none());
    }
    g.nations[0].ledger.energy = orbit::LASER_COST;
    assert!(g.launch_orbital(0, id, true, target));
    assert_eq!(g.nations[0].ledger.energy, 0);
}
