use super::*;

fn step(g: &mut Game, steps: u32) {
    for _ in 0..steps {
        g.step_with(|_| {});
    }
}
fn setup(age: usize) -> (Game, u32) {
    let mut g = Game::new(7);
    assert!(g.opening_epoch(age));
    g.nations[0].food = 2000;
    g.nations[0].timber = 2000;
    if age == 5 {
        assert!(g.site_command("build ¶ 270 185"));
        step(&mut g, 220);
        assert!(g.retrofit(0, g.sites.last().unwrap().id));
        step(&mut g, 80);
    }
    assert!(g.site_command("build I 390 330"));
    step(&mut g, 150);
    let id = g.sites.last().unwrap().id;
    (g, id)
}
#[test]
fn medical_tiers_gate_studies_refunds_and_recovery() {
    let (mut g, id) = setup(5);
    assert!(!g.invest(0, id, '!'));
    assert!(g.retrofit(0, id));
    step(&mut g, 80);
    assert!(!g.retrofit(0, id));
    for &(k, tier, _, _) in &STUDIES {
        if tier > 1 {
            assert!(!g.invest(0, id, k));
            g.nations[0].age = AGES_REQUIRED[tier];
            assert!(g.retrofit(0, id));
            step(&mut g, 40);
            let wood = g.nations[0].timber;
            assert!(g.cancel_work(0, id));
            assert_eq!(g.nations[0].timber - wood, [0, 0, 20, 31, 45][tier]);
            assert!(g.retrofit(0, id));
            step(&mut g, 40);
            g = Game::load_json(g.save_json().as_bytes()).unwrap();
            step(&mut g, 40);
        }
        assert_eq!(g.sites.last().unwrap().title(), facility(tier));
        assert!(g.invest(0, id, k));
        assert!(!g.retrofit(0, id));
        step(&mut g, 50);
        g = Game::load_json(g.save_json().as_bytes()).unwrap();
        step(&mut g, 70);
        assert!(!g.invest(0, id, k));
    }
    assert!(!g.retrofit(0, id));
    assert_eq!(g.sites.last().unwrap().treatment(&g.nations[0]), (7, 205.));
    g.workers[0].walk.pos = Point(570., 330.);
    assert!(
        g.sites
            .last()
            .unwrap()
            .treatment_preview(&g.nations[0])
            .starts_with("7 HP/s within 205")
    );
    g.workers[0].hp = 1;
    g.infirmaries();
    assert_eq!(g.workers[0].hp, citizen_hp());
}
#[test]
fn heliport_delivers_one_medic_on_clear_land_across_the_river() {
    let (mut g, id) = setup(11);
    for _ in 0..3 {
        assert!(!g.act(0, FLIGHT, id));
        assert!(g.retrofit(0, id));
        step(&mut g, 80);
    }
    let pop = g.population(0).0;
    assert!(g.act(0, FLIGHT, id));
    step(&mut g, 119);
    assert!(g.units.is_empty());
    step(&mut g, 1);
    let flight = g.units[0].id;
    assert!(vehicles::can_hit('ô', FLIGHT));
    assert!(!vehicles::can_hit(FLIGHT, 'n'));
    assert!(!g.direct(flight, Point(720., 330.)));
    assert!(!g.direct(flight, Point(390., 330.)));
    let landing = Point(1020., 330.);
    assert!(g.direct(flight, landing));
    step(&mut g, 19);
    assert_eq!(g.units[0].kind, FLIGHT);
    g = Game::load_json(g.save_json().as_bytes()).unwrap();
    step(&mut g, 25);
    assert_eq!(g.units[0].kind, 'M');
    assert_eq!(g.units[0].id, flight);
    assert_eq!(g.units[0].walk.pos, landing);
    assert_eq!(g.population(0).0, pop + 1);
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
}
#[test]
fn every_researchable_unit_has_an_upgradable_producer() {
    let mut count = 0;
    for k in (0..=255u8)
        .map(char::from)
        .filter(|&k| unit_research::eligible(k))
    {
        let producer = producer(k).unwrap();
        assert!(engineering::design(producer).is_some(), "{k}");
        count += 1;
    }
    assert_eq!(count, 38);
}

#[test]
fn computer_dispatches_an_airlift_for_an_injured_soldier() {
    let (mut g, ward) = setup(11);
    for _ in 0..3 {
        assert!(g.retrofit(0, ward));
        step(&mut g, 80);
    }
    assert!(g.site_command("build b 270 185"));
    step(&mut g, 180);
    let barracks = g.sites.last().unwrap().id;
    assert!(g.act(0, 'n', barracks));
    step(&mut g, 40);
    g.units[0].hp = 1;
    g.units[0].walk.pos = Point(160., 460.);
    g.time = 90;
    g.rival_care(0);
    step(&mut g, 120);
    assert_eq!(g.units[1].kind, FLIGHT);
    g.sites.retain(|b| b.id != ward);
    g.rival_care(0);
    step(&mut g, 45);
    assert_eq!(g.units[1].kind, 'M');
    assert!(g.units[0].hp > 1);
}

#[test]
fn last_treatment_survives_reload_and_clears_after_recovery() {
    let (mut g, id) = setup(5);
    let pos = g.sites.iter().find(|b| b.id == id).unwrap().pos;
    g.workers[0].walk.pos = Point(pos.0 + 40., pos.1);
    g.workers[0].hp = citizen_hp() - 1;
    g.infirmaries();
    assert_eq!(g.ward_visits.get(&id), Some(&1));
    let mut restored = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(restored.ward_visits, g.ward_visits);
    restored.infirmaries();
    assert!(restored.ward_visits.is_empty());
}
