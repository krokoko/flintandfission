use super::*;

fn step(g: &mut Game, n: u32) {
    for _ in 0..n {
        g.step_with(|_| {});
    }
}
fn site(g: &mut Game, side: usize, k: char, p: Point) -> u32 {
    let id = g.id();
    let mut b = Site::foundation(side, k, id, p);
    b.work = 100;
    g.sites.push(b);
    id
}
fn soldier(g: &mut Game, side: usize, kind: char, p: Point) -> u32 {
    let id = g.id();
    let hp = g.recruit_hp(side, kind, false);
    g.units.push(Squad {
        trained_age: Some(0),
        service: Default::default(),
        side,
        lane: 0,
        id,
        kind,
        walk: Walker::new(p),
        max_hp: hp,
        hp,
    });
    id
}

#[test]
fn tower_seals_both_wall_seams() {
    let mut g = Game::new(1);
    g.nations[0].age = 1;
    assert!(g.site_command("build t 390 330"));
    step(&mut g, 110);
    let wood = g.nations[0].timber;
    assert!(g.build_wall(0, &[1, 2, 3, 4, 5], Point(390., 294.), Point(390., 366.)));
    assert_eq!(wood - g.nations[0].timber, 16);
    step(&mut g, 200);
    let paths = g.paths(1);
    for y in [312., 348.] {
        assert_eq!(
            paths
                .blocks
                .iter()
                .filter(|b| b.contains(Point(390., y)))
                .count(),
            2
        );
        let mut w = Walker::new(Point(340., y));
        w.plan(Point(450., y), None, &paths).unwrap();
        assert!(w.route.len() > 1);
        for _ in 0..100 {
            w.advance(2.);
            assert!(!paths.blocks.iter().any(|b| b.contains(w.pos)));
        }
        assert_eq!(w.pos, Point(450., y));
    }
    g.sites.retain(|b| b.kind != 't');
    let mut w = Walker::new(Point(340., 330.));
    w.plan(Point(450., 330.), None, &g.paths(1)).unwrap();
    assert_eq!(w.route.len(), 1);
}

#[test]
fn bronze_training_requires_age_and_elapsed_time() {
    let mut g = Game::new(1);
    g.nations[0].timber = 200;
    g.nations[0].food = 200;
    assert!(!g.site_command("build D 390 330"));
    g.nations[0].age = 2;
    assert!(g.site_command("build D 390 330"));
    step(&mut g, 110);
    let yard = g.sites.iter().find(|b| b.kind == 'D').unwrap().id;
    let workshop = site(&mut g, 0, 'w', Point(270., 185.));
    assert!(!g.act(0, 'R', yard));
    assert!(g.act(0, 'S', yard));
    assert!(g.act(0, 'R', workshop));
    step(&mut g, 79);
    assert!(g.units.is_empty());
    step(&mut g, 40);
    assert_eq!(g.units.len(), 1);
    assert_eq!(g.units[0].kind, 'S');
    step(&mut g, 1);
    assert_eq!(g.units[1].kind, 'R');
}
#[test]
fn veteran_resumes_after_save_and_keeps_wounds() {
    let mut g = Game::new(1);
    let id = soldier(&mut g, 0, 'n', Point(428., 330.));
    assert!(!g.retrain(0, id));
    g.nations[0].age = 2;
    assert!(!g.retrain(0, id));
    let yard = site(&mut g, 0, 'D', Point(390., 330.));
    g.units[0].hp -= 3;
    g.units[0].service.blows = 2;
    assert!(g.direct(id, Point(480., 360.)));
    let before = (g.nations[0].food, g.nations[0].timber);
    assert!(g.site_command(&format!("retrain {id}")));
    assert!(!g.retrain(0, id));
    assert!(!g.direct(id, Point(500., 360.)));
    assert_eq!(
        (g.nations[0].food, g.nations[0].timber),
        (before.0 - 15, before.1 - 10)
    );
    step(&mut g, 49);
    let mut loaded = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(loaded.drilling(id), Some(1));
    assert_eq!(loaded.units[0].walk.pos, Point(428., 330.));
    step(&mut loaded, 1);
    let u = &loaded.units[0];
    assert_eq!(
        (
            u.id,
            u.kind,
            u.max_hp - u.hp,
            u.service.blows,
            u.trained_age
        ),
        (id, 'S', 3, 2, Some(0))
    );
    assert!(u.service.promoted.is_some());
    step(&mut loaded, 1);
    assert_ne!(loaded.units[0].walk.pos, Point(428., 330.));
    g.sites.retain(|b| b.id != yard);
    step(&mut g, 2);
    assert_eq!(g.units[0].kind, 'n');
    assert!(g.direct(id, Point(500., 360.)));
}

#[test]
fn flank_breaks_the_shield_screen_at_a_gate() {
    for (shooter, breached) in [(Point(410., 230.), true), (Point(310., 330.), false)] {
        let mut g = Game::new(1);
        g.nations[0].age = 2;
        let gate = site(&mut g, 1, '3', Point(450., 330.));
        let ram = soldier(&mut g, 0, 'R', Point(410., 330.));
        soldier(&mut g, 0, 'S', Point(410., 290.));
        soldier(&mut g, 1, 'r', shooter);
        for t in 1..=12 {
            g.time = t;
            g.battle();
        }
        assert_eq!(g.sites.iter().all(|b| b.id != gate), breached);
        assert_eq!(g.units.iter().any(|u| u.id == ram), breached);
    }
}

#[test]
fn ram_approaches_the_near_face_and_ignores_infantry() {
    let mut g = Game::new(1);
    g.nations[0].age = 2;
    let id = soldier(&mut g, 0, 'R', Point(470., 330.));
    soldier(&mut g, 1, 'n', Point(470., 300.));
    g.battle();
    assert_eq!(g.units[0].service.blows, 0);
    let gate = Point(390., 330.);
    site(&mut g, 1, '3', gate);
    assert!(g.direct(id, gate));
    assert_eq!(g.units[0].walk.route.back(), Some(&Point(429., 330.)));
}

#[test]
fn a_lost_veteran_frees_the_yard_and_invalidates_a_stale_save() {
    let mut g = Game::new(1);
    g.nations[0].age = 2;
    let yard = site(&mut g, 0, 'D', Point(390., 330.));
    let id = soldier(&mut g, 0, 'n', Point(428., 330.));
    assert!(g.retrain(0, id));
    g.units[0].id += 100;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    g.units[0].id = id;
    g.units[0].hp = 0;
    g.battle();
    assert!(g.drilling(id).is_none());
    assert!(g.act(0, 'S', yard));
}

#[test]
fn diagonal_wall_can_join_a_legacy_tower_in_either_build_order() {
    let mut g = Game::new(1);
    g.nations[0].age = 1;
    let anchor = Point(390., 330.);
    let end = Point(450., 294.);
    site(&mut g, 0, 't', Point(389.7, 330.2));
    let plan = g.wall_plan(0, anchor, end);
    assert!(plan.valid);
    assert_eq!(plan.points, [end]);
    assert!(!g.placeable(1, '2', end));
    site(&mut g, 0, '2', end);
    let paths = g.paths(1);
    assert_eq!(
        paths
            .blocks
            .iter()
            .filter(|b| b.contains(Point(420., 312.)))
            .count(),
        2
    );
    g.sites.retain(|b| b.kind != 't');
    assert!(g.placeable(0, 't', anchor));
}

#[test]
fn gate_target_is_the_closest_section_even_when_the_wall_was_built_first() {
    let mut g = Game::new(1);
    g.nations[0].age = 2;
    let id = soldier(&mut g, 0, 'R', Point(470., 330.));
    site(&mut g, 1, '2', Point(390., 294.));
    site(&mut g, 1, '3', Point(390., 330.));
    assert_eq!(g.issue(&[id], Point(390., 330.)), 1);
    assert_eq!(g.units[0].walk.route.back(), Some(&Point(429., 330.)));
}
#[test]
fn patrol_waypoints_hold_and_retreat_survive_combat() {
    let mut g = Game::new(1);
    let start = Point(360., 330.);
    let end = Point(470., 330.);
    let id = soldier(&mut g, 0, 'n', start);
    assert_eq!(g.maneuver(&[id], 't', end, 0), 1);
    step(&mut g, 24);
    assert!(g.units[0].walk.pos.0 < 470.);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(g.units[0].service.orders.patrol, Some(end));
    assert_eq!(g.maneuver(&[id], 'h', start, 0), 1);
    let held = g.units[0].walk.pos;
    soldier(&mut g, 1, 'r', Point(held.0, 235.));
    g.march();
    assert_eq!(g.units[0].walk.pos, held);
    assert_eq!(g.maneuver(&[id], 'f', start, 0), 1);
    g.march();
    assert!(g.units[0].walk.pos.1 < held.1);
    g.units.pop();
    step(&mut g, 30);
    assert_eq!(g.units[0].walk.pos, start);
    assert!(g.direct(id, end));
    assert_eq!(g.maneuver(&[id], 'q', start, 0), 1);
    assert_eq!(g.maneuver(&[id], 'q', Point(720., 330.), 0), 0);
    step(&mut g, 45);
    assert_eq!(g.units[0].walk.pos, start);
    soldier(&mut g, 1, 'n', Point(372., 330.));
    assert_eq!(g.maneuver(&[id], 'r', end, 0), 1);
    g.march();
    g.battle();
    assert!(g.units[0].walk.pos.0 < 360.);
    assert_eq!(g.units[0].service.blows, 0);
}

#[test]
fn escorts_follow_allies_and_release_on_loss() {
    let mut g = Game::new(2);
    let id = soldier(&mut g, 0, 'S', Point(460., 330.));
    let worker = g.workers[0].id;
    let enemy = soldier(&mut g, 1, 'n', Point(970., 330.));
    for target in [id, enemy, 0] {
        assert_eq!(g.maneuver(&[id], 'e', KEEPS[0], target), 0)
    }
    assert_eq!(g.maneuver(&[id], 'e', KEEPS[0], worker), 1);
    step(&mut g, 45);
    assert!(g.units[0].walk.pos.distance(g.workers[0].walk.pos) <= 38.);
    g.workers.remove(0);
    g.march();
    assert!(g.units[0].service.orders.follow.is_none());
}
#[test]
fn opposing_bridge_columns_leave_room_and_reach_both_banks() {
    let mut g = Game::new(1);
    let deck = bridge(0);
    for side in [0, 0, 1, 1] {
        soldier(&mut g, side, 'd', deck[side * 2]);
        g.units
            .last_mut()
            .unwrap()
            .walk
            .direct(deck[2 - side * 2], Some(0));
    }
    g.march();
    assert_ne!(g.units[0].walk.pos, g.units[1].walk.pos);
    assert_ne!(g.units[2].walk.pos, g.units[3].walk.pos);
    step(&mut g, 150);
    for u in &g.units {
        assert_eq!(u.walk.pos, deck[2 - u.side * 2]);
    }
}
#[test]
fn medic_rescue_and_guard_defense_are_personal_events() {
    let mut g = Game::new(1);
    for n in &mut g.nations {
        n.age = 2
    }
    let guard = soldier(&mut g, 0, 'S', Point(320., 330.));
    soldier(&mut g, 0, 'M', Point(290., 330.));
    soldier(&mut g, 1, 'L', Point(343., 330.));
    g.units[0].hp = 1;
    g.units[2].hp = 3;
    g.time = 2;
    g.battle();
    assert_eq!(g.units.len(), 2);
    let g = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(g.units[0].service.wound, Some((2, 'L', 2)));
    assert_eq!(g.units[0].service.deeds[0].ally, g.sites[0].id);
    assert_eq!(g.units[1].service.deeds[0].ally, guard);
    assert!(g.units[1].service.deeds[0].rescued);
    assert_eq!(g.units[1].service.treatment, Some((2, guard)));
}

#[test]
fn medic_records_only_actual_treatment() {
    let mut g = Game::new(1);
    soldier(&mut g, 0, 'M', Point(290., 330.));
    let guard = soldier(&mut g, 0, 'S', Point(320., 330.));
    g.time = 2;
    g.tend_wounded(&Default::default());
    assert_eq!(g.units[0].service.treatment, None);
    g.units[1].hp -= 1;
    g.time = 3;
    g.tend_wounded(&Default::default());
    assert_eq!(g.units[0].service.treatment, None);
    g.time = 4;
    g.tend_wounded(&Default::default());
    assert_eq!(g.units[0].service.treatment, Some((4, guard)));
}
#[test]
fn reload_follows_a_real_shot_and_survives_a_checkpoint() {
    for kind in ['Ä', 'Æ'] {
        let mut g = Game::new(1);
        g.nations[0].age = epochs::era(kind);
        g.nations[1].age = 2;
        soldier(&mut g, 0, kind, Point(320., 330.));
        g.time = 2;
        g.battle();
        assert_eq!(g.units[0].service.reload_started, None);
        soldier(&mut g, 1, 'S', Point(405., 330.));
        g.time = 3;
        g.battle();
        assert_eq!(g.units[0].service.reload_started, None);
        g.time = 4;
        g.battle();
        let g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(g.units[0].service.reload_started, Some(4));
    }
}
#[test]
fn bow_volley_and_alert_boundary_respect_sight() {
    let mut g = Game::new(1);
    g.enable_scouting();
    soldier(&mut g, 0, 'B', Point(340., 330.));
    soldier(&mut g, 1, 'L', Point(496., 330.));
    g.march();
    assert_eq!(g.units[0].walk.pos, Point(340., 330.));
    g.units[1].walk.pos = Point(495., 330.);
    assert!(g.sight(0).sees(g.units[1].walk.pos));
    g.march();
    assert!(g.units[0].walk.pos.0 > 340.);
    g.time = 1;
    g.battle();
    assert_eq!(g.units[0].service.blows, 0);
    g.time = 2;
    g.battle();
    assert_eq!(g.units[0].service.blows, 1);
}

#[test]
fn infirmary_uses_best_operating_ward_and_never_heals_the_enemy() {
    let mut g = Game::new(1);
    assert!(!g.site_command("build I 390 330"));
    g.nations[0].age = 2;
    assert!(g.site_command("build I 390 330"));
    step(&mut g, 120);
    assert!(g.sites.last().unwrap().operating());
    soldier(&mut g, 0, 'S', Point(430., 330.));
    soldier(&mut g, 1, 'n', Point(450., 330.));
    g.workers[0].walk.pos = Point(350., 330.);
    g.workers[0].hp = 1;
    for u in &mut g.units {
        u.hp = 1
    }
    g.infirmaries();
    assert_eq!((g.units[0].hp, g.units[1].hp, g.workers[0].hp), (2, 1, 2));
    let ward = g.sites.last().unwrap().id;
    assert_eq!(g.ward_visits.get(&ward), Some(&2));
    assert!(!g.act(0, '0', ward));
    g.nations[0].age = 5;
    assert!(g.act(0, '0', ward));
    g.infirmaries();
    assert_eq!(g.units[0].hp, 2);
    assert!(g.ward_visits.is_empty());
    g.units.pop();
    step(&mut g, 80);
    assert!(g.sites.last().unwrap().works.upgraded);
    g.units[0].hp = 2;
    site(&mut g, 0, 'I', Point(485., 330.));
    g.infirmaries();
    assert_eq!(g.units[0].hp, 4);
    assert_eq!(g.ward_visits.len(), 1);
    assert!(g.ward_visits.contains_key(&ward));
}
#[test]
fn escort_breaches_a_gate_unless_a_raider_flanks_it() {
    for flank in [false, true] {
        let mut g = Game::new(1);
        for n in &mut g.nations {
            n.age = 2;
        }
        let gate = site(&mut g, 1, '3', Point(450., 330.));
        let ram = soldier(&mut g, 0, 'R', Point(410., 330.));
        let guard = soldier(&mut g, 0, 'S', Point(410., 295.));
        soldier(&mut g, 1, 'r', Point(410., 230.));
        if flank {
            soldier(&mut g, 1, 'L', Point(385., 330.));
        }
        assert_eq!(g.maneuver(&[guard], 'e', KEEPS[0], ram), 1);
        step(&mut g, 120);
        assert_eq!(g.sites.iter().any(|b| b.id == gate), flank);
        assert_eq!(g.units.iter().any(|u| u.id == ram), !flank);
    }
}

#[test]
fn cancelling_a_drill_releases_the_veteran() {
    let mut g = Game::new(1);
    let id = soldier(&mut g, 0, 'n', Point(428., 330.));
    g.nations[0].age = 2;
    site(&mut g, 0, 'D', Point(390., 330.));
    assert!(g.retrain(0, id));
    step(&mut g, 20);
    let f = g.nations[0].food;
    assert!(!g.cancel_work(1, id));
    assert!(g.act(0, '-', id));
    assert!(!g.cancel_work(0, id));
    assert_eq!(g.nations[0].food, f + 6);
    assert!(g.retrain(0, id));
}

#[test]
fn military_academy_reports_the_active_veterans_actual_rate() {
    let mut g = Game::new(1);
    g.nations[0].age = 2;
    let id = soldier(&mut g, 0, 'n', Point(428., 330.));
    site(&mut g, 0, 'D', Point(390., 330.));
    assert_eq!(g.drill_rate(id), 1);
    g.sites.last_mut().unwrap().finish_upgrade();
    assert_eq!(g.drill_rate(id), 2);
    assert!(g.retrain(0, id));
    step(&mut g, 24);
    assert_eq!(g.drilling(id), Some(g.drill_rate(id)));
    step(&mut g, 1);
    assert_eq!(g.units[0].kind, 'S');
}

#[test]
fn swamp_penalty_tracks_equipment_type_across_epochs() {
    let mut g = Game::frontier(
        42,
        1,
        1,
        map::Terrain {
            regions: 2,
            ..Default::default()
        },
    );
    let p = g.map.regions[0].pos;
    for (age, k, heavy) in [
        (0, 'n', false),
        (13, 'n', false),
        (13, 'M', false),
        (13, 'Ð', false),
        (2, 'S', true),
        (13, 'Ï', true),
        (13, 'Õ', true),
    ] {
        g.nations[0].age = age;
        let mut advance_at = |dy| {
            let start = Point(p.0, p.1 + dy);
            let id = soldier(&mut g, 0, k, start);
            assert!(g.direct(id, Point(start.0 + 60., start.1)));
            g.march();
            start.distance(g.units.pop().unwrap().walk.pos)
        };
        let road = advance_at(0.);
        let mud = advance_at(45.);
        assert!(road > 0.);
        assert!(
            (mud / road - if heavy { 0.5 } else { 1. }).abs() < 0.001,
            "{k} at age {age}"
        );
    }
}

#[test]
fn fog_requires_a_spotter_for_tower_fire_and_automatic_pursuit() {
    for side in 0..2 {
        let mut g = Game::new(1);
        g.dynamic_weather = true;
        g.time = 61;
        let origin = Point(600., 190.);
        let target = Point(600., 345.);
        site(&mut g, side, 't', origin);
        soldier(&mut g, 1 - side, 'n', target);
        let hp = g.units[0].hp;
        g.battle();
        assert!(g.units[0].hp < hp, "revealed maps allow fire at full range");
        let hp = g.units[0].hp;
        g.enable_scouting();
        soldier(&mut g, side, 'n', origin);
        assert!(!g.sight(side).sees(target));
        g.battle();
        assert_eq!(g.units[0].hp, hp);
        g.march();
        assert_eq!(g.units[1].walk.pos, origin);
        soldier(&mut g, side, 'd', Point(590., 270.));
        assert!(g.sight(side).sees(target));
        g.battle();
        assert!(g.units[0].hp < hp);
        g.march();
        assert_ne!(g.units[1].walk.pos, origin);
    }
}

#[test]
fn supporting_fire_needs_an_available_escort() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    let p = Point(390., 330.);
    site(&mut g, 0, 'D', p);
    let id = soldier(&mut g, 0, 'n', Point(435., 330.));
    assert!(g.ranged_support(0, p));
    assert!(g.retrain(0, id));
    assert!(!g.ranged_support(0, p));
    assert!(g.cancel_work(0, id));
    assert_eq!(g.maneuver(&[id], 'r', p, 0), 1);
    assert!(!g.ranged_support(0, p));
}

#[test]
fn exposed_survivor_retreats_and_regroup_clock_survives_reload() {
    let mut g = Game::new(3);
    g.enable_scouting();
    soldier(&mut g, 0, 'n', Point(950., 330.));
    g.units[0].hp = 2;
    soldier(&mut g, 1, 'n', Point(1000., 330.));
    g.withdraw_exposed(0, Some(&g.sight(0)));
    assert!(!g.units[0].service.orders.withdrawing());
    soldier(&mut g, 1, 'n', Point(1030., 330.));
    g.withdraw_exposed(0, Some(&g.sight(0)));
    assert!(g.units[0].service.orders.withdrawing());
    assert!(!g.units[0].walk.route.is_empty());
    for t in [4, 19, 33, 39] {
        g.time = t;
        g.nations[0].record.casualty(false, t);
        g.nations[0].record.note_field_loss(t);
        assert_eq!(g.regrouping(0), t >= 33);
    }
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    copy.time = 45;
    assert!(copy.regrouping(0));
    assert!(!copy.regrouping(1));
    copy.time += 1;
    assert!(!copy.regrouping(0));
}

#[test]
fn artillery_uses_only_recently_spotted_towers() {
    let mut g = Game::new(3);
    let p = Point(1050., 330.);
    site(&mut g, 1, 't', p);
    g.enable_scouting();
    let center = g.sites[0].id;
    g.scout(0, center);
    assert_eq!(g.battery_near(0, p), None);
    soldier(&mut g, 0, 'd', Point(950., 330.));
    g.scout(0, center);
    assert_eq!(g.battery_near(0, p), Some(p));
    g.units.clear();
    g.sites.pop();
    g.time = 59;
    g.scout(0, center);
    assert_eq!(g.battery_near(0, p), Some(p));
    g.time += 1;
    assert_eq!(g.battery_near(0, p), None);
}

#[test]
fn counter_orders_require_sight_payment_and_a_free_queue_slot() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    g.enable_scouting();
    site(&mut g, 0, producer('L').unwrap(), Point(390., 330.));
    soldier(&mut g, 1, 'r', Point(1050., 330.));
    assert!(!g.counter_recruit(0, Some(&g.sight(0)), false));
    g.units[0].walk.pos = Point(425., 330.);
    let food = g.nations[0].food;
    assert!(g.counter_recruit(0, Some(&g.sight(0)), true));
    assert_eq!(g.sites.last().unwrap().queue[0].kind, 'L');
    assert_eq!(food - g.nations[0].food, cost('L', 2).0);
    assert!(!g.counter_recruit(0, Some(&g.sight(0)), true));
}

#[test]
fn facing_a_tower_musters_a_party_and_orders_a_paid_ram() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    site(&mut g, 1, 't', Point(1050., 330.));
    site(&mut g, 0, producer('R').unwrap(), Point(390., 330.));
    g.time = 8;
    assert!(!g.assault_ready(0));
    assert!(g.counter_recruit(0, None, false));
    assert_eq!(g.sites.last().unwrap().queue[0].kind, 'R');
    for x in [450., 480., 510.] {
        soldier(&mut g, 0, 'n', Point(x, 330.));
    }
    assert!(g.assault_ready(0));
}

#[test]
fn starving_town_spends_last_timber_on_farm() {
    let mut g = Game::new(3);
    g.stock[..2].fill(0);
    g.nations[0].food = 0;
    g.nations[0].timber = cost('f', 0).1;
    g.computer(0);
    assert!(g.sites.iter().any(|b| b.side == 0 && b.kind == 'f'));
    assert_eq!(g.nations[0].timber, 0);
}

#[test]
fn last_worker_can_recover_from_food_exhaustion() {
    let mut g = Game::new(3);
    g.workers.retain(|w| w.side != 0 || w.id == 1);
    g.stock[..2].fill(0);
    g.nations[0].food = 0;
    g.nations[0].timber = cost('f', 0).1;
    g.computer(0);
    assert!(g.sites.iter().any(|b| b.side == 0 && b.kind == 'f'));
    // The original builder was reassigned before completing the foundation.
    g.workers
        .iter_mut()
        .find(|w| w.side == 0)
        .unwrap()
        .stop_job();
    for _ in 0..600 {
        g.step_with(|g| g.computer(0));
    }
    assert!(g.nations[0].record.credits[0] > 0);
    assert!(g.workers.iter().filter(|w| w.side == 0).count() > 1);
}

#[test]
fn lone_lumberjack_switches_to_food_to_restore_the_workforce() {
    let mut g = Game::new(3);
    g.workers.retain(|w| w.side != 0 || w.id == 1);
    let farm = site(&mut g, 0, 'f', Point(390., 330.));
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    assert_eq!(g.workers_to(0, &[1], g.map.deposits[2]), 1);
    g.computer(0);
    assert_eq!(
        g.workers.iter().find(|w| w.side == 0).unwrap().job,
        Job::Farm(farm)
    );
}

#[test]
fn emergency_recruitment_avoids_a_besieged_settlement() {
    let mut g = Game::new(3);
    g.enable_scouting();
    g.workers.retain(|w| w.side != 0);
    g.nations[0].food = 0;
    let safe = site(&mut g, 0, 'v', Point(580., 330.));
    soldier(&mut g, 1, 'n', Point(240., 330.));
    g.computer(0);
    let town = g.sites.iter().find(|b| b.id == safe).unwrap();
    assert!(town.queue.iter().any(|job| job.kind == 'c'));
}

#[test]
fn busy_town_does_not_block_emergency_recruitment_elsewhere() {
    let mut g = Game::new(3);
    let first = g.sources(0, 'c').unwrap();
    assert!(g.act(0, 'd', first));
    g.workers.retain(|w| w.side != 0);
    let safe = site(&mut g, 0, 'v', Point(580., 330.));
    g.computer(0);
    assert!(
        g.sites
            .iter()
            .any(|b| b.id == safe && b.queue.iter().any(|j| j.kind == 'c'))
    );
    g.computer(0);
    assert_eq!(
        g.sites
            .iter()
            .flat_map(|b| &b.queue)
            .filter(|j| j.kind == 'c')
            .count(),
        1
    );
}

#[test]
fn renew_farm_before_final_load_and_staff_the_replacement() {
    let mut g = Game::new(3);
    let old = site(&mut g, 0, 'f', Point(390., 330.));
    g.sites.last_mut().unwrap().yield_left = 16;
    g.stock[..2].fill(0);
    g.nations[0].food = 60;
    g.nations[0].timber = 20;
    g.computer(0);
    assert!(
        g.sites
            .iter()
            .any(|b| b.side == 0 && b.kind == 'f' && b.id != old)
    );
    assert_eq!(g.nations[0].timber, 0);
    let replacement = g.sites.last().unwrap().id;
    for _ in 0..250 {
        g.step_with(|g| g.computer(0));
        if g.workers.iter().any(|w| w.job == Job::Farm(replacement)) {
            return;
        }
    }
    panic!("replacement farm never staffed");
}

#[test]
fn siege_and_escort_target_the_tower_while_raiders_flank() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    let tower = Point(1050., 260.);
    site(&mut g, 1, 't', tower);
    for k in ['S', 'R', 'L'] {
        soldier(&mut g, 0, k, Point(390., 330.));
    }
    g.time = 8;
    let assault = g.assault(0, KEEPS[1]).unwrap();
    let paths = g.paths(0);
    for u in &mut g.units {
        assert!(assault.route(u, &g.map, &paths).is_some());
        if u.kind == 'L' {
            assert!(u.walk.route.contains(&Point(KEEPS[1].0, 540.)));
            assert_eq!(u.walk.route.back(), Some(&Point(KEEPS[1].0, 372.)));
        } else {
            assert!(u.walk.route.back().unwrap().distance(tower) < 40.);
        }
    }
}

#[test]
fn scouting_and_losses_shape_research_until_reports_expire() {
    use Finding::*;
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    g.enable_scouting();
    site(&mut g, 1, 't', Point(1050., 330.));
    soldier(&mut g, 0, 'n', Point(390., 330.));
    soldier(&mut g, 0, 'R', Point(450., 330.));
    assert_eq!(g.optional_upgrade(0), Some('n'));
    soldier(&mut g, 0, 'd', Point(980., 330.));
    g.scout(0, g.sites[0].id);
    g.units.pop();
    g.time = 20;
    for t in [6, 7] {
        g.nations[0].record.casualty(false, t);
        g.nations[0].record.note_field_loss(t);
    }
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    let choices = [Hydraulics, Spans];
    assert_eq!(g.optional_upgrade(0), Some('R'));
    assert_eq!(g.choose_finding(0, choices), '2');
    g.time = 60;
    assert_eq!(g.optional_upgrade(0), Some('n'));
    assert_eq!(g.choose_finding(0, choices), '1');
    g.nations[0].food = 0;
    site(&mut g, 0, 'f', Point(390., 330.));
    assert_eq!(g.choose_finding(0, [Hydraulics, Irrigation]), '2');
    assert_eq!(g.choose_finding(0, choices), '1');
}

#[test]
fn bronze_town_invests_food_before_the_timber_runs_out() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    g.stock[2..4].fill(16);
    g.nations[0].timber = 10;
    g.nations[0].food = 55;
    g.computer(0);
    assert!(g.sites.iter().any(|b| b.side == 0 && b.kind == 'X'));
    assert_eq!(g.nations[0].food, 0);
}

#[test]
fn early_armies_muster_before_a_flank_and_keep_the_route_on_reload() {
    let mut g = Game::new(3);
    g.nations[1].age = 1;
    site(&mut g, 1, 't', Point(1050., 260.));
    g.time = 8;
    for x in [330., 360., 390.] {
        soldier(&mut g, 0, 'n', Point(x, 330.));
    }
    assert!(g.assault(0, KEEPS[1]).is_none());
    soldier(&mut g, 0, 'n', Point(420., 330.));
    g.computer(0);
    assert!(
        g.units
            .iter()
            .all(|u| u.walk.route.contains(&Point(KEEPS[1].0, 540.)) && u.walk.order != 0)
    );
    let mut restored = Game::load_json(g.save_json().as_bytes()).unwrap();
    step(&mut g, 40);
    step(&mut restored, 40);
    assert_eq!(g.save_json(), restored.save_json());
}

#[test]
fn mirrored_barracks_release_infantry_on_matching_edges() {
    let mut g = Game::new(3);
    for side in 0..2 {
        let pos = g.map.local(side, Point(390., 330.));
        let building = site(&mut g, side, 'b', pos);
        assert!(g.act(side, 'n', building));
    }
    step(&mut g, duration('n'));
    assert_eq!(g.units.len(), 2);
    assert_eq!(g.map.local(1, g.units[0].walk.pos), g.units[1].walk.pos);
}

#[test]
fn mirrored_attackers_approach_the_near_face() {
    let mut g = Game::new(3);
    let target = Point(390., 330.);
    soldier(&mut g, 1, 'n', Point(550., 330.));
    let attack = g.assault(1, target).unwrap();
    let paths = g.paths(1);
    assert!(attack.route(&mut g.units[0], &g.map, &paths).is_some());
    assert_eq!(g.units[0].walk.route.back(), Some(&Point(428., 330.)));
}

#[test]
fn exhausted_town_recovers_through_delivery_and_paid_construction() {
    let mut g = Game::new(3);
    g.stock.fill(0);
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    g.workers.retain(|w| w.side != 0);
    for _ in 0..600 {
        g.step_with(|g| g.computer(0));
    }
    assert_eq!(g.nations[0].timber, 0);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    for _ in 0..1500 {
        g.step_with(|g| g.computer(0));
        if g.nations[0].record.credits[0] > 0 {
            break;
        }
    }
    assert!(g.nations[0].record.credits[0] > 0);
    assert_eq!(g.nations[0].record.credits[1], 20);
    assert_eq!(g.nations[0].record.debits[1], 20);
}

#[test]
fn saved_epoch_milestones_drive_rebuilding_and_defense() {
    use strategy::{Doctrine::Scholar, Priority::*};
    let mut g = Game::new(5);
    assert!(g.opening_epoch(2));
    g.time = 200;
    g.nations[0].record.epochs.push((180, 2));
    for x in [330., 360., 390.] {
        soldier(&mut g, 0, 'n', Point(x, 330.));
    }
    assert_eq!(g.priority(0, Scholar, false), Consolidate);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(g.priority(0, Scholar, true), Defend);
    g.time = 230;
    assert_eq!(g.priority(0, Scholar, false), Develop);
    assert_eq!(g.milestone_building(0), Some('D'));
    site(&mut g, 0, 'D', Point(390., 330.));
    g.nations[0].program.discover('S');
    g.nations[0].program.discover(discoveries::CHARCOAL);
    assert_eq!(g.priority(0, Scholar, false), Advance);
    g.units.clear();
    assert_eq!(g.priority(0, Scholar, false), Mobilize);
}

#[test]
fn relief_requires_a_local_worker_depleted_woods_and_no_pending_load() {
    let mut g = Game::new(5);
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    g.time = 60;
    g.harvest();
    assert_eq!(g.pending(0)[1], 0);
    g.stock[2..4].fill(0);
    for w in &mut g.workers {
        if w.side == 0 {
            w.walk.pos = Point(492., 330.);
        }
    }
    g.harvest();
    assert_eq!(g.pending(0)[1], 0);
    g.workers[0].walk.pos = Point(360., 330.);
    g.workers[1].walk.pos = Point(350., 330.);
    g.harvest();
    g.harvest();
    assert_eq!(g.pending(0)[1], 16);
    assert_eq!(g.nations[0].timber, 0);
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
}

#[test]
fn bronze_towns_fund_a_second_field_for_the_next_epoch() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    g.stock[..2].fill(0);
    g.nations[0].food = 200;
    g.nations[0].timber = 220;
    site(&mut g, 0, 'f', Point(390., 330.));
    let before = g.nations[0].timber;
    g.computer(0);
    assert_eq!(
        g.sites.iter().filter(|b| b.side == 0 && b.field()).count(),
        2
    );
    assert_eq!(before - g.nations[0].timber, cost('f', 0).1);
    assert!(g.nations[0].food < payments::epoch_price(2).0);
}

#[test]
fn last_worker_resumes_an_abandoned_coppice() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    g.workers.retain(|w| w.side != 0 || w.id == 1);
    g.stock.fill(0);
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    let id = site(&mut g, 0, 'X', Point(390., 330.));
    g.sites.last_mut().unwrap().work = 40;
    g.computer(0);
    assert_eq!(g.workers[0].job, Job::Build(id));
}

#[test]
fn remote_worker_uses_the_local_supply_line() {
    let mut g = Game::new(3);
    site(&mut g, 0, 'v', Point(470., 330.));
    g.map.deposits[4] = Point(575., 330.);
    g.workers[0].walk.pos = Point(530., 330.);
    g.nations[0].timber = 0;
    g.computer(0);
    assert_eq!(g.workers[0].job, Job::Gather(4));
}

#[test]
fn scouts_distinguish_a_raid_from_an_isolated_contact() {
    let mut g = Game::skirmish(17, 2, 2);
    let home = g.map.camps[0];
    let p = Point(home.0 + 500., home.1);
    for side in [1, 1, 2] {
        soldier(&mut g, side, 'n', p);
    }
    assert_eq!(g.danger(0, None), None);
    soldier(&mut g, 1, 'n', p);
    assert_eq!(g.danger(0, Some(&g.sight(0))), None);
    assert_eq!(g.danger(0, None), Some(p));
    g.set_truce(0, 1, true);
    assert_eq!(g.danger(0, None), None);
}

#[test]
fn forward_barracks_use_local_labor_and_a_known_target() {
    let mut g = Game::skirmish(17, 1, 2);
    let [a, b] = [g.map.camps[0], g.map.camps[1]];
    let p = Point((a.0 + b.0) * 0.5, (a.1 + b.1) * 0.5);
    let rear = site(&mut g, 0, 'b', Point(a.0 + 110., a.1));
    site(&mut g, 0, 'v', p);
    g.workers[0].walk.pos = Point(p.0 + 60., p.1);
    g.enable_scouting();
    assert!(!g.forward_post(0, Some(&g.sight(0))));
    g.recon.clear();
    let timber = g.nations[0].timber;
    assert!(g.forward_post(0, None));
    assert_eq!(timber - g.nations[0].timber, cost('b', 0).1);
    let id = g.sites.last().unwrap().id;
    assert_eq!(g.workers[0].job, Job::Build(id));
    assert_eq!(g.reinforcement_base(0, None), Some(rear));
    g.sites.last_mut().unwrap().work = 100;
    assert_eq!(g.reinforcement_base(0, None), Some(id));
    assert_eq!(g.reinforcement_base(0, Some(a)), Some(rear));
}

#[test]
fn mining_stops_for_shortages_and_market_purchases_cost_gold() {
    let mut g = Game::new(3);
    g.nations[0].age = 1;
    g.citizen(0, Point(305., 340.));
    site(&mut g, 0, 'y', Point(390., 330.));
    site(&mut g, 0, 'b', Point(470., 330.));
    let invest = |g: &mut Game| g.invest_surplus(0, strategy::Doctrine::Vanguard, 6, None);
    invest(&mut g);
    assert!(
        matches!(g.workers.last().unwrap().job,Job::Gather(i) if g.map.resource(i)==Resource::Ore)
    );
    let n = &mut g.nations[0];
    n.food = 10;
    n.timber = 200;
    n.ledger.ore = 24;
    n.ledger.coin = 10;
    invest(&mut g);
    let n = &g.nations[0];
    assert_eq!((n.food, n.ledger.coin, n.ledger.ore), (26, 0, 0));
    assert!(n.ledger.equipment);
    assert!(g.workers.last().unwrap().idle());
}

#[test]
fn shortage_releases_loaded_miner_after_delivery() {
    let mut g = Game::new(5);
    let ore = g.map.organic + 1;
    let pos = g.map.deposits[ore];
    g.workers[0].walk.pos = pos;
    assert_eq!(g.worker_order(0, &[1], pos, true), 1);
    for _ in 0..120 {
        step(&mut g, 1);
        if g.workers[0].cargo.is_some() {
            break;
        }
    }
    let load = g.workers[0].cargo.as_ref().unwrap().amount;
    g.nations[0].food = 0;
    g.invest_surplus(0, strategy::Doctrine::Vanguard, 5, None);
    step(&mut g, 180);
    assert!(g.workers[0].idle());
    assert_eq!(g.nations[0].ledger.ore, load as i32);
}

#[test]
fn distant_outpost_does_not_pull_home_guard_across_the_map() {
    let mut g = Game::skirmish(17, 1, 2);
    let [a, b] = [g.map.camps[0], g.map.camps[1]];
    let p = Point((a.0 + b.0) * 0.5, (a.1 + b.1) * 0.5);
    site(&mut g, 0, 'v', p);
    soldier(&mut g, 0, 'n', Point(a.0 + 80., a.1));
    soldier(&mut g, 1, 'R', Point(p.0 + 110., p.1));
    g.protect_outposts(0, None);
    assert!(g.units[0].walk.route.is_empty());
}

#[test]
fn raid_history_requires_consecutive_sightings_and_survives_saves() {
    let mut g = Game::skirmish(17, 1, 2);
    let home = g.map.camps[0];
    let line = |d: f32| Point(home.0 + g.map.facing(0) * d, home.1);
    let [far, near, passing] = [line(730.), line(670.), line(520.)];
    for _ in 0..3 {
        soldier(&mut g, 1, 'n', far);
    }
    g.observe_approaches(0, None);
    g.time += 1;
    for u in &mut g.units {
        u.walk.pos = near
    }
    assert_eq!(g.danger(0, None), Some(near));
    assert_eq!(g.danger(0, Some(&g.sight(0))), None);
    let save = g.save_json();
    let mut restored = Game::load_json(save.as_bytes()).unwrap();
    assert_eq!(restored.danger(0, None), Some(near));
    restored.time += 1;
    assert_eq!(restored.danger(0, None), None);
    for u in &mut g.units {
        u.walk.pos = passing
    }
    g.observe_approaches(0, None);
    g.time += 1;
    for u in &mut g.units {
        u.walk.pos.1 += 50.
    }
    assert_eq!(g.danger(0, None), None);
    let mut bad: serde_json::Value = serde_json::from_str(&save).unwrap();
    bad["contacts"][0]["seen"] = 999.into();
    assert!(Game::load_json(bad.to_string().as_bytes()).is_none());
    bad.as_object_mut().unwrap().remove("contacts");
    assert!(Game::load_json(bad.to_string().as_bytes()).is_some());
}

#[test]
fn outpost_handles_a_lone_attacker_without_a_national_alarm() {
    let mut g = Game::skirmish(17, 1, 2);
    let [a, b] = [g.map.camps[0], g.map.camps[1]];
    let p = Point((a.0 + b.0) * 0.5, (a.1 + b.1) * 0.5);
    site(&mut g, 0, 'v', p);
    soldier(&mut g, 0, 'n', Point(p.0 - 110., p.1));
    let attack = Point(p.0 + 70., p.1);
    soldier(&mut g, 1, 'n', attack);
    g.time = 2;
    g.computer(0);
    assert_eq!(g.units[0].walk.route.back(), Some(&attack));
    g.units[1].kind = 'R';
    assert_eq!(g.danger(0, None), None);
}

#[test]
fn nearby_outpost_does_not_strip_the_capital_or_double_book_a_guard() {
    let mut g = Game::skirmish(17, 1, 2);
    let a = g.map.camps[0];
    let x = g.map.facing(0);
    let p = |d: f32| Point(a.0 + x * d, a.1);
    site(&mut g, 0, 'v', p(400.));
    soldier(&mut g, 0, 'n', p(80.));
    soldier(&mut g, 0, 'n', p(300.));
    soldier(&mut g, 1, 'n', p(480.));
    g.protect_outposts(0, None);
    assert!(g.units[0].walk.route.is_empty());
    assert_eq!(g.units[1].walk.route.back(), Some(&p(480.)));
    site(&mut g, 0, 'v', p(700.));
    soldier(&mut g, 1, 'n', p(780.));
    g.protect_outposts(0, None);
    assert_eq!(g.units[1].walk.route.back(), Some(&p(480.)));
}

#[test]
fn contact_includes_an_attacker_killed_on_arrival() {
    let mut g = Game::new(3);
    let p = g.map.camps[0];
    soldier(&mut g, 1, 'n', Point(p.0, p.1 - 37.));
    g.units[0].hp = 1;
    soldier(&mut g, 0, 'n', Point(p.0, p.1 - 40.));
    g.time = 11;
    g.battle();
    assert!(!g.units.iter().any(|u| u.side == 1));
    assert_eq!(g.nations[0].record.first_contact, Some((11, 1)));
}

#[test]
fn siege_screen_stays_with_the_engine_across_a_saved_march() {
    let mut g = Game::skirmish(74, 3, 3);
    assert!(g.opening_epoch(2));
    let a = g.map.camps[0];
    let start = Point(a.0, a.1 - 90.);
    let engine = soldier(&mut g, 0, 'R', start);
    soldier(&mut g, 0, 'S', start);
    soldier(&mut g, 0, 'B', start);
    g.time = 624;
    g.computer(0);
    assert!(!g.units[0].walk.route.is_empty());
    step(&mut g, 90);
    assert!(g.units[0].walk.pos.distance(g.units[1].walk.pos) <= COVER_RADIUS);
    assert_eq!(g.units[1].service.orders.follow, Some(engine));
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    step(&mut g, 60);
    step(&mut copy, 60);
    assert_eq!(g.save_json(), copy.save_json());
    g.units.remove(0);
    step(&mut g, 1);
    assert_eq!(g.units[0].service.orders.follow, None);
}

#[test]
fn shield_escort_moves_ahead_of_siege_instead_of_trailing() {
    let mut g = Game::new(5);
    let id = soldier(&mut g, 0, 'R', Point(360., 330.));
    soldier(&mut g, 0, 'S', Point(375., 345.));
    g.units[0].walk.route.push_back(Point(590., 330.));
    g.escort_column(0, true);
    assert_eq!(g.units[1].service.orders.follow, Some(id));
    step(&mut g, 50);
    assert!(g.screened(0, g.units[0].walk.pos, Point(620., 330.)));
}

#[test]
fn distant_siege_investment_requires_intelligence_and_respects_queues() {
    let mut g = Game::skirmish(74, 3, 3);
    assert!(g.opening_epoch(5));
    g.time = 600;
    let a = g.map.camps[0];
    site(&mut g, 0, 'H', Point(a.0, a.1 - 100.));
    site(&mut g, 0, 'w', Point(a.0, a.1 + 100.));
    g.nations[0].timber = 50;
    g.nations[0].food = 100;
    g.enable_scouting();
    let center = g.sites[0].id;
    assert!(!g.counter_recruit(0, Some(&g.sight(0)), false));
    let b = g.map.camps[1];
    soldier(&mut g, 0, 'd', Point(b.0, b.1 - 100.));
    g.scout(0, center);
    let before = g.nations[0].food;
    assert!(g.counter_recruit(0, Some(&g.sight(0)), false));
    assert_eq!(g.sites.last().unwrap().queue[0].kind, 'R');
    assert_eq!(g.nations[0].food, before - cost('R', 5).0);
    assert_eq!(g.nations[0].timber, 0);
    g.nations[0].timber = 200;
    assert!(!g.counter_recruit(0, Some(&g.sight(0)), false));
    assert_eq!(g.sites.last().unwrap().queue.len(), 1);
}

#[test]
fn column_replaces_a_fallen_guard_but_preserves_other_orders() {
    let mut g = Game::skirmish(74, 3, 3);
    let a = g.map.camps[0];
    let p = Point(a.0, a.1 - 100.);
    let id = soldier(&mut g, 0, 'R', p);
    let guard = soldier(&mut g, 0, 'S', p);
    soldier(&mut g, 0, 'n', p);
    soldier(&mut g, 0, 'B', p);
    g.units[3].service.orders.mode = Some('h');
    g.escort_column(0, true);
    assert_eq!(g.units[1].service.orders.follow, Some(id));
    assert_eq!(g.units[2].service.orders.follow, None);
    g.units.retain(|u| u.id != guard);
    g.escort_column(0, true);
    assert_eq!(g.units[1].service.orders.follow, Some(id));
    assert_eq!(g.units[2].service.orders.mode, Some('h'));
}

#[test]
fn lone_reinforcement_waits_only_until_the_release_wave() {
    let mut g = Game::skirmish(74, 3, 3);
    assert!(g.opening_epoch(2));
    let a = g.map.camps[0];
    let target = g.raid_target(0).unwrap();
    soldier(&mut g, 0, 'n', Point(a.0, a.1 - 100.));
    let cycle = g.rival(0).wave_period();
    let release = cycle * 4 * 50;
    g.time = release - cycle;
    assert!(g.assault(0, target).is_none());
    g.time = release;
    assert!(g.assault(0, target).is_some());
}

#[test]
fn long_march_changes_approach_after_losses_and_replays_the_route() {
    let mut g = Game::skirmish(74, 3, 3);
    assert!(g.opening_epoch(2));
    let a = g.map.camps[0];
    let target = g.raid_target(0).unwrap();
    soldier(&mut g, 0, 'R', Point(a.0, a.1 - 90.));
    g.time = 960;
    let paths = g.paths(0);
    let direct = g.assault(0, target).unwrap();
    direct.route(&mut g.units[0], &g.map, &paths).unwrap();
    let normal = std::mem::take(&mut g.units[0].walk.route);
    for at in [937, 940] {
        g.nations[0].record.casualty(false, at);
        g.nations[0].record.note_field_loss(at);
    }
    let flank = g.assault(0, target).unwrap();
    flank.route(&mut g.units[0], &g.map, &paths).unwrap();
    assert_ne!(normal, g.units[0].walk.route);
    assert_eq!(normal.back(), g.units[0].walk.route.back());
    let restored = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(restored.units[0].walk.route, g.units[0].walk.route);
}

#[test]
fn last_resident_reclaims_timber_before_a_remote_supply_trip() {
    let mut g = Game::skirmish(72, 3, 3);
    g.workers.retain(|w| w.side != 0 || w.id == 1);
    g.time = 70;
    g.stock.fill(0);
    g.stock[4] = 100;
    g.nations[0].food = 8;
    g.nations[0].timber = 3;
    g.computer(0);
    g.harvest();
    assert_eq!(g.pending(0)[1], 16);
}

#[test]
fn moving_column_refills_between_launches_and_waits_at_forward_barracks() {
    let mut g = Game::skirmish(74, 3, 3);
    assert!(g.opening_epoch(2));
    let a = g.map.camps[0];
    let p = Point(a.0 + 650., a.1);
    let engine = soldier(&mut g, 0, 'R', p);
    soldier(&mut g, 0, 'S', Point(p.0 - 160., p.1));
    let target = g.raid_target(0).unwrap();
    g.units[0].walk.route.push_back(target);
    let period = g.rival(0).wave_period();
    g.time = period * 81;
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    assert!(g.assault(0, target).is_none());
    let mut open = Game::load_json(g.save_json().as_bytes()).unwrap();
    open.computer(0);
    assert_eq!(open.units[1].service.orders.follow, Some(engine));
    assert!(!open.units[0].walk.route.is_empty());
    site(&mut g, 0, 'b', Point(p.0, p.1 - 90.));
    g.computer(0);
    assert_eq!(g.units[1].service.orders.follow, Some(engine));
    assert!(g.units[0].walk.route.is_empty());
    g.time = period * 84;
    g.computer(0);
    assert!(!g.units[0].walk.route.is_empty());
}

#[test]
fn field_replacements_preserve_reserves_and_respect_release_waves() {
    let mut g = Game::skirmish(74, 3, 3);
    let a = g.map.camps[0];
    let p = Point(a.0 + 650., a.1);
    let id = soldier(&mut g, 0, 'R', p);
    soldier(&mut g, 0, 'S', Point(p.0 - 320., p.1));
    g.units[0].walk.route.push_back(g.map.camps[1]);
    g.time = 648;
    assert!(g.escort_column(0, false).is_empty());
    assert_eq!(g.units[1].service.orders.follow, None);
    let barracks = site(&mut g, 0, 'b', Point(p.0, p.1 - 90.));
    g.sites.iter_mut().find(|s| s.id == barracks).unwrap().work = 50;
    assert!(g.escort_column(0, false).is_empty());
    assert_eq!(g.units[1].service.orders.follow, None);
    g.sites.iter_mut().find(|s| s.id == barracks).unwrap().work = 100;
    g.time = 672;
    assert!(g.escort_column(0, false).is_empty());
    assert_eq!(g.units[1].service.orders.follow, Some(id));
}

#[test]
fn distant_column_can_recruit_a_passing_guard_bound_for_the_same_target() {
    let mut g = Game::skirmish(74, 3, 3);
    let a = g.map.camps[0];
    let p = Point(a.0 + 2300., a.1);
    let target = g.map.camps[1];
    let id = soldier(&mut g, 0, 'R', p);
    for dx in [10., 30., 80.] {
        soldier(&mut g, 0, 'S', Point(p.0 - dx, p.1));
    }
    for u in &mut g.units {
        u.walk.route.push_back(target);
    }
    g.escort_column(0, false);
    assert!(g.units.iter().all(|u| u.service.orders.follow.is_none()));
    g.units[0].hp -= 1;
    g.units[1].walk.route[0] = g.map.camps[2];
    g.units[2].service.orders.mode = Some('f');
    g.escort_column(0, false);
    assert_eq!(g.units[1].service.orders.follow, None);
    assert_eq!(g.units[2].service.orders.mode, Some('f'));
    assert_eq!(g.units[3].service.orders.follow, Some(id));
    assert!(g.units[3].walk.route.is_empty());
}

#[test]
fn shield_turns_toward_flanking_fire_when_a_ram_stops() {
    let mut g = Game::new(5);
    let ram = Point(360., 330.);
    let shooter = Point(360., 220.);
    soldier(&mut g, 0, 'R', ram);
    soldier(&mut g, 0, 'S', Point(406., 330.));
    soldier(&mut g, 1, 'r', shooter);
    g.escort_column(0, true);
    assert!(g.set_truce(0, 1, true));
    for _ in 0..20 {
        g.march();
    }
    assert!(!g.screened(0, ram, shooter));
    assert!(g.set_truce(0, 1, false));
    let hp = g.units[0].hp;
    g.battle();
    let exposed = hp - g.units[0].hp;
    for _ in 0..20 {
        g.march();
    }
    assert!(g.screened(0, ram, shooter));
    let hp = g.units[0].hp;
    g.battle();
    assert!(hp - g.units[0].hp < exposed);
}

#[test]
fn ram_firing_with_orders_keeps_its_route_and_gets_flank_cover() {
    let mut g = Game::new(5);
    let ram = Point(360., 330.);
    let shooter = Point(360., 220.);
    let goal = Point(500., 330.);
    site(&mut g, 1, '3', Point(405., 330.));
    soldier(&mut g, 0, 'R', ram);
    soldier(&mut g, 0, 'S', Point(335., 330.));
    soldier(&mut g, 1, 'r', shooter);
    g.units[0].walk.route.push_back(goal);
    g.escort_column(0, true);
    for _ in 0..20 {
        g.march();
    }
    assert_eq!(g.units[0].walk.pos, ram);
    assert_eq!(g.units[0].walk.route.back(), Some(&goal));
    assert!(g.screened(0, ram, shooter));
}

#[test]
fn priest_records_the_actual_recipient_including_self() {
    let mut g = Game::new(1);
    let priest = soldier(&mut g, 0, 'i', Point(290., 330.));
    let guard = soldier(&mut g, 0, 'S', Point(320., 330.));
    g.units[1].hp -= 1;
    g.time = 1;
    g.battle();
    assert_eq!(g.units[0].service.treatment, Some((1, guard)));
    g.units[0].hp -= 1;
    g.time = 2;
    g.battle();
    assert_eq!(g.units[0].service.treatment, Some((2, priest)));
    g.time = 3;
    g.battle();
    assert_ne!(g.units[0].service.treatment.map(|t| t.0), Some(3));
}

#[test]
fn armed_defenses_fire_on_buildings_inside_the_displayed_circle() {
    for kind in ['t', '1', '3', power::LASER] {
        let mut g = Game::new(1);
        let origin = Point(600., 190.);
        site(&mut g, 0, kind, origin);
        let defense = g.sites.last_mut().unwrap();
        defense.works.upgraded = matches!(kind, '1' | '3');
        let range = defense.range();
        let damage = if kind == power::LASER {
            5 // Backup fire without a power source.
        } else {
            defense.firepower()
        };
        assert!(range > 0.);
        site(&mut g, 1, 'h', Point(600., 191. + range));
        g.battle();
        assert_eq!(g.sites.last().unwrap().damage, 0);
        g.sites.last_mut().unwrap().pos = Point(600., 190. + range);
        g.battle();
        assert_eq!(g.sites.last().unwrap().damage, damage, "{kind}");
    }
}

#[test]
fn watchpost_fire_respects_upgrades_truces_and_unit_priority() {
    let mut g = Game::new(1);
    site(&mut g, 0, '1', Point(600., 190.));
    let post = g.sites.len() - 1;
    site(&mut g, 1, 'h', Point(600., 270.));
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 0);
    g.sites[post].works.upgraded = true;
    g.sites[post].works.remaining = 1;
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 0);
    g.sites[post].works.remaining = 0;
    assert!(g.set_truce(0, 1, true));
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 0);
    assert!(g.set_truce(0, 1, false));
    soldier(&mut g, 1, 'n', Point(600., 310.));
    let hp = g.units[0].hp;
    g.battle();
    assert!(g.units[0].hp < hp);
    assert_eq!(g.sites.last().unwrap().damage, 0);
    g.units[0].walk.pos = Point(600., 400.);
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 3);
}

#[test]
fn tower_needs_live_sight_to_fire_on_a_building_in_fog() {
    let mut g = Game::new(1);
    g.dynamic_weather = true;
    g.time = 61;
    site(&mut g, 0, 't', Point(600., 190.));
    site(&mut g, 1, 'h', Point(600., 345.));
    g.enable_scouting();
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 0);
    soldier(&mut g, 0, 'd', Point(590., 270.));
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 3);
}

#[test]
fn tower_targets_one_nearest_hostile_structure_and_records_the_impact() {
    let mut g = Game::new(1);
    let tower = site(&mut g, 0, 't', Point(600., 190.));
    site(&mut g, 0, 'h', Point(540., 190.));
    site(&mut g, 1, 'h', Point(600., 330.));
    let nearest = site(&mut g, 1, 'h', Point(690., 190.));
    g.battle();
    assert_eq!(g.strikes.len(), 1);
    let hit = g.strikes[0].2.as_ref().unwrap();
    assert_eq!((hit.id, hit.target), (tower, nearest));
    for b in &g.sites {
        assert_eq!(b.damage, if b.id == nearest { 3 } else { 0 });
    }
}

#[test]
fn air_defenses_filter_before_selecting_a_ground_fallback() {
    for (kind, level, upgraded, air) in [
        ('t', 0, false, false),
        ('t', 4, true, false),
        ('t', 5, true, true),
        ('1', 2, true, false),
        ('1', 3, true, true),
        ('3', 0, true, false),
    ] {
        let mut g = Game::new(1);
        let tower = site(&mut g, 0, kind, Point(600., 190.));
        let b = g.sites.last_mut().unwrap();
        b.works.upgraded = upgraded;
        b.level = level;
        let plane = soldier(&mut g, 1, 'ô', Point(630., 190.));
        let target = |g: &Game| {
            g.strikes
                .iter()
                .filter_map(|s| s.2.as_ref())
                .find(|h| h.id == tower)
                .map(|h| h.target)
        };
        g.battle();
        assert_eq!(target(&g), air.then_some(plane));
        let house = site(&mut g, 1, 'h', Point(690., 190.));
        g.battle();
        assert_eq!(target(&g), Some(if air { plane } else { house }));
    }
}

#[test]
fn practice_stops_during_refits_and_at_the_gate() {
    for (kind, recruit) in [('D', 'S'), ('E', 'Â')] {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(5));
        let origin = Point(390., 330.);
        let id = site(&mut g, 0, kind, origin);
        let active = |g: &Game| g.yard_active(g.sites.iter().find(|b| b.id == id).unwrap());
        assert!(!active(&g));
        assert!(g.act(0, recruit, id));
        assert!(active(&g));
        assert!(g.retrofit(0, id));
        assert!(!active(&g));
        step(&mut g, engineering::RETROFIT);
        assert!(active(&g));
        step(&mut g, settlement::duration(recruit) / 2);
        assert!(!active(&g));
        let unit = g.units.iter().find(|u| u.kind == recruit).unwrap();
        assert!(unit.walk.pos.distance(origin) >= 38.);
    }
}

#[test]
fn lancers_share_a_front_without_stacking_or_losing_reach() {
    let mut g = Game::new(1);
    let target = Point(420., 330.);
    site(&mut g, 1, 'b', target);
    let start = Point(420., 380.);
    for _ in 0..6 {
        soldier(&mut g, 0, 'Â', start);
    }
    let blocks = g.paths(0);
    for _ in 0..24 {
        let old = g.units.iter().map(|u| u.walk.pos).collect::<Vec<_>>();
        g.march();
        for (u, prev) in g.units.iter().zip(old) {
            let p = u.walk.pos;
            assert!(p.distance(target) <= 55.);
            assert!(p.distance(prev) <= 9.11);
            assert!(!blocks.iter().any(|b| b.cuts(prev, p)));
        }
    }
    let positions = g.units.iter().map(|u| u.walk.pos).collect::<Vec<_>>();
    for (i, p) in positions.iter().enumerate() {
        assert!(
            positions[..i].iter().all(|q| p.distance(*q) >= 24.),
            "{positions:?}"
        );
    }
    g.march();
    assert!(g.units.iter().map(|u| u.walk.pos).eq(positions));
}

#[test]
fn mounted_ranks_keep_orders_and_only_spread_when_crowded() {
    let mut g = Game::new(1);
    site(&mut g, 1, 'b', Point(420., 330.));
    let start = Point(420., 380.);
    let route = [Point(420., 490.)];
    for kind in ['Â', 'Ã', 'É', 'Â'] {
        soldier(&mut g, 0, kind, start);
        g.units.last_mut().unwrap().walk.route = route.into();
    }
    g.units[3].service.orders.mode = Some('h');
    for _ in 0..18 {
        g.march();
    }
    assert_eq!(g.units[0].walk.pos, start);
    assert_eq!(g.units[3].walk.pos, start);
    for u in &g.units[1..3] {
        assert!(u.walk.pos.distance(start) >= 26.);
        assert!(u.walk.pos.distance(Point(420., 330.)) <= 55.);
        assert_eq!(u.walk.route, route);
    }
}

#[test]
fn battlefield_matchups_drive_paid_recruitment() {
    for (age, enemy, counter) in [(5, 'Ä', 'Â'), (5, 'Ä', 'Á'), (10, 'Î', 'Ï'), (7, 'É', 'À')]
    {
        let mut g = Game::new(3);
        assert!(g.opening_epoch(age));
        g.enable_scouting();
        site(&mut g, 0, producer(counter).unwrap(), Point(390., 330.));
        soldier(&mut g, 1, enemy, Point(1050., 330.));
        assert!(!g.counter_recruit(0, Some(&g.sight(0)), false));
        g.units[0].walk.pos = Point(420., 330.);
        let food = g.nations[0].food;
        assert!(g.counter_recruit(0, Some(&g.sight(0)), true), "{counter}");
        assert_eq!(g.sites.last().unwrap().queue[0].kind, counter);
        assert_eq!(food - g.nations[0].food, cost(counter, age).0);
        assert!(!g.counter_recruit(0, Some(&g.sight(0)), true));
    }
}

#[test]
fn wounded_lancer_breaks_contact_with_visible_pike() {
    let mut g = Game::new(3);
    g.enable_scouting();
    soldier(&mut g, 0, 'Â', Point(950., 330.));
    soldier(&mut g, 1, 'À', Point(1000., 330.));
    g.withdraw_exposed(0, Some(&g.sight(0)));
    assert!(!g.units[0].service.orders.withdrawing());
    g.units[0].hp = 3;
    g.withdraw_exposed(0, Some(&g.sight(0)));
    assert!(g.units[0].service.orders.withdrawing());
}

#[test]
fn scattered_reserves_cannot_launch_a_long_column() {
    let mut g = Game::skirmish(74, 3, 3);
    assert!(g.opening_epoch(2));
    let target = g.raid_target(0).unwrap();
    let home = g.map.camps[0];
    g.time = g.rival(0).wave_period() * 199;
    for p in [home, home, target, target] {
        soldier(&mut g, 0, 'n', p);
    }
    assert!(g.assault(0, target).is_none());
    for u in &mut g.units {
        u.walk.pos = home;
    }
    assert!(g.assault(0, target).is_some());
}

#[test]
fn mixed_army_covers_the_larger_threat_then_the_gap() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(5));
    for k in ['C', 'E', 'w'] {
        site(&mut g, 0, k, Point(390., 330.));
    }
    for k in ['Ä', 'Â', 'Â'] {
        soldier(&mut g, 1, k, Point(420., 330.));
    }
    assert!(g.counter_recruit(0, None, true));
    let pending = |g: &Game, k| g.sites.iter().any(|b| b.queue.iter().any(|j| j.kind == k));
    assert!(pending(&g, 'À'));
    assert!(g.counter_recruit(0, None, true));
    assert!(pending(&g, 'Â'));
    g.units.retain(|u| u.kind == 'Ä');
    assert!(!g.counter_recruit(0, None, true));
}

#[test]
fn swordsmen_already_in_the_field_cover_crossbows() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(5));
    for k in ['C', 'E', producer('L').unwrap()] {
        site(&mut g, 0, k, Point(390., 330.));
    }
    soldier(&mut g, 1, 'Ä', Point(420., 330.));
    soldier(&mut g, 0, 'Á', Point(395., 330.));
    assert!(!g.counter_recruit(0, None, true));
}

#[test]
fn column_waits_for_a_new_guard_at_home_and_replaces_a_straggler() {
    let mut g = Game::skirmish(74, 3, 3);
    let home = g.map.camps[0];
    let engine = soldier(&mut g, 0, 'R', home);
    soldier(&mut g, 0, 'S', Point(home.0 + 145., home.1));
    g.time = g.rival(0).wave_period() * 81;
    assert_eq!(g.escort_column(0, true), vec![engine]);
    assert!(g.escort_column(0, true).is_empty());
    g.units[1].walk.pos = Point(home.0 + 600., home.1);
    g.escort_column(0, true);
    assert_eq!(g.units[1].service.orders.follow, Some(engine));
    soldier(&mut g, 0, 'S', Point(home.0 + 30., home.1));
    assert!(g.escort_column(0, true).is_empty());
    assert_eq!(g.units[1].service.orders.follow, None);
    assert_eq!(g.units[2].service.orders.follow, Some(engine));
}

#[test]
fn shield_covers_two_perpendicular_archers_but_not_opposite_fire() {
    for (second, covered) in [
        (Point(360., 215.), 2),
        (Point(470., 330.), 2),
        (Point(360., 440.), 1),
    ] {
        let mut g = Game::new(5);
        soldier(&mut g, 0, 'R', Point(360., 330.));
        soldier(&mut g, 0, 'S', Point(360., 312.));
        soldier(&mut g, 1, 'r', Point(360., 220.));
        soldier(&mut g, 1, 'r', second);
        g.escort_column(0, true);
        for _ in 0..20 {
            g.march();
        }
        for turn in 1..=5 {
            g.time = turn;
            g.units[0].hp = g.units[0].max_hp;
            g.battle();
            assert_eq!(g.siege_cover[0][..2], [2, covered]);
            assert!(g.siege_cover[0][2] >= covered);
        }
    }
}

#[test]
fn second_engine_can_order_a_second_paid_shield() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    site(&mut g, 1, 't', Point(1050., 330.));
    site(&mut g, 0, producer('S').unwrap(), Point(390., 330.));
    for k in ['R', 'R', 'S'] {
        soldier(&mut g, 0, k, Point(430., 330.));
    }
    let food = g.nations[0].food;
    assert!(g.counter_recruit(0, None, false));
    assert_eq!(g.sites.last().unwrap().queue[0].kind, 'S');
    assert_eq!(food - g.nations[0].food, cost('S', 2).0);
    assert!(!g.counter_recruit(0, None, false));
}

#[test]
fn isolated_raider_abandons_a_lost_fight_after_field_losses() {
    let mut g = Game::new(3);
    soldier(&mut g, 0, 'L', Point(950., 330.));
    for x in [980., 1000., 1020.] {
        soldier(&mut g, 1, 'n', Point(x, 330.));
    }
    g.time = 40;
    g.withdraw_exposed(0, None);
    assert!(!g.units[0].service.orders.withdrawing());
    for t in [35, 39] {
        g.nations[0].record.note_field_loss(t);
    }
    soldier(&mut g, 0, 'n', Point(960., 330.));
    g.withdraw_exposed(0, None);
    assert!(!g.units[0].service.orders.withdrawing());
    g.units.pop();
    g.withdraw_exposed(0, None);
    assert!(!g.units[0].service.orders.withdrawing());
    site(&mut g, 1, 'w', Point(950., 390.));
    g.withdraw_exposed(0, None);
    assert!(g.units[0].service.orders.withdrawing());
}

#[test]
fn two_riders_raid_a_workshop_while_the_main_wave_attacks_town() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    let workshop = Point(1040., 150.);
    let id = site(&mut g, 1, 'w', workshop);
    for k in ['L', 'L', 'n', 'n', 'n', 'n'] {
        soldier(&mut g, 0, k, Point(390., 330.));
    }
    g.time = g.rival(0).wave_period() * 21;
    g.command_campaign(0, strategy::Doctrine::Vanguard, None);
    for u in &g.units {
        let goal = *u.walk.route.back().unwrap();
        if u.kind == 'L' {
            assert!(goal.distance(workshop) < 45., "{goal:?}");
        } else {
            assert!(goal.distance(KEEPS[1]) < 45.);
        }
    }

    assert_eq!(g.raid_orders[0], 2);
    for _ in 0..450 {
        g.step_with(|_| {});
        if g.sites
            .iter()
            .find(|b| b.id == id)
            .is_none_or(|b| b.damage > 0)
        {
            return;
        }
    }
    panic!("the riders never hit the workshop");
}

#[test]
fn economic_raids_require_current_sight_and_spare_troops() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(2));
    g.enable_scouting();
    let farm = Point(940., 330.);
    site(&mut g, 1, 'f', farm);
    let center = g.sites[0].id;
    soldier(&mut g, 0, 'd', Point(1080., 330.));
    let seen = g.scout(0, center).unwrap();
    assert_eq!(g.exposed_supply(0, KEEPS[1], Some(&seen)), Some(farm));
    g.units.clear();
    let hidden = g.scout(0, center).unwrap();
    assert_eq!(g.exposed_supply(0, KEEPS[1], Some(&hidden)), None);
    g.time = g.rival(0).wave_period() * 21;
    for k in ['L', 'n', 'n', 'n'] {
        soldier(&mut g, 0, k, Point(885., 330.));
    }
    assert!(g.diversion(0, KEEPS[1], &[], Some(&g.sight(0))).is_none());
    soldier(&mut g, 0, 'n', Point(900., 330.));
    assert!(g.diversion(0, KEEPS[1], &[], Some(&g.sight(0))).is_some());
    g.sites.last_mut().unwrap().yield_left = 0;
    assert!(g.diversion(0, KEEPS[1], &[], Some(&g.sight(0))).is_none());
    g.sites.last_mut().unwrap().yield_left = 50;
    soldier(&mut g, 1, 'S', farm);
    assert!(g.diversion(0, KEEPS[1], &[], Some(&g.sight(0))).is_none());
    g.units.pop();
    assert!(g.set_truce(0, 1, true));
    assert!(g.diversion(0, KEEPS[1], &[], Some(&g.sight(0))).is_none());
}

fn raided_village(age: usize) -> Game {
    let mut g = Game::new(3);
    if age > 0 {
        assert!(g.opening_epoch(age));
    }
    g.time = 120;
    let farm = site(&mut g, 0, 'f', Point(390., 330.));
    let b = g.sites.last_mut().unwrap();
    b.damage = b.hp_at(age) - 1;
    soldier(&mut g, 1, 'R', Point(430., 330.));
    g.battle();
    assert!(!g.sites.iter().any(|b| b.id == farm));
    assert_eq!(g.nations[0].record.buildings, 1);
    g.units.clear();
    g.nations[0].food = 0;
    g.nations[0].timber = 0;
    g
}

#[test]
fn raid_recovery_reassigns_a_lumberjack_to_local_food() {
    let mut g = raided_village(0);
    let ids: Vec<_> = g
        .workers
        .iter()
        .filter(|w| w.side == 0)
        .map(|w| w.id)
        .collect();
    assert_eq!(g.workers_to(0, &ids, g.map.deposits[2]), ids.len());
    g.computer(0);
    assert_eq!(
        g.workers
            .iter()
            .filter(|w| w.side == 0 && matches!(w.job, Job::Gather(0 | 1)))
            .count(),
        1
    );
    for _ in 0..500 {
        g.step_with(|g| g.computer(0));
        if g.nations[0].record.credits[0] > 0 {
            return;
        }
    }
    panic!("no food delivered after the raid");
}

#[test]
fn raid_recovery_rebuilds_a_paid_farm_during_unrelated_construction() {
    let mut g = raided_village(0);
    g.stock[..2].fill(0);
    let hall = site(&mut g, 0, 'h', Point(270., 185.));
    g.sites.last_mut().unwrap().work = 10;
    g.nations[0].timber = cost('f', 0).1;
    g.computer(0);
    assert!(g.sites.iter().any(|b| b.side == 0 && b.field()));
    assert!(g.sites.iter().any(|b| b.id == hall));
    assert_eq!(g.nations[0].timber, 0);
    for _ in 0..700 {
        g.step_with(|g| g.computer(0));
        if g.nations[0].record.credits[0] > 0 {
            return;
        }
    }
    panic!("replacement farm never fed the settlement");
}

#[test]
fn raid_recovery_funds_a_coppice_before_recruiting_and_survives_reload() {
    let mut g = raided_village(2);
    g.stock[2..4].fill(0);
    let house = site(&mut g, 0, 'h', Point(270., 185.));
    g.sites.last_mut().unwrap().work = 10;
    g.nations[0].food = cost('X', 0).0;
    g.nations[0].timber = 0;
    g.computer(0);
    assert!(g.sites.iter().any(|b| b.side == 0 && b.kind == 'X'));
    assert_eq!(g.nations[0].food, 0);
    assert!(g.sites.iter().any(|b| b.id == house));
    let mut restored = Game::load_json(g.save_json().as_bytes()).unwrap();
    for _ in 0..700 {
        for game in [&mut g, &mut restored] {
            game.step_with(|g| g.computer(0));
        }
        if g.nations[0].record.credits[1] > 0 {
            break;
        }
    }
    assert_eq!(g.save_json(), restored.save_json());
    assert!(g.nations[0].record.credits[1] > 0);
    assert_eq!(
        g.sites
            .iter()
            .filter(|b| b.side == 0 && b.kind == 'X')
            .count(),
        1
    );
}

#[test]
fn raid_recovery_preserves_a_loaded_lumberjack_and_uses_an_empty_one() {
    let mut g = raided_village(0);
    let wood = g.map.deposits[2];
    g.workers[0].walk.pos = wood;
    let ids: Vec<_> = g
        .workers
        .iter()
        .filter(|w| w.side == 0)
        .map(|w| w.id)
        .collect();
    assert_eq!(g.workers_to(0, &ids, wood), ids.len());
    for _ in 0..120 {
        step(&mut g, 1);
        if g.workers[0].cargo.is_some() {
            break;
        }
    }
    let load = g.workers[0].cargo.as_ref().unwrap().amount;
    g.computer(0);
    assert_eq!(g.workers[0].job, Job::Gather(2));
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().amount, load);
    assert!(
        g.workers
            .iter()
            .any(|w| w.side == 0 && matches!(w.job, Job::Gather(0 | 1)))
    );
    step(&mut g, 300);
    assert!(g.nations[0].record.credits[1] >= u64::from(load));
    assert!(g.nations[0].record.credits[0] > 0);
}

#[test]
fn raid_recovery_delivers_timber_after_the_depot_is_destroyed() {
    let mut g = Game::new(8);
    let plot = Point(490., 540.);
    assert!(g.start(0, 'l', &[1, 2, 3, 4, 5], plot));
    step(&mut g, 140);
    let depot = g.sites.iter().find(|b| b.kind == 'l').unwrap().id;
    assert_eq!(g.workers_to(0, &[1], g.map.deposits[3]), 1);
    for _ in 0..100 {
        step(&mut g, 1);
        if g.workers[0].cargo.is_some() {
            break;
        }
    }
    let cargo = g.workers[0].cargo.as_ref().unwrap();
    assert_eq!(cargo.depot, depot);
    let amount = cargo.amount;
    let b = g.sites.iter_mut().find(|b| b.id == depot).unwrap();
    b.damage = b.hp_at(0) - 1;
    soldier(&mut g, 1, 'R', Point(450., 540.));
    g.time += g.time % 2;
    g.battle();
    assert!(!g.sites.iter().any(|b| b.id == depot));
    g.units.clear();
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    step(&mut g, 1);
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().depot, g.sites[0].id);
    for _ in 0..300 {
        g.step_with(|g| g.computer(0));
        if g.workers[0].profile.timber > 0 {
            break;
        }
    }
    assert_eq!(g.workers[0].profile.timber, amount);
}

#[test]
fn industrial_rival_invests_in_renewable_timber() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(9));
    let id = site(&mut g, 0, 'X', Point(390., 330.));
    g.stock[2..4].fill(0);
    g.time = 150;
    g.computer(0);
    assert!(g.sites.iter().find(|b| b.id == id).unwrap().works.remaining > 0);
}

#[test]
fn final_resident_waits_for_the_rest_of_the_farm_price() {
    let mut g = Game::skirmish(72, 3, 3);
    g.workers.retain(|w| w.side != 0 || w.id == 1);
    g.time = 80;
    g.stock.fill(0);
    g.stock[4] = 100;
    g.nations[0].food = 8;
    g.nations[0].timber = 3;
    g.nations[0].receive(Resource::Timber, 16, 80);
    assert!(!g.needs_recovery(0));
    g.computer(0);
    assert!(g.workers[0].idle());
    g.harvest();
    assert_eq!(g.pending(0)[1], 0);
    g.time = 140;
    g.harvest();
    assert_eq!(g.pending(0)[1], 1);
}

#[test]
fn second_coppice_requires_steam_and_a_food_reserve() {
    for (age, food, count) in [(7, 150, 1), (8, 94, 1), (8, 95, 2), (13, 95, 2)] {
        let mut g = Game::new(3);
        assert!(g.opening_epoch(age));
        site(&mut g, 0, 'X', Point(390., 330.));
        g.stock[2..4].fill(0);
        // Keep recruitment from changing the balance before the build decision.
        assert!(g.act(0, 'c', g.sites[0].id));
        g.nations[0].food = food;
        g.nations[0].timber = 40;
        g.time = 46;
        g.command_campaign(0, strategy::Doctrine::Vanguard, None);
        let stands = g
            .sites
            .iter()
            .filter(|b| b.side == 0 && b.kind == 'X')
            .count();
        assert_eq!(stands, count, "{age} {food}");
    }
}

#[test]
fn motor_opening_keeps_three_defenders_and_releases_them_after_muster() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(10));
    for kind in ['Ï', 'Î', 'n', 'n'] {
        soldier(&mut g, 0, kind, Point(390., 330.));
    }
    g.time = g.rival(0).wave_period() * 5;
    g.command_campaign(0, strategy::Doctrine::Vanguard, None);
    assert_eq!(
        g.units.iter().filter(|u| u.walk.route.is_empty()).count(),
        3
    );
    assert!(g.units[0].walk.route.is_empty());
    assert!(g.units[1].walk.route.is_empty());
    g.time = g.rival(0).wave_period() * 40;
    g.command_campaign(0, strategy::Doctrine::Vanguard, None);
    assert!(g.units.iter().all(|u| !u.walk.route.is_empty()));
}

#[test]
fn late_reserve_protects_escorts_and_answers_raids() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(11));
    site(&mut g, 1, 't', Point(1050., 260.));
    for k in ['S', 'R', 'n', 'n'] {
        soldier(&mut g, 0, k, Point(390., 330.));
    }
    g.time = 200;
    let wave = g.assault(0, KEEPS[1]).unwrap();
    assert!(g.home_reserve(0, false, &wave).is_empty());
    let guards = vec![g.units[2].id, g.units[3].id];
    assert_eq!(g.home_reserve(0, true, &wave), guards);
    g.nations[0].advancement = 100;
    assert_eq!(g.home_reserve(0, false, &wave), guards);
    soldier(&mut g, 1, 'n', Point(570., 330.));
    g.command_campaign(0, strategy::Doctrine::Vanguard, None);
    assert!(!g.units[2].walk.route.is_empty());
}

#[test]
fn late_budget_resumes_recruitment_and_yields_to_defense() {
    use strategy::{Doctrine::Vanguard, Priority};
    let mut g = Game::new(3);
    assert!(g.opening_epoch(10));
    site(&mut g, 0, 'Q', Point(390., 330.));
    let lab = site(&mut g, 0, 'Z', Point(270., 185.));
    assert!(g.invest(0, lab, unit_research::required(10).unwrap()));
    step(&mut g, 120);
    for _ in 0..3 {
        soldier(&mut g, 0, 'n', Point(390., 330.));
    }
    g.nations[0].food = 100;
    g.nations[0].timber = 100;
    g.time = 239;
    assert_eq!(g.priority(0, Vanguard, false), Priority::Advance);
    assert_eq!(g.priority(0, Vanguard, true), Priority::Defend);
    g.time = 300;
    assert_eq!(g.priority(0, Vanguard, false), Priority::Mobilize);
    g.time = 420;
    assert_eq!(g.priority(0, Vanguard, false), Priority::Advance);
    for t in [415, 419] {
        g.nations[0].record.note_field_loss(t);
    }
    assert_eq!(g.priority(0, Vanguard, false), Priority::Mobilize);
}

#[test]
fn focused_attack_tracks_the_chosen_unit_and_releases_in_fog() {
    let mut g = Game::new(3);
    g.enable_scouting();
    let a = soldier(&mut g, 0, 'n', Point(390., 200.));
    let b = soldier(&mut g, 0, 'r', Point(390., 210.));
    let enemy = soldier(&mut g, 1, 'n', Point(525., 200.));
    assert_eq!(g.maneuver(&[a, b], 'a', Point(0., 0.), enemy), 2);
    let order = g.units[0].walk.order;
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(g.units[0].service.orders.follow, Some(enemy));
    g.units[2].walk.pos = Point(540., 245.);
    g.march();
    for u in &g.units[..2] {
        assert_eq!(u.walk.route.back(), Some(&Point(540., 245.)));
    }
    assert_eq!(g.units[0].walk.order, order);
    assert_eq!(g.maneuver(&[b], 'h', Point(0., 0.), 0), 1);
    g.units[2].walk.pos = Point(1150., 420.);
    g.march();
    assert_eq!(g.units[0].walk.route.back(), Some(&Point(540., 245.)));
    assert!(g.units[0].service.orders.follow.is_none());
    assert_eq!(g.units[1].service.orders.mode, Some('h'));
    assert_eq!(g.maneuver(&[a], 'a', Point(0., 0.), enemy), 0);
}

#[test]
fn focused_attack_ignores_a_closer_decoy_and_stops_in_range() {
    let mut g = Game::new(3);
    let a = soldier(&mut g, 0, 'r', Point(390., 200.));
    soldier(&mut g, 1, 'n', Point(405., 200.));
    let enemy = soldier(&mut g, 1, 'n', Point(525., 200.));
    assert_eq!(g.maneuver(&[a], 'a', Point(0., 0.), enemy), 1);
    g.march();
    assert!(g.units[0].walk.pos.0 > 390.);
    g.units[2].walk.pos = Point(480., 200.);
    g.march();
    assert!(g.units[0].walk.route.is_empty());
    g.battle();
    assert_eq!(g.units[1].hp, g.units[1].max_hp);
    assert!(g.units[2].hp < g.units[2].max_hp);
    g.units.remove(2);
    g.march();
    assert!(g.units[0].service.orders.follow.is_none());
}

#[test]
fn focused_attack_rejects_friendly_targets_and_ineligible_crews() {
    let mut g = Game::new(3);
    let a = soldier(&mut g, 0, 'n', Point(390., 200.));
    let ram = soldier(&mut g, 0, 'R', Point(390., 210.));
    let worker = g.workers.iter().find(|w| w.side == 1).unwrap().id;
    assert_eq!(g.maneuver(&[a], 'a', Point(0., 0.), ram), 0);
    assert_eq!(g.maneuver(&[a, ram], 'a', Point(0., 0.), worker), 1);
    assert_eq!(g.units[0].service.orders.follow, Some(worker));
    assert!(g.units[1].service.orders.follow.is_none());
    assert!(g.issue(&[a], Point(435., 200.)) > 0);
    assert!(g.units[0].service.orders.follow.is_none());
}

#[test]
fn ground_move_breaks_contact_with_buildings_and_focused_soldiers() {
    for structure in [true, false] {
        let mut g = Game::new(3);
        let start = Point(390., 200.);
        let enemy = Point(470., 200.);
        let end = Point(265., 200.);
        let id = soldier(&mut g, 0, 'r', start);
        if structure {
            site(&mut g, 1, 'h', enemy);
            assert_eq!(g.issue(&[id], enemy), 1);
        } else {
            let target = soldier(&mut g, 1, 'n', enemy);
            assert_eq!(g.maneuver(&[id], 'a', enemy, target), 1);
        }
        g.march();
        assert_eq!(g.units[0].walk.pos, start);
        assert_eq!(g.issue(&[id], end), 1);
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        g.march();
        assert!(g.units[0].walk.pos.0 < start.0);
        assert!(g.units[0].service.orders.follow.is_none());
        g.battle();
        assert!(g.strikes.is_empty());
        for _ in 0..30 {
            if g.units[0].walk.pos == end {
                break;
            }
            g.march();
        }
        assert_eq!(g.units[0].walk.pos, end);
    }
}

#[test]
fn prophet_can_follow_a_target_without_losing_area_damage() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(1));
    let start = Point(390., 200.);
    let id = soldier(&mut g, 0, 'k', start);
    let enemy = soldier(&mut g, 1, 'n', Point(540., 200.));
    soldier(&mut g, 1, 'n', Point(450., 215.));
    assert_eq!(g.maneuver(&[id], 'a', start, enemy), 1);
    for _ in 0..5 {
        g.march();
    }
    assert!(g.units[0].walk.pos.0 > start.0);
    g.time = 4;
    g.battle();
    assert_eq!(g.units.len(), 3);
    assert!(g.units[1..].iter().all(|u| u.hp < u.max_hp));
}

#[test]
fn empire_reserves_three_guards_until_the_final_epoch() {
    for end in [3, 4] {
        let mut g = Game::new(3);
        assert!(g.opening_epoch(3));
        assert!(g.configure(rules::Rules {
            empire: true,
            final_age: Some(end),
            ..Default::default()
        }));
        for _ in 0..6 {
            soldier(&mut g, 0, 'n', Point(390., 330.));
        }
        g.time = 200;
        let wave = g.assault(0, KEEPS[1]).unwrap();
        let guards = g.home_reserve(0, false, &wave);
        assert_eq!(guards.len(), if end == 3 { 0 } else { 3 });
    }
}

#[test]
fn motor_empire_armies_keep_the_flank_between_setbacks() {
    let route = |age, empire, setback, time| {
        let mut g = Game::skirmish(74, 3, 3);
        assert!(g.opening_epoch(age));
        assert!(g.configure(rules::Rules {
            empire,
            ..Default::default()
        }));
        let a = g.map.camps[0];
        let target = g.raid_target(0).unwrap();
        soldier(&mut g, 0, 'R', Point(a.0, a.1 - 90.));
        g.time = time;
        if setback {
            for at in [937, 940] {
                g.nations[0].record.casualty(false, at);
                g.nations[0].record.note_field_loss(at);
            }
        }
        let paths = g.paths(0);
        g.assault(0, target)
            .unwrap()
            .route(&mut g.units[0], &g.map, &paths)
            .unwrap();
        std::mem::take(&mut g.units[0].walk.route)
    };
    let direct = route(10, false, false, 960);
    let flank = route(10, false, true, 960);
    assert_ne!(direct, flank);
    assert_eq!(route(9, true, false, 960), direct);
    assert_eq!(route(10, true, false, 960), flank);
    assert_eq!(route(13, true, false, 960), flank);
    let wide = route(10, false, false, 2400);
    assert_ne!(wide, direct);
    assert_ne!(wide, flank);
    assert_eq!(wide, route(10, true, false, 2400));
    assert_eq!(wide.back(), direct.back());
    assert_ne!(wide, route(10, false, false, 4800));
    let deep = route(10, true, false, 3616);
    assert_ne!(wide, deep);
    assert_eq!(deep.back(), direct.back());
    assert_eq!(wide, route(10, false, false, 3616));
    assert_eq!(wide, route(10, true, false, 3584));
}

fn house_company(g: &mut Game, side: usize) {
    for i in 0..11 {
        let p = g.map.local(
            side,
            Point(70. + (i % 3) as f32 * 62., 80. + (i / 3) as f32 * 60.),
        );
        site(g, side, 'h', p);
    }
}

#[test]
fn full_towns_send_opposing_columns_across_both_bridges() {
    let mut g = Game::new(1);
    for side in 0..2 {
        house_company(&mut g, side);
        for lane in 0..2 {
            let deck = bridge(lane);
            for _ in 0..30 {
                soldier(&mut g, side, 'n', deck[side * 2]);
                let u = g.units.last_mut().unwrap();
                u.lane = lane;
                u.walk.direct(deck[2 - side * 2], Some(lane));
            }
        }
        assert_eq!(g.population(side), (65, 65));
    }
    // Autonomous armies engage each other on contact. A truce isolates
    // bridge traffic from target acquisition, casualties and recruitment.
    assert!(g.set_truce(0, 1, true));
    for _ in 0..25 {
        g.march();
    }
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    for _ in 0..575 {
        g.march();
    }
    for u in &g.units {
        assert_eq!(u.walk.pos, bridge(u.lane)[2 - u.side * 2]);
    }
}

#[test]
fn full_company_breaks_focus_and_finishes_a_manual_move_after_reload() {
    let mut g = Game::new(1);
    house_company(&mut g, 0);
    let ids: Vec<_> = (0..60)
        .map(|i| {
            soldier(
                &mut g,
                0,
                'r',
                Point(450. + (i % 10) as f32 * 4., 330. + (i / 10) as f32 * 4.),
            )
        })
        .collect();
    let p = Point(520., 330.);
    let target = soldier(&mut g, 1, 'n', p);
    assert_eq!(g.population(0), (65, 65));
    assert_eq!(g.maneuver(&ids, 'a', p, target), ids.len());
    g.march();
    assert_eq!(g.issue(&ids, Point(340., 415.)), ids.len());
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    let destinations: Vec<_> = g
        .units
        .iter()
        .take(ids.len())
        .map(|u| *u.walk.route.back().unwrap())
        .collect();
    // Idle troops may acquire another target after reaching their own slot.
    let mut arrived = vec![false; ids.len()];
    for _ in 0..240 {
        g.march();
        for (i, (u, p)) in g.units.iter().zip(&destinations).enumerate() {
            if !arrived[i] {
                assert_eq!(u.service.orders.follow, None);
                arrived[i] = u.walk.pos == *p;
                assert!(arrived[i] || !u.walk.route.is_empty());
            }
        }
        if arrived.iter().all(|v| *v) {
            return;
        }
    }
    panic!(
        "{} troops failed to reach their destination",
        arrived.iter().filter(|&&v| !v).count()
    );
}

#[test]
fn orbital_driver_can_breach_a_lance_but_needs_a_screen_against_troops() {
    for distance in [315., 320., 326., 327.] {
        let mut g = Game::new(1);
        g.time = 60;
        if distance <= 320. {
            g.enable_scouting();
        }
        let origin = Point(319., 190.);
        let target = Point(origin.0 + distance, origin.1);
        site(&mut g, 1, 't', target);
        let tower = g.sites.last_mut().unwrap();
        tower.works.upgraded = true;
        tower.level = ordnance::TIERS.len() - 1;
        assert_eq!(tower.range(), 315.);
        soldier(&mut g, 0, 'Õ', origin);
        let hp = g.units[0].hp;
        g.battle();
        assert_eq!(g.sites.last().unwrap().damage > 0, distance <= 326.);
        assert_eq!(g.units.first().is_none_or(|u| u.hp < hp), distance <= 315.);
    }
    let mut g = Game::new(1);
    g.time = 60;
    soldier(&mut g, 0, 'Õ', Point(319., 190.));
    soldier(&mut g, 1, 'n', Point(340., 190.));
    let hp = g.units[1].hp;
    g.battle();
    assert_eq!(g.units[1].hp, hp);
}

#[test]
fn towers_join_off_grid_in_both_directions_and_accept_a_gate() {
    let a = Point(390., 330.);
    for b in [
        Point(490., 330.),
        Point(390., 425.),
        Point(490., 275.),
        Point(489., 315.),
    ] {
        let mut g = Game::new(1);
        g.nations[0].age = 2;
        site(&mut g, 0, 't', a);
        site(&mut g, 0, 't', b);
        let plan = g.wall_plan(0, a, b);
        assert!(plan.valid, "{b:?} {:?}", plan.points);
        let mut reverse = g.wall_plan(0, b, a);
        reverse.points.reverse();
        assert!(reverse.valid);
        assert_eq!(plan.points, reverse.points);
        let gate = plan.points[0];
        let ids = [1, 2, 3, 4, 5];
        let before = g.nations[0].timber;
        assert!(g.build_wall(0, &ids, a, b));
        assert_eq!(before - g.nations[0].timber, plan.timber);
        step(&mut g, 240);
        assert!(g.sites.iter().all(|s| s.ready()));
        assert!(g.carve_gate(0, &ids, gate));
        step(&mut g, 200);
        let g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(!g.paths(0).blocks.iter().any(|p| p.contains(gate)));
        assert!(g.paths(1).blocks.iter().any(|p| p.contains(gate)));
    }
}

#[test]
fn anchored_run_rejects_obstacles_enemies_and_short_funds_atomically() {
    let mut g = Game::new(1);
    g.nations[0].age = 2;
    let a = Point(390., 330.);
    let b = Point(490., 330.);
    site(&mut g, 0, '3', a);
    site(&mut g, 1, 't', b);
    assert!(!g.wall_plan(0, a, b).valid);
    g.sites.last_mut().unwrap().side = 0;
    assert_eq!(
        g.wall_plan(0, b, Point(550., 330.)).reason,
        Some("Leave room for the river crossing")
    );
    let mid = Point(440., 330.);
    assert_eq!(g.wall_plan(0, a, b).points, [mid]);
    let count = g.sites.len();
    let wood = g.nations[0].timber;
    soldier(&mut g, 0, 'n', mid);
    assert_eq!(g.wall_plan(0, a, b).blocked, [mid]);
    assert!(!g.build_wall(0, &[1], a, b));
    assert_eq!((g.sites.len(), g.nations[0].timber), (count, wood));
    g.units.clear();
    assert!(g.wall_plan(0, a, b).valid);
    g.nations[0].timber = 0;
    assert!(g.wall_plan(0, a, b).reason.is_some());
    assert!(!g.build_wall(0, &[1], a, b));
}

#[test]
fn orbital_reserve_needs_income_and_pays_for_one_driver() {
    let mut g = Game::new(3);
    assert!(g.opening_epoch(13));
    g.rules.empire = true;
    g.time = 1800;
    site(&mut g, 1, 't', Point(1050., 330.));
    site(&mut g, 0, 'W', Point(390., 330.));
    for x in [410., 440., 470., 500.] {
        soldier(&mut g, 0, 'n', Point(x, 390.));
    }
    g.nations[0].food = 1500;
    g.nations[0].timber = 0;
    assert!(!g.counter_recruit(0, None, false));
    g.nations[0].receive(Resource::Timber, 16, g.time);
    assert!(g.counter_recruit(0, None, false));
    assert_eq!(g.nations[0].timber, 16);
    assert!(!g.counter_recruit(0, None, true));
    g.nations[0].timber = 140;
    assert!(g.counter_recruit(0, None, false));
    assert_eq!(g.nations[0].timber, 0);
    assert_eq!(g.sites.last().unwrap().queue[0].kind, 'Õ');
    assert!(!g.counter_recruit(0, None, false));
}

#[test]
fn sentry_post_returns_after_reload_and_releases_on_move() {
    let mut g = Game::new(1);
    assert!(g.opening_epoch(2));
    let post = Point(390., 330.);
    let guard = soldier(&mut g, 0, 'n', Point(340., 330.));
    let ram = soldier(&mut g, 0, 'R', Point(350., 410.));
    assert_eq!(g.maneuver(&[ram, guard], 'g', post, 0), 1);
    for _ in 0..30 {
        g.march();
    }
    assert_eq!(g.units[0].walk.pos, post);
    soldier(&mut g, 1, 'n', Point(515., 330.));
    g.units[2].service.orders.mode = Some('h');
    for _ in 0..10 {
        g.march();
    }
    assert!(g.units[0].walk.pos.0 > post.0);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    g.units[2].walk.pos = Point(549., 330.);
    for _ in 0..20 {
        g.march();
    }
    assert_eq!(g.units[0].walk.pos, post);
    let target = Point(390., 430.);
    assert!(g.direct(guard, target));
    for _ in 0..40 {
        g.march();
    }
    assert_eq!(g.units[0].walk.pos, target);
    assert_eq!(g.units[0].service.orders.patrol, None);
}

#[test]
fn sentry_post_prioritizes_troops_and_ignores_buildings() {
    let mut g = Game::new(1);
    let post = Point(390., 330.);
    let id = soldier(&mut g, 0, 'r', post);
    assert_eq!(g.maneuver(&[id], 'g', post, 0), 1);
    site(&mut g, 1, 'h', Point(460., 330.));
    soldier(&mut g, 1, 'n', Point(500., 330.));
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, 0);
    assert!(g.units[1].hp < g.units[1].max_hp);
}

#[test]
fn sentry_response_prefers_a_nearby_counter_and_busy_supplies() {
    let mut g = Game::new(3);
    let threat = Point(500., 330.);
    for x in [350., 360., 370., 380.] {
        soldier(&mut g, 0, 'n', Point(x, 330.));
    }
    soldier(&mut g, 0, 'À', Point(320., 330.));
    soldier(&mut g, 1, 'Â', threat);
    g.defend(0, threat);
    assert!(!g.units[4].walk.route.is_empty());
    assert!(g.units[0].walk.route.is_empty());
    let mut g = Game::new(3);
    let near = Point(935., 330.);
    let far = Point(1010., 170.);
    for p in [near, far] {
        site(&mut g, 1, 'l', p);
    }
    for (w, p) in g
        .workers
        .iter_mut()
        .filter(|w| w.side == 1)
        .zip([near, far, far])
    {
        w.walk.pos = p;
    }
    assert_eq!(g.exposed_supply(0, KEEPS[1], None), Some(far));
    soldier(&mut g, 1, 'n', Point(1010., 70.));
    assert_eq!(g.exposed_supply(0, KEEPS[1], None), Some(near));
}

#[test]
fn sentry_post_is_not_a_source_of_vision() {
    let mut g = Game::new(1);
    g.enable_scouting();
    let position = Point(255., 60.);
    let post = Point(405., 60.);
    let contact = Point(535., 60.);
    let guard = soldier(&mut g, 0, 'n', position);
    soldier(&mut g, 1, 'n', contact);
    assert_eq!(g.maneuver(&[guard], 'g', post, 0), 1);
    assert!(!g.sight(0).sees(contact));
    g.march();
    assert_eq!(g.units[0].walk.route.back(), Some(&post));
    soldier(&mut g, 0, 'd', Point(510., 60.));
    assert!(g.sight(0).sees(contact));
    g.march();
    assert_eq!(g.units[0].walk.route.back(), Some(&contact));
}

#[test]
fn market_relief_pays_for_every_lot_and_keeps_a_reserve() {
    let mut g = Game::new(42);
    g.time = 1800;
    g.nations[1].age = 11;
    g.nations[1].food = 1064;
    g.nations[1].timber = 0;
    g.nations[1].ledger.coin = 30;
    g.supply_timber(1);
    assert_eq!(g.nations[1].food, 1064);
    g.rules.empire = true;
    g.supply_timber(1);
    assert_eq!(g.nations[1].food, 1064);
    site(&mut g, 1, 'y', Point(1050., 330.));
    g.rules.empire = false;
    g.supply_timber(1);
    assert_eq!(g.nations[1].food, 1064);
    g.rules.empire = true;
    g.supply_timber(1);
    let n = &g.nations[1];
    assert_eq!(n.record.timber_bought, 32);
    assert_eq!((n.food, n.timber, n.ledger.coin), (1000, 32, 34));
    assert_eq!(n.ledger.income(g.time), [0; 5]);
    g.supply_timber(1);
    assert_eq!(g.nations[1].timber, 32);
}

#[test]
fn crowded_orders_keep_distinct_slots_at_the_map_corner() {
    let mut g = Game::new(1);
    house_company(&mut g, 0);
    let ids: Vec<_> = (0..60)
        .map(|i| {
            soldier(
                &mut g,
                0,
                if i % 5 == 0 { 'R' } else { 'r' },
                Point(450., 330.),
            )
        })
        .collect();
    let [x, y, ..] = g.map.bounds;
    assert_eq!(g.issue(&ids, Point(x + 40., y + 45.)), 60);
    let slots: std::collections::HashSet<_> = g
        .units
        .iter()
        .filter(|u| ids.contains(&u.id))
        .map(|u| u.walk.route.back().unwrap().pixel())
        .collect();
    assert_eq!(slots.len(), 60);
}

#[test]
fn crowded_orders_replan_after_a_new_wall_blocks_the_approach() {
    let mut g = Game::new(1);
    let id = soldier(&mut g, 0, 'R', Point(500., 150.));
    let goal = Point(930., 150.);
    assert!(g.direct(id, goal));
    assert_eq!(g.units.last().unwrap().lane, 0);
    site(&mut g, 1, '2', crate::field::bridge(0)[0]);
    g.reroute();
    let unit = g.units.last().unwrap();
    assert_eq!(unit.lane, 1);
    assert_eq!(unit.walk.route.back(), Some(&goal));
    assert!(unit.walk.route.contains(&crate::field::bridge(1)[1]));
}
