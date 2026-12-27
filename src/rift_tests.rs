use super::*;

fn opening() -> (Game, u32, Vec<u32>) {
    let mut g = Game::new(3);
    assert!(g.check(0, GATE, 0).is_err());
    assert!(g.opening_epoch(13));
    let crew = g
        .workers
        .iter()
        .filter(|w| w.side == 0)
        .map(|w| w.id)
        .collect::<Vec<_>>();
    assert!(g.start(0, GATE, &crew, Point(390., 330.)));
    let gate = g.sites.last().unwrap().id;
    assert!(g.check(0, GATE, 0).is_err());
    assert!(g.check(1, GATE, 0).is_ok());
    for _ in 0..140 {
        g.step_with(|_| {});
    }
    assert!(g.has(0, GATE));
    let mut ids = Vec::new();
    for i in 0..6 {
        let id = g.id();
        ids.push(id);
        g.units.push(Squad {
            id,
            kind: 'n',
            side: 0,
            trained_age: Some(13),
            service: Default::default(),
            lane: 0,
            walk: Walker::new(Point(330., 300. + i as f32)),
            hp: 5,
            max_hp: 18,
        });
    }
    (g, gate, ids)
}
fn reload(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("recover campaign")
}

#[test]
fn channels_reserve_teams_and_resolve_independently_across_load() {
    let (mut g, gate, ids) = opening();
    assert!(!g.launch_trip(1, gate, 0, &ids));
    assert!(!g.launch_trip(0, gate, 0, &[ids[0], ids[0]]));
    assert!(!g.launch_trip(0, gate, 9, &ids));
    assert!(g.launch_trip(0, gate, 0, &ids[..2]));
    assert!(!g.launch_trip(0, gate, 0, &ids[2..]));
    assert!(g.launch_trip(0, gate, 1, &ids[2..4]));
    assert!(g.launch_trip(0, gate, 2, &ids[4..]));
    assert!(g.units.is_empty());
    assert_eq!(g.population(0).0, 11);
    g.rift.trips[0].roll = 99;
    g.rift.trips[1].roll = 15;
    g.rift.trips[2].roll = 0;
    let start = g.time;
    g.rift.links[0].due = start + 300;
    let mut g = reload(&g);
    for _ in 0..1799 {
        g.step_with(|_| {});
    }
    assert!(g.units.is_empty());
    let food = g.nations[0].food;
    g.step_with(|_| {});
    assert_eq!(g.nations[0].food, food + 145);
    assert_eq!(g.units[0].id, ids[0]);
    assert_eq!(g.units[0].hp, 5);
    let mut copy = reload(&g);
    for _ in 0..1200 {
        g.step_with(|_| {});
        copy.step_with(|_| {});
    }
    assert_eq!(g.save_json(), copy.save_json());
    assert_eq!(g.nations[0].program.level('n'), 2);
    assert!(g.rift.trips.is_empty());
    assert_eq!(g.population(0).0, 8);
    assert!(g.rift.log.iter().any(|(_, s)| s.contains("0/2 home")));
    reload(&g);
}

#[test]
fn losing_gate_is_final_and_duplicate_travellers_are_invalid() {
    let (mut g, gate, ids) = opening();
    g.units[0].walk.pos = Point(700., 330.);
    assert!(!g.launch_trip(0, gate, 0, &ids));
    assert!(g.launch_trip(0, gate, 1, &ids[1..]));
    g.rift.trips[0].team[0].id = ids[0];
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    g.rift.trips[0].team[0].id = ids[1];
    assert!(g.demolish(0, gate));
    assert_eq!(g.population(0).0, 6);
    assert!(g.rift.trips.is_empty() && g.rift.links.is_empty());
    assert!(g.check(0, GATE, 0).is_ok());
    reload(&g);
}

#[test]
fn breach_warns_damages_and_can_be_defeated_without_an_extra_nation() {
    let (mut g, gate, _) = opening();
    g.units.clear();
    g.rift.links[0].due = g.time + 15;
    g.gates();
    assert!(g.rift.log[0].1.contains("15s"));
    g.time += 15;
    g.gates();
    assert!(!g.rift.raiders.is_empty());
    g.battle();
    assert!(!g.strikes.is_empty());
    let mut g = reload(&g);
    let mut tower = Site::foundation(0, 't', g.id(), Point(352., 280.));
    tower.work = 100;
    tower.works.upgraded = true;
    tower.level = 8;
    g.sites.push(tower);
    for _ in 0..4 {
        g.time += 1;
        g.battle();
    }
    assert!(g.rift.raiders.is_empty());
    assert!(g.sites.iter().any(|b| b.id == gate));
    assert_eq!(g.nations.len(), 2);
}

#[test]
fn archive_grants_research_and_artifacts_respect_rank_cap() {
    let (mut g, gate, ids) = opening();
    assert!(g.launch_trip(0, gate, 2, &ids[..2]));
    g.rift.trips[0].roll = 99;
    g.rift.trips[0].due = g.time;
    g.gates();
    assert!(g.rift.log[0].1.contains("Level 2"));
    while g.nations[0].program.level('n') < 4 {
        g.nations[0].program.discover('n');
    }
    assert!(g.launch_trip(0, gate, 1, &ids[2..]));
    g.rift.trips[0].roll = 99;
    g.rift.trips[0].due = g.time;
    g.gates();
    assert_eq!(g.nations[0].program.level('n'), 4);
    assert!(g.rift.log[0].1.contains("+430"));
    reload(&g);
}
