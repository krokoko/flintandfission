use super::*;
const SITE: Point = Point(390., 330.);
fn seconds(g: &mut Game, n: usize) {
    for _ in 0..n {
        g.tick()
    }
}
#[test]
fn opening_and_training_rules() {
    let mut g = Game::new(1);
    assert_eq!(g.population(0), (5, 10));
    assert_eq!(g.sites.len(), 2);
    assert!(g.units.is_empty());
    for k in ['n', 's', 'r', 'i', 'k', 'u', 'e'] {
        assert!(!g.order(k))
    }
    assert!(g.order('c'));
    assert!(g.order('d'));
    assert_eq!(g.population(0), (7, 10));
    assert!(!g.act(0, 'd', 12));
    assert!(!g.act(0, 'n', 11));
    assert!(!g.start(0, 'b', &[], SITE));
    assert!(!g.start(0, 'b', &[6], SITE));
    assert_eq!(g.nations[0].timber, 110);
}
#[test]
fn arrival_pause_reassign_and_resume() {
    let mut g = Game::new(3);
    assert!(g.start(0, 'b', &[1], SITE));
    assert!(!g.order('n'));
    g.tick();
    assert_eq!(g.sites[2].work, 0);
    seconds(&mut g, 4);
    let work = g.sites[2].work;
    assert!(work > 0 && work < 50);
    assert_eq!(g.issue(&[1], RESOURCES[0]), 1);
    seconds(&mut g, 10);
    assert_eq!(g.sites[2].work, work);
    assert!(g.nations[0].food > 75);
    assert_eq!(g.issue(&[2, 3, 4, 5], SITE), 4);
    seconds(&mut g, 2);
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    for game in [&mut g, &mut copy] {
        seconds(game, 5);
        assert!(game.sites[2].ready());
        assert!(game.order('n'));
        assert!(game.order('s'));
        assert!(game.order('r'));
        seconds(game, 13);
    }
    assert_eq!(g.save_json(), copy.save_json());
    let ids: Vec<_> = g
        .units
        .iter()
        .filter(|u| u.side == 0)
        .map(|u| u.id)
        .collect();
    assert_eq!(g.issue(&ids, Point(1130., 330.)), 3);
    assert!(
        g.units
            .iter()
            .filter(|u| u.side == 0)
            .all(|u| u.walk.route.back() == Some(&KEEPS[1]))
    );
}
#[test]
fn construction_needs_reachable_ground_and_payment() {
    let mut g = Game::new(1);
    for p in [
        KEEPS[0],
        RESOURCES[1],
        Point(720., 330.),
        Point(1100., 330.),
        g.workers[0].walk.pos,
    ] {
        assert!(!g.start(0, 'b', &[1], p))
    }
    assert!(g.start(0, 'f', &[1, 2], Point(480., 330.)));
    seconds(&mut g, 12);
    assert!(g.sites[2].ready());
    assert_eq!(g.issue(&[1], Point(480., 330.)), 1);
    assert_eq!(g.issue(&[2], RESOURCES[2]), 1);
    seconds(&mut g, 17);
    assert!(g.nations[0].food > 75 && g.nations[0].timber > 90);
    g.nations[0].timber = 0;
    assert!(!g.start(0, 'b', &[1], SITE));
}

fn town_ready_for_copper() -> (Game, u32) {
    let mut g = Game::new(0);
    g.set_truce(0, 1, true);
    g.set_difficulty(0);
    g.nations[0].timber = 500;
    g.nations[0].food = 500;
    for k in ['t', 'm', 'y', '5', '7'] {
        assert!(!g.order(k));
    }
    for k in ['h', 'b', 'v'] {
        assert!(g.order(k), "{k} {}", g.status());
        seconds(&mut g, 18)
    }
    assert_eq!(g.era(), "Prehistoric Age");
    assert!(!g.order('e'));
    assert!(g.order('u'));
    assert!(!g.order('u'));
    assert!(!g.order('e'));
    assert!(g.order('Z'));
    seconds(&mut g, 22);
    let center = g
        .sites
        .iter()
        .find(|b| b.side == 0 && b.kind == 'Z')
        .unwrap()
        .id;
    assert!(g.invest(0, center, 'n'));
    seconds(&mut g, 12);
    (g, center)
}

fn advance_to_copper(mut g: Game) -> Game {
    let before = g.nations[0].timber;
    g.nations[0].food = 79;
    assert!(!g.order('e'));
    assert_eq!(g.nations[0].timber, before);
    g.nations[0].food = 500;
    assert!(g.order('e'));
    assert_eq!(g.nations[0].food, 300);
    assert!(!g.order('e'));
    assert_eq!(g.nations[0].food, 300);
    g.step();
    g = Game::load_json(g.save_json().as_bytes()).unwrap();
    for _ in 1..449 {
        g.step();
    }
    assert_eq!(g.era(), "Prehistoric Age");
    g.step();
    assert_eq!(g.era(), "Copper Age");
    g
}
#[test]
fn town_and_epoch_are_separate_paid_decisions() {
    let (town, center) = town_ready_for_copper();
    let mut g = advance_to_copper(town);
    for k in ['m', 't'] {
        assert!(g.order(k));
        seconds(&mut g, 20);
    }
    assert!(g.invest(0, center, 'r'));
    seconds(&mut g, 12);
    assert!(g.invest(0, center, discoveries::ALLOY));
    seconds(&mut g, 12);
    g.nations[0].food = 600;
    g.nations[0].timber = 600;
    assert!(g.order('u'));
    assert!(g.order('e'));
    assert!(!g.order('e'));
    assert_eq!((g.nations[0].food, g.nations[0].timber), (185, 300));
    seconds(&mut g, 74);
    assert_eq!(g.era(), "Copper Age");
    seconds(&mut g, 1);
    assert_eq!(g.era(), "Bronze Age");
    assert!(g.order('i'));
    assert!(!g.order('k'));
    assert!(g.invest(0, center, discoveries::TRADITION));
    seconds(&mut g, 12);
    assert!(g.order('k'));
    assert!(g.order('r'));
    assert!(g.status().contains("Capitol"));
    assert!(!g.lane(0).is_empty());
}
#[test]
fn opponent_builds_first_and_never_interrupts_for_drafts() {
    for level in 0..3 {
        let mut g = Game::new(7);
        g.set_difficulty(level);
        g.tick();
        assert!(!g.has(1, 'b'));
        assert!(g.units.is_empty());
        seconds(&mut g, 75);
        assert!(g.has(1, 'b'));
        assert_eq!(g.time, 76);
        assert_eq!(g.nations[0].age, 0);
        seconds(&mut g, 180);
        assert_eq!(g.result(), Some("Defeat"));
        assert!(!g.order('c'));
        g.nations[1].keep = 0;
        assert_eq!(g.result(), Some("Draw"));
    }
}
#[test]
fn forged_save_and_population_overflow_are_rejected() {
    let mut g = Game::new(1);
    for _ in 0..5 {
        assert!(g.order('d'))
    }
    g.nations[0].food = 75;
    assert!(!g.order('c'));
    assert!(Game::load_json(g.save_json().replace("\"age\":0", "\"age\":14").as_bytes()).is_none());
}

#[test]
fn extra_builders_reduce_elapsed_time_without_extra_payment() {
    let finish = |ids: &[u32]| {
        let mut g = Game::new(0);
        assert!(g.start(0, 'b', ids, SITE));
        for t in 1..=200 {
            g.step();
            if g.has(0, 'b') {
                assert_eq!(g.nations[0].timber, 75);
                return t;
            }
        }
        panic!("construction stalled");
    };
    assert!(finish(&[1, 2, 3]) < finish(&[1]));
}
#[test]
fn scout_cannot_replace_a_barracks() {
    let mut g = Game::new(0);
    assert!(g.order('d'));
    seconds(&mut g, 3);
    assert!(g.direct(g.units[0].id, KEEPS[1]));
    seconds(&mut g, 20);
    assert_eq!(g.nations[1].keep, 100);
    assert!(g.units[0].walk.pos.distance(KEEPS[1]) >= 74.);
}
#[test]
fn support_units_and_defense_have_distinct_effects() {
    let mut g = Game::new(0);
    g.nations[0].age = 1;
    g.nations[0].timber = 200;
    g.nations[0].food = 200;
    for k in ['m', 't', 'b'] {
        assert!(g.order(k));
        seconds(&mut g, 14)
    }
    g.nations[0].program.discover(discoveries::TRADITION);
    for k in ['n', 'i', 'k', 'r'] {
        assert!(g.order(k))
    }
    for _ in 0..130 {
        g.produce()
    }
    let tower = g
        .sites
        .iter()
        .find(|b| b.kind == 't' && b.side == 0)
        .unwrap()
        .pos;
    g.units.retain(|u| u.side == 0);
    for u in &mut g.units {
        u.walk.pos = tower;
    }
    g.units.sort_by_key(|u| u.id);
    let fighter = g.units.iter().position(|u| u.kind == 'n').unwrap();
    g.units[fighter].hp = 2;
    g.units.push(Squad {
        trained_age: None,
        service: Default::default(),
        side: 1,
        kind: 'n',
        id: 999,
        lane: 0,
        hp: 10,
        max_hp: 10,
        walk: Walker::new(tower),
    });
    g.time = 44;
    g.battle();
    assert_eq!(g.units[fighter].hp, 1);
    assert_eq!(g.units.last().unwrap().hp, 4);
}

#[test]
fn illegal_redirect_preserves_march_and_formation_stays_on_bank() {
    let mut g = Game::new(1);
    assert!(g.order('b'));
    seconds(&mut g, 8);
    assert!(g.order('n'));
    assert!(g.order('s'));
    seconds(&mut g, 8);
    let ids = [g.units[0].id, g.units[1].id];
    let route = g.units[0].walk.route.clone();
    assert!(!g.direct(ids[0], Point(720., 330.)));
    assert_eq!(route, g.units[0].walk.route);
    let issued = g.orders.0;
    assert_eq!(g.issue(&ids, Point(460., 330.)), 2);
    assert_eq!(g.orders.0, issued + 2);
    assert_ne!(g.units[0].walk.route.back(), g.units[1].walk.route.back());
}
#[test]
fn delivery_survives_reload_and_redirect() {
    let mut g = Game::new(1);
    assert_eq!(g.issue(&[1, 1], RESOURCES[0]), 1);
    seconds(&mut g, 4);
    assert_eq!(g.stock[0], 300 - LOAD);
    assert_eq!(g.nations[0].food, 75);
    let dest = Point(1000., 250.);
    assert_eq!(g.issue(&[1], dest), 1);
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    for game in [&mut g, &mut copy] {
        seconds(game, 5);
        assert_eq!(game.nations[0].food, 75 + LOAD as i32);
        assert_eq!(game.workers[0].walk.route.back(), Some(&dest));
        seconds(game, 30);
        assert_eq!(game.workers[0].walk.pos, dest);
        assert_eq!(game.nations[0].food, 91);
    }
    assert_eq!(g.save_json(), copy.save_json());
}
#[test]
fn last_partial_load_frees_ground_and_pays_once() {
    for count in [1, 3] {
        let mut g = Game::new(1);
        g.stock[0] = 21;
        g.stock[1] = 0; // No second nearby berry patch.
        assert!(!g.placeable(0, 'h', RESOURCES[0]));
        assert_eq!(g.issue(&[1, 2, 3][..count], RESOURCES[0]), count);
        seconds(&mut g, 25);
        assert_eq!(g.stock[0], 0);
        assert_eq!(g.nations[0].food, 96);
        assert!(
            g.workers[..count]
                .iter()
                .all(|w| w.job == Job::Idle && w.cargo.is_none())
        );
        assert!(g.start(0, 'h', &[1], RESOURCES[0]));
    }
}
#[test]
fn foreign_bank_outpost_trains_and_receives_supplies() {
    let mut g = Game::new(1);
    let p = Point(1000., 100.);
    assert!(g.start(0, 'v', &[1, 2], p));
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    seconds(&mut g, 32);
    assert!(g.sites[2].ready());
    assert!(g.act(0, 'c', g.sites[2].id));
    let food = g.nations[0].food;
    assert_eq!(g.issue(&[1], node(4)), 1);
    seconds(&mut g, 10);
    assert!(g.nations[0].food > food);
    assert!(
        g.workers
            .iter()
            .any(|w| w.side == 0 && w.id > 10 && w.walk.pos.bank() == Some(1))
    );
}
#[test]
fn settlement_upgrade_keeps_identity_and_missing_health() {
    let mut g = Game::new(1);
    let id = g.sites[0].id;
    assert!(g.order('h'));
    seconds(&mut g, 9);
    g.nations[0].keep = 43;
    assert!(g.act(0, 'u', id));
    assert_eq!(g.nations[0].keep, 53);
    assert_eq!(g.sites[0].id, id);
    assert_eq!(g.population(0), (5, 20));
}
#[test]
fn simultaneous_sieges_can_end_in_a_draw() {
    let mut g = Game::new(1);
    for side in 0..2 {
        g.nations[side].keep = 8;
        let id = g.id();
        g.units.push(Squad {
            trained_age: None,
            service: Default::default(),
            side,
            id,
            kind: 'n',
            lane: 0,
            hp: 6,
            max_hp: 6,
            walk: Walker::new(KEEPS[1 - side]),
        });
    }
    g.tick();
    assert_eq!(g.nations[0].keep, 5);
    seconds(&mut g, 2);
    assert_eq!(g.result(), Some("Draw"));
    assert_eq!(g.units.len(), 2);
}

fn raider(g: &mut Game, side: usize, pos: Point) -> u32 {
    let id = g.id();
    g.units.push(Squad {
        trained_age: None,
        service: Default::default(),
        side,
        id,
        kind: 'n',
        lane: 0,
        hp: 6,
        max_hp: 6,
        walk: Walker::new(pos),
    });
    id
}
#[test]
fn siege_halts_outside_settlement_and_repeats_until_killed() {
    let mut g = Game::new(2);
    let id = raider(&mut g, 1, Point(220., 220.));
    g.units[0].walk.route.push_back(KEEPS[0]);
    g.tick();
    assert_eq!(g.nations[0].keep, 97);
    let pos = g.units[0].walk.pos;
    assert!(pos.distance(KEEPS[0]) > 70.);
    seconds(&mut g, 3);
    assert_eq!(g.units[0].id, id);
    assert_eq!(g.units[0].walk.pos, pos);
    assert_eq!(g.nations[0].keep, 88);
    raider(&mut g, 0, Point(pos.0 + 25., pos.1));
    g.tick();
    assert_eq!(g.units[0].hp, 4);
    assert_eq!(g.units[1].hp, 4);
    seconds(&mut g, 2);
    assert!(g.units.is_empty());
    assert_eq!(g.nations[0].keep, 88);
}
#[test]
fn citizen_damage_and_casualties_survive_reload() {
    let mut g = Game::new(4);
    let pos = g.workers[0].walk.pos;
    raider(&mut g, 1, pos);
    g.tick();
    assert_eq!(g.workers[0].hp, 3);
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    copy.tick();
    assert_eq!(copy.population(0).0, 4);
    assert!(Game::load_json(copy.save_json().as_bytes()).is_some());
    assert_eq!(copy.units[0].hp, 6);
}
#[test]
fn circle_boundary_and_tower_damage_match_selection_range() {
    let mut g = Game::new(2);
    g.nations[0].age = 1;
    assert!(g.order('t'));
    seconds(&mut g, 8);
    let b = &g.sites[2];
    assert!(b.ready());
    assert_eq!(b.range(), 155.);
    let edge = Point(b.pos.0, b.pos.1 - b.range());
    raider(&mut g, 1, Point(edge.0, edge.1 - 1.));
    g.battle();
    assert_eq!(g.units[0].hp, 6);
    g.units[0].walk.pos = edge;
    g.battle();
    assert_eq!(g.units[0].hp, 4);
    g.battle();
    g.battle();
    assert!(g.units.is_empty());
}
#[test]
fn production_charges_once_and_resumes_in_order() {
    let mut g = Game::new(8);
    assert!(g.order('c'));
    assert!(g.order('d'));
    assert_eq!(g.nations[0].food, 43);
    assert_eq!(g.population(0).0, 7);
    for _ in 0..39 {
        g.step()
    }
    assert_eq!(g.workers.len(), 10);
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    copy.step();
    assert_eq!(copy.workers.len(), 11);
    for _ in 0..29 {
        copy.step()
    }
    assert!(copy.units.is_empty());
    copy.step();
    assert_eq!(copy.units[0].kind, 'd');
    assert_eq!(copy.nations[0].food, 43);
    assert_eq!(copy.population(0).0, 7);
    assert!(copy.sites[0].queue.is_empty());
}
#[test]
fn destroying_a_producer_clears_reserved_population_and_footprint() {
    let mut g = Game::new(4);
    assert!(g.order('b'));
    seconds(&mut g, 9);
    assert!(g.order('n'));
    assert_eq!(g.population(0).0, 6);
    let id = g.sites[2].id;
    let pos = g.sites[2].pos;
    g.sites[2].damage = 54;
    for w in &mut g.workers {
        if w.side == 0 {
            w.walk.pos = Point(300., 200.);
        }
    }
    raider(&mut g, 1, Point(pos.0 + 40., pos.1));
    g.tick();
    assert_eq!(g.sites[2].hp(&g), 3);
    g.tick();
    assert!(!g.sites.iter().any(|b| b.id == id));
    assert_eq!(g.population(0).0, 5);
    assert!(!g.order('n'));
    assert!(!g.obstacles().iter().any(|b| b.contains(pos)));
}
#[test]
fn target_an_enemy_structure_from_a_distance() {
    let mut g = Game::new(5);
    let id = raider(&mut g, 0, Point(940., 330.));
    g.tick();
    let b = &g.sites[2];
    let pos = b.pos;
    assert_eq!(g.issue(&[id], pos), 1);
    seconds(&mut g, 5);
    assert!(g.sites[2].damage > 0 || g.workers.iter().any(|w| w.side == 1 && w.hp < 6));
}

#[test]
fn last_farm_load_arrives_after_field_disappears() {
    let mut g = Game::new(1);
    assert!(g.start(0, 'f', &[1, 2], SITE));
    seconds(&mut g, 10);
    g.sites[2].yield_left = 7;
    assert_eq!(g.issue(&[1, 2], SITE), 2);
    seconds(&mut g, 2);
    assert!(g.sites.iter().all(|b| b.kind != 'f'));
    assert_eq!(g.nations[0].food, 75);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    seconds(&mut g, 8);
    assert_eq!(g.nations[0].food, 82);
}

#[test]
fn recruits_wait_then_intercept_within_alert_radius() {
    let mut g = Game::new(7);
    assert!(g.order('b'));
    seconds(&mut g, 10);
    assert!(g.order('n'));
    seconds(&mut g, 4);
    let post = g.units[0].walk.pos;
    assert!(g.units[0].walk.route.is_empty());
    seconds(&mut g, 5);
    assert_eq!(g.units[0].walk.pos, post);
    raider(&mut g, 1, Point(post.0, post.1 - 156.));
    g.step();
    assert_eq!(g.units[0].walk.pos, post);
    g.units[1].walk.pos.1 += 1.;
    g.step();
    assert!(g.units[0].walk.pos.1 < post.1);
    seconds(&mut g, 2);
    assert!(g.units[1].hp < 6);
}
#[test]
fn idle_fighters_close_on_a_nearby_building() {
    for kind in ['n', 'r'] {
        let mut g = Game::new(9);
        let p = Point(400., 330.);
        assert!(g.start(0, 'h', &[1], p));
        g.workers.retain(|w| w.side == 1);
        raider(&mut g, 1, Point(400., 180.));
        g.units[0].kind = kind;
        seconds(&mut g, 3);
        assert!(g.sites[2].damage > 0);
        assert!(g.units[0].walk.pos.distance(p) <= if kind == 'n' { 48. } else { 120. });
    }
}
#[test]
fn generated_maps_are_balanced_reachable_and_repeatable() {
    assert_ne!(Game::new(10).map.deposits, Game::new(11).map.deposits);
    for seed in 0..24 {
        let mut g = Game::new(seed);
        let obstacles = g.obstacles();
        assert_eq!(g.map.deposits.len(), 30);
        for &p in &g.map.deposits {
            assert!(g.map.deposits.contains(&mirror(1, p)));
            let side = p.bank().unwrap();
            assert!(p.land() && Walker::new(KEEPS[side]).plan(p, None, &obstacles).is_some());
        }
        let grove = g.map.groves[0];
        assert!(!g.placeable(0, 'h', grove));
        assert!(g.start(0, 'h', &[1], Point(-180., 330.)));
        g.seed = 999;
        let loaded = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(g.map.deposits, loaded.map.deposits);
        assert_eq!(g.map.groves, loaded.map.groves);
    }
}
#[test]
fn mixed_group_receives_one_move_order() {
    let mut g = Game::new(2);
    let id = raider(&mut g, 0, Point(410., 330.));
    let goal = Point(-160., 330.);
    assert_eq!(g.issue(&[1, id], goal), 2);
    assert_eq!(g.workers[0].walk.route.back(), Some(&goal));
    assert_eq!(g.units[0].walk.route.back(), Some(&goal));
}
