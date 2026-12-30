use super::*;

fn advance(g: &mut Game, seconds: u32) {
    for _ in 0..seconds {
        g.tick();
    }
}
fn reload(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("valid match")
}
fn site(g: &Game, k: char) -> &Site {
    g.sites.iter().find(|b| b.side == 0 && b.kind == k).unwrap()
}

#[test]
fn workshop_exit_test() {
    let mut g = Game::new(8);
    assert!(g.build_options().contains("w Toolmakers’ Camp 0/40"));
    assert!(g.build_options().contains("need engineer"));
    assert!(!g.site_command("build w 720 310"));
    assert_eq!(g.nations[0].timber, 110);
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 4);
    let b = site(&g, 'w');
    let id = b.id;
    let (_, refund) = b.refund();
    assert!((1..40).contains(&refund));
    let mut g = reload(&g);
    assert!(!g.cancel_foundation(1, id));
    assert!(g.site_command(&format!("cancel {id}")));
    assert!(!g.cancel_foundation(0, id));
    assert_eq!(g.nations[0].timber, 70 + refund);
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 8);
    let id = site(&g, 'w').id;
    assert!(g.site_command(&format!("train {id} 9")));
    assert_eq!(g.reserved(0), (25, 10));
    advance(&mut g, 6);
    assert_eq!(g.reserved(0), (0, 0));
    assert!(g.workers.iter().any(|w| w.side == 0 && w.engineer));
    assert!(g.act(0, '9', id));
    assert_eq!(g.population(0).0, 7);
    let mut g = reload(&g);
    let target = site(&g, 'w').pos;
    for w in g.workers.iter_mut().filter(|w| w.side == 0) {
        w.walk.pos = Point(180., 200.);
    }
    g.sites.iter_mut().find(|b| b.id == id).unwrap().damage = 59;
    g.units.push(Squad {
        trained_age: None,
        service: Default::default(),
        side: 1,
        id: 999,
        kind: 'r',
        lane: 0,
        walk: Walker::new(Point(target.0 + 119., target.1)),
        hp: 4,
        max_hp: 4,
    });
    g.battle();
    assert!(!g.sites.iter().any(|b| b.id == id));
    assert_eq!(g.reserved(0), (0, 0));
    assert_eq!(g.population(0).0, 6);
    g.battle();
    assert_eq!(g.population(0).0, 6);
}

fn damaged_yard_with_recruit() -> (Game, u32, Point) {
    let mut g = Game::new(3);
    assert!(g.order('b'));
    advance(&mut g, 9);
    let id = site(&g, 'b').id;
    let target = Point(500., 210.);
    assert!(g.rally(0, id, Some(target)));
    assert!(!g.rally(0, id, Some(Point(720., 330.))));
    assert!(g.act(0, 'n', id));
    advance(&mut g, 1);
    g.sites.iter_mut().find(|b| b.id == id).unwrap().damage = 20;
    assert!(g.yard_active(site(&g, 'b')));
    (g, id, target)
}
#[test]
fn retrofits_preserve_identity_orders_damage_and_rally() {
    let (mut g, id, target) = damaged_yard_with_recruit();
    let ticket = site(&g, 'b').queue[0].order;
    let wood = g.nations[0].timber;
    assert!(!g.retrofit(1, id));
    assert!(g.retrofit(0, id));
    assert!(!g.retrofit(0, id));
    assert_eq!(g.nations[0].timber, wood - 30);
    assert!(!g.act(0, 'n', id));
    advance(&mut g, 4);
    let mut g = reload(&g);
    let b = site(&g, 'b');
    assert!(!g.yard_active(b));
    assert_eq!(b.queue[0].order, ticket);
    assert_eq!(b.queue[0].remaining, 30);
    assert_eq!(b.works.remaining, 40);
    assert_eq!(g.reserved(0), (20, 0));
    advance(&mut g, 4);
    let b = site(&g, 'b');
    assert_eq!(b.id, id);
    assert!(g.yard_active(b));
    assert_eq!(b.title(), "Guard school");
    assert_eq!(b.damage * 3, b.max_hp());
    assert_eq!(b.works.rally, Some(target));
    advance(&mut g, 2);
    assert!(!g.yard_active(site(&g, 'b')));
    assert_eq!(g.units[0].walk.route.back(), Some(&target));
    assert_eq!(g.reserved(0), (0, 0));
    assert!(g.site_command(&format!("clear {id}")));
    assert!(g.site_command(&format!("repair {id}")));
    let mut g = reload(&g);
    advance(&mut g, 5);
    assert_eq!(site(&g, 'b').damage, 0);
}

#[test]
fn specialist_construction_and_bridge_maintenance() {
    let mut g = Game::new(4);
    let pos = Point(84., 294.);
    assert!(!g.start(0, '4', &[1], pos));
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 9);
    let id = site(&g, 'w').id;
    assert!(g.act(0, '9', id));
    advance(&mut g, 6);
    let eng = g.workers.iter().find(|w| w.engineer).unwrap().id;
    assert!(!g.start(0, '4', &[eng], Point(270., 480.)));
    assert!(g.start(0, '4', &[eng], pos));
    advance(&mut g, 18);
    assert!(g.has(0, '4'));
    assert_eq!(g.issue(&[1], g.map.deposits[g.map.organic]), 1);
    advance(&mut g, 18);
    assert!(g.nations[0].ledger.stone >= 24);
    g.crossings.0[0] = 12;
    let w = g.workers.iter_mut().find(|w| w.id == eng).unwrap();
    w.walk.pos = bridge(0)[0];
    let mut g = reload(&g);
    g.tick();
    assert_eq!(g.bridge_wear()[0], 10);
    let w = g.workers.iter().find(|w| w.id == eng).unwrap();
    assert_eq!(
        g.maintenance_target(w).map(Point::pixel),
        Some(bridge(0)[1].pixel())
    );
    g.crossings.0[0] = 0;
    assert!(g.maintenance_target(w).is_none());
}

#[test]
fn gates_and_retrofits_obey_faction_boundaries() {
    let mut g = Game::new(1);
    assert!(g.site_command("build 2 390 330"));
    advance(&mut g, 10);
    assert!(g.site_command("build 3 390 330"));
    advance(&mut g, 9);
    let b = site(&g, '3');
    assert!(!g.paths(0).iter().any(|block| block.contains(b.pos)));
    assert!(g.paths(1).iter().any(|block| block.contains(b.pos)));
    assert_eq!(b.range(), 0.);
    let id = b.id;
    assert!(!g.retrofit(0, id));
    g.nations[0].age = 1;
    assert!(g.retrofit(0, id));
    advance(&mut g, 8);
    assert!(site(&g, '3').range() > 0.);
    assert!(g.order('h'));
    advance(&mut g, 9);
    assert_eq!(g.population(0).1, 15);
    assert!(g.retrofit(0, site(&g, 'h').id));
    advance(&mut g, 8);
    assert_eq!(reload(&g).population(0).1, 20);
}

#[test]
fn lodge_review_is_reversible_across_saves_and_refunds_only_clubmen() {
    let mut g = Game::new(9);
    assert!(g.order('b'));
    advance(&mut g, 9);
    let id = site(&g, 'b').id;
    assert!(g.act(0, 'r', id));
    assert!(g.act(0, 'n', id));
    advance(&mut g, 1);
    let before = g.nations[0].food;
    assert!(g.act(0, '6', id));
    advance(&mut g, 6);
    let mut g = reload(&g);
    assert_eq!(site(&g, 'b').queue[0].remaining, 40);
    assert!(!g.act(0, '0', id));
    assert!(!g.act(1, '8', id));
    assert!(g.act(0, '-', id));
    assert_eq!(g.reserved(0), (35, 5));
    assert!(g.act(0, '6', id));
    assert!(g.act(0, '8', id));
    assert!(!g.act(0, '8', id));
    assert_eq!(g.nations[0].food, before + 20);
    assert_eq!(g.population(0).0, 6);
    assert_eq!(g.reserved(0), (15, 5));
    let mut g = reload(&g);
    advance(&mut g, 8);
    assert_eq!(site(&g, 'b').queue[0].remaining, 40);
    assert!(!g.act(0, 'n', id));
    advance(&mut g, 2);
    assert_eq!(g.units[0].hp, 7);
}

#[test]
fn every_faction_repairs_and_recovers_its_producer() {
    let mut g = Game::skirmish(42, 3, 3);
    advance(&mut g, 16);
    for side in 1..4 {
        assert!(g.has(side, 'b'));
        g.sites.retain(|b| b.side != side || b.kind != 'b');
        g.nations[side].keep = 90;
    }
    advance(&mut g, 25);
    let mut g = reload(&g);
    for side in 1..4 {
        assert!(g.has(side, 'b'));
        assert_eq!(g.nations[side].keep, g.keep_max(side));
    }
    for side in 0..4 {
        let id = g
            .sites
            .iter()
            .find(|b| b.side == side && b.kind == 'v')
            .unwrap()
            .id;
        let point = g.map.local(side, Point(420., 250.));
        assert!(g.rally(side, id, Some(point)));
    }
    assert_eq!(
        reload(&g)
            .sites
            .iter()
            .filter(|b| b.works.rally.is_some())
            .count(),
        4
    );
}

#[test]
fn foundry_and_cooperative_have_different_water_costs() {
    for clean in [true, false] {
        let mut g = Game::new(8);
        g.nations[0].age = 1;
        assert!(g.site_command("build w 390 330"));
        advance(&mut g, 9);
        let id = site(&g, 'w').id;
        assert!(g.act(0, if clean { '6' } else { '0' }, id));
        advance(&mut g, 8);
        let mut g = reload(&g);
        assert_eq!(g.population(0).1, if clean { 15 } else { 10 });
        assert!(g.act(0, '9', id));
        advance(&mut g, 6);
        assert_eq!(g.pollution(), u32::from(!clean));
    }
}

#[test]
fn a_pond_restores_fishing_after_a_warning() {
    let mut g = Game::new(8);
    assert!(!g.site_command("build F 390 330"));
    assert!(g.site_command("build F 485 246"));
    advance(&mut g, 12);
    assert!(g.has(0, 'F'));
    for _ in 0..6 {
        g.water.discharge()
    }
    assert_eq!(g.water.warning, 30);
    assert!(!g.water.impaired());
    let mut g = reload(&g);
    advance(&mut g, 30);
    assert!(g.water.impaired());
    let pos = site(&g, 'F').pos;
    g.issue(&[1], pos);
    advance(&mut g, 5);
    assert_eq!(site(&g, 'F').yield_left, 232);
    assert!(g.site_command("build P 390 330"));
    advance(&mut g, 14);
    assert!(g.has(0, 'P'));
    assert_eq!(g.pollution(), 5);
    assert!(!g.water.impaired());
}

#[test]
fn engineer_ballista_targets_only_hostile_buildings() {
    let mut g = Game::new(7);
    g.nations[0].age = 4;
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 9);
    let id = site(&g, 'w').id;
    assert!(g.act(0, '9', id));
    advance(&mut g, 6);
    let eng = g.workers.iter().find(|w| w.engineer).unwrap().id;
    let siege = Point(390., 100.);
    assert!(!g.start(0, '7', &[eng], siege));
    g.nations[0].program.discover(discoveries::TORSION);
    assert!(g.start(0, '7', &[eng], siege));
    advance(&mut g, 14);
    assert_eq!(site(&g, '7').firepower(), 6);
    let target = g
        .sites
        .iter_mut()
        .find(|b| b.kind == 'b' && b.side == 1)
        .unwrap();
    target.pos = Point(510., 100.);
    let id = target.id;
    assert!(g.set_truce(0, 1, true));
    g.battle();
    assert_eq!(g.sites.iter().find(|b| b.id == id).unwrap().damage, 0);
    assert!(g.set_truce(0, 1, false));
    g.battle();
    assert_eq!(g.sites.iter().find(|b| b.id == id).unwrap().damage, 6);
}

#[test]
fn exhausting_a_field_releases_its_repair_crew_and_preserves_the_last_load() {
    for kind in ['f', 'F'] {
        let mut g = Game::new(8);
        let pos = Point(485., 246.);
        assert!(g.start(0, kind, &[1, 2, 3, 4, 5], pos));
        advance(&mut g, 12);
        let id = site(&g, kind).id;
        assert_eq!(g.issue(&[1], pos), 1);
        let b = g.sites.iter_mut().find(|b| b.id == id).unwrap();
        b.yield_left = 5;
        b.damage = 20;
        g.nations[0].timber = 0;
        assert_eq!(g.issue(&[2], pos), 1);
        for _ in 0..80 {
            g.step();
            if !g.has(0, kind) {
                break;
            }
        }
        assert!(!g.has(0, kind));
        assert_eq!(g.pending(0)[0], 5);
        assert!(g.workers[1].idle());
        let mut g = reload(&g);
        advance(&mut g, 9);
        assert_eq!(g.nations[0].food, 80);
    }
}

#[test]
fn adjacent_wall_segments_can_be_targeted_independently() {
    let mut g = Game::new(7);
    assert!(g.start(0, '2', &[1], Point(390., 330.)));
    let target = Point(390., 293.);
    assert!(g.start(0, '2', &[2], target));
    let id = g.sites.last().unwrap().id;
    assert_eq!(g.issue(&[3], target), 1);
    assert_eq!(g.workers[2].job, Job::Build(id));
    let first = site(&g, '2');
    let (id, pos) = (first.id, first.pos);
    assert_eq!(g.issue(&[3], pos), 1);
    assert_eq!(g.workers[2].job, Job::Build(id));
}

#[test]
fn a_depot_going_offline_redirects_cargo_at_once() {
    let mut g = Game::new(8);
    let plot = Point(490., 540.);
    assert!(g.start(0, 'l', &[1, 2, 3, 4, 5], plot));
    advance(&mut g, 14);
    let id = site(&g, 'l').id;
    assert_eq!(g.issue(&[1], g.map.deposits[3]), 1);
    for _ in 0..80 {
        g.step();
        if g.workers[0].cargo.is_some() {
            break;
        }
    }
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().depot, id);
    assert!(g.retrofit(0, id));
    g.step();
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().depot, site(&g, 'v').id);
    let mut g = reload(&g);
    advance(&mut g, 10);
    assert_eq!(g.workers[0].profile.timber, 16);
}

#[test]
fn rival_does_not_strand_its_only_worker_in_an_unfunded_repair() {
    let mut g = Game::new(1);
    advance(&mut g, 16);
    g.workers.retain(|w| w.side == 0 || w.id == 6);
    let w = g.workers.iter_mut().find(|w| w.side == 1).unwrap();
    w.cargo = None;
    w.stop_job();
    let n = &mut g.nations[1];
    n.keep = 60;
    n.food = 0;
    n.timber = 5;
    advance(&mut g, 45);
    assert!(g.workers.iter().filter(|w| w.side == 1).count() > 1);
}

#[test]
fn a_gate_keeps_friendly_passage_and_rally_points_during_retrofit() {
    let mut g = Game::new(1);
    g.nations[0].age = 1;
    assert!(g.site_command("build 2 390 330"));
    advance(&mut g, 10);
    assert!(g.site_command("build 3 390 330"));
    advance(&mut g, 10);
    let gate = site(&g, '3');
    let (id, pos) = (gate.id, gate.pos);
    let base = site(&g, 'v').id;
    assert!(g.rally(0, base, Some(pos)));
    assert!(g.retrofit(0, id));
    assert!(g.site_command("build h 270 185"));
    assert_eq!(site(&g, 'v').works.rally, Some(pos));
    assert!(g.paths(1).iter().any(|block| block.contains(pos)));
    assert!(!g.paths(0).iter().any(|block| block.contains(pos)));
}

#[test]
fn finishing_a_damaged_foundation_does_not_authorize_extra_repair_spending() {
    let mut g = Game::new(1);
    assert!(g.order('b'));
    let id = site(&g, 'b').id;
    g.sites.iter_mut().find(|b| b.id == id).unwrap().damage = 12;
    let paid = g.nations[0].timber;
    advance(&mut g, 10);
    assert!(g.has(0, 'b'));
    assert_eq!(g.nations[0].timber, paid);
    assert_eq!(site(&g, 'b').damage, 12);
    assert!(g.site_command(&format!("repair {id}")));
    advance(&mut g, 5);
    assert_eq!(site(&g, 'b').damage, 0);
    assert!(g.nations[0].timber < paid);
}

#[test]
fn foundry_warning_runs_for_thirty_full_seconds_even_after_reload() {
    let mut g = Game::new(8);
    g.nations[0].age = 1;
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 9);
    let id = site(&g, 'w').id;
    assert!(g.retrofit(0, id));
    advance(&mut g, 8);
    for _ in 0..5 {
        g.water.discharge();
    }
    for _ in 0..7 {
        g.step();
    }
    assert!(g.act(0, '9', id));
    advance(&mut g, 3);
    assert_eq!(g.water.warning, 30);
    for _ in 0..13 {
        g.step();
    }
    let mut g = reload(&g);
    for _ in 13..299 {
        g.step();
    }
    assert!(!g.water.impaired());
    g.step();
    assert!(g.water.impaired());
}

#[test]
fn a_casualty_during_repairs_does_not_leave_the_rival_stuck() {
    let mut g = Game::new(1);
    advance(&mut g, 16);
    g.workers.retain(|w| w.side == 0 || w.id == 6);
    let w = g.workers.iter_mut().find(|w| w.side == 1).unwrap();
    w.cargo = None;
    w.stop_job();
    g.nations[1].keep = 60;
    g.nations[1].food = 0;
    g.nations[1].timber = 0;
    assert_eq!(g.workers_to(1, &[6], g.map.camps[1]), 1);
    let mut g = reload(&g);
    advance(&mut g, 45);
    assert!(g.workers.iter().filter(|w| w.side == 1).count() > 1);
}

#[test]
fn recruitment_age_survives_advancement_and_reload_without_guessing_legacy_levels() {
    let mut g = Game::new(42);
    assert!(g.site_command("build b 390 330"));
    advance(&mut g, 15);
    let id = site(&g, 'b').id;
    for age in 0..=2 {
        g.nations[0].age = age;
        assert!(g.act(0, 'n', id));
        advance(&mut g, 4);
    }
    let g = reload(&g);
    let trained: Vec<_> = g
        .units
        .iter()
        .filter(|u| u.side == 0)
        .map(|u| (u.trained_age, u.max_hp))
        .collect();
    assert_eq!(trained, [(Some(0), 6), (Some(1), 7), (Some(2), 8)]);
    let mut older = serde_json::to_value(&g).unwrap();
    older["units"][0]
        .as_object_mut()
        .unwrap()
        .remove("trained_age");
    assert_eq!(
        Game::load_json(older.to_string().as_bytes()).unwrap().units[0].trained_age,
        None
    );
    older["units"][0]["trained_age"] = serde_json::json!(3);
    assert!(Game::load_json(older.to_string().as_bytes()).is_none());
}

#[test]
fn wall_run_resumes_and_gate_reuses_the_middle_section() {
    let mut g = Game::new(1);
    let from = Point(390., 294.);
    let to = Point(390., 366.);
    let mid = Point(390., 330.);
    let crew = [1, 2, 3, 4, 5];
    assert!(!g.start(0, '3', &crew, mid));
    assert!(g.build_wall(0, &crew, from, to));
    assert_eq!(g.nations[0].timber, 86);
    assert!(!g.start(0, '3', &crew, mid));
    advance(&mut g, 5);
    let mut g = reload(&g);
    advance(&mut g, 24);
    assert_eq!(
        g.sites
            .iter()
            .filter(|b| b.kind == '2' && b.ready())
            .count(),
        3
    );
    let id = g.sites[g.gate_target(0, mid).unwrap()].id;
    assert!(!g.start(1, '3', &crew, mid));
    assert!(g.start(0, '3', &crew, mid));
    assert!(g.paths(0).iter().any(|b| b.contains(mid)));
    assert!(g.cancel_foundation(0, id));
    assert_eq!(g.nations[0].timber, 81);
    assert!(g.start(0, '3', &crew, mid));
    let mut g = reload(&g);
    advance(&mut g, 12);
    assert_eq!(site(&g, '3').id, id);
    assert!(!g.paths(0).iter().any(|b| b.contains(mid)));
    assert!(g.paths(1).iter().any(|b| b.contains(mid)));
    assert!(g.paths(0).iter().any(|b| b.contains(from)));
    assert!(g.paths(0).iter().any(|b| b.contains(to)));
    let route = |side| {
        let mut walker = Walker::new(Point(340., 330.));
        walker
            .plan(Point(450., 330.), None, &g.paths(side))
            .unwrap();
        walker.route.len()
    };
    assert_eq!(route(0), 1);
    assert!(route(1) > 1);
}

#[test]
fn wall_extensions_charge_only_new_sections_and_reject_partial_orders() {
    let mut g = Game::new(1);
    let p = Point(390., 330.);
    let q = Point(450., 330.);
    let crew = [1, 2, 3, 4, 5];
    assert!(!g.build_wall(0, &crew, q, Point(270., 330.)));
    assert!(!g.build_wall(0, &[], q, p));
    assert!(!g.wall_plan(0, p, Point(f32::INFINITY, 330.)).valid);
    assert_eq!(g.nations[0].timber, 110);
    assert!(g.build_wall(0, &crew, p, p));
    let plan = g.wall_plan(0, p, Point(450., 334.));
    assert_eq!(plan.points, vec![q]);
    assert_eq!(plan.timber, 8);
    g.nations[0].timber = 7;
    assert!(!g.build_wall(0, &crew, p, q));
    assert_eq!(g.nations[0].timber, 7);
    g.nations[0].timber = 8;
    assert!(g.build_wall(0, &[5], p, q));
    assert_eq!(g.nations[0].timber, 0);
}

#[test]
fn cancelling_the_first_section_keeps_the_crew_working() {
    let mut g = Game::new(1);
    assert!(g.build_wall(0, &[1, 2, 3, 4, 5], Point(390., 294.), Point(390., 366.)));
    let id = site(&g, '2').id;
    assert!(g.cancel_foundation(0, id));
    advance(&mut g, 22);
    assert_eq!(
        g.sites
            .iter()
            .filter(|b| b.kind == '2' && b.ready())
            .count(),
        2
    );
}

#[test]
fn converting_a_stone_wall_preserves_damage_and_reinforcement() {
    let mut g = Game::new(1);
    assert!(g.site_command("build 2 390 330"));
    advance(&mut g, 10);
    let id = site(&g, '2').id;
    assert!(g.retrofit(0, id));
    assert!(!g.site_command("build 3 390 330"));
    advance(&mut g, 9);
    g.sites.iter_mut().find(|b| b.id == id).unwrap().damage = 90;
    assert!(g.site_command("build 3 390 330"));
    let mut g = reload(&g);
    assert_eq!(site(&g, '3').hp(&g), 70);
    assert!(g.cancel_foundation(0, id));
    assert_eq!(site(&g, '2').hp(&g), 70);
    assert!(g.site_command("build 3 390 330"));
    advance(&mut g, 10);
    assert_eq!(site(&g, '3').hp(&g), 70);
    assert_eq!(site(&g, '3').range(), 0.);
}

#[test]
fn diagonal_walls_seal_the_seam_and_demolition_reopens_it() {
    for dx in [-60., 60.] {
        for dy in [-36., 36.] {
            let g = Game::new(1);
            let start = Point(390., 330.);
            let end = Point(start.0 + dx, start.1 + dy);
            let plan = g.wall_plan(0, start, end);
            assert_eq!(plan.points, vec![start, end]);
            assert_eq!(plan.timber, 16);
        }
    }
    let mut g = Game::new(1);
    let start = Point(390., 330.);
    let end = Point(450., 294.);
    assert!(g.build_wall(0, &[1, 2, 3, 4, 5], start, end));
    let id = site(&g, '2').id;
    assert!(!g.demolish(0, id));
    advance(&mut g, 20);
    let mut g = reload(&g);
    assert_eq!(
        g.paths(0)
            .iter()
            .filter(|b| b.contains(Point(420., 312.)))
            .count(),
        2
    );
    assert!(!g.demolish(0, site(&g, 'v').id));
    assert!(!g.demolish(1, id));
    let timber = g.nations[0].timber;
    assert!(g.act(0, '!', id));
    assert_eq!(g.nations[0].timber, timber);
    assert!(!g.demolish(0, id));
    assert!(!g.paths(0).iter().any(|b| b.contains(start)));
    assert!(reload(&g).paths(0).iter().any(|b| b.contains(end)));
}

#[test]
fn wall_progression_preserves_gate_core_and_checks_epoch() {
    fn advance(g: &mut Game, seconds: u32) {
        for _ in 0..seconds * 10 {
            g.step_with(|_| {});
        }
    }
    let mut g = Game::new(1);
    g.nations[0].timber = 3000;
    assert!(g.site_command("build 2 390 330"));
    advance(&mut g, 10);
    let id = site(&g, '2').id;
    for (age, (title, _)) in walls::TIERS.iter().enumerate() {
        if age > 0 {
            assert!(!g.retrofit(0, id));
        }
        g.nations[0].age = age;
        assert!(g.retrofit(0, id));
        advance(&mut g, 3);
        g = reload(&g);
        assert!(g.cancel_work(0, id));
        assert!(g.retrofit(0, id));
        advance(&mut g, 8);
        let b = site(&g, '2');
        assert_eq!(b.title(), *title);
        assert_eq!(b.max_hp(), 160 + 40 * age as i32);
        assert_eq!(b.perimeter() > 0., age >= 10);
    }
    assert!(!g.retrofit(0, id));
    assert!(g.site_command("build 3 390 330"));
    advance(&mut g, 10);
    let g = reload(&g);
    assert_eq!(site(&g, '3').max_hp(), 680);
    assert_eq!(site(&g, '3').perimeter(), 340.);
}

#[test]
fn tower_ladder_prices_gates_and_live_fire() {
    let mut g = Game::new(8);
    g.nations[0].age = 1;
    assert!(g.site_command("build t 390 330"));
    advance(&mut g, 12);
    let id = site(&g, 't').id;
    g.nations[0].timber = 3000;
    for tier in &ordnance::TIERS {
        if tier.age > 0 {
            g.nations[0].age = tier.age - 1;
            assert!(!g.retrofit(0, id));
        }
        g.nations[0].age = tier.age;
        let funds = g.nations[0].timber;
        assert!(g.retrofit(0, id), "{}", tier.name);
        assert_eq!(g.nations[0].timber, funds - tier.timber);
        assert_eq!(site(&g, 't').range(), 0.);
        g = reload(&g);
        for _ in 0..80 {
            g.step_with(|_| {});
        }
        g = reload(&g);
        let tower = site(&g, 't');
        assert_eq!(tower.hp(&g), tier.hp + tier.hp * tier.age as i32 / 20);
        assert_eq!(tower.range(), tier.range);
        assert_eq!(tower.firepower(), tier.damage);
        let Point(x, y) = tower.pos;
        let mut trial = reload(&g);
        let target = trial.workers.iter_mut().find(|w| w.side == 1).unwrap();
        let target_id = target.id;
        target.walk.pos = Point(x + tier.range + 1., y);
        trial.battle();
        assert!(trial.strikes.is_empty());
        trial
            .workers
            .iter_mut()
            .find(|w| w.side == 1)
            .unwrap()
            .walk
            .pos = Point(x + tier.range, y);
        trial.battle();
        let hit = trial.strikes[0].2.as_ref().unwrap();
        assert_eq!(hit.id, id);
        assert_eq!(hit.weapon, tier.weapon);
        assert_eq!(hit.target, target_id);
    }
    assert!(!g.retrofit(0, id));
    g.sites.iter_mut().find(|b| b.id == id).unwrap().level += 1;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn homes_keep_old_beds_until_completion_and_refund_the_current_plan() {
    let mut g = Game::new(8);
    assert!(g.site_command("build h 390 330"));
    advance(&mut g, 12);
    let id = site(&g, 'h').id;
    g.nations[0].timber = 3000;
    for h in &engineering::HOMES {
        let capacity = g.population(0).1;
        if h.age > 0 {
            g.nations[0].age = h.age - 1;
            assert!(!g.retrofit(0, id));
        }
        g.nations[0].age = h.age;
        let funds = g.nations[0].timber;
        let cost = site(&g, 'h').next_design().unwrap().timber;
        assert!(g.retrofit(0, id));
        assert!(g.cancel_work(0, id));
        assert_eq!(g.nations[0].timber, funds - cost + cost * 3 / 4);
        assert!(g.retrofit(0, id));
        assert_eq!(g.population(0).1, capacity);
        g = reload(&g);
        for _ in 0..80 {
            g.step_with(|_| {});
        }
        assert_eq!(g.population(0).1, 10 + h.beds);
    }
    assert!(!g.retrofit(0, id));
    assert_eq!(site(&reload(&g), 'h').title(), "Garden Arcology");
}

#[test]
fn epoch_health_preserves_damage_and_migrates_once() {
    let mut g = Game::new(8);
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 12);
    let index = g.sites.iter().position(|b| b.kind == 'w').unwrap();
    g.sites[index].damage = 9;
    g.nations[0].keep = 83;
    for age in 1..AGES.len() {
        g.nations[0].advancement = 1;
        g.step_with(|_| {});
        let workshop = &g.sites[index];
        assert_eq!(workshop.hp(&g), 51 + 3 * age as i32);
        assert_eq!(g.nations[0].keep, 83 + 5 * age as i32);
        assert_eq!(g.keep_max(1), 100);
    }
    let mut old: serde_json::Value = serde_json::from_str(&g.save_json()).unwrap();
    old.as_object_mut().unwrap().remove("epoch_health");
    old["nations"][0]["keep"] = 83.into();
    let migrated = Game::load_json(old.to_string().as_bytes()).unwrap();
    assert_eq!(reload(&migrated).nations[0].keep, g.nations[0].keep);
    g.nations[0].keep = g.keep_max(0) + 1;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn late_start_repair_reaches_the_new_cap() {
    let mut g = Game::new(8);
    assert!(g.opening_epoch(5));
    assert_eq!(g.keep_max(0), 145);
    assert_eq!(g.nations[1].keep, 145);
    g.nations[0].keep -= 3;
    assert!(g.site_command(&format!("repair {}", g.sites[0].id)));
    advance(&mut g, 8);
    assert_eq!(g.nations[0].keep, 145);
    assert!(g.site_command("build w 390 330"));
    advance(&mut g, 15);
    assert_eq!(site(&g, 'w').hp(&g), 75);
    assert_eq!(reload(&g).keep_max(0), 145);
}

#[test]
fn packing_only_recovers_intact_temporary_caches_once() {
    for (age, damage, upgraded, refund) in [
        (0, 0, false, 12),
        (1, 0, false, 0),
        (0, 1, false, 0),
        (0, 0, true, 0),
    ] {
        let mut g = Game::new(1);
        g.nations[0].age = age;
        let id = g.id();
        let mut cache = Site::foundation(0, 'l', id, Point(390., 330.));
        cache.work = 100;
        cache.damage = damage;
        cache.works.upgraded = upgraded;
        g.sites.push(cache);
        let before = g.nations[0].timber;
        assert!(!g.demolish(1, id));
        assert!(g.act(0, '!', id));
        assert!(!g.act(0, '!', id));
        assert_eq!(reload(&g).nations[0].timber, before + refund);
    }
}

#[test]
fn repair_scaffold_needs_a_funded_crew_at_the_damaged_site() {
    let mut g = Game::new(8);
    let active = |g: &Game| g.sites[0].work_crew(g).1;
    g.nations[0].keep -= 3;
    assert!(!active(&g));
    g.workers[0].job = Job::Build(g.sites[0].id);
    g.workers[0].walk.pos = g.sites[1].pos;
    assert!(!active(&g));
    g.workers[0].walk.pos = g.sites[0].pos;
    g.nations[0].change(Resource::Timber, 1);
    assert!(active(&g));
    let supply = g.nations[0].balance(Resource::Timber);
    g.nations[0].change(Resource::Timber, -supply);
    assert!(!active(&g));
    g.nations[0].change(Resource::Timber, 1);
    g.nations[0].keep += 3;
    assert!(!active(&g));
}
