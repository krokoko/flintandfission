use super::*;

fn three_rivals(objective: Objective) -> Rules {
    Rules {
        final_age: None,
        empire: false,
        teams: Vec::new(),
        objective,
        rivals: [Pace::Measured, Pace::Standard, Pace::Relentless]
            .into_iter()
            .enumerate()
            .map(|(i, pace)| Rival {
                difficulty: i as u8,
                pace,
                crest: i as u8 + 2,
            })
            .collect(),
    }
}

#[test]
fn rival_settings_survive_combat_and_keep_independent_clocks() {
    let mut g = Game::skirmish(17, 3, 1);
    assert!(g.configure(three_rivals(Objective::Conquest)));
    for side in 1..=3 {
        let r = g.rival(side);
        let first = [56, 49, 48][side - 1];
        assert_eq!((1..100).find(|t| r.recruitment_due(*t)), Some(first));
        assert_eq!((1..20).find(|t| r.wave_due(*t)), Some([16, 8, 4][side - 1]));
    }
    // Camp assignments vary by seed. Checkpoint on contact, not a fixed march time.
    for _ in 0..600 {
        g.tick();
        if g.nations[0].keep < 100 {
            break;
        }
    }
    assert_eq!(g.result(), None);
    assert!(g.nations[0].keep < 100);
    assert!(!g.configure(Rules::default()));
    let mut saved = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert_eq!(saved.rules, three_rivals(Objective::Conquest));
    assert_eq!(saved.doctrine(1), strategy::Doctrine::Warden);
    assert_eq!(saved.doctrine(3), strategy::Doctrine::Vanguard);
    for side in 1..=3 {
        assert_eq!(saved.doctrine(side), g.doctrine(side));
    }
    for _ in 0..600 {
        saved.tick();
        g.tick();
        if g.result().is_some() {
            break;
        }
    }
    assert_eq!(g.result(), Some("Defeat"));
    assert_eq!(g.save_json(), saved.save_json());
}

#[test]
fn simultaneous_epoch_race_resolves_after_the_whole_step() {
    for (finishers, expected) in [
        ([1, 2, 2, 2], "Victory"),
        ([2, 1, 1, 2], "Defeat"),
        ([1, 2, 2, 1], "Draw"),
    ] {
        let mut g = Game::skirmish(17, 3, 1);
        assert!(g.opening_epoch(4));
        assert!(!g.configure(three_rivals(Objective::Race(4))));
        assert!(g.configure(three_rivals(Objective::Race(5))));
        for (n, timer) in g.nations.iter_mut().zip(finishers) {
            n.advancement = timer;
        }
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        g.tick();
        assert_eq!(g.result(), Some(expected));
        assert_eq!(g.phase, 1);
    }
}

#[test]
fn timed_challenge_ignores_eliminated_leaders_and_preserves_conquest() {
    let mut g = Game::skirmish(4, 3, 1);
    assert!(g.configure(three_rivals(Objective::Timed)));
    g.time = 1199;
    g.nations[2].age = 4;
    g.nations[2].keep = 0;
    assert_eq!(g.result(), None);
    g.time = 1200;
    assert_eq!(g.result(), Some("Draw"));
    g.nations[0].age = 1;
    assert_eq!(g.result(), Some("Victory"));
    g.nations[1].age = 2;
    assert_eq!(g.result(), Some("Defeat"));
    g.time = 100;
    for n in &mut g.nations[1..] {
        n.keep = 0;
    }
    assert_eq!(g.result(), Some("Victory"));
}

#[test]
fn legacy_settings_fall_back_and_corrupt_profiles_are_rejected() {
    let mut g = Game::skirmish(22, 3, 1);
    g.set_difficulty(2);
    let mut json = serde_json::to_value(&g).unwrap();
    json.as_object_mut().unwrap().remove("rules");
    let legacy = Game::load_json(json.to_string().as_bytes()).unwrap();
    assert_eq!(legacy.rival(3).difficulty, 2);
    assert_eq!(legacy.rival(1).pace, Pace::Standard);
    let mut rules = three_rivals(Objective::Conquest);
    rules.rivals.pop();
    assert!(!g.configure(rules));
    assert!(!g.configure(three_rivals(Objective::Race(AGES.len()))));
    assert!(g.configure(three_rivals(Objective::Timed)));
    for (key, value) in [("difficulty", 3), ("crest", 7)] {
        let mut json = serde_json::to_value(&g).unwrap();
        json["rules"]["rivals"][1][key] = value.into();
        assert!(Game::load_json(json.to_string().as_bytes()).is_none());
    }
}

#[test]
fn fixed_teams_share_objectives_and_survive_reload() {
    let mut g = Game::skirmish(41, 3, 1);
    let mut rules = three_rivals(Objective::Race(1));
    rules.teams = vec![0, 1, 0, 1];
    assert!(g.configure(rules));
    assert!(!g.set_truce(0, 2, false));
    assert!(!hostile(&g.truces, 1, 3));
    assert!(hostile(&g.truces, 0, 1));
    let mut data = serde_json::to_value(&g).unwrap();
    data["truces"] = serde_json::json!([0, 0, 0, 0]);
    assert!(Game::load_json(data.to_string().as_bytes()).is_none());
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    g.nations[2].age = 1;
    assert_eq!(g.result(), Some("Victory"));
    g.nations[1].age = 1;
    assert_eq!(g.result(), Some("Draw"));
    g.rules.objective = Objective::Conquest;
    g.nations[1].keep = 0;
    assert_eq!(g.result(), None);
    g.nations[3].keep = 0;
    assert_eq!(g.result(), Some("Victory"));
}

#[test]
fn reject_all_allied_and_unreproducible_races() {
    let mut g = Game::skirmish(2, 3, 1);
    assert!(!g.configure(three_rivals(Objective::Race(3))));
    let mut rules = three_rivals(Objective::Conquest);
    rules.teams = vec![0; 4];
    assert!(!g.configure(rules));
}

#[test]
fn no_new_orders_at_the_challenge_deadline() {
    let mut g = Game::skirmish(17, 3, 1);
    assert!(g.configure(three_rivals(Objective::Timed)));
    g.time = 1199;
    g.phase = 9;
    g.step_with(|_| panic!("issued orders at the cutoff"));
    assert_eq!(g.result(), Some("Draw"));
}

#[test]
fn standard_openings_cover_all_ordered_duels() {
    let mut pairs = vec![];
    for seed in 0..12 {
        let g = Game::skirmish(seed, 3, 1);
        let styles = [0, 1, 2, 3].map(|s| g.doctrine(s));
        for (i, d) in styles.iter().enumerate() {
            assert!(!styles[..i].contains(d));
        }
        assert!(!pairs.contains(&(styles[0], styles[1])));
        pairs.push((styles[0], styles[1]));
    }
    assert!(strategy::Doctrine::Pioneer.expansion_due(90));
    assert!(!strategy::Doctrine::Vanguard.expansion_due(90));
}

#[test]
fn measured_armies_also_wait_for_support_against_fortifications() {
    let mut g = Game::skirmish(17, 3, 1);
    assert!(g.configure(three_rivals(Objective::Conquest)));
    g.time = 48;
    assert!(g.assault_ready(2));
    assert!(!g.assault_ready(1));
    g.time = 96;
    assert!(g.assault_ready(1));
    g.nations[1].age = 2;
    g.nations[2].age = 2;
    g.time = 16;
    assert!(g.rival(1).wave_due(g.time));
    assert!(!g.assault_ready(1));
    assert!(g.assault_ready(2));
    g.time = 32;
    assert!(g.assault_ready(1));
}

#[test]
fn historical_window_caps_every_side_and_survives_resume() {
    let mut g = Game::skirmish(17, 3, 1);
    assert!(g.opening_epoch(3));
    let mut rules = three_rivals(Objective::Race(4));
    rules.final_age = Some(3);
    assert!(!g.configure(rules));
    let mut rules = three_rivals(Objective::Conquest);
    rules.final_age = Some(2);
    assert!(!g.configure(rules));
    let mut rules = three_rivals(Objective::Conquest);
    rules.final_age = Some(3);
    assert!(g.configure(rules));
    let mut saved = Game::load_json(g.save_json().as_bytes()).unwrap();
    for side in 0..4 {
        let id = saved
            .sites
            .iter()
            .find(|b| b.side == side && b.kind == 'v')
            .unwrap()
            .id;
        assert_eq!(saved.check(side, 'e', id), Err("Final age"));
        assert!(!saved.act(side, 'e', id));
    }
    assert_eq!(saved.result(), None);
    saved.nations[1].advancement = 1;
    assert!(Game::load_json(saved.save_json().as_bytes()).is_none());
}

#[test]
fn founding_traditions_follow_configured_rivals_and_survive_resume() {
    let mut g = Game::skirmish(42, 3, 2);
    assert!(g.configure(three_rivals(Objective::Conquest)));
    assert!(!g.found_civilizations(3));
    assert!(g.nations.iter().all(|n| n.heritage_index().is_none()));
    assert!(g.found_civilizations(1));
    assert_eq!(g.nations[0].heritage_index(), Some(1));
    assert_eq!(g.nations[1].heritage_index(), Some(2));
    assert_eq!(g.nations[3].heritage_index(), Some(0));
    let mut resumed = Game::load_json(g.save_json().as_bytes()).unwrap();
    assert!(!resumed.found_civilizations(2));
    assert_eq!(g.save_json(), resumed.save_json());
    let mut shared = Game::new(1);
    shared.tick();
    assert!(!shared.found_civilizations(0));
}

#[test]
fn traditions_keep_the_same_orders_across_checkpoints() {
    for choice in 0..heritage::CHOICES.len() {
        let mut g = Game::skirmish(42, 3, 2);
        assert!(g.opening_epoch(5));
        assert!(g.configure(three_rivals(Objective::Conquest)));
        assert!(g.found_civilizations(choice));
        g.enable_scouting();
        for _ in 0..40 {
            g.tick();
        }
        let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
        for _ in 0..45 {
            g.tick();
            copy.tick();
        }
        assert_eq!(g.save_json(), copy.save_json());
    }
}
