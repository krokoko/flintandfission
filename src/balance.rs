//! Paired, deterministic trials. Both controllers use real costs and orders.
use super::*;
pub fn paired_economies() -> Vec<String> {
    [false, true]
        .into_iter()
        .flat_map(|fog| {
            let mut lines = run(48, fog);
            for policy in ["baseline", "escort", "tower"] {
                lines.push(openings(48, fog, policy));
            }
            lines
        })
        .collect()
}
// No ceasefire or assigned research. Sample routes once per game second.
fn openings(seeds: u32, fog: bool, policy: &str) -> String {
    let mut pressure = 0;
    let mut hauls = 0;
    let mut exposed = 0;
    let mut covered = 0;
    let mut alternative = 0;
    let mut placed = 0;
    let mut escorts = 0;
    let mut survivors = 0;
    for seed in 1..=seeds {
        let mut g = Game::skirmish(seed.into(), 1, 1);
        assert!(g.opening_epoch(epochs::era('t')));
        if fog {
            g.enable_scouting();
        }
        let mut threatened = false;
        let mut post = None;
        for _ in 0..1800 {
            if g.result().is_some() {
                break;
            }
            g.step_with(|g| {
                for side in 0..2 {
                    g.computer(side);
                }
                if let Some(w) = g.workers.iter().find(|w| w.side == 0 && w.cargo.is_some()) {
                    let Point(x, y) = w.walk.pos;
                    let carrier = w.id;
                    if post.is_none() {
                        post = [(90., 0.), (0., 90.), (-90., 0.), (0., -90.)]
                            .into_iter()
                            .map(|(dx, dy)| Point(x + dx, y + dy))
                            .find(|&p| g.placeable(0, 't', p));
                        if policy == "tower"
                            && let Some(p) = post
                        {
                            let crew: Vec<_> = g
                                .workers
                                .iter()
                                .filter(|w| w.side == 0 && w.cargo.is_none())
                                .map(|w| w.id)
                                .take(1)
                                .collect();
                            if !g.start(0, 't', &crew, p) {
                                post = None
                            }
                        }
                        placed += usize::from(post.is_some());
                    }
                    if policy == "escort"
                        && let Some(u) = g
                            .units
                            .iter()
                            .find(|u| u.side == 0 && "nr".contains(u.kind))
                        && u.service.orders.follow != Some(carrier)
                    {
                        escorts += g.maneuver(&[u.id], 'e', Point(x, y), carrier);
                    }
                }
                for w in &g.workers {
                    if w.side != 0 || w.cargo.is_none() {
                        continue;
                    }
                    hauls += 1;
                    if g.units.iter().any(|u| {
                        u.side != w.side
                            && matches!(u.kind, 'n' | 'r' | 'S' | 'L' | 'B')
                            && u.walk.pos.distance(w.walk.pos) <= combat::ALERT_RADIUS
                    }) {
                        exposed += 1;
                        alternative += usize::from(
                            post.is_some_and(|p| p.distance(w.walk.pos) <= combat::TOWER_RANGE),
                        );
                        threatened = true;
                        if g.sites.iter().any(|b| {
                            b.side == w.side
                                && b.kind == 't'
                                && b.range() > 0.
                                && b.pos.distance(w.walk.pos) <= b.range()
                        }) {
                            covered += 1;
                        }
                    }
                }
            });
        }
        pressure += usize::from(threatened);
        survivors += g.workers.iter().filter(|w| w.side == 0).count();
    }
    format!(
        "fog={fog} policy={policy} assignments={escorts} surviving workers={survivors} proposed posts={placed} potential coverage={alternative} first 180s threatened games={pressure}/{seeds} loaded worker seconds={hauls} exposed={exposed} under tower={covered}"
    )
}

fn run(seeds: u32, fog: bool) -> Vec<String> {
    let mut reports = Vec::new();
    for profile in ["normal", "sparse", "fords"] {
        let mut wins = [0; 4];
        let mut adopted = 0;
        let mut no_contact = 0;
        let mut full_health = 0;
        let mut no_army = 0;
        let mut crossings = 0;
        let mut trace = Vec::new();
        let mut used = [0; 2];
        for seed in 1..=seeds {
            for farm in 0..2 {
                let mut g = Game::frontier(
                    u64::from(seed),
                    1,
                    if profile == "fords" { 0 } else { 1 },
                    map::Terrain {
                        trees: u8::from(profile == "sparse"),
                        ..Default::default()
                    },
                );
                if fog {
                    g.enable_scouting();
                }
                if profile == "sparse" {
                    for i in 0..g.map.organic {
                        if wood(i) {
                            g.stock[i] /= 2;
                        }
                    }
                }
                let mut crossed = false;
                let mut traffic = [0u32; 4];
                let mut choices = [false; 2];
                let mut effects = [false; 2];
                g.set_truce(0, 1, true);
                for _ in 0..12000 {
                    if g.result().is_some() {
                        break;
                    }
                    g.step_with(|g| {
                        if profile == "fords" && g.time > 180 {
                            for u in &g.units {
                                if "nrSRBL".contains(u.kind) {
                                    let bank = u.walk.pos.bank();
                                    if bank.is_none() {
                                        traffic[0] += 1
                                    } else if bank != Some(u.side) {
                                        traffic[1] += 1;
                                        traffic[3] += u32::from(
                                            u.walk.pos.distance(g.map.camps[1 - u.side])
                                                <= combat::ALERT_RADIUS,
                                        )
                                    }
                                }
                            }
                            traffic[2] += u32::from(
                                g.nations
                                    .iter()
                                    .enumerate()
                                    .any(|(s, n)| n.keep < g.keep_max(s)),
                            );
                        }
                        crossed |= g
                            .units
                            .iter()
                            .any(|u| u.side != farm && u.walk.pos.deck().is_some_and(|d| d >= 2));
                        if g.time == 180 {
                            g.set_truce(0, 1, false);
                        }
                        for (side, chosen) in choices.iter_mut().enumerate() {
                            let r = &g.nations[side].research;
                            if !*chosen && let Some(pair) = r.reveal() {
                                let goal = if side == farm {
                                    Finding::Irrigation
                                } else {
                                    Finding::Spans
                                };
                                assert!(pair.contains(&goal));
                                assert!(g.study(side, if pair[0] == goal { '1' } else { '2' }, 0));
                                *chosen = true;
                            }
                            g.computer(side);
                            effects[usize::from(side != farm)] |=
                                g.nations[side].academy.field_test();
                        }
                    });
                }
                let winner = if g.nations.iter().all(|n| n.keep <= 0) {
                    2
                } else if g.nations[farm].keep <= 0 {
                    1
                } else if g.nations[1 - farm].keep <= 0 {
                    0
                } else {
                    3
                };
                if winner == 3 {
                    if profile == "fords" {
                        trace.push((seed, farm, traffic));
                    }
                    no_contact += usize::from((0..2).any(|s| g.raid_target(s).is_none()));
                    full_health += usize::from(
                        g.nations
                            .iter()
                            .enumerate()
                            .all(|(s, n)| n.keep == g.keep_max(s)),
                    );
                    no_army += usize::from(
                        !g.units
                            .iter()
                            .any(|u| matches!(u.kind, 'n' | 'r' | 'S' | 'R' | 'B' | 'L')),
                    );
                }
                assert_eq!(
                    choices,
                    [true, true],
                    "Unfinished comparison: fog={fog} {profile} seed={seed} farm={farm} time={}",
                    g.time
                );
                wins[winner] += 1;
                crossings += usize::from(crossed);
                adopted += usize::from(choices == [true, true]);
                for i in 0..2 {
                    used[i] += usize::from(effects[i]);
                }
            }
        }
        assert_eq!(
            adopted,
            2 * seeds as usize,
            "Both economies must actually be tested"
        );
        if profile == "fords" {
            assert!(crossings > 0)
        }
        reports.push(format!(
            "fog={fog} {profile} irrigation/spans/draw/timeout={wins:?} both adopted={adopted} field tests={used:?} pontoon={crossings} timeouts(no target/full hp/no army)={no_contact}/{full_health}/{no_army} traces={trace:?}"
        ));
    }
    reports
}

#[test]
fn paired_openings_reach_both_discoveries() {
    assert!(openings(1, true, "baseline").contains("loaded worker seconds="));
    let report = run(1, false);
    assert_eq!(report.len(), 3);
    assert!(report.iter().all(|r| r.contains("both adopted=2")));
}

#[test]
fn abundant_fogged_openings_finish_both_studies() {
    // On the second small map a late Workshop used to miss the comparison
    // when the Copper advance consumed the remaining food.
    let report = run(2, true);
    assert!(report.iter().all(|r| r.contains("both adopted=4")));
}
