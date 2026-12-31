use flintandfission::{Game, OPENING};
use std::io::{self, BufRead, IsTerminal, Write};
use std::sync::mpsc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

fn draw(game: &Game, paused: bool) {
    let (home, away) = (&game.nations[0], &game.nations[1]);
    let display = |n: i32| {
        if home.godmode {
            "∞".to_owned()
        } else {
            n.to_string()
        }
    };
    print!("\x1b[2J\x1b[H");
    println!(
        "Flint & Fission | Your village {} | Rival village {}     {}s",
        home.keep.max(0),
        away.keep.max(0),
        game.time
    );
    println!("\n  NORTH   ◆ {} ◆", game.lane(0));
    println!("  SOUTH   ◆ {} ◆\n", game.lane(1));
    println!(
        "{} • Food {} • Timber {} • Population {:?}\n{}",
        game.era(),
        display(home.food),
        display(home.timber),
        game.population(0),
        game.status()
    );
    println!(
        "Stone {} • Ore {} • Coin {} • Idle {}",
        display(home.ledger.stone),
        display(home.ledger.ore),
        display(home.ledger.coin),
        game.idle_citizens(0).count()
    );
    let (food, wood) = game.reserved(0);
    println!(
        "Training reserved {food} food, {wood} wood • Bridge wear {:?} • Alerts {:?}",
        game.bridge_wear(),
        game.alerts()
    );
    println!(
        "{} · study f/s/x/b/1/2 (fund/staff/cancel/bank/choose) · study h/j/q/m/t/v/u/c/p [site] (hall/study/cancel/stone/trail/mix/install/camp/survey)",
        game.study_status()
    );
    println!("{}", game.bridge_status());
    if let Some(result) = game.result() {
        println!("{result}  [r] retry")
    } else if paused {
        println!("Paused [p] resume")
    } else {
        println!(
            "build KEY X Y | upgrade ID | coop ID | lodge ID | confirm ID | decline ID | invest ID KEY_OR_required | cancel ID | repair ID | rally ID X Y | clear ID | train ID 9 | move X Y"
        );
        println!(
            "Hall of Heroes · build Y <x> <y> | hero <hall> war | hero <hall> research | power <unit>"
        );
        println!("Build · food/timber · {}", game.build_options());
        println!(
            "Engineer · 25 food, 10 wood • Pollution {}",
            game.pollution()
        );
        println!(
            "[1/2/3] stone/ore/gold [z/x] shelter/return [l] depot [y] market [o] gear [j] fortify"
        );
        println!("[4/5/6/7] sell food/wood/stone/ore [8/9/0/-] buy [+] specialists [=] carts");
        println!(
            "[g] food [w] wood [f] farm [v] settlement [h] house [b] barracks [t] tower [m] temple"
        );
        println!(
            "[c] citizen [d] scout [n/s] clubman [r] rocks [a] attack [i] priest [k] prophet [u] upgrade [e] advance [p] pause [q] quit"
        );
    }
    print!("Command + Return > ");
    io::stdout().flush().unwrap();
}

fn new_game() -> Game {
    let seed = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
    let mut game = Game::new(seed.as_nanos() as u64);
    game.set_ruin_density(2);
    game
}

#[cfg(feature = "balance")]
fn simulate(args: &[String]) -> Result<(), String> {
    if args == ["economy"] {
        for row in flintandfission::trials::epoch_economy_sample()? {
            println!("{row}");
        }
        return Ok(());
    }
    let (mode, args) = match args.split_first() {
        Some((mode, rest))
            if matches!(
                mode.as_str(),
                "experiment" | "towers" | "seats" | "traditions" | "civilizations" | "rivals"
            ) =>
        {
            (mode.as_str(), rest)
        }
        _ => ("", args),
    };
    for trial in flintandfission::trials::suite(args)? {
        if mode == "seats" {
            println!("{}", trial.seats()?);
            continue;
        }
        if mode == "towers" {
            println!("{}", trial.towers()?);
            continue;
        }
        if mode == "experiment" {
            println!("{}", trial.experiment()?);
            continue;
        }
        eprintln!("{trial:?}");
        let origin = Instant::now();
        if matches!(mode, "civilizations" | "rivals") {
            trial.civilizations(
                mode == "rivals",
                || origin.elapsed().as_nanos(),
                |row| println!("{row}"),
            )?;
            continue;
        }
        if mode == "traditions" {
            for row in trial.traditions(|| origin.elapsed().as_nanos())? {
                println!("{row}");
            }
            continue;
        }
        let report = trial.run(|| origin.elapsed().as_nanos())?;
        println!("{report}");
    }
    Ok(())
}

fn main() {
    #[cfg(feature = "balance")]
    if std::env::args().nth(1).as_deref() == Some("--simulate") {
        if let Err(error) = simulate(&std::env::args().skip(2).collect::<Vec<_>>()) {
            eprintln!("{error}");
            std::process::exit(1);
        }
        return;
    }
    #[cfg(feature = "balance")]
    if std::env::args().nth(1).as_deref() == Some("--balance") {
        for report in flintandfission::balance::paired_economies() {
            println!("{report}")
        }
        return;
    }

    if !io::stdin().is_terminal() {
        println!("{OPENING}");
        return;
    }
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        for line in io::stdin().lock().lines().map_while(Result::ok) {
            if tx.send(line).is_err() {
                break;
            }
        }
    });
    let mut game = new_game();
    let mut paused = false;
    let mut pending = false;
    let second = Duration::from_secs(1);
    let mut next = Instant::now() + second;
    loop {
        draw(&game, paused);
        if pending {
            println!("GODMODE · Unlimited food, timber, stone, ore and coin on resume")
        }
        match rx.recv_timeout(next.saturating_duration_since(Instant::now())) {
            Ok(line) => {
                if line.trim().eq_ignore_ascii_case("godmode") {
                    pending = paused && game.result().is_none();
                    continue;
                }
                if line.split_whitespace().count() > 1 {
                    if !paused {
                        game.site_command(&line);
                    }
                    continue;
                }
                for key in line.trim().chars() {
                    match key {
                        'q' => return,
                        'r' if game.result().is_some() => game = new_game(),
                        'p' => {
                            paused = !paused;
                            if !paused && pending {
                                game.nations[0].godmode = true;
                                pending = false
                            }
                        }
                        _ if !paused => {
                            game.order(key);
                        }
                        _ => {}
                    }
                }
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {
                if !paused {
                    game.tick();
                }
                next = Instant::now() + second;
            }
            Err(_) => return,
        }
    }
}
