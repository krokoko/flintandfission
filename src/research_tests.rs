use super::*;

fn workshop() -> Game {
    let mut g = Game::new(41);
    g.set_truce(0, 1, true);
    assert!(!g.study(0, 'f', 0));
    assert!(g.site_command("build w 390 330"));
    for _ in 0..10 {
        g.tick();
    }
    g
}
fn restore(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("research save")
}
fn ready(g: &mut Game) {
    for _ in 0..40 {
        if g.nations[0].research.stage == Stage::Ready {
            return;
        }
        g.tick();
    }
    panic!("{}", g.study_status());
}
#[test]
fn paid_once_and_queue_resumes_only_after_the_study() {
    let mut g = workshop();
    let desk = g.desk(0, 0).unwrap().id;
    assert!(g.act(0, '9', desk));
    assert!(g.study(0, 'f', desk));
    assert_eq!((g.nations[0].food, g.nations[0].timber), (20, 35));
    assert!(!g.study(0, 'f', desk));
    assert!(!g.study(0, '1', desk));
    for _ in 0..8 {
        g.tick();
    }
    assert!(g.working(0));
    assert_eq!(g.desk(0, 0).unwrap().queue[0].remaining, duration('9'));
    assert_eq!(g.nations[0].research.reveal(), None);
    let mut resumed = restore(&g);
    ready(&mut resumed);
    ready(&mut g);
    assert_eq!(g.save_json(), resumed.save_json());
    assert!(g.researcher(0).is_none());
    for _ in 0..6 {
        g.tick();
    }
    assert!(g.workers.iter().any(|w| w.side == 0 && w.engineer));
    assert!(g.study(0, 'b', 0));
    let mut g = restore(&g);
    assert!(g.study(0, '2', 0));
    assert!(!g.study(0, '1', 0));
    assert!(!g.study(0, 'x', 0));
    assert_eq!(restore(&g).study_status(), g.study_status());
}

#[test]
fn cancelled_research_cannot_reroll_or_collect_a_second_refund() {
    let mut g = workshop();
    g.nations[0].food = 0;
    assert!(!g.study(0, 'f', 0));
    g.nations[0].food = 100;
    assert!(g.site_command("study f"));
    for _ in 0..10 {
        g.tick();
    }
    let r = &g.nations[0].research;
    let pair = r.offers.unwrap();
    let (f, t) = r.refund();
    assert!(f > 0 && f < COST.0);
    assert!(g.study(0, 'x', 0));
    assert_eq!((g.nations[0].food, g.nations[0].timber), (70 + f, 45 + t));
    assert!(!g.study(0, 'x', 0));
    let mut g = restore(&g);
    g.nations[0].receive(Resource::Ore, 32, g.time);
    assert!(g.study(0, 'f', 0));
    ready(&mut g);
    assert_eq!(g.nations[0].research.reveal(), Some(pair));
    let mut bad = serde_json::to_value(&g).unwrap();
    bad["nations"][0]["research"]["offers"] = serde_json::json!(["Spans", "Spans"]);
    assert!(Game::load_json(bad.to_string().as_bytes()).is_none());
}
#[test]
fn staff_and_workshop_loss_pause_without_another_charge() {
    let mut g = workshop();
    assert!(g.study(0, 'f', 0));
    for _ in 0..5 {
        g.tick();
    }
    let remaining = g.nations[0].research.remaining;
    let id = g.researcher(0).unwrap().id;
    assert_eq!(g.workers_to(0, &[id], Point(320., 250.)), 1);
    g.tick();
    assert_eq!(g.nations[0].research.remaining, remaining);
    assert!(g.study(0, 's', 0));
    g.sites.retain(|b| b.kind != 'w');
    g.sites_removed();
    let mut g = restore(&g);
    assert!(g.researcher(0).is_none());
    assert!(!g.study(0, 's', 0));
    assert!(g.site_command("build w 390 330"));
    for _ in 0..10 {
        g.tick();
    }
    assert_eq!(g.nations[0].research.remaining, remaining);
    assert!(g.study(0, 's', 0));
    assert_eq!((g.nations[0].food, g.nations[0].timber), (45, 5));
    ready(&mut g);
}
#[test]
fn all_four_factions_run_independent_studies() {
    let mut g = Game::skirmish(321, 3, 2);
    for side in 0..4 {
        for other in 0..side {
            g.set_truce(side, other, true);
        }
        let ids: Vec<_> = g
            .workers
            .iter()
            .filter(|w| w.side == side)
            .map(|w| w.id)
            .collect();
        assert!(g.start(side, 'w', &ids, g.map.local(side, Point(390., 330.))));
        g.nations[side].food = 300;
        g.nations[side].timber = 300;
    }
    for _ in 0..12 {
        g.tick();
    }
    assert!(g.study(0, 'f', 0));
    let mut g = restore(&g);
    for _ in 0..42 {
        g.tick();
    }
    assert_eq!(g.nations[0].research.stage, Stage::Ready);
    for n in &g.nations[1..] {
        assert!(
            matches!(n.research.stage, Stage::Adopted(_)),
            "{:?}",
            n.research.stage
        );
    }
    assert_eq!(restore(&g).save_json(), g.save_json());
}
#[test]
fn delivered_ore_opens_a_third_path_without_sharing_the_ai_rng() {
    let mut g = workshop();
    let mut other = restore(&g);
    let seed = g.seed;
    g.nations[0].receive(Resource::Ore, 16, g.time);
    assert!(g.study(0, 'f', 0));
    assert_eq!(g.seed, seed);
    assert!(other.study(0, 'f', 0));
    ready(&mut g);
    ready(&mut other);
    assert_eq!(
        g.nations[0].research.reveal().unwrap()[1],
        Finding::Hydraulics
    );
    assert!(
        !other.nations[0]
            .research
            .reveal()
            .unwrap()
            .contains(&Finding::Hydraulics)
    );
    assert!(g.study(0, '2', 0));
    assert!(g.nations[0].research.adopted(Finding::Hydraulics));
    let seam = g.map.deposits[g.map.organic + 1];
    assert!(g.site_command("build w 118 430"));
    for _ in 0..17 {
        g.tick();
    }
    let id = g.workers[0].id;
    assert_eq!(g.issue(&[id], seam), 1);
    for _ in 0..100 {
        g.step();
        if g.workers[0].cargo.is_some() {
            break;
        }
    }
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().amount, 32);
    assert_eq!(restore(&g).study_status(), g.study_status());
}
#[test]
fn same_start_can_support_a_food_network_or_a_fast_gate() {
    let mut g = workshop();
    assert!(g.study(0, 'f', 0));
    ready(&mut g);
    let mut routes = restore(&g);
    let food_first = g.nations[0].research.reveal().unwrap()[0] == Finding::Irrigation;
    assert!(g.study(0, if food_first { '1' } else { '2' }, 0));
    assert!(routes.study(0, if food_first { '2' } else { '1' }, 0));
    for game in [&mut g, &mut routes] {
        game.nations[0].timber = 140;
        assert!(game.site_command("build f 270 185"));
        for _ in 0..8 {
            game.tick();
        }
        let worker = game.workers[0].id;
        assert_eq!(game.issue(&[worker], Point(270., 185.)), 1);
        for _ in 0..80 {
            game.step();
            if game.workers[0].cargo.is_some() {
                break;
            }
        }
        assert_eq!(
            game.workers[0].cargo.as_ref().unwrap().amount,
            if game.nations[0].research.adopted(Finding::Irrigation) {
                24
            } else {
                16
            }
        );
        assert!(game.site_command("build 2 270 480"));
        for _ in 0..12 {
            game.tick();
        }
        assert!(game.site_command("build 3 270 480"));
        for _ in 0..10 {
            game.tick();
        }
        assert!(game.order('d'));
        for _ in 0..4 {
            game.tick();
        }
        let unit = game.units.iter_mut().find(|u| u.side == 0).unwrap();
        let p = Point(200., 480.);
        unit.walk = Walker::new(p);
        let id = unit.id;
        assert!(game.direct(id, Point(340., 480.)));
        game.step();
        let moved = game
            .units
            .iter()
            .find(|u| u.id == id)
            .unwrap()
            .walk
            .pos
            .distance(p);
        let expected = if game.nations[0].research.adopted(Finding::Spans) {
            12.75
        } else {
            8.5
        };
        assert!((moved - expected).abs() < 0.01);
        for _ in 0..11 {
            game.step();
        }
        let x = game.units.iter().find(|u| u.id == id).unwrap().walk.pos.0;
        assert_eq!(x == 340., game.nations[0].research.adopted(Finding::Spans));
        assert_eq!(restore(game).study_status(), game.study_status());
    }
}

#[test]
fn rivals_can_reach_discovery_from_an_unmodified_opening() {
    let mut g = Game::skirmish(42, 3, 2);
    for side in 0..4 {
        for other in 0..side {
            g.set_truce(side, other, true);
        }
    }
    for _ in 0..260 {
        g.tick();
    }
    for (s, n) in g.nations.iter().enumerate().skip(1) {
        assert!(
            matches!(n.research.stage, Stage::Adopted(_)),
            "{} {:?} {} {} {:?}",
            s,
            n.research.stage,
            n.food,
            n.timber,
            g.sites
                .iter()
                .filter(|b| b.side == s)
                .map(|b| b.kind)
                .collect::<Vec<_>>()
        );
    }
}

#[test]
fn rival_selects_hydraulics_when_ore_qualifies() {
    let mut g = workshop();
    g.nations[0].receive(Resource::Ore, 16, g.time);
    assert!(g.study(0, 'f', 0));
    ready(&mut g);
    g.computer_study(0);
    assert!(g.nations[0].research.adopted(Finding::Hydraulics));
}

#[test]
fn blocked_first_candidate_does_not_prevent_funding() {
    let mut g = workshop();
    for w in &mut g.workers {
        if w.side == 0 {
            w.stop_job();
            w.walk.pos = Point(180., 180.)
        }
    }
    g.workers[0].walk.pos = Point(390., 240.);
    for (left, right, top, bottom) in [
        (370., 380., 220., 260.),
        (400., 410., 220., 260.),
        (370., 410., 220., 230.),
        (370., 410., 250., 260.),
    ] {
        g.map
            .sea
            .push(navigation::Block::sea(left, right, top, bottom));
    }
    assert!(g.study(0, 'f', 0));
    assert!(g.workers[0].idle());
    assert_ne!(g.researcher(0).unwrap().id, g.workers[0].id);
    assert_eq!(g.nations[0].food, 45);
}

#[test]
fn insight_shortens_a_staffed_study_without_skipping_its_choice() {
    let mut g = workshop();
    g.nations[0].timber = 300;
    g.nations[0].food = 300;
    let mut hall = Site::foundation(0, 'Y', g.id(), Point(390., 470.));
    hall.work = 100;
    let id = hall.id;
    g.sites.push(hall);
    assert!(g.act(0, heroes::pair(0)[1], id));
    for _ in 0..15 {
        g.tick();
    }
    let hero = g.units[0].id;
    assert!(g.study(0, 'f', 0));
    for _ in 0..8 {
        g.tick();
    }
    let before = g.nations[0].research.remaining;
    assert!(g.cast_power(0, hero));
    assert_eq!(g.nations[0].research.remaining, before - 80);
    let mut g = restore(&g);
    ready(&mut g);
    assert!(g.study(0, '1', 0));
}
