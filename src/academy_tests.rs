use super::*;
fn wait(g: &mut Game, t: u32) {
    for _ in 0..t {
        g.tick()
    }
}
fn campus() -> Game {
    let mut g = Game::new(41);
    g.nations[0].age = 1;
    g.set_truce(0, 1, true);
    g.nations[0].food = 300;
    g.nations[0].timber = 400;
    assert!(g.site_command("build w 390 330"));
    wait(&mut g, 10);
    assert!(g.site_command("build m 270 185"));
    wait(&mut g, 12);
    assert!(g.site_command("study h"));
    assert!(!g.study(0, 'h', 0));
    g
}
fn restore(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).unwrap()
}
#[test]
fn parallel_studies_pause_separately_and_survive_hall_loss() {
    let mut g = campus();
    assert!(g.study(0, 'f', 0));
    assert!(g.study(0, 'j', 0));
    assert!(!g.study(0, 'j', 0));
    wait(&mut g, 6);
    let remaining = g.nations[0].academy.remaining;
    assert!(remaining > 0 && remaining < STEPS);
    let mut g = restore(&g);
    let who = g.scholar(0).unwrap().id;
    assert_eq!(g.workers_to(0, &[who], Point(320., 250.)), 1);
    wait(&mut g, 20);
    assert_eq!(g.nations[0].academy.remaining, remaining);
    assert!(g.study(0, 'b', 0));
    assert!(g.study(0, 'j', 0));
    g.sites.retain(|b| b.kind != 'm');
    g.sites_removed();
    let mut g = restore(&g);
    assert!(!g.study(0, 'j', 0));
    assert!(g.site_command("build m 270 185"));
    wait(&mut g, 15);
    assert!(g.study(0, 'h', 0));
    let before = g.nations[0].food;
    assert!(g.study(0, 'j', 0));
    assert_eq!(before, g.nations[0].food);
    assert!(g.study(0, 'q', 0));
    assert!(!g.study(0, 'q', 0));
    assert_eq!(
        g.nations[0].food,
        before + PRICE.0 * remaining as i32 / STEPS as i32
    );
}
#[test]
fn fieldwork_requires_delivery_before_seed_garden() {
    let mut g = campus();
    assert!(!g.study(0, 'u', 0));
    assert!(!g.study(0, 'm', 0));
    assert!(g.study(0, 'f', 0));
    assert!(g.study(0, 'j', 0));
    wait(&mut g, 30);
    assert!(g.study(0, 'm', 0));
    assert!(!g.study(0, 't', 0));
    let choice = if g.nations[0].research.reveal().unwrap()[0] == Finding::Irrigation {
        '1'
    } else {
        '2'
    };
    assert!(g.study(0, choice, 0));
    assert!(g.nations[0].research.adopted(Finding::Irrigation));
    assert!(!g.study(0, 'j', 0));
    assert!(g.site_command("build f 270 480"));
    wait(&mut g, 17);
    let id = g.workers[0].id;
    assert_eq!(g.issue(&[id], Point(270., 480.)), 1);
    for _ in 0..130 {
        g.step();
        if g.workers[0].cargo.is_some() {
            break;
        }
    }
    assert_eq!(g.workers[0].cargo.as_ref().unwrap().amount, 24);
    assert!(!g.study(0, 'j', 0));
    let mut g = restore(&g);
    wait(&mut g, 10);
    assert!(g.study(0, 'j', 0));
    wait(&mut g, 25);
    assert!(g.study(0, 'u', 0));
    assert!(!g.study(0, 'u', 0));
    let mut g = restore(&g);
    for _ in 0..200 {
        g.step();
        if g.workers[0].cargo.as_ref().is_some_and(|c| c.amount == 32) {
            return;
        }
    }
    panic!("Expected a 32 food load");
}
#[test]
fn impossible_academy_states_are_rejected() {
    let mut g = campus();
    g.nations[0].academy.blueprint = true;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    g.nations[0].academy.blueprint = false;
    g.nations[0].academy.hall = Some(g.sites[0].id);
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn mixed_proposal_stays_locked_and_depends_on_host() {
    let mut g = campus();
    let code = u32::from_le_bytes([6, 5, b'm', 0]);
    assert!(g.study(0, 'a', code));
    assert!(g.study(0, 'q', 0));
    let mut g = restore(&g);
    assert!(g.study(0, 'a', u32::from_le_bytes([2, 15, b'h', 0])));
    wait(&mut g, 24);
    assert!(g.study(0, 'v', 0));
    let mut g = restore(&g);
    let a = &g.nations[0].academy;
    assert_eq!(a.stone_bonus(&g.sites), 6);
    assert!((a.scout_speed(&g.sites) - 8.925).abs() < 0.001);
    g.sites.retain(|b| b.kind != 'm');
    g.sites_removed();
    let g = restore(&g);
    assert_eq!(g.nations[0].academy.stone_bonus(&g.sites), 0);
    assert_eq!(g.nations[0].academy.scout_speed(&g.sites), 8.5);
}
#[test]
fn invalid_proposal_falls_back_to_seed_and_forged_budgets_fail_load() {
    let mut g = campus();
    assert!(g.study(0, 'a', u32::from_le_bytes([6, 15, b'm', 0])));
    let expected = Proposal::seeded(g.map_seed.unwrap(), 0);
    assert_eq!(restore(&g).nations[0].academy.proposal, Some(expected));
    g.nations[0].academy.proposal.as_mut().unwrap().stone = 80;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn surveys_and_real_damage_shape_only_uncommitted_disciplines() {
    let mut g = campus();
    assert!(g.site_command("build h 270 480"));
    wait(&mut g, 14);
    assert!(g.study(0, 'c', 0));
    assert!(g.study(0, 'p', 0));
    wait(&mut g, 17);
    assert!(g.nations[0].academy.surveyed);
    let mut early = restore(&g);
    assert!(early.study(0, 'j', 0));
    for game in [&mut g, &mut early] {
        game.set_truce(0, 1, false);
        let id = game.id();
        game.units.push(Squad {
            trained_age: None,
            service: Default::default(),
            side: 1,
            lane: 0,
            id,
            kind: 'n',
            walk: Walker::new(Point(390., 330.)),
            hp: 6,
            max_hp: 6,
        });
        game.workers
            .retain(|w| w.side != 0 || w.walk.pos.distance(Point(390., 330.)) > 80.);
        game.battle();
    }
    assert!(!early.nations[0].academy.raided);
    assert!(g.nations[0].academy.raided);
    assert!(g.study(0, 'j', 0));
    let p = restore(&g).nations[0].academy.proposal.unwrap();
    assert_eq!((p.stone, p.host), (6, 'h'));
}

#[test]
fn relay_requires_a_real_trip_and_only_boosts_the_equipped_gate() {
    let mut g = campus();
    assert!(g.study(0, 'f', 0));
    assert!(g.study(0, 'j', 0));
    wait(&mut g, 25);
    let key = if g.nations[0].research.reveal().unwrap()[0] == Finding::Spans {
        '1'
    } else {
        '2'
    };
    assert!(g.study(0, key, 0));
    assert!(g.study(0, 'm', 0));
    assert!(g.site_command("build 2 270 480"));
    wait(&mut g, 13);
    assert!(g.site_command("build 3 270 480"));
    wait(&mut g, 13);
    assert!(g.order('d'));
    wait(&mut g, 5);
    let scout = g.units.iter_mut().find(|u| u.side == 0).unwrap();
    scout.walk = Walker::new(Point(200., 480.));
    let id = scout.id;
    g.step();
    assert!(!g.study(0, 'j', 0));
    assert!(g.direct(id, Point(340., 480.)));
    g.step();
    assert!(g.study(0, 'j', 0));
    wait(&mut g, 25);
    assert!(g.study(0, 'u', 0));
    let mut g = restore(&g);
    let scout = g.units.iter_mut().find(|u| u.id == id).unwrap();
    scout.walk = Walker::new(Point(200., 480.));
    assert!(g.direct(id, Point(340., 480.)));
    g.step();
    assert_eq!(
        g.units.iter().find(|u| u.id == id).unwrap().walk.pos.0,
        214.875
    );
    g.sites.retain(|b| b.kind != '3');
    g.sites_removed();
    g.step();
    assert_eq!(
        g.units.iter().find(|u| u.id == id).unwrap().walk.pos.0,
        223.375
    );
}
#[test]
fn precision_works_supports_full_specialist_load_after_reload() {
    let mut g = campus();
    g.nations[0].receive(Resource::Ore, 16, g.time);
    assert!(g.study(0, 'f', 0));
    assert!(g.study(0, 'j', 0));
    wait(&mut g, 25);
    assert!(g.study(0, '2', 0));
    assert!(g.study(0, 't', 0));
    assert!(g.site_command("build w 118 430"));
    wait(&mut g, 20);
    let desk = g
        .sites
        .iter()
        .find(|b| b.pos == Point(118., 430.))
        .unwrap()
        .id;
    let id = g.workers[0].id;
    assert_eq!(g.issue(&[id], g.map.deposits[g.map.organic + 1]), 1);
    wait(&mut g, 15);
    assert!(g.study(0, 'j', 0));
    wait(&mut g, 25);
    assert!(g.study(0, 'u', desk));
    g.nations[0].ledger.specialists = true;
    for _ in 0..210 {
        g.step();
        if g.workers[0].cargo.as_ref().is_some_and(|c| c.amount == 48) {
            assert_eq!(restore(&g).workers[0].cargo.as_ref().unwrap().amount, 48);
            return;
        }
    }
    panic!("Missing full specialist load");
}
