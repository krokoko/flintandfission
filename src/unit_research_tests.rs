use super::*;

fn setup() -> (Game, u32, u32) {
    let mut g = Game::new(3);
    g.nations[0].food = 500;
    g.nations[0].timber = 500;
    let mut build = |k| {
        assert!(g.order(k));
        for _ in 0..18 {
            g.tick();
        }
        g.sites
            .iter()
            .find(|b| b.side == 0 && b.kind == k)
            .unwrap()
            .id
    };
    let b = build('b');
    let lab = build('Z');
    (g, b, lab)
}
fn run(g: &mut Game, n: u32) {
    for _ in 0..n {
        g.step_with(|_| {});
    }
}

fn fully_research_clubmen(mut g: Game, b: u32, id: u32) -> Game {
    for level in 1..MAX {
        if level >= 2 {
            assert!(!g.invest(0, id, 'n'));
            if level == 3 {
                assert!(!g.retrofit(0, id));
                g.nations[0].age = 5;
            }
            assert!(g.retrofit(0, if level == 2 { b } else { id }));
            run(&mut g, 80);
        }
        assert!(g.invest(0, id, 'n'));
        assert!(!g.invest(0, id, 'r'));
        run(&mut g, steps(level) - 1);
        g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(g.nations[0].program.level('n'), level);
        run(&mut g, 1);
        assert_eq!(g.nations[0].program.level('n'), level + 1);
    }
    assert!(!g.invest(0, id, 'n'));
    g
}
#[test]
fn research_applies_to_deployed_and_future_units_only_for_the_owner() {
    let (mut g, b, id) = setup();
    assert!(g.act(0, 'n', b));
    run(&mut g, 40);
    assert_eq!(g.nations[0].record.finished_queues, 1);
    let base = combat::attack('n');
    assert!(!g.invest(1, id, 'n'));
    assert!(!g.invest(0, b, 'n'));
    assert!(!g.invest(0, id, 'S'));
    assert!(!g.invest(0, id, 'c'));
    g = fully_research_clubmen(g, b, id);
    assert!(g.act(0, 'n', b));
    run(&mut g, 20);
    let troops: Vec<_> = g
        .units
        .iter()
        .filter(|u| u.side == 0 && u.kind == 'n')
        .map(|u| u.strength(&g))
        .collect();
    assert_eq!(troops, [base + 2, base + 2]);
    assert_eq!(g.nations[0].program.armor('n'), 3);
    assert_eq!(g.nations[1].program.level('n'), 1);
    assert!(g.invest(0, id, 'r'));
    let wood = g.nations[0].timber;
    assert!(g.demolish(0, id));
    assert!(g.nations[0].program.project.is_none());
    assert_eq!(g.nations[0].timber, wood);
    assert_eq!(g.nations[0].program.level('n'), 4);
}
#[test]
fn cancellation_returns_only_unfinished_share_once_and_resumes_training() {
    let (mut g, b, id) = setup();
    assert!(g.site_command(&format!("invest {id} required")));
    run(&mut g, 60);
    let stock = |g: &Game| (g.nations[0].food, g.nations[0].timber);
    let (f, w) = stock(&g);
    assert!(!g.cancel_work(1, id));
    assert!(g.site_command(&format!("cancel {id}")));
    assert!(!g.cancel_work(0, id));
    assert_eq!(g.nations[0].record.finished_studies, 0);
    assert_eq!(stock(&g), (f + 11, w + 7));
    assert_eq!(g.nations[0].program.level('n'), 1);
    assert!(g.act(0, 'n', b));
    assert!(g.retrofit(0, b));
    run(&mut g, 40);
    let (_, w) = stock(&g);
    assert!(g.act(0, '-', b));
    assert_eq!(g.nations[0].timber, w + 11);
    assert!(!g.act(0, '-', b));
    run(&mut g, 40);
    assert!(g.units.iter().any(|u| u.side == 0 && u.kind == 'n'));
    g.nations[0].advancement = 225;
    let (f, w) = stock(&g);
    let town = g.sites[0].id;
    assert!(g.cancel_work(0, town));
    assert!(!g.cancel_work(0, town));
    assert_eq!(stock(&g), (f + 75, w + 56));
}

#[test]
fn reject_orphaned_or_impossible_studies_on_load() {
    let (mut g, b, id) = setup();
    assert!(g.invest(0, id, 'r'));
    g.nations[0].program.project.as_mut().unwrap().center = b;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    g.nations[0].program.project = None;
    for (kind, level) in [('n', 5), ('n', 4), ('S', 2), ('c', 2), (FIRE, 3)] {
        g.nations[0].program.levels.insert(kind, level);
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
        g.nations[0].program.levels.clear();
    }
}

#[test]
fn lodge_qualifies_only_for_its_ranged_recruits() {
    let (mut g, b, id) = setup();
    for k in ['n', 'r'] {
        assert!(g.invest(0, id, k));
        run(&mut g, steps(1));
    }
    assert!(g.lodge(0, b, '6'));
    assert!(g.lodge(0, b, '8'));
    run(&mut g, 80);
    let before = (g.nations[0].food, g.nations[0].timber);
    assert!(!g.invest(0, id, 'n'));
    assert_eq!((g.nations[0].food, g.nations[0].timber), before);
    assert!(g.invest(0, id, 'r'));
}

#[test]
fn fission_unlocks_local_generation_only_after_completion() {
    let (mut g, _, lab) = setup();
    assert!(!g.invest(0, lab, FISSION));
    g.nations[0].age = ATOMIC;
    assert!(g.check(0, FISSION, 0).is_err());
    assert!(!g.invest(0, lab, FISSION));
    assert!(g.order(education::SCHOOL));
    run(&mut g, 250);
    assert!(g.retrofit(0, g.sites.last().unwrap().id));
    run(&mut g, 80);
    assert!(g.invest(0, lab, FISSION));
    run(&mut g, steps(1) - 1);
    assert!(g.check(0, FISSION, 0).is_err());
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    run(&mut g, 1);
    assert!(!g.invest(0, lab, FISSION));
    assert!(g.check(0, FISSION, 0).is_ok());
    let id = g.id();
    let mut reactor = Site::foundation(0, FISSION, id, Point(390., 330.));
    g.sites.push(reactor.clone());
    run(&mut g, 10);
    assert_eq!(g.nations[0].ledger.energy, 0);
    g.sites.last_mut().unwrap().work = 100;
    run(&mut g, 20);
    assert_eq!(g.nations[0].ledger.energy, 2);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    reactor.id = g.id();
    reactor.pos = Point(270., 185.);
    reactor.work = 100;
    g.sites.push(reactor);
    run(&mut g, 10);
    assert_eq!(g.nations[0].ledger.energy, 4);
    assert!(g.demolish(0, id));
    run(&mut g, 10);
    assert_eq!(g.nations[0].ledger.energy, 5);
    assert_eq!(g.nations[1].ledger.energy, 0);
}

#[test]
fn rival_prioritizes_hafting_then_preserves_food_with_surplus() {
    let mut g = Game::new(1);
    let mut hearth = Site::foundation(1, 'Z', g.id(), g.map.local(1, Point(390., 330.)));
    hearth.work = 100;
    g.sites.push(hearth);
    g.nations[1].food = 230;
    g.nations[1].timber = 190;
    g.rival_research(1);
    assert_eq!(g.nations[1].program.project.as_ref().unwrap().kind, 'n');
    for _ in 0..steps(1) {
        g.advance_programs();
    }
    g.rival_research(1);
    assert_eq!(g.nations[1].program.project.as_ref().unwrap().kind, FIRE);
    assert_eq!((g.nations[1].food, g.nations[1].timber), (170, 150));
    let mut resumed = Game::load_json(g.save_json().as_bytes()).unwrap();
    for _ in 0..steps(1) {
        resumed.advance_programs();
    }
    assert!(resumed.nations[1].program.known(FIRE));
    assert!(!resumed.nations[0].program.known(FIRE));
}

#[test]
fn discoveries_are_one_time_faction_studies_and_both_orders_work() {
    for (age, key, troop) in [
        (1, discoveries::ALLOY, 'r'),
        (2, discoveries::CHARCOAL, 'S'),
    ] {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(age));
        let id = g.id();
        let mut lab = Site::foundation(0, 'Z', id, Point(390., 330.));
        lab.work = 100;
        g.sites.push(lab);
        let mut rival = Site::foundation(1, 'Z', g.id(), g.map.local(1, Point(390., 330.)));
        rival.work = 100;
        g.sites.push(rival);
        assert!(g.invest(0, id, key));
        assert!(!g.invest(0, id, troop));
        g.rival_research(1);
        assert_eq!(g.nations[1].program.project.as_ref().unwrap().kind, troop);
        run(&mut g, 119);
        assert!(!g.nations[0].program.known(key));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        run(&mut g, 1);
        assert!(!g.invest(0, id, key));
        assert_eq!(g.nations[0].program.next_study(age), Some(troop));
        assert_eq!(g.nations[1].program.next_study(age), Some(key));
        assert!(g.site_command(&format!("invest {id} required")));
        g.rival_research(1);
        run(&mut g, 120);
        assert!(g.nations.iter().all(|n| n.program.ready(age)));
        assert!(!g.site_command(&format!("invest {id} required")));
    }
}

#[test]
fn optional_discoveries_respect_age_and_do_not_replace_required_studies() {
    let (mut g, _, id) = setup();
    for d in discoveries::ALL {
        assert_eq!(discoveries::find(d.key).unwrap().name, d.name);
        assert_eq!(epochs::era(d.key), d.age);
        assert!(!eligible(d.key));
        assert!(!BUILD.contains(d.key));
        if d.age > 0 {
            assert!(!g.invest(0, id, d.key));
            g.nations[0].program.levels.insert(d.key, 2);
            assert!(Game::load_json(g.save_json().as_bytes()).is_none());
            g.nations[0].program.levels.clear();
        }
    }
    assert!(g.invest(0, id, discoveries::BASKETS));
    run(&mut g, 120);
    assert!(!g.nations[0].program.ready(0));
    assert_eq!(
        g.nations[0].program.gathering_bonus(Resource::Food, true),
        0
    );
    assert_eq!(
        g.nations[1].program.gathering_bonus(Resource::Food, false),
        0
    );
    assert!(!g.invest(0, id, discoveries::BASKETS));
    g.nations[0].program.levels.insert(discoveries::BASKETS, 3);
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn optional_branches_lock_only_after_completion_and_survive_reload() {
    use discoveries::{FOREST, PROTECT, QUARRY, SIEGE};
    for (chosen, other) in [
        (FOREST, QUARRY),
        (QUARRY, FOREST),
        (PROTECT, SIEGE),
        (SIEGE, PROTECT),
    ] {
        let mut g = Game::new(1);
        let age = epochs::era(chosen);
        assert!(g.opening_epoch(age));
        let id = g.id();
        let mut lab = Site::foundation(0, 'Z', id, Point(390., 330.));
        lab.work = 100;
        g.sites.push(lab);
        let next = g.nations[0].program.next_study(age);
        assert!(g.invest(0, id, chosen));
        run(&mut g, 119);
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(g.nations[0].program.branch_lock(other).is_none());
        run(&mut g, 1);
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(!g.invest(0, id, other));
        let p = &g.nations[0].program;
        assert!(p.known(chosen));
        assert!(p.branch_lock(other).is_some());
        assert_eq!(p.next_study(age), next);
        assert!(g.nations[1].program.branch_lock(other).is_none());
        assert_eq!(p.attack('R'), if chosen == SIEGE { 4 } else { 0 });
        assert_eq!(
            p.armor('n'),
            combat::defense('n') + i32::from(chosen == PROTECT)
        );
        assert_eq!(p.armor('R'), combat::defense('R'));
        assert_eq!(
            p.gathering_bonus(Resource::Stone, false),
            4 * u32::from(chosen == QUARRY)
        );
        assert_eq!(
            p.gathering_bonus(Resource::Timber, false),
            4 * (u32::from(p.known(discoveries::CHARCOAL)) + u32::from(chosen == FOREST))
        );
        g.nations[0].program.levels.insert(other, 2);
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    }
}

#[test]
fn rival_branches_follow_stocks_and_known_defenses() {
    use discoveries::{BASKETS, FOREST, PROTECT, QUARRY, SIEGE};
    for (wood, quarrying, resource, military) in [
        (190, true, FOREST, PROTECT),
        (300, false, FOREST, PROTECT),
        (300, true, QUARRY, SIEGE),
    ] {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(5));
        let mut lab = Site::foundation(0, 'Z', g.id(), Point(390., 330.));
        lab.work = 100;
        g.sites.push(lab);
        if military == SIEGE {
            let mut tower = Site::foundation(1, 't', g.id(), Point(1050., 330.));
            tower.work = 100;
            g.sites.push(tower);
        }
        if quarrying {
            let stone = (0..g.map.deposits.len())
                .find(|&i| g.map.resource(i) == Resource::Stone)
                .unwrap();
            g.workers.iter_mut().find(|w| w.side == 0).unwrap().job = Job::Gather(stone);
        }
        let n = &mut g.nations[0];
        n.food = 500;
        n.timber = wood;
        n.ledger.stone = 0;
        for k in [FIRE, BASKETS, SEEDS, HERDING, required(5).unwrap()] {
            n.program.levels.insert(k, 2);
        }
        for key in [resource, military] {
            g.rival_research(0);
            assert_eq!(g.nations[0].program.project.as_ref().unwrap().kind, key);
            for _ in 0..steps(1) {
                g.advance_programs();
            }
            g.nations[0].timber = wood;
        }
    }
}
