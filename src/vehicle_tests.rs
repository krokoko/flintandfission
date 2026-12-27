use super::*;

fn run(g: &mut Game, n: u32) {
    for _ in 0..n {
        g.step_with(|_| {});
    }
}
fn base(g: &mut Game, k: char, p: Point) -> u32 {
    let crew = g
        .workers
        .iter()
        .filter(|w| w.side == 0)
        .map(|w| w.id)
        .collect::<Vec<_>>();
    assert!(g.start(0, k, &crew, p));
    run(g, 230);
    g.sites
        .iter()
        .find(|b| b.kind == k && b.ready())
        .unwrap()
        .id
}
#[test]
fn dock_requires_shore_and_ships_remain_on_water_after_reload() {
    let mut g = Game::new(3);
    let coast = Point(540., 530.);
    assert!(!g.placeable(0, '[', coast));
    assert!(g.opening_epoch(7));
    assert!(!g.placeable(0, '[', Point(390., 330.)));
    assert!(!g.placeable(0, ']', Point(390., 330.)));
    let id = base(&mut g, '[', coast);
    assert!(!g.rally(0, id, Some(coast)));
    assert!(g.rally(0, id, Some(Point(720., 80.))));
    assert!(g.act(0, 'ò', id));
    assert!(!g.act(0, 'ô', id));
    run(&mut g, 139);
    assert!(g.units.is_empty());
    run(&mut g, 11);
    let ship = g.units[0].id;
    assert!(!g.direct(ship, Point(390., 330.)));
    g.reroute();
    for _ in 0..9 {
        g = Game::load_json(g.save_json().as_bytes()).unwrap();
        run(&mut g, 10);
    }
    assert_eq!(g.units[0].walk.pos, Point(720., 80.));
    assert!(g.retrofit(0, id));
    run(&mut g, 80);
    assert!(g.act(0, 'ó', id));
    run(&mut g, 90);
    assert_eq!(g.units[1].kind, 'ó');
    g.units[0].walk.pos = coast;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}
#[test]
fn aircraft_cross_fords_without_a_bridge_and_intercept_bombers() {
    let mut g = Game::new(7);
    assert!(g.opening_epoch(10));
    let id = base(&mut g, ']', Point(390., 330.));
    for k in ['ô', 'õ'] {
        assert!(g.act(0, k, id));
    }
    run(&mut g, 340);
    let fighter = g.units[0].id;
    assert!(g.direct(fighter, Point(720., 230.)));
    run(&mut g, 32);
    g = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert!(g.units[0].walk.pos.distance(Point(720., 230.)) < 100.);
    assert!(g.units[0].service.flight.as_ref().unwrap().circling);
    assert!(g.direct(fighter, Point(980., 330.)));
    run(&mut g, 31);
    assert!(g.units[0].walk.pos.distance(Point(980., 330.)) < 105.);
    g.units[1].side = 1;
    g.units[1].walk.pos = g.units[0].walk.pos;
    let hp = g.units[0].hp;
    g.battle();
    assert_eq!(g.units[0].hp, hp);
    assert!(g.units[1].hp < g.units[1].max_hp);
    assert!(!can_hit('n', 'ô'));
    assert!(can_hit('t', 'ô'));
}
#[test]
fn ocean_routes_clear_islands_and_cannot_jump_to_a_lake() {
    let map = map::Battlefield::create(
        Some(43),
        1,
        2,
        map::Terrain {
            ocean: 1,
            islands: 2,
            ..Default::default()
        },
        false,
    );
    let Point(x, y) = map.islands[0];
    let a = Point(x - 100., y + 130.);
    let b = Point(x + 100., y + 130.);
    let mut w = Walker::new(a);
    w.route = map.course('ò', a, b).unwrap();
    assert!(w.route.len() > 1);
    while !w.route.is_empty() {
        w.advance(3.);
        assert_eq!(map.basin(w.pos), Some(1));
    }
    assert_eq!(w.pos, b);
    let lake = map.lakes[0];
    assert!(map.shoals().contains(&lake));
    assert!(map.shoals().iter().any(|&p| map.basin(p) == Some(1)));
    assert!(map.course('ò', a, lake).is_none());
    assert!(map.course('ò', lake, Point(lake.0 + 30., lake.1)).is_some());
}

#[test]
fn rival_builds_and_fields_both_branches() {
    let mut g = Game::new(7);
    assert!(g.opening_epoch(10));
    g.nations[1].food = 4000;
    g.nations[1].timber = 4000;
    g.set_truce(0, 1, true);
    for _ in 0..2200 {
        g.step();
    }
    for k in ['[', ']'] {
        assert!(
            g.sites
                .iter()
                .any(|b| b.side == 1 && b.kind == k && b.ready()),
            "{k}: {:?}",
            g.sites.iter().map(|b| b.kind).collect::<Vec<_>>()
        );
    }
    for k in ['ò', 'õ'] {
        assert!(
            g.units.iter().any(|u| u.side == 1 && u.kind == k),
            "{k}: {:?}",
            g.units.iter().map(|u| u.kind).collect::<Vec<_>>()
        );
    }
    g.naval_orders(1, None);
    assert!(
        g.units
            .iter()
            .any(|u| u.side == 1 && ship(u.kind) && !u.walk.route.is_empty())
    );
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
}

#[test]
fn vehicle_research_and_target_rules_follow_the_catalog() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(7));
    g.nations[0].food = 1000;
    g.nations[0].timber = 1000;
    let center = base(&mut g, 'Z', Point(390., 330.));
    assert!(!g.invest(0, center, 'õ'));
    g.nations[0].age = 10;
    for k in epochs::BASES.iter().flat_map(|b| b.recruits.chars()) {
        assert!(vehicle(k));
        assert_eq!(producer(k), Some(if ship(k) { '[' } else { ']' }));
        if k == FISHER {
            assert!(!g.invest(0, center, k));
            continue;
        }
        assert!(g.invest(0, center, k));
        run(&mut g, 120);
        assert_eq!(g.nations[0].program.attack(k), 1);
    }
    assert!(epochs::siege('ó'));
    assert!(can_hit('ò', 'ô'));
    assert!(!can_hit('ô', 'v'));
    assert!(can_hit('ô', 'ò'));
    assert!(can_hit('õ', 'v'));
    assert!(!can_hit('õ', 'ô'));
}

fn sortie() -> Game {
    let mut g = Game::new(7);
    assert!(g.opening_epoch(10));
    let id = base(&mut g, ']', Point(390., 330.));
    assert!(g.act(0, 'ô', id));
    run(&mut g, 141);
    g
}

#[test]
fn flight_never_parks_on_hold_or_during_interception() {
    let mut g = sortie();
    let id = g.units[0].id;
    for mode in ['h', 'f'] {
        let center = g.units[0].walk.pos;
        assert_eq!(g.maneuver(&[id], mode, center, 0), 1);
        for _ in 0..90 {
            let p = g.units[0].walk.pos;
            g.march();
            let q = g.units[0].walk.pos;
            assert!(p.distance(q) > 1.);
            assert!(q.distance(center) < 110.);
        }
    }
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    run(&mut copy, 40);
    run(&mut g, 40);
    assert_eq!(copy.save_json(), g.save_json());
    g.units[0].service.flight.as_mut().unwrap().fuel = aviation::TANK + 1;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn moving_carrier_refuels_and_redirects_after_loss() {
    let mut g = sortie();
    let dock = base(&mut g, '[', Point(540., 530.));
    g.nations[0].food = 500;
    g.nations[0].timber = 500;
    assert!(g.act(0, aviation::CARRIER, dock));
    run(&mut g, 279);
    assert_eq!(g.units.len(), 1);
    run(&mut g, 1);
    let ship = g.units[1].id;
    assert!(g.direct(ship, Point(720., 80.)));
    let deck = g.units[1].walk.pos;
    let plane = g.units[0].id;
    let mission = Point(930., 190.);
    g.units[0].walk.pos = Point(deck.0 + 155., deck.1);
    assert!(g.direct(plane, mission));
    g.units[0].service.flight.as_mut().unwrap().fuel = 601;
    g.march();
    assert_eq!(g.units[0].walk.route.front(), Some(&deck));
    let mut lost = Game::load_json(g.save_json().as_bytes()).unwrap();
    lost.units.pop();
    lost.march();
    assert_eq!(lost.units[0].walk.route.front(), Some(&Point(390., 330.)));
    for _ in 0..24 {
        let pos = g.units[1].walk.pos;
        g.march();
        if g.units[0].service.flight.as_ref().unwrap().fuel == aviation::TANK {
            assert_eq!(g.units[0].walk.pos, pos);
            assert_ne!(pos, deck);
            assert_eq!(g.units[0].walk.route.front(), Some(&mission));
            return;
        }
    }
    panic!("missed moving deck")
}

#[test]
fn runway_diversion_survives_retargeting_and_fuel_loss_is_final() {
    let mut g = sortie();
    let plane = g.units[0].id;
    g.units[0].walk.pos = Point(1120., 330.);
    g.units[0].service.flight.as_mut().unwrap().fuel = 601;
    g.march();
    assert!(g.units[0].service.flight.as_ref().unwrap().returning);
    let revised = Point(700., 150.);
    assert!(g.direct(plane, revised));
    run(&mut g, 50);
    assert!(g.units[0].service.flight.as_ref().unwrap().fuel > 2900);
    assert_eq!(g.units[0].walk.route.front(), Some(&revised));
    g.sites.retain(|b| b.kind != ']');
    g.units[0].service.flight.as_mut().unwrap().fuel = 2;
    g.march();
    assert!(g.units[0].service.flight.as_ref().unwrap().stranded);
    g.march();
    assert!(g.units.is_empty());
}

#[test]
fn reservations_use_the_whole_crew_and_deployment_never_counts_twice() {
    let mut g = Game::new(7);
    assert!(g.opening_epoch(10));
    let id = base(&mut g, ']', Point(390., 330.));
    assert_eq!(g.population(0), (5, 20));
    for k in ['ô', 'õ', 'ô'] {
        assert!(g.act(0, k, id));
        run(&mut g, 201);
    }
    assert_eq!(g.population(0), (18, 20));
    assert_eq!(g.population_for(0, true), (8, 20));
    assert_eq!(g.check(0, 'ô', id), Err("Build a House"));
    assert!(g.check_for(0, 'ô', id, true).is_ok());
    let p = (100..700)
        .step_by(20)
        .map(|x| Point(x as f32, 330.))
        .find(|&p| g.placeable(0, 'h', p))
        .unwrap();
    let home = base(&mut g, 'h', p);
    assert!(g.act(0, 'ô', id));
    assert_eq!(g.population(0), (22, 25));
    assert!(g.demolish(0, home));
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    run(&mut g, 141);
    assert_eq!(g.population(0), (22, 20));
    assert_eq!(g.units.len(), 4);
    for (k, cost) in [
        ('n', 1),
        ('Â', 2),
        ('É', 2),
        ('Å', 3),
        ('ö', 3),
        ('ò', 4),
        ('ó', 5),
        ('÷', 8),
    ] {
        assert_eq!(settlement::slots(k), cost);
    }
}

#[test]
fn fishing_needs_a_stationary_boat_and_a_working_dock() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(7));
    let dock = base(&mut g, '[', Point(540., 530.));
    assert!(g.act(0, FISHER, dock));
    run(&mut g, 110);
    let id = g.units[0].id;
    assert!(g.direct(id, g.map.shoals()[1]));
    run(&mut g, 65);
    assert!(g.units[0].service.fishing > 0);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    let food = g.nations[0].food;
    run(&mut g, 80);
    assert_eq!(g.nations[0].food, food + 8);
    assert!(g.direct(id, g.map.shoals()[2]));
    run(&mut g, 1);
    assert_eq!(g.units[0].service.fishing, 0);
    g.sites.retain(|b| b.id != dock);
    run(&mut g, 150);
    assert_eq!(g.nations[0].food, food + 8);
    assert!(!can_hit(FISHER, 'n'));
}

#[test]
fn naval_fire_reaches_shore_troops_and_aircraft_but_not_from_transports() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(10));
    g.nations[0].food = 600;
    g.nations[0].timber = 600;
    let id = base(&mut g, '[', Point(540., 530.));
    for _ in 0..2 {
        assert!(g.act(0, 'ò', id));
    }
    run(&mut g, 300);
    g.units[0].walk.pos = Point(720., 330.);
    g.units[1].walk.pos = Point(610., 330.);
    g.units[1].side = 1;
    g.time = 60;
    g.units[1].kind = 'n';
    let id = g.units[0].id;
    let coast = g.units[1].walk.pos;
    assert_eq!(g.field_order(&[id], coast, false), 0);
    assert!(g.direct(id, coast));
    assert_eq!(g.units[0].walk.route.back(), Some(&g.units[0].walk.pos));
    g.units[0].walk.pos = Point(720., 80.);
    assert!(g.direct(id, coast));
    let p = *g.units[0].walk.route.back().unwrap();
    assert!(g.map.basin(p) == Some(0) && p.distance(coast) <= combat::reach('ò'));
    g.units[0].walk.pos = Point(720., 330.);
    g.units[0].walk.route.clear();
    for target in ['n', 'õ'] {
        for kind in ['ò', 'ü', aviation::CARRIER, 'ó', 'ù', 'ú', FISHER] {
            g.units[0].kind = kind;
            g.units[0].hp = 100;
            g.units[1].kind = target;
            g.units[1].hp = 100;
            g.battle();
            assert_eq!(
                g.units[1].hp < 100,
                matches!(kind, 'ò' | 'ü' | aviation::CARRIER),
                "{kind} vs {target}"
            );
        }
    }
}

#[test]
fn two_boats_share_one_catch_and_pollution_halves_it() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(7));
    let dock = base(&mut g, '[', Point(540., 530.));
    for _ in 0..2 {
        assert!(g.act(0, FISHER, dock));
    }
    run(&mut g, 210);
    let spot = g.map.shoals()[1];
    for u in &mut g.units {
        u.walk = Walker::new(spot);
        u.service.fishing = 0;
    }
    assert_eq!(g.units.len(), 2);
    let food = g.nations[0].food;
    run(&mut g, 80);
    assert_eq!(g.nations[0].food, food + 8);
    g.water.pollution = 6;
    run(&mut g, 80);
    assert_eq!(g.nations[0].food, food + 12);
    g.units[0].service.fishing = HAUL + 1;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn ocean_docks_cannot_service_lake_fishing() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(7));
    let dock = base(&mut g, '[', Point(540., 530.));
    assert!(g.act(0, FISHER, dock));
    run(&mut g, 110);
    // Isolate access from route finding by placing a boat at each school.
    g.map = map::Battlefield::create(
        Some(43),
        1,
        2,
        map::Terrain {
            ocean: 1,
            islands: 2,
            ..Default::default()
        },
        false,
    );
    let sea = g
        .map
        .shoals()
        .into_iter()
        .find(|&p| g.map.basin(p) == Some(1) && p.1 == -110.)
        .unwrap();
    let lake = g.map.lakes[0];
    let at = g.sites.iter().position(|b| b.id == dock).unwrap();
    g.sites[at].pos = Point(sea.0, 60.);
    g.units[0].walk = Walker::new(sea);
    g.units[0].service.fishing = 0;
    let food = g.nations[0].food;
    for _ in 0..HAUL {
        g.fish();
    }
    assert_eq!(g.nations[0].food, food + 8);
    g.units[0].walk = Walker::new(lake);
    for _ in 0..HAUL {
        g.fish();
    }
    assert_eq!(g.nations[0].food, food + 8);
    g.sites[at].pos = Point(lake.0 + 165., lake.1);
    for _ in 0..HAUL {
        g.fish();
    }
    assert_eq!(g.nations[0].food, food + 16);
}

#[test]
fn focused_vehicle_orders_survive_a_mid_pursuit_save() {
    for (yard, unit, pos) in [(']', 'ô', Point(390., 330.)), ('[', 'ò', Point(540., 530.))] {
        let mut g = Game::new(3);
        assert!(g.opening_epoch(10));
        g.nations[0].food = 1000;
        g.nations[0].timber = 1000;
        let id = base(&mut g, yard, pos);
        for _ in 0..2 {
            assert!(g.act(0, unit, id));
        }
        run(&mut g, 300);
        g.units[1].side = 1;
        let attacker = g.units[0].id;
        let enemy = g.units[1].id;
        let p = Point(720., 80.);
        g.units[1].walk.pos = p;
        g.units[1].walk.route.clear();
        g.units[1].flight_order();
        assert!(Game::load_json(g.save_json().as_bytes()).is_some());
        assert_eq!(g.maneuver(&[attacker], 'a', p, enemy), 1);
        g.march();
        let mut copy = Game::load_json(g.save_json().as_bytes()).expect("active target must load");
        assert_eq!(copy.units[0].service.orders.follow, Some(enemy));
        run(&mut g, 12);
        run(&mut copy, 12);
        assert!(g.save_json() == copy.save_json());
    }
}
