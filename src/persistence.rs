use super::*;
impl Game {
    pub fn save_json(&self) -> String {
        serde_json::to_string(self).unwrap()
    }
    pub fn load_json(bytes: &[u8]) -> Option<Self> {
        Self::load_prepared(bytes, |_| {})
    }
    pub(super) fn load_prepared(bytes: &[u8], prepare: impl FnOnce(&mut Self)) -> Option<Self> {
        let mut g: Self = serde_json::from_slice(bytes).ok()?;
        g.record_since.get_or_insert(g.time);
        let sides = g.nations.len();
        if g.time >= u32::MAX / 2
            || !(1..=4).contains(&sides)
            || g.size > 3
            || (g.balanced_starts && (g.size < 2 || sides < 3 || !g.distributed_starts))
            || !g.terrain.valid(g.size)
            || (g.size == 0 && sides > 2)
            || (g.size != 0 && g.map_seed.is_none())
        {
            return None;
        }
        g.map = map::Battlefield::create(g.map_seed, g.size, sides, g.terrain, g.balanced_starts);
        if g.distributed_starts {
            if g.size == 0 {
                return None;
            }
            g.map.distribute_starts(g.map_seed?);
        }
        g.map.survey();
        prepare(&mut g);
        if g.stock.len() == g.map.organic {
            for (i, &p) in g.map.deposits.iter().enumerate().skip(g.map.organic) {
                g.stock
                    .push(if g.sites.iter().any(|b| b.pos.distance(p) < 73.) {
                        0
                    } else {
                        g.map.resource(i).capacity()
                    })
            }
        }
        if let Some(mut frontier) = g.frontier.take() {
            if !frontier.restore(&g) {
                return None;
            }
            g.frontier = Some(frontier);
        }
        if !g.restore_herds() {
            return None;
        }
        // Older saves only recorded the type of resource.
        for w in &mut g.workers {
            if matches!(w.job, Job::Food | Job::Wood) {
                let end = w.walk.route.back().unwrap_or(&w.walk.pos);
                w.job = (0..8)
                    .filter(|&i| wood(i) == (w.job == Job::Wood))
                    .min_by_key(|&i| node(i).distance(*end) as u32)
                    .map_or(Job::Idle, Job::Gather);
            }
        }
        // Assign tickets to work already in progress in pre-M1 saves.
        if g.orders.0 == 0 {
            for w in &mut g.workers {
                if !w.idle() && w.walk.order == 0 {
                    w.walk.order = g.orders.issue();
                }
            }
            for u in &mut g.units {
                if !u.walk.route.is_empty() && u.walk.order == 0 {
                    u.walk.order = g.orders.issue();
                }
            }
            for job in g.sites.iter_mut().flat_map(|b| &mut b.queue) {
                if job.order == 0 {
                    job.order = g.orders.issue();
                }
            }
        }
        let mut tickets = std::collections::HashSet::new();
        let issued = g
            .workers
            .iter()
            .map(|w| w.walk.order)
            .chain(g.units.iter().map(|u| u.walk.order))
            .chain(
                g.sites
                    .iter()
                    .flat_map(|b| b.queue.iter().map(|job| job.order)),
            );
        if !issued
            .filter(|&id| id != 0)
            .all(|id| id <= g.orders.0 && tickets.insert(id))
        {
            return None;
        }
        let mut ids = std::collections::HashSet::new();
        for guard in g.ruins().iter().flat_map(|s| &s.guards) {
            if !ids.insert(guard.id) {
                return None;
            }
        }
        for r in &g.rift.raiders {
            if !ids.insert(r.id) {
                return None;
            }
        }
        let mut valid = |side: usize, id: u32| {
            side < sides && g.nations[side].keep > 0 && id > 0 && id < g.next_id && ids.insert(id)
        };
        let point = |p: &Point| g.map.contains(*p);
        let walk = |w: &Walker| {
            point(&w.pos)
                && w.route.iter().all(point)
                && w.route.back().is_none_or(|p| p.bank().is_some())
        };
        let ok = g
            .nations
            .iter()
            .all(|n| n.surveyed <= 3 && (n.surveyed == 0 || g.terrain.regions & 32 != 0))
            && g.valid_outlook()
            && g.valid_arsenal()
            && g.valid_orbits()
            && g.valid_freight()
            && g.stock.len() == g.map.deposits.len()
            && g.stock
                .iter()
                .enumerate()
                .all(|(i, &n)| n <= g.map.resource(i).capacity())
            && g.orders.0 < u64::MAX / 2
            && g.valid_passage()
            && (0..4).all(|i| (0..4).all(|j| hostile(&g.truces, i, j) == hostile(&g.truces, j, i)))
            && g.crossings.0.iter().all(|&n| n <= 20)
            && g.water.valid()
            && !g.nations.iter().skip(1).any(|n| n.godmode)
            && g.valid_gates()
            && g.rift.raiders.len() <= 22
            && g.rift.raiders.iter().all(|r| {
                r.id > 0 && r.id < g.next_id && point(&r.pos) && (1..=r.max()).contains(&r.hp)
            })
            && g.valid_programs()
            && g.valid_heroes()
            && g.valid_drills()
            && g.valid_records()
            && g.valid_civics()
            && g.nations.iter().all(Nation::valid_charter)
            && g.valid_recon()
            && g.valid_contacts()
            && g.valid_research()
            && g.valid_academies()
            && g.valid_pontoon()
            && g.phase < 10
            && g.difficulty <= 2
            && g.rules.valid(sides)
            && (0..sides).all(|a| {
                (0..a).all(|b| g.rules.team(a) != g.rules.team(b) || !hostile(&g.truces, a, b))
            })
            && g.result().is_none()
            && g.next_id < u32::MAX / 2
            && g.nations.iter().all(|n| {
                n.age <= g.rules.ceiling()
                    && (n.age < g.rules.ceiling() || n.advancement == 0)
                    && n.advancement <= settlement::advancement_steps(n.age)
                    && (g.epoch_health || n.keep <= 100)
                    && n.ledger.valid(g.time)
                    && (!n.ledger.equipment || n.age >= 1)
                    && (n.age >= 9 || n.ledger.stored() == 0)
                    && (0..i32::MAX / 2).contains(&n.food)
                    && (0..i32::MAX / 2).contains(&n.timber)
            })
            && g.sites.iter().all(|b| {
                // A recovered Tower can predate Copper. Construction and
                // upgrades still require the usual epoch everywhere.
                let recovered = b.kind == 't'
                    && b.ready()
                    && b.level == 0
                    && !b.works.upgraded
                    && b.works.remaining == 0
                    && g.ruins().iter().any(|r| {
                        r.restored()
                            && r.ruin == b.pos
                            && r.claimed.is_some_and(|(owner, _)| owner == b.side)
                    });
                valid(b.side, b.id)
                    && (!b.fortified || b.kind == 't')
                    && b.works.remaining <= engineering::RETROFIT
                    && (!b.cooperative()
                        || (b.kind == 'w' && (b.works.upgraded || b.works.remaining > 0)))
                    && (!b.reviewing() || (b.kind == 'b' && b.operating() && !b.works.upgraded))
                    && (!b.marksmen()
                        || (b.kind == 'b'
                            && (b.works.upgraded || b.works.remaining > 0)
                            && b.queue.iter().all(|j| j.kind == 'r')))
                    && (!b.works.stone || b.kind == '3')
                    && b.works.wall_run.is_none_or(|run| {
                        matches!(b.kind, '2' | power::LINE) && !b.ready() && run <= b.id
                    })
                    && b.works.fraction < 10
                    && (!(b.works.upgraded || b.works.remaining > 0)
                        || (b.ready()
                            && g.nations[b.side].age >= b.first_upgrade_age()
                            && engineering::design(b.kind).is_some()
                            && (b.works.remaining == 0 || b.next_design().is_some())))
                    && b.works.rally.is_none_or(|p| {
                        b.ready() && b.producer() && g.map.rally_allowed(b.kind, b.pos, p)
                    })
                    && if !power::path(b.kind).is_empty() {
                        b.valid_power(&g.nations[b.side])
                            && (b.kind != power::HYDRO || g.river_site(b.pos))
                    } else if matches!(b.kind, '2' | '3') {
                        b.level < walls::TIERS.len()
                            && (b.level == 0 || b.works.upgraded || b.works.stone)
                            && b.level + usize::from(b.works.remaining > 0 && b.works.upgraded)
                                <= g.nations[b.side].age
                    } else if !facilities::path(b.kind).is_empty() {
                        b.valid_refit(g.nations[b.side].age)
                    } else if b.kind == 'h' {
                        (b.level == 0 || b.works.upgraded)
                            && b.level < engineering::HOMES.len()
                            && engineering::HOMES
                                .get(
                                    b.level
                                        + usize::from(b.works.upgraded && b.works.remaining > 0),
                                )
                                .is_some_and(|h| h.age <= g.nations[b.side].age)
                    } else if recovered {
                        true
                    } else if b.kind == 't' {
                        (b.level == 0 || b.works.upgraded)
                            && ordnance::TIERS
                                .get(b.level)
                                .is_some_and(|t| t.age <= g.nations[b.side].age)
                            && (b.works.remaining == 0
                                || b.next_tower()
                                    .is_some_and(|t| t.age <= g.nations[b.side].age))
                    } else if b.kind == 'I' {
                        b.level <= 3
                            && (b.level == 0 || b.works.upgraded)
                            && g.nations[b.side].age
                                >= medicine::AGES_REQUIRED
                                    [b.ward() + usize::from(b.works.remaining > 0)]
                            && (b.queue.is_empty() || b.ward() >= 3)
                    } else {
                        b.level < 3
                    }
                    && (0..b.hp_at(g.nations[b.side].age)).contains(&b.damage)
                    && b.queue.iter().all(|job| {
                        b.ready()
                            && producer(job.kind) == Some(b.kind)
                            && b.permits(job.kind)
                            && education::unlock(job.kind).is_none_or(|tech| {
                                g.nations[b.side].program.known(tech)
                                    && (job.kind != education::MORPH || b.works.upgraded)
                            })
                            && duration(job.kind) > 0
                            && job.order > 0
                            && job.remaining <= duration(job.kind)
                    })
                    && (recovered || g.nations[b.side].age >= epochs::era(b.kind))
                    && b.queue
                        .iter()
                        .all(|j| g.nations[b.side].age >= epochs::era(j.kind))
                    && (b.kind != '[' || g.map.berth(b.pos).is_some())
                    && BUILD.contains(b.kind)
                    && b.work <= 100
                    && point(&b.pos)
                    && g.map.land(b.pos)
                    && (!b.field()
                        || (1..=farm_stock() + if b.works.upgraded { 120 } else { 0 })
                            .contains(&b.yield_left))
            })
            && (0..sides).all(|s| {
                g.nations[s].keep <= 0
                    || g.sites.iter().any(|b| {
                        b.side == s && b.kind == 'v' && b.ready() && b.pos == g.map.camps[s]
                    })
            })
            && g.workers.iter().chain(g.freight.workers()).all(|w| {
                valid(w.side, w.id)
                    && (1..=citizen_hp()).contains(&w.hp)
                    && walk(&w.walk)
                    && w.profile.history.len() <= 8
                    && w.profile.history.iter().all(|(t, _)| *t <= g.time)
                    && w.profile.food < 1_000_000
                    && w.profile.timber < 1_000_000
                    && w.profile.minerals.iter().all(|&n| n < 1_000_000)
                    && w.progress < 10
                    && w.cargo.as_ref().is_none_or(|c| {
                        (1..=load_limit(c.resource)).contains(&c.amount)
                            && (!c.empire_yield
                                || (g.rules.empire
                                    && matches!(c.resource, Resource::Food | Resource::Timber)))
                            && (!c.demonstration
                                || match c.resource {
                                    Resource::Food => {
                                        g.nations[w.side].research.adopted(Finding::Irrigation)
                                    }
                                    Resource::Ore => {
                                        g.nations[w.side].research.adopted(Finding::Hydraulics)
                                    }
                                    _ => false,
                                })
                            && c.after.is_none_or(|p| g.map.land(p))
                    })
                    && match w.job {
                        Job::Shelter(id) => g.sites.iter().any(|b| {
                            b.side == w.side
                                && b.id == id
                                && b.kind == 'v'
                                && b.ready()
                                && (!w.sheltered() || w.walk.pos.distance(b.pos) <= 80.)
                        }),
                        Job::Bridge => w.engineer,
                        Job::Pathfinder(id) => g.nations[w.side].academy.trail.camp == Some(id),
                        Job::Scholar(id) => g.nations[w.side].academy.occupies(id),
                        Job::Study(id) => g.nations[w.side].research.occupies(id),
                        Job::Gather(i) => {
                            g.stock.get(i).is_some_and(|&n| n > 0)
                                && g.map.deposit_visible(i, g.nations[w.side].surveyed)
                        }
                        Job::Farm(id) => g
                            .sites
                            .iter()
                            .any(|b| b.id == id && b.side == w.side && b.ready() && b.field()),
                        Job::Build(id) => g
                            .sites
                            .iter()
                            .any(|b| b.id == id && b.side == w.side && b.needs_work(&g)),
                        _ => true,
                    }
            })
            && g.units
                .iter()
                .chain(g.rift.away())
                .chain(g.freight.troops())
                .all(|u| {
                    valid(u.side, u.id)
                        && (u.service.fishing == 0
                            || u.kind == vehicles::FISHER && u.service.fishing <= vehicles::HAUL)
                        && if vehicles::vehicle(u.kind) {
                            g.map.valid_vehicle(u)
                        } else {
                            walk(&u.walk)
                        }
                        && u.trained_age.is_none_or(|age| age <= g.nations[u.side].age)
                        && u.lane < 2
                        && ("dnrikSRBLM".contains(u.kind) || epochs::troop(u.kind).is_some())
                        && u.service.flight.as_ref().is_none_or(|f| f.valid(&g, u))
                        && u.service.orders.valid(&g)
                        && (u.service.orders.mode != Some('g') || tactics::can_guard(u.kind))
                        && (u.service.orders.mode != Some('a') || epochs::can_focus(u.kind))
                        && u.service.wound.is_none_or(|(at, k, hp)| {
                            at <= g.time
                                && (epochs::fighter(k)
                                    || "tk731@".contains(k)
                                    || k == power::LASER
                                    || k == frontier::WARDEN)
                                && (1..=56).contains(&hp)
                        })
                        && u.service.deeds.len() <= 8
                        && u.service
                            .deeds
                            .iter()
                            .all(|d| d.at <= g.time && point(&d.pos))
                        && g.nations[u.side].age >= epochs::era(u.kind)
                        && education::unlock(u.kind)
                            .is_none_or(|tech| g.nations[u.side].program.known(tech))
                        && u.service.enlisted.is_none_or(|t| t <= g.time)
                        && u.service.promotion_age.is_none_or(|age| {
                            u.service.promoted.is_some()
                                && (2..=g.nations[u.side].age).contains(&age)
                        })
                        && u.service.promoted.is_none_or(|t| {
                            u.kind == 'S'
                                && t <= g.time
                                && u.service.enlisted.is_none_or(|start| start <= t)
                        })
                        && (1..=epochs::troop(u.kind).map_or(12, |t| t.hp)
                            + g.nations[u.side].age.max(2) as i32)
                            .contains(&u.max_hp)
                        && (1..=u.max_hp).contains(&u.hp)
                });
        if !ok {
            return None;
        }
        for side in 0..sides {
            let max = g.keep_max(side);
            let hp = &mut g.nations[side].keep;
            if !g.epoch_health && *hp > 0 {
                *hp += max - 100;
            }
            if *hp > max {
                return None;
            }
        }
        g.epoch_health = true;
        g.update_profiles();
        Some(g)
    }
}
