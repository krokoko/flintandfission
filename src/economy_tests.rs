use super::*;

fn seconds(g: &mut Game, n: u32) {
    for _ in 0..n {
        g.tick()
    }
}
fn reload(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("live save")
}

#[test]
fn depot_distance_changes_throughput_for_both_sides() {
    for size in [0, 2] {
        for side in [0, 1] {
            let run = |near: bool, empire: bool| {
                let mut g = Game::skirmish(42, 1, size);
                assert!(g.configure(rules::Rules {
                    empire,
                    ..Default::default()
                }));
                let wood = g.map.deposits[side * 4 + 3];
                let plot = g.map.local(
                    side,
                    if near {
                        Point(490., 540.)
                    } else {
                        Point(100., 100.)
                    },
                );
                let ids: Vec<_> = g.idle_citizens(side).collect();
                assert!(g.start(side, 'l', &ids, plot));
                // Advance just the economy, isolating deliveries from rival spending and orders.
                for _ in 0..160 {
                    for w in &mut g.workers {
                        w.walk.advance(4.)
                    }
                    g.construct();
                }
                assert!(g.has(side, 'l'));
                let i = side * 5;
                g.workers[i].walk.pos = wood;
                assert_eq!(g.workers_to(side, &ids[..1], wood), 1);
                let before = g.nations[side].timber;
                for step in 0..400 {
                    g.workers[i].walk.advance(4.);
                    g.harvest();
                    if step == 20 {
                        assert_eq!(g.pending(side)[1], 16);
                        g = reload(&g);
                    }
                }
                g.nations[side].timber - before
            };
            let near = run(true, false);
            assert!(near > run(false, false), "size {size} side {side}");
            assert_eq!(run(true, true), near * 2);
        }
    }
}

#[test]
fn loaded_redirect_and_resume_pay_exactly_once_for_each_faction() {
    for size in [0, 2] {
        for side in [0, 1] {
            let mut g = Game::skirmish(77, 1, size);
            let i = 5 * side;
            let id = g.workers[i].id;
            let goal = g.map.deposits[4 * side];
            assert_eq!(g.workers_to(side, &[id], goal), 1);
            for _ in 0..100 {
                g.workers[i].walk.advance(4.);
                g.harvest();
                if g.workers[i].cargo.is_some() {
                    break;
                }
            }
            let first = g.workers[i].walk.order;
            assert_eq!(g.pending(side)[0], 16);
            assert_eq!(g.nations[side].food, 75);
            assert_eq!(
                g.workers_to(side, &[id], g.map.local(side, Point(390., 330.))),
                1
            );
            let second = g.workers[i].walk.order;
            assert!(second > first);
            let mut g = reload(&g);
            for _ in 0..150 {
                g.workers[i].walk.advance(4.);
                g.harvest()
            }
            assert_eq!(g.workers[i].walk.order, second);
            assert_eq!(g.pending(side)[0], 0);
            assert_eq!(g.nations[side].food, 91);
            assert_eq!(g.nations[side].ledger.income(59)[0], 16);
            assert_eq!(g.nations[side].ledger.income(60)[0], 0);
        }
    }
}
#[test]
fn depletion_reassigns_nearby_workers_and_idles_when_no_source_remains() {
    let mut g = Game::new(8);
    g.stock[0] = 5;
    g.stock[1] = 7;
    let point = g.map.deposits[0];
    g.issue(&[1, 2], point);
    seconds(&mut g, 5);
    assert!(g.workers[..2].iter().all(|w| w.job == Job::Gather(1)));
    let mut g = reload(&g);
    seconds(&mut g, 18);
    assert_eq!(g.nations[0].food, 87);
    assert_eq!(g.idle_citizens(0).count(), 5);
}
#[test]
fn evacuation_preserves_cargo_then_resumes_the_previous_job() {
    let mut g = Game::new(8);
    g.issue(&[1], g.map.deposits[0]);
    seconds(&mut g, 4);
    assert_eq!(g.pending(0)[0], 16);
    assert_eq!(g.staff(0, &[1], true), 1);
    let mut g = reload(&g);
    seconds(&mut g, 6);
    assert!(g.workers[0].sheltered());
    assert_eq!(g.nations[0].food, 91);
    let mut g = reload(&g);
    assert_eq!(g.staff(0, &[1], false), 1);
    assert_eq!(g.workers[0].job, Job::Gather(0));
    seconds(&mut g, 10);
    assert_eq!(g.nations[0].food, 107);
}
#[test]
fn emergency_recruit_is_free_exactly_once_and_works_at_zero_food() {
    let mut g = Game::new(9);
    g.workers.retain(|w| w.side != 0);
    g.nations[0].food = 0;
    assert!(g.order('c'));
    assert!(!g.order('c'));
    let ticket = g.sites[0].queue[0].order;
    let mut g = reload(&g);
    assert_eq!(g.sites[0].queue[0].order, ticket);
    seconds(&mut g, 4);
    assert_eq!(g.idle_citizens(0).count(), 1);
    assert!(!g.order('c'));
}
#[test]
fn mining_trade_and_upgrades_are_paid_once() {
    let mut g = Game::new(19);
    g.nations[0].age = 1;
    let start = g.map.organic;
    for i in 0..3 {
        assert_eq!(g.issue(&[i as u32 + 1], g.map.deposits[start + i]), 1)
    }
    seconds(&mut g, 36);
    let mut g = reload(&g);
    for r in &economy::GOODS[2..] {
        assert!(g.nations[0].balance(*r) >= 32)
    }
    assert!(g.order('y'));
    seconds(&mut g, 15);
    let market = g
        .sites
        .iter()
        .find(|b| b.side == 0 && b.kind == 'y')
        .unwrap()
        .id;
    let before = g.nations[0].ledger.coin;
    assert!(!g.trade(1, market, Resource::Food, false));
    assert!(!g.trade(0, market, Resource::Gold, false));
    assert!(g.trade(0, market, Resource::Food, false));
    assert!(g.trade(0, market, Resource::Food, true));
    assert_eq!(g.nations[0].food, 75);
    assert_eq!(g.nations[0].ledger.coin, before - 4);
    assert_eq!(g.nations[0].ledger.income(g.time)[0], 0);
    assert!(g.act(0, 'g', market));
    assert!(!g.act(0, 'g', market));
    assert_eq!(g.nations[0].ledger.capacity(Resource::Ore), 24);
    g.nations[0].ledger.coin = 30;
    assert!(g.act(0, 'u', market));
    assert_eq!(g.nations[0].ledger.capacity(Resource::Timber), 24);
    assert!(!g.trade(0, market, Resource::Food, true));
    g.nations[0].timber = 200;
    assert!(g.order('t'));
    seconds(&mut g, 12);
    let tower = g
        .sites
        .iter()
        .find(|b| b.side == 0 && b.kind == 't')
        .unwrap()
        .id;
    assert!(g.act(0, 'q', tower));
    assert!(!g.act(0, 'q', tower));
    assert_eq!(
        reload(&g)
            .sites
            .iter()
            .find(|b| b.id == tower)
            .unwrap()
            .max_hp(),
        75
    );
}

#[test]
fn a_truce_stops_attacks_and_survives_a_reload() {
    let mut g = Game::new(1);
    // Keep the target isolated. Rival gatherers crossing attack range can
    // otherwise draw the first blow after the treaty ends.
    let advance = |g: &mut Game, seconds| {
        for _ in 0..seconds * 10 {
            g.step_with(|_| {});
        }
    };
    assert!(g.order('b'));
    advance(&mut g, 10);
    assert!(g.order('n'));
    advance(&mut g, 4);
    g.units[0].walk = Walker::new(Point(1300., 330.));
    assert!(g.set_truce(1, 0, true));
    let mut g = reload(&g);
    advance(&mut g, 2);
    assert_eq!(g.nations[1].keep, 100);
    assert!(g.set_truce(0, 1, false));
    advance(&mut g, 1);
    assert_eq!(g.nations[1].keep, 97);
}

#[test]
fn every_district_can_equip_recruits_with_local_ore() {
    let mut g = Game::skirmish(42, 3, 3);
    for side in 0..4 {
        let ids: Vec<_> = g.idle_citizens(side).collect();
        let pos = g.map.local(side, Point(390., 330.));
        assert!(g.start(side, 'b', &ids[..3], pos));
        let ore = g.map.deposits[g.map.organic + side * 3 + 1];
        assert_eq!(g.workers_to(side, &ids[3..], ore), 2);
    }
    // Run all districts under identical orders without the AI choosing other jobs.
    for _ in 0..220 {
        for w in &mut g.workers {
            w.walk.advance(4.);
        }
        g.construct();
        g.harvest();
    }
    let mut g = reload(&g);
    for side in 0..4 {
        let id = g
            .sites
            .iter()
            .find(|b| b.side == side && b.kind == 'b')
            .unwrap()
            .id;
        let ore = g.nations[side].ledger.ore;
        assert!(!g.act(side, 'o', id));
        g.nations[side].age = 1;
        assert!(g.act(side, 'o', id));
        assert!(!g.act(side, 'o', id));
        assert_eq!(g.nations[side].ledger.ore, ore - 24);
        assert!(g.act(side, 'n', id));
    }
    for _ in 0..50 {
        g.produce();
    }
    let g = reload(&g);
    assert_eq!(g.units.len(), 4);
    assert!(g.units.iter().all(|u| u.hp == 9));
}

#[test]
fn legacy_cargo_and_orders_migrate_without_changing_deposit_indices() {
    let mut g = Game::new(8);
    g.issue(&[1], g.map.deposits[0]);
    seconds(&mut g, 4);
    let mut old: serde_json::Value = serde_json::from_str(&g.save_json()).unwrap();
    old.as_object_mut().unwrap().remove("orders");
    old["stock"].as_array_mut().unwrap().truncate(g.map.organic);
    for w in old["workers"].as_array_mut().unwrap() {
        w["walk"].as_object_mut().unwrap().remove("order");
        if let Some(c) = w["cargo"].as_object_mut() {
            let wood = c.remove("resource").unwrap() == "timber";
            c.insert("wood".into(), wood.into());
        }
    }
    let mut migrated = Game::load_json(old.to_string().as_bytes()).unwrap();
    assert_eq!(migrated.stock, g.stock);
    assert_eq!(migrated.pending(0), g.pending(0));
    assert_ne!(migrated.workers[0].walk.order, 0);
    migrated.workers[1].walk.order = migrated.workers[0].walk.order;
    assert!(Game::load_json(migrated.save_json().as_bytes()).is_none());
}

#[test]
fn exhausted_food_redirects_only_to_friendly_working_farms() {
    let mut g = Game::new(8);
    assert!(g.order('f'));
    seconds(&mut g, 10);
    let farm = g
        .sites
        .iter()
        .find(|b| b.side == 0 && b.kind == 'f')
        .unwrap()
        .id;
    g.stock[0] = 5;
    g.stock[1] = 0;
    assert_eq!(g.issue(&[1], g.map.deposits[0]), 1);
    seconds(&mut g, 6);
    assert_eq!(g.workers[0].job, Job::Farm(farm));
    let mut g = reload(&g);
    seconds(&mut g, 15);
    assert!(g.workers[0].profile.food >= 21);
    g.sites.iter_mut().find(|b| b.id == farm).unwrap().side = 1;
    g.workers[0].job = Job::Gather(0);
    g.retask(Job::Gather(0), g.map.deposits[0], Resource::Food);
    assert_eq!(g.workers[0].job, Job::Idle);
}

#[test]
fn an_unreachable_rival_wave_does_not_replace_the_last_order() {
    let mut g = Game::skirmish(42, 1, 2);
    seconds(&mut g, 55);
    assert!(!g.units.is_empty());
    let target = g.map.camps[0];
    g.map.lakes.push(target);
    let unit = &mut g.units[0];
    unit.walk.route.clear();
    let order = unit.walk.order;
    g.time = 56;
    g.computer(1);
    assert_eq!(g.units[0].walk.order, order);
}

#[test]
fn return_to_work_does_not_restart_the_current_job() {
    let mut g = Game::new(1);
    assert!(g.order('b'));
    assert!(g.order('z'));
    seconds(&mut g, 5);
    assert!(
        g.workers
            .iter()
            .filter(|w| w.side == 0)
            .all(Worker::sheltered)
    );
    assert!(g.order('x'));
    let issued = g.orders.0;
    assert_eq!(g.staff(0, &[1], false), 0);
    assert_eq!(g.orders.0, issued);
    seconds(&mut g, 10);
    assert!(g.has(0, 'b'));
}

#[test]
fn carrying_a_load_does_not_allow_an_invalid_move() {
    let mut g = Game::new(1);
    g.issue(&[1], g.map.deposits[0]);
    seconds(&mut g, 4);
    assert_eq!(g.pending(0)[0], 16);
    let blocked = Point(552., 330.);
    let before = g.save_json();
    assert_eq!(g.issue(&[1], blocked), 0);
    assert_eq!(g.save_json(), before);
}

#[test]
fn godmode_waives_resource_costs_only_in_this_players_match() {
    let mut g = Game::new(41);
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    assert!(!g.site_command("build b 390 330"));
    g.nations[0].godmode = true;
    assert!(!g.study(0, 'f', 0));
    assert!(!g.order('e'));
    assert!(g.site_command("build b 390 330"));
    assert!(!g.order('n'));
    for _ in 0..13 {
        g.tick()
    }
    assert!(g.order('n'));
    let id = g.sites.iter().find(|b| b.kind == 'b').unwrap().id;
    assert!(!g.improve(0, 'o', id));
    g.nations[0].age = 1;
    assert!(g.improve(0, 'o', id));
    assert!(g.retrofit(0, id));
    for r in economy::GOODS {
        for _ in 0..10 {
            g.nations[0].change(r, -1000000)
        }
        assert_eq!(g.nations[0].balance(r), i32::MAX);
        assert_ne!(g.nations[1].balance(r), i32::MAX);
    }
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert!(g.nations[0].godmode);
    assert_eq!(g.nations[0].timber, 0);
    g.nations[1].godmode = true;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    assert!(!Game::new(41).nations[0].godmode);
}

#[test]
fn hunting_and_preservation_reserve_raw_stock_and_credit_only_at_delivery() {
    check_preservation(false);
    check_preservation(true);
}

fn check_preservation(empire: bool) {
    for side in 0..2 {
        for (node, camp, cache, study, town, expected) in [
            (0, true, true, true, false, 20),
            (1, false, true, false, false, 16),
            (1, true, false, true, false, 24),
            (1, true, true, false, false, 24),
            (1, true, true, true, false, 30),
            (1, true, false, true, true, 30),
        ] {
            let mut g = Game::new(1);
            assert!(g.configure(rules::Rules {
                empire,
                ..Default::default()
            }));
            let j = side * 4 + node;
            let pos = g.map.deposits[j];
            let i = side * 5;
            let mut place = |k, p| {
                let mut b = Site::foundation(side, k, g.id(), g.map.local(side, p));
                b.work = 100;
                let id = b.id;
                g.sites.push(b);
                id
            };
            if camp {
                place('b', Point(390., 330.));
            }
            if cache {
                place(
                    'l',
                    if node == 0 {
                        Point(470., 204.)
                    } else {
                        Point(490., 459.)
                    },
                );
            }
            let z = place('Z', Point(270., 185.));
            if town {
                g.sites
                    .iter_mut()
                    .find(|b| b.side == side && b.kind == 'v')
                    .unwrap()
                    .level = 1;
            }
            if study {
                assert!(!g.invest(side, g.sites[0].id, unit_research::FIRE));
                assert!(g.invest(side, z, unit_research::FIRE));
                for _ in 0..119 {
                    g.advance_programs();
                }
                g = reload(&g);
                assert!(!g.nations[side].program.known(unit_research::FIRE));
                g.advance_programs();
                assert!(!g.invest(side, z, unit_research::FIRE));
            }
            let food = g.nations[side].food;
            g.workers[i].walk.pos = pos;
            assert_eq!(g.workers_to(side, &[g.workers[i].id], pos), 1);
            for _ in 0..80 {
                g.workers[i].walk.advance(4.);
                g.harvest();
                if g.workers[i].cargo.is_some() {
                    break;
                }
            }
            let raw = if node == 1 && camp { 24 } else { 16 };
            assert_eq!(g.stock[j], 300 - raw);
            assert_eq!(g.pending(side)[0], raw);
            assert_eq!(g.nations[side].food, food);
            g = reload(&g);
            for _ in 0..180 {
                g.workers[i].walk.advance(4.);
                g.harvest();
                if g.workers[i].cargo.is_none() {
                    break;
                }
            }
            g.harvest();
            assert_eq!(
                g.nations[side].food - food,
                expected + if empire { raw as i32 } else { 0 },
                "side {side}, node {node}, cache {cache}, town {town}"
            );
        }
    }
}

#[test]
fn migrating_herds_round_trip_without_creating_food() {
    let mut g = Game::new(1);
    let start = g.map.deposits.clone();
    let stocks = g.stock.clone();
    g.time = 81;
    for _ in 0..9 {
        g.tick();
    }
    assert_ne!(g.map.deposits[1], start[1]);
    assert_eq!(g.map.deposits[0], start[0]);
    assert_eq!(g.map.deposits, reload(&g).map.deposits);
    assert_eq!(g.stock[1], stocks[1]);
    for _ in 0..30 {
        g.tick();
    }
    assert_eq!(g.map.deposits[1], start[1]);
}

#[test]
fn changing_grounds_keeps_inbound_food_and_retargets_the_return_trip() {
    let mut g = Game::new(1);
    g.time = 81;
    let start = g.map.deposits[1];
    g.workers[0].walk.pos = start;
    g.workers[0].job = Job::Gather(1);
    for _ in 0..10 {
        g.harvest();
    }
    let inbound = g.workers[0].walk.route.clone();
    assert!(!inbound.is_empty());
    for time in 82..=89 {
        g.time = time;
        g.food_year();
        g = reload(&g);
        let w = &g.workers[0];
        assert_eq!(w.walk.route, inbound);
        assert_eq!(w.cargo.as_ref().unwrap().after, Some(g.map.deposits[1]));
        assert_eq!(g.pending(0)[0], 16);
    }
    assert_eq!(g.map.deposits[1].distance(start), 96.);
    let food = g.nations[0].food;
    for _ in 0..170 {
        g.workers[0].walk.advance(4.);
        g.harvest();
        if g.nations[0].food > food {
            break;
        }
    }
    assert_eq!(g.nations[0].food, food + 16);
    assert!(
        g.workers[0]
            .walk
            .route
            .back()
            .unwrap()
            .distance(g.map.deposits[1])
            <= 40.
    );
    g.herd_steps[0] = 9;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn berry_loads_follow_seasons_and_stop_at_the_last_fruit() {
    for (time, stock, amount) in [
        (29, 300, 16),
        (30, 300, 20),
        (60, 300, 16),
        (90, 300, 12),
        (119, 5, 5),
        (120, 300, 16),
    ] {
        let mut g = Game::new(1);
        g.time = time;
        g.stock[0] = stock;
        g.workers[0].walk.pos = g.map.deposits[0];
        g.workers[0].job = Job::Gather(0);
        for _ in 0..10 {
            g.harvest();
        }
        assert_eq!(g.pending(0)[0], amount);
        assert_eq!(g.stock[0], stock - amount);
    }
}

#[test]
fn seed_and_milk_require_different_investments_and_survive_reload() {
    for side in 0..2 {
        let mut g = Game::new(1);
        let place = |g: &mut Game, k, p| {
            let mut b = Site::foundation(side, k, g.id(), g.map.local(side, p));
            b.work = 100;
            let id = b.id;
            g.sites.push(b);
            id
        };
        let hearth = place(&mut g, 'Z', Point(270., 185.));
        let seeds = unit_research::SEEDS;
        let goats = unit_research::HERDING;
        assert!(!g.invest(side, hearth, seeds));
        let garden = place(&mut g, 'f', Point(390., 330.));
        assert!(!g.invest(side, hearth, goats));
        assert!(g.invest(side, hearth, seeds));
        for _ in 0..120 {
            g.advance_programs();
        }
        place(&mut g, 'b', Point(270., 480.));
        assert!(g.invest(side, hearth, goats));
        for _ in 0..120 {
            g.advance_programs();
        }
        g = reload(&g);
        let food = g.nations[side].food;
        let index = g.sites.iter().position(|b| b.id == garden).unwrap();
        g.sites[index].yield_left = 172;
        g.time = 110;
        g.food_year();
        assert_eq!(g.nations[side].food, food);
        for w in g.workers.iter_mut().filter(|w| w.side == side).take(2) {
            w.job = Job::Farm(garden);
        }
        g.time = 120;
        g.food_year();
        assert_eq!(g.sites[index].yield_left, 232);
        assert_eq!(g.nations[side].food, food + 2);
        g.time = 240;
        g.food_year();
        assert_eq!(g.sites[index].yield_left, 240);
        assert_eq!(g.nations[side].food, food + 4);
        g.sites[index].works.remaining = 1;
        g.time = 250;
        g.food_year();
        assert_eq!(g.nations[side].food, food + 4);
    }
}

#[test]
fn migration_stops_before_buildings_and_empty_deposits() {
    for empty in [true, false] {
        let mut g = Game::new(1);
        let start = g.map.deposits[1];
        let obstacle = Point(start.0 - 96., start.1);
        if empty {
            g.map.deposits[2] = obstacle;
            g.stock[2] = 0;
        } else {
            let b = Site::foundation(0, 'h', g.id(), obstacle);
            g.sites.push(b);
        }
        for t in 82..90 {
            g.time = t;
            g.food_year();
        }
        assert_ne!(g.map.deposits[1], start);
        assert!(g.map.deposits[1].distance(obstacle) > if empty { 65. } else { 73. });
    }
}

#[test]
fn winter_hunting_rewards_parties_without_changing_stock_accounting() {
    for side in 0..2 {
        for (count, hp, load) in [(1, 5, 8), (2, 6, 20)] {
            let mut g = Game::new(1);
            g.time = 90;
            let j = side * 4 + 1;
            for w in g.workers.iter_mut().filter(|w| w.side == side).take(count) {
                w.walk.pos = g.map.deposits[j];
                w.job = Job::Gather(j);
            }
            for _ in 0..10 {
                g.harvest();
            }
            let g = reload(&g);
            for w in g.workers.iter().filter(|w| w.side == side).take(count) {
                assert_eq!(w.hp, hp);
                assert_eq!(w.cargo.as_ref().unwrap().amount, load);
            }
            assert_eq!(g.stock[j], 300 - count as u32 * load);
        }
    }
}

#[test]
fn flint_is_a_one_time_faction_purchase_and_survives_reload() {
    let mut g = Game::new(1);
    let mut camp = Site::foundation(0, 'w', g.id(), Point(390., 330.));
    let id = camp.id;
    camp.work = 100;
    g.sites.push(camp);
    g.nations[0].ledger.stone = 15;
    assert!(!g.act(0, '5', id));
    g.nations[0].ledger.stone = 32;
    g.nations[1].ledger.stone = 16;
    assert!(!g.act(1, '5', id));
    assert!(g.act(0, '5', id));
    assert!(!g.act(0, '5', id));
    let mut g = reload(&g);
    assert_eq!(g.nations[0].ledger.stone, 16);
    assert!(!g.nations[1].ledger.flint);
    for j in [1, 2] {
        let w = &mut g.workers[j - 1];
        w.walk.pos = g.map.deposits[j];
        w.job = Job::Gather(j);
    }
    for _ in 0..10 {
        g.harvest();
    }
    let g = reload(&g);
    for w in &g.workers[..2] {
        assert_eq!(w.cargo.as_ref().unwrap().amount, 20);
    }
    assert_eq!(g.nations[1].ledger.stone, 16);
}

#[test]
fn winter_escort_must_be_friendly_and_in_range() {
    let mut g = Game::new(1);
    let home = g.sites[0].id;
    assert!(g.act(0, 'd', home));
    seconds(&mut g, 10);
    g.time = 90;
    let i = g
        .units
        .iter()
        .position(|u| u.kind == 'd' && u.side == 0)
        .unwrap();
    let p = g.map.deposits[1];
    g.units[i].walk.pos = p;
    assert!(!g.hunt(0, 1).exposed());
    assert!(g.hunt(1, 1).exposed());
    g.units[i].walk.pos = Point(p.0 + 96., p.1);
    assert!(g.hunt(0, 1).exposed());
    g.workers[0].hp = 1;
    g.workers[0].walk.pos = p;
    g.workers[0].job = Job::Gather(1);
    for _ in 0..10 {
        g.harvest();
    }
    assert_eq!(g.workers[0].hp, 1);
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().amount, 8);
    g.nations[0].age = 2;
    assert!(!g.hunt(0, 1).exposed());
}

#[test]
fn permanent_towns_secure_local_hunts_and_seed_but_bind_local_caches() {
    let mut g = Game::new(1);
    g.sites[0].level = 1;
    g.nations[0].program.discover(unit_research::SEEDS);
    let home = g.sites[0].pos;
    for (distance, refund, seed) in [(220., 0, 120), (221., 12, 60)] {
        let pos = Point(home.0 + distance, home.1);
        let mut cache = Site::foundation(0, 'l', g.id(), pos);
        cache.work = 100;
        assert_eq!(g.pack_timber(&cache), refund);
        g.map.deposits[1] = pos;
        g.time = 90;
        assert_eq!(g.hunt(0, 1).exposed(), refund > 0);
        let mut garden = Site::foundation(0, 'f', g.id(), pos);
        garden.work = 100;
        garden.yield_left = 1;
        g.sites.push(garden);
        g.time = 120;
        g.food_year();
        assert_eq!(g.sites.pop().unwrap().yield_left, seed + 1);
    }
}

#[test]
fn rival_toolmakers_buy_once_when_stone_arrives() {
    let mut g = Game::new(1);
    let mut camp = Site::foundation(1, 'w', g.id(), g.map.camps[1]);
    camp.work = 100;
    g.sites.push(camp);
    let mining = |g: &Game| {
        g.workers.iter().any(|w| {
            w.side == 1 && matches!(w.job,Job::Gather(j) if g.map.resource(j)==Resource::Stone)
        })
    };
    g.nations[1].food = 50;
    g.nations[1].timber = 35;
    g.craft_flint(1, None);
    assert!(mining(&g));
    g.nations[1].ledger.stone = 32;
    g.craft_flint(1, None);
    g.craft_flint(1, None);
    assert!(!mining(&g));
    assert!(g.nations[1].ledger.flint);
    assert_eq!(g.nations[1].ledger.stone, 16);
}

#[test]
fn equipped_hunting_party_with_carts_can_reload_full_loads() {
    let mut g = Game::new(1);
    let mut camp = Site::foundation(0, 'b', g.id(), Point(390., 330.));
    camp.work = 100;
    g.sites.push(camp);
    g.nations[0].ledger.carts = true;
    g.nations[0].ledger.flint = true;
    g.time = 90;
    for w in &mut g.workers[..2] {
        w.walk.pos = g.map.deposits[1];
        w.job = Job::Gather(1);
    }
    for _ in 0..10 {
        g.harvest();
    }
    let g = reload(&g);
    assert_eq!(g.stock[1], 220);
    for w in &g.workers[..2] {
        assert_eq!(w.cargo.as_ref().unwrap().amount, 40);
    }
}

#[test]
fn startled_deer_flee_away_then_settle_and_return() {
    for direction in [-1., 1.] {
        let mut g = Game::new(1);
        let p = g.map.deposits[1];
        let w = &mut g.workers[0];
        w.walk.pos = Point(p.0 + direction * 50., p.1);
        w.job = Job::Gather(1);
        for time in 1..=4 {
            g.time = time;
            g.food_year();
            assert_eq!(
                g.map.deposits[1].0,
                p.0 - direction * 12. * time.min(if direction < 0. { 1 } else { 3 }) as f32
            );
            g = reload(&g);
        }
        assert_eq!(g.stock[1], 300);
        assert_eq!(g.workers[0].job, Job::Gather(1));
        g.workers[0].stop_job();
        for time in 5..=7 {
            g.time = time;
            g.food_year();
        }
        assert_eq!(g.map.deposits[1], p);
    }
}

#[test]
fn winter_wolves_drive_unprotected_herds_but_not_guarded_ones() {
    for guarded in [false, true] {
        let mut g = Game::new(1);
        for t in 82..=93 {
            g.time = t;
            g.food_year();
        }
        let p = g.map.deposits[1];
        if guarded {
            for w in &mut g.workers[..2] {
                w.job = Job::Gather(1);
                w.walk.pos = p;
            }
        }
        for t in 94..=96 {
            g.time = t;
            g.food_year();
            g = reload(&g);
        }
        assert_eq!(
            g.map.deposits[1].distance(p),
            if guarded { 0. } else { 36. }
        );
        assert_eq!(g.stock[1], 300);
    }
}

#[test]
fn pursuit_finishes_and_delivers_after_reloading_mid_hunt() {
    let mut g = Game::new(1);
    let p = g.map.deposits[1];
    assert_eq!(g.worker_order(0, &[g.workers[0].id], p, true), 1);
    let before = g.nations[0].food;
    let mut dressed = false;
    for _ in 0..300 {
        g.step_with(|_| {});
        if !dressed && g.workers[0].progress == 7 {
            g = reload(&g);
            dressed = true;
        }
        if g.nations[0].food > before {
            break;
        }
    }
    assert!(dressed);
    assert_eq!(g.nations[0].food, before + 16);
    assert_eq!(g.stock[1], 284);
}

// Two foragers on each bank. The other three Citizens can establish
// infrastructure in parallel. Count the cost of the hearth and its study.
#[test]
fn mirrored_openings_measure_first_delivery_and_net_food() {
    // The means recorded in docs/epoch-history.md are rounded to 0.01 s.
    for (plan, first_mean, net_mean) in [
        ("berries", 6.41, 31.52),
        ("party", 10.03, 31.01),
        ("camp", 10.03, 30.72),
        ("preservation", 6.41, 34.20),
    ] {
        let mut samples = Vec::new();
        for seed in 1..=24 {
            let mut g = Game::new(seed);
            let goal = g.nations[0].food + 100;
            let mut first = [0; 2];
            let mut net = [0; 2];
            let mut funded = [false; 2];
            let mut preserved = [false; 2];
            let mut credited = [0; 2];
            let berries = [g.stock[0], g.stock[4]];
            let mut prior = [0; 2];
            for side in 0..2 {
                let crew: Vec<_> = g
                    .workers
                    .iter()
                    .filter(|w| w.side == side)
                    .map(|w| w.id)
                    .collect();
                let j = side * 4 + usize::from(matches!(plan, "party" | "camp"));
                if plan == "camp" {
                    assert!(g.start(side, 'b', &crew[2..], g.map.local(side, Point(390., 330.))));
                }
                if plan == "preservation" {
                    assert!(g.start(side, 'Z', &crew[2..4], g.map.local(side, Point(270., 480.))));
                    assert!(g.start(side, 'l', &crew[4..], g.map.local(side, Point(390., 330.))));
                }
                assert_eq!(g.worker_order(side, &crew[..2], g.map.deposits[j], true), 2);
                prior[side] = g.nations[side].food;
            }
            for tick in 1..=1200 {
                g.step_with(|_| {});
                for side in 0..2 {
                    let food = g.nations[side].food;
                    credited[side] += food - prior[side];
                    // Only a delivery at the finished cache can add a bonus.
                    if plan == "preservation"
                        && food > prior[side]
                        && g.nations[side].program.known(unit_research::FIRE)
                    {
                        let raw = berries[side] - g.stock[side * 4] - g.pending(side)[0];
                        preserved[side] |= credited[side] > raw as i32;
                    }
                    if food > prior[side] && first[side] == 0 {
                        first[side] = tick;
                    }
                    if plan == "preservation"
                        && !funded[side]
                        && let Some(b) = g
                            .sites
                            .iter()
                            .find(|b| b.side == side && b.kind == 'Z' && b.ready())
                    {
                        funded[side] = g.invest(side, b.id, unit_research::FIRE);
                    }
                    prior[side] = g.nations[side].food;
                    if prior[side] >= goal && net[side] == 0 {
                        net[side] = tick;
                    }
                }
                if !net.contains(&0) && (plan != "preservation" || preserved == [true; 2]) {
                    break;
                }
            }
            assert!(
                !first.contains(&0) && !net.contains(&0),
                "{plan} seed {seed}: {first:?} {net:?}"
            );
            if plan == "preservation" {
                assert_eq!(preserved, [true; 2]);
            }
            assert_eq!(first[0], first[1], "{plan} {seed} first");
            assert_eq!(net[0], net[1], "{plan} {seed} net");
            samples.push((first, net));
        }
        let mean = |sum: i32| sum as f64 / 10. / samples.len() as f64;
        let first = mean(samples.iter().map(|s| s.0[0]).sum());
        let net = mean(samples.iter().map(|s| s.1[0]).sum());
        assert!(
            (first - first_mean).abs() <= 0.00501,
            "{plan} first {first}"
        );
        assert!((net - net_mean).abs() <= 0.00501, "{plan} net {net}");
    }
}

#[test]
fn discovery_loads_remove_only_the_amount_carried_and_survive_reload() {
    for (k, resource) in [
        (discoveries::BASKETS, Resource::Food),
        (discoveries::ALLOY, Resource::Ore),
        (discoveries::CHARCOAL, Resource::Timber),
    ] {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(epochs::era(k)));
        g.nations[0].program.discover(k);
        let j = (0..g.stock.len())
            .find(|&j| g.map.resource(j) == resource && !g.map.herd(j))
            .unwrap();
        let stock = g.stock[j];
        g.workers[0].walk.pos = g.map.deposits[j];
        g.workers[0].job = Job::Gather(j);
        for _ in 0..10 {
            g.harvest();
        }
        assert_eq!(g.stock[j], stock - 20);
        let resumed = reload(&g);
        assert_eq!(resumed.workers[0].cargo.as_ref().unwrap().amount, 20);
    }
}

#[test]
fn inland_depot_insures_the_river_route_after_a_raid() {
    // Compare identical logging trips, including the second Depot’s 25 timber cost.
    for dry in [false, true] {
        for side in 0..2 {
            let run = |backup: bool, raid: bool| {
                let mut g = if dry {
                    Game::frontier(
                        42,
                        1,
                        2,
                        map::Terrain {
                            sand: 2,
                            lakes: 1,
                            ..Default::default()
                        },
                    )
                } else {
                    Game::new(42)
                };
                let ids: Vec<_> = g.idle_citizens(side).collect();
                let starting = g.nations[side].timber;
                let river = g.map.local(side, Point(490., 540.));
                for p in [river, g.map.local(side, Point(385., 370.))]
                    .into_iter()
                    .take(1 + usize::from(backup))
                {
                    assert!(g.start(side, 'l', &ids, p));
                    for _ in 0..240 {
                        for w in &mut g.workers {
                            w.walk.advance(4.)
                        }
                        g.construct();
                    }
                    assert!(g.sites.iter().any(|b| b.pos == p && b.operating()));
                }
                let wood = g.map.deposits[side * 4 + 3];
                assert_eq!(g.map.resource(side * 4 + 3), Resource::Timber);
                let i = side * 5;
                g.workers[i].walk.pos = wood;
                assert_eq!(g.workers_to(side, &ids[..1], wood), 1);
                for t in 0..600 {
                    g.workers[i].walk.advance(4.);
                    g.harvest();
                    if raid && t == 20 {
                        assert_eq!(g.pending(side)[1], 16);
                        g.sites.retain(|b| b.pos != river);
                        g.sites_removed();
                        g = reload(&g);
                    }
                }
                g.nations[side].timber - starting
            };
            let calm = [run(false, false), run(true, false)];
            let damaged = [run(false, true), run(true, true)];
            assert_eq!(calm[0] - calm[1], 25);
            assert!(damaged[0] < calm[0]);
            assert!(damaged[1] > damaged[0]);
        }
    }
}

#[test]
fn dry_frontier_crew_limit_delivery_and_manual_override() {
    for side in 0..2 {
        let mut g = Game::frontier(
            42,
            1,
            2,
            map::Terrain {
                sand: 2,
                lakes: 1,
                ..Default::default()
            },
        );
        assert!(g.map.river.is_none() && g.map.sea.is_empty());
        let ids: Vec<_> = g.idle_citizens(side).collect();
        assert_eq!(g.dispatch_idle(side, Resource::Timber, 6), 0);
        assert_eq!(g.dispatch_idle(side, Resource::Timber, 3), 3);
        assert_eq!(g.dispatch_idle(side, Resource::Food, 5), 2);
        let mut g = reload(&g);
        assert_eq!(g.idle_citizens(side).count(), 0);
        let before = (g.nations[side].food, g.nations[side].timber);
        for _ in 0..600 {
            for w in &mut g.workers {
                w.walk.advance(4.);
            }
            g.harvest();
        }
        let n = &g.nations[side];
        assert!(n.food > before.0 && n.timber > before.1);
        let mut g = reload(&g);
        let target = g.map.local(side, Point(390., 330.));
        assert_eq!(g.worker_order(side, &ids, target, false), 5);
        for _ in 0..300 {
            for w in &mut g.workers {
                w.walk.advance(4.);
            }
            g.harvest();
        }
        assert_eq!(g.idle_citizens(side).count(), 5);
    }
}

#[test]
fn passage_expires_once_and_breach_ends_negotiation() {
    let mut g = Game::skirmish(17, 3, 2);
    assert!(!g.safe_passage(4));
    assert!(g.safe_passage(1));
    assert!(!g.safe_passage(2));
    let mut g = reload(&g);
    for _ in 0..899 {
        g.step_with(|_| {});
    }
    assert!(!hostile(&g.truces, 0, 1));
    let mut g = reload(&g);
    g.step_with(|_| {});
    assert!(hostile(&g.truces, 1, 0));
    assert!(!g.safe_passage(1));
    assert!(g.safe_passage(2));
    assert!(g.safe_passage(0));
    assert!(hostile(&g.truces, 0, 2));
    assert!(!reload(&g).safe_passage(3));
    g.passage.as_mut().unwrap().rival = 6;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn crew_respects_store_reserve_and_newer_orders() {
    let mut g = Game::new(1);
    let home = g
        .sites
        .iter()
        .find(|s| s.side == 0 && s.kind == 'v')
        .unwrap()
        .id;
    g.nations[0].food = 35;
    assert_eq!(g.dispatch_near(0, Resource::Timber, 3, home, 40), 0);
    assert_eq!(g.dispatch_near(0, Resource::Timber, 3, u32::MAX, 0), 0);
    assert_eq!(g.dispatch_near(0, Resource::Timber, 3, home, 35), 3);
    let crew: Vec<_> = g
        .workers
        .iter()
        .filter(|w| w.side == 0 && !w.idle())
        .map(|w| (w.id, w.walk.order))
        .collect();
    assert_eq!(g.issue(&[crew[0].0], Point(430., 330.)), 1);
    assert_eq!(g.recall_crew(&crew), 2);
    assert_eq!(g.recall_crew(&crew), 0);
    assert_eq!(reload(&g).idle_citizens(0).count(), 4);
}

#[test]
fn planned_and_manual_wood_crews_match_through_delivery_and_recall() {
    for dry in [false, true] {
        let mut plan = if dry {
            Game::frontier(
                42,
                1,
                2,
                map::Terrain {
                    sand: 2,
                    lakes: 1,
                    ..Default::default()
                },
            )
        } else {
            Game::new(42)
        };
        assert_eq!(plan.map.river.is_none(), dry);
        let mut manual = reload(&plan);
        let home = plan.sites[0].id;
        assert_eq!(plan.dispatch_near(0, Resource::Timber, 3, home, 50), 3);
        let mut orders = vec![];
        for w in plan.workers.iter().filter(|w| w.side == 0) {
            if let Job::Gather(i) = w.job {
                assert_eq!(manual.workers_to(0, &[w.id], manual.map.deposits[i]), 1);
                orders.push((w.id, w.walk.order));
            }
        }
        assert_eq!(orders.len(), 3);
        let before = plan.nations[0].timber;
        for _ in 0..600 {
            for g in [&mut manual, &mut plan] {
                for w in &mut g.workers {
                    w.walk.advance(4.);
                }
                g.harvest();
            }
            assert_eq!(plan.pending(0), manual.pending(0));
            assert_eq!(plan.nations[0].timber, manual.nations[0].timber);
            if plan.pending(0)[1] > 0 {
                break;
            }
        }
        let loaded = plan.pending(0)[1];
        assert!(loaded > 0);
        assert_eq!(plan.recall_crew(&orders), 3);
        let mut plan = reload(&plan);
        for _ in 0..600 {
            for w in &mut plan.workers {
                w.walk.advance(4.);
            }
            plan.harvest();
        }
        assert_eq!(plan.nations[0].timber, before + loaded as i32);
        assert_eq!(plan.idle_citizens(0).count(), 5);
    }
}
