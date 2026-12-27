//! Coordinate-based orders for the terminal skirmish.
use super::*;

fn point(x: &str, y: &str) -> Option<Point> {
    Some(Point(x.parse().ok()?, y.parse().ok()?))
}

impl Game {
    pub fn build_options(&self) -> String {
        let engineer = self.workers.iter().any(|w| w.side == 0 && w.engineer);
        BUILD
            .chars()
            .map(|key| {
                let (food, timber) = self.price(0, key, 0);
                let reason = if !engineer && engineering::MACHINERY.contains(key) {
                    Some("need engineer")
                } else {
                    self.check(0, key, 0).err()
                };
                let status = reason.map(|r| format!(" ({r})")).unwrap_or_default();
                format!(
                    "{key} {} {food}/{timber}{status}",
                    epochs::period_name(key, self.nations[0].age)
                )
            })
            .collect::<Vec<_>>()
            .join(" · ")
    }
    pub fn alerts(&self) -> Vec<u32> {
        self.sites
            .iter()
            .filter(|b| b.side == 0 && self.warning(b))
            .map(|b| b.id)
            .collect()
    }
    pub fn site_command(&mut self, line: &str) -> bool {
        self.parse_site_command(line).unwrap_or(false)
    }
    fn parse_site_command(&mut self, line: &str) -> Option<bool> {
        let args: Vec<_> = line.split_whitespace().collect();
        let crew: Vec<_> = self
            .workers
            .iter()
            .filter(|w| w.side == 0)
            .map(|w| w.id)
            .collect();
        Some(match args.as_slice() {
            ["power", id] => self.cast_power(0, id.parse().ok()?),
            ["hero", id, role] => {
                let [war, scholar] = heroes::pair(self.nations[0].age);
                let k = match *role {
                    "war" => war,
                    "research" => scholar,
                    _ => return None,
                };
                self.act(0, k, id.parse().ok()?)
            }
            ["study", key, id] => self.study(0, key.parse().ok()?, id.parse().ok()?),
            ["study", key] => self.study(0, key.parse().ok()?, 0),
            ["retrain", id] => self.retrain(0, id.parse().ok()?),
            ["build", key, x, y] => self.start(0, key.parse().ok()?, &crew, point(x, y)?),
            ["move", x, y] => self.workers_to(0, &crew, point(x, y)?) > 0,
            ["train", id, key] => {
                let kind = key.parse().ok()?;
                duration(kind) > 0 && self.act(0, kind, id.parse().ok()?)
            }
            ["coop", id] => self.cooperative(0, id.parse().ok()?),
            ["lodge", id] => self.lodge(0, id.parse().ok()?, '6'),
            ["confirm", id] => self.lodge(0, id.parse().ok()?, '8'),
            ["decline", id] => self.lodge(0, id.parse().ok()?, '-'),
            ["upgrade", id] => self.retrofit(0, id.parse().ok()?),
            ["invest", id, "required"] => self.invest(
                0,
                id.parse().ok()?,
                self.nations[0].program.next_study(self.nations[0].age)?,
            ),
            ["invest", id, kind] => self.invest(0, id.parse().ok()?, kind.parse().ok()?),
            ["cancel", id] => self.cancel_work(0, id.parse().ok()?),
            ["rally", id, x, y] => self.rally(0, id.parse().ok()?, Some(point(x, y)?)),
            ["clear", id] => self.rally(0, id.parse().ok()?, None),
            ["repair", id] => {
                let id: u32 = id.parse().ok()?;
                let pos = self
                    .sites
                    .iter()
                    .find(|b| b.side == 0 && b.id == id && b.needs_work(self))?
                    .pos;
                self.workers_to(0, &crew, pos) > 0
            }
            _ => false,
        })
    }
}
