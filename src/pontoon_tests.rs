use super::*;
fn reload(g: &Game) -> Game {
    Game::load_json(g.save_json().as_bytes()).expect("valid deployment")
}
fn wait(g: &mut Game, seconds: u32) {
    for _ in 0..seconds {
        g.tick()
    }
}
fn workshop() -> Game {
    let mut g = Game::new(41);
    g.set_truce(0, 1, true);
    g.nations[0].food = 250;
    g.nations[0].timber = 300;
    assert!(g.site_command("build w 390 330"));
    wait(&mut g, 12);
    let lab = g.sites.iter().find(|b| b.kind == 'w').unwrap().id;
    assert!(g.act(0, '9', lab));
    wait(&mut g, 8);
    assert!(!g.study(0, 'n', 0));
    assert!(g.study(0, 'f', 0));
    wait(&mut g, 28);
    let pair = g.nations[0].research.reveal().unwrap();
    assert!(g.study(0, if pair[0] == Finding::Spans { '1' } else { '2' }, 0));
    g
}
#[test]
fn mobile_workshop_survives_partial_refund_and_redeployment() {
    let mut g = workshop();
    let before = g.nations[0].timber;
    assert!(g.site_command("study n"));
    assert!(!g.study(0, 'd', 0));
    assert_eq!(g.nations[0].timber, before - KIT - TIMBER);
    wait(&mut g, 9);
    let mut g = reload(&g);
    let refund = g.pontoon.unwrap().refund();
    assert!(refund > 0 && refund < TIMBER);
    let id = g.workers.iter().find(|w| w.kit).unwrap().id;
    assert_eq!(g.issue(&[id], Point(450., 260.)), 1);
    wait(&mut g, 10);
    assert_eq!(g.pontoon.unwrap().refund(), refund);
    assert!(g.study(0, 'n', id));
    assert!(g.study(0, 'y', 0));
    assert!(!g.study(0, 'y', 0));
    assert_eq!(g.nations[0].timber, before - KIT - TIMBER + refund);
    let mut g = reload(&g);
    assert!(g.study(0, 'd', id));
    wait(&mut g, 21);
    assert_eq!(g.open_span(), Some(3));
    assert_eq!(g.nations[0].timber, before - KIT - 2 * TIMBER + refund);
    assert!(!g.study(0, 'y', 0));
    g.pontoon.as_mut().unwrap().lane = 9;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}
#[test]
fn expiry_diverts_new_orders_and_preserves_midstream_retreat() {
    let mut g = workshop();
    assert!(g.study(0, 'n', 0));
    wait(&mut g, 22);
    assert!(g.order('d'));
    wait(&mut g, 5);
    let scout = g.units.iter_mut().find(|u| u.side == 0).unwrap();
    let id = scout.id;
    scout.walk = Walker::new(Point(560., 230.));
    assert!(g.direct(id, Point(720., 230.)));
    let worker = g.workers[0].id;
    assert_eq!(g.issue(&[worker], Point(950., 230.)), 1);
    assert!(g.workers[0].walk.route.contains(&Point(720., 230.)));
    for _ in 0..9 {
        g.step()
    }
    assert_eq!(
        g.units.iter().find(|u| u.id == id).unwrap().walk.pos.deck(),
        Some(2)
    );
    g.pontoon.as_mut().unwrap().life = 1;
    g.step();
    assert!(g.open_span().is_none());
    assert!(g.pontoon.is_some());
    let mut g = reload(&g);
    assert!(!g.workers[0].walk.route.contains(&Point(720., 230.)));
    assert!(g.direct(id, Point(470., 230.)));
    assert!(
        g.units
            .iter()
            .find(|u| u.id == id)
            .unwrap()
            .walk
            .route
            .contains(&Point(580., 230.))
    );
    wait(&mut g, 3);
    assert_eq!(
        g.units.iter().find(|u| u.id == id).unwrap().walk.pos,
        Point(470., 230.)
    );
    assert!(g.pontoon.is_none());
    assert!(!g.direct(id, Point(720., 230.)));
    assert_eq!(reload(&g).bridge_wear(), [0, 0]);
}

#[test]
fn spans_gate_accepts_cargo_but_never_counts_as_shelter() {
    let mut g = workshop();
    assert!(g.site_command("build 2 270 480"));
    wait(&mut g, 16);
    assert!(g.site_command("build 3 270 480"));
    wait(&mut g, 16);
    let gate = g
        .sites
        .iter()
        .find(|b| b.side == 0 && b.kind == '3')
        .unwrap();
    let id = gate.id;
    g.workers[0].walk = Walker::new(Point(300., 480.));
    let paths = g.paths(0);
    let closest = |destination| {
        nearest_center(&g.workers[0], &g.sites, &paths, &g.map, destination)
            .unwrap()
            .0
    };
    assert_eq!(closest(Destination::Delivery { spans: true }), id);
    assert_ne!(closest(Destination::Delivery { spans: false }), id);
    assert_ne!(closest(Destination::Shelter), id);
}
