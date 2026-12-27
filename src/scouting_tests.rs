use super::*;

fn advance(g: &mut Game, seconds: u32) {
    for _ in 0..seconds {
        g.tick();
    }
}

#[test]
fn unexplored_rivals_pay_for_scouts_before_they_can_order_a_raid() {
    let mut g = Game::new(7);
    assert_eq!(g.raid_target(1), Some(KEEPS[0]));
    g.enable_scouting();
    assert_eq!(g.raid_target(1), None);
    g.tick();
    assert_eq!(g.nations[1].food, 75 - cost('d', 0).0);
    assert!(g.units.is_empty());
    advance(&mut g, 3);
    assert_eq!(g.raid_target(1), None);
    assert!(
        g.units
            .iter()
            .any(|u| u.kind == 'd' && u.side == 1 && !u.walk.route.is_empty())
    );
    advance(&mut g, 25);
    assert_eq!(g.raid_target(1), Some(KEEPS[0]));
    let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    copy.enable_scouting();
    advance(&mut g, 90);
    advance(&mut copy, 90);
    assert_eq!(g.save_json(), copy.save_json());
    assert!(g.nations[0].keep < 100);
}

#[test]
fn unseen_demolition_survives_in_only_the_observers_memory_until_revisited() {
    let mut g = Game::skirmish(17, 3, 3);
    g.enable_scouting();
    let center = g.sites[1].id;
    // Put the scout at the edge of its vision, outside the enemy district.
    assert!(g.act(1, 'd', center));
    for _ in 0..duration('d') {
        g.step_with(|_| {});
    }
    let p = g.map.local(2, Point(390., 330.));
    let lookout = g.map.local(2, Point(720., 330.));
    let home = g.units[0].walk.pos;
    g.units[0].walk = Walker::new(lookout);
    let mut building = Site::foundation(2, 'h', g.id(), p);
    building.work = 100;
    let id = building.id;
    g.sites.push(building);
    g.scout(1, center);
    assert_eq!(g.raid_target(1), Some(p));
    assert_eq!(g.raid_target(3), None);
    assert!(g.set_truce(1, 2, true));
    assert_eq!(g.raid_target(1), None);
    assert!(g.set_truce(1, 2, false));
    g.units[0].walk = Walker::new(home);
    assert!(g.demolish(2, id));
    g.scout(1, center);
    assert!(g.recon[1].reports.iter().any(|r| r.pos == p));
    g.units[0].walk = Walker::new(lookout);
    g.scout(1, center);
    assert!(!g.recon[1].reports.iter().any(|r| r.pos == p));
}

#[test]
fn fogged_free_for_all_scouts_search_and_discover_independently() {
    for size in 1..=3 {
        let mut g = Game::skirmish(42, 3, size);
        g.enable_scouting();
        advance(&mut g, 9);
        for side in 1..4 {
            assert!(g.recon[side].deposits[4 * side]);
            assert!(!g.recon[side].deposits[0]);
            let destinations: Vec<_> = g
                .units
                .iter()
                .filter(|u| u.side == side && u.kind == 'd')
                .filter_map(|u| u.walk.route.back())
                .collect();
            assert!(!destinations.is_empty());
            if size > 1 {
                assert_eq!(destinations.len(), 2);
                assert_ne!(destinations[0], destinations[1]);
            }
        }
        let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
        advance(&mut copy, 12);
        advance(&mut g, 12);
        assert_eq!(g.save_json(), copy.save_json());
        for _ in 0..150 {
            if (1..4).any(|s| {
                g.recon[s]
                    .reports
                    .iter()
                    .any(|r| r.settlement && r.owner != 0)
            }) {
                break;
            }
            g.tick();
        }
        assert!(
            (1..4).any(|s| g.recon[s]
                .reports
                .iter()
                .any(|r| r.settlement && r.owner != 0)),
            "size {size}"
        );
    }
}

#[test]
fn incompatible_scouting_records_fail_load() {
    let mut g = Game::new(5);
    g.enable_scouting();
    advance(&mut g, 35);
    g.recon[1].reports[0].owner = 5;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    g.recon[1].reports.clear();
    g.recon[1].deposits.clear();
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn an_unobserved_deposit_keeps_its_last_known_stock_status() {
    let mut g = Game::new(1);
    g.enable_scouting();
    let center = g.sites[1].id;
    let p = g.map.deposits[0];
    g.scout(1, center);
    assert!(!g.known_deposit(1, 0));
    let home = g.workers[5].walk.pos;
    g.workers[5].walk = Walker::new(p);
    g.scout(1, center);
    assert!(g.known_deposit(1, 0));
    g.workers[5].walk = Walker::new(home);
    g.stock[0] = 0;
    g.scout(1, center);
    assert!(g.known_deposit(1, 0));
    g.workers[5].walk = Walker::new(p);
    g.scout(1, center);
    assert!(!g.known_deposit(1, 0));
}

#[test]
fn hidden_troops_do_not_influence_lane_pressure() {
    let mut g = Game::new(1);
    g.enable_scouting();
    assert!(g.order('d'));
    for _ in 0..duration('d') {
        g.step_with(|_| {});
    }
    let sight = g.sight(1);
    assert_eq!(g.lane_pressure(1, Some(&sight)), [0, 0]);
    let observed = g.lane_pressure(1, None);
    assert!(observed[0] > 0);
    g.units[0].walk = Walker::new(Point(1050., 330.));
    assert_eq!(g.lane_pressure(1, Some(&sight)), observed);
    assert!(g.set_truce(0, 1, true));
    assert_eq!(g.lane_pressure(1, Some(&sight)), [0, 0]);
}

#[test]
fn remembered_defenses_change_target_until_the_report_ages() {
    let mut g = Game::skirmish(17, 3, 1);
    g.enable_scouting();
    let home = g.map.camps[1];
    let near = Point(home.0 + 110., home.1);
    let far = Point(home.0 + 200., home.1);
    for (owner, pos, danger) in [(0, near, 200), (2, far, 0)] {
        g.recon[1].reports.push(Report {
            owner,
            pos,
            danger,
            settlement: true,
            armed: false,
            seen: 0,
        });
    }
    assert_eq!(g.raid_target(1), Some(far));
    g.time = 22;
    assert_eq!(g.raid_target(1), Some(near));
    g.nations[0].keep = 0;
    assert_eq!(g.raid_target(1), Some(far));
}

#[test]
fn defenders_recall_only_against_observed_hostiles() {
    let mut g = Game::new(1);
    for side in 0..2 {
        assert!(g.act(side, 'd', g.sites[side].id));
    }
    for _ in 0..duration('d') {
        g.step_with(|_| {});
    }
    for u in &mut g.units {
        u.kind = 'n';
    }
    g.units[0].walk = Walker::new(Point(825., 330.));
    assert_eq!(g.danger(1, Some(&g.sight(1))), None);
    let p = Point(1040., 330.);
    g.units[0].walk = Walker::new(p);
    assert_eq!(g.danger(1, Some(&g.sight(1))), Some(p));
    assert!(g.ranged_support(1, p));
    g.units[1].kind = 'r';
    assert!(!g.ranged_support(1, p));
    g.units[1].kind = 'n';
    g.defend(1, p);
    assert_eq!(g.units[1].walk.route.back(), Some(&p));
    let issued = g.units[1].walk.order;
    g.defend(1, p);
    assert_eq!(g.units[1].walk.order, issued);
    assert!(g.set_truce(0, 1, true));
    assert_eq!(g.danger(1, None), None);
}

#[test]
fn expansion_pays_and_needs_explored_deposits() {
    let mut g = Game::skirmish(17, 1, 2);
    g.enable_scouting();
    let builders = [g.workers[5].id];
    assert!(!g.expand(1, &builders, Some(&g.sight(1))));
    g.recon[1].deposits.fill(true);
    let before = (g.nations[1].food, g.nations[1].timber);
    assert!(g.expand(1, &builders, None));
    assert_eq!(
        (before.0 - g.nations[1].food, before.1 - g.nations[1].timber),
        cost('v', 0)
    );
    assert_eq!(g.sites.last().unwrap().kind, 'v');
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
}

#[test]
fn research_preferences_rank_only_the_offered_findings() {
    use Finding::*;
    assert_eq!(strategy::preferred_finding(1, [Spans, Hydraulics]), '2');
    assert_eq!(strategy::preferred_finding(2, [Spans, Hydraulics]), '1');
    assert_eq!(
        strategy::preferred_finding(2, [Hydraulics, Irrigation]),
        '2'
    );
    assert_eq!(strategy::preferred_finding(3, [Irrigation, Spans]), '2');
}

#[test]
fn a_prosperous_computer_finishes_a_resource_outpost() {
    let mut g = Game::skirmish(17, 1, 2);
    assert!(g.set_truce(0, 1, true));
    g.nations[1].food = 2000;
    g.nations[1].timber = 2000;
    advance(&mut g, 225);
    assert!(
        g.sites
            .iter()
            .any(|s| s.side == 1 && s.kind == 'v' && s.ready() && s.pos != g.map.camps[1]),
        "{}",
        g.sites
            .iter()
            .filter(|b| b.side == 1)
            .map(|b| b.kind)
            .collect::<String>()
    );
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
}

#[test]
fn allied_guard_cost_respects_observers_sight() {
    let mut g = Game::skirmish(13, 3, 1);
    let p = g.map.camps[1];
    let mut tower = Site::foundation(2, 't', g.id(), p);
    tower.work = 100;
    g.sites.push(tower);
    let sight = g.sight(0);
    let cost = |rules, sight| guard_cost(rules, &g.units, &g.sites, 1, p, sight);
    assert_eq!(cost(&g.rules, None), 0);
    let fixed = rules::Rules {
        teams: vec![0, 1, 1, 2],
        ..Default::default()
    };
    assert_eq!(cost(&fixed, None), 200);
    assert_eq!(cost(&fixed, Some(&sight)), 0);
}

#[test]
fn hidden_stock_changes_do_not_trigger_construction() {
    let mut g = Game::new(1);
    g.enable_scouting();
    g.stock[1] = 0;
    let center = g.sites[0].id;
    g.scout(0, center);
    let hidden = Sight {
        sources: vec![],
        origin: Point(0., 0.),
    };
    g.stock[0] = 0;
    assert!(!g.local_shortage(0, Resource::Food, Some(&hidden), 300));
    assert!(g.local_shortage(0, Resource::Food, Some(&g.sight(0)), 300));
}
